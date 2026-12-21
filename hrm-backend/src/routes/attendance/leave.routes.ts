import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue, parseSettingNumber, getDayWorkMultiplier } from '../system/setting.routes';
import { ensureDefaultLeaveTypes } from './leave-config.routes';
import { getVnNowParts, parseCalendarDateToUtc, toVnMiddayDate } from '../../utils/date';

const router = Router();

const managerOrHr = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'DEPARTMENT_HEAD', 'MANAGER');

/**
 * Helper tính quỹ phép năm động theo Điều 113 & Điều 114 Bộ luật Lao động 2019:
 * Quỹ phép = Phép tiêu chuẩn (ANNUAL_LEAVE_BASE) + Thâm niên (Cứ đủ SENIORITY_LEAVE_STEP năm cộng 1 ngày)
 */
export const calculateDynamicLeaveQuota = async (
  joinDate: Date | null | undefined, 
  targetYear: number,
  officialJoinDate?: Date | null,
  asOfDate?: Date | null
) => {
  const baseDays = parseSettingNumber(await getSettingValue('ANNUAL_LEAVE_BASE', 12), 12, { min: 0 });
  const seniorityStep = parseSettingNumber(await getSettingValue('SENIORITY_LEAVE_STEP', 5), 5, { min: 1 });
  const approvalThreshold = parseSettingNumber(await getSettingValue('LEAVE_APPROVAL_THRESHOLD', 2), 2, { min: 0 });
  const baseDateSetting = String(await getSettingValue('LEAVE_CALC_BASE_DATE', 'JOIN_DATE')) || 'JOIN_DATE';
  const cutoffDay = parseSettingNumber(await getSettingValue('LEAVE_MONTH_CUTOFF_DAY', 15), 15, { min: 1, max: 31 });
  const maxCarryDays = parseSettingNumber(await getSettingValue('MAX_CARRY_FORWARD_DAYS', 5), 5, { min: 0 });
  const carryExpirySetting = String(await getSettingValue('CARRY_FORWARD_EXPIRY_DATE', '03-31')) || '03-31';
  const minOfficialMonths = parseSettingNumber(await getSettingValue('MIN_OFFICIAL_MONTHS_FOR_LEAVE', 0), 0, { min: 0 });
  const accrualMode = String(await getSettingValue('LEAVE_ACCRUAL_MODE', 'FULL_ACCUMULATED')) || 'FULL_ACCUMULATED';

  // Xác định mốc ngày tính: JOIN_DATE (ngày vào làm) hoặc OFFICIAL_DATE (ngày chính thức)
  const effectiveBaseDate = baseDateSetting === 'OFFICIAL_DATE' 
    ? (officialJoinDate || joinDate) 
    : (joinDate || officialJoinDate);

  let yearsOfService = 0;
  if (effectiveBaseDate) {
    const refDate = new Date(targetYear, 11, 31);
    const diffMs = refDate.getTime() - new Date(effectiveBaseDate).getTime();
    yearsOfService = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365.25)));
  }

  const seniorityBonusDays = seniorityStep > 0 ? Math.floor(yearsOfService / seniorityStep) : 0;

  // Kiểm tra điều kiện làm chính thức (nếu có cấu hình minOfficialMonths > 0)
  let isEligible = true;
  let monthsWorked = 12;
  let eligibilityMessage = '';

  if (minOfficialMonths > 0) {
    const officialDate = officialJoinDate;
    if (!officialDate) {
      isEligible = false;
      eligibilityMessage = `Nhân sự chưa có ngày làm việc chính thức. Cần làm việc chính thức tối thiểu ${minOfficialMonths} tháng để được cấp Quỹ phép năm.`;
    } else {
      const joinObj = new Date(officialDate);
      const vnNow = getVnNowParts();
      monthsWorked = (vnNow.year - joinObj.getUTCFullYear()) * 12 + ((vnNow.month - 1) - joinObj.getUTCMonth());
      if (vnNow.day >= joinObj.getUTCDate()) {
        monthsWorked += 1;
      }
      if (monthsWorked < minOfficialMonths) {
        isEligible = false;
        eligibilityMessage = `Theo quy chế công ty, nhân sự cần làm việc chính thức tối thiểu ${minOfficialMonths} tháng (hiện tại: ${Math.max(0, monthsWorked)} tháng) để được kích hoạt Quỹ phép năm.`;
      }
    }
  }

  let totalDays = 0;
  let workedMonthsInYear = 0;

  // Cách 1 (Cộng dồn từng tháng - Điều 113 BLLĐ 2019): Hết tháng 1 = 1 ngày, tháng 2 = 2 ngày...
  const vnNow = getVnNowParts();
  let endMonth = 12;
  if (asOfDate) {
    const refParsed = parseCalendarDateToUtc(asOfDate);
    if (refParsed) {
      if (refParsed.year < targetYear) {
        endMonth = 0;
      } else if (refParsed.year === targetYear) {
        // Nếu nghỉ từ ngày cutoffDay (15) trở đi tính trọn tháng đó; trước ngày 15 chỉ tính tới tháng liền trước
        endMonth = refParsed.day >= cutoffDay ? refParsed.month : Math.max(0, refParsed.month - 1);
      }
    }
  } else if (targetYear === vnNow.year) {
    endMonth = vnNow.month;
  } else if (targetYear > vnNow.year) {
    endMonth = 0;
  }

  if (!isEligible || endMonth <= 0) {
    totalDays = 0;
    workedMonthsInYear = 0;
  } else if (!effectiveBaseDate) {
    workedMonthsInYear = endMonth;
    totalDays = Math.max(0, Math.round((baseDays / 12) * workedMonthsInYear)) + seniorityBonusDays;
  } else {
    const joinObj = new Date(effectiveBaseDate);
    const joinYear = joinObj.getUTCFullYear();
    if (joinYear > targetYear) {
      workedMonthsInYear = 0;
      totalDays = 0;
    } else if (joinYear === targetYear) {
      // Năm đầu tiên vào làm: áp dụng quy tắc mốc ngày 15 (tính cả thời gian thử việc theo Điều 65 NĐ 145/2020)
      const joinDay = joinObj.getUTCDate();
      const joinMonthNum = joinObj.getUTCMonth() + 1;
      const startMonth = joinDay <= cutoffDay ? joinMonthNum : joinMonthNum + 1;
      workedMonthsInYear = Math.max(0, endMonth - startMonth + 1);

      if (accrualMode === 'PRORATED_REMAINING' && minOfficialMonths > 0) {
        const eligibleStartMonth = joinMonthNum + minOfficialMonths;
        const remainingMonths = Math.max(0, endMonth - eligibleStartMonth + 1);
        totalDays = remainingMonths > 0
          ? Math.max(0, Math.round((baseDays / 12) * remainingMonths)) + seniorityBonusDays
          : 0;
      } else {
        totalDays = workedMonthsInYear > 0
          ? Math.max(0, Math.round((baseDays / 12) * workedMonthsInYear)) + seniorityBonusDays
          : 0;
      }
    } else {
      // Đã vào làm từ các năm trước: cộng dồn theo từng tháng đã làm trong targetYear (1..endMonth)
      workedMonthsInYear = endMonth;
      totalDays = Math.max(0, Math.round((baseDays / 12) * workedMonthsInYear)) + seniorityBonusDays;
    }
  }

  return {
    baseDays,
    seniorityStep,
    yearsOfService,
    seniorityBonusDays,
    workedMonthsInYear,
    cutoffDay,
    maxCarryDays,
    carryExpirySetting,
    totalDays,
    approvalThreshold,
    minOfficialMonths,
    accrualMode,
    baseDateSetting,
    isEligible,
    monthsWorked,
    eligibilityMessage
  };
};

/**
 * Helper dùng chung tính quyết toán phép năm còn dư khi nghỉ việc (Payroll + Offboarding đồng nhất 100%).
 * - Chỉ tính khi nhân sự thực sự nghỉ việc (RESIGNED hoặc có quyết định TERMINATION đã APPROVED).
 * - Tính phép tích lũy theo đúng số tháng làm việc thực tế tới ngày nghỉ việc (Cách 1).
 * - Chỉ cộng phép tồn năm cũ (carryForward) nếu ngày nghỉ việc <= CARRY_FORWARD_EXPIRY_DATE (VD: 03-31).
 */
export const calculateResignationLeaveSettlement = async (params: {
  employee: {
    status: string;
    joinDate: Date | null | undefined;
    officialJoinDate?: Date | null;
    resignationDate?: Date | null;
  };
  leaveBalance?: {
    totalDays?: any;
    usedDays?: any;
    carryForwardDays?: any;
    carryForwardUsed?: any;
  } | null;
  hasApprovedTerminationDecision?: boolean;
  refDate?: Date;
  monthlySalary: number;
  standardWorkingDays: number;
}) => {
  const { employee, leaveBalance, hasApprovedTerminationDecision = false, monthlySalary, standardWorkingDays } = params;
  const isResignedConfirmed = employee.status === 'RESIGNED' || hasApprovedTerminationDecision;
  const resignDate = params.refDate || (employee.resignationDate ? new Date(employee.resignationDate) : null);

  if (!isResignedConfirmed || !resignDate || isNaN(resignDate.getTime())) {
    return {
      totalLeaveDays: 0,
      usedLeaveDays: 0,
      carryRemainDays: 0,
      seniorityBonusDays: 0,
      remainingLeaveDays: 0,
      settlementPay: 0
    };
  }

  const resignParsed = parseCalendarDateToUtc(resignDate);
  const resignYear = resignParsed ? resignParsed.year : resignDate.getUTCFullYear();
  const quota = await calculateDynamicLeaveQuota(
    employee.joinDate,
    resignYear,
    employee.officialJoinDate,
    resignDate
  );

  // Số ngày phép tích lũy thực tế tới ngày nghỉ việc (không trả dư 12 ngày cả năm)
  const totalLeaveDays = quota.totalDays;
  const usedLeaveDays = leaveBalance ? Number(leaveBalance.usedDays || 0) : 0;

  // Chỉ cộng phép tồn năm cũ nếu ngày nghỉ việc chưa quá hạn CARRY_FORWARD_EXPIRY_DATE (MM-DD)
  let carryRemainDays = 0;
  if (leaveBalance) {
    const rawCarryRemain = Math.max(
      0,
      Number(leaveBalance.carryForwardDays || 0) - Number(leaveBalance.carryForwardUsed || 0)
    );
    if (rawCarryRemain > 0) {
      const expiryMmDd = /^\d{2}-\d{2}$/.test(quota.carryExpirySetting) ? quota.carryExpirySetting : '03-31';
      const resignMmDd = resignParsed
        ? `${String(resignParsed.month).padStart(2, '0')}-${String(resignParsed.day).padStart(2, '0')}`
        : '12-31';
      if (resignMmDd <= expiryMmDd) {
        carryRemainDays = rawCarryRemain;
      }
    }
  }

  const remainingLeaveDays = Math.max(0, Number((totalLeaveDays - usedLeaveDays + carryRemainDays).toFixed(2)));
  const settlementPay =
    remainingLeaveDays > 0 && standardWorkingDays > 0 && monthlySalary > 0
      ? Math.round((monthlySalary / standardWorkingDays) * remainingLeaveDays)
      : 0;

  return {
    totalLeaveDays,
    usedLeaveDays,
    carryRemainDays,
    seniorityBonusDays: quota.seniorityBonusDays,
    remainingLeaveDays,
    settlementPay
  };
};

/**
 * Helper kiểm tra xem khoảng ngày nghỉ có chạm vào Kỳ Lương (PayrollPeriod) đã KHÓA hay không:
 * Nếu kỳ lương của tháng đó đã LOCKED -> Chặn tuyệt đối mọi thao tác thêm/sửa/duyệt/thu hồi đơn
 */
export async function isPayrollPeriodLocked(startDate: Date, endDate: Date): Promise<boolean> {
  const sParts = parseCalendarDateToUtc(startDate);
  const eParts = parseCalendarDateToUtc(endDate);
  const sY = sParts ? sParts.year : new Date(startDate).getUTCFullYear();
  const sM = sParts ? sParts.month : (new Date(startDate).getUTCMonth() + 1);
  const eY = eParts ? eParts.year : new Date(endDate).getUTCFullYear();
  const eM = eParts ? eParts.month : (new Date(endDate).getUTCMonth() + 1);

  const monthKeys = new Set<string>();
  let curY = sY;
  let curM = sM;
  while (curY < eY || (curY === eY && curM <= eM)) {
    monthKeys.add(`${curM}-${curY}`);
    monthKeys.add(`${String(curM).padStart(2, '0')}-${curY}`);
    monthKeys.add(`${curY}-${String(curM).padStart(2, '0')}`);
    monthKeys.add(`${curY}-${curM}`);
    curM++;
    if (curM > 12) {
      curM = 1;
      curY++;
    }
  }

  const lockedPeriod = await prisma.payrollPeriod.findFirst({
    where: {
      monthYear: { in: Array.from(monthKeys) },
      status: 'LOCKED'
    }
  });
  return !!lockedPeriod;
}

/**
 * Helper kiểm tra trùng lặp khoảng ngày nghỉ với các đơn PENDING hoặc APPROVED khác của nhân viên
 * (Cho phép 2 đơn nửa ngày tách biệt Sáng + Chiều trên cùng 1 ngày không trùng nhau)
 */
export async function checkLeaveOverlap(
  employeeId: string,
  startDate: Date,
  endDate: Date,
  excludeId?: string,
  requestSessions?: { startSession?: string; endSession?: string; session?: string }
): Promise<any> {
  const sParts = parseCalendarDateToUtc(startDate);
  const eParts = parseCalendarDateToUtc(endDate);
  const start = sParts ? sParts.utcDate : new Date(startDate);
  const end = eParts
    ? new Date(Date.UTC(eParts.year, eParts.month - 1, eParts.day, 23, 59, 59, 999))
    : new Date(endDate);

  const where: any = {
    employeeId,
    status: { in: ['PENDING', 'APPROVED'] },
    startDate: { lte: end },
    endDate: { gte: start }
  };
  if (excludeId) {
    where.id = { not: excludeId };
  }

  const candidates = await prisma.leaveRequest.findMany({
    where,
    include: {
      leaveTypeConfig: { select: { name: true, code: true } }
    }
  });

  if (candidates.length === 0) return null;

  const isSingleReqDay = sParts && eParts && sParts.dateStr === eParts.dateStr;
  const reqSession = requestSessions?.session || (requestSessions?.startSession === requestSessions?.endSession ? requestSessions?.startSession : 'ALL_DAY');

  for (const cand of candidates) {
    const cStart = parseCalendarDateToUtc(cand.startDate)?.dateStr;
    const cEnd = parseCalendarDateToUtc(cand.endDate)?.dateStr;
    const isSingleCandDay = cStart && cEnd && cStart === cEnd;
    const candSession = cand.session || (cand.startSession === cand.endSession ? cand.startSession : 'ALL_DAY');

    if (
      isSingleReqDay &&
      isSingleCandDay &&
      sParts?.dateStr === cStart &&
      ((reqSession === 'MORNING' && candSession === 'AFTERNOON') ||
        (reqSession === 'AFTERNOON' && candSession === 'MORNING'))
    ) {
      continue;
    }
    return cand;
  }

  return null;
}

export interface WorkingDayEntry {
  year: number;
  dateStr: string;
  utcDate: Date;
  fraction: number;
  dayMult: number;
}

export const calculateWorkingDaysBreakdown = async (
  startDate: Date,
  endDate: Date,
  startSession: string = 'MORNING',
  endSession: string = 'AFTERNOON'
): Promise<{
  totalWorkingDays: number;
  perYearDays: Map<number, number>;
  dayEntries: WorkingDayEntry[];
}> => {
  const sParts = parseCalendarDateToUtc(startDate);
  const eParts = parseCalendarDateToUtc(endDate);
  if (!sParts || !eParts) {
    return { totalWorkingDays: 0, perYearDays: new Map(), dayEntries: [] };
  }

  const start = sParts.utcDate;
  const end = new Date(Date.UTC(eParts.year, eParts.month - 1, eParts.day, 23, 59, 59, 999));

  const [holidays, satModeRaw, satMultiplierRaw, satAnchorRaw] = await Promise.all([
    prisma.holiday.findMany({
      where: {
        date: { gte: start, lte: end }
      }
    }),
    getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING'),
    getSettingValue('SATURDAY_WORK_MULTIPLIER', 2),
    getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07')
  ]);

  const holidaySet = new Set(holidays.map(h => h.date.toISOString().split('T')[0]));
  const cachedSatParams = {
    satMode: String(satModeRaw || 'ALTERNATING').toUpperCase().trim(),
    satMultiplier: Number(satMultiplierRaw ?? 2),
    satAnchor: String(satAnchorRaw || '2026-11-07').trim()
  };

  const dayEntries: WorkingDayEntry[] = [];
  const perYearDays = new Map<number, number>();
  let totalWorkingDays = 0;

  const startEndOnly = new Date(Date.UTC(eParts.year, eParts.month - 1, eParts.day, 0, 0, 0, 0));
  const cur = new Date(start.getTime());

  while (cur.getTime() <= startEndOnly.getTime()) {
    const y = cur.getUTCFullYear();
    const m = cur.getUTCMonth() + 1;
    const d = cur.getUTCDate();
    const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dow = cur.getUTCDay();

    if (!holidaySet.has(dateStr) && dow !== 0) {
      const dayMult = dow === 6
        ? await getDayWorkMultiplier(toVnMiddayDate(y, m, d), cachedSatParams)
        : 1.0;

      if (dayMult > 0) {
        let fraction = 1.0;
        const isFirst = cur.getTime() === start.getTime();
        const isLast = cur.getTime() === startEndOnly.getTime();
        if (isFirst && isLast) {
          if (
            (startSession === 'MORNING' && endSession === 'MORNING') ||
            (startSession === 'AFTERNOON' && endSession === 'AFTERNOON')
          ) {
            fraction = 0.5;
          }
        } else {
          if (isFirst && startSession === 'AFTERNOON') fraction = 0.5;
          else if (isLast && endSession === 'MORNING') fraction = 0.5;
        }

        totalWorkingDays += fraction;
        perYearDays.set(y, (perYearDays.get(y) || 0) + fraction);
        dayEntries.push({
          year: y,
          dateStr,
          utcDate: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)),
          fraction,
          dayMult
        });
      }
    }

    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return { totalWorkingDays, perYearDays, dayEntries };
};

export const calculateWorkingDays = async (
  startDate: Date,
  endDate: Date,
  startSession: string = 'MORNING',
  endSession: string = 'AFTERNOON'
): Promise<number> => {
  const { totalWorkingDays } = await calculateWorkingDaysBreakdown(startDate, endDate, startSession, endSession);
  return totalWorkingDays;
};

// 1. Lấy danh sách đơn xin nghỉ phép (HR / Quản lý xem toàn bộ; Nhân viên chỉ xem đơn của mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const userRole = req.user?.role?.toUpperCase();
    const where: any = {};

    if (userRole === 'EMPLOYEE') {
      where.employeeId = req.user.employeeId;
    }

    const leaves = await prisma.leaveRequest.findMany({
      where,
      include: {
        employee: {
          select: { 
            id: true, 
            fullName: true, 
            code: true, 
            departmentId: true,
            department: { select: { id: true, name: true } } 
          }
        },
        leaveTypeConfig: {
          select: { 
            id: true, 
            name: true, 
            code: true, 
            deductAnnualLeave: true, 
            paidBy: true, 
            maxDaysPerOccasion: true,
            requiresAttachment: true 
          }
        }
      },
      orderBy: { startDate: 'desc' }
    });
    res.json(leaves);
  } catch (error) {
    console.error('Error fetching leave requests:', error);
    res.status(500).json({ error: 'Lỗi khi lấy danh sách đơn nghỉ phép' });
  }
});

// 2. Lấy dữ liệu nghỉ phép của một nhân viên (Cổng ESS cá nhân - Chặn IDOR)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId } = req.params;
    const userRole = req.user?.role?.toUpperCase();

    if (userRole === 'EMPLOYEE' && req.user?.employeeId !== employeeId) {
      return res.status(403).json({ error: 'Bạn không có quyền xem thông tin phép của nhân viên khác.' });
    }

    const currentYear = getVnNowParts().year;

    const [emp, requests, existingBalance] = await Promise.all([
      prisma.employee.findUnique({
        where: { id: employeeId },
        select: { id: true, joinDate: true, officialJoinDate: true }
      }),
      prisma.leaveRequest.findMany({
        where: { employeeId },
        include: {
          leaveTypeConfig: {
            select: { id: true, name: true, code: true, deductAnnualLeave: true, paidBy: true }
          }
        },
        orderBy: { startDate: 'desc' }
      }),
      prisma.leaveBalance.findFirst({
        where: { employeeId, year: currentYear }
      })
    ]);

    const quota = await calculateDynamicLeaveQuota(emp?.joinDate, currentYear, emp?.officialJoinDate);

    let balance = existingBalance;
    if (!balance && emp) {
      balance = await prisma.leaveBalance.create({
        data: { employeeId, year: currentYear, totalDays: quota.totalDays, usedDays: 0 }
      });
    } else if (balance && Number(balance.totalDays) === 0 && quota.totalDays > 0) {
      balance = await prisma.leaveBalance.update({
        where: { id: balance.id },
        data: { totalDays: quota.totalDays }
      });
    }

    return res.json({
      requests,
      balance: balance || { totalDays: quota.totalDays, usedDays: 0, year: currentYear },
      quotaInfo: quota
    });
  } catch (error) {
    console.error('Error fetching employee leave:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin phép cá nhân' });
  }
});

// 3. Nhân viên nộp đơn xin nghỉ phép (Chống trùng lịch, Khóa kỳ lương, Tách rõ trừ phép năm)
router.post('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { 
      employeeId, 
      leaveType, 
      leaveTypeId, 
      leaveTypeCode,
      startDate, 
      endDate, 
      reason, 
      session, 
      startSession: rawStartSession, 
      endSession: rawEndSession, 
      handoverPerson 
    } = req.body;
    const userRole = req.user?.role?.toUpperCase();
    
    let empId = employeeId;
    if (userRole === 'EMPLOYEE' || !empId) {
      empId = req.user?.employeeId;
    }
    
    if (!empId || !startDate || !endDate) {
      return res.status(400).json({ error: 'Vui lòng cung cấp đầy đủ thông tin nhân viên, ngày bắt đầu và kết thúc.' });
    }

    const startParsed = parseCalendarDateToUtc(startDate);
    const endParsed = parseCalendarDateToUtc(endDate);
    if (!startParsed || !endParsed) {
      return res.status(400).json({ error: 'Định dạng ngày bắt đầu hoặc ngày kết thúc không hợp lệ.' });
    }
    const start = startParsed.utcDate;
    const end = endParsed.utcDate;

    if (start > end) {
      return res.status(400).json({ error: 'Ngày bắt đầu nghỉ không thể sau ngày kết thúc.' });
    }

    const empRecord = await prisma.employee.findUnique({
      where: { id: empId },
      select: { id: true, status: true, joinDate: true, officialJoinDate: true }
    });
    if (!empRecord || empRecord.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân viên không tồn tại hoặc đã nghỉ việc, không thể đăng ký nghỉ phép.' });
    }

    // Xác định phiên bắt đầu và phiên kết thúc (Hỗ trợ nghỉ nửa ngày liên ngày)
    let startSession = rawStartSession || 'MORNING';
    let endSession = rawEndSession || 'AFTERNOON';
    if (session === 'MORNING') {
      startSession = 'MORNING';
      endSession = 'MORNING';
    } else if (session === 'AFTERNOON') {
      startSession = 'AFTERNOON';
      endSession = 'AFTERNOON';
    }

    if (startParsed.dateStr === endParsed.dateStr && startSession === 'AFTERNOON' && endSession === 'MORNING') {
      return res.status(400).json({ error: 'Trong cùng 1 ngày, phiên bắt đầu (Chiều) không thể sau phiên kết thúc (Sáng).' });
    }

    // 1. Kiểm tra Khóa kỳ lương (Payroll Lock)
    if (await isPayrollPeriodLocked(start, end)) {
      return res.status(403).json({
        error: 'Kỳ công/lương của khoảng thời gian này đã được KHÓA và quyết toán chi trả (Payroll Locked). Không thể nộp đơn xin nghỉ vào khoảng thời gian này!'
      });
    }

    // 2. Kiểm tra Trùng lặp khoảng ngày (Overlap Validation)
    const overlap = await checkLeaveOverlap(empId, start, end, undefined, { startSession, endSession, session });
    if (overlap) {
      const typeName = overlap.leaveTypeConfig?.name || (overlap.leaveType === 'PAID' ? 'Nghỉ phép năm' : 'Nghỉ không lương');
      const sStr = parseCalendarDateToUtc(overlap.startDate)?.dateStr || '';
      const eStr = parseCalendarDateToUtc(overlap.endDate)?.dateStr || '';
      return res.status(400).json({
        error: `Khoảng ngày nghỉ này bị TRÙNG với đơn "${typeName}" (${sStr} - ${eStr}) đang ở trạng thái ${overlap.status === 'APPROVED' ? 'ĐÃ DUYỆT' : 'CHỜ DUYỆT'}!`
      });
    }

    const isSingleHalfDay = startParsed.dateStr === endParsed.dateStr && (startSession === endSession);
    const { totalWorkingDays: workingDaysCount, perYearDays } = await calculateWorkingDaysBreakdown(
      start,
      end,
      startSession,
      endSession
    );

    if (workingDaysCount <= 0) {
      return res.status(400).json({ 
        error: 'Khoảng thời gian bạn chọn chỉ rơi vào ngày nghỉ hàng tuần hoặc ngày Lễ Tết. Không cần nộp đơn nghỉ phép!' 
      });
    }

    // 3. Tìm cấu hình loại phép (LeaveTypeConfig)
    await ensureDefaultLeaveTypes();
    let config = null;
    if (leaveTypeId) {
      config = await prisma.leaveTypeConfig.findUnique({ where: { id: leaveTypeId } });
    } else if (leaveTypeCode) {
      config = await prisma.leaveTypeConfig.findUnique({ where: { code: leaveTypeCode } });
    }
    if (!config) {
      const fallbackCode = leaveType === 'UNPAID' ? 'UNPAID' : 'ANNUAL';
      config = await prisma.leaveTypeConfig.findUnique({ where: { code: fallbackCode } });
    }

    if (config && config.status !== 'Hoạt động') {
      return res.status(400).json({ error: `Loại phép "${config.name}" hiện đang tạm dừng, không thể đăng ký.` });
    }

    // 4. Kiểm tra giới hạn số ngày tối đa cho mỗi lần (Điều 115 BLLĐ: Kết hôn max 3 ngày, Tang max 3 ngày, Con kết hôn max 1 ngày)
    if (config?.maxDaysPerOccasion && workingDaysCount > config.maxDaysPerOccasion) {
      return res.status(400).json({
        error: `Theo quy định công ty & Điều 115 BLLĐ 2019, loại phép "${config.name}" chỉ được nghỉ tối đa ${config.maxDaysPerOccasion} ngày/lần. Đơn của bạn xin nghỉ ${workingDaysCount} ngày công.`
      });
    }

    const quota = await calculateDynamicLeaveQuota(empRecord.joinDate, startParsed.year, empRecord.officialJoinDate);

    // Xác định cờ có trừ phép năm hay không
    const deductAnnual = config ? config.deductAnnualLeave : (leaveType === 'PAID');

    // Nếu là loại phép TRỪ PHÉP NĂM nhưng chưa đủ điều kiện làm việc chính thức
    if (deductAnnual && !quota.isEligible) {
      return res.status(400).json({ error: quota.eligibilityMessage });
    }

    // Kiểm tra ngưỡng duyệt cấp Giám đốc & Bàn giao công việc
    const requiresDirectorApproval = workingDaysCount > quota.approvalThreshold;
    if (requiresDirectorApproval && !handoverPerson?.trim() && (!reason || !String(reason).includes('Bàn giao'))) {
      return res.status(400).json({
        error: `Theo quy định công ty, đơn xin nghỉ trên ${quota.approvalThreshold} ngày làm việc (${workingDaysCount} ngày) bắt buộc phải chỉ định Người nhận bàn giao công việc và trình cấp Giám đốc phê duyệt.`
      });
    }

    let formattedReason = reason ? String(reason).trim() : '';
    if (handoverPerson?.trim() && !formattedReason.includes('Bàn giao:')) {
      formattedReason = `[Bàn giao: ${String(handoverPerson).trim()}] ${formattedReason}`.trim();
    }
    if (requiresDirectorApproval && !formattedReason.includes('Cấp duyệt: BGĐ')) {
      formattedReason = `${formattedReason} [Cấp duyệt: BGĐ (> ${quota.approvalThreshold} ngày)]`.trim();
    }

    const result = await prisma.$transaction(async (tx) => {
      // Chỉ kiểm tra và Soft-lock Quỹ phép năm NẾU loại phép có cờ deductAnnualLeave = true (ưu tiên trừ carryForward trước hạn 03-31)
      let totalDeductedFromAnnual = 0;
      let totalDeductedFromCarry = 0;

      if (deductAnnual) {
        const expiryMmDd = /^\d{2}-\d{2}$/.test(quota.carryExpirySetting) ? quota.carryExpirySetting : '03-31';
        const reqStartMmDd = `${String(startParsed.month).padStart(2, '0')}-${String(startParsed.day).padStart(2, '0')}`;

        for (const [yr, yrDays] of perYearDays.entries()) {
          const yrQuota = yr === startParsed.year
            ? quota
            : await calculateDynamicLeaveQuota(empRecord.joinDate, yr, empRecord.officialJoinDate);

          let balance = await tx.leaveBalance.findFirst({
            where: { employeeId: empId, year: yr }
          });

          if (!balance) {
            balance = await tx.leaveBalance.create({
              data: { employeeId: empId, year: yr, totalDays: yrQuota.totalDays, usedDays: 0 }
            });
          } else if (Number(balance.totalDays) < yrQuota.totalDays) {
            balance = await tx.leaveBalance.update({
              where: { id: balance.id },
              data: { totalDays: yrQuota.totalDays }
            });
          }

          const carryAvailable = reqStartMmDd <= expiryMmDd
            ? Math.max(0, Number(balance.carryForwardDays || 0) - Number(balance.carryForwardUsed || 0))
            : 0;
          const annualAvailable = Math.max(0, Number(balance.totalDays) - Number(balance.usedDays));
          const totalAvailable = Number((annualAvailable + carryAvailable).toFixed(2));

          if (yrDays > totalAvailable) {
            throw new Error(
              `Không đủ số dư ngày phép năm! Quỹ phép năm ${yr} còn ${totalAvailable} ngày (phép năm: ${annualAvailable}, phép tồn: ${carryAvailable}), nhưng đơn yêu cầu ${yrDays} ngày. Vui lòng chọn nghỉ Không lương (UNPAID) hoặc điều chỉnh số ngày.`
            );
          }

          const deductCarry = Math.min(yrDays, carryAvailable);
          const deductCurrent = Number((yrDays - deductCarry).toFixed(2));
          totalDeductedFromCarry += deductCarry;
          totalDeductedFromAnnual += deductCurrent;

          // Soft-lock số ngày phép (trừ phép tồn trước rồi tới phép năm hiện tại)
          await tx.leaveBalance.update({
            where: { id: balance.id },
            data: {
              carryForwardUsed: Number((Number(balance.carryForwardUsed || 0) + deductCarry).toFixed(2)),
              usedDays: Number((Number(balance.usedDays) + deductCurrent).toFixed(2))
            }
          });
        }
      }

      // Tạo đơn xin nghỉ kèm snapshot cấu hình tại thời điểm nộp (chống rò rỉ phép khi sửa Holiday/LeaveTypeConfig)
      const newRequest = await tx.leaveRequest.create({
        data: {
          employeeId: empId,
          leaveType: config?.paid ? 'PAID' : 'UNPAID',
          leaveTypeId: config?.id || null,
          session: isSingleHalfDay ? (startSession === 'MORNING' ? 'MORNING' : 'AFTERNOON') : 'ALL_DAY',
          startSession,
          endSession,
          startDate: start,
          endDate: end,
          deductedDays: deductAnnual ? totalDeductedFromAnnual : 0,
          deductedCarryDays: deductAnnual ? totalDeductedFromCarry : 0,
          snapshotDeductAnnual: deductAnnual,
          snapshotPaidBy: config?.paidBy || (config?.paid ? 'COMPANY' : 'NONE'),
          reason: formattedReason || null,
          status: 'PENDING'
        },
        include: {
          leaveTypeConfig: true
        }
      });

      return newRequest;
    });

    await createAuditLog({
      action: 'SUBMIT_LEAVE_REQUEST',
      tableName: 'LeaveRequest',
      recordId: result.id,
      accountId: req.user?.accountId,
      details: `Đăng ký nghỉ phép [${config?.name || leaveType}]: ${workingDaysCount} ngày công từ ${startDate} đến ${endDate}. ${deductAnnual ? '(Trừ phép năm)' : '(Không trừ phép năm)'}`
    });

    return res.status(201).json({
      message: `Nộp đơn xin nghỉ phép thành công (${workingDaysCount} ngày làm việc).`,
      request: result,
      workingDays: workingDaysCount
    });
  } catch (error: any) {
    console.error('Error submitting leave:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi nộp đơn xin nghỉ' });
  }
});

// 4. Phê duyệt / Từ chối đơn phép (Khóa kỳ lương, Đồng bộ đúng bản chất công, Hoàn trả phép chuẩn)
router.put('/:id/status', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { status } = req.body; // APPROVED | REJECTED
    const approverId = req.user?.employeeId || null;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái phê duyệt không hợp lệ.' });
    }

    const leaveReqCheck = await prisma.leaveRequest.findUnique({ 
      where: { id },
      include: { leaveTypeConfig: true }
    });
    if (!leaveReqCheck) {
      return res.status(404).json({ error: 'Không tìm thấy đơn nghỉ phép.' });
    }

    // 1. Kiểm tra Khóa kỳ lương (Payroll Lock)
    if (await isPayrollPeriodLocked(leaveReqCheck.startDate, leaveReqCheck.endDate)) {
      return res.status(403).json({
        error: 'Kỳ công/lương của khoảng thời gian này đã được KHÓA và quyết toán chi trả (Payroll Locked). Không thể phê duyệt hoặc thu hồi đơn này!'
      });
    }

    const isRevokeApproved = leaveReqCheck.status === 'APPROVED' && status === 'REJECTED';
    if (leaveReqCheck.status !== 'PENDING' && !isRevokeApproved) {
      return res.status(400).json({ error: 'Đơn nghỉ phép này đã được xử lý trước đó.' });
    }

    // Đơn nghỉ dài ngày (> LEAVE_APPROVAL_THRESHOLD) yêu cầu cấp BGĐ / Admin duyệt (chặn MANAGER tự duyệt vượt cấp)
    const approverRole = String(req.user?.role || '').toUpperCase();
    if (
      status === 'APPROVED' &&
      String(leaveReqCheck.reason || '').includes('[Cấp duyệt: BGĐ') &&
      !['ADMIN', 'SUPER_ADMIN'].includes(approverRole)
    ) {
      return res.status(403).json({
        error: 'Đơn nghỉ phép dài ngày vượt ngưỡng cho phép yêu cầu cấp Ban Giám đốc / Quản trị viên (ADMIN) phê duyệt.'
      });
    }

    // Chống tự phê duyệt
    if (req.user?.employeeId && leaveReqCheck.employeeId === req.user.employeeId) {
      return res.status(403).json({ error: 'Người nộp đơn không thể tự phê duyệt hoặc thu hồi đơn nghỉ phép của chính mình.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const leaveReq = await tx.leaveRequest.findUnique({
        where: { id },
        include: { leaveTypeConfig: true }
      });
      if (!leaveReq) throw new Error('Không tìm thấy đơn phép');

      const expectedCurrentStatus = isRevokeApproved ? 'APPROVED' : 'PENDING';
      const claim = await tx.leaveRequest.updateMany({
        where: { id, status: expectedCurrentStatus },
        data: { status, approverId }
      });
      if (claim.count === 0) {
        throw new Error('Đơn nghỉ phép này đã được xử lý trước đó.');
      }

      const breakdown = await calculateWorkingDaysBreakdown(
        leaveReq.startDate,
        leaveReq.endDate,
        leaveReq.startSession || 'MORNING',
        leaveReq.endSession || 'AFTERNOON'
      );

      const deductAnnual = leaveReq.snapshotDeductAnnual !== null && leaveReq.snapshotDeductAnnual !== undefined
        ? Boolean(leaveReq.snapshotDeductAnnual)
        : (leaveReq.leaveTypeConfig ? leaveReq.leaveTypeConfig.deductAnnualLeave : (leaveReq.leaveType === 'PAID'));
      const paidBy = leaveReq.snapshotPaidBy || leaveReq.leaveTypeConfig?.paidBy || (leaveReq.leaveType === 'PAID' ? 'COMPANY' : 'NONE');

      // Nếu TỪ CHỐI hoặc THU HỒI đơn có trừ phép năm -> HOÀN LẠI đúng số ngày đã trừ theo snapshot (không bị lệch khi sửa Holiday/LeaveType)
      if (status === 'REJECTED' && deductAnnual) {
        const hasSnapshot = leaveReq.deductedDays !== null && leaveReq.deductedDays !== undefined;
        if (hasSnapshot && breakdown.perYearDays.size <= 1) {
          const targetYr = Array.from(breakdown.perYearDays.keys())[0] || new Date(leaveReq.startDate).getUTCFullYear();
          const balance = await tx.leaveBalance.findFirst({
            where: { employeeId: leaveReq.employeeId, year: targetYr }
          });
          if (balance) {
            const refundAnnual = Number(leaveReq.deductedDays || 0);
            const refundCarry = Number(leaveReq.deductedCarryDays || 0);
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: {
                usedDays: Math.max(0, Number((Number(balance.usedDays) - refundAnnual).toFixed(2))),
                carryForwardUsed: Math.max(0, Number((Number(balance.carryForwardUsed || 0) - refundCarry).toFixed(2)))
              }
            });
          }
        } else {
          for (const [yr, yrDays] of breakdown.perYearDays.entries()) {
            const balance = await tx.leaveBalance.findFirst({
              where: { employeeId: leaveReq.employeeId, year: yr }
            });
            if (balance) {
              await tx.leaveBalance.update({
                where: { id: balance.id },
                data: { usedDays: Math.max(0, Number(balance.usedDays) - yrDays) }
              });
            }
          }
        }
      }

      // Nếu THU HỒI đơn đã duyệt -> Rollback trạng thái ON_LEAVE trên Bảng Chấm Công chuẩn theo từng ngày
      if (isRevokeApproved) {
        for (const entry of breakdown.dayEntries) {
          const nextUtc = new Date(entry.utcDate.getTime() + 86400000);
          const existingAtt = await tx.attendance.findFirst({
            where: {
              employeeId: leaveReq.employeeId,
              OR: [
                { date: entry.utcDate },
                { date: { gte: entry.utcDate, lt: nextUtc } }
              ]
            }
          });

          if (existingAtt && existingAtt.status === 'ON_LEAVE') {
            const leaveCredit = paidBy === 'COMPANY' ? Number((entry.fraction * entry.dayMult).toFixed(2)) : 0.0;
            // Kiểm tra xem cùng ngày còn đơn nghỉ phép APPROVED nào khác (ví dụ nửa ngày còn lại) không
            const dayEndUtc = new Date(entry.utcDate.getTime() + 86399999);
            const otherApprovedLeaves = await tx.leaveRequest.findMany({
              where: {
                employeeId: leaveReq.employeeId,
                id: { not: leaveReq.id },
                status: 'APPROVED',
                startDate: { lte: dayEndUtc },
                endDate: { gte: entry.utcDate }
              },
              include: { leaveTypeConfig: { select: { paidBy: true } } }
            });
            const hasOtherLeave = otherApprovedLeaves.length > 0;
            if (existingAtt.checkIn || existingAtt.checkOut) {
              const remainingWork = Math.max(0, Number((Number(existingAtt.workingDay) - leaveCredit).toFixed(2)));
              await tx.attendance.update({
                where: { id: existingAtt.id },
                data: {
                  status: hasOtherLeave
                    ? 'ON_LEAVE'
                    : (remainingWork > 0 && remainingWork < 1.0 * entry.dayMult ? 'EARLY_LEAVE' : 'NORMAL'),
                  workingDay: remainingWork
                }
              });
            } else if (hasOtherLeave) {
              const otherCredit = otherApprovedLeaves.reduce((sum, ol) => {
                const olPaid = ol.leaveTypeConfig ? ol.leaveTypeConfig.paidBy === 'COMPANY' : ol.leaveType === 'PAID';
                return sum + (olPaid ? Number((0.5 * entry.dayMult).toFixed(2)) : 0);
              }, 0);
              await tx.attendance.update({
                where: { id: existingAtt.id },
                data: { status: 'ON_LEAVE', workingDay: otherCredit }
              });
            } else {
              await tx.attendance.delete({ where: { id: existingAtt.id } });
            }
          }
        }
      }

      const updatedReq = await tx.leaveRequest.findUniqueOrThrow({
        where: { id },
        include: { leaveTypeConfig: true }
      });

      // Nếu DUYỆT -> Đồng bộ vào bảng Attendance theo chế độ paidBy và từng ngày chuẩn UTC
      if (status === 'APPROVED') {
        for (const entry of breakdown.dayEntries) {
          const workingDayValue = paidBy === 'COMPANY'
            ? Number((entry.fraction * entry.dayMult).toFixed(2))
            : 0.0;
          const nextUtc = new Date(entry.utcDate.getTime() + 86400000);

          const existingAtt = await tx.attendance.findFirst({
            where: {
              employeeId: leaveReq.employeeId,
              OR: [
                { date: entry.utcDate },
                { date: { gte: entry.utcDate, lt: nextUtc } }
              ]
            }
          });

          if (existingAtt) {
            let finalWorkingDay = workingDayValue;
            if (entry.fraction < 1.0 && Number(existingAtt.workingDay) > 0) {
              finalWorkingDay = Math.min(1.0 * entry.dayMult, Number(existingAtt.workingDay) + workingDayValue);
            }

            await tx.attendance.update({
              where: { id: existingAtt.id },
              data: {
                date: entry.utcDate,
                status: 'ON_LEAVE',
                workingDay: Number(finalWorkingDay.toFixed(2))
              }
            });
          } else {
            await tx.attendance.create({
              data: {
                employeeId: leaveReq.employeeId,
                date: entry.utcDate,
                status: 'ON_LEAVE',
                workingDay: workingDayValue
              }
            });
          }
        }
      }

      return updatedReq;
    });

    const actionName = isRevokeApproved ? 'REVOKE_LEAVE_REQUEST' : (status === 'APPROVED' ? 'APPROVE_LEAVE_REQUEST' : 'REJECT_LEAVE_REQUEST');
    const actionDetails = isRevokeApproved 
      ? `Thu hồi đơn nghỉ phép #${id}, hoàn lại ngày phép và rollback bảng chấm công.`
      : `${status === 'APPROVED' ? 'Phê duyệt' : 'Từ chối'} đơn nghỉ phép #${id} [${leaveReqCheck.leaveTypeConfig?.name || leaveReqCheck.leaveType}].`;

    await createAuditLog({
      action: actionName,
      tableName: 'LeaveRequest',
      recordId: id,
      accountId: req.user?.accountId,
      details: actionDetails
    });

    const successMsg = isRevokeApproved 
      ? 'Đã thu hồi đơn nghỉ phép, hoàn trả số dư phép và rollback bảng công thành công.'
      : `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} đơn nghỉ phép.`;

    return res.json({ message: successMsg, request: result });
  } catch (error: any) {
    console.error('Error reviewing leave:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi cập nhật trạng thái đơn' });
  }
});

// 5. Hủy đơn xin nghỉ phép (Nếu còn ở trạng thái PENDING & kiểm tra Khóa kỳ lương)
router.delete('/:id', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const leaveReq = await prisma.leaveRequest.findUnique({ 
      where: { id },
      include: { leaveTypeConfig: true }
    });
    if (!leaveReq) {
      return res.status(404).json({ error: 'Không tìm thấy đơn nghỉ phép.' });
    }

    if (leaveReq.status !== 'PENDING') {
      return res.status(400).json({ error: 'Chỉ có thể hủy đơn nghỉ phép đang ở trạng thái chờ duyệt (PENDING).' });
    }

    // Kiểm tra Khóa kỳ lương
    if (await isPayrollPeriodLocked(leaveReq.startDate, leaveReq.endDate)) {
      return res.status(403).json({
        error: 'Kỳ công/lương của khoảng thời gian này đã được KHÓA (Payroll Locked). Không thể hủy đơn này!'
      });
    }

    const userRole = req.user?.role?.toUpperCase();
    const isHrOrAdmin = ['ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'HR_STAFF'].includes(userRole);
    if (!isHrOrAdmin && leaveReq.employeeId !== req.user?.employeeId) {
      return res.status(403).json({ error: 'Bạn không có quyền hủy đơn nghỉ phép của nhân viên khác.' });
    }

    await prisma.$transaction(async (tx) => {
      const deleted = await tx.leaveRequest.deleteMany({
        where: { id, status: 'PENDING' }
      });
      if (deleted.count === 0) {
        throw new Error('Chỉ có thể hủy đơn nghỉ phép đang ở trạng thái chờ duyệt (PENDING).');
      }

      const deductAnnual = leaveReq.snapshotDeductAnnual !== null && leaveReq.snapshotDeductAnnual !== undefined
        ? Boolean(leaveReq.snapshotDeductAnnual)
        : (leaveReq.leaveTypeConfig ? leaveReq.leaveTypeConfig.deductAnnualLeave : (leaveReq.leaveType === 'PAID'));
      if (deductAnnual) {
        const { perYearDays } = await calculateWorkingDaysBreakdown(
          leaveReq.startDate,
          leaveReq.endDate,
          leaveReq.startSession || 'MORNING',
          leaveReq.endSession || 'AFTERNOON'
        );
        const hasSnapshot = leaveReq.deductedDays !== null && leaveReq.deductedDays !== undefined;
        if (hasSnapshot && perYearDays.size <= 1) {
          const targetYr = Array.from(perYearDays.keys())[0] || new Date(leaveReq.startDate).getUTCFullYear();
          const balance = await tx.leaveBalance.findFirst({
            where: { employeeId: leaveReq.employeeId, year: targetYr }
          });
          if (balance) {
            const refundAnnual = Number(leaveReq.deductedDays || 0);
            const refundCarry = Number(leaveReq.deductedCarryDays || 0);
            await tx.leaveBalance.update({
              where: { id: balance.id },
              data: {
                usedDays: Math.max(0, Number((Number(balance.usedDays) - refundAnnual).toFixed(2))),
                carryForwardUsed: Math.max(0, Number((Number(balance.carryForwardUsed || 0) - refundCarry).toFixed(2)))
              }
            });
          }
        } else {
          for (const [yr, yrDays] of perYearDays.entries()) {
            const balance = await tx.leaveBalance.findFirst({
              where: { employeeId: leaveReq.employeeId, year: yr }
            });

            if (balance) {
              await tx.leaveBalance.update({
                where: { id: balance.id },
                data: { usedDays: Math.max(0, Number(balance.usedDays) - yrDays) }
              });
            }
          }
        }
      }
    });

    await createAuditLog({
      action: 'CANCEL_LEAVE_REQUEST',
      tableName: 'LeaveRequest',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Hủy đơn nghỉ phép #${id}`
    });

    return res.json({ message: 'Hủy đơn nghỉ phép thành công.' });
  } catch (error: any) {
    console.error('Error canceling leave:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi hủy đơn nghỉ phép' });
  }
});

export default router;
