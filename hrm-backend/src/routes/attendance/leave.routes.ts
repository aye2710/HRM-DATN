import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue, parseSettingNumber, getDayWorkMultiplier } from '../system/setting.routes';
import { ensureDefaultLeaveTypes } from './leave-config.routes';
import { getVnNowParts, parseCalendarDateToUtc, toVnMiddayDate } from '../../utils/date';
import { calculateShiftWorkTime, calculateEarnedWorkingDay } from './attendance.routes';

const router = Router();

const managerOrHr = adminOnly;

class LeaveValidationError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface LeaveDeductionEntry {
  year: number;
  annualDays: number;
  carryDays: number;
}

async function ensureLeaveBalanceForYear(
  dbClient: any,
  employeeId: string,
  year: number,
  quota: { totalDays: number; maxCarryDays: number }
) {
  const vnNow = getVnNowParts();
  const isFutureYear = year > vnNow.year;

  let balance = await dbClient.leaveBalance.findFirst({
    where: { employeeId, year }
  });

  const computeCarryFromPrev = async () => {
    if (isFutureYear) return 0;
    const prevBalance = await dbClient.leaveBalance.findFirst({
      where: { employeeId, year: year - 1 }
    });
    if (!prevBalance) return 0;
    const prevRemain = Math.max(0, Number(prevBalance.totalDays || 0) - Number(prevBalance.usedDays || 0));
    return Number(Math.min(quota.maxCarryDays, prevRemain).toFixed(2));
  };

  if (!balance) {
    // Năm tương lai (year > vnNow.year): KHÔNG ghi cứng totalDays ứng trước hay snapshot carryForwardDays sớm;
    // chỉ tạo bản ghi giữ chỗ (totalDays = 0, carryForwardDays = 0) để ghi nhận usedDays đã soft-lock.
    const carryForwardDays = await computeCarryFromPrev();

    balance = await dbClient.leaveBalance.upsert({
      where: { employeeId_year: { employeeId, year } },
      create: {
        employeeId,
        year,
        totalDays: isFutureYear ? 0 : quota.totalDays,
        usedDays: 0,
        carryForwardDays,
        carryForwardUsed: 0
      },
      update: {}
    });
  }

  // Chỉ đồng bộ tăng totalDays & rollover phép tồn thực tế khi đã bước vào năm tương ứng (year <= vnNow.year)
  if (!isFutureYear) {
    const updates: Record<string, any> = {};
    const wasFuturePlaceholder =
      Number(balance.totalDays || 0) === 0 &&
      Number(balance.carryForwardDays || 0) === 0 &&
      Number(balance.carryForwardUsed || 0) === 0;

    if (Number(balance.totalDays) < quota.totalDays) {
      updates.totalDays = quota.totalDays;
    }
    if (wasFuturePlaceholder) {
      const rolledCarry = await computeCarryFromPrev();
      if (rolledCarry > 0) {
        updates.carryForwardDays = rolledCarry;
      }
    }
    if (Object.keys(updates).length > 0) {
      balance = await dbClient.leaveBalance.update({
        where: { id: balance.id },
        data: updates
      });
    }
  }

  return balance;
}

async function refundLeaveBalanceInTx(
  tx: any,
  leaveReq: any,
  breakdown: { perYearDays: Map<number, number> }
) {
  const rawBreakdown = Array.isArray(leaveReq.deductionBreakdown)
    ? (leaveReq.deductionBreakdown as LeaveDeductionEntry[])
    : null;

  if (rawBreakdown && rawBreakdown.length > 0) {
    for (const item of rawBreakdown) {
      const yr = Number(item.year);
      const refundAnnual = Math.max(0, Number(item.annualDays || 0));
      const refundCarry = Math.max(0, Number(item.carryDays || 0));
      if (!yr || (refundAnnual <= 0 && refundCarry <= 0)) continue;

      const balance = await tx.leaveBalance.findFirst({
        where: { employeeId: leaveReq.employeeId, year: yr }
      });
      if (balance) {
        await tx.leaveBalance.update({
          where: { id: balance.id },
          data: {
            usedDays: Math.max(0, Number((Number(balance.usedDays) - refundAnnual).toFixed(2))),
            carryForwardUsed: Math.max(0, Number((Number(balance.carryForwardUsed || 0) - refundCarry).toFixed(2)))
          }
        });
      }
    }
    return;
  }

  // Fallback cho các bản ghi cũ trước khi có deductionBreakdown JSON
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
          data: { usedDays: Math.max(0, Number((Number(balance.usedDays) - yrDays).toFixed(2))) }
        });
      }
    }
  }
}

/**
 * Helper tính quỹ phép năm động theo Điều 113 & Điều 114 Bộ luật Lao động 2019:
 * Quỹ phép = Phép tiêu chuẩn (ANNUAL_LEAVE_BASE) + Thâm niên (Cứ đủ SENIORITY_LEAVE_STEP năm cộng 1 ngày)
 */
export const calculateDynamicLeaveQuota = async (
  joinDate: Date | null | undefined, 
  targetYear: number,
  officialJoinDate?: Date | null,
  asOfDate?: Date | null,
  asOfMode: 'ACCRUAL' | 'SETTLEMENT' = 'ACCRUAL'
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

  const vnNow = getVnNowParts();

  let yearsOfService = 0;
  if (effectiveBaseDate) {
    const baseParsed = parseCalendarDateToUtc(effectiveBaseDate);
    const refEndUtc = asOfDate
      ? (parseCalendarDateToUtc(asOfDate)?.utcDate || new Date(Date.UTC(targetYear, 11, 31)))
      : new Date(Date.UTC(targetYear, 11, 31));
    const baseUtc = baseParsed ? baseParsed.utcDate : new Date(effectiveBaseDate);
    const diffMs = refEndUtc.getTime() - baseUtc.getTime();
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
      const refForElig = asOfDate ? (parseCalendarDateToUtc(asOfDate) || vnNow) : vnNow;
      monthsWorked = (refForElig.year - joinObj.getUTCFullYear()) * 12 + (refForElig.month - (joinObj.getUTCMonth() + 1));
      if (refForElig.day < joinObj.getUTCDate()) {
        monthsWorked -= 1;
      }
      if (monthsWorked < minOfficialMonths) {
        isEligible = false;
        eligibilityMessage = `Theo quy chế công ty, nhân sự cần làm việc chính thức tối thiểu ${minOfficialMonths} tháng (hiện tại: ${Math.max(0, monthsWorked)} tháng) để được kích hoạt Quỹ phép năm.`;
      }
    }
  }

  let totalDays = 0;
  let workedMonthsInYear = 0;

  // Cách 1 (Cộng dồn từng tháng - Điều 113 BLLĐ 2019): Tháng 1 = 1 ngày, Tháng 2 = 2 ngày...
  // Khi xin nghỉ vắt sang năm mới (VD: tháng 1 năm sau), tính phép tích lũy theo tháng đó của năm mới.
  let endMonth = 12;
  if (asOfDate) {
    const refParsed = parseCalendarDateToUtc(asOfDate);
    if (refParsed) {
      if (refParsed.year < targetYear) {
        endMonth = 0;
      } else if (refParsed.year === targetYear) {
        if (asOfMode === 'SETTLEMENT') {
          endMonth = refParsed.day >= cutoffDay ? refParsed.month : Math.max(0, refParsed.month - 1);
        } else {
          endMonth = refParsed.month;
        }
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
    const joinMonthNum = joinObj.getUTCMonth() + 1;
    if (joinYear > targetYear) {
      workedMonthsInYear = 0;
      totalDays = 0;
    } else if (joinYear === targetYear) {
      // Năm đầu tiên vào làm: áp dụng quy tắc mốc ngày 15 (tính cả thời gian thử việc theo Điều 65 NĐ 145/2020)
      const joinDay = joinObj.getUTCDate();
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
      if (accrualMode === 'PRORATED_REMAINING' && minOfficialMonths > 0) {
        const eligibleTotalMonths = joinYear * 12 + joinMonthNum + minOfficialMonths;
        const targetStartTotal = targetYear * 12 + 1;
        if (eligibleTotalMonths > targetStartTotal) {
          const eligibleStartMonth = eligibleTotalMonths - targetYear * 12;
          const remainingMonths = Math.max(0, endMonth - eligibleStartMonth + 1);
          totalDays = remainingMonths > 0
            ? Math.max(0, Math.round((baseDays / 12) * remainingMonths)) + seniorityBonusDays
            : 0;
        } else {
          totalDays = Math.max(0, Math.round((baseDays / 12) * workedMonthsInYear)) + seniorityBonusDays;
        }
      } else {
        totalDays = Math.max(0, Math.round((baseDays / 12) * workedMonthsInYear)) + seniorityBonusDays;
      }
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
    id?: string;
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
    resignDate,
    'SETTLEMENT'
  );

  // Loại trừ số ngày phép đang tạm giữ bởi các đơn PENDING (chưa được duyệt) khỏi usedLeaveDays
  let pendingAnnualDays = 0;
  let pendingCarryDays = 0;
  if (employee.id) {
    const pendingReqs = await prisma.leaveRequest.findMany({
      where: {
        employeeId: employee.id,
        status: 'PENDING',
        snapshotDeductAnnual: true,
        startDate: {
          gte: new Date(Date.UTC(resignYear - 1, 0, 1)),
          lte: new Date(Date.UTC(resignYear, 11, 31, 23, 59, 59, 999))
        }
      },
      select: { deductedDays: true, deductedCarryDays: true, deductionBreakdown: true, startDate: true }
    });
    for (const pr of pendingReqs) {
      if (Array.isArray(pr.deductionBreakdown)) {
        for (const entry of pr.deductionBreakdown as any[]) {
          if (Number(entry.year) === resignYear) {
            pendingAnnualDays += Number(entry.annualDays || 0);
            pendingCarryDays += Number(entry.carryDays || 0);
          }
        }
      } else if (new Date(pr.startDate).getUTCFullYear() === resignYear) {
        pendingAnnualDays += Number(pr.deductedDays || 0);
        pendingCarryDays += Number(pr.deductedCarryDays || 0);
      }
    }
  }

  // Số ngày phép tích lũy thực tế tới ngày nghỉ việc (không trả dư 12 ngày cả năm)
  const totalLeaveDays = quota.totalDays;
  const usedLeaveDays = leaveBalance ? Math.max(0, Number((Number(leaveBalance.usedDays || 0) - pendingAnnualDays).toFixed(2))) : 0;

  // Chỉ cộng phép tồn năm cũ nếu ngày nghỉ việc chưa quá hạn CARRY_FORWARD_EXPIRY_DATE (MM-DD)
  let carryRemainDays = 0;
  if (leaveBalance) {
    const effectiveCarryUsed = Math.max(0, Number(leaveBalance.carryForwardUsed || 0) - pendingCarryDays);
    const rawCarryRemain = Math.max(
      0,
      Number(leaveBalance.carryForwardDays || 0) - effectiveCarryUsed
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
  requestSessions?: { startSession?: string; endSession?: string; session?: string },
  dbClient: any = prisma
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

  const candidates = await dbClient.leaveRequest.findMany({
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
  weightedDays: number;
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

        // Quy chế LLA: Thứ 7 đi làm cách tuần được x2 công nên khi nghỉ trừ x2 phép (fraction * dayMult)
        const weightedDays = Number((fraction * dayMult).toFixed(2));
        totalWorkingDays = Number((totalWorkingDays + weightedDays).toFixed(2));
        perYearDays.set(y, Number(((perYearDays.get(y) || 0) + weightedDays).toFixed(2)));
        dayEntries.push({
          year: y,
          dateStr,
          utcDate: new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)),
          fraction,
          dayMult,
          weightedDays
        });
      }
    }

    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return { totalWorkingDays, perYearDays, dayEntries };
};

// 1. Lấy danh sách đơn xin nghỉ phép (Chỉ ADMIN xem toàn bộ; Nhân viên chỉ xem đơn của mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const where: any = {};

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      where.employeeId = selfEmpId;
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
            paid: true,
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

// 2. Lấy dữ liệu nghỉ phép của một nhân viên (Cổng ESS cá nhân - Chặn IDOR & đồng bộ tích lũy/rollover)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId } = req.params;

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (selfEmpId !== employeeId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem thông tin phép của nhân viên khác.' });
      }
    }

    const vnNow = getVnNowParts();
    const currentYear = vnNow.year;

    const [emp, requests] = await Promise.all([
      prisma.employee.findUnique({
        where: { id: employeeId },
        select: { id: true, joinDate: true, officialJoinDate: true }
      }),
      prisma.leaveRequest.findMany({
        where: { employeeId },
        include: {
          leaveTypeConfig: {
            select: { id: true, name: true, code: true, paid: true, deductAnnualLeave: true, paidBy: true, requiresAttachment: true }
          }
        },
        orderBy: { startDate: 'desc' }
      })
    ]);

    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên.' });
    }

    const quota = await calculateDynamicLeaveQuota(emp.joinDate, currentYear, emp.officialJoinDate);
    const balance = await ensureLeaveBalanceForYear(prisma, employeeId, currentYear, quota);

    const expiryMmDd = /^\d{2}-\d{2}$/.test(quota.carryExpirySetting) ? quota.carryExpirySetting : '03-31';
    const todayMmDd = `${String(vnNow.month).padStart(2, '0')}-${String(vnNow.day).padStart(2, '0')}`;
    const rawCarryRemain = Math.max(0, Number(balance.carryForwardDays || 0) - Number(balance.carryForwardUsed || 0));
    const effectiveCarryRemain = todayMmDd <= expiryMmDd ? Number(rawCarryRemain.toFixed(2)) : 0;
    const totalUsedDays = Number((Number(balance.usedDays || 0) + Number(balance.carryForwardUsed || 0)).toFixed(2));

    return res.json({
      requests,
      balance: {
        ...balance,
        effectiveCarryRemain,
        carryExpired: rawCarryRemain > 0 && todayMmDd > expiryMmDd,
        totalUsedDays
      },
      quotaInfo: quota
    });
  } catch (error) {
    console.error('Error fetching employee leave:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin phép cá nhân' });
  }
});

// 3. Nhân viên nộp đơn xin nghỉ phép (Chống trùng lịch, Khóa kỳ lương, Khóa giao dịch đồng thời)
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
      handoverPerson,
      attachmentUrl
    } = req.body;
    const adminUser = isAdminRole(req.user?.role);

    let empId = employeeId;
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      empId = selfEmpId;
    } else if (!empId) {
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

    const vnNow = getVnNowParts();
    const diffCalendarDays = Math.round((end.getTime() - start.getTime()) / 86400000);
    if (diffCalendarDays > 365) {
      return res.status(400).json({ error: 'Khoảng thời gian nghỉ phép không được vượt quá 365 ngày trong một đơn.' });
    }
    if (startParsed.year < vnNow.year - 1 || endParsed.year > vnNow.year + 1) {
      return res.status(400).json({ error: 'Chỉ hỗ trợ đăng ký nghỉ phép trong phạm vi năm trước, năm hiện tại và năm kế tiếp.' });
    }

    const empRecord = await prisma.employee.findUnique({
      where: { id: empId },
      select: { id: true, status: true, joinDate: true, officialJoinDate: true }
    });
    if (!empRecord || empRecord.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân viên không tồn tại hoặc đã nghỉ việc, không thể đăng ký nghỉ phép.' });
    }

    // Validate session / startSession / endSession chặt chẽ
    if (session !== undefined && session !== null && session !== '' && !['ALL_DAY', 'MORNING', 'AFTERNOON'].includes(String(session))) {
      return res.status(400).json({ error: 'Giá trị buổi nghỉ (session) không hợp lệ.' });
    }
    if (rawStartSession !== undefined && rawStartSession !== null && rawStartSession !== '' && !['MORNING', 'AFTERNOON'].includes(String(rawStartSession))) {
      return res.status(400).json({ error: 'Giá trị phiên bắt đầu (startSession) không hợp lệ.' });
    }
    if (rawEndSession !== undefined && rawEndSession !== null && rawEndSession !== '' && !['MORNING', 'AFTERNOON'].includes(String(rawEndSession))) {
      return res.status(400).json({ error: 'Giá trị phiên kết thúc (endSession) không hợp lệ.' });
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

    const isSingleHalfDay = startParsed.dateStr === endParsed.dateStr && (startSession === endSession);
    const { totalWorkingDays: workingDaysCount, perYearDays, dayEntries } = await calculateWorkingDaysBreakdown(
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

    // 2. Tìm cấu hình loại phép (LeaveTypeConfig) — chặn im lặng fallback nếu gửi ID/Code sai
    await ensureDefaultLeaveTypes();
    let config = null;
    if (leaveTypeId) {
      config = await prisma.leaveTypeConfig.findUnique({ where: { id: leaveTypeId } });
      if (!config) {
        return res.status(400).json({ error: 'Loại nghỉ phép đã chọn không tồn tại trong hệ thống.' });
      }
    } else if (leaveTypeCode) {
      config = await prisma.leaveTypeConfig.findUnique({ where: { code: leaveTypeCode } });
      if (!config) {
        return res.status(400).json({ error: `Mã loại nghỉ phép "${leaveTypeCode}" không tồn tại.` });
      }
    } else {
      const fallbackCode = leaveType === 'UNPAID' ? 'UNPAID' : 'ANNUAL';
      config = await prisma.leaveTypeConfig.findUnique({ where: { code: fallbackCode } });
    }

    if (config && config.status !== 'Hoạt động') {
      return res.status(400).json({ error: `Loại phép "${config.name}" hiện đang tạm dừng, không thể đăng ký.` });
    }

    // Kiểm tra minh chứng đính kèm nếu loại phép yêu cầu (VD: Nghỉ ốm / Thai sản / Việc riêng)
    const cleanAttachmentUrl = attachmentUrl ? String(attachmentUrl).trim() : null;
    if (cleanAttachmentUrl && !/^(\/uploads\/|https?:\/\/)/i.test(cleanAttachmentUrl)) {
      return res.status(400).json({ error: 'Đường dẫn tệp minh chứng không hợp lệ (chỉ chấp nhận file tải lên hoặc liên kết http/https).' });
    }
    if (config?.requiresAttachment && !cleanAttachmentUrl) {
      return res.status(400).json({
        error: `Loại phép "${config.name}" bắt buộc phải đính kèm giấy tờ minh chứng (giấy khám bệnh, giấy kết hôn, chứng tử...).`
      });
    }

    // 3. Kiểm tra giới hạn số ngày tối đa cho mỗi lần (Điều 115 BLLĐ)
    if (config?.maxDaysPerOccasion && workingDaysCount > config.maxDaysPerOccasion) {
      return res.status(400).json({
        error: `Theo quy định công ty & Điều 115 BLLĐ 2019, loại phép "${config.name}" chỉ được nghỉ tối đa ${config.maxDaysPerOccasion} ngày công/lần. Đơn của bạn tương ứng ${workingDaysCount} ngày công.`
      });
    }

    const startYearAsOf = startParsed.year > vnNow.year
      ? dayEntries.filter(e => e.year === startParsed.year).slice(-1)[0]?.utcDate || start
      : null;
    const quota = await calculateDynamicLeaveQuota(empRecord.joinDate, startParsed.year, empRecord.officialJoinDate, startYearAsOf, 'ACCRUAL');

    // Xác định cờ có trừ phép năm hay không
    const deductAnnual = config ? config.deductAnnualLeave : (leaveType === 'PAID');

    // Nếu là loại phép TRỪ PHÉP NĂM nhưng chưa đủ điều kiện làm việc chính thức
    if (deductAnnual && !quota.isEligible) {
      return res.status(400).json({ error: quota.eligibilityMessage });
    }

    // Kiểm tra ngưỡng duyệt cấp Giám đốc & Bàn giao công việc (lưu cột DB riêng, không cho lách qua chuỗi reason)
    const cleanHandover = handoverPerson ? String(handoverPerson).trim() : null;
    const requiresDirectorApproval = workingDaysCount > quota.approvalThreshold;
    if (requiresDirectorApproval && !cleanHandover) {
      return res.status(400).json({
        error: `Theo quy định công ty, đơn xin nghỉ trên ${quota.approvalThreshold} ngày công (${workingDaysCount} ngày) bắt buộc phải chỉ định Người nhận bàn giao công việc và trình cấp Giám đốc phê duyệt.`
      });
    }

    const cleanReason = reason ? String(reason).trim() : '';

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'leave:' + empId}))`;

      // Kiểm tra Trùng lặp khoảng ngày (Overlap Validation) BÊN TRONG transaction có khóa
      const overlap = await checkLeaveOverlap(empId, start, end, undefined, { startSession, endSession, session }, tx);
      if (overlap) {
        const typeName = overlap.leaveTypeConfig?.name || (overlap.leaveType === 'PAID' ? 'Nghỉ phép năm' : 'Nghỉ không lương');
        const sStr = parseCalendarDateToUtc(overlap.startDate)?.dateStr || '';
        const eStr = parseCalendarDateToUtc(overlap.endDate)?.dateStr || '';
        throw new LeaveValidationError(
          400,
          `Khoảng ngày nghỉ này bị TRÙNG với đơn "${typeName}" (${sStr} - ${eStr}) đang ở trạng thái ${overlap.status === 'APPROVED' ? 'ĐÃ DUYỆT' : 'CHỜ DUYỆT'}!`
        );
      }

      // Chỉ kiểm tra và Soft-lock Quỹ phép năm NẾU loại phép có cờ deductAnnualLeave = true
      let totalDeductedFromAnnual = 0;
      let totalDeductedFromCarry = 0;
      const deductionBreakdown: LeaveDeductionEntry[] = [];

      if (deductAnnual) {
        const expiryMmDd = /^\d{2}-\d{2}$/.test(quota.carryExpirySetting) ? quota.carryExpirySetting : '03-31';

        for (const [yr, yrDays] of perYearDays.entries()) {
          const yrEntries = dayEntries.filter(e => e.year === yr);
          const maxYrDate = yrEntries.length > 0 ? yrEntries[yrEntries.length - 1].utcDate : end;
          const yrAsOf = yr > vnNow.year ? maxYrDate : null;
          const yrQuota = yr === startParsed.year && yrAsOf === startYearAsOf
            ? quota
            : await calculateDynamicLeaveQuota(empRecord.joinDate, yr, empRecord.officialJoinDate, yrAsOf, 'ACCRUAL');

          if (!yrQuota.isEligible) {
            throw new LeaveValidationError(400, yrQuota.eligibilityMessage || `Chưa đủ điều kiện hưởng phép năm ${yr}.`);
          }

          const balance = await ensureLeaveBalanceForYear(tx, empId, yr, yrQuota);
          const isFutureYear = yr > vnNow.year;

          // Chỉ các ngày nghỉ có MM-DD <= CARRY_FORWARD_EXPIRY_DATE (VD: 03-31) mới được trừ vào phép tồn năm cũ
          // Năm tương lai (yr > vnNow.year) không snapshot phép tồn sớm và kiểm tra hạn mức trên yrQuota.totalDays trong bộ nhớ
          const carryEligibleDays = Number(
            yrEntries
              .filter(e => e.dateStr.slice(5) <= expiryMmDd)
              .reduce((s, e) => s + e.weightedDays, 0)
              .toFixed(2)
          );
          const rawCarryAvailable = isFutureYear
            ? 0
            : Math.max(0, Number(balance.carryForwardDays || 0) - Number(balance.carryForwardUsed || 0));
          const usableCarry = Number(Math.min(carryEligibleDays, rawCarryAvailable).toFixed(2));
          const effectiveTotalDays = isFutureYear ? yrQuota.totalDays : Number(balance.totalDays);
          const annualAvailable = Math.max(0, Number((effectiveTotalDays - Number(balance.usedDays)).toFixed(2)));
          const totalAvailableForRequest = Number((annualAvailable + usableCarry).toFixed(2));

          if (yrDays > totalAvailableForRequest) {
            throw new LeaveValidationError(
              400,
              `Không đủ số dư ngày phép năm ${yr}! Khả dụng cho khoảng ngày này: ${totalAvailableForRequest} ngày (phép năm: ${annualAvailable}, phép tồn dùng được: ${usableCarry}), nhưng đơn yêu cầu ${yrDays} ngày công. Vui lòng chọn nghỉ Không lương (UNPAID) hoặc điều chỉnh số ngày.`
            );
          }

          const deductCarry = Number(Math.min(yrDays, usableCarry).toFixed(2));
          const deductCurrent = Number((yrDays - deductCarry).toFixed(2));
          totalDeductedFromCarry = Number((totalDeductedFromCarry + deductCarry).toFixed(2));
          totalDeductedFromAnnual = Number((totalDeductedFromAnnual + deductCurrent).toFixed(2));
          deductionBreakdown.push({ year: yr, annualDays: deductCurrent, carryDays: deductCarry });

          // Soft-lock nguyên tử số ngày phép (trừ phép tồn trước rồi tới phép năm hiện tại)
          await tx.leaveBalance.update({
            where: { id: balance.id },
            data: {
              carryForwardUsed: { increment: deductCarry },
              usedDays: { increment: deductCurrent }
            }
          });
        }
      }

      // Tạo đơn xin nghỉ kèm snapshot cấu hình & phân bổ trừ phép theo từng năm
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
          deductionBreakdown: deductAnnual ? (deductionBreakdown as any) : null,
          requiresDirectorApproval,
          handoverPerson: cleanHandover,
          attachmentUrl: cleanAttachmentUrl,
          snapshotDeductAnnual: deductAnnual,
          snapshotPaidBy: config?.paidBy || (config?.paid ? 'COMPANY' : 'NONE'),
          reason: cleanReason || null,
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
      details: `Đăng ký nghỉ phép [${config?.name || leaveType}]: ${workingDaysCount} ngày công từ ${startParsed.dateStr} đến ${endParsed.dateStr}. ${deductAnnual ? '(Trừ phép năm)' : '(Không trừ phép năm)'}`
    });

    return res.status(201).json({
      message: `Nộp đơn xin nghỉ phép thành công (${workingDaysCount} ngày công).`,
      request: result,
      workingDays: workingDaysCount
    });
  } catch (error: any) {
    if (error instanceof LeaveValidationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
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

    // Đơn nghỉ dài ngày yêu cầu cấp Ban Giám đốc / ADMIN phê duyệt
    const needsDirector = Boolean(
      leaveReqCheck.requiresDirectorApproval || String(leaveReqCheck.reason || '').includes('[Cấp duyệt: BGĐ')
    );
    if (status === 'APPROVED' && needsDirector && !isAdminRole(req.user?.role)) {
      return res.status(403).json({
        error: 'Đơn nghỉ phép dài ngày vượt ngưỡng cho phép yêu cầu cấp Ban Giám đốc / Quản trị viên (ADMIN) phê duyệt.'
      });
    }

    // Chống tự phê duyệt
    if (req.user?.employeeId && leaveReqCheck.employeeId === req.user.employeeId) {
      return res.status(403).json({ error: 'Người nộp đơn không thể tự phê duyệt hoặc thu hồi đơn nghỉ phép của chính mình.' });
    }

    // Đọc trước tham số chấm công phục vụ tính lại công thực tế khi thu hồi đơn đã duyệt
    const [activeShifts, morningCutoffRaw, graceMinRaw, calcModeRaw, standardHoursRaw, minFullRaw, minHalfRaw] =
      isRevokeApproved
        ? await Promise.all([
            prisma.shift.findMany({ where: { isActive: true }, orderBy: { startTime: 'asc' } }),
            getSettingValue('MORNING_LATE_CUTOFF_TIME', '09:00'),
            getSettingValue('LATE_GRACE_PERIOD_MINUTES', 5),
            getSettingValue('ATTENDANCE_WORK_CALCULATION_MODE', 'PRO_RATA'),
            getSettingValue('STANDARD_WORK_HOURS_PER_DAY', 8.0),
            getSettingValue('MIN_HOURS_FULL_DAY', 7.0),
            getSettingValue('MIN_HOURS_HALF_DAY', 3.5)
          ])
        : [[], '09:00', 5, 'PRO_RATA', 8.0, 7.0, 3.5];

    const defaultShift =
      activeShifts.find((s: any) => s.name.toLowerCase().includes('hành chính')) ||
      activeShifts.find((s: any) => s.startTime === '08:00') ||
      activeShifts[0] ||
      null;
    const cachedWorkSettings = {
      calcMode: String(calcModeRaw).toUpperCase().trim(),
      standardHours: Number(standardHoursRaw),
      minFull: Number(minFullRaw),
      minHalf: Number(minHalfRaw)
    };

    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'leave:' + leaveReqCheck.employeeId}))`;

      const leaveReq = await tx.leaveRequest.findUnique({
        where: { id },
        include: { leaveTypeConfig: true }
      });
      if (!leaveReq) throw new LeaveValidationError(404, 'Không tìm thấy đơn phép');

      const expectedCurrentStatus = isRevokeApproved ? 'APPROVED' : 'PENDING';
      const claim = await tx.leaveRequest.updateMany({
        where: { id, status: expectedCurrentStatus },
        data: { status, approverId }
      });
      if (claim.count === 0) {
        throw new LeaveValidationError(409, 'Đơn nghỉ phép này đã được xử lý trước đó.');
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

      // Nếu TỪ CHỐI hoặc THU HỒI đơn có trừ phép năm -> HOÀN LẠI chính xác theo deductionBreakdown
      if (status === 'REJECTED' && deductAnnual) {
        await refundLeaveBalanceInTx(tx, leaveReq, breakdown);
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
            const otherCredit = otherApprovedLeaves.reduce((sum, ol) => {
              const olPaidBy = ol.snapshotPaidBy || ol.leaveTypeConfig?.paidBy || (ol.leaveType === 'PAID' ? 'COMPANY' : 'NONE');
              return sum + (olPaidBy === 'COMPANY' ? Number((0.5 * entry.dayMult).toFixed(2)) : 0);
            }, 0);
            const hasOtherMorningLeave = otherApprovedLeaves.some(ol => {
              const sStr = ol.startDate.toISOString().split('T')[0];
              const eStr = ol.endDate.toISOString().split('T')[0];
              if (sStr === eStr) return ol.session === 'MORNING';
              return entry.dateStr === eStr && ol.endSession === 'MORNING';
            });

            if (existingAtt.checkIn && existingAtt.checkOut && existingAtt.checkOut > existingAtt.checkIn) {
              // Tính lại công chuẩn từ giờ quẹt thẻ thực tế (không xóa trắng công đã làm!)
              const shiftCalc = calculateShiftWorkTime(existingAtt.checkIn, existingAtt.checkOut, defaultShift, {
                morningCutoff: String(morningCutoffRaw),
                graceMinutes: Number(graceMinRaw),
                skipMorningCutoff: hasOtherMorningLeave
              });
              const earned = await calculateEarnedWorkingDay({
                netHours: shiftCalc.netHours,
                isEarlyLeave: shiftCalc.isEarlyLeave,
                morningForfeited: shiftCalc.morningForfeited,
                dayMult: entry.dayMult,
                priorLeaveCredit: otherCredit,
                cachedSettings: cachedWorkSettings
              });
              const recomputedStatus = hasOtherLeave
                ? 'ON_LEAVE'
                : (shiftCalc.morningForfeited || shiftCalc.isLate
                  ? 'LATE'
                  : (shiftCalc.isEarlyLeave ? 'EARLY_LEAVE' : 'NORMAL'));
              await tx.attendance.update({
                where: { id: existingAtt.id },
                data: {
                  status: recomputedStatus,
                  workingDay: earned.workingDay
                }
              });
            } else if (existingAtt.checkIn || existingAtt.checkOut) {
              await tx.attendance.update({
                where: { id: existingAtt.id },
                data: {
                  status: hasOtherLeave ? 'ON_LEAVE' : 'EARLY_LEAVE',
                  workingDay: otherCredit
                }
              });
            } else if (hasOtherLeave) {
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
            ? entry.weightedDays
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
    if (error instanceof LeaveValidationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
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

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (leaveReq.employeeId !== selfEmpId) {
        return res.status(403).json({ error: 'Bạn không có quyền hủy đơn nghỉ phép của nhân viên khác.' });
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'leave:' + leaveReq.employeeId}))`;

      const deleted = await tx.leaveRequest.deleteMany({
        where: { id, status: 'PENDING' }
      });
      if (deleted.count === 0) {
        throw new LeaveValidationError(409, 'Chỉ có thể hủy đơn nghỉ phép đang ở trạng thái chờ duyệt (PENDING).');
      }

      const deductAnnual = leaveReq.snapshotDeductAnnual !== null && leaveReq.snapshotDeductAnnual !== undefined
        ? Boolean(leaveReq.snapshotDeductAnnual)
        : (leaveReq.leaveTypeConfig ? leaveReq.leaveTypeConfig.deductAnnualLeave : (leaveReq.leaveType === 'PAID'));
      if (deductAnnual) {
        const breakdown = await calculateWorkingDaysBreakdown(
          leaveReq.startDate,
          leaveReq.endDate,
          leaveReq.startSession || 'MORNING',
          leaveReq.endSession || 'AFTERNOON'
        );
        await refundLeaveBalanceInTx(tx, leaveReq, breakdown);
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
    if (error instanceof LeaveValidationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Error canceling leave:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi hủy đơn nghỉ phép' });
  }
});

export default router;
