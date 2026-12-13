import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { getSettingValue, calculateMonthlyStandardDays } from '../system/setting.routes';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { computeMonthlySplitCompensation } from '../../utils/hrCompensation';

const router = Router();

const hrOrAccountant = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'ACCOUNTANT');
const hrManagerOnly = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER');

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
  const insuranceDeduction = Number(parsedMeta?.insuranceDeduction ?? p.insuranceDeduction ?? 0);
  const companyPayout = Number(
    parsedMeta?.companyPayout ?? (salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction)
  );
  const advanceAmount = Number(parsedMeta?.advanceAmount ?? 0);
  const latePenaltyAmount = Number(parsedMeta?.latePenaltyAmount ?? 0);
  const unionFee = Number(parsedMeta?.unionFee ?? 0);
  const taxDeduction = Number(parsedMeta?.taxDeduction ?? p.taxDeduction ?? 0);
  const netSalary = Number(
    parsedMeta?.netSalary ?? Math.max(0, companyPayout - advanceAmount - latePenaltyAmount - unionFee - taxDeduction)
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
    insuranceDeduction,
    companyPayout,
    advanceAmount,
    latePenaltyAmount,
    unionFee,
    taxDeduction,
    netSalary,
    isManualAdjusted: Boolean(parsedMeta?.isManualAdjusted)
  };
};

/**
 * Biểu thuế lũy tiến từng phần 7 bậc theo Luật Thuế Thu Nhập Cá Nhân Việt Nam hiện hành
 */
export const calculatePIT = (taxableIncome: number): number => {
  if (taxableIncome <= 0) return 0;
  if (taxableIncome <= 5000000) {
    return taxableIncome * 0.05;
  } else if (taxableIncome <= 10000000) {
    return taxableIncome * 0.10 - 250000;
  } else if (taxableIncome <= 18000000) {
    return taxableIncome * 0.15 - 750000;
  } else if (taxableIncome <= 32000000) {
    return taxableIncome * 0.20 - 1650000;
  } else if (taxableIncome <= 52000000) {
    return taxableIncome * 0.25 - 3250000;
  } else if (taxableIncome <= 80000000) {
    return taxableIncome * 0.30 - 5850000;
  } else {
    return taxableIncome * 0.35 - 9850000;
  }
};

// 1. GET: Danh sách tất cả các Kỳ lương (Payroll Periods)
router.get('/periods', authenticateToken, async (req: Request, res: Response): Promise<any> => {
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
    if (!month || !year) return res.status(400).json({ error: 'Vui lòng chọn Tháng và Năm cho kỳ lương' });
    const monthYear = `${month}-${year}`;

    const existing = await prisma.payrollPeriod.findUnique({ where: { monthYear } });
    if (existing) {
      return res.status(400).json({ error: `Kỳ lương tháng ${month}/${year} đã tồn tại trong hệ thống!` });
    }

    const monthSchedule = await calculateMonthlyStandardDays(Number(year), Number(month));
    const computedStdDays = standardWorkingDays ? parseInt(standardWorkingDays) : Math.round(monthSchedule.standardDays);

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
      details: `Khởi tạo kỳ lương mới: ${monthYear} (${newPeriod.standardWorkingDays} ngày công chuẩn động theo lịch tháng)`
    });

    return res.status(201).json({ ...newPeriod, schedule: monthSchedule });
  } catch (error) {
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

// 4. GET: Lấy danh sách phiếu lương (Bảo mật thu nhập: Nhân viên chỉ xem lương của chính mình)
router.get('/', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    const userRole = req.user?.role?.toUpperCase();
    
    let whereClause: any = {};
    if (month && year) {
      whereClause.payrollPeriod = {
        monthYear: `${month}-${year}`
      };
    }

    // Chặn rò rỉ thu nhập PII: Nhân viên chỉ được xem phiếu lương của chính mình
    if (userRole === 'EMPLOYEE') {
      whereClause.employeeId = req.user.employeeId;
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

    const dynamicSchedule = (month && year)
      ? await calculateMonthlyStandardDays(Number(year), Number(month))
      : null;

    // Bổ sung Logic Chế tài: Khóa chi trả lương do trễ nộp hồ sơ gốc cứng > 7 ngày + đính kèm cấu trúc LLA 16 cột
    const formattedRecords = records.map(p => {
      const holdDetail = p.details.find(d => d.type === 'PAYMENT_HOLD');
      const unlockDetail = p.details.find(d => d.type === 'PAYMENT_UNLOCKED');

      let isPaymentLocked = false;
      let paymentLockReason = '';

      if (unlockDetail) {
        isPaymentLocked = false;
        paymentLockReason = unlockDetail.description || 'Đã mở khóa chi trả thủ công';
      } else if (holdDetail) {
        isPaymentLocked = true;
        paymentLockReason = holdDetail.description || 'Tạm khóa chi trả theo chỉ đạo Kế toán / HR';
      } else {
        const joinDate = p.employee?.joinDate ? new Date(p.employee.joinDate) : null;
        if (joinDate) {
          const diffDays = Math.floor((Date.now() - joinDate.getTime()) / (1000 * 60 * 60 * 24));
          const hasIncompleteDocTasks = p.employee?.onboardingTasks?.some(t => 
            (t.category === 'CONTRACT' || t.taskName?.toLowerCase().includes('hồ sơ') || t.taskName?.toLowerCase().includes('giấy tờ') || t.taskName?.toLowerCase().includes('cccd')) && !t.isCompleted
          );
          const isStillOnboarding = p.employee?.status === 'ONBOARDING';

          if (diffDays > 7 && (hasIncompleteDocTasks || isStillOnboarding)) {
            isPaymentLocked = true;
            paymentLockReason = `Chậm nộp hồ sơ gốc quá ${diffDays} ngày (Vượt hạn định 7 ngày)`;
          }
        }
      }

      const lla = extractLlaPayslipData(p, dynamicSchedule?.standardDays || p.payrollPeriod?.standardWorkingDays || 26);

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
    if (payslip.payrollPeriod?.status === 'LOCKED') {
      return res.status(400).json({ error: 'Kỳ lương đã KHÓA SỔ (LOCKED), không thể chỉnh sửa phiếu lương!' });
    }

    const currentLla = extractLlaPayslipData(payslip, payslip.payrollPeriod?.standardWorkingDays || 26);
    const stdDays = Number(req.body.standardWorkingDays ?? currentLla.standardWorkingDays ?? 26);
    const baseSalary = Number(req.body.baseSalary ?? currentLla.baseSalary);
    const appliedMonthSalary = Number(req.body.appliedMonthSalary ?? currentLla.appliedMonthSalary);
    const actualWorkingDays = Number(req.body.actualWorkingDays ?? currentLla.actualWorkingDays);
    const salaryByDays = stdDays > 0 ? Math.round((appliedMonthSalary / stdDays) * actualWorkingDays) : 0;

    const ctpAndCommission = Number(req.body.ctpAndCommission ?? currentLla.ctpAndCommission);
    const fixedAllowance = Number(req.body.fixedAllowance ?? currentLla.fixedAllowance);
    const otAndBonus = Number(req.body.otAndBonus ?? currentLla.otAndBonus);
    const rawInsuranceBaseSalary = Number(req.body.insuranceBaseSalary ?? currentLla.insuranceBaseSalary);
    const maxInsuranceSalary = Number(await getSettingValue('MAX_INSURANCE_SALARY', 46800000));
    const officialInsuranceDelayMonths = Math.max(0, Number(await getSettingValue('OFFICIAL_INSURANCE_DELAY_MONTHS', 3)));
    const insuranceBaseSalary = Math.min(Math.max(0, rawInsuranceBaseSalary), maxInsuranceSalary);
    const insuranceRatePercent = Number(await getSettingValue('INSURANCE_RATE', 10.5));
    const insuranceDeduction =
      req.body.insuranceDeduction !== undefined
        ? Number(req.body.insuranceDeduction)
        : insuranceBaseSalary > 0
          ? Math.round(insuranceBaseSalary * (insuranceRatePercent / 100))
          : 0;

    const companyPayout = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction;
    const advanceAmount = Number(req.body.advanceAmount ?? currentLla.advanceAmount);
    const latePenaltyAmount = Number(req.body.latePenaltyAmount ?? currentLla.latePenaltyAmount);
    const unionFee = Number(req.body.unionFee ?? currentLla.unionFee);
    const grossSalary = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus;

    let taxDeduction: number;
    if (req.body.taxDeduction !== undefined) {
      taxDeduction = Number(req.body.taxDeduction);
    } else {
      const personalDeduction = Number(await getSettingValue('PERSONAL_DEDUCTION', 11000000));
      const dependentDeductionRate = Number(await getSettingValue('DEPENDENT_DEDUCTION', 4400000));
      const dependentsCount = await prisma.relative.count({ where: { employeeId: payslip.employeeId, isDependent: true } });
      const totalRelief = personalDeduction + dependentsCount * dependentDeductionRate;
      const lunchExempt = Math.min(fixedAllowance, 730000);
      const taxableIncome = Math.max(0, grossSalary - lunchExempt - insuranceDeduction - totalRelief);
      taxDeduction = Math.round(calculatePIT(taxableIncome));
    }
    const netSalary = Math.max(0, companyPayout - advanceAmount - latePenaltyAmount - unionFee - taxDeduction);

    const newMeta = {
      ...currentLla,
      baseSalary,
      appliedMonthSalary,
      standardWorkingDays: stdDays,
      actualWorkingDays,
      salaryByDays,
      ctpAndCommission,
      kpiScore: currentLla.kpiScore,
      kpiGrade: currentLla.kpiGrade,
      kpiBonus: currentLla.kpiBonus,
      fixedAllowance,
      otAndBonus,
      insuranceBaseSalary,
      insuranceDeduction,
      companyPayout,
      advanceAmount,
      latePenaltyAmount,
      unionFee,
      taxDeduction,
      netSalary,
      isManualAdjusted: true
    };

    const updatedPayslip = await prisma.$transaction(async (tx) => {
      await tx.payslipDetail.deleteMany({
        where: { payslipId: id, type: 'LLA_META' }
      });

      await tx.payslipDetail.create({
        data: {
          payslipId: id,
          type: 'LLA_META',
          amount: netSalary,
          description: JSON.stringify(newMeta)
        }
      });

      return tx.payslip.update({
        where: { id },
        data: {
          baseSalary,
          actualWorkingDays,
          grossSalary,
          insuranceDeduction,
          taxDeduction,
          netSalary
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
      details: `Điều chỉnh bảng lương LLA cho nhân sự ${payslip.employee?.fullName}: Công=${actualWorkingDays}/${stdDays}, Công ty TT=${companyPayout.toLocaleString('vi-VN')}đ, Thực nhận=${netSalary.toLocaleString('vi-VN')}đ`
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

// 5. GET: Lấy danh sách phiếu lương của 1 nhân viên (Cổng ESS - Chặn IDOR)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.employeeId as string;
    const userRole = req.user?.role?.toUpperCase();

    if (userRole === 'EMPLOYEE' && req.user?.employeeId !== employeeId) {
      return res.status(403).json({ error: 'Bạn không có quyền xem phiếu lương của nhân viên khác.' });
    }

    const records = await prisma.payslip.findMany({
      where: { employeeId },
      include: {
        employee: {
          select: { fullName: true, code: true, department: { select: { name: true } }, position: { select: { title: true } } }
        },
        payrollPeriod: true,
        details: true
      },
      orderBy: { payrollPeriod: { monthYear: 'desc' } }
    });
    return res.json(records.map(r => ({ ...r, lla: extractLlaPayslipData(r, r.payrollPeriod?.standardWorkingDays || 26) })));
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy phiếu lương cá nhân' });
  }
});

// 5b. GET: Chi tiết 1 phiếu lương theo ID (Chặn IDOR)
router.get('/payslip/:id', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const userRole = req.user?.role?.toUpperCase();

    const payslip = await prisma.payslip.findUnique({
      where: { id },
      include: {
        employee: {
          include: {
            department: true,
            position: true,
            relatives: { where: { isDependent: true } }
          }
        },
        payrollPeriod: true,
        details: true
      }
    });

    if (!payslip) return res.status(404).json({ error: 'Không tìm thấy phiếu lương' });

    if (userRole === 'EMPLOYEE' && payslip.employeeId !== req.user?.employeeId) {
      return res.status(403).json({ error: 'Bạn không có quyền xem chi tiết phiếu lương này.' });
    }

    return res.json({ ...payslip, lla: extractLlaPayslipData(payslip, payslip.payrollPeriod?.standardWorkingDays || 26) });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy chi tiết phiếu lương' });
  }
});

// 6. POST: Động cơ chạy bảng lương chuẩn Công ty TNHH LLA (Enterprise Payroll Engine)
// Tự động tính Công chuẩn động từng tháng (T2-T6 + Thứ 7 cách tuần x2 công) & 16 cột Bảng lương LLA
router.post('/generate', authenticateToken, hrOrAccountant, async (req: any, res: Response): Promise<any> => {
  try {
    const { month, year } = req.body;
    if (!month || !year) return res.status(400).json({ error: 'Thiếu thông tin tháng hoặc năm' });

    const numMonth = Number(month);
    const numYear = Number(year);
    const monthYearStr = `${numMonth}-${numYear}`;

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

    // Tự động tính số ngày công chuẩn động của tháng theo lịch thực tế (T2-T6 + Thứ 7 làm cách tuần x2 công)
    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);
    const dynamicStandardDays = monthSchedule.standardDays || Number(await getSettingValue('STANDARD_WORKING_DAYS', 26));

    // Lấy toàn bộ tham số nghiệp vụ động từ Database (SystemSetting)
    const probationSalaryPercent = Number(await getSettingValue('PROBATION_SALARY_PERCENT', 85));
    const defaultFixedAllowance = Number(await getSettingValue('DEFAULT_FIXED_ALLOWANCE', 500000));
    const internDurationMonths = Number(await getSettingValue('INTERN_DURATION_MONTHS', 3));
    const internMonth1Stipend = Number(await getSettingValue('INTERN_MONTH1_STIPEND', 800000));
    const internMonth2_3Stipend = Number(await getSettingValue('INTERN_MONTH2_3_STIPEND', 1500000));
    const latePenaltyPerTime = Number(await getSettingValue('LATE_PENALTY_AMOUNT', 50000));
    const maxLateQuota = Number(await getSettingValue('MAX_LATE_PERMISSION_PER_MONTH', 3));
    const defaultUnionFee = Number(await getSettingValue('UNION_FEE_RATE', 0));
    const insuranceRatePercent = Number(await getSettingValue('INSURANCE_RATE', 10.5));
    const personalDeduction = Number(await getSettingValue('PERSONAL_DEDUCTION', 11000000));
    const dependentDeductionRate = Number(await getSettingValue('DEPENDENT_DEDUCTION', 4400000));
    const maxInsuranceSalary = Number(await getSettingValue('MAX_INSURANCE_SALARY', 46800000));
    const officialInsuranceDelayMonths = Math.max(0, Number(await getSettingValue('OFFICIAL_INSURANCE_DELAY_MONTHS', 3)));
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
    } else if (period.standardWorkingDays !== Math.round(dynamicStandardDays)) {
      period = await prisma.payrollPeriod.update({
        where: { id: period.id },
        data: { standardWorkingDays: Math.round(dynamicStandardDays) }
      });
    }

    const standardDays = dynamicStandardDays;

    const startDate = new Date(numYear, numMonth - 1, 1);
    const endDate = new Date(numYear, numMonth, 0, 23, 59, 59);

    // BR-PAY-01-02: Loại trừ nhân sự thôi việc; lấy cả hợp đồng ACTIVE & EXPIRED có hiệu lực giao với kỳ lương (hỗ trợ tách chặng chuyển giai đoạn giữa tháng)
    const employees = await prisma.employee.findMany({
      where: {
        status: { not: 'RESIGNED' },
        contracts: {
          some: {
            status: { in: ['ACTIVE', 'EXPIRED'] },
            startDate: { lte: endDate },
            OR: [{ endDate: null }, { endDate: { gte: startDate } }]
          }
        }
      },
      include: {
        contracts: {
          where: {
            status: { in: ['ACTIVE', 'EXPIRED'] },
            startDate: { lte: endDate },
            OR: [{ endDate: null }, { endDate: { gte: startDate } }]
          },
          orderBy: { startDate: 'asc' }
        },
        relatives: { where: { isDependent: true } }
      }
    });

    // Lấy danh sách ngày lễ trong tháng để tính hệ số OT chuẩn xác theo Điều 98 BLLĐ 2019
    const holidays = await prisma.holiday.findMany({
      where: { date: { gte: startDate, lte: endDate } }
    });
    const holidayDates = new Set(holidays.map(h => h.date.toISOString().split('T')[0]));

    let generatedCount = 0;

    for (const emp of employees) {
      if (!emp.contracts || emp.contracts.length === 0) continue;
      const latestOverlapContract = emp.contracts[emp.contracts.length - 1];

      // 1. Chấm công thực tế trong tháng (từ Module Chấm công - đã bao gồm Thứ 7 đi làm cách tuần x2 công)
      const attendances = await prisma.attendance.findMany({
        where: {
          employeeId: emp.id,
          date: { gte: startDate, lte: endDate }
        },
        orderBy: { date: 'asc' }
      });

      // 2. Tính lương theo từng chặng hợp đồng/giai đoạn trong tháng (Thực tập -> Thử việc -> Chính thức, bao gồm chuyển giao giữa tháng)
      const splitComp = computeMonthlySplitCompensation({
        contracts: emp.contracts.map(c => ({
          id: c.id,
          contractType: c.contractType,
          baseSalary: Number(c.baseSalary || 0),
          allowance: Number(c.allowance || 0),
          insuranceSalary: Number(c.insuranceSalary || 0),
          startDate: c.startDate,
          endDate: c.endDate,
          status: c.status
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
        baseSalary,
        appliedProbationPct,
        appliedMonthSalary,
        totalWorkingDays,
        salaryByDays: computedSalaryByDays,
        fixedAllowanceDefault,
        contractInsuranceSalary
      } = splitComp;

      // Đọc số lần đi muộn vượt hạn mức (MAX_LATE_PERMISSION_PER_MONTH) để tính cột Phạt đi muộn
      const lateCount = attendances.filter(a => a.status === 'LATE').length;
      const overQuotaLateCount = Math.max(0, lateCount - maxLateQuota);
      const autoLatePenalty = overQuotaLateCount * latePenaltyPerTime;

      // 2b. Tiền thưởng Khen thưởng đã duyệt trong tháng (từ Quyết định REWARD)
      const approvedRewards = await prisma.decision.findMany({
        where: {
          employeeId: emp.id,
          type: 'REWARD',
          status: 'APPROVED',
          effectiveDate: { gte: startDate, lte: endDate }
        }
      });
      const rewardBonus = approvedRewards.reduce((sum, dec) => sum + Number(dec.rewardAmount || 0), 0);

      // 2c. Tìm đánh giá hiệu suất KPI trong kỳ để tự động tính Thưởng KPI theo Xếp loại A/B/C/D (không lặp lại phiếu kỳ cũ)
      const empReview = await prisma.performanceReview.findFirst({
        where: {
          employeeId: emp.id,
          status: 'COMPLETED',
          score: { gt: 0 },
          OR: [
            {
              reviewCycle: {
                startDate: { lte: endDate },
                endDate: { gte: startDate }
              }
            },
            {
              createdAt: { gte: startDate, lte: endDate }
            }
          ]
        },
        include: { reviewCycle: true },
        orderBy: { id: 'desc' }
      });

      let autoKpiBonus = 0;
      let kpiGrade = empReview?.finalGrade || null;
      const reviewScore = Number(empReview?.score || 0);

      if (empReview && reviewScore > 0 && empReview.status === 'COMPLETED') {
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

      // 3. Tính tiền làm thêm giờ (Overtime - Điều 98 BLLĐ 2019)
      const approvedOT = await prisma.oTRequest.findMany({
        where: {
          employeeId: emp.id,
          date: { gte: startDate, lte: endDate },
          status: 'APPROVED'
        }
      });

      const hourlyRate = appliedMonthSalary / standardDays / 8;
      let otPay = 0;
      let taxExemptOT = 0;
      let totalOTHours = 0;

      for (const ot of approvedOT) {
        const hours = Number(ot.actualHours || ot.requestHours || 0);
        if (hours <= 0) continue;
        totalOTHours += hours;

        const otDate = new Date(ot.date);
        const dateStr = otDate.toISOString().split('T')[0];
        const dayOfWeek = otDate.getDay();

        let multiplier = (otRateNormalPct || 150) / 100;
        if (holidayDates.has(dateStr)) {
          multiplier = (otRateHolidayPct || 300) / 100;
        } else if (dayOfWeek === 0 || dayOfWeek === 6) {
          multiplier = (otRateWeekendPct || 200) / 100;
        }

        const payForThisOT = hours * hourlyRate * multiplier;
        otPay += payForThisOT;
        taxExemptOT += hours * hourlyRate * (multiplier - 1.0);
      }

      // 4. Trích đóng BHXH, BHYT, BHTN (chỉ trích với Hợp đồng chính thức, đủ số tháng chính thức theo cấu hình & nghỉ không lương < 14 ngày)
      let insuranceDeduction = 0;
      let insuranceBaseSalary = 0;
      const unpaidAbsentDays = Math.max(0, standardDays - totalWorkingDays);
      let isEligibleByOfficialTenure = officialInsuranceDelayMonths <= 0;
      if (isOfficialContract && !isEligibleByOfficialTenure) {
        let officialStart: Date | null = emp.officialJoinDate ? new Date(emp.officialJoinDate) : null;
        if (!officialStart) {
          const earliestOfficialContract = await prisma.contract.findFirst({
            where: {
              employeeId: emp.id,
              contractType: { in: ['OFFICIAL_1Y', 'INDEFINITE'] }
            },
            orderBy: { startDate: 'asc' },
            select: { startDate: true }
          });
          if (earliestOfficialContract?.startDate) {
            officialStart = new Date(earliestOfficialContract.startDate);
          }
        }
        if (officialStart && !Number.isNaN(officialStart.getTime())) {
          const rawOfficialMonths =
            (numYear - officialStart.getFullYear()) * 12 +
            (numMonth - (officialStart.getMonth() + 1)) -
            (officialStart.getDate() > 15 ? 1 : 0);
          isEligibleByOfficialTenure = rawOfficialMonths >= officialInsuranceDelayMonths;
        }
      }

      if (isOfficialContract && isEligibleByOfficialTenure && contractInsuranceSalary > 0 && unpaidAbsentDays < 14) {
        insuranceBaseSalary = Math.min(contractInsuranceSalary, maxInsuranceSalary || 46800000);
        insuranceDeduction = Math.round(insuranceBaseSalary * ((insuranceRatePercent || 10.5) / 100));
      }

      // 5. Lưu bản ghi Payslip và PayslipDetails (Kèm LLA_META 16 cột chuẩn Công ty TNHH LLA)
      await prisma.$transaction(async (tx) => {
        const existing = await tx.payslip.findFirst({
          where: { employeeId: emp.id, payrollPeriodId: period.id },
          include: { details: true }
        });

        // Nếu Kế toán / HR đã từng chỉnh tay dòng này (isManualAdjusted), giữ lại các ô phụ cấp/ứng lương/phạt đã nhập
        const prevLla = existing ? extractLlaPayslipData(existing, standardDays) : null;
        const preserveManual = Boolean(prevLla?.isManualAdjusted);

        const finalWorkingDays = preserveManual ? prevLla!.actualWorkingDays : totalWorkingDays;
        const finalAppliedSalary = preserveManual ? prevLla!.appliedMonthSalary : appliedMonthSalary;
        const salaryByDays = preserveManual
          ? (standardDays > 0 ? Math.round((finalAppliedSalary / standardDays) * finalWorkingDays) : 0)
          : computedSalaryByDays;

        const ctpAndCommission = preserveManual ? prevLla!.ctpAndCommission : autoKpiBonus;
        const fixedAllowance = preserveManual ? prevLla!.fixedAllowance : (totalWorkingDays > 0 ? fixedAllowanceDefault : 0);
        const otAndBonus = preserveManual ? prevLla!.otAndBonus : Math.round(otPay + rewardBonus);
        const finalInsBase = preserveManual ? prevLla!.insuranceBaseSalary : insuranceBaseSalary;
        const finalInsDed = preserveManual ? prevLla!.insuranceDeduction : insuranceDeduction;

        // Cột M: Công ty thanh toán = Tổng lương theo công (F) + CTP/Hoa hồng (G) + Điện thoại/Xăng/Ăn trưa (H-I) + OT/Thưởng (J) - Trừ BH (L)
        const companyPayout = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus - finalInsDed;

        const advanceAmount = preserveManual ? prevLla!.advanceAmount : 0;
        const latePenaltyAmount = preserveManual ? prevLla!.latePenaltyAmount : autoLatePenalty;
        const unionFee = preserveManual ? prevLla!.unionFee : defaultUnionFee;

        // Thuế TNCN (nếu thu nhập vượt mức giảm trừ gia cảnh 11tr + NPT, miễn thuế ăn trưa tối đa 730k)
        const grossSalary = salaryByDays + ctpAndCommission + fixedAllowance + otAndBonus;
        const numDependents = emp.relatives.length;
        const totalRelief = personalDeduction + numDependents * dependentDeductionRate;
        const lunchExempt = Math.min(fixedAllowance, 730000);
        const taxableIncome = Math.max(0, (grossSalary - taxExemptOT - lunchExempt) - finalInsDed - totalRelief);
        const taxDeduction = Math.round(calculatePIT(taxableIncome));

        // Cột Q: Thực nhận = Công ty thanh toán (M) - Ứng lương (N) - Phạt đi muộn (O) - Quỹ Công đoàn (P) - Thuế TNCN
        const netSalary = Math.max(0, companyPayout - advanceAmount - latePenaltyAmount - unionFee - taxDeduction);

        const llaMeta = {
          contractType: effectiveContractType || latestOverlapContract.contractType,
          stageCode,
          stageLabel,
          internMonthIndex,
          isSplitPeriod,
          splitSegments,
          probationPercent: appliedProbationPct,
          baseSalary,
          appliedMonthSalary: finalAppliedSalary,
          standardWorkingDays: standardDays,
          actualWorkingDays: finalWorkingDays,
          salaryByDays,
          ctpAndCommission,
          kpiScore: reviewScore > 0 ? reviewScore : null,
          kpiGrade: empReview && (reviewScore > 0 || empReview.status === 'COMPLETED') ? kpiGrade : null,
          kpiBonus: autoKpiBonus,
          fixedAllowance,
          otAndBonus,
          insuranceBaseSalary: finalInsBase,
          insuranceDeduction: finalInsDed,
          companyPayout,
          advanceAmount,
          latePenaltyAmount,
          unionFee,
          taxDeduction,
          netSalary,
          isManualAdjusted: preserveManual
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
              baseSalary,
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
              baseSalary,
              actualWorkingDays: finalWorkingDays,
              grossSalary,
              insuranceDeduction: finalInsDed,
              taxDeduction,
              netSalary
            }
          });
        }

        // Tạo các dòng PayslipDetail để nhân viên xem minh bạch từng khoản + LLA_META
        const detailsToCreate = [
          {
            type: 'LLA_META',
            amount: netSalary,
            description: JSON.stringify(llaMeta)
          },
          ...(isSplitPeriod && !preserveManual
            ? splitSegments.map(seg => ({
                type: 'EARNING',
                amount: seg.salaryByDays,
                description: `Lương theo công (${seg.fromDate.slice(8, 10)}/${seg.fromDate.slice(5, 7)}→${seg.toDate.slice(8, 10)}/${seg.toDate.slice(5, 7)} • ${seg.stageLabel}): ${seg.workingDays} / ${standardDays} công × ${seg.appliedMonthSalary.toLocaleString('vi-VN')} đ`
              }))
            : [
                {
                  type: 'EARNING',
                  amount: salaryByDays,
                  description: `Tổng lương theo ngày công (${finalWorkingDays} / ${standardDays} công chuẩn × ${finalAppliedSalary.toLocaleString('vi-VN')} đ)`
                }
              ]),
          ...(ctpAndCommission > 0
            ? [{
                type: 'EARNING',
                amount: ctpAndCommission,
                description: autoKpiBonus > 0 && autoKpiBonus === ctpAndCommission && kpiGrade
                  ? `Thưởng hiệu suất KPI (Xếp loại ${kpiGrade} - ${reviewScore} điểm)`
                  : 'CTP + Hoa hồng + Trách nhiệm + Thưởng'
              }]
            : []),
          ...(fixedAllowance > 0
            ? [{ type: 'EARNING', amount: fixedAllowance, description: 'Phụ cấp Điện thoại + Xăng xe + Ăn trưa' }]
            : []),
          ...(otAndBonus > 0
            ? [{ type: 'EARNING', amount: otAndBonus, description: `Lương làm thêm giờ + Thưởng (${totalOTHours.toFixed(1)}h OT)` }]
            : []),
          ...(finalInsDed > 0
            ? [{ type: 'DEDUCTION', amount: finalInsDed, description: `Trừ tiền BHXH (${insuranceRatePercent}% trên mức ${finalInsBase.toLocaleString('vi-VN')} đ)` }]
            : []),
          ...(advanceAmount > 0
            ? [{ type: 'DEDUCTION', amount: advanceAmount, description: 'Trừ khoản Ứng lương trong kỳ' }]
            : []),
          ...(latePenaltyAmount > 0
            ? [{ type: 'DEDUCTION', amount: latePenaltyAmount, description: 'Phạt đi muộn + Phạt khác' }]
            : []),
          ...(unionFee > 0
            ? [{ type: 'DEDUCTION', amount: unionFee, description: 'Đóng Quỹ Công đoàn' }]
            : []),
          ...(taxDeduction > 0
            ? [{ type: 'DEDUCTION', amount: taxDeduction, description: 'Thuế thu nhập cá nhân (TNCN)' }]
            : [])
        ];

        for (const d of detailsToCreate) {
          await tx.payslipDetail.create({
            data: {
              payslipId: payslipRecord.id,
              type: d.type,
              amount: d.amount,
              description: d.description
            }
          });
        }
      });

      generatedCount++;
    }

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
  }
});

// 7. GET: Lấy thông tin trạng thái kỳ lương & lịch công chuẩn động của tháng
router.get('/period/info', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const { month, year } = req.query;
    if (!month || !year) return res.status(400).json({ error: 'Thiếu tháng hoặc năm' });
    const numMonth = Number(month);
    const numYear = Number(year);
    const monthYearStr = `${numMonth}-${numYear}`;

    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);

    let period = await prisma.payrollPeriod.findUnique({
      where: { monthYear: monthYearStr }
    });

    if (period && period.status === 'DRAFT' && period.standardWorkingDays !== Math.round(monthSchedule.standardDays)) {
      period = await prisma.payrollPeriod.update({
        where: { id: period.id },
        data: { standardWorkingDays: Math.round(monthSchedule.standardDays) }
      });
    }

    return res.json({
      ...(period || { monthYear: monthYearStr, status: 'DRAFT' }),
      standardWorkingDays: monthSchedule.standardDays,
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
    if (!month || !year) return res.status(400).json({ error: 'Thiếu tháng hoặc năm' });
    const numMonth = Number(month);
    const numYear = Number(year);
    const monthYearStr = `${numMonth}-${numYear}`;
    const targetStatus = status || 'LOCKED';

    const monthSchedule = await calculateMonthlyStandardDays(numYear, numMonth);

    let period = await prisma.payrollPeriod.findUnique({
      where: { monthYear: monthYearStr }
    });

    if (!period) {
      period = await prisma.payrollPeriod.create({
        data: {
          monthYear: monthYearStr,
          standardWorkingDays: Math.round(monthSchedule.standardDays),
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

export default router;
