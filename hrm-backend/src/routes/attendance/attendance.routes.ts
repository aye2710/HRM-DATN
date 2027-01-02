import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue, parseSettingNumber, getDayWorkMultiplier, calculateMonthlyStandardDays } from '../system/setting.routes';
import { getVnNowParts, parseCalendarDateToUtc, toVnMiddayDate, parseVnDateTime } from '../../utils/date';
import { isPayrollPeriodLocked } from './leave.routes';

const router = Router();

const hrOnly = adminOnly;
const managerOrHr = adminOnly;

async function getDefaultActiveShift() {
  const shifts = await prisma.shift.findMany({
    where: { isActive: true },
    orderBy: { startTime: 'asc' }
  });
  if (shifts.length === 0) return null;
  return (
    shifts.find(s => s.name.toLowerCase().includes('hành chính')) ||
    shifts.find(s => s.startTime === '08:00') ||
    shifts[0]
  );
}

async function syncDefaultShiftSettings() {
  const activeDefault = await getDefaultActiveShift();
  if (!activeDefault) return null;
  await Promise.all([
    prisma.systemSetting.updateMany({
      where: { key: 'STANDARD_SHIFT_END_TIME' },
      data: { value: activeDefault.endTime }
    }),
    prisma.systemSetting.updateMany({
      where: { key: 'STANDARD_WORK_HOURS_PER_DAY' },
      data: { value: String(activeDefault.workHours) }
    })
  ]);
  return activeDefault;
}

// 0. Lấy thông tin lịch làm việc & công chuẩn động của tháng (Bao gồm các ngày Thứ 7 đi làm cách tuần x2 công)
router.get('/month-schedule', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const vnNow = getVnNowParts();
    const year = Number(req.query.year) || vnNow.year;
    const month = Number(req.query.month) || vnNow.month;
    const schedule = await calculateMonthlyStandardDays(year, month);
    return res.json({ year, month, ...schedule });
  } catch (error: any) {
    return res.status(500).json({ error: 'Lỗi khi tính lịch công chuẩn tháng' });
  }
});

// 1. Lấy danh sách chấm công (HR / Quản lý xem toàn bộ; Nhân viên chỉ xem bảng công của mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const month = req.query.month as string; // YYYY-MM
    const departmentId = req.query.departmentId as string;
    const userRole = req.user?.role?.toUpperCase();

    const where: any = {};
    const adminUser = isAdminRole(req.user?.role);
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      where.employeeId = selfEmpId;
    }

    const vnNow = getVnNowParts();
    const endOfToday = new Date(Date.UTC(vnNow.year, vnNow.month - 1, vnNow.day, 23, 59, 59, 999));

    if (month && month.includes('-')) {
      const [year, m] = month.split('-').map(Number);
      if (year && m) {
        const startDate = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0, 0));
        const rawEnd = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
        const endDate = rawEnd > endOfToday ? endOfToday : rawEnd;
        where.date = { gte: startDate, lte: endDate };
      }
    }
    if (departmentId && adminUser) {
      where.employee = { departmentId };
    }

    const records = await prisma.attendance.findMany({
      where,
      include: {
        employee: {
          select: { id: true, fullName: true, code: true, departmentId: true, department: { select: { id: true, name: true } } }
        }
      },
      orderBy: { date: 'desc' },
      take: 5000
    });
    res.json(records);
  } catch (error: any) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ error: 'Lỗi khi lấy dữ liệu chấm công' });
  }
});

// 2. Lấy dữ liệu chấm công của 1 nhân viên cụ thể (Cổng ESS - Hỗ trợ xem các tháng trước & chỉ hiển thị đến ngày hiện tại)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId } = req.params;

    // Chặn IDOR theo mô hình 3 vai trò (chỉ ADMIN mới xem được của nhân viên khác)
    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (selfEmpId !== employeeId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem thông tin chấm công của nhân viên khác.' });
      }
    }

    const month = req.query.month as string; // YYYY-MM (mặc định tháng hiện tại)

    const vnNow = getVnNowParts();
    const endOfToday = new Date(Date.UTC(vnNow.year, vnNow.month - 1, vnNow.day, 23, 59, 59, 999));

    let targetYear = vnNow.year;
    let targetMonth = vnNow.month;
    if (month && month.includes('-')) {
      const [y, m] = month.split('-').map(Number);
      if (y && m) {
        targetYear = y;
        targetMonth = m;
      }
    }

    const startDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0, 0));
    const rawEndDate = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));
    const endDate = rawEndDate > endOfToday ? endOfToday : rawEndDate;

    let records = await prisma.attendance.findMany({
      where: {
        employeeId,
        date: { gte: startDate, lte: endDate }
      },
      orderBy: { date: 'desc' }
    });

    // Thống kê nhanh trong tháng
    let totalWorkingDays = 0;
    let normalDays = 0;
    let lateDays = 0;
    let absentDays = 0;

    for (const r of records) {
      totalWorkingDays += Number(r.workingDay || 0);
      if (r.status === 'NORMAL') normalDays++;
      else if (r.status === 'LATE') lateDays++;
      else if (r.status === 'ABSENT') absentDays++;
    }

    const monthSchedule = await calculateMonthlyStandardDays(targetYear, targetMonth);

    return res.json({
      records,
      summary: {
        month: `${targetYear}-${String(targetMonth).padStart(2, '0')}`,
        totalWorkingDays,
        standardWorkingDays: monthSchedule.standardDays,
        workingSaturdays: monthSchedule.workingSaturdays,
        satMultiplier: monthSchedule.satMultiplier,
        normalDays,
        lateDays,
        absentDays
      }
    });
  } catch (error: any) {
    console.error('Error fetching employee attendance:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy lịch sử chấm công cá nhân' });
  }
});

/**
 * Thuật toán tính toán số giờ làm việc thực tế trong ca chuẩn:
 * 1. Chặn theo khung ca làm việc:
 *    - Không tính thời gian đến sớm hơn startTime (trừ khi có đơn OT được duyệt riêng).
 *    - Không tính thời gian về muộn hơn endTime (trừ khi có đơn OT được duyệt riêng).
 * 2. Cổng chặn kỷ luật đầu giờ (Morning Late Cutoff - Mặc định 09:00):
 *    - Nếu đến sau mốc 09:00 (muộn > 1 tiếng): HỦY TOÀN BỘ CÔNG BUỔI SÁNG (0 công sáng).
 *    - Thời gian làm việc chỉ bắt đầu được ghi nhận từ đầu ca chiều (13:30).
 * 3. Loại trừ chính xác thời gian nghỉ trưa (breakTime: 12:00 - 13:30) nếu làm cả ngày.
 * 4. Phát hiện về sớm (Check-out trước endTime của ca).
 */
export function calculateShiftWorkTime(
  checkIn: Date,
  checkOut: Date,
  shift: { startTime?: string; endTime?: string; breakTime?: string | null } | null,
  options?: {
    morningCutoff?: string; // Mặc định "09:00"
    graceMinutes?: number;  // Mặc định 5 phút
    skipMorningCutoff?: boolean; // Dùng cho trường hợp đã được duyệt nghỉ phép buổi sáng
  }
) {
  const vnCheckIn = getVnNowParts(new Date(checkIn));
  const baseDateStr = vnCheckIn.dateStr;

  // Mốc ca mặc định: 08:00 - 17:30
  let [startH, startM] = [8, 0];
  let [endH, endM] = [17, 30];
  if (shift?.startTime) {
    const parts = shift.startTime.split(':').map(Number);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      [startH, startM] = parts;
    }
  }
  if (shift?.endTime) {
    const parts = shift.endTime.split(':').map(Number);
    if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
      [endH, endM] = parts;
    }
  }

  // Mốc nghỉ trưa mặc định: 12:00 - 13:30 (1.5h)
  let [bStartH, bStartM, bEndH, bEndM] = [12, 0, 13, 30];
  if (shift?.breakTime && shift.breakTime.includes('-')) {
    const [bStartStr, bEndStr] = shift.breakTime.split('-').map(s => s.trim());
    if (bStartStr && bEndStr) {
      const p1 = bStartStr.split(':').map(Number);
      const p2 = bEndStr.split(':').map(Number);
      if (p1.length === 2 && p2.length === 2 && !isNaN(p1[0]) && !isNaN(p2[0])) {
        [bStartH, bStartM] = p1;
        [bEndH, bEndM] = p2;
      }
    }
  }

  const mkVnTs = (h: number, m: number, addDays = 0) => {
    const base = new Date(`${baseDateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+07:00`);
    return addDays ? new Date(base.getTime() + addDays * 86400000) : base;
  };

  const isOvernight = endH * 60 + endM <= startH * 60 + startM;
  const shiftStart = mkVnTs(startH, startM);
  const shiftEnd = mkVnTs(endH, endM, isOvernight ? 1 : 0);

  let breakStart = mkVnTs(bStartH, bStartM);
  if (isOvernight && bStartH * 60 + bStartM < startH * 60 + startM) {
    breakStart = mkVnTs(bStartH, bStartM, 1);
  }
  let breakEnd = mkVnTs(bEndH, bEndM, breakStart > mkVnTs(bEndH, bEndM) ? 1 : 0);
  if (breakEnd < breakStart) {
    breakEnd = new Date(breakEnd.getTime() + 86400000);
  }

  // Mốc cutoff đi muộn buổi sáng (Hủy công sáng nếu đến muộn quá 1 tiếng / sau cutoff)
  let [cutH, cutM] = [9, 0];
  if (options?.morningCutoff && options.morningCutoff.includes(':')) {
    const [ch, cm] = options.morningCutoff.split(':').map(Number);
    if (!isNaN(ch) && !isNaN(cm)) {
      [cutH, cutM] = [ch, cm];
    }
  }
  const cutoffTime = mkVnTs(cutH, cutM);

  // Kiểm tra đi muộn và ân hạn
  const graceMinutes = options?.graceMinutes ?? 5;
  const effectiveShiftStartForLate = options?.skipMorningCutoff ? breakEnd : shiftStart;
  const graceTime = new Date(effectiveShiftStartForLate.getTime() + graceMinutes * 60 * 1000);
  const isLate = checkIn.getTime() > graceTime.getTime();
  const lateMinutes = isLate ? Math.max(0, Math.floor((checkIn.getTime() - effectiveShiftStartForLate.getTime()) / (1000 * 60))) : 0;

  // Cổng chặn kỷ luật: Không áp dụng cho ca đêm hoặc khi nhân viên đã được duyệt nghỉ phép buổi sáng
  const morningForfeited = !isOvernight && !options?.skipMorningCutoff && checkIn.getTime() > cutoffTime.getTime();

  // 1. Xác định khoảng thời gian làm việc hiệu lực (Effective Window)
  const actualStartMs = morningForfeited ? Math.max(checkIn.getTime(), breakEnd.getTime()) : checkIn.getTime();
  const floorStartMs = (morningForfeited || options?.skipMorningCutoff) ? breakEnd.getTime() : shiftStart.getTime();
  const effectiveStart = new Date(Math.max(actualStartMs, floorStartMs));
  const effectiveEnd = new Date(Math.min(checkOut.getTime(), shiftEnd.getTime()));

  // Kiểm tra về sớm (check-out trước giờ tan ca)
  const isEarlyLeave = checkOut.getTime() < shiftEnd.getTime();
  const earlyMinutes = isEarlyLeave ? Math.max(0, Math.floor((shiftEnd.getTime() - checkOut.getTime()) / (1000 * 60))) : 0;

  if (effectiveEnd <= effectiveStart) {
    return {
      netHours: 0,
      breakDeductedHours: 0,
      grossHours: 0,
      isLate,
      lateMinutes,
      morningForfeited,
      isEarlyLeave,
      earlyMinutes
    };
  }

  const grossMs = effectiveEnd.getTime() - effectiveStart.getTime();

  // 2. Tính phần giao thoa với giờ nghỉ trưa
  const hasBreak = shift === null ? true : Boolean(shift?.breakTime && String(shift.breakTime).trim());
  let breakDeductionMs = 0;
  if (!morningForfeited && !options?.skipMorningCutoff && hasBreak) {
    const overlapBreakStart = Math.max(effectiveStart.getTime(), breakStart.getTime());
    const overlapBreakEnd = Math.min(effectiveEnd.getTime(), breakEnd.getTime());
    breakDeductionMs = overlapBreakEnd > overlapBreakStart ? (overlapBreakEnd - overlapBreakStart) : 0;
  }

  // 3. Số giờ làm thực tế sau khi trừ nghỉ trưa
  const netMs = Math.max(0, grossMs - breakDeductionMs);
  const netHours = Number((netMs / (1000 * 60 * 60)).toFixed(2));
  const breakDeductedHours = Number((breakDeductionMs / (1000 * 60 * 60)).toFixed(2));
  const grossHours = Number((grossMs / (1000 * 60 * 60)).toFixed(2));

  return {
    netHours,
    breakDeductedHours,
    grossHours,
    isLate,
    lateMinutes,
    morningForfeited,
    isEarlyLeave,
    earlyMinutes
  };
}

/**
 * Tính toán số công làm việc (workingDay) dựa trên số giờ làm thực tế & tham số cấu hình:
 * - Chế độ PRO_RATA: Về sớm tính công theo tỷ lệ (netHours / standardHours, mặc định 8h).
 * - Chế độ STEP_BASED: Tính bậc thang cố định (≥7h = 1.0 công, ≥3.5h = 0.5 công, <3.5h = 0.0 công).
 * - Cổng chặn 09:00: Nếu sáng muộn > 1h (morningForfeited) và chiều làm < 3.5h -> 0 công; chiều làm đủ -> tối đa 0.5 công.
 * - Đơn giải trình đi muộn đã APPROVED -> Bảo toàn 1.0 công.
 */
export async function calculateEarnedWorkingDay({
  netHours,
  isEarlyLeave,
  morningForfeited,
  dayMult = 1.0,
  hasApprovedAdjustment = false,
  adjustmentMode = null,
  priorLeaveCredit = 0,
  cachedSettings
}: {
  netHours: number;
  isEarlyLeave: boolean;
  morningForfeited: boolean;
  dayMult?: number;
  hasApprovedAdjustment?: boolean;
  adjustmentMode?: 'CONFIRMATION' | 'LATE_PERMISSION' | 'EARLY_LEAVE_PERMISSION' | null;
  priorLeaveCredit?: number;
  cachedSettings?: {
    calcMode: string;
    standardHours: number;
    minFull: number;
    minHalf: number;
  };
}): Promise<{ workingDay: number; calcFormula: string }> {
  const calcMode = cachedSettings?.calcMode ?? String(await getSettingValue('ATTENDANCE_WORK_CALCULATION_MODE', 'PRO_RATA')).toUpperCase().trim();
  const standardHours = cachedSettings?.standardHours ?? Number(await getSettingValue('STANDARD_WORK_HOURS_PER_DAY', 8.0));
  const minFull = cachedSettings?.minFull ?? Number(await getSettingValue('MIN_HOURS_FULL_DAY', 7.0));
  const minHalf = cachedSettings?.minHalf ?? Number(await getSettingValue('MIN_HOURS_HALF_DAY', 3.5));

  const resolvedMode = adjustmentMode ?? (hasApprovedAdjustment ? 'CONFIRMATION' : null);

  // 1. Xử lý đơn giải trình đã được duyệt (APPROVED) theo đúng quy chế LLA:
  // - CONFIRMATION (quên chấm công vào/ra): khôi phục đủ 1.0 * dayMult
  // - LATE_PERMISSION (xin đi muộn ≤ 1h, không về sớm): bảo toàn 1.0 * dayMult; nếu đi muộn > 1h (morningForfeited) vẫn hủy công sáng!
  // - EARLY_LEAVE_PERMISSION (xin về sớm): miễn phạt lỗi nhưng KHÔNG thưởng 1.0 công, phải tính pro-rata (netHours / standardHours)
  if (resolvedMode === 'CONFIRMATION') {
    const work = 1.0 * dayMult;
    const finalDay = Math.min(1.0 * dayMult, priorLeaveCredit + work);
    return {
      workingDay: finalDay,
      calcFormula: `Đơn xác nhận chấm công được duyệt -> ${finalDay} công`
    };
  }
  if (resolvedMode === 'LATE_PERMISSION' && !morningForfeited && !isEarlyLeave) {
    const work = 1.0 * dayMult;
    const finalDay = Math.min(1.0 * dayMult, priorLeaveCredit + work);
    return {
      workingDay: finalDay,
      calcFormula: `Đơn xin đi muộn (<=1h) được duyệt -> ${finalDay} công`
    };
  }

  // 2. Nếu buổi sáng bị hủy do đi muộn quá 1 tiếng (sau 09:00)
  if (morningForfeited) {
    // Chiều làm ít hơn minHalf (3.5h) thì không công nhận nửa ngày công
    if (netHours < minHalf) {
      return {
        workingDay: Math.min(1.0 * dayMult, priorLeaveCredit),
        calcFormula: `Đi muộn quá 1h (Hủy công sáng) & Chiều làm ${netHours}h < ${minHalf}h -> 0 công`
      };
    }
    // Chiều làm đủ (>= 3.5h), công nhận nửa ngày công (0.5 công) hoặc tỷ lệ ca chiều
    const afternoonWork = calcMode === 'PRO_RATA'
      ? Math.min(0.5, Math.round((netHours / standardHours) * 100) / 100) * dayMult
      : 0.5 * dayMult;
    const finalDay = Number((Math.min(1.0 * dayMult, priorLeaveCredit + afternoonWork)).toFixed(2));
    return {
      workingDay: finalDay,
      calcFormula: `Đi muộn quá 1h (Hủy công sáng) & Chiều làm ${netHours}h -> ${afternoonWork} công`
    };
  }

  // 3. Chế độ PRO_RATA (Chuẩn công ty: netHours / standardHours)
  if (calcMode === 'PRO_RATA') {
    // Nếu làm đủ ca (không về sớm hoặc netHours >= standardHours - 0.25)
    if (!isEarlyLeave && netHours >= standardHours - 0.25) {
      const work = 1.0 * dayMult;
      const finalDay = Math.min(1.0 * dayMult, priorLeaveCredit + work);
      return {
        workingDay: finalDay,
        calcFormula: `Đủ ca ${netHours}h / ${standardHours}h -> ${finalDay} công`
      };
    }

    // Nếu không có phép và netHours < minHalf (3.5h), không đủ điều kiện công nhận nửa ngày
    if (!priorLeaveCredit && netHours < minHalf) {
      return {
        workingDay: 0,
        calcFormula: `Số giờ làm ${netHours}h < ngưỡng sàn ${minHalf}h -> 0 công`
      };
    }

    // Về sớm: Tính theo tỷ lệ số giờ làm thực tế / số giờ tiêu chuẩn (netHours / 8.0)
    const ratio = Math.min(1.0, Math.round((netHours / standardHours) * 100) / 100);
    const work = Number((ratio * dayMult).toFixed(2));
    const finalDay = Number((Math.min(1.0 * dayMult, priorLeaveCredit + work)).toFixed(2));
    return {
      workingDay: finalDay,
      calcFormula: `Về sớm: ${netHours}h / ${standardHours}h = ${ratio} x hệ số ${dayMult} -> ${work} công`
    };
  }

  // 4. Chế độ STEP_BASED (Bậc thang truyền thống: >=7h = 1 công, >=3.5h = 0.5 công)
  let workEarned = 0;
  let formula = '';
  if (netHours >= minFull) {
    workEarned = 1.0 * dayMult;
    formula = `Làm ${netHours}h >= ${minFull}h -> 1.0 công`;
  } else if (netHours >= minHalf) {
    workEarned = 0.5 * dayMult;
    formula = `Làm ${netHours}h >= ${minHalf}h -> 0.5 công`;
  } else {
    workEarned = 0;
    formula = `Làm ${netHours}h < ${minHalf}h -> 0 công`;
  }

  const finalDay = Number((Math.min(1.0 * dayMult, priorLeaveCredit + workEarned)).toFixed(2));
  return {
    workingDay: finalDay,
    calcFormula: formula
  };
}

// 5. Quản lý Ca làm việc (Shifts)
router.get('/shifts', authenticateToken, async (req: Request, res: Response) => {
  try {
    let shifts = await prisma.shift.findMany({
      orderBy: { startTime: 'asc' }
    });
    if (shifts.length === 0) {
      await prisma.shift.createMany({
        data: [
          {
            name: 'Ca Hành chính Văn phòng',
            startTime: '08:00',
            endTime: '17:30',
            breakTime: '12:00 - 13:30',
            workHours: 8,
            isActive: true
          },
          {
            name: 'Ca Kỹ thuật & Vận hành Sáng',
            startTime: '07:30',
            endTime: '16:30',
            breakTime: '11:30 - 12:30',
            workHours: 8,
            isActive: true
          },
          {
            name: 'Ca Linh hoạt Khối Công nghệ (R&D)',
            startTime: '08:30',
            endTime: '18:00',
            breakTime: '12:00 - 13:30',
            workHours: 8,
            isActive: true
          }
        ]
      });
      shifts = await prisma.shift.findMany({ orderBy: { startTime: 'asc' } });
    }
    res.json(shifts);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi lấy danh sách ca làm' });
  }
});

router.post('/shifts', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { name, startTime, endTime, breakTime, workHours, isActive } = req.body;
    if (!name?.trim() || !startTime || !endTime) {
      return res.status(400).json({ error: 'Tên ca, giờ bắt đầu và giờ kết thúc không được để trống.' });
    }
    const cleanStart = String(startTime).trim();
    const cleanEnd = String(endTime).trim();
    if (!/^\d{2}:\d{2}$/.test(cleanStart) || !/^\d{2}:\d{2}$/.test(cleanEnd)) {
      return res.status(400).json({ error: 'Giờ bắt đầu và giờ kết thúc phải đúng định dạng HH:mm.' });
    }
    const parsedWorkHours = workHours !== undefined ? Number(workHours) : 8;
    if (!Number.isFinite(parsedWorkHours) || parsedWorkHours <= 0) {
      return res.status(400).json({ error: 'Số giờ công chuẩn của ca phải lớn hơn 0.' });
    }

    const shift = await prisma.shift.create({
      data: {
        name: String(name).trim(),
        startTime: cleanStart,
        endTime: cleanEnd,
        breakTime: breakTime || null,
        workHours: parsedWorkHours,
        isActive: isActive !== undefined ? Boolean(isActive) : true
      }
    });

    const activeDefault = await syncDefaultShiftSettings();

    await createAuditLog({
      action: 'CREATE_SHIFT',
      tableName: 'Shift',
      recordId: shift.id,
      accountId: req.user?.accountId,
      details: `Thiết lập ca làm việc "${shift.name}" (${shift.startTime} - ${shift.endTime})${activeDefault?.id === shift.id ? ' [Đã đồng bộ STANDARD_SHIFT_END_TIME & STANDARD_WORK_HOURS_PER_DAY]' : ''}`
    });

    return res.status(201).json(shift);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi thêm ca làm việc' });
  }
});

router.put('/shifts/:id', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { name, startTime, endTime, breakTime, workHours, isActive } = req.body;
    if (!name?.trim() || !startTime || !endTime) {
      return res.status(400).json({ error: 'Tên ca, giờ bắt đầu và giờ kết thúc không được để trống.' });
    }
    const cleanStart = String(startTime).trim();
    const cleanEnd = String(endTime).trim();
    if (!/^\d{2}:\d{2}$/.test(cleanStart) || !/^\d{2}:\d{2}$/.test(cleanEnd)) {
      return res.status(400).json({ error: 'Giờ bắt đầu và giờ kết thúc phải đúng định dạng HH:mm.' });
    }
    const parsedWorkHours = workHours !== undefined ? Number(workHours) : 8;
    if (!Number.isFinite(parsedWorkHours) || parsedWorkHours <= 0) {
      return res.status(400).json({ error: 'Số giờ công chuẩn của ca phải lớn hơn 0.' });
    }
    const existingShift = await prisma.shift.findUnique({ where: { id } });
    if (!existingShift) {
      return res.status(404).json({ error: 'Không tìm thấy ca làm việc.' });
    }

    const shift = await prisma.shift.update({
      where: { id },
      data: {
        name: String(name).trim(),
        startTime: cleanStart,
        endTime: cleanEnd,
        breakTime: breakTime || null,
        workHours: parsedWorkHours,
        isActive: isActive !== undefined ? Boolean(isActive) : true
      }
    });

    // Mô hình 1 ca hành chính chung: tự đồng bộ giờ tan ca & số giờ công chuẩn sang SystemSetting (kể cả khi tắt/bật ca chính)
    const activeDefault = await syncDefaultShiftSettings();

    await createAuditLog({
      action: 'UPDATE_SHIFT',
      tableName: 'Shift',
      recordId: shift.id,
      accountId: req.user?.accountId,
      details: `Cập nhật ca làm việc "${shift.name}" (${shift.startTime} - ${shift.endTime}, ${parsedWorkHours}h)${activeDefault?.id === shift.id ? ' [Đã đồng bộ STANDARD_SHIFT_END_TIME & STANDARD_WORK_HOURS_PER_DAY]' : ''}`
    });

    return res.json(shift);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi cập nhật ca làm việc' });
  }
});

router.delete('/shifts/:id', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const shift = await prisma.shift.findUnique({ where: { id } });
    if (!shift) {
      return res.status(404).json({ error: 'Không tìm thấy ca làm việc.' });
    }

    await prisma.shift.delete({ where: { id } });
    await syncDefaultShiftSettings();

    await createAuditLog({
      action: 'DELETE_SHIFT',
      tableName: 'Shift',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Xóa ca làm việc "${shift.name}"`
    });

    return res.json({ message: 'Đã xóa ca làm việc thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi xóa ca làm' });
  }
});

// 6. Yêu cầu Giải trình & Điều chỉnh Chấm công (Attendance Adjustments)
router.get('/adjustments', authenticateToken, async (req: any, res: Response) => {
  try {
    const where: any = {};

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      where.employeeId = selfEmpId;
    }

    let records = await prisma.attendanceAdjustment.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            code: true,
            department: { select: { name: true } },
            position: { select: { title: true } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(records);
  } catch (error: any) {
    console.error('Error in GET /api/attendance/adjustments:', error);
    res.status(500).json({ error: 'Lỗi lấy yêu cầu điều chỉnh: ' + (error?.message || error) });
  }
});

// Nhân viên nộp Đơn xin xác nhận chấm công / Đơn xin phép đi muộn (Chuẩn Công ty LLA)
router.post('/adjustments', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, date, type, oldTime, newTime, reason } = req.body;
    const adminUser = isAdminRole(req.user?.role);

    let empId = employeeId;
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      empId = selfEmpId;
    } else if (!empId) {
      empId = req.user?.employeeId;
    }

    const cleanType = String(type || '').trim();
    const cleanReason = String(reason || '').trim();
    if (!empId || !date || !cleanType || !cleanReason) {
      return res.status(400).json({ error: 'Vui lòng chọn ngày, loại đơn và nhập lý do giải trình hợp lệ!' });
    }

    const empRecord = await prisma.employee.findUnique({
      where: { id: empId },
      select: { id: true, status: true }
    });
    if (!empRecord) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên.' });
    }
    if (empRecord.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân viên đã nghỉ việc không thể nộp đơn giải trình chấm công.' });
    }

    const lowerType = cleanType.toLowerCase();
    const isLateRequest = lowerType.includes('đi muộn');
    const isEarlyLeaveRequest = lowerType.includes('về sớm');
    const isConfirmRequest =
      !isLateRequest &&
      !isEarlyLeaveRequest &&
      (lowerType.includes('xác nhận') || lowerType.includes('quên') || lowerType.includes('chấm công') || lowerType.includes('công tác') || lowerType.includes('lỗi'));
    if (!isLateRequest && !isEarlyLeaveRequest && !isConfirmRequest) {
      return res.status(400).json({ error: 'Loại đơn giải trình chấm công không hợp lệ.' });
    }

    const parsedDate = parseCalendarDateToUtc(date);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Định dạng ngày giải trình không hợp lệ!' });
    }
    const { year, month, day, dateStr, utcDate: adjustmentDate } = parsedDate;
    const todayStr = getVnNowParts().dateStr;
    if (dateStr > todayStr) {
      return res.status(400).json({ error: 'Không thể nộp đơn giải trình hoặc điều chỉnh chấm công cho ngày tương lai!' });
    }

    // BR-ATT-02: Kiểm tra kỳ công / kỳ lương đã KHÓA SỔ (LOCKED) chưa
    if (await isPayrollPeriodLocked(adjustmentDate, adjustmentDate)) {
      return res.status(400).json({
        error: `Kỳ lương tháng ${month}-${year} đã được Giám đốc phê duyệt và KHÓA SỔ (LOCKED). Không thể nộp đơn cho kỳ này!`
      });
    }

    // Chặn giải trình vào ngày nghỉ tuần / ngày lễ / ngày đã nghỉ phép cả ngày
    const dayMult = await getDayWorkMultiplier(toVnMiddayDate(year, month, day));
    if (dayMult <= 0) {
      return res.status(400).json({ error: `Ngày ${dateStr} là ngày nghỉ cuối tuần (0 công chuẩn), không áp dụng đơn giải trình chấm công.` });
    }
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
    const [holidayMatch, approvedLeavesOnDay, existingSameDayAdjs] = await Promise.all([
      prisma.holiday.findFirst({
        where: { OR: [{ date: adjustmentDate }, { date: { gte: adjustmentDate, lt: nextDay } }] },
        select: { name: true }
      }),
      prisma.leaveRequest.findMany({
        where: {
          employeeId: empId,
          status: 'APPROVED',
          startDate: { lte: adjustmentDate },
          endDate: { gte: adjustmentDate }
        }
      }),
      prisma.attendanceAdjustment.findMany({
        where: {
          employeeId: empId,
          date: { gte: adjustmentDate, lt: nextDay },
          status: { in: ['PENDING', 'APPROVED'] }
        }
      })
    ]);

    if (holidayMatch) {
      return res.status(400).json({ error: `Ngày ${dateStr} là ngày nghỉ lễ (${holidayMatch.name}), không cần nộp đơn giải trình chấm công.` });
    }

    const isFullDayLeave = approvedLeavesOnDay.some(lr => {
      const sStr = lr.startDate.toISOString().split('T')[0];
      const eStr = lr.endDate.toISOString().split('T')[0];
      if (sStr === eStr) return !lr.session || lr.session === 'ALL_DAY';
      if (dateStr > sStr && dateStr < eStr) return true;
      if (dateStr === sStr) return !lr.startSession || lr.startSession === 'MORNING';
      return !lr.endSession || lr.endSession === 'AFTERNOON';
    });
    if (isFullDayLeave) {
      return res.status(400).json({ error: `Ngày ${dateStr} đã có đơn nghỉ phép cả ngày được duyệt, không thể nộp đơn giải trình chấm công.` });
    }

    const reqCategory = isLateRequest ? 'LATE' : (isEarlyLeaveRequest ? 'EARLY' : 'CONFIRM');
    const hasDuplicate = existingSameDayAdjs.some(a => {
      const t = String(a.type || '').toLowerCase();
      const cat = t.includes('đi muộn') ? 'LATE' : (t.includes('về sớm') ? 'EARLY' : 'CONFIRM');
      return cat === reqCategory;
    });
    if (hasDuplicate) {
      return res.status(409).json({ error: `Ngày ${dateStr} đã có đơn giải trình cùng loại đang chờ duyệt hoặc đã được duyệt.` });
    }

    let computedNewTime = newTime || 'Xác nhận đủ ca (08:00 - 17:30)';

    if (isLateRequest || isEarlyLeaveRequest) {
      const mStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
      const mEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
      const keyword = isLateRequest ? 'đi muộn' : 'về sớm';
      const label = isLateRequest ? 'đi muộn' : 'về sớm';
      const monthPermRequests = await prisma.attendanceAdjustment.findMany({
        where: {
          employeeId: empId,
          date: { gte: mStart, lte: mEnd },
          type: { contains: keyword, mode: 'insensitive' },
          status: { not: 'REJECTED' }
        }
      });
      const maxLateQuota = await getSettingValue('MAX_LATE_PERMISSION_PER_MONTH', 3);
      const orderNum = monthPermRequests.length + 1;
      if (orderNum <= Number(maxLateQuota)) {
        computedNewTime = isEarlyLeaveRequest
          ? `Xin về sớm có phép - tính công theo giờ thực tế (Lần ${orderNum}/${maxLateQuota} trong tháng)`
          : `Xin miễn phạt tiền ${label} (Lần ${orderNum}/${maxLateQuota} trong tháng)`;
      } else {
        computedNewTime = `Lần ${orderNum}/${maxLateQuota} ${label} trong tháng (Vượt hạn mức ${maxLateQuota} lần - Tính theo giờ thực tế)`;
      }
    }

    const adjustment = await prisma.attendanceAdjustment.create({
      data: {
        employeeId: empId,
        date: adjustmentDate,
        type: cleanType,
        oldTime: oldTime || null,
        newTime: computedNewTime,
        reason: cleanReason,
        status: 'PENDING'
      }
    });

    await createAuditLog({
      action: 'SUBMIT_ATTENDANCE_ADJUSTMENT',
      tableName: 'AttendanceAdjustment',
      recordId: adjustment.id,
      accountId: req.user?.accountId,
      details: `Nộp "${cleanType}" cho ngày ${dateStr}. Lý do: ${cleanReason}`
    });

    return res.status(201).json({ message: 'Đã gửi đơn thành công', adjustment });
  } catch (error: any) {
    console.error('Error creating adjustment:', error);
    return res.status(500).json({ error: 'Lỗi khi gửi đơn xác nhận / xin phép đi muộn' });
  }
});

// 7. Duyệt / Từ chối Đơn xác nhận chấm công & Đơn xin phép đi muộn
router.put('/adjustments/:id/status', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { status } = req.body; // APPROVED | REJECTED

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Trạng thái không hợp lệ (chỉ chấp nhận APPROVED hoặc REJECTED)' });
    }

    const adjCheck = await prisma.attendanceAdjustment.findUnique({ where: { id } });
    if (!adjCheck) {
      return res.status(404).json({ error: 'Không tìm thấy đơn' });
    }

    if (adjCheck.status !== 'PENDING') {
      return res.status(400).json({ error: 'Đơn này đã được xử lý trước đó' });
    }

    // BR-ATT-02: Kiểm tra kỳ lương của ngày giải trình đã KHÓA SỔ chưa
    const adjParsed = parseCalendarDateToUtc(adjCheck.date);
    if (await isPayrollPeriodLocked(adjCheck.date, adjCheck.date)) {
      const mLabel = adjParsed ? `${adjParsed.month}-${adjParsed.year}` : '';
      return res.status(400).json({
        error: `Kỳ lương tháng ${mLabel} đã KHÓA SỔ (LOCKED). Không thể phê duyệt thay đổi công của kỳ này!`
      });
    }

    // Chống tự phê duyệt
    if (req.user?.employeeId && adjCheck.employeeId === req.user.employeeId) {
      return res.status(403).json({ error: 'Người nộp đơn không thể tự phê duyệt đơn của chính mình.' });
    }

    const activeShift = await getDefaultActiveShift();
    const maxLateQuota = parseSettingNumber(await getSettingValue('MAX_LATE_PERMISSION_PER_MONTH', 3), 3, { min: 0 });

    const result = await prisma.$transaction(async (tx) => {
      const claim = await tx.attendanceAdjustment.updateMany({
        where: { id, status: 'PENDING' },
        data: { status }
      });
      if (claim.count === 0) {
        throw new Error('Đơn này đã được xử lý trước đó');
      }

      const adjustment = await tx.attendanceAdjustment.findUniqueOrThrow({
        where: { id }
      });

      const rawDateStr = adjustment.date instanceof Date
        ? adjustment.date.toISOString().split('T')[0]
        : String(adjustment.date).split('T')[0];
      const [year, month, day] = rawDateStr.split('-').map(Number);

      const rawDayMult = await getDayWorkMultiplier(toVnMiddayDate(year, month, day));
      const adjDayMult = rawDayMult;

      // Nếu APPROVED -> Đồng bộ và cập nhật thực tế vào bảng Attendance theo quy chế LLA
      if (status === 'APPROVED') {
        if (adjDayMult <= 0) {
          throw new Error(`Ngày ${rawDateStr} là ngày nghỉ cuối tuần (0 công chuẩn), không thể duyệt bù công.`);
        }

        const startOfDay = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
        const nextDay = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));

        const [att, holidayOnDay, leavesOnDay] = await Promise.all([
          tx.attendance.findFirst({
            where: {
              employeeId: adjustment.employeeId,
              OR: [
                { date: startOfDay },
                { date: { gte: startOfDay, lt: nextDay } }
              ]
            }
          }),
          tx.holiday.findFirst({
            where: { OR: [{ date: startOfDay }, { date: { gte: startOfDay, lt: nextDay } }] },
            select: { name: true }
          }),
          tx.leaveRequest.findMany({
            where: {
              employeeId: adjustment.employeeId,
              status: 'APPROVED',
              startDate: { lt: nextDay },
              endDate: { gte: startOfDay }
            },
            include: { leaveTypeConfig: { select: { paid: true, paidBy: true } } }
          })
        ]);

        if (holidayOnDay || att?.status === 'HOLIDAY') {
          throw new Error(`Ngày ${rawDateStr} là ngày nghỉ lễ (HOLIDAY), không thể ghi đè bằng đơn giải trình.`);
        }

        const isFullDayLeave = leavesOnDay.some(lr => {
          const sStr = lr.startDate.toISOString().split('T')[0];
          const eStr = lr.endDate.toISOString().split('T')[0];
          if (sStr === eStr) return !lr.session || lr.session === 'ALL_DAY';
          if (rawDateStr > sStr && rawDateStr < eStr) return true;
          if (rawDateStr === sStr) return !lr.startSession || lr.startSession === 'MORNING';
          return !lr.endSession || lr.endSession === 'AFTERNOON';
        });
        if (isFullDayLeave) {
          throw new Error(`Ngày ${rawDateStr} đã có đơn nghỉ phép cả ngày được duyệt, không thể ghi đè bằng đơn giải trình.`);
        }

        const shiftStartStr = activeShift?.startTime || '08:00';
        const shiftEndStr = activeShift?.endTime || '17:30';
        const [sH, sM] = shiftStartStr.split(':').map(Number);
        const [eH, eM] = shiftEndStr.split(':').map(Number);
        const isOvernightShift = !isNaN(sH) && !isNaN(eH) && (eH * 60 + (eM || 0) <= sH * 60 + (sM || 0));
        const defaultCheckIn = new Date(`${rawDateStr}T${shiftStartStr}:00+07:00`);
        const rawDefaultOut = new Date(`${rawDateStr}T${shiftEndStr}:00+07:00`);
        const defaultCheckOut = isOvernightShift ? new Date(rawDefaultOut.getTime() + 86400000) : rawDefaultOut;

        const isLateType = String(adjustment.type).toLowerCase().includes('đi muộn');
        const isEarlyLeaveType = String(adjustment.type).toLowerCase().includes('về sớm');

        if (isLateType || isEarlyLeaveType) {
          if (!att || (!att.checkIn && !att.checkOut)) {
            throw new Error(`Không có dữ liệu giờ vào/ra thực tế ngày ${rawDateStr} để áp dụng đơn xin ${isLateType ? 'đi muộn' : 'về sớm'}. Hãy dùng đơn xác nhận chấm công hoặc điều chỉnh thủ công.`);
          }

          // Đánh giá lại hạn mức đi muộn / về sớm tại thời điểm duyệt để tránh lệch khi có đơn trước đó bị từ chối
          const mStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
          const mEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
          const permKeyword = isLateType ? 'đi muộn' : 'về sớm';
          const approvedPermInMonth = await tx.attendanceAdjustment.count({
            where: {
              employeeId: adjustment.employeeId,
              date: { gte: mStart, lte: mEnd },
              type: { contains: permKeyword, mode: 'insensitive' },
              status: 'APPROVED'
            }
          });
          const isOverQuota = approvedPermInMonth > maxLateQuota;
          const overQuotaStatus = isEarlyLeaveType ? 'EARLY_LEAVE' : 'LATE';
          const targetStatus = att.status === 'ON_LEAVE' ? 'ON_LEAVE' : (isOverQuota ? overQuotaStatus : 'NORMAL');

          const effectiveIn = att.checkIn || defaultCheckIn;
          const effectiveOut = att.checkOut || defaultCheckOut;
          const morningCutoff = String(await getSettingValue('MORNING_LATE_CUTOFF_TIME', '09:00'));
          const graceMin = Number(await getSettingValue('LATE_GRACE_PERIOD_MINUTES', 5));

          // Tính đúng phần công nghỉ phép hưởng lương thực tế từ LeaveRequest APPROVED (tránh lấy att.workingDay gây cộng đúp công đã làm)
          let priorLeave = 0;
          let hasMorningLeave = false;
          if (att.status === 'ON_LEAVE') {
            for (const lr of leavesOnDay) {
              const sStr = parseCalendarDateToUtc(lr.startDate)?.dateStr || '';
              const eStr = parseCalendarDateToUtc(lr.endDate)?.dateStr || '';
              const isPaidLeave = lr.snapshotPaidBy
                ? lr.snapshotPaidBy === 'COMPANY'
                : (lr.leaveTypeConfig
                  ? (lr.leaveTypeConfig.paidBy ? lr.leaveTypeConfig.paidBy === 'COMPANY' : Boolean(lr.leaveTypeConfig.paid))
                  : lr.leaveType === 'PAID');
              let frac = 1.0;
              if (sStr && eStr && sStr === eStr) {
                if (lr.session === 'MORNING' || (lr.startSession === 'MORNING' && lr.endSession === 'MORNING')) {
                  frac = 0.5;
                  hasMorningLeave = true;
                } else if (lr.session === 'AFTERNOON' || (lr.startSession === 'AFTERNOON' && lr.endSession === 'AFTERNOON')) {
                  frac = 0.5;
                }
              } else {
                if (rawDateStr === sStr && lr.startSession === 'AFTERNOON') {
                  frac = 0.5;
                } else if (rawDateStr === eStr && lr.endSession === 'MORNING') {
                  frac = 0.5;
                  hasMorningLeave = true;
                }
              }
              if (isPaidLeave) {
                priorLeave = Number(Math.min(1.0 * adjDayMult, priorLeave + frac * adjDayMult).toFixed(2));
              }
            }
          }

          const shiftCalc = calculateShiftWorkTime(effectiveIn, effectiveOut, activeShift, {
            morningCutoff,
            graceMinutes: graceMin,
            skipMorningCutoff: hasMorningLeave
          });

          const earned = await calculateEarnedWorkingDay({
            netHours: shiftCalc.netHours,
            isEarlyLeave: shiftCalc.isEarlyLeave,
            morningForfeited: shiftCalc.morningForfeited,
            dayMult: adjDayMult,
            adjustmentMode: isOverQuota
              ? null
              : (isEarlyLeaveType ? 'EARLY_LEAVE_PERMISSION' : 'LATE_PERMISSION'),
            priorLeaveCredit: priorLeave
          });

          await tx.attendance.update({
            where: { id: att.id },
            data: {
              date: startOfDay,
              checkIn: effectiveIn,
              checkOut: effectiveOut,
              workingDay: earned.workingDay,
              status: targetStatus
            }
          });
        } else {
          // Đơn xin xác nhận chấm công (Quên Check-in / Check-out)
          const targetStatus = att?.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'NORMAL';
          if (att) {
            await tx.attendance.update({
              where: { id: att.id },
              data: {
                date: startOfDay,
                checkIn: att.checkIn || defaultCheckIn,
                checkOut: att.checkOut || defaultCheckOut,
                workingDay: 1.0 * adjDayMult,
                status: targetStatus
              }
            });
          } else {
            await tx.attendance.create({
              data: {
                employeeId: adjustment.employeeId,
                date: startOfDay,
                checkIn: defaultCheckIn,
                checkOut: defaultCheckOut,
                workingDay: 1.0 * adjDayMult,
                status: 'NORMAL'
              }
            });
          }
        }
      }

      return adjustment;
    });

    await createAuditLog({
      action: status === 'APPROVED' ? 'APPROVE_ATTENDANCE_ADJUSTMENT' : 'REJECT_ATTENDANCE_ADJUSTMENT',
      tableName: 'AttendanceAdjustment',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Đã ${status === 'APPROVED' ? 'Duyệt và cập nhật công thực tế' : 'Từ chối'} yêu cầu điều chỉnh công #${id}`
    });

    return res.json({ message: `Đã ${status === 'APPROVED' ? 'chấp thuận' : 'từ chối'} yêu cầu điều chỉnh công`, record: result });
  } catch (error: any) {
    console.error('Error approving adjustment:', error);
    return res.status(400).json({ error: error.message || 'Lỗi xử lý duyệt điều chỉnh' });
  }
});

// 8. Điểm danh Bổ sung / Admin Ghi nhận Thay (UC-ATT-01-05: HR / Admin Only)
router.post('/manual', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, date, checkIn, checkOut, status, workingDay, note } = req.body;

    if (!employeeId || !date) {
      return res.status(400).json({ error: 'Nhân viên và Ngày chấm công không được để trống.' });
    }
    const actorRole = String(req.user?.role || '').toUpperCase();
    if (req.user?.employeeId && req.user.employeeId === employeeId && actorRole !== 'ADMIN' && actorRole !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Bạn không được phép tự điều chỉnh bảng chấm công thủ công của chính mình.' });
    }

    const parsedDate = parseCalendarDateToUtc(date);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Định dạng ngày chấm công không hợp lệ.' });
    }
    const { year, month, day, dateStr, utcDate: attDate } = parsedDate;
    const todayStr = getVnNowParts().dateStr;
    if (dateStr > todayStr) {
      return res.status(400).json({ error: 'Không thể nộp đơn giải trình hoặc điều chỉnh chấm công cho ngày tương lai!' });
    }
    const nextDate = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));

    // BR-ATT-02: Kiểm tra kỳ lương đã KHÓA SỔ chưa
    if (await isPayrollPeriodLocked(attDate, attDate)) {
      return res.status(400).json({
        error: `Kỳ lương tháng ${month}-${year} đã KHÓA SỔ (LOCKED). Không thể ghi nhận/điều chỉnh công thủ công cho kỳ này!`
      });
    }

    const empInfo = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, code: true, fullName: true, status: true }
    });
    if (!empInfo) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên cần điều chỉnh công.' });
    }
    if (empInfo.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể điều chỉnh công thủ công cho nhân viên đã nghỉ việc (RESIGNED).' });
    }

    const existing = await prisma.attendance.findFirst({
      where: {
        employeeId,
        OR: [
          { date: attDate },
          { date: { gte: attDate, lt: nextDate } }
        ]
      }
    });

    const rawStatus = String(status || 'NORMAL').toUpperCase().trim();
    const defaultWorkDay = rawStatus === 'ABSENT' || rawStatus === 'UNPAID_LEAVE'
      ? 0.0
      : rawStatus === 'ON_LEAVE_HALF'
        ? 0.5
        : 1.0;
    let parsedWorkingDay = workingDay !== undefined && workingDay !== null && workingDay !== '' ? Number(workingDay) : defaultWorkDay;
    let parsedStatus: any = rawStatus;

    if (rawStatus === 'ON_LEAVE_HALF') {
      parsedStatus = 'ON_LEAVE';
    } else if (rawStatus === 'UNPAID_LEAVE') {
      parsedStatus = 'ON_LEAVE';
    } else if (rawStatus === 'LATE_AND_EARLY') {
      parsedStatus = 'LATE';
    }

    const ALLOWED_ATT_STATUSES = ['NORMAL', 'LATE', 'EARLY_LEAVE', 'ON_LEAVE', 'HOLIDAY', 'ABSENT'];
    if (!ALLOWED_ATT_STATUSES.includes(parsedStatus)) {
      return res.status(400).json({ error: `Trạng thái chấm công "${rawStatus}" không hợp lệ.` });
    }

    if (!Number.isFinite(parsedWorkingDay) || parsedWorkingDay < 0 || parsedWorkingDay > 3) {
      return res.status(400).json({ error: 'Số công ghi nhận phải nằm trong khoảng từ 0 đến 3.' });
    }

    let parsedCheckIn: Date | null = null;
    let parsedCheckOut: Date | null = null;

    if (rawStatus === 'ON_LEAVE_HALF') {
      // Giữ nguyên giờ quẹt thẻ thực tế (hoặc cập nhật nếu truyền mới) cho ngày nghỉ nửa ngày
      parsedCheckIn = checkIn ? parseVnDateTime(checkIn) : (existing?.checkIn ?? null);
      parsedCheckOut = checkOut ? parseVnDateTime(checkOut) : (existing?.checkOut ?? null);
    } else if (rawStatus === 'ON_LEAVE' && (checkIn || checkOut)) {
      // Nếu bản ghi ON_LEAVE kèm giờ quẹt thẻ thực tế (VD: nửa ngày phép + nửa ngày làm) -> giữ nguyên log vào/ra
      parsedCheckIn = checkIn ? parseVnDateTime(checkIn) : null;
      parsedCheckOut = checkOut ? parseVnDateTime(checkOut) : null;
    } else if (['ON_LEAVE', 'HOLIDAY', 'ABSENT'].includes(parsedStatus)) {
      parsedCheckIn = null;
      parsedCheckOut = null;
    } else {
      if (checkIn) parsedCheckIn = parseVnDateTime(checkIn);
      if (checkOut) parsedCheckOut = parseVnDateTime(checkOut);
    }

    if ((parsedCheckIn && isNaN(parsedCheckIn.getTime())) || (parsedCheckOut && isNaN(parsedCheckOut.getTime()))) {
      return res.status(400).json({ error: 'Định dạng giờ vào/ra không hợp lệ.' });
    }
    if (parsedCheckIn && parsedCheckOut && parsedCheckOut.getTime() <= parsedCheckIn.getTime()) {
      // Hỗ trợ ca đêm qua ngày (nếu hệ thống có cấu hình ca đêm và tổng ca sau khi +24h <= 16h)
      const activeShifts = await prisma.shift.findMany({ where: { isActive: true }, select: { startTime: true, endTime: true } });
      const hasOvernightShift = activeShifts.some(s => s.endTime <= s.startTime);
      const nextDayOut = new Date(parsedCheckOut.getTime() + 86400000);
      if (hasOvernightShift && nextDayOut.getTime() - parsedCheckIn.getTime() <= 16 * 3600000) {
        parsedCheckOut = nextDayOut;
      } else {
        return res.status(400).json({ error: 'Giờ ra (Check-out) phải sau giờ vào (Check-in).' });
      }
    }

    let result;
    if (existing) {
      result = await prisma.attendance.update({
        where: { id: existing.id },
        data: {
          date: attDate,
          checkIn: parsedCheckIn,
          checkOut: parsedCheckOut,
          status: parsedStatus,
          workingDay: parsedWorkingDay
        }
      });
    } else {
      result = await prisma.attendance.create({
        data: {
          employeeId,
          date: attDate,
          checkIn: parsedCheckIn,
          checkOut: parsedCheckOut,
          status: parsedStatus,
          workingDay: parsedWorkingDay
        }
      });
    }

    const empLabel = `${empInfo.fullName} (${empInfo.code})`;
    const statusViMap: Record<string, string> = {
      NORMAL: 'Đúng giờ',
      LATE: 'Đi muộn',
      EARLY_LEAVE: 'Về sớm',
      LATE_AND_EARLY: 'Đi muộn & Về sớm',
      ABSENT: 'Vắng mặt',
      ON_LEAVE: 'Nghỉ phép hưởng lương',
      UNPAID_LEAVE: 'Nghỉ không lương',
      HOLIDAY: 'Nghỉ lễ'
    };
    const statusVi = statusViMap[parsedStatus] || parsedStatus;
    const [dYear, dMonth, dDay] = dateStr.split('-');
    const dateVi = `${dDay}/${dMonth}/${dYear}`;
    const verbText = existing ? 'Chỉnh sửa chấm công' : 'Ghi nhận công bổ sung';

    await createAuditLog({
      action: 'MANUAL_ATTENDANCE_RECORD',
      tableName: 'Attendance',
      recordId: result.id,
      accountId: req.user?.accountId,
      details: `${verbText} cho ${empLabel} ngày ${dateVi}: ${parsedWorkingDay} công (Trạng thái: ${statusVi})${note ? `. Ghi chú: ${note}` : ''}`
    });

    return res.status(200).json({ message: 'Ghi nhận chấm công thủ công thành công', record: result });
  } catch (error: any) {
    console.error('Error manual attendance:', error);
    return res.status(500).json({ error: 'Lỗi ghi nhận chấm công thủ công' });
  }
});

// 9. Tự động Chốt công Cuối ngày (UC-ATT-01-04: Daily Midnight Sweep)
router.post('/daily-sweep', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const vnToday = getVnNowParts();
    const parsedTarget = parseCalendarDateToUtc(req.body.date || vnToday.dateStr);
    if (!parsedTarget) {
      return res.status(400).json({ error: 'Ngày chốt công không hợp lệ.' });
    }
    const { year, month, day, dateStr: targetDateStr, utcDate: targetDate } = parsedTarget;
    if (targetDateStr > vnToday.dateStr) {
      return res.status(400).json({ error: 'Không thể chạy chốt công cho ngày tương lai!' });
    }
    const nextDate = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));

    if (await isPayrollPeriodLocked(targetDate, targetDate)) {
      return res.status(403).json({
        error: `Kỳ lương tháng ${month}-${year} đã KHÓA SỔ (LOCKED). Không thể chạy chốt công cho kỳ này!`
      });
    }

    const dayMult = await getDayWorkMultiplier(toVnMiddayDate(year, month, day));
    // Bỏ qua Chủ Nhật hoặc Thứ 7 nghỉ cách tuần (dayMult <= 0)
    if (dayMult <= 0) {
      return res.json({ message: 'Ngày nghỉ cuối tuần (Chủ Nhật / Thứ 7 nghỉ cách tuần), không chạy chốt công.', affected: 0 });
    }

    // Kiểm tra Ngày Lễ (Điều 112 BLLĐ 2019: Hưởng đủ ngày công * hệ số ngày)
    const holiday = await prisma.holiday.findFirst({
      where: {
        OR: [
          { date: targetDate },
          { date: { gte: targetDate, lt: nextDate } }
        ]
      }
    });

    const activeEmployees = await prisma.employee.findMany({
      where: { status: { in: ['ACTIVE', 'PROBATION', 'INTERNSHIP'] } },
      select: { id: true, fullName: true }
    });

    let processedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const emp of activeEmployees) {
        const att = await tx.attendance.findFirst({
          where: {
            employeeId: emp.id,
            OR: [
              { date: targetDate },
              { date: { gte: targetDate, lt: nextDate } }
            ]
          }
        });

        if (holiday) {
          // Ngày Lễ: Đảm bảo toàn bộ nhân sự được tính 1.0 * dayMult công với trạng thái HOLIDAY
          if (!att) {
            await tx.attendance.create({
              data: {
                employeeId: emp.id,
                date: targetDate,
                status: 'HOLIDAY',
                workingDay: 1.0 * dayMult
              }
            });
            processedCount++;
          } else if (att.status !== 'HOLIDAY') {
            await tx.attendance.update({
              where: { id: att.id },
              data: {
                status: 'HOLIDAY',
                workingDay: 1.0 * dayMult
              }
            });
            processedCount++;
          }
        } else {
          if (!att) {
            // Không có check-in và không có đơn phép -> ABSENT (Vắng mặt không phép)
            await tx.attendance.create({
              data: {
                employeeId: emp.id,
                date: targetDate,
                status: 'ABSENT',
                workingDay: 0.0
              }
            });
            processedCount++;
          } else if (att.checkIn && !att.checkOut && att.status !== 'ABSENT' && att.status !== 'ON_LEAVE') {
            // Có Check-in nhưng quên Check-out -> workingDay = 0 (Chờ giải trình)
            await tx.attendance.update({
              where: { id: att.id },
              data: {
                workingDay: 0.0
              }
            });
            processedCount++;
          }
        }
      }
    });

    await createAuditLog({
      action: 'ATTENDANCE_DAILY_SWEEP',
      tableName: 'Attendance',
      recordId: targetDateStr,
      accountId: req.user?.accountId,
      details: `Chạy chốt công ngày ${targetDateStr}. Số hồ sơ xử lý: ${processedCount}`
    });

    return res.json({
      message: `Đã hoàn thành chốt công ngày ${targetDateStr}.`,
      isHoliday: !!holiday,
      holidayName: holiday?.name || null,
      processedEmployees: processedCount
    });
  } catch (error: any) {
    console.error('Daily sweep error:', error);
    return res.status(500).json({ error: 'Lỗi khi thực hiện quét chốt công cuối ngày' });
  }
});

// Helper chuẩn hóa chuỗi ngày từ Excel/CSV (hỗ trợ YYYY-MM-DD, DD/MM/YYYY, YYYY/MM/DD)
function parseImportDateParts(rawDate: any): { year: number; month: number; day: number; dateStr: string } | null {
  return parseCalendarDateToUtc(rawDate);
}

function parseImportTimeParts(rawTime: any): { hour: number; minute: number; timeStr: string } | null {
  if (rawTime === null || rawTime === undefined) return null;
  const s = String(rawTime).trim();
  if (!s || !s.includes(':')) return null;
  const parts = s.split(':').map(p => parseInt(p, 10));
  const hour = parts[0];
  const minute = parts[1] ?? 0;
  if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return {
    hour,
    minute,
    timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  };
}

// 11. Import file log máy chấm công (Excel .xlsx/.xls hoặc CSV từ USB / Ronald Jack / ZKTeco)
router.post('/import-logs', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { logs } = req.body; // [{ employeeCode, date, checkIn, checkOut }]
    if (!Array.isArray(logs) || logs.length === 0) {
      return res.status(400).json({ error: 'Không tìm thấy dữ liệu log chấm công hợp lệ trong file.' });
    }

    const [
      employees,
      activeShift,
      morningCutoffRaw,
      graceMinRaw,
      satModeRaw,
      satMultiplierRaw,
      satAnchorRaw,
      calcModeRaw,
      standardHoursRaw,
      minFullRaw,
      minHalfRaw
    ] = await Promise.all([
      prisma.employee.findMany({ select: { id: true, code: true, fullName: true, status: true } }),
      getDefaultActiveShift(),
      getSettingValue('MORNING_LATE_CUTOFF_TIME', '09:00'),
      getSettingValue('LATE_GRACE_PERIOD_MINUTES', 5),
      getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING'),
      getSettingValue('SATURDAY_WORK_MULTIPLIER', 2),
      getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07'),
      getSettingValue('ATTENDANCE_WORK_CALCULATION_MODE', 'PRO_RATA'),
      getSettingValue('STANDARD_WORK_HOURS_PER_DAY', 8.0),
      getSettingValue('MIN_HOURS_FULL_DAY', 7.0),
      getSettingValue('MIN_HOURS_HALF_DAY', 3.5)
    ]);

    const empMap = new Map(employees.map(e => [e.code.trim().toUpperCase(), e]));
    const morningCutoff = String(morningCutoffRaw);
    const graceMin = Number(graceMinRaw);
    const cachedSatParams = {
      satMode: String(satModeRaw).toUpperCase().trim(),
      satMultiplier: Number(satMultiplierRaw),
      satAnchor: String(satAnchorRaw).trim()
    };
    const cachedWorkSettings = {
      calcMode: String(calcModeRaw).toUpperCase().trim(),
      standardHours: Number(standardHoursRaw),
      minFull: Number(minFullRaw),
      minHalf: Number(minHalfRaw)
    };

    const parsedItems: Array<{
      empId: string;
      empCode: string;
      dateParts: { year: number; month: number; day: number; dateStr: string };
      inParts: { hour: number; minute: number; timeStr: string } | null;
      outParts: { hour: number; minute: number; timeStr: string } | null;
    }> = [];
    const importErrors: string[] = [];

    let minDateUtc: Date | null = null;
    let maxDateUtc: Date | null = null;

    logs.forEach((item: any, idx: number) => {
      const rowNum = idx + 1;
      const code = String(item.employeeCode || '').trim().toUpperCase();
      const emp = empMap.get(code);
      if (!emp) {
        importErrors.push(`Dòng ${rowNum}: Không tìm thấy nhân viên mã "${code || '(trống)'}".`);
        return;
      }
      if (emp.status === 'RESIGNED') {
        importErrors.push(`Dòng ${rowNum}: Nhân viên ${code} (${emp.fullName}) đã nghỉ việc, bỏ qua.`);
        return;
      }

      const dateParts = parseImportDateParts(item.date);
      if (!dateParts) {
        importErrors.push(`Dòng ${rowNum}: Ngày "${item.date || ''}" của nhân viên ${code} không hợp lệ.`);
        return;
      }
      if (dateParts.dateStr > getVnNowParts().dateStr) {
        importErrors.push(`Dòng ${rowNum}: Không thể import chấm công cho ngày tương lai ${dateParts.dateStr}.`);
        return;
      }

      const inParts = parseImportTimeParts(item.checkIn);
      const outParts = parseImportTimeParts(item.checkOut);
      if (!inParts && !outParts) {
        importErrors.push(`Dòng ${rowNum}: Nhân viên ${code} ngày ${dateParts.dateStr} thiếu cả giờ vào và giờ ra.`);
        return;
      }

      const attDateUtc = new Date(Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day, 0, 0, 0, 0));
      if (!minDateUtc || attDateUtc < minDateUtc) minDateUtc = attDateUtc;
      if (!maxDateUtc || attDateUtc > maxDateUtc) maxDateUtc = attDateUtc;

      parsedItems.push({
        empId: emp.id,
        empCode: code,
        dateParts,
        inParts,
        outParts
      });
    });

    if (parsedItems.length === 0 || !minDateUtc || !maxDateUtc) {
      return res.status(400).json({
        error: importErrors[0] || 'Không có dòng nào khớp với Mã nhân viên hiện có trong hệ thống hoặc sai định dạng ngày.',
        errors: importErrors
      });
    }

    const resolvedMinDateUtc = minDateUtc as Date;
    const resolvedMaxDateUtc = maxDateUtc as Date;

    if (await isPayrollPeriodLocked(resolvedMinDateUtc, resolvedMaxDateUtc)) {
      return res.status(403).json({
        error: 'Khoảng ngày trong file import chứa kỳ lương đã KHÓA SỔ (LOCKED). Không thể ghi đè dữ liệu chấm công!'
      });
    }

    const maxDateEndUtc = new Date(resolvedMaxDateUtc.getTime() + 86399999);
    const [existingRecords, approvedAdjustments, holidaysInRange, approvedLeavesInRange] = await Promise.all([
      prisma.attendance.findMany({
        where: { date: { gte: resolvedMinDateUtc, lte: maxDateEndUtc } },
        select: { id: true, employeeId: true, date: true, checkIn: true, checkOut: true, status: true, workingDay: true }
      }),
      prisma.attendanceAdjustment.findMany({
        where: { date: { gte: resolvedMinDateUtc, lte: maxDateEndUtc }, status: 'APPROVED' },
        select: { employeeId: true, date: true }
      }),
      prisma.holiday.findMany({
        where: { date: { gte: resolvedMinDateUtc, lte: maxDateEndUtc } },
        select: { date: true }
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: 'APPROVED',
          startDate: { lte: maxDateEndUtc },
          endDate: { gte: resolvedMinDateUtc }
        },
        include: { leaveTypeConfig: { select: { paidBy: true } } }
      })
    ]);

    const approvedAdjKeySet = new Set(
      approvedAdjustments.map(a => `${a.employeeId}_${a.date.toISOString().split('T')[0]}`)
    );
    const holidayDateSet = new Set(
      holidaysInRange.map(h => h.date.toISOString().split('T')[0])
    );

    const existingMap = new Map<string, { id: string; checkIn: Date | null; checkOut: Date | null; status: string; workingDay: any }>();
    for (const rec of existingRecords) {
      const keyDate = rec.date.toISOString().split('T')[0];
      existingMap.set(`${rec.employeeId}_${keyDate}`, {
        id: rec.id,
        checkIn: rec.checkIn,
        checkOut: rec.checkOut,
        status: rec.status,
        workingDay: rec.workingDay
      });
    }

    const dayMultCache = new Map<string, number>();
    const toCreate: Array<{
      employeeId: string;
      date: Date;
      checkIn: Date | null;
      checkOut: Date | null;
      status: any;
      workingDay: number;
    }> = [];
    const toUpdate: Array<{
      id: string;
      date: Date;
      checkIn: Date | null;
      checkOut: Date | null;
      status: any;
      workingDay: number;
    }> = [];

    // Nếu trong file có nhiều dòng trùng (empId, dateStr), giữ bản ghi mới nhất
    const dedupMap = new Map<string, typeof parsedItems[number]>();
    for (const entry of parsedItems) {
      dedupMap.set(`${entry.empId}_${entry.dateParts.dateStr}`, entry);
    }

    for (const entry of dedupMap.values()) {
      const { empId, empCode, dateParts, inParts, outParts } = entry;
      const { year, month, day, dateStr } = dateParts;

      const existing = existingMap.get(`${empId}_${dateStr}`);
      if (holidayDateSet.has(dateStr) || existing?.status === 'HOLIDAY') {
        importErrors.push(`NV ${empCode} ngày ${dateStr}: Là ngày nghỉ lễ (HOLIDAY), giữ nguyên không ghi đè.`);
        continue;
      }
      if (approvedAdjKeySet.has(`${empId}_${dateStr}`)) {
        importErrors.push(`NV ${empCode} ngày ${dateStr}: Đã có đơn giải trình APPROVED, giữ nguyên không ghi đè.`);
        continue;
      }

      const dayLeaves = approvedLeavesInRange.filter(lr => {
        if (lr.employeeId !== empId) return false;
        const sStr = lr.startDate.toISOString().split('T')[0];
        const eStr = lr.endDate.toISOString().split('T')[0];
        return dateStr >= sStr && dateStr <= eStr;
      });
      const isFullDayLeave = dayLeaves.some(lr => {
        const sStr = lr.startDate.toISOString().split('T')[0];
        const eStr = lr.endDate.toISOString().split('T')[0];
        if (sStr === eStr) return !lr.session || lr.session === 'ALL_DAY';
        if (dateStr > sStr && dateStr < eStr) return true;
        if (dateStr === sStr) return !lr.startSession || lr.startSession === 'MORNING';
        return !lr.endSession || lr.endSession === 'AFTERNOON';
      });
      if (isFullDayLeave) {
        importErrors.push(`NV ${empCode} ngày ${dateStr}: Đã có đơn nghỉ phép cả ngày APPROVED, giữ nguyên không ghi đè.`);
        continue;
      }

      const hasMorningHalfLeave = dayLeaves.some(lr => {
        const sStr = lr.startDate.toISOString().split('T')[0];
        const eStr = lr.endDate.toISOString().split('T')[0];
        if (sStr === eStr) return lr.session === 'MORNING';
        return dateStr === eStr && lr.endSession === 'MORNING';
      });
      const hasAfternoonHalfLeave = dayLeaves.some(lr => {
        const sStr = lr.startDate.toISOString().split('T')[0];
        const eStr = lr.endDate.toISOString().split('T')[0];
        if (sStr === eStr) return lr.session === 'AFTERNOON';
        return dateStr === sStr && lr.startSession === 'AFTERNOON';
      });
      if (hasMorningHalfLeave && hasAfternoonHalfLeave) {
        importErrors.push(`NV ${empCode} ngày ${dateStr}: Đã nghỉ phép đủ sáng + chiều APPROVED, giữ nguyên không ghi đè.`);
        continue;
      }

      const attDateUtc = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
      const checkInUtc7 = inParts ? new Date(`${dateStr}T${inParts.timeStr}:00+07:00`) : null;
      let checkOutUtc7 = outParts ? new Date(`${dateStr}T${outParts.timeStr}:00+07:00`) : null;
      const isOvernightShift = Boolean(
        activeShift?.startTime && activeShift?.endTime && activeShift.endTime <= activeShift.startTime
      );
      if (checkInUtc7 && checkOutUtc7 && checkOutUtc7 <= checkInUtc7) {
        if (!isOvernightShift) {
          importErrors.push(`NV ${empCode} ngày ${dateStr}: Giờ ra (${outParts!.timeStr}) không sau giờ vào (${inParts!.timeStr}), bỏ qua.`);
          continue;
        }
        checkOutUtc7 = new Date(checkOutUtc7.getTime() + 86400000);
      }

      let dayMult = dayMultCache.get(dateStr);
      if (dayMult === undefined) {
        dayMult = await getDayWorkMultiplier(toVnMiddayDate(year, month, day), cachedSatParams);
        dayMultCache.set(dateStr, dayMult);
      }

      const mergedCheckIn = checkInUtc7 ?? existing?.checkIn ?? null;
      const mergedCheckOut = checkOutUtc7 ?? existing?.checkOut ?? null;

      // Tính đúng phần công nghỉ phép từ đơn APPROVED (không dùng existing.workingDay cũ tránh cộng dồn khi re-import)
      const paidHalfLeaveCredit = dayLeaves.reduce((sum, lr) => {
        const isCompanyPaid = lr.leaveTypeConfig ? lr.leaveTypeConfig.paidBy === 'COMPANY' : lr.leaveType === 'PAID';
        return sum + (isCompanyPaid ? 0.5 * dayMult! : 0);
      }, 0);

      let status: any = 'EARLY_LEAVE';
      let workingDay = paidHalfLeaveCredit;

      if (mergedCheckIn && mergedCheckOut && mergedCheckOut > mergedCheckIn) {
        const shiftCalc = calculateShiftWorkTime(mergedCheckIn, mergedCheckOut, activeShift, {
          morningCutoff,
          graceMinutes: graceMin,
          skipMorningCutoff: hasMorningHalfLeave
        });

        const earned = await calculateEarnedWorkingDay({
          netHours: shiftCalc.netHours,
          isEarlyLeave: shiftCalc.isEarlyLeave,
          morningForfeited: shiftCalc.morningForfeited,
          dayMult,
          priorLeaveCredit: paidHalfLeaveCredit,
          cachedSettings: cachedWorkSettings
        });
        workingDay = earned.workingDay;

        if (dayLeaves.length > 0 || existing?.status === 'ON_LEAVE') {
          status = 'ON_LEAVE';
        } else if (shiftCalc.morningForfeited || shiftCalc.isLate) {
          status = 'LATE';
        } else if (shiftCalc.isEarlyLeave) {
          status = 'EARLY_LEAVE';
        } else {
          status = 'NORMAL';
        }
      } else if (mergedCheckIn || mergedCheckOut) {
        // Quên chấm công vào hoặc ra -> Chờ giải trình (chỉ giữ phần công nghỉ phép nếu có)
        status = dayLeaves.length > 0 || existing?.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'EARLY_LEAVE';
        workingDay = paidHalfLeaveCredit;
      }

      if (existing) {
        toUpdate.push({
          id: existing.id,
          date: attDateUtc,
          checkIn: mergedCheckIn,
          checkOut: mergedCheckOut,
          status,
          workingDay
        });
      } else {
        toCreate.push({
          employeeId: empId,
          date: attDateUtc,
          checkIn: mergedCheckIn,
          checkOut: mergedCheckOut,
          status,
          workingDay
        });
      }
    }

    // Thực thi batch tốc độ cao
    if (toCreate.length > 0) {
      await prisma.attendance.createMany({ data: toCreate });
    }
    const BATCH_SIZE = 50;
    for (let i = 0; i < toUpdate.length; i += BATCH_SIZE) {
      const slice = toUpdate.slice(i, i + BATCH_SIZE);
      await prisma.$transaction(
        slice.map(u =>
          prisma.attendance.update({
            where: { id: u.id },
            data: {
              date: u.date,
              checkIn: u.checkIn,
              checkOut: u.checkOut,
              status: u.status,
              workingDay: u.workingDay
            }
          })
        )
      );
    }

    const importedCount = toCreate.length + toUpdate.length;

    await createAuditLog({
      action: 'IMPORT_MACHINE_ATTENDANCE_LOGS',
      tableName: 'Attendance',
      recordId: 'BATCH_MACHINE_IMPORT',
      accountId: req.user?.accountId,
      details: `Import file log máy chấm công: cập nhật ${importedCount} bản ghi (${toCreate.length} mới, ${toUpdate.length} cập nhật${importErrors.length > 0 ? `, bỏ qua ${importErrors.length} dòng` : ''}).`
    });

    return res.json({
      message: `Đã import thành công ${importedCount} bản ghi từ file log máy chấm công!${importErrors.length > 0 ? ` (Bỏ qua ${importErrors.length} dòng không hợp lệ)` : ''}`,
      imported: importedCount,
      successCount: importedCount,
      created: toCreate.length,
      updated: toUpdate.length,
      skippedCount: importErrors.length,
      errors: importErrors.slice(0, 50)
    });
  } catch (error: any) {
    console.error('Import logs error:', error);
    return res.status(500).json({ error: 'Lỗi khi import file dữ liệu máy chấm công' });
  }
});

export default router;
