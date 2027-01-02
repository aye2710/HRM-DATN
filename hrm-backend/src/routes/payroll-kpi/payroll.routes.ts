import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { getSettingValue, parseSettingNumber, calculateMonthlyStandardDays } from '../system/setting.routes';
import { calculateDynamicLeaveQuota, calculateResignationLeaveSettlement } from '../attendance/leave.routes';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { computeMonthlySplitCompensation } from '../../utils/hrCompensation';
import { parseCalendarDateToUtc } from '../../utils/date';

const router = Router();

const hrOrAccountant = adminOnly;
const hrManagerOnly = adminOnly;

const generatingPeriods = new Set<string>();

/**
 * Helper dùng chung (Single Source of Truth) xác định trạng thái tạm khóa chi trả phiếu lương
 * (chậm nộp hồ sơ gốc Onboarding > ONBOARDING_CHECKLIST_DEADLINE ngày hoặc bị khóa thủ công).
 */
export const resolvePayslipPaymentLock = (
  payslip: {
    details?: Array<{ type: string; description?: string | null }>;
    employee?: {
      status?: string | null;
      joinDate?: Date | string | null;
      onboardingTasks?: Array<{ category?: string | null; taskName?: string | null; isCompleted?: boolean }>;
    } | null;
  },
  onboardingDeadlineDays: number
): { isPaymentLocked: boolean; paymentLockReason: string } => {
  const details = payslip.details || [];
  const holdDetail = details.find(d => d.type === 'PAYMENT_HOLD');
  const unlockDetail = details.find(d => d.type === 'PAYMENT_UNLOCKED');

  if (unlockDetail) {
    return {
      isPaymentLocked: false,
      paymentLockReason: unlockDetail.description || 'Đã mở khóa chi trả thủ công'
    };
  }
  if (holdDetail) {
    return {
      isPaymentLocked: true,
      paymentLockReason: holdDetail.description || 'Tạm khóa chi trả theo chỉ đạo Kế toán / HR'
    };
  }

  const joinDate = payslip.employee?.joinDate ? new Date(payslip.employee.joinDate) : null;
  if (joinDate && !isNaN(joinDate.getTime())) {
    const diffDays = Math.floor((Date.now() - joinDate.getTime()) / (1000 * 60 * 60 * 24));
    const hasIncompleteDocTasks = Boolean(
      payslip.employee?.onboardingTasks?.some(
        t =>
          !t.isCompleted &&
          (t.category === 'CONTRACT' ||
            /hồ sơ|giấy tờ|cccd/i.test(String(t.taskName || '')))
      )
    );
    const isStillOnboarding = payslip.employee?.status === 'ONBOARDING';

    if (diffDays > onboardingDeadlineDays && (hasIncompleteDocTasks || isStillOnboarding)) {
      return {
        isPaymentLocked: true,
        paymentLockReason: `Chậm nộp hồ sơ gốc quá ${diffDays} ngày (Vượt hạn định ${onboardingDeadlineDays} ngày)`
      };
    }
  }

  return { isPaymentLocked: false, paymentLockReason: '' };
};

const normalizeMonthYear = (rawMonth: any, rawYear: any) => {
  const numMonth = Number(rawMonth);
  const numYear = Number(rawYear);
  if (
    !Number.isInteger(numMonth) ||
    !Number.isInteger(numYear) ||
    numMonth < 1 ||
    numMonth > 12 ||
    numYear < 2000 ||
    numYear > 2100
  ) {
    return null;
  }
  return { numMonth, numYear, monthYear: `${numMonth}-${numYear}` };
};

const parseMonthYearValue = (monthYear: string | null | undefined) => {
  const [m, y] = String(monthYear || '0-0').split('-').map(Number);
  return { month: m || 0, year: y || 0, sortKey: (y || 0) * 100 + (m || 0) };
};

const buildLlaDetailItems = (args: {
  llaMeta: any;
  standardDays: number;
  reviewScore?: number;
  autoKpiBonus?: number;
  totalOTHours?: number;
  otAndRewardAmount?: number;
  leaveSettlementPay?: number;
  remainingLeaveDays?: number;
}) => {
  const {
    llaMeta,
    standardDays,
    reviewScore = 0,
    autoKpiBonus = 0,
    totalOTHours = 0,
    otAndRewardAmount,
    leaveSettlementPay = 0,
    remainingLeaveDays = 0
  } = args;
  const preserveManual = Boolean(llaMeta.isManualAdjusted);
  const effectiveOtAndReward = otAndRewardAmount ?? llaMeta.otAndBonus;
  const segments = Array.isArray(llaMeta.splitSegments) ? llaMeta.splitSegments : [];

  return [
    {
      type: 'LLA_META',
      amount: llaMeta.netSalary,
      description: JSON.stringify(llaMeta)
    },
    ...(llaMeta.isSplitPeriod && !preserveManual && segments.length > 1
      ? segments.map((seg: any) => ({
          type: 'EARNING',
          amount: seg.salaryByDays,
          description: `Lương theo công (${String(seg.fromDate || '').slice(8, 10)}/${String(seg.fromDate || '').slice(5, 7)}→${String(seg.toDate || '').slice(8, 10)}/${String(seg.toDate || '').slice(5, 7)} • ${seg.stageLabel}): ${seg.workingDays} / ${standardDays} công × ${Number(seg.appliedMonthSalary || 0).toLocaleString('vi-VN')} đ`
        }))
      : [
          {
            type: 'EARNING',
            amount: llaMeta.salaryByDays,
            description: `Tổng lương theo ngày công (${llaMeta.actualWorkingDays} / ${standardDays} công chuẩn × ${Number(llaMeta.appliedMonthSalary || 0).toLocaleString('vi-VN')} đ)`
          }
        ]),
    ...(llaMeta.ctpAndCommission > 0
      ? [{
          type: 'EARNING',
          amount: llaMeta.ctpAndCommission,
          description: autoKpiBonus > 0 && autoKpiBonus === llaMeta.ctpAndCommission && llaMeta.kpiGrade
            ? `Thưởng hiệu suất KPI (Xếp loại ${llaMeta.kpiGrade} - ${reviewScore} điểm)`
            : 'CTP + Hoa hồng + Trách nhiệm + Thưởng'
        }]
      : []),
    ...(llaMeta.fixedAllowance > 0
      ? [{ type: 'EARNING', amount: llaMeta.fixedAllowance, description: 'Phụ cấp Điện thoại + Xăng xe + Ăn trưa' }]
      : []),
    ...(!preserveManual && effectiveOtAndReward > 0
      ? [{ type: 'EARNING', amount: effectiveOtAndReward, description: `Lương làm thêm giờ + Thưởng (${totalOTHours.toFixed(1)}h OT)` }]
      : preserveManual && llaMeta.otAndBonus > 0
        ? [{ type: 'EARNING', amount: llaMeta.otAndBonus, description: 'Lương làm thêm giờ + Thưởng' }]
        : []),
    ...(!preserveManual && leaveSettlementPay > 0
      ? [{ type: 'EARNING', amount: leaveSettlementPay, description: `Quyết toán ${remainingLeaveDays} ngày phép năm còn tồn (Điều 113 BLLĐ 2019)` }]
      : []),
    ...(llaMeta.bhxhDeduction > 0
      ? [{ type: 'DEDUCTION', amount: llaMeta.bhxhDeduction, description: `Trừ BHXH (${llaMeta.bhxhRate ?? 8}% trên mức ${Number(llaMeta.insuranceBaseSalary || 0).toLocaleString('vi-VN')} đ)` }]
      : []),
    ...(llaMeta.bhytDeduction > 0
      ? [{ type: 'DEDUCTION', amount: llaMeta.bhytDeduction, description: `Trừ BHYT (${llaMeta.bhytRate ?? 1.5}% trên mức ${Number(llaMeta.insuranceBaseSalary || 0).toLocaleString('vi-VN')} đ)` }]
      : []),
    ...(llaMeta.bhtnDeduction > 0
      ? [{ type: 'DEDUCTION', amount: llaMeta.bhtnDeduction, description: `Trừ BHTN (${llaMeta.bhtnRate ?? 1}% trên mức ${Number(llaMeta.bhtnBaseSalary || 0).toLocaleString('vi-VN')} đ)` }]
      : []),
    ...(llaMeta.advanceAmount > 0
      ? [{ type: 'DEDUCTION', amount: llaMeta.advanceAmount, description: 'Trừ khoản Ứng lương trong kỳ' }]
      : []),
    ...(llaMeta.unionFee > 0
      ? [{ type: 'DEDUCTION', amount: llaMeta.unionFee, description: 'Đóng Quỹ Công đoàn' }]
      : [])
  ];
};

/**
 * Helper: Trích xuất hoặc tính toán cấu trúc 16 cột Bảng lương chuẩn Công ty TNHH LLA cho từng Phiếu lương
 */
export const extractLlaPayslipData = (p: any, fallbackStandardDays = 26) => {
  const metaDetail = p.details?.find((d: any) => d.type === 'LLA_META');
  let parsedMeta: any = null;
  if (metaDetail?.description) {
    try {
      parsedMeta = JSON.parse(metaDetail.description);
    } catch (e) {
      parsedMeta = null;
    }
  }

  const stdDays = Number(parsedMeta?.standardWorkingDays || p.payrollPeriod?.standardWorkingDays || fallbackStandardDays || 26);
  const baseSalary = Number(p.baseSalary || 0);
  const actualWorkingDays = Number(parsedMeta?.actualWorkingDays ?? p.actualWorkingDays ?? 0);
  const contractType = parsedMeta?.contractType || 'OFFICIAL_1Y';
  const probationPercent = Number(parsedMeta?.probationPercent ?? (contractType === 'PROBATION' ? 85 : 100));
  const stageCode =
    parsedMeta?.stageCode ||
    (contractType === 'INTERNSHIP' ? 'INTERN_M2_3' : probationPercent < 100 ? 'PROBATION' : 'OFFICIAL');
  const stageLabel =
    parsedMeta?.stageLabel ||
    (contractType === 'INTERNSHIP'
      ? parsedMeta?.internMonthIndex
        ? `Thực tập T${parsedMeta.internMonthIndex}`
        : 'Thực tập'
      : probationPercent < 100
        ? `Thử việc ${probationPercent}%`
        : 'Chính thức 100%');
  const internMonthIndex = parsedMeta?.internMonthIndex ?? null;
  const appliedMonthSalary = Number(
    parsedMeta?.appliedMonthSalary ?? Math.round(baseSalary * (probationPercent / 100))
  );
  const salaryByDays = Number(
    parsedMeta?.salaryByDays ?? (stdDays > 0 ? Math.round((appliedMonthSalary / stdDays) * actualWorkingDays) : 0)
  );
  const ctpAndCommission = Number(parsedMeta?.ctpAndCommission ?? 0);
  const fixedAllowance = Number(parsedMeta?.fixedAllowance ?? 500000);
  const otAndBonus = Number(parsedMeta?.otAndBonus ?? 0);
  const insuranceBaseSalary = Number(
    parsedMeta?.insuranceBaseSalary ?? (Number(p.insuranceDeduction || 0) > 0 ? baseSalary : 0)
  );
  const bhtnBaseSalary = Number(parsedMeta?.bhtnBaseSalary ?? insuranceBaseSalary);
  const insuranceDeduction = Number(parsedMeta?.insuranceDeduction ?? p.insuranceDeduction ?? 0);
  const bhxhDeduction = Number(parsedMeta?.bhxhDeduction ?? (insuranceDeduction > 0 ? Math.round((insuranceDeduction * 8) / 10.5) : 0));
  const bhytDeduction = Number(parsedMeta?.bhytDeduction ?? (insuranceDeduction > 0 ? Math.round((insuranceDeduction * 1.5) / 10.5) : 0));
  const bhtnDeduction = Number(parsedMeta?.bhtnDeduction ?? Math.max(0, insuranceDeduction - bhxhDeduction - bhytDeduction));
  const companyPayout = Number(
    parsedMeta?.companyPayout ?? (salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction)
  );
  const advanceAmount = Number(parsedMeta?.advanceAmount ?? 0);
  const latePenaltyAmount = Number(parsedMeta?.latePenaltyAmount ?? 0);
  const unionFee = Number(parsedMeta?.unionFee ?? 0);
  // Mẫu bảng lương chuẩn Công ty TNHH LLA bỏ cột Thuế TNCN & Cột O (Phạt đi muộn) không trừ vào Thực nhận
  const taxDeduction = 0;
  const netSalary = Number(
    parsedMeta?.netSalary ?? Math.max(0, companyPayout - advanceAmount - unionFee)
  );

  return {
    contractType,
    stageCode,
    stageLabel,
    internMonthIndex,
    isSplitPeriod: Boolean(parsedMeta?.isSplitPeriod),
    splitSegments: Array.isArray(parsedMeta?.splitSegments) ? parsedMeta.splitSegments : [],
    probationPercent,
    baseSalary,
    appliedMonthSalary,
    standardWorkingDays: stdDays,
    actualWorkingDays,
    salaryByDays,
    ctpAndCommission,
    kpiScore: parsedMeta?.kpiScore !== undefined ? parsedMeta.kpiScore : null,
    kpiGrade: parsedMeta?.kpiGrade || null,
    kpiBonus: Number(parsedMeta?.kpiBonus || 0),
    fixedAllowance,
    otAndBonus,
    insuranceBaseSalary,
    bhtnBaseSalary,
    insuranceDeduction,
    bhxhDeduction,
    bhytDeduction,
    bhtnDeduction,
    bhxhRate: Number(parsedMeta?.bhxhRate ?? 8),
    bhytRate: Number(parsedMeta?.bhytRate ?? 1.5),
    bhtnRate: Number(parsedMeta?.bhtnRate ?? 1),
    companyPayout,
    advanceAmount,
    latePenaltyAmount,
    unionFee,
    taxDeduction,
    netSalary,
    isManualAdjusted: Boolean(parsedMeta?.isManualAdjusted),
    manualOverrides: parsedMeta?.manualOverrides && typeof parsedMeta.manualOverrides === 'object' ? parsedMeta.manualOverrides : null
  };
};

/**
 * Helper dùng chung: Tách tính 3 quỹ BHXH (8%), BHYT (1.5%), BHTN (1%) với trần lương riêng biệt
 */
export const computeInsuranceBreakdown = (
  rawBase: number,
  params: {
    bhxhRate: number;
    bhytRate: number;
    bhtnRate: number;
    maxInsuranceSalary: number;
    maxBhtnSalary: number;
  }
) => {
  const base = Math.max(0, Number(rawBase || 0));
  if (base <= 0) {
    return {
      insuranceBaseSalary: 0,
      bhtnBaseSalary: 0,
      bhxhDeduction: 0,
      bhytDeduction: 0,
      bhtnDeduction: 0,
      insuranceDeduction: 0
    };
  }
  const maxIns = params.maxInsuranceSalary !== undefined && params.maxInsuranceSalary !== null ? Number(params.maxInsuranceSalary) : 46800000;
  const maxBhtn = params.maxBhtnSalary !== undefined && params.maxBhtnSalary !== null ? Number(params.maxBhtnSalary) : 106200000;
  const rBhxh = params.bhxhRate !== undefined && params.bhxhRate !== null ? Number(params.bhxhRate) : 8;
  const rBhyt = params.bhytRate !== undefined && params.bhytRate !== null ? Number(params.bhytRate) : 1.5;
  const rBhtn = params.bhtnRate !== undefined && params.bhtnRate !== null ? Number(params.bhtnRate) : 1;

  const insuranceBaseSalary = Math.min(base, maxIns > 0 ? maxIns : 46800000);
  const bhtnBaseSalary = Math.min(base, maxBhtn > 0 ? maxBhtn : 106200000);
  const bhxhDeduction = Math.round(insuranceBaseSalary * (Math.max(0, rBhxh) / 100));
  const bhytDeduction = Math.round(insuranceBaseSalary * (Math.max(0, rBhyt) / 100));
  const bhtnDeduction = Math.round(bhtnBaseSalary * (Math.max(0, rBhtn) / 100));
  return {
    insuranceBaseSalary,
    bhtnBaseSalary,
    bhxhDeduction,
    bhytDeduction,
    bhtnDeduction,
    insuranceDeduction: bhxhDeduction + bhytDeduction + bhtnDeduction
  };
};

/**
 * Helper đọc đồng bộ bộ tham số bảo hiểm 3 quỹ từ SystemSetting
 */
const loadInsuranceParams = async () => {
  const [bhxhRate, bhytRate, bhtnRate, maxInsuranceSalary, maxBhtnSalary, officialInsuranceDelayMonths] =
    await Promise.all([
      getSettingValue('BHXH_RATE', 8),
      getSettingValue('BHYT_RATE', 1.5),
      getSettingValue('BHTN_RATE', 1),
      getSettingValue('MAX_INSURANCE_SALARY', 46800000),
      getSettingValue('MAX_BHTN_SALARY', 106200000),
      getSettingValue('OFFICIAL_INSURANCE_DELAY_MONTHS', 3)
    ]);
  const nMaxIns = Number(maxInsuranceSalary);
  const nMaxBhtn = Number(maxBhtnSalary);
  const nDelay = Number(officialInsuranceDelayMonths);
  return {
    bhxhRate: Number.isFinite(Number(bhxhRate)) ? Number(bhxhRate) : 8,
    bhytRate: Number.isFinite(Number(bhytRate)) ? Number(bhytRate) : 1.5,
    bhtnRate: Number.isFinite(Number(bhtnRate)) ? Number(bhtnRate) : 1,
    maxInsuranceSalary: Number.isFinite(nMaxIns) && nMaxIns >= 0 ? nMaxIns : 46800000,
    maxBhtnSalary: Number.isFinite(nMaxBhtn) && nMaxBhtn >= 0 ? nMaxBhtn : 106200000,
    officialInsuranceDelayMonths: Number.isFinite(nDelay) ? Math.max(0, nDelay) : 3
  };
};

// 1. GET: Danh sách tất cả các Kỳ lương (Payroll Periods - Chỉ ADMIN)
router.get('/periods', authenticateToken, adminOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const periods = await prisma.payrollPeriod.findMany({
      include: {
        _count: { select: { payslips: true } },
        payslips: {
          select: { baseSalary: true, grossSalary: true, netSalary: true, insuranceDeduction: true, taxDeduction: true }
        }
      },
      orderBy: { monthYear: 'desc' }
    });

    const formatted = periods.map(p => {
      const totalBase = p.payslips.reduce((sum, item) => sum + Number(item.baseSalary || 0), 0);
      const totalGross = p.payslips.reduce((sum, item) => sum + Number(item.grossSalary || 0), 0);
      const totalNet = p.payslips.reduce((sum, item) => sum + Number(item.netSalary || 0), 0);
      const [m, y] = p.monthYear.split('-');
      return {
        id: p.id,
        monthYear: p.monthYear,
        month: Number(m),
        year: Number(y),
        name: `Kỳ lương Tháng ${m}/${y}`,
        standardWorkingDays: p.standardWorkingDays,
        employees: p._count.payslips,
        totalBase,
        totalGross,
        totalNet,
        status: p.status
      };
    });

    // Sắp xếp chính xác theo năm & tháng giảm dần (Kỳ mới nhất luôn ở trên cùng)
    formatted.sort((a, b) => (b.year * 100 + b.month) - (a.year * 100 + a.month));

    return res.json(formatted);
  } catch (error) {
    console.error('Error fetching payroll periods:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách kỳ lương' });
  }
});

// 2. POST: Khởi tạo Kỳ lương mới (HR / Kế toán)
router.post('/periods', authenticateToken, hrOrAccountant, async (req: any, res: Response): Promise<any> => {
  try {
    const { month, year, standardWorkingDays } = req.body;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc Năm kỳ lương không hợp lệ' });
    const { numMonth, numYear, monthYear } = norm;

    const existing = await prisma.payrollPeriod.findUnique({ where: { monthYear } });
    if (existing) {
      return res.status(400).json({ error: `Kỳ lương tháng ${numMonth}/${numYear} đã tồn tại trong hệ thống!` });
    }

    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);
    const configuredStdDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);
    const computedStdDays = standardWorkingDays !== undefined && standardWorkingDays !== null && standardWorkingDays !== ''
      ? Math.max(1, parseInt(String(standardWorkingDays), 10) || configuredStdDays)
      : configuredStdDays;

    const newPeriod = await prisma.payrollPeriod.create({
      data: {
        monthYear,
        standardWorkingDays: computedStdDays,
        status: 'DRAFT'
      }
    });

    await createAuditLog({
      action: 'CREATE_PAYROLL_PERIOD',
      tableName: 'PayrollPeriod',
      recordId: newPeriod.id,
      accountId: req.user?.accountId,
      details: `Khởi tạo kỳ lương mới: ${monthYear} (${newPeriod.standardWorkingDays} ngày công chuẩn theo tham số STANDARD_WORKING_DAYS)`
    });

    return res.status(201).json({ ...newPeriod, schedule: monthSchedule });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: 'Kỳ lương tháng này đã tồn tại trong hệ thống!' });
    }
    console.error('Error creating payroll period:', error);
    return res.status(500).json({ error: 'Lỗi khi tạo kỳ lương' });
  }
});

// 3. DELETE: Xóa Kỳ lương (chỉ khi đang ở trạng thái DRAFT - HR Manager Only)
router.delete('/periods/:id', authenticateToken, hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const period = await prisma.payrollPeriod.findUnique({ where: { id } });
    if (!period) return res.status(404).json({ error: 'Không tìm thấy kỳ lương' });
    if (generatingPeriods.has(period.monthYear)) {
      return res.status(409).json({ error: `Kỳ lương ${period.monthYear} đang được tính toán, không thể xóa lúc này.` });
    }
    if (period.status === 'LOCKED') {
      return res.status(400).json({ error: 'Kỳ lương đã khóa sổ, không thể xóa!' });
    }

    // Xóa chi tiết và phiếu lương trong transaction
    await prisma.$transaction(async (tx) => {
      const payslips = await tx.payslip.findMany({ where: { payrollPeriodId: id }, select: { id: true } });
      const payslipIds = payslips.map(p => p.id);
      if (payslipIds.length > 0) {
        await tx.payslipDetail.deleteMany({ where: { payslipId: { in: payslipIds } } });
      }
      await tx.payslip.deleteMany({ where: { payrollPeriodId: id } });
      await tx.payrollPeriod.delete({ where: { id } });
    });

    await createAuditLog({
      action: 'DELETE_PAYROLL_PERIOD',
      tableName: 'PayrollPeriod',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Đã xóa kỳ lương nháp: ${period.monthYear}`
    });

    return res.json({ message: 'Xóa kỳ lương thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa kỳ lương' });
  }
});

// 4. GET: Lấy danh sách phiếu lương (Bảo mật thu nhập: Chỉ ADMIN xem toàn công ty; Nhân viên chỉ xem phiếu LOCKED của chính mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    const adminUser = isAdminRole(req.user?.role);

    let whereClause: any = {};
    if (month && year) {
      const norm = normalizeMonthYear(month, year);
      if (!norm) return res.status(400).json({ error: 'Tháng hoặc năm lọc bảng lương không hợp lệ' });
      whereClause.payrollPeriod = {
        monthYear: norm.monthYear
      };
    }

    // Chặn rò rỉ thu nhập PII & phiếu lương DRAFT chưa chốt sổ đối với nhân viên
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      whereClause.employeeId = selfEmpId;
      whereClause.payrollPeriod = {
        ...(whereClause.payrollPeriod || {}),
        status: 'LOCKED'
      };
    }

    const records = await prisma.payslip.findMany({
      where: whereClause,
      include: {
        employee: {
          select: { 
            id: true, 
            fullName: true, 
            code: true, 
            status: true,
            joinDate: true,
            department: true, 
            position: true,
            onboardingTasks: true
          }
        },
        payrollPeriod: true,
        details: true
      },
      orderBy: { employee: { code: 'asc' } }
    });

    const configuredStdDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);
    const onboardingDeadlineDays = parseSettingNumber(await getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7), 7, { min: 1 });

    // Bổ sung Logic Chế tài: Khóa chi trả lương do trễ nộp hồ sơ gốc cứng > ONBOARDING_CHECKLIST_DEADLINE ngày
    const formattedRecords = records.map(p => {
      const { isPaymentLocked, paymentLockReason } = resolvePayslipPaymentLock(p, onboardingDeadlineDays);
      const lla = extractLlaPayslipData(p, p.payrollPeriod?.standardWorkingDays || configuredStdDays);

      return {
        ...p,
        lla,
        isPaymentLocked,
        paymentLockReason
      };
    });

    // Sắp xếp theo mã nhân viên
    formattedRecords.sort((a: any, b: any) => {
      return String(a.employee?.code || '').localeCompare(String(b.employee?.code || ''));
    });

    return res.json(formattedRecords);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy dữ liệu bảng lương' });
  }
});

// 4b. POST: Khóa / Mở khóa chi trả lương từng nhân sự (Chậm nộp hồ sơ gốc - HR & Kế toán)
router.post('/payslip/:id/toggle-payment-hold', authenticateToken, hrOrAccountant, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { lock, reason } = req.body; // lock: boolean

    const payslip = await prisma.payslip.findUnique({
      where: { id },
      include: { employee: true, details: true, payrollPeriod: true }
    });

    if (!payslip) {
      return res.status(404).json({ error: 'Không tìm thấy phiếu lương' });
    }
    if (payslip.payrollPeriod?.monthYear && generatingPeriods.has(payslip.payrollPeriod.monthYear)) {
      return res.status(409).json({ error: 'Kỳ lương này đang được tính toán, vui lòng thử lại sau giây lát!' });
    }
    if (payslip.payrollPeriod?.status === 'LOCKED') {
      return res.status(400).json({ error: 'Kỳ lương đã KHÓA SỔ (LOCKED), không thể thay đổi trạng thái giữ chi trả!' });
    }

    await prisma.$transaction(async (tx) => {
      // Xóa các trạng thái hold/unlocked cũ
      await tx.payslipDetail.deleteMany({
        where: {
          payslipId: id,
          type: { in: ['PAYMENT_HOLD', 'PAYMENT_UNLOCKED'] }
        }
      });

      if (lock) {
        await tx.payslipDetail.create({
          data: {
            payslipId: id,
            type: 'PAYMENT_HOLD',
            amount: 0,
            description: reason || 'Tạm khóa chi trả (Chậm nộp hồ sơ gốc > 7 ngày)'
          }
        });
      } else {
        await tx.payslipDetail.create({
          data: {
            payslipId: id,
            type: 'PAYMENT_UNLOCKED',
            amount: 0,
            description: reason || 'HR đã xác nhận thu đủ hồ sơ gốc bản cứng. Mở khóa thanh toán.'
          }
        });
      }
    });

    await createAuditLog({
      action: lock ? 'LOCK_PAYSLIP_PAYMENT' : 'UNLOCK_PAYSLIP_PAYMENT',
      tableName: 'Payslip',
      recordId: id,
      accountId: req.user?.accountId,
      details: JSON.stringify({ lock, reason })
    });

    return res.json({ 
      message: lock ? 'Đã tạm khóa chi trả phiếu lương' : 'Đã mở khóa chi trả phiếu lương thành công!',
      isPaymentLocked: lock
    });
  } catch (error: any) {
    console.error('Error in toggle-payment-hold:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi cập nhật trạng thái chi trả' });
  }
});

// 4c. PUT: Điều chỉnh trực tiếp các cột Bảng lương Công ty LLA (CTP + Hoa hồng, Phụ cấp, Ứng lương, Phạt đi muộn, Quỹ Công đoàn, Ngày công)
router.put('/payslip/:id/lla-adjust', authenticateToken, hrOrAccountant, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const payslip = await prisma.payslip.findUnique({
      where: { id },
      include: { payrollPeriod: true, details: true, employee: true }
    });

    if (!payslip) {
      return res.status(404).json({ error: 'Không tìm thấy phiếu lương' });
    }
    if (payslip.payrollPeriod?.monthYear && generatingPeriods.has(payslip.payrollPeriod.monthYear)) {
      return res.status(409).json({ error: 'Kỳ lương này đang được tính toán, vui lòng thử lại sau giây lát!' });
    }
    if (payslip.payrollPeriod?.status === 'LOCKED') {
      return res.status(400).json({ error: 'Kỳ lương đã KHÓA SỔ (LOCKED), không thể chỉnh sửa phiếu lương!' });
    }

    const currentLla = extractLlaPayslipData(payslip, payslip.payrollPeriod?.standardWorkingDays || 26);
    const stdDays = Number(req.body.standardWorkingDays ?? currentLla.standardWorkingDays ?? 26);
    const baseSalary = Number(req.body.baseSalary ?? currentLla.baseSalary);
    const hasExplicitAppliedSalary = req.body.appliedMonthSalary !== undefined && req.body.appliedMonthSalary !== null && req.body.appliedMonthSalary !== '';
    const derivedAppliedSalary =
      req.body.baseSalary !== undefined && req.body.baseSalary !== null && req.body.baseSalary !== '' && !hasExplicitAppliedSalary
        ? Math.round(baseSalary * ((currentLla.probationPercent || 100) / 100))
        : currentLla.appliedMonthSalary;
    const appliedMonthSalary = Number(hasExplicitAppliedSalary ? req.body.appliedMonthSalary : derivedAppliedSalary);
    const actualWorkingDays = Number(req.body.actualWorkingDays ?? currentLla.actualWorkingDays);
    const ctpAndCommission = Number(req.body.ctpAndCommission ?? currentLla.ctpAndCommission);
    const fixedAllowance = Number(req.body.fixedAllowance ?? currentLla.fixedAllowance);
    const otAndBonus = Number(req.body.otAndBonus ?? currentLla.otAndBonus);
    const rawInsuranceBaseSalary = Number(req.body.insuranceBaseSalary ?? currentLla.insuranceBaseSalary);
    const advanceAmount = Number(req.body.advanceAmount ?? currentLla.advanceAmount);
    const latePenaltyAmount = Number(req.body.latePenaltyAmount ?? currentLla.latePenaltyAmount);
    const unionFee = Number(req.body.unionFee ?? currentLla.unionFee);

    const numericFields = [
      stdDays,
      baseSalary,
      appliedMonthSalary,
      actualWorkingDays,
      ctpAndCommission,
      fixedAllowance,
      otAndBonus,
      rawInsuranceBaseSalary,
      advanceAmount,
      latePenaltyAmount,
      unionFee
    ];
    if (numericFields.some(v => !Number.isFinite(v) || v < 0) || stdDays <= 0) {
      return res.status(400).json({ error: 'Các chỉ số lương, ngày công và phụ cấp phải là số hợp lệ không âm (ngày công chuẩn > 0).' });
    }

    const salaryByDays = stdDays > 0 ? Math.round((appliedMonthSalary / stdDays) * actualWorkingDays) : 0;

    const prevOverrides = currentLla.manualOverrides || {};
    const insParams = await loadInsuranceParams();
    const insCalc = computeInsuranceBreakdown(rawInsuranceBaseSalary, insParams);
    const insuranceBaseSalary = insCalc.insuranceBaseSalary;
    const bhtnBaseSalary = insCalc.bhtnBaseSalary;
    const insBaseChanged = Math.abs(insuranceBaseSalary - currentLla.insuranceBaseSalary) > 0.5;
    const resetCustomInsurance = Boolean(req.body.resetCustomInsurance);
    const hasCustomInsDed = req.body.insuranceDeduction !== undefined && req.body.insuranceDeduction !== null && req.body.insuranceDeduction !== '';
    const customInsVal = hasCustomInsDed ? Number(req.body.insuranceDeduction) : 0;
    if (hasCustomInsDed && (!Number.isFinite(customInsVal) || customInsVal < 0)) {
      return res.status(400).json({ error: 'Tiền trích nộp bảo hiểm phải là số không âm.' });
    }

    const preservePrevCustomIns =
      !hasCustomInsDed &&
      !insBaseChanged &&
      !resetCustomInsurance &&
      prevOverrides.customInsuranceDeduction !== undefined;

    const useCustomIns = hasCustomInsDed || preservePrevCustomIns;
    const insuranceDeduction = hasCustomInsDed
      ? customInsVal
      : (preservePrevCustomIns ? Number(prevOverrides.customInsuranceDeduction) : insCalc.insuranceDeduction);
    const totalRate = Math.max(0.1, insParams.bhxhRate + insParams.bhytRate + insParams.bhtnRate);
    const bhxhDeduction = useCustomIns ? Math.round((insuranceDeduction * insParams.bhxhRate) / totalRate) : insCalc.bhxhDeduction;
    const bhytDeduction = useCustomIns ? Math.round((insuranceDeduction * insParams.bhytRate) / totalRate) : insCalc.bhytDeduction;
    const bhtnDeduction = useCustomIns ? Math.max(0, insuranceDeduction - bhxhDeduction - bhytDeduction) : insCalc.bhtnDeduction;

    const companyPayout = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction;
    const grossSalary = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus;
    // Bảng lương LLA bỏ cột Thuế TNCN & Cột O (Phạt đi muộn) không trừ vào Thực nhận
    const taxDeduction = 0;
    const netSalary = Math.max(0, companyPayout - advanceAmount - unionFee);

    // Phân tách chỉnh sửa lõi lương/ngày công (coreEdited) vs chỉ chỉnh các cột phụ (ứng lương, công đoàn, phạt, CTP...)
    // Nếu KHÔNG sửa lương cơ bản / lương áp dụng / ngày công -> giữ nguyên splitSegments và không đóng băng việc tính lại chấm công/OT/KPI!
    const coreEdited =
      Math.abs(stdDays - currentLla.standardWorkingDays) > 0.001 ||
      Math.abs(baseSalary - currentLla.baseSalary) > 0.5 ||
      Math.abs(appliedMonthSalary - currentLla.appliedMonthSalary) > 0.5 ||
      Math.abs(actualWorkingDays - currentLla.actualWorkingDays) > 0.001;

    const effectiveSalaryByDays = !coreEdited && currentLla.isSplitPeriod && currentLla.splitSegments.length > 1
      ? currentLla.salaryByDays
      : salaryByDays;

    const effectiveCompanyPayout = effectiveSalaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction;
    const effectiveGrossSalary = effectiveSalaryByDays + ctpAndCommission + fixedAllowance + otAndBonus;
    const effectiveNetSalary = Math.max(0, effectiveCompanyPayout - advanceAmount - unionFee);

    const nextOverrides: Record<string, any> = { ...prevOverrides };
    if (Math.abs(ctpAndCommission - currentLla.ctpAndCommission) > 0.5) nextOverrides.ctpAndCommission = ctpAndCommission;
    if (Math.abs(fixedAllowance - currentLla.fixedAllowance) > 0.5) nextOverrides.fixedAllowance = fixedAllowance;
    if (Math.abs(otAndBonus - currentLla.otAndBonus) > 0.5) nextOverrides.otAndBonus = otAndBonus;
    if (insBaseChanged) nextOverrides.insuranceBaseSalary = insuranceBaseSalary;
    if (hasCustomInsDed) {
      nextOverrides.customInsuranceDeduction = insuranceDeduction;
    } else if (insBaseChanged || resetCustomInsurance) {
      delete nextOverrides.customInsuranceDeduction;
    }
    if (Math.abs(advanceAmount - currentLla.advanceAmount) > 0.5) nextOverrides.advanceAmount = advanceAmount;
    if (Math.abs(latePenaltyAmount - currentLla.latePenaltyAmount) > 0.5) nextOverrides.latePenaltyAmount = latePenaltyAmount;
    if (Math.abs(unionFee - currentLla.unionFee) > 0.5) nextOverrides.unionFee = unionFee;

    const preserveSplit = !coreEdited && currentLla.isSplitPeriod && currentLla.splitSegments.length > 1;
    let updatedSegments: any[] = [];
    if (preserveSplit) {
      let remAdv = advanceAmount;
      let remUnion = unionFee;
      let remAll = fixedAllowance;
      updatedSegments = currentLla.splitSegments.map((seg: any, idx: number) => {
        const isFirst = idx === 0;
        const isLast = idx === currentLla.splitSegments.length - 1;
        const segAll = isLast ? remAll : Math.min(remAll, Number(seg.fixedAllowance || 0));
        remAll = Math.max(0, remAll - segAll);
        const segCtp = isLast ? ctpAndCommission : 0;
        const segOt = isLast ? otAndBonus : 0;
        const segInsBase = isLast ? insuranceBaseSalary : 0;
        const segInsDed = isLast ? insuranceDeduction : 0;
        const segCompanyPayout = Number(seg.salaryByDays || 0) + segCtp + segAll + segOt - segInsDed;
        const avail = Math.max(0, segCompanyPayout);
        const segAdv = Math.min(remAdv, avail);
        remAdv -= segAdv;
        const segUn = Math.min(remUnion, Math.max(0, avail - segAdv));
        remUnion -= segUn;
        return {
          ...seg,
          fixedAllowance: segAll,
          ctpAndCommission: segCtp,
          otAndBonus: segOt,
          insuranceBaseSalary: segInsBase,
          insuranceDeduction: segInsDed,
          companyPayout: segCompanyPayout,
          advanceAmount: segAdv,
          latePenaltyAmount: isFirst ? latePenaltyAmount : 0,
          unionFee: segUn,
          segmentNetSalary: Math.max(0, segCompanyPayout - segAdv - segUn)
        };
      });
      // Đảm bảo tổng segmentNetSalary === effectiveNetSalary ngay cả khi chặng cuối có companyPayout âm
      const sumSegNet = updatedSegments.reduce((s, x) => s + Number(x.segmentNetSalary || 0), 0);
      let excess = sumSegNet - effectiveNetSalary;
      for (let i = updatedSegments.length - 1; i >= 0 && excess > 0; i--) {
        const cut = Math.min(Number(updatedSegments[i].segmentNetSalary || 0), excess);
        updatedSegments[i].segmentNetSalary = Number(updatedSegments[i].segmentNetSalary || 0) - cut;
        excess -= cut;
      }
    }

    const newMeta = {
      ...currentLla,
      isSplitPeriod: preserveSplit,
      splitSegments: updatedSegments,
      baseSalary,
      appliedMonthSalary,
      standardWorkingDays: stdDays,
      actualWorkingDays,
      salaryByDays: effectiveSalaryByDays,
      ctpAndCommission,
      kpiScore: currentLla.kpiScore,
      kpiGrade: currentLla.kpiGrade,
      kpiBonus: currentLla.kpiBonus,
      fixedAllowance,
      otAndBonus,
      insuranceBaseSalary,
      bhtnBaseSalary,
      insuranceDeduction,
      bhxhDeduction,
      bhytDeduction,
      bhtnDeduction,
      bhxhRate: insParams.bhxhRate,
      bhytRate: insParams.bhytRate,
      bhtnRate: insParams.bhtnRate,
      companyPayout: effectiveCompanyPayout,
      advanceAmount,
      latePenaltyAmount,
      unionFee,
      taxDeduction,
      netSalary: effectiveNetSalary,
      isManualAdjusted: coreEdited || Boolean(currentLla.isManualAdjusted),
      manualOverrides: nextOverrides
    };

    const detailItems = buildLlaDetailItems({
      llaMeta: newMeta,
      standardDays: stdDays
    });

    const updatedPayslip = await prisma.$transaction(async (tx) => {
      await tx.payslipDetail.deleteMany({
        where: {
          payslipId: id,
          type: { notIn: ['PAYMENT_HOLD', 'PAYMENT_UNLOCKED'] }
        }
      });

      await tx.payslipDetail.createMany({
        data: detailItems.map(d => ({
          payslipId: id,
          type: d.type,
          amount: d.amount,
          description: d.description
        }))
      });

      return tx.payslip.update({
        where: { id },
        data: {
          baseSalary,
          actualWorkingDays,
          grossSalary: effectiveGrossSalary,
          insuranceDeduction,
          taxDeduction,
          netSalary: effectiveNetSalary
        },
        include: {
          employee: { include: { department: true, position: true } },
          payrollPeriod: true,
          details: true
        }
      });
    });

    await createAuditLog({
      action: 'ADJUST_LLA_PAYSLIP',
      tableName: 'Payslip',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Điều chỉnh bảng lương LLA cho nhân sự ${payslip.employee?.fullName}: Công=${actualWorkingDays}/${stdDays}, Công ty TT=${effectiveCompanyPayout.toLocaleString('vi-VN')}đ, Thực nhận=${effectiveNetSalary.toLocaleString('vi-VN')}đ`
    });

    return res.json({
      message: 'Đã cập nhật chi tiết dòng lương chuẩn Công ty LLA thành công!',
      payslip: { ...updatedPayslip, lla: newMeta }
    });
  } catch (error: any) {
    console.error('Error adjusting LLA payslip:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi cập nhật dòng bảng lương' });
  }
});

// 5. GET: Lấy danh sách phiếu lương của 1 nhân viên (Cổng ESS - Chặn IDOR & chỉ trả phiếu đã LOCKED cho nhân viên)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.employeeId as string;
    const adminUser = isAdminRole(req.user?.role);

    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (selfEmpId !== employeeId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem phiếu lương của nhân viên khác.' });
      }
    }

    const records = await prisma.payslip.findMany({
      where: {
        employeeId,
        ...(!adminUser ? { payrollPeriod: { status: 'LOCKED' } } : {})
      },
      include: {
        employee: {
          select: { fullName: true, code: true, department: { select: { name: true } }, position: { select: { title: true } } }
        },
        payrollPeriod: true,
        details: true
      }
    });
    records.sort((a, b) => parseMonthYearValue(b.payrollPeriod?.monthYear).sortKey - parseMonthYearValue(a.payrollPeriod?.monthYear).sortKey);
    return res.json(records.map(r => ({ ...r, lla: extractLlaPayslipData(r, r.payrollPeriod?.standardWorkingDays || 26) })));
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy phiếu lương cá nhân' });
  }
});

// 5b. GET: Chi tiết 1 phiếu lương theo ID (Chặn IDOR & chặn nhân viên xem phiếu DRAFT)
router.get('/payslip/:id', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const adminUser = isAdminRole(req.user?.role);

    const [payslip, onboardingDeadlineRaw] = await Promise.all([
      prisma.payslip.findUnique({
        where: { id },
        include: {
          employee: {
            include: {
              department: true,
              position: true,
              onboardingTasks: true,
              relatives: { where: { isDependent: true } }
            }
          },
          payrollPeriod: true,
          details: true
        }
      }),
      getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)
    ]);

    if (!payslip) return res.status(404).json({ error: 'Không tìm thấy phiếu lương' });

    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (payslip.employeeId !== selfEmpId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem chi tiết phiếu lương này.' });
      }
      if (payslip.payrollPeriod?.status !== 'LOCKED') {
        return res.status(403).json({ error: 'Phiếu lương kỳ này đang ở trạng thái Bản nháp (DRAFT) chưa chốt sổ.' });
      }
    }

    const onboardingDeadlineDays = parseSettingNumber(onboardingDeadlineRaw, 7, { min: 1 });
    const { isPaymentLocked, paymentLockReason } = resolvePayslipPaymentLock(payslip, onboardingDeadlineDays);

    return res.json({
      ...payslip,
      isPaymentLocked,
      paymentLockReason,
      lla: extractLlaPayslipData(payslip, payslip.payrollPeriod?.standardWorkingDays || 26)
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy chi tiết phiếu lương' });
  }
});

// 6. POST: Động cơ chạy bảng lương chuẩn Công ty TNHH LLA (Enterprise Payroll Engine)
// Tự động tính Công chuẩn động từng tháng (T2-T6 + Thứ 7 cách tuần x2 công) & 16 cột Bảng lương LLA
router.post('/generate', authenticateToken, hrOrAccountant, async (req: any, res: Response): Promise<any> => {
  let lockKey = '';
  try {
    const { month, year } = req.body;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc năm tính lương không hợp lệ' });

    const { numMonth, numYear, monthYear: monthYearStr } = norm;
    if (generatingPeriods.has(monthYearStr)) {
      return res.status(409).json({ error: `Kỳ lương ${numMonth}/${numYear} đang được xử lý. Vui lòng đợi hoàn tất.` });
    }
    lockKey = monthYearStr;
    generatingPeriods.add(lockKey);

    // Lấy hoặc tạo PayrollPeriod
    let period = await prisma.payrollPeriod.findUnique({
      where: { monthYear: monthYearStr }
    });

    // BR-PAY-01-01: Chặn Re-run sau khi Khóa sổ (Strict Lockout Rule)
    if (period && period.status === 'LOCKED') {
      return res.status(400).json({
        error: `Kỳ lương tháng ${numMonth}/${numYear} đã được Giám đốc phê duyệt và KHÓA SỔ (LOCKED). Tuyệt đối không thể tính toán lại!`
      });
    }

    // Tự động tính số ngày làm việc thực tế của tháng theo lịch (phục vụ đếm ngày nghỉ không lương miễn BHXH),
    // còn mẫu số công chuẩn tính lương lấy theo tham số động STANDARD_WORKING_DAYS (mặc định 26 công)
    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);
    const configuredStandardDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);
    const calendarWorkingDays = monthSchedule.standardDays || configuredStandardDays;
    const requestedStdDaysRaw = req.body.standardWorkingDays;
    const requestedStdDays =
      requestedStdDaysRaw !== undefined && requestedStdDaysRaw !== null && requestedStdDaysRaw !== ''
        ? Number(requestedStdDaysRaw)
        : null;
    if (requestedStdDays !== null && (!Number.isFinite(requestedStdDays) || requestedStdDays < 1 || requestedStdDays > 31)) {
      return res.status(400).json({ error: 'Số ngày công chuẩn tùy chỉnh phải nằm trong khoảng 1 - 31.' });
    }
    // Tôn trọng ngày công chuẩn tùy chỉnh đã khai báo của kỳ lương (chỉ dùng SystemSetting mặc định khi tạo kỳ mới)
    const dynamicStandardDays =
      requestedStdDays !== null
        ? Math.round(requestedStdDays)
        : (period && period.standardWorkingDays > 0 ? period.standardWorkingDays : configuredStandardDays);

    // Lấy toàn bộ tham số nghiệp vụ động từ Database (SystemSetting)
    const probationSalaryPercent = Number(await getSettingValue('PROBATION_SALARY_PERCENT', 85));
    const defaultFixedAllowance = Number(await getSettingValue('DEFAULT_FIXED_ALLOWANCE', 500000));
    const internDurationMonths = Number(await getSettingValue('INTERN_DURATION_MONTHS', 3));
    const internMonth1Stipend = Number(await getSettingValue('INTERN_MONTH1_STIPEND', 800000));
    const internMonth2_3Stipend = Number(await getSettingValue('INTERN_MONTH2_3_STIPEND', 1500000));
    const latePenaltyPerTime = Number(await getSettingValue('LATE_PENALTY_AMOUNT', 50000));
    const maxLateQuota = Number(await getSettingValue('MAX_LATE_PERMISSION_PER_MONTH', 3));
    const defaultUnionFee = Number(await getSettingValue('UNION_FEE_RATE', 100000));
    const bhxhUnpaidExemptDays = Math.max(1, Number(await getSettingValue('BHXH_UNPAID_ABSENT_EXEMPT_DAYS', 14)) || 14);
    const insParams = await loadInsuranceParams();
    const {
      bhxhRate,
      bhytRate,
      bhtnRate,
      officialInsuranceDelayMonths
    } = insParams;
    const otRateNormalPct = Number(await getSettingValue('OT_RATE_NORMAL', 150));
    const otRateWeekendPct = Number(await getSettingValue('OT_RATE_WEEKEND', 200));
    const otRateHolidayPct = Number(await getSettingValue('OT_RATE_HOLIDAY', 300));

    // Đọc tham số thưởng hiệu suất KPI động từ Database (SystemSetting)
    const kpiBonusA = Number(await getSettingValue('KPI_BONUS_GRADE_A', 1000000));
    const kpiBonusB = Number(await getSettingValue('KPI_BONUS_GRADE_B', 500000));
    const kpiBonusC = Number(await getSettingValue('KPI_BONUS_GRADE_C', 0));
    const kpiBonusD = Number(await getSettingValue('KPI_BONUS_GRADE_D', 0));
    const gradeAMin = Number(await getSettingValue('KPI_RATING_A_MIN', 90));
    const gradeBMin = Number(await getSettingValue('KPI_RATING_B_MIN', 75));
    const gradeCMin = Number(await getSettingValue('KPI_RATING_C_MIN', 60));

    if (!period) {
      period = await prisma.payrollPeriod.create({
        data: {
          monthYear: monthYearStr,
          standardWorkingDays: Math.round(dynamicStandardDays),
          status: 'DRAFT'
        }
      });
    } else if (requestedStdDays !== null && period.standardWorkingDays !== Math.round(dynamicStandardDays)) {
      period = await prisma.payrollPeriod.update({
        where: { id: period.id },
        data: { standardWorkingDays: Math.round(dynamicStandardDays) }
      });
    }

    const standardDays = dynamicStandardDays;

    const startDate = new Date(Date.UTC(numYear, numMonth - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(numYear, numMonth, 0, 23, 59, 59, 999));

    // BR-PAY-01-02: Bao gồm nhân sự đang làm việc VÀ nhân sự thôi việc từ đầu kỳ lương này trở về sau
    // (nhân sự nghỉ ở tháng N+1 vẫn phải được giữ và tính đủ lương khi chạy bảng lương tháng N)
    const employees = await prisma.employee.findMany({
      where: {
        OR: [
          { status: { not: 'RESIGNED' } },
          {
            status: 'RESIGNED',
            resignationDate: { gte: startDate }
          }
        ],
        contracts: {
          some: {
            status: { in: ['ACTIVE', 'EXPIRED', 'TERMINATED'] },
            startDate: { lte: endDate },
            OR: [{ endDate: null }, { endDate: { gte: startDate } }]
          }
        }
      },
      include: {
        contracts: {
          where: {
            status: { in: ['ACTIVE', 'EXPIRED', 'TERMINATED'] },
            startDate: { lte: endDate },
            OR: [{ endDate: null }, { endDate: { gte: startDate } }]
          },
          include: {
            appendices: {
              orderBy: { effectiveDate: 'asc' }
            }
          },
          orderBy: { startDate: 'asc' }
        },
        leaveBalances: { where: { year: numYear } },
        relatives: { where: { isDependent: true } }
      }
    });

    // Lấy danh sách ngày lễ & Batch-load toàn bộ dữ liệu của các nhân sự 1 lần trước vòng lặp (khử N+1 query chống Timeout trên Neon)
    const empIds = employees.map(e => e.id);
    const [
      holidays,
      allAttendances,
      allApprovedRewards,
      allApprovedTerminations,
      allCompletedReviews,
      allOtherPayslipsWithMeta,
      allApprovedOTs,
      allOfficialContracts
    ] = await Promise.all([
      prisma.holiday.findMany({ where: { date: { gte: startDate, lte: endDate } } }),
      empIds.length > 0
        ? prisma.attendance.findMany({
            where: { employeeId: { in: empIds }, date: { gte: startDate, lte: endDate } },
            orderBy: { date: 'asc' }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.decision.findMany({
            where: { employeeId: { in: empIds }, type: 'REWARD', status: 'APPROVED', effectiveDate: { gte: startDate, lte: endDate } }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.decision.findMany({
            where: { employeeId: { in: empIds }, type: 'TERMINATION', status: 'APPROVED' },
            select: { employeeId: true }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.performanceReview.findMany({
            where: {
              employeeId: { in: empIds },
              status: 'COMPLETED',
              score: { gt: 0 },
              reviewCycle: {
                endDate: { gte: startDate, lte: endDate }
              }
            },
            include: { reviewCycle: true },
            orderBy: { createdAt: 'desc' }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.payslip.findMany({
            where: {
              employeeId: { in: empIds },
              payrollPeriodId: { not: period.id },
              payrollPeriod: { status: 'LOCKED' }
            },
            select: {
              employeeId: true,
              details: { where: { type: 'LLA_META' }, select: { description: true } }
            }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.oTRequest.findMany({
            where: { employeeId: { in: empIds }, date: { gte: startDate, lte: endDate }, status: 'APPROVED' }
          })
        : Promise.resolve([]),
      empIds.length > 0
        ? prisma.contract.findMany({
            where: { employeeId: { in: empIds }, contractType: { in: ['OFFICIAL_1Y', 'INDEFINITE'] } },
            orderBy: { startDate: 'asc' },
            select: { employeeId: true, startDate: true }
          })
        : Promise.resolve([])
    ]);

    const holidayDates = new Set(holidays.map(h => h.date.toISOString().split('T')[0]));
    const workingSaturdaySet = new Set(
      (monthSchedule.workingSaturdays || []).map((d: any) =>
        typeof d === 'string' ? d : (d?.date || d?.dateStr || '')
      ).filter(Boolean)
    );

    const attByEmp = new Map<string, typeof allAttendances>();
    for (const a of allAttendances) {
      const list = attByEmp.get(a.employeeId) || [];
      list.push(a);
      attByEmp.set(a.employeeId, list);
    }
    const rewardsByEmp = new Map<string, number>();
    for (const dec of allApprovedRewards) {
      rewardsByEmp.set(dec.employeeId, (rewardsByEmp.get(dec.employeeId) || 0) + Number(dec.rewardAmount || 0));
    }
    const approvedTermEmpSet = new Set(allApprovedTerminations.map(t => t.employeeId));
    const latestReviewByEmp = new Map<string, typeof allCompletedReviews[number]>();
    for (const rev of allCompletedReviews) {
      if (!latestReviewByEmp.has(rev.employeeId)) latestReviewByEmp.set(rev.employeeId, rev);
    }
    const paidKpiKeysByEmp = new Map<string, Set<string>>();
    for (const op of allOtherPayslipsWithMeta) {
      const metaStr = op.details?.[0]?.description;
      if (!metaStr) continue;
      try {
        const parsed = JSON.parse(metaStr);
        if (Number(parsed.kpiBonus || 0) > 0) {
          const set = paidKpiKeysByEmp.get(op.employeeId) || new Set<string>();
          if (parsed.kpiReviewId) set.add(`R:${parsed.kpiReviewId}`);
          if (parsed.kpiReviewCycleId) set.add(`C:${parsed.kpiReviewCycleId}`);
          paidKpiKeysByEmp.set(op.employeeId, set);
        }
      } catch {}
    }
    const otByEmp = new Map<string, typeof allApprovedOTs>();
    for (const ot of allApprovedOTs) {
      const list = otByEmp.get(ot.employeeId) || [];
      list.push(ot);
      otByEmp.set(ot.employeeId, list);
    }
    const earliestOfficialStartByEmp = new Map<string, Date>();
    for (const oc of allOfficialContracts) {
      if (!earliestOfficialStartByEmp.has(oc.employeeId)) {
        earliestOfficialStartByEmp.set(oc.employeeId, new Date(oc.startDate));
      }
    }

    let generatedCount = 0;
    const processedEmployeeIds: string[] = [];

    for (const emp of employees) {
      if (!emp.contracts || emp.contracts.length === 0) continue;
      const latestOverlapContract = emp.contracts[emp.contracts.length - 1];

      // 1. Chấm công thực tế trong tháng (đọc từ Map đã batch-load)
      const attendances = attByEmp.get(emp.id) || [];

      // 2. Tính lương theo từng chặng hợp đồng/giai đoạn & phụ lục điều chỉnh lương trong tháng
      const splitComp = computeMonthlySplitCompensation({
        contracts: emp.contracts.map(c => ({
          id: c.id,
          contractType: c.contractType,
          baseSalary: Number(c.baseSalary || 0),
          allowance: Number(c.allowance || 0),
          insuranceSalary: Number(c.insuranceSalary || 0),
          startDate: c.startDate,
          endDate: c.endDate,
          status: c.status,
          appendices: (c.appendices || []).map(a => ({
            id: a.id,
            changeType: a.changeType,
            oldSalary: a.oldSalary !== null && a.oldSalary !== undefined ? Number(a.oldSalary) : null,
            newSalary: a.newSalary !== null && a.newSalary !== undefined ? Number(a.newSalary) : null,
            effectiveDate: a.effectiveDate
          }))
        })),
        employeeStatus: emp.status,
        fallbackSalary: Number((emp as any).salary || 0),
        joinDate: emp.joinDate,
        attendances: attendances.map(a => ({ date: a.date, workingDay: Number(a.workingDay || 0) })),
        overrideTotalWorkingDays: null,
        standardDays,
        payrollYear: numYear,
        payrollMonth: numMonth,
        config: {
          internDurationMonths,
          internMonth1Stipend,
          internMonth2_3Stipend,
          probationSalaryPercent,
          defaultFixedAllowance
        }
      });

      const {
        stageCode,
        stageLabel,
        contractType: effectiveContractType,
        internMonthIndex,
        isSplitPeriod,
        splitSegments,
        isOfficialContract,
        hasSignedOfficialContract,
        baseSalary,
        appliedProbationPct,
        appliedMonthSalary,
        totalWorkingDays,
        salaryByDays: computedSalaryByDays,
        fixedAllowanceDefault,
        contractInsuranceSalary
      } = splitComp;

      // Quy chế LLA đã xác nhận: Phạt đi muộn tính ngay từ lần 1 đối với các ngày đi muộn không có phép (status === 'LATE'),
      // vì các lần xin đi muộn hợp lệ trong hạn mức đã được chuyển sang NORMAL khi duyệt giải trình!
      const lateCount = attendances.filter(a => a.status === 'LATE').length;
      const autoLatePenalty = lateCount * latePenaltyPerTime;

      // 2b. Tiền thưởng Khen thưởng đã duyệt trong tháng (từ Map batch-load)
      const rewardBonus = rewardsByEmp.get(emp.id) || 0;

      // 2c. Tìm đánh giá hiệu suất KPI trong kỳ (từ Map batch-load, chỉ trả thưởng 1 lần/ReviewCycle)
      const empReview = latestReviewByEmp.get(emp.id) || null;
      let autoKpiBonus = 0;
      let kpiGrade = empReview?.finalGrade || null;
      const reviewScore = Number(empReview?.score || 0);
      const paidKpiSet = paidKpiKeysByEmp.get(emp.id);
      const kpiAlreadyPaidElsewhere = Boolean(
        empReview &&
        paidKpiSet &&
        (paidKpiSet.has(`R:${empReview.id}`) || (empReview.reviewCycleId && paidKpiSet.has(`C:${empReview.reviewCycleId}`)))
      );

      if (empReview && reviewScore > 0 && empReview.status === 'COMPLETED' && !kpiAlreadyPaidElsewhere) {
        if (!kpiGrade) {
          if (reviewScore >= gradeAMin) kpiGrade = 'A';
          else if (reviewScore >= gradeBMin) kpiGrade = 'B';
          else if (reviewScore >= gradeCMin) kpiGrade = 'C';
          else kpiGrade = 'D';
        }
        if (kpiGrade === 'A') autoKpiBonus = kpiBonusA;
        else if (kpiGrade === 'B') autoKpiBonus = kpiBonusB;
        else if (kpiGrade === 'C') autoKpiBonus = kpiBonusC;
        else if (kpiGrade === 'D') autoKpiBonus = kpiBonusD;
      }

      // 3. Tính tiền làm thêm giờ (Overtime - Điều 98 BLLĐ 2019, từ Map batch-load)
      const approvedOT = otByEmp.get(emp.id) || [];
      const hourlyRate = standardDays > 0 ? appliedMonthSalary / standardDays / 8 : 0;
      let otPay = 0;
      let totalOTHours = 0;

      for (const ot of approvedOT) {
        const actualHrs = Number(ot.actualHours ?? 0);
        const hours = actualHrs > 0 ? actualHrs : Number(ot.requestHours || 0);
        if (hours <= 0) continue;
        totalOTHours += hours;

        const otParsed = parseCalendarDateToUtc(ot.date);
        const otUtc = otParsed ? otParsed.utcDate : new Date(ot.date);
        const dateStr = otParsed ? otParsed.dateStr : otUtc.toISOString().split('T')[0];
        const dayOfWeek = otUtc.getUTCDay();

        let multiplier = (otRateNormalPct || 150) / 100;
        if (holidayDates.has(dateStr)) {
          multiplier = (otRateHolidayPct || 300) / 100;
        } else if (dayOfWeek === 0 || (dayOfWeek === 6 && !workingSaturdaySet.has(dateStr))) {
          multiplier = (otRateWeekendPct || 200) / 100;
        }

        const payForThisOT = hours * hourlyRate * multiplier;
        otPay += payForThisOT;
      }

      // 3b. Quyết toán tiền phép năm còn tồn bằng helper dùng chung (Cách 1 cộng dồn từng tháng, khớp 100% với Offboarding)
      const isResignationMonth = Boolean(
        emp.resignationDate &&
        new Date(emp.resignationDate) >= startDate &&
        new Date(emp.resignationDate) <= endDate &&
        (emp.status === 'RESIGNED' || approvedTermEmpSet.has(emp.id))
      );
      let remainingLeaveDays = 0;
      let leaveSettlementPay = 0;
      const empLeaveBalance = (emp as any).leaveBalances?.[0];
      if (isResignationMonth && (isOfficialContract || (empLeaveBalance && Number(empLeaveBalance.totalDays || 0) > 0))) {
        const settlement = await calculateResignationLeaveSettlement({
          employee: {
            id: emp.id,
            status: emp.status,
            joinDate: emp.joinDate,
            officialJoinDate: emp.officialJoinDate,
            resignationDate: emp.resignationDate
          },
          leaveBalance: empLeaveBalance,
          hasApprovedTerminationDecision: approvedTermEmpSet.has(emp.id),
          monthlySalary: appliedMonthSalary,
          standardWorkingDays: standardDays
        });
        remainingLeaveDays = settlement.remainingLeaveDays;
        leaveSettlementPay = settlement.settlementPay;
      }

      if (emp.status === 'RESIGNED' && totalWorkingDays <= 0 && leaveSettlementPay <= 0 && otPay <= 0 && rewardBonus <= 0) {
        continue;
      }

      processedEmployeeIds.push(emp.id);

      // 4. Trích đóng BHXH (8%), BHYT (1.5%), BHTN (1%) với trần riêng biệt (từ Map batch-load)
      // Luật BHXH (nghỉ không lương >= 14 ngày làm việc thực tế trong tháng): đếm theo ngày lịch đi làm (không nhân x2 Thứ 7)
      let insuranceDeduction = 0;
      let insuranceBaseSalary = 0;
      let bhtnBaseSalary = 0;
      let bhxhDeduction = 0;
      let bhytDeduction = 0;
      let bhtnDeduction = 0;
      const scheduledWorkDates = monthSchedule.weekdayCount + (monthSchedule.workingSaturdays?.length || 0);
      const satMultVal = Math.max(1, Number(monthSchedule.satMultiplier || 2));
      const unweightedPaidDays = attendances.reduce((sum, a) => {
        const wd = Number(a.workingDay || 0);
        if (wd <= 0) return sum;
        const dStr = a.date instanceof Date ? a.date.toISOString().split('T')[0] : String(a.date).split('T')[0];
        const dayMult = workingSaturdaySet.has(dStr) ? satMultVal : 1.0;
        return sum + Math.min(1, wd / dayMult);
      }, 0);
      const unpaidAbsentDays = Math.max(0, Number((scheduledWorkDates - unweightedPaidDays).toFixed(2)));
      let isEligibleByOfficialTenure = officialInsuranceDelayMonths <= 0;
      if (isOfficialContract && !isEligibleByOfficialTenure) {
        const officialStart: Date | null = emp.officialJoinDate
          ? new Date(emp.officialJoinDate)
          : (earliestOfficialStartByEmp.get(emp.id) || null);
        const officialParsed = officialStart ? parseCalendarDateToUtc(officialStart) : null;
        if (officialParsed) {
          const rawOfficialMonths =
            (numYear - officialParsed.year) * 12 +
            (numMonth - officialParsed.month) -
            (officialParsed.day > 15 ? 1 : 0);
          isEligibleByOfficialTenure = rawOfficialMonths >= officialInsuranceDelayMonths;
        }
      }

      if (isOfficialContract && isEligibleByOfficialTenure && contractInsuranceSalary > 0 && unpaidAbsentDays < bhxhUnpaidExemptDays) {
        const insCalc = computeInsuranceBreakdown(contractInsuranceSalary, insParams);
        insuranceBaseSalary = insCalc.insuranceBaseSalary;
        bhtnBaseSalary = insCalc.bhtnBaseSalary;
        bhxhDeduction = insCalc.bhxhDeduction;
        bhytDeduction = insCalc.bhytDeduction;
        bhtnDeduction = insCalc.bhtnDeduction;
        insuranceDeduction = insCalc.insuranceDeduction;
      }

      // 5. Lưu bản ghi Payslip và PayslipDetails (Kèm LLA_META chuẩn Công ty TNHH LLA)
      await prisma.$transaction(async (tx) => {
        const existingList = await tx.payslip.findMany({
          where: { employeeId: emp.id, payrollPeriodId: period.id },
          include: { details: true },
          orderBy: { id: 'asc' }
        });
        const existing = existingList[0] || null;
        if (existingList.length > 1) {
          const dupIds = existingList.slice(1).map(x => x.id);
          await tx.payslipDetail.deleteMany({ where: { payslipId: { in: dupIds } } });
          await tx.payslip.deleteMany({ where: { id: { in: dupIds } } });
        }

        // Nếu Kế toán / HR đã sửa trực tiếp lõi lương/ngày công (isManualAdjusted), giữ nguyên cấu trúc thủ công;
        // Nếu chỉ nhập riêng các cột phụ (ứng lương, công đoàn, phạt, CTP...) qua manualOverrides -> tính lại mới công/OT/KPI/splitSegments và giữ lại đúng các cột đã nhập tay!
        const prevLla = existing ? extractLlaPayslipData(existing, standardDays) : null;
        const preserveManual = Boolean(prevLla?.isManualAdjusted);
        const mo = !preserveManual && prevLla?.manualOverrides ? prevLla.manualOverrides : null;

        const finalStdDays = preserveManual ? (prevLla!.standardWorkingDays || standardDays) : standardDays;
        const finalBaseSalary = preserveManual ? prevLla!.baseSalary : baseSalary;
        const finalWorkingDays = preserveManual ? prevLla!.actualWorkingDays : totalWorkingDays;
        const finalAppliedSalary = preserveManual ? prevLla!.appliedMonthSalary : appliedMonthSalary;
        const salaryByDays = preserveManual
          ? (finalStdDays > 0 ? Math.round((finalAppliedSalary / finalStdDays) * finalWorkingDays) : 0)
          : computedSalaryByDays;

        const ctpAndCommission = preserveManual
          ? prevLla!.ctpAndCommission
          : (mo?.ctpAndCommission !== undefined ? Number(mo.ctpAndCommission) : autoKpiBonus);
        const fixedAllowance = preserveManual
          ? prevLla!.fixedAllowance
          : (mo?.fixedAllowance !== undefined ? Number(mo.fixedAllowance) : (totalWorkingDays > 0 ? fixedAllowanceDefault : 0));
        const otAndRewardAmount = Math.round(otPay + rewardBonus);
        const otAndBonus = preserveManual
          ? prevLla!.otAndBonus
          : (mo?.otAndBonus !== undefined ? Number(mo.otAndBonus) : (otAndRewardAmount + leaveSettlementPay));

        let finalInsBase = preserveManual ? prevLla!.insuranceBaseSalary : insuranceBaseSalary;
        let finalBhtnBase = preserveManual ? prevLla!.bhtnBaseSalary : bhtnBaseSalary;
        let finalInsDed = preserveManual ? prevLla!.insuranceDeduction : insuranceDeduction;
        let finalBhxhDed = preserveManual ? prevLla!.bhxhDeduction : bhxhDeduction;
        let finalBhytDed = preserveManual ? prevLla!.bhytDeduction : bhytDeduction;
        let finalBhtnDed = preserveManual ? prevLla!.bhtnDeduction : bhtnDeduction;
        if (!preserveManual && mo?.insuranceBaseSalary !== undefined) {
          const overrideIns = computeInsuranceBreakdown(Number(mo.insuranceBaseSalary), insParams);
          finalInsBase = overrideIns.insuranceBaseSalary;
          finalBhtnBase = overrideIns.bhtnBaseSalary;
          finalInsDed = mo.customInsuranceDeduction !== undefined ? Number(mo.customInsuranceDeduction) : overrideIns.insuranceDeduction;
          const totRate = Math.max(0.1, bhxhRate + bhytRate + bhtnRate);
          finalBhxhDed = mo.customInsuranceDeduction !== undefined ? Math.round((finalInsDed * bhxhRate) / totRate) : overrideIns.bhxhDeduction;
          finalBhytDed = mo.customInsuranceDeduction !== undefined ? Math.round((finalInsDed * bhytRate) / totRate) : overrideIns.bhytDeduction;
          finalBhtnDed = mo.customInsuranceDeduction !== undefined ? Math.max(0, finalInsDed - finalBhxhDed - finalBhytDed) : overrideIns.bhtnDeduction;
        } else if (!preserveManual && mo?.customInsuranceDeduction !== undefined) {
          finalInsDed = Number(mo.customInsuranceDeduction);
          const totRate = Math.max(0.1, bhxhRate + bhytRate + bhtnRate);
          finalBhxhDed = Math.round((finalInsDed * bhxhRate) / totRate);
          finalBhytDed = Math.round((finalInsDed * bhytRate) / totRate);
          finalBhtnDed = Math.max(0, finalInsDed - finalBhxhDed - finalBhytDed);
        }

        const companyPayout = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - finalInsDed;

        const advanceAmount = preserveManual
          ? prevLla!.advanceAmount
          : (mo?.advanceAmount !== undefined ? Number(mo.advanceAmount) : 0);
        const latePenaltyAmount = preserveManual
          ? prevLla!.latePenaltyAmount
          : (mo?.latePenaltyAmount !== undefined ? Number(mo.latePenaltyAmount) : autoLatePenalty);
        const autoUnionFee = hasSignedOfficialContract && totalWorkingDays > 0 ? defaultUnionFee : 0;
        const unionFee = preserveManual
          ? prevLla!.unionFee
          : (mo?.unionFee !== undefined ? Number(mo.unionFee) : autoUnionFee);

        const grossSalary = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus;
        const taxDeduction = 0;
        const netSalary = Math.max(0, companyPayout - advanceAmount - unionFee);

        // Phân bổ phụ cấp & khấu trừ theo từng chặng sao cho tổng các segmentNetSalary === netSalary
        let remainingAdvance = advanceAmount;
        let remainingUnion = unionFee;
        let remainingAllowance = fixedAllowance;
        const totalAllowanceWeight = splitSegments.reduce((s, seg) => s + seg.fixedAllowanceRate * seg.workingDays, 0);

        const enrichedSegments = preserveManual
          ? (prevLla?.splitSegments || [])
          : splitSegments.map((seg, segIdx) => {
              const isFirst = segIdx === 0;
              const isLast = segIdx === splitSegments.length - 1;
              let segAllowance = 0;
              if (isLast) {
                segAllowance = remainingAllowance;
              } else if (totalAllowanceWeight > 0) {
                segAllowance = Math.round(fixedAllowance * ((seg.fixedAllowanceRate * seg.workingDays) / totalAllowanceWeight));
              } else if (isFirst) {
                segAllowance = fixedAllowance;
              }
              remainingAllowance = Math.max(0, remainingAllowance - segAllowance);

              const segCtp = isLast ? ctpAndCommission : 0;
              const segOt = isLast ? otAndBonus : 0;
              const segInsBase = isLast ? finalInsBase : 0;
              const segInsDed = isLast ? finalInsDed : 0;
              const segCompanyPayout = seg.salaryByDays + segCtp + segAllowance + segOt - segInsDed;

              const availableForDed = Math.max(0, segCompanyPayout);
              const segAdvance = Math.min(remainingAdvance, availableForDed);
              remainingAdvance -= segAdvance;
              const segUnion = Math.min(remainingUnion, Math.max(0, availableForDed - segAdvance));
              remainingUnion -= segUnion;
              const segLate = isFirst ? latePenaltyAmount : 0;
              const segNet = Math.max(0, segCompanyPayout - segAdvance - segUnion);
              return {
                ...seg,
                fixedAllowance: segAllowance,
                ctpAndCommission: segCtp,
                otAndBonus: segOt,
                insuranceBaseSalary: segInsBase,
                insuranceDeduction: segInsDed,
                companyPayout: segCompanyPayout,
                advanceAmount: segAdvance,
                latePenaltyAmount: segLate,
                unionFee: segUnion,
                segmentNetSalary: segNet
              };
            });

        // Đảm bảo tổng segmentNetSalary === netSalary ngay cả khi chặng cuối âm (VD: bảo hiểm lớn hơn lương chặng cuối)
        if (!preserveManual && enrichedSegments.length > 1) {
          const sumSegNet = enrichedSegments.reduce((s: number, x: any) => s + Number(x.segmentNetSalary || 0), 0);
          let excess = sumSegNet - netSalary;
          for (let i = enrichedSegments.length - 1; i >= 0 && excess > 0; i--) {
            const cut = Math.min(Number(enrichedSegments[i].segmentNetSalary || 0), excess);
            enrichedSegments[i].segmentNetSalary = Number(enrichedSegments[i].segmentNetSalary || 0) - cut;
            excess -= cut;
          }
        }

        const llaMeta = preserveManual
          ? {
              ...prevLla!,
              baseSalary: finalBaseSalary,
              appliedMonthSalary: finalAppliedSalary,
              standardWorkingDays: finalStdDays,
              actualWorkingDays: finalWorkingDays,
              salaryByDays,
              ctpAndCommission,
              fixedAllowance,
              otAndBonus,
              insuranceBaseSalary: finalInsBase,
              bhtnBaseSalary: finalBhtnBase,
              insuranceDeduction: finalInsDed,
              bhxhDeduction: finalBhxhDed,
              bhytDeduction: finalBhytDed,
              bhtnDeduction: finalBhtnDed,
              companyPayout,
              advanceAmount,
              latePenaltyAmount,
              unionFee,
              taxDeduction,
              netSalary,
              isManualAdjusted: true
            }
          : {
              contractType: effectiveContractType || latestOverlapContract.contractType,
              stageCode,
              stageLabel,
              internMonthIndex,
              isSplitPeriod,
              splitSegments: enrichedSegments,
              probationPercent: appliedProbationPct,
              baseSalary: finalBaseSalary,
              appliedMonthSalary: finalAppliedSalary,
              standardWorkingDays: finalStdDays,
              actualWorkingDays: finalWorkingDays,
              salaryByDays,
              ctpAndCommission,
              kpiScore: reviewScore > 0 ? reviewScore : null,
              kpiGrade: empReview && (reviewScore > 0 || empReview.status === 'COMPLETED') ? kpiGrade : null,
              kpiBonus: autoKpiBonus,
              kpiReviewId: autoKpiBonus > 0 && empReview ? empReview.id : null,
              kpiReviewCycleId: autoKpiBonus > 0 && empReview ? empReview.reviewCycleId : null,
              remainingLeaveDays,
              leaveSettlementPay,
              isResignationMonth,
              fixedAllowance,
              otAndBonus,
              insuranceBaseSalary: finalInsBase,
              bhtnBaseSalary: finalBhtnBase,
              insuranceDeduction: finalInsDed,
              bhxhDeduction: finalBhxhDed,
              bhytDeduction: finalBhytDed,
              bhtnDeduction: finalBhtnDed,
              bhxhRate,
              bhytRate,
              bhtnRate,
              companyPayout,
              advanceAmount,
              latePenaltyAmount,
              unionFee,
              taxDeduction,
              netSalary,
              isManualAdjusted: false,
              manualOverrides: mo || undefined
            };

        let payslipRecord;
        if (existing) {
          await tx.payslipDetail.deleteMany({
            where: {
              payslipId: existing.id,
              type: { notIn: ['PAYMENT_HOLD', 'PAYMENT_UNLOCKED'] }
            }
          });
          payslipRecord = await tx.payslip.update({
            where: { id: existing.id },
            data: {
              baseSalary: finalBaseSalary,
              actualWorkingDays: finalWorkingDays,
              grossSalary,
              insuranceDeduction: finalInsDed,
              taxDeduction,
              netSalary
            }
          });
        } else {
          payslipRecord = await tx.payslip.create({
            data: {
              employeeId: emp.id,
              payrollPeriodId: period.id,
              baseSalary: finalBaseSalary,
              actualWorkingDays: finalWorkingDays,
              grossSalary,
              insuranceDeduction: finalInsDed,
              taxDeduction,
              netSalary
            }
          });
        }

        const detailsToCreate = buildLlaDetailItems({
          llaMeta,
          standardDays,
          reviewScore,
          autoKpiBonus,
          totalOTHours,
          otAndRewardAmount,
          leaveSettlementPay,
          remainingLeaveDays
        });

        await tx.payslipDetail.createMany({
          data: detailsToCreate.map(d => ({
            payslipId: payslipRecord.id,
            type: d.type,
            amount: d.amount,
            description: d.description
          }))
        });
      });

      generatedCount++;
    }

    // Dọn dẹp phiếu lương cũ của nhân sự không còn thuộc kỳ lương này (khi chạy lại kỳ DRAFT)
    await prisma.$transaction(async (tx) => {
      const stalePayslips = await tx.payslip.findMany({
        where: {
          payrollPeriodId: period.id,
          ...(processedEmployeeIds.length > 0 ? { employeeId: { notIn: processedEmployeeIds } } : {})
        },
        select: { id: true }
      });
      if (stalePayslips.length > 0) {
        const staleIds = stalePayslips.map(p => p.id);
        await tx.payslipDetail.deleteMany({ where: { payslipId: { in: staleIds } } });
        await tx.payslip.deleteMany({ where: { id: { in: staleIds } } });
      }
    });

    await createAuditLog({
      action: 'GENERATE_PAYROLL',
      tableName: 'PayrollPeriod',
      recordId: period.id,
      accountId: req.user?.accountId,
      details: `Chạy động cơ tính lương LLA Tháng ${numMonth}/${numYear} (Công chuẩn động: ${standardDays} ngày) cho ${generatedCount} nhân sự.`
    });

    return res.json({ 
      message: `Đã tính toán xong Bảng lương Tháng ${numMonth}/${numYear} (Công chuẩn tháng: ${standardDays} ngày) cho ${generatedCount} nhân sự!`,
      period,
      schedule: monthSchedule,
      generatedCount
    });
  } catch (error: any) {
    console.error('Error generating payroll:', error);
    return res.status(500).json({ error: error.message || 'Lỗi server khi tính lương' });
  } finally {
    if (lockKey) generatingPeriods.delete(lockKey);
  }
});

// 7. GET: Lấy thông tin trạng thái kỳ lương & lịch công chuẩn động của tháng
router.get('/period/info', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc năm không hợp lệ' });
    const { numMonth, numYear, monthYear: monthYearStr } = norm;

    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);
    const configuredStandardDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);

    const period = await prisma.payrollPeriod.findUnique({
      where: { monthYear: monthYearStr }
    });

    return res.json({
      ...(period || { monthYear: monthYearStr, status: 'DRAFT' }),
      standardWorkingDays: period && period.standardWorkingDays > 0 ? period.standardWorkingDays : configuredStandardDays,
      calendarWorkingDays: monthSchedule.standardDays,
      weekdayCount: monthSchedule.weekdayCount,
      workingSaturdays: monthSchedule.workingSaturdays,
      offSaturdays: monthSchedule.offSaturdays,
      satMode: monthSchedule.satMode,
      satMultiplier: monthSchedule.satMultiplier,
      satAnchor: monthSchedule.satAnchor
    });
  } catch (error) {
    console.error('Period info error:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin kỳ lương' });
  }
});

// 8. POST: Khóa hoặc mở khóa kỳ lương (HR Manager / CEO Only)
router.post('/period/toggle-lock', authenticateToken, hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { month, year, status } = req.body;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc năm không hợp lệ' });
    const { numMonth, numYear, monthYear: monthYearStr } = norm;
    const rawStatus = String(status || 'LOCKED').toUpperCase().trim();
    if (rawStatus !== 'DRAFT' && rawStatus !== 'LOCKED') {
      return res.status(400).json({ error: 'Trạng thái khóa sổ chỉ chấp nhận DRAFT hoặc LOCKED.' });
    }
    const targetStatus: 'DRAFT' | 'LOCKED' = rawStatus;

    if (generatingPeriods.has(monthYearStr)) {
      return res.status(409).json({ error: `Kỳ lương ${numMonth}/${numYear} đang được tính toán, không thể khóa/mở khóa lúc này.` });
    }

    const configuredStandardDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);

    let period = await prisma.payrollPeriod.findUnique({
      where: { monthYear: monthYearStr }
    });

    if (targetStatus === 'LOCKED') {
      const slipCount = period ? await prisma.payslip.count({ where: { payrollPeriodId: period.id } }) : 0;
      if (slipCount === 0) {
        return res.status(400).json({ error: `Không thể khóa sổ kỳ lương ${numMonth}/${numYear} khi chưa có phiếu lương nào.` });
      }
    }

    if (period && period.status === 'LOCKED' && targetStatus === 'DRAFT') {
      const userRole = String(req.user?.role || '').toUpperCase();
      if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
        return res.status(403).json({ error: 'Chỉ Quản trị viên (ADMIN) mới có quyền mở khóa kỳ lương đã LOCKED.' });
      }
    }

    if (!period) {
      period = await prisma.payrollPeriod.create({
        data: {
          monthYear: monthYearStr,
          standardWorkingDays: configuredStandardDays,
          status: targetStatus
        }
      });
    } else {
      period = await prisma.payrollPeriod.update({
        where: { id: period.id },
        data: { status: targetStatus }
      });
    }

    await createAuditLog({
      action: targetStatus === 'LOCKED' ? 'LOCK_PAYROLL' : 'UNLOCK_PAYROLL',
      tableName: 'PayrollPeriod',
      recordId: period.id,
      accountId: req.user?.accountId,
      details: `${targetStatus === 'LOCKED' ? 'Khóa sổ' : 'Mở khóa sổ'} kỳ lương ${monthYearStr}`
    });

    return res.json({
      message: `Đã ${targetStatus === 'LOCKED' ? 'KHÓA SỔ' : 'MỞ KHÓA'} kỳ lương ${numMonth}/${numYear} thành công`,
      period
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật trạng thái khóa kỳ lương' });
  }
});

// 9. GET: Kiểm định chéo trước khi Khóa sổ Kỳ lương (Pre-Lock Reconciliation Check)
router.get('/period/pre-lock-check', authenticateToken, hrOrAccountant, async (req: Request, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc năm không hợp lệ.' });
    const { numMonth, numYear, monthYear: monthYearStr } = norm;

    const startDate = new Date(Date.UTC(numYear, numMonth - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(numYear, numMonth, 0, 23, 59, 59, 999));

    const prevMonth = numMonth === 1 ? 12 : numMonth - 1;
    const prevYear = numMonth === 1 ? numYear - 1 : numYear;
    const prevMonthYearStr = `${prevMonth}-${prevYear}`;

    const [
      period,
      prevPeriod,
      pendingLeaves,
      pendingOTs,
      pendingAdjustments,
      onboardingDeadlineRaw
    ] = await Promise.all([
      prisma.payrollPeriod.findUnique({
        where: { monthYear: monthYearStr },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  code: true,
                  fullName: true,
                  status: true,
                  joinDate: true,
                  bankAccount: true,
                  onboardingTasks: true
                }
              },
              details: true
            }
          }
        }
      }),
      prisma.payrollPeriod.findUnique({
        where: { monthYear: prevMonthYearStr },
        include: { payslips: { select: { employeeId: true, netSalary: true } } }
      }),
      prisma.leaveRequest.count({
        where: { status: 'PENDING', startDate: { lte: endDate }, endDate: { gte: startDate } }
      }),
      prisma.oTRequest.count({
        where: { status: 'PENDING', date: { gte: startDate, lte: endDate } }
      }),
      prisma.attendanceAdjustment.count({
        where: { status: 'PENDING', date: { gte: startDate, lte: endDate } }
      }),
      getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)
    ]);

    const onboardingDeadlineDays = parseSettingNumber(onboardingDeadlineRaw, 7, { min: 1 });
    const payslips = period?.payslips || [];
    const prevNetMap = new Map<string, number>(
      (prevPeriod?.payslips || []).map(p => [p.employeeId, Number(p.netSalary || 0)])
    );

    const paymentLockedEmployees: Array<{ code: string; fullName: string }> = [];
    const missingBankEmployees: Array<{ code: string; fullName: string; netSalary: number }> = [];
    const netSpikeEmployees: Array<{ code: string; fullName: string; prevNet: number; currNet: number; diffPercent: number }> = [];
    let manualAdjustedCount = 0;

    for (const p of payslips) {
      const lla = extractLlaPayslipData(p, period?.standardWorkingDays || 26);
      if (lla.isManualAdjusted || (lla.manualOverrides && Object.keys(lla.manualOverrides).length > 0)) {
        manualAdjustedCount++;
      }

      const { isPaymentLocked } = resolvePayslipPaymentLock(p, onboardingDeadlineDays);

      if (isPaymentLocked) {
        paymentLockedEmployees.push({ code: p.employee?.code || '', fullName: p.employee?.fullName || '' });
      }
      if (Number(lla.netSalary || 0) > 0 && !p.employee?.bankAccount) {
        missingBankEmployees.push({
          code: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          netSalary: Number(lla.netSalary || 0)
        });
      }

      const prevNet = prevNetMap.get(p.employeeId);
      const currNet = Number(lla.netSalary || 0);
      if (prevNet && prevNet > 0 && Math.abs(currNet - prevNet) / prevNet > 0.2) {
        netSpikeEmployees.push({
          code: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          prevNet,
          currNet,
          diffPercent: Math.round(((currNet - prevNet) / prevNet) * 100)
        });
      }
    }

    return res.json({
      monthYear: monthYearStr,
      payslipCount: payslips.length,
      pendingRequests: {
        leaves: pendingLeaves,
        ot: pendingOTs,
        adjustments: pendingAdjustments,
        total: pendingLeaves + pendingOTs + pendingAdjustments
      },
      paymentLockedCount: paymentLockedEmployees.length,
      paymentLockedEmployees,
      missingBankCount: missingBankEmployees.length,
      missingBankEmployees,
      netSpikeCount: netSpikeEmployees.length,
      netSpikeEmployees,
      manualAdjustedCount
    });
  } catch (error) {
    console.error('Pre-lock check error:', error);
    return res.status(500).json({ error: 'Lỗi khi kiểm tra điều kiện trước khi khóa sổ.' });
  }
});

// 10. GET: Dữ liệu xuất Ủy nhiệm chi Ngân hàng & Danh sách Báo tăng/giảm BHXH tháng (D02-LT)
router.get('/period/export-extras', authenticateToken, hrOrAccountant, async (req: Request, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    const norm = normalizeMonthYear(month, year);
    if (!norm) return res.status(400).json({ error: 'Tháng (1-12) hoặc năm không hợp lệ.' });
    const { numMonth, numYear, monthYear: monthYearStr } = norm;

    const startDate = new Date(Date.UTC(numYear, numMonth - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(numYear, numMonth, 0, 23, 59, 59, 999));

    const prevMonth = numMonth === 1 ? 12 : numMonth - 1;
    const prevYear = numMonth === 1 ? numYear - 1 : numYear;
    const prevMonthYearStr = `${prevMonth}-${prevYear}`;

    const [period, prevPeriod, onboardingDeadlineRaw] = await Promise.all([
      prisma.payrollPeriod.findUnique({
        where: { monthYear: monthYearStr },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  code: true,
                  fullName: true,
                  cccd: true,
                  status: true,
                  joinDate: true,
                  officialJoinDate: true,
                  resignationDate: true,
                  bankName: true,
                  bankBranch: true,
                  bankAccount: true,
                  bankAccountHolder: true,
                  socialInsurance: true,
                  department: { select: { name: true } },
                  position: { select: { title: true } },
                  onboardingTasks: true
                }
              },
              details: true
            },
            orderBy: { employee: { code: 'asc' } }
          }
        }
      }),
      prisma.payrollPeriod.findUnique({
        where: { monthYear: prevMonthYearStr },
        include: { payslips: { select: { employeeId: true, insuranceDeduction: true } } }
      }),
      getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)
    ]);

    const onboardingDeadlineDays = parseSettingNumber(onboardingDeadlineRaw, 7, { min: 1 });
    const prevInsSet = new Set(
      (prevPeriod?.payslips || []).filter(p => Number(p.insuranceDeduction || 0) > 0).map(p => p.employeeId)
    );

    const bankTransferRows: any[] = [];
    const excludedLockedRows: any[] = [];
    const bhxhChangesRows: any[] = [];

    for (const p of period?.payslips || []) {
      const lla = extractLlaPayslipData(p, period?.standardWorkingDays || 26);
      const { isPaymentLocked, paymentLockReason: lockReason } = resolvePayslipPaymentLock(p, onboardingDeadlineDays);

      const netAmt = Number(lla.netSalary || 0);
      if (isPaymentLocked) {
        excludedLockedRows.push({
          employeeCode: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          netSalary: netAmt,
          reason: lockReason
        });
      } else if (netAmt > 0) {
        bankTransferRows.push({
          employeeCode: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          department: p.employee?.department?.name || '',
          bankAccountHolder: p.employee?.bankAccountHolder || p.employee?.fullName || '',
          bankAccount: p.employee?.bankAccount || '',
          bankName: p.employee?.bankName || '',
          bankBranch: p.employee?.bankBranch || '',
          netSalary: netAmt,
          transferNote: `TT LUONG T${String(numMonth).padStart(2, '0')}/${numYear} - ${p.employee?.code || ''} ${p.employee?.fullName || ''}`
        });
      }

      // Danh sách Báo tăng / Báo giảm BHXH (D02-LT)
      const currInsDed = Number(lla.insuranceDeduction || 0);
      const hadPrevIns = prevInsSet.has(p.employeeId);
      const isResignedThisMonth = Boolean(
        p.employee?.resignationDate &&
        new Date(p.employee.resignationDate) >= startDate &&
        new Date(p.employee.resignationDate) <= endDate
      );

      if (currInsDed > 0 && !hadPrevIns) {
        bhxhChangesRows.push({
          changeType: 'BÁO TĂNG MỚI',
          employeeCode: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          socialInsurance: p.employee?.socialInsurance || '',
          cccd: p.employee?.cccd || '',
          department: p.employee?.department?.name || '',
          position: p.employee?.position?.title || '',
          insuranceBaseSalary: Number(lla.insuranceBaseSalary || 0),
          note: 'Bắt đầu trích đóng BHXH tháng này'
        });
      } else if ((isResignedThisMonth && (hadPrevIns || currInsDed > 0)) || (hadPrevIns && currInsDed === 0)) {
        bhxhChangesRows.push({
          changeType: isResignedThisMonth ? 'BÁO GIẢM (THÔI VIỆC)' : 'BÁO GIẢM (NGHỈ KL >= 14 NGÀY)',
          employeeCode: p.employee?.code || '',
          fullName: p.employee?.fullName || '',
          socialInsurance: p.employee?.socialInsurance || '',
          cccd: p.employee?.cccd || '',
          department: p.employee?.department?.name || '',
          position: p.employee?.position?.title || '',
          insuranceBaseSalary: Number(lla.insuranceBaseSalary || 0),
          note: isResignedThisMonth
            ? `Nghỉ việc ngày ${new Date(p.employee!.resignationDate!).toLocaleDateString('vi-VN')}`
            : 'Không phát sinh trích đóng BHXH tháng này'
        });
      }
    }

    return res.json({
      monthYear: monthYearStr,
      bankTransferRows,
      excludedLockedRows,
      totalTransferAmount: bankTransferRows.reduce((s, r) => s + r.netSalary, 0),
      bhxhChangesRows
    });
  } catch (error) {
    console.error('Export extras error:', error);
    return res.status(500).json({ error: 'Lỗi khi tổng hợp dữ liệu xuất file Ngân hàng / BHXH.' });
  }
});

export default router;
