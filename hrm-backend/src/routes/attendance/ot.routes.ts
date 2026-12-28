import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { isPayrollPeriodLocked } from './leave.routes';
import { getSettingValue, getDayWorkMultiplier } from '../system/setting.routes';
import { getVnNowParts, parseCalendarDateToUtc, toVnMiddayDate, formatVnTime } from '../../utils/date';

const router = Router();

const managerOrHr = adminOnly;

class OtValidationError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function resolveOtDayPolicy(
  parsed: { year: number; month: number; day: number; dateStr: string },
  holidaySet: Set<string>,
  cachedSatParams: { satMode: string; satMultiplier: number; satAnchor: string },
  maxNormalDayHours: number
): Promise<{
  dayType: 'HOLIDAY' | 'WEEKEND' | 'NORMAL';
  otRate: number;
  dayTypeLabel: string;
  isNonWorkingDay: boolean;
  maxDayCap: number;
}> {
  if (holidaySet.has(parsed.dateStr)) {
    return {
      dayType: 'HOLIDAY',
      otRate: 300,
      dayTypeLabel: 'Ngày Lễ (300%)',
      isNonWorkingDay: true,
      maxDayCap: 12
    };
  }
  const dayMult = await getDayWorkMultiplier(toVnMiddayDate(parsed.year, parsed.month, parsed.day), cachedSatParams);
  if (dayMult <= 0) {
    return {
      dayType: 'WEEKEND',
      otRate: 200,
      dayTypeLabel: 'Ngày nghỉ tuần (200%)',
      isNonWorkingDay: true,
      maxDayCap: 12
    };
  }
  const dow = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
  return {
    dayType: 'NORMAL',
    otRate: 150,
    dayTypeLabel: dow === 6 ? 'Thứ 7 đi làm (150%)' : 'Ngày thường (150%)',
    isNonWorkingDay: false,
    maxDayCap: maxNormalDayHours
  };
}

const getOtHoursValue = (r: any): number => {
  if (r.status === 'APPROVED') {
    return Number(r.actualHours !== null && r.actualHours !== undefined ? r.actualHours : r.requestHours || 0);
  }
  return Number(r.requestHours || 0);
};

/**
 * Tự động đối soát đơn làm thêm giờ (OT) với dữ liệu quẹt thẻ thực tế trong bảng Attendance:
 * - Đối chiếu giờ quẹt thẻ ra (checkOut) với giờ tan ca chuẩn (mặc định 17:30, VN UTC+7).
 * - Trường hợp Chủ nhật, Thứ 7 nghỉ cách tuần, hoặc Ngày Lễ: tính toàn bộ thời gian có mặt giữa checkIn và checkOut.
 * - Hỗ trợ làm thêm giờ xuyên nửa đêm (sau 00:00 hôm sau).
 */
export async function enrichOTRequestsWithAttendance(requests: any[]) {
  if (!requests || requests.length === 0) return [];

  const employeeIds = Array.from(new Set(requests.map(r => r.employeeId)));
  const parsedDates = requests
    .map(r => parseCalendarDateToUtc(r.date))
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (parsedDates.length === 0) return requests;

  const minMs = Math.min(...parsedDates.map(p => p.utcDate.getTime()));
  const maxMs = Math.max(...parsedDates.map(p => p.utcDate.getTime()));
  const minDate = new Date(minMs);
  const maxDate = new Date(maxMs);
  maxDate.setUTCHours(23, 59, 59, 999);

  // Đọc mốc giờ tan ca & cấu hình Thứ 7 từ bảng SystemSetting
  const [
    shiftEndSettingVal,
    satModeRaw,
    satMultiplierRaw,
    satAnchorRaw,
    maxDayHoursRaw,
    holidays,
    attendances,
    approvedSameRangeOts
  ] = await Promise.all([
    getSettingValue('STANDARD_SHIFT_END_TIME', '17:30'),
    getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING'),
    getSettingValue('SATURDAY_WORK_MULTIPLIER', 2),
    getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07'),
    getSettingValue('MAX_OT_HOURS_DAY', 4),
    prisma.holiday.findMany({
      where: { date: { gte: minDate, lte: maxDate } }
    }),
    prisma.attendance.findMany({
      where: {
        employeeId: { in: employeeIds },
        date: { gte: minDate, lte: maxDate }
      },
      select: {
        employeeId: true,
        date: true,
        checkIn: true,
        checkOut: true,
        status: true,
        workingDay: true
      }
    }),
    prisma.oTRequest.findMany({
      where: {
        employeeId: { in: employeeIds },
        date: { gte: minDate, lte: maxDate },
        status: 'APPROVED'
      },
      select: { id: true, employeeId: true, date: true, actualHours: true, requestHours: true }
    })
  ]);

  const maxNormalDayHours = Number(maxDayHoursRaw) || 4;
  const standardShiftEndTime = String(shiftEndSettingVal || '17:30').includes(':')
    ? String(shiftEndSettingVal).trim()
    : '17:30';
  const [endH = 17, endM = 30] = standardShiftEndTime.split(':').map(Number);

  const cachedSatParams = {
    satMode: String(satModeRaw || 'ALTERNATING').toUpperCase().trim(),
    satMultiplier: Number(satMultiplierRaw ?? 2),
    satAnchor: String(satAnchorRaw || '2026-11-07').trim()
  };

  const holidaySet = new Set(
    holidays.map(h => h.date instanceof Date ? h.date.toISOString().split('T')[0] : String(h.date).split('T')[0])
  );

  const attMap: Record<string, any> = {};
  for (const att of attendances) {
    const dStr = att.date instanceof Date ? att.date.toISOString().split('T')[0] : String(att.date).split('T')[0];
    attMap[`${att.employeeId}_${dStr}`] = att;
  }

  const approvedByEmpDate = new Map<string, Array<{ id: string; hours: number }>>();
  for (const a of approvedSameRangeOts) {
    const dStr = a.date instanceof Date ? a.date.toISOString().split('T')[0] : String(a.date).split('T')[0];
    const key = `${a.employeeId}_${dStr}`;
    const list = approvedByEmpDate.get(key) || [];
    list.push({ id: a.id, hours: getOtHoursValue(a) });
    approvedByEmpDate.set(key, list);
  }

  const now = new Date();
  const vnToday = getVnNowParts(now);

  const dayPolicyCache = new Map<string, Awaited<ReturnType<typeof resolveOtDayPolicy>>>();

  const results = [];
  for (const req of requests) {
    const parsed = parseCalendarDateToUtc(req.date);
    const dStr = parsed ? parsed.dateStr : String(req.date).split('T')[0];
    const att = attMap[`${req.employeeId}_${dStr}`];

    const checkIn = att?.checkIn ? new Date(att.checkIn) : null;
    const checkOut = att?.checkOut ? new Date(att.checkOut) : null;

    const checkInFormatted = checkIn ? formatVnTime(checkIn) : null;
    const checkOutFormatted = checkOut ? formatVnTime(checkOut) : null;

    const reqHours = Number(req.requestHours || 0);

    const safeEndH = Number.isFinite(endH) ? endH : 17;
    const safeEndM = Number.isFinite(endM) ? endM : 30;
    const shiftEnd = new Date(
      `${dStr}T${String(safeEndH).padStart(2, '0')}:${String(safeEndM).padStart(2, '0')}:00+07:00`
    );
    const isToday = dStr === vnToday.dateStr;
    const isFuture = dStr > vnToday.dateStr;

    let dayPolicy = dayPolicyCache.get(dStr);
    if (!dayPolicy && parsed) {
      dayPolicy = await resolveOtDayPolicy(parsed, holidaySet, cachedSatParams, maxNormalDayHours);
      dayPolicyCache.set(dStr, dayPolicy);
    }
    const isNonWorkingDay = dayPolicy ? dayPolicy.isNonWorkingDay : holidaySet.has(dStr);

    const isShiftOngoing = isToday && now < shiftEnd && (!isNonWorkingDay || !checkOut);

    const otherApprovedHours = (approvedByEmpDate.get(`${req.employeeId}_${dStr}`) || [])
      .filter(item => item.id !== req.id)
      .reduce((sum, item) => sum + item.hours, 0);

    let stayHours = 0;
    let complianceStatus: 'QUALIFIED' | 'UNDER_HOURS' | 'ZERO_OT' | 'NO_CHECKOUT' | 'PENDING_TIME';
    let complianceTitle = '';
    let complianceMessage = '';
    let color: 'green' | 'amber' | 'red' | 'gray' = 'gray';

    if (isFuture || isShiftOngoing) {
      complianceStatus = 'PENDING_TIME';
      complianceTitle = 'Chưa hết ca làm';
      complianceMessage = `Ca làm việc chưa kết thúc (Dự kiến OT từ ${standardShiftEndTime}). Vui lòng nghiệm thu sau khi nhân viên kết thúc ca và quẹt thẻ ra.`;
      stayHours = 0;
      color = 'gray';
    } else if (!checkOut) {
      complianceStatus = 'NO_CHECKOUT';
      complianceTitle = 'Thiếu quẹt thẻ ra';
      complianceMessage = 'Không tìm thấy dữ liệu quẹt thẻ ra (Check-out) của nhân viên trong ngày này trên máy chấm công.';
      stayHours = 0;
      color = 'red';
    } else {
      let rawStayHours = 0;
      if (isNonWorkingDay) {
        // Ngày nghỉ tuần / Thứ 7 nghỉ cách tuần / Ngày lễ: tính toàn bộ thời gian có mặt giữa checkIn và checkOut
        if (checkIn) {
          const diffMs = checkOut.getTime() - checkIn.getTime();
          rawStayHours = Math.max(0, Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10);
        } else {
          rawStayHours = 0;
        }
      } else {
        // Ngày làm việc thường: Tính thời gian ở lại sau mốc tan ca chuẩn (17:30), hỗ trợ qua đêm
        const diffMs = checkOut.getTime() - shiftEnd.getTime();
        rawStayHours = diffMs > 0 ? Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10 : 0;
      }

      // Chống double-dipping: trừ đi số giờ OT đã được duyệt từ các đơn khác trong cùng ngày
      stayHours = Math.max(0, Math.round((rawStayHours - otherApprovedHours) * 10) / 10);

      if (stayHours >= reqHours) {
        complianceStatus = 'QUALIFIED';
        complianceTitle = 'Đạt yêu cầu';
        complianceMessage = `Quẹt ra lúc ${checkOutFormatted} (khả dụng ${stayHours}h ≥ ${reqHours}h theo đơn). Đủ điều kiện nghiệm thu đủ ${reqHours}h.`;
        color = 'green';
      } else if (stayHours >= 0.5) {
        complianceStatus = 'UNDER_HOURS';
        complianceTitle = 'Về sớm / Thiếu giờ';
        complianceMessage = `Quẹt ra lúc ${checkOutFormatted} (khả dụng ${stayHours}h / ${reqHours}h theo đơn). Hệ thống tự động giới hạn nghiệm thu ở mức ${stayHours}h.`;
        color = 'amber';
      } else {
        complianceStatus = 'ZERO_OT';
        complianceTitle = 'Không có giờ OT';
        complianceMessage = `Quẹt ra lúc ${checkOutFormatted} (≤ ${standardShiftEndTime} hoặc giờ OT khả dụng < 30 phút). Không đủ điều kiện nghiệm thu OT.`;
        color = 'red';
      }
    }

    const suggestedHours = complianceStatus === 'QUALIFIED'
      ? reqHours
      : (complianceStatus === 'UNDER_HOURS' ? stayHours : 0);

    results.push({
      ...req,
      dayType: dayPolicy?.dayType || 'NORMAL',
      otRate: dayPolicy?.otRate || 150,
      dayTypeLabel: dayPolicy?.dayTypeLabel || 'Ngày thường (150%)',
      maxDayCap: dayPolicy?.maxDayCap || maxNormalDayHours,
      crossCheck: {
        hasAttendance: !!att,
        checkIn: att?.checkIn || null,
        checkOut: att?.checkOut || null,
        checkInFormatted,
        checkOutFormatted,
        shiftEndTime: standardShiftEndTime,
        stayHours,
        suggestedHours,
        complianceStatus,
        complianceTitle,
        complianceMessage,
        color
      }
    });
  }

  return results;
}

// Đã gỡ bỏ endpoint /reset-sample-data để tránh ghi đè hoặc xóa nhầm dữ liệu OT thực tế

// 1. Lấy danh sách đăng ký làm thêm giờ (HR / Quản lý xem toàn bộ; Nhân viên chỉ xem đơn của mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const month = req.query.month as string; // YYYY-MM or ALL
    const yearParam = req.query.year as string;
    let employeeId = req.query.employeeId as string;
    const departmentId = req.query.departmentId as string;
    const status = req.query.status as string;

    const adminUser = isAdminRole(req.user?.role);
    // Chặn IDOR theo mô hình 3 vai trò: chỉ ADMIN xem được toàn công ty
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      employeeId = selfEmpId;
    }

    const where: any = {};
    if (month && month !== 'ALL' && month.includes('-')) {
      const [year, m] = month.split('-').map(Number);
      if (year && m) {
        const startDate = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0, 0));
        const endDate = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
        where.date = { gte: startDate, lte: endDate };
      }
    } else if (yearParam && yearParam !== 'ALL') {
      const y = Number(yearParam);
      if (y) {
        where.date = {
          gte: new Date(Date.UTC(y, 0, 1, 0, 0, 0, 0)),
          lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999))
        };
      }
    }
    if (employeeId) {
      where.employeeId = employeeId;
    }
    if (departmentId && departmentId !== 'ALL' && adminUser) {
      where.employee = { departmentId };
    }
    if (status && status !== 'ALL') {
      where.status = status;
    }

    const requests = await prisma.oTRequest.findMany({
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
        }
      },
      orderBy: { date: 'desc' }
    });

    const enriched = await enrichOTRequestsWithAttendance(requests);
    res.json(enriched);
  } catch (error: any) {
    console.error('Error fetching OT requests:', error);
    res.status(500).json({ error: 'Lỗi khi lấy danh sách làm thêm giờ' });
  }
});

// 2. Lấy danh sách OT của cá nhân (Cổng ESS - Có kiểm tra IDOR)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId } = req.params;

    // Chặn IDOR: Chỉ ADMIN mới xem được dữ liệu OT của nhân viên khác
    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (selfEmpId !== employeeId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem thông tin làm thêm giờ của nhân viên khác.' });
      }
    }

    const month = req.query.month as string;
    const vnNow = getVnNowParts();
    let targetYear = vnNow.year;
    let targetMonth = vnNow.month;

    if (month && month.includes('-')) {
      const [year, m] = month.split('-').map(Number);
      if (year && m) {
        targetYear = year;
        targetMonth = m;
      }
    }

    const startDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

    const [maxMonthHoursRaw, maxYearHoursRaw, requests] = await Promise.all([
      getSettingValue('MAX_OT_HOURS_MONTH', 40),
      getSettingValue('MAX_OT_HOURS_YEAR', 200),
      prisma.oTRequest.findMany({
        where: {
          employeeId,
          date: { gte: startDate, lte: endDate }
        },
        orderBy: { date: 'desc' }
      })
    ]);

    const monthCap = Number(maxMonthHoursRaw) || 40;
    const yearCap = Number(maxYearHoursRaw) || 200;

    let totalRequestedHours = 0;
    let totalApprovedHours = 0;

    for (const r of requests) {
      totalRequestedHours += Number(r.requestHours || 0);
      if (r.status === 'APPROVED') {
        totalApprovedHours += getOtHoursValue(r);
      }
    }

    // Tính tổng giờ OT lũy kế cả năm để đối soát trần năm theo Quy định Công ty LLA
    const yearStart = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));
    const yearRequests = await prisma.oTRequest.findMany({
      where: {
        employeeId,
        date: { gte: yearStart, lte: yearEnd },
        status: 'APPROVED'
      }
    });

    const totalYearApprovedHours = yearRequests.reduce(
      (sum, r) => sum + getOtHoursValue(r),
      0
    );

    const isMonthWarning = totalApprovedHours >= monthCap * 0.8;
    const isMonthCritical = totalApprovedHours >= monthCap;
    const isYearWarning = totalYearApprovedHours >= yearCap * 0.8;
    const isYearCritical = totalYearApprovedHours >= yearCap;

    const enrichedRequests = await enrichOTRequestsWithAttendance(requests);

    res.json({
      requests: enrichedRequests,
      summary: {
        month: `${targetYear}-${String(targetMonth).padStart(2, '0')}`,
        totalRequestedHours,
        totalApprovedHours,
        monthCap,
        monthWarningPercent: Math.round((totalApprovedHours / monthCap) * 100),
        isMonthWarning,
        isMonthCritical,
        totalYearApprovedHours,
        yearCap,
        yearWarningPercent: Math.round((totalYearApprovedHours / yearCap) * 100),
        isYearWarning,
        isYearCritical
      }
    });
  } catch (error: any) {
    console.error('Error fetching employee OT:', error);
    res.status(500).json({ error: 'Lỗi khi lấy lịch sử làm thêm giờ cá nhân' });
  }
});

// 3. Đăng ký làm thêm giờ (Tuân thủ Điều 107 Bộ luật Lao động 2019: <= 4h ngày thường, <= 12h nghỉ tuần/lễ, <= 40h/tháng, <= 200h/năm)
router.post('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, date, requestHours, reason } = req.body;
    const adminUser = isAdminRole(req.user?.role);

    let empId = employeeId;
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      empId = selfEmpId;
    } else if (!empId) {
      empId = req.user?.employeeId;
    }

    if (!empId || !date || requestHours === undefined) {
      return res.status(400).json({ error: 'Vui lòng điền đủ thông tin ngày làm và số giờ OT.' });
    }

    const hours = Number(requestHours);
    if (!Number.isFinite(hours) || hours <= 0) {
      return res.status(400).json({ error: 'Số giờ làm thêm phải lớn hơn 0.' });
    }

    const parsedDate = parseCalendarDateToUtc(date);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Định dạng ngày làm thêm giờ không hợp lệ.' });
    }
    const vnToday = getVnNowParts();
    if (!adminUser && parsedDate.dateStr < vnToday.dateStr) {
      return res.status(400).json({ error: 'Nhân viên không được đăng ký làm thêm giờ (OT) cho ngày trong quá khứ.' });
    }
    const otDate = parsedDate.utcDate;
    const otDayEnd = new Date(Date.UTC(parsedDate.year, parsedDate.month - 1, parsedDate.day, 23, 59, 59, 999));

    const empRecord = await prisma.employee.findUnique({ where: { id: empId }, select: { status: true } });
    if (!empRecord || empRecord.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân viên đã nghỉ việc, không thể đăng ký làm thêm giờ.' });
    }

    // Kiểm tra kỳ lương đã khóa sổ (LOCKED)
    if (await isPayrollPeriodLocked(otDate, otDate)) {
      return res.status(400).json({ error: 'Kỳ lương của tháng này đã khóa sổ (LOCKED). Không thể tạo mới đơn làm thêm giờ!' });
    }

    const [
      maxDayHoursRaw,
      maxMonthHoursRaw,
      maxYearHoursRaw,
      satModeRaw,
      satMultiplierRaw,
      satAnchorRaw,
      holidayOnDay
    ] = await Promise.all([
      getSettingValue('MAX_OT_HOURS_DAY', 4),
      getSettingValue('MAX_OT_HOURS_MONTH', 40),
      getSettingValue('MAX_OT_HOURS_YEAR', 200),
      getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING'),
      getSettingValue('SATURDAY_WORK_MULTIPLIER', 2),
      getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07'),
      prisma.holiday.findFirst({
        where: { date: { gte: otDate, lte: otDayEnd } },
        select: { date: true }
      })
    ]);
    const maxNormalDayHours = Number(maxDayHoursRaw) || 4;
    const maxMonthHours = Number(maxMonthHoursRaw) || 40;
    const maxYearHours = Number(maxYearHoursRaw) || 200;

    const holidaySet = new Set<string>(holidayOnDay ? [parsedDate.dateStr] : []);
    const dayPolicy = await resolveOtDayPolicy(
      parsedDate,
      holidaySet,
      {
        satMode: String(satModeRaw || 'ALTERNATING').toUpperCase().trim(),
        satMultiplier: Number(satMultiplierRaw ?? 2),
        satAnchor: String(satAnchorRaw || '2026-11-07').trim()
      },
      maxNormalDayHours
    );
    const effectiveMaxDayCap = dayPolicy.maxDayCap;

    const txResult = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'ot:' + empId}))`;

      const overlappingLeave = await tx.leaveRequest.findFirst({
        where: {
          employeeId: empId,
          status: { in: ['APPROVED', 'PENDING'] },
          startDate: { lte: otDayEnd },
          endDate: { gte: otDate }
        }
      });
      if (overlappingLeave) {
        throw new OtValidationError(400, 'Nhân viên đang có đơn nghỉ phép (đã duyệt hoặc chờ duyệt) trong ngày này, không thể đăng ký OT.');
      }

      // Chống double-dipping: mỗi nhân viên chỉ được có tối đa 1 đơn OT PENDING/APPROVED trong cùng 1 ngày
      const existingDayOT = await tx.oTRequest.findMany({
        where: {
          employeeId: empId,
          date: otDate,
          status: { in: ['APPROVED', 'PENDING'] }
        }
      });
      if (existingDayOT.length > 0) {
        throw new OtValidationError(
          409,
          `Nhân viên đã có đơn đăng ký OT đang chờ duyệt hoặc đã được duyệt trong ngày ${parsedDate.dateStr}. Vui lòng hủy đơn cũ nếu muốn điều chỉnh.`
        );
      }

      // 1. Kiểm tra trần ngày theo BLLĐ 2019 Điều 107 (4h ngày thường, 12h ngày nghỉ tuần/lễ)
      if (hours > effectiveMaxDayCap) {
        throw new OtValidationError(
          400,
          `Quy định BLLĐ 2019 Điều 107: ${dayPolicy.dayTypeLabel} chỉ được làm thêm tối đa ${effectiveMaxDayCap} giờ/ngày.`
        );
      }

      // 2. Kiểm tra trần tháng
      const monthStart = new Date(Date.UTC(parsedDate.year, parsedDate.month - 1, 1, 0, 0, 0, 0));
      const monthEnd = new Date(Date.UTC(parsedDate.year, parsedDate.month, 0, 23, 59, 59, 999));

      const existingMonthOT = await tx.oTRequest.findMany({
        where: {
          employeeId: empId,
          date: { gte: monthStart, lte: monthEnd },
          status: { in: ['APPROVED', 'PENDING'] }
        }
      });

      const monthAccumulatedHours = existingMonthOT.reduce((sum, r) => sum + getOtHoursValue(r), 0);

      if (monthAccumulatedHours + hours > maxMonthHours) {
        throw new OtValidationError(
          400,
          `Vượt quá giới hạn OT tháng của Công ty LLA (tối đa ${maxMonthHours} giờ/tháng). Đã đăng ký lũy kế ${monthAccumulatedHours}h trong tháng này.`
        );
      }

      // 3. Kiểm tra trần năm
      const yearStart = new Date(Date.UTC(parsedDate.year, 0, 1, 0, 0, 0, 0));
      const yearEnd = new Date(Date.UTC(parsedDate.year, 11, 31, 23, 59, 59, 999));

      const existingYearOT = await tx.oTRequest.findMany({
        where: {
          employeeId: empId,
          date: { gte: yearStart, lte: yearEnd },
          status: { in: ['APPROVED', 'PENDING'] }
        }
      });

      const yearAccumulatedHours = existingYearOT.reduce((sum, r) => sum + getOtHoursValue(r), 0);

      if (yearAccumulatedHours + hours > maxYearHours) {
        throw new OtValidationError(
          400,
          `Vượt quá giới hạn OT năm của Công ty LLA (tối đa ${maxYearHours} giờ/năm).`
        );
      }

      const newRequest = await tx.oTRequest.create({
        data: {
          employeeId: empId,
          date: otDate,
          requestHours: hours as any,
          actualHours: 0 as any,
          reason: reason ? String(reason).trim() : null,
          status: 'PENDING'
        }
      });

      return { newRequest, monthAccumulatedHours, yearAccumulatedHours };
    });

    const { newRequest, monthAccumulatedHours, yearAccumulatedHours } = txResult;

    await createAuditLog({
      action: 'SUBMIT_OT_REQUEST',
      tableName: 'OTRequest',
      recordId: newRequest.id,
      accountId: req.user?.accountId,
      details: `Đăng ký làm thêm ${hours}h ngày ${parsedDate.dateStr} (${dayPolicy.dayTypeLabel}). Lý do: ${reason || 'Không'}`
    });

    let warningMessage: string | null = null;
    const newMonthTotal = monthAccumulatedHours + hours;
    const newYearTotal = yearAccumulatedHours + hours;
    if (newMonthTotal >= maxMonthHours * 0.8) {
      warningMessage = `Bot @Chấm công LLA cảnh báo: Số giờ OT tháng đã đạt ${newMonthTotal}/${maxMonthHours}h (≥ 80% mức giới hạn tháng).`;
    } else if (newYearTotal >= maxYearHours * 0.8) {
      warningMessage = `Bot @Chấm công LLA cảnh báo: Số giờ OT năm đã đạt ${newYearTotal}/${maxYearHours}h (≥ 80% mức giới hạn năm).`;
    }

    return res.status(201).json({
      message: 'Đăng ký làm thêm giờ thành công, đang chờ Quản lý phê duyệt.',
      warning: warningMessage,
      request: newRequest
    });
  } catch (error: any) {
    if (error instanceof OtValidationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Error creating OT request:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi gửi yêu cầu làm thêm giờ' });
  }
});

// 4. Phê duyệt / Từ chối đơn làm thêm giờ (Chỉ ADMIN, Chống tự duyệt & khóa đồng thời)
router.put('/:id/status', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { status, actualHours, reviewNote } = req.body; // APPROVED | REJECTED

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái phê duyệt không hợp lệ.' });
    }

    const request = await prisma.oTRequest.findUnique({ where: { id } });
    if (!request) {
      return res.status(404).json({ error: 'Không tìm thấy đơn làm thêm giờ.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({ error: 'Đơn làm thêm giờ này đã được xử lý trước đó.' });
    }

    // Kiểm tra kỳ lương đã khóa sổ (LOCKED)
    if (await isPayrollPeriodLocked(request.date, request.date)) {
      return res.status(400).json({ error: 'Kỳ lương của tháng này đã khóa sổ (LOCKED). Không thể duyệt hay từ chối đơn làm thêm giờ!' });
    }

    // Chống tự phê duyệt (Self-approval Protection)
    if (req.user?.employeeId && request.employeeId === req.user.employeeId) {
      return res.status(403).json({ error: 'Người đăng ký không thể tự phê duyệt đơn làm thêm giờ của chính mình.' });
    }

    const [maxDayHoursRaw, maxMonthHoursRaw, maxYearHoursRaw] = await Promise.all([
      getSettingValue('MAX_OT_HOURS_DAY', 4),
      getSettingValue('MAX_OT_HOURS_MONTH', 40),
      getSettingValue('MAX_OT_HOURS_YEAR', 200)
    ]);
    const maxNormalDayHours = Number(maxDayHoursRaw) || 4;
    const maxMonthHours = Number(maxMonthHoursRaw) || 40;
    const maxYearHours = Number(maxYearHoursRaw) || 200;

    const confirmedActualHours = status === 'APPROVED'
      ? (actualHours !== undefined && actualHours !== null && actualHours !== '' ? Number(actualHours) : Number(request.requestHours))
      : 0;

    const [crossCheckedReq] = await enrichOTRequestsWithAttendance([request]);
    const crossCheck = crossCheckedReq?.crossCheck;
    const effectiveMaxDayCap = crossCheckedReq?.maxDayCap || maxNormalDayHours;
    const stayInfo = crossCheck?.checkOutFormatted
      ? `Check-out: ${crossCheck.checkOutFormatted} (${crossCheck.stayHours}h sau ca)`
      : 'Không có log check-out';

    if (status === 'APPROVED') {
      if (!Number.isFinite(confirmedActualHours) || confirmedActualHours <= 0) {
        return res.status(400).json({ error: 'Giờ nghiệm thu thực tế phải là số dương lớn hơn 0.' });
      }
      if (confirmedActualHours > effectiveMaxDayCap) {
        return res.status(400).json({ error: `Giờ nghiệm thu thực tế không được vượt quá ${effectiveMaxDayCap} giờ/ngày (Điều 107 BLLĐ 2019).` });
      }
      if (confirmedActualHours > Number(request.requestHours)) {
        return res.status(400).json({
          error: `Giờ nghiệm thu thực tế (${confirmedActualHours}h) không được vượt quá số giờ đã đăng ký (${Number(request.requestHours)}h).`
        });
      }
      if (crossCheck?.complianceStatus === 'PENDING_TIME') {
        return res.status(400).json({ error: 'Không thể phê duyệt nghiệm thu đơn OT cho ngày chưa diễn ra.' });
      }
      if (crossCheck?.complianceStatus === 'NO_CHECKOUT') {
        return res.status(400).json({ error: 'Nhân viên chưa có log check-out thực tế ngày này, không thể phê duyệt OT.' });
      }
      if (crossCheck?.complianceStatus === 'ZERO_OT') {
        return res.status(400).json({ error: 'Log chấm công cho thấy nhân viên không làm thêm giờ (0h sau ca), không thể phê duyệt OT.' });
      }
      if (crossCheck && confirmedActualHours > Number(crossCheck.stayHours || 0) && !String(reviewNote || '').trim()) {
        return res.status(400).json({
          error: `Giờ nghiệm thu (${confirmedActualHours}h) vượt quá số giờ đối soát máy chấm công (${crossCheck.stayHours}h). Vui lòng nhập ghi chú lý do đặc cách để phê duyệt.`
        });
      }
    }

    const updateData: any = {
      status,
      actualHours: confirmedActualHours as any
    };
    if (reviewNote && String(reviewNote).trim()) {
      const noteStr = String(reviewNote).trim();
      updateData.reason = request.reason ? `${request.reason} [Ghi chú duyệt: ${noteStr}]` : `[Ghi chú duyệt: ${noteStr}]`;
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'ot:' + request.employeeId}))`;

      if (status === 'APPROVED') {
        const reqParsed = parseCalendarDateToUtc(request.date);
        if (reqParsed) {
          const overlappingLeave = await tx.leaveRequest.findFirst({
            where: {
              employeeId: request.employeeId,
              status: 'APPROVED',
              session: 'ALL_DAY',
              startDate: { lte: new Date(reqParsed.utcDate.getTime() + 86399999) },
              endDate: { gte: reqParsed.utcDate }
            }
          });
          if (overlappingLeave) {
            throw new OtValidationError(400, 'Nhân viên đã có đơn nghỉ phép cả ngày được duyệt trong ngày này, không thể duyệt OT trùng ngày.');
          }

          const dayOthers = await tx.oTRequest.findMany({
            where: { employeeId: request.employeeId, date: reqParsed.utcDate, id: { not: id }, status: { in: ['APPROVED', 'PENDING'] } }
          });
          const otherDayHours = dayOthers.reduce((s, r) => s + getOtHoursValue(r), 0);
          if (otherDayHours + confirmedActualHours > effectiveMaxDayCap) {
            throw new OtValidationError(400, `Tổng giờ OT ngày ${reqParsed.dateStr} sau nghiệm thu (${otherDayHours + confirmedActualHours}h) vượt giới hạn ${effectiveMaxDayCap}h/ngày.`);
          }

          const mStart = new Date(Date.UTC(reqParsed.year, reqParsed.month - 1, 1, 0, 0, 0, 0));
          const mEnd = new Date(Date.UTC(reqParsed.year, reqParsed.month, 0, 23, 59, 59, 999));
          const monthOthers = await tx.oTRequest.findMany({
            where: { employeeId: request.employeeId, date: { gte: mStart, lte: mEnd }, id: { not: id }, status: { in: ['APPROVED', 'PENDING'] } }
          });
          const otherMonthHours = monthOthers.reduce((s, r) => s + getOtHoursValue(r), 0);
          if (otherMonthHours + confirmedActualHours > maxMonthHours) {
            throw new OtValidationError(400, `Tổng giờ OT tháng sau nghiệm thu (${otherMonthHours + confirmedActualHours}h) vượt trần ${maxMonthHours}h/tháng.`);
          }

          const yStart = new Date(Date.UTC(reqParsed.year, 0, 1, 0, 0, 0, 0));
          const yEnd = new Date(Date.UTC(reqParsed.year, 11, 31, 23, 59, 59, 999));
          const yearOthers = await tx.oTRequest.findMany({
            where: { employeeId: request.employeeId, date: { gte: yStart, lte: yEnd }, id: { not: id }, status: { in: ['APPROVED', 'PENDING'] } }
          });
          const otherYearHours = yearOthers.reduce((s, r) => s + getOtHoursValue(r), 0);
          if (otherYearHours + confirmedActualHours > maxYearHours) {
            throw new OtValidationError(400, `Tổng giờ OT năm sau nghiệm thu (${otherYearHours + confirmedActualHours}h) vượt trần ${maxYearHours}h/năm.`);
          }
        }
      }

      const claim = await tx.oTRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: updateData
      });
      if (claim.count === 0) {
        throw new OtValidationError(409, 'Đơn làm thêm giờ này đã được xử lý trước đó.');
      }
      return tx.oTRequest.findUniqueOrThrow({
        where: { id },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              code: true,
              departmentId: true,
              department: { select: { id: true, name: true } }
            }
          }
        }
      });
    });

    await createAuditLog({
      action: status === 'APPROVED' ? 'APPROVE_OT_REQUEST' : 'REJECT_OT_REQUEST',
      tableName: 'OTRequest',
      recordId: id,
      accountId: req.user?.accountId,
      details: `${status === 'APPROVED' ? `Phê duyệt OT (${confirmedActualHours} giờ)` : 'Từ chối đơn OT'} #${id}. [Đối soát: ${stayInfo}]. ${reviewNote ? `Ghi chú: ${reviewNote}` : ''}`
    });

    const [enrichedUpdated] = await enrichOTRequestsWithAttendance([updated]);

    return res.json({
      message: `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} đơn làm thêm giờ.`,
      request: enrichedUpdated
    });
  } catch (error: any) {
    if (error instanceof OtValidationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error('Error updating OT status:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi cập nhật trạng thái OT' });
  }
});

// 5. Hủy đơn làm thêm giờ (Nếu còn ở trạng thái PENDING & đúng chủ sở hữu hoặc Admin)
router.delete('/:id', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const request = await prisma.oTRequest.findUnique({ where: { id } });
    if (!request) {
      return res.status(404).json({ error: 'Không tìm thấy đơn làm thêm giờ.' });
    }

    if (request.status !== 'PENDING') {
      return res.status(400).json({ error: 'Chỉ có thể hủy đơn đang chờ duyệt (PENDING).' });
    }

    // Kiểm tra kỳ lương đã khóa sổ (LOCKED)
    if (await isPayrollPeriodLocked(request.date, request.date)) {
      return res.status(400).json({ error: 'Kỳ lương của tháng này đã khóa sổ (LOCKED). Không thể hủy đơn làm thêm giờ!' });
    }

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (request.employeeId !== selfEmpId) {
        return res.status(403).json({ error: 'Bạn không có quyền hủy đơn làm thêm giờ của người khác.' });
      }
    }

    const deleted = await prisma.oTRequest.deleteMany({
      where: { id, status: 'PENDING' }
    });
    if (deleted.count === 0) {
      return res.status(400).json({ error: 'Đơn làm thêm giờ đã được xử lý trước đó, không thể hủy.' });
    }

    await createAuditLog({
      action: 'CANCEL_OT_REQUEST',
      tableName: 'OTRequest',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Hủy đơn làm thêm giờ #${id}`
    });

    return res.json({ message: 'Đã hủy đơn làm thêm giờ thành công.' });
  } catch (error: any) {
    console.error('Error deleting OT request:', error);
    return res.status(500).json({ error: 'Lỗi khi hủy đơn OT' });
  }
});

export default router;
