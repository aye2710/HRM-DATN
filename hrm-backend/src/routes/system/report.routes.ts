import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { buildHierarchyStats } from '../../utils/hrAnalytics';
import { extractLlaPayslipData } from '../payroll-kpi/payroll.routes';
import { getSettingValue } from './setting.routes';
import { getVnNowParts } from '../../utils/date';

const router = Router();

// Áp dụng xác thực cho toàn bộ phân hệ Báo cáo
router.use(authenticateToken);

const managementOnly = adminOnly;

const parseMonthYear = (monthYear: string): { year: number; month: number } => {
  const parts = String(monthYear || '').split(/[-/]/).map(Number);
  if (parts.length === 2) {
    if (parts[0] > 1000) return { year: parts[0] || 0, month: parts[1] || 0 };
    return { year: parts[1] || 0, month: parts[0] || 0 };
  }
  return { year: 0, month: 0 };
};

// 1. GET /api/reports/overview - Báo cáo tổng hợp đa chiều (HR Analytics & DSS)
router.get('/overview', managementOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const queryMonth = req.query.month ? Number(req.query.month) : null;
    const queryYear = req.query.year ? Number(req.query.year) : null;
    const vnNow = getVnNowParts();
    const hasAttendanceFilter = Boolean(
      queryMonth && queryYear && queryMonth >= 1 && queryMonth <= 12 && queryYear >= 2000
    );
    const filterStartDate = hasAttendanceFilter ? new Date(Date.UTC(queryYear!, queryMonth! - 1, 1)) : null;
    const filterEndDate = hasAttendanceFilter ? new Date(Date.UTC(queryYear!, queryMonth!, 0, 23, 59, 59, 999)) : null;

    // 1. Thống kê quy mô nhân sự đầy đủ trạng thái
    const [
      totalEmployees,
      activeEmployees,
      officialEmployees,
      probationEmployees,
      internshipEmployees,
      onboardingEmployees,
      resignedEmployees
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: { not: 'RESIGNED' } } }),
      prisma.employee.count({ where: { status: 'ACTIVE' } }),
      prisma.employee.count({ where: { status: 'PROBATION' } }),
      prisma.employee.count({ where: { status: 'INTERNSHIP' } }),
      prisma.employee.count({ where: { status: 'ONBOARDING' } }),
      prisma.employee.count({ where: { status: 'RESIGNED' } })
    ]);

    // 2. Cơ cấu phòng ban & Định biên (Quota vs Actual) - Loại trừ node gốc Công ty mẹ LLA
    const departments = await prisma.department.findMany({
      where: { code: { not: 'LLA' } },
      include: {
        _count: {
          select: { employees: { where: { status: { not: 'RESIGNED' } } } }
        }
      },
      orderBy: { name: 'asc' }
    });

    const departmentStats = departments.map(d => {
      const actual = d._count.employees;
      const quota = (d as any).quota ?? 15;
      const fillRate = quota > 0 ? Math.round((actual / quota) * 100) : 100;
      const shortage = Math.max(0, quota - actual);
      return {
        id: d.id,
        name: d.name,
        code: d.code,
        actual,
        quota,
        fillRate,
        shortage,
        status: actual > quota ? 'OVER_QUOTA' : actual === quota ? 'FULL' : 'OPEN'
      };
    });

    const criticalShortages = departmentStats
      .filter(d => d.shortage > 0)
      .sort((a, b) => b.shortage - a.shortage)
      .slice(0, 3);

    // 3. Cơ cấu giới tính
    const genderCounts = await prisma.employee.groupBy({
      by: ['gender'],
      _count: { id: true },
      where: { status: { not: 'RESIGNED' } }
    });
    const genderStats = { MALE: 0, FEMALE: 0, OTHER: 0 };
    genderCounts.forEach(g => {
      if (g.gender === 'MALE') genderStats.MALE = g._count.id;
      else if (g.gender === 'FEMALE') genderStats.FEMALE = g._count.id;
      else genderStats.OTHER += g._count.id;
    });

    // 4. Cơ cấu Hợp đồng Lao động & Hợp đồng sắp hết hạn (theo tham số động CONTRACT_EXPIRY_WARN_DAYS, không cắt take: 10)
    const rawWarnDays = Number(await getSettingValue('CONTRACT_EXPIRY_WARN_DAYS', 30));
    const contractExpiryWarnDays = Number.isFinite(rawWarnDays) && rawWarnDays >= 1 ? Math.round(rawWarnDays) : 30;
    const todayUtc = vnNow.utcDate;
    const inWarnDaysUtc = new Date(todayUtc.getTime() + contractExpiryWarnDays * 24 * 60 * 60 * 1000);
    inWarnDaysUtc.setUTCHours(23, 59, 59, 999);

    const [contractTypes, expiringContractsRaw, totalOnboardingTasks, completedOnboardingTasks] = await Promise.all([
      prisma.contract.groupBy({
        by: ['contractType'],
        _count: { id: true },
        where: { status: 'ACTIVE', employee: { status: { not: 'RESIGNED' } } }
      }),
      prisma.contract.findMany({
        where: {
          status: 'ACTIVE',
          endDate: { not: null, gte: todayUtc, lte: inWarnDaysUtc },
          employee: { status: { not: 'RESIGNED' } }
        },
        include: {
          employee: {
            select: {
              code: true,
              fullName: true,
              department: { select: { name: true } }
            }
          }
        },
        orderBy: { endDate: 'asc' }
      }),
      prisma.onboardingTask.count({
        where: {
          category: { not: { startsWith: 'OFFBOARDING_' } },
          employee: { status: { not: 'RESIGNED' } }
        }
      }),
      prisma.onboardingTask.count({
        where: {
          isCompleted: true,
          category: { not: { startsWith: 'OFFBOARDING_' } },
          employee: { status: { not: 'RESIGNED' } }
        }
      })
    ]);
    const expiringContractsTotal = expiringContractsRaw.length;

    const contractStats = contractTypes.map(c => ({
      type: c.contractType,
      count: c._count.id
    }));

    const expiringContracts = expiringContractsRaw.map(c => ({
      id: c.id,
      contractNumber: c.contractNumber,
      contractType: c.contractType,
      endDate: c.endDate,
      employeeCode: c.employee?.code || '',
      employeeName: c.employee?.fullName || '',
      departmentName: c.employee?.department?.name || ''
    }));

    // 5. Thâm niên công tác & Cấp bậc
    const allEmployees = await prisma.employee.findMany({
      where: { status: { not: 'RESIGNED' } },
      select: { joinDate: true, position: { select: { level: true, title: true } } }
    });
    const now = new Date();
    let under1Year = 0, from1To3Years = 0, over3Years = 0;

    allEmployees.forEach(e => {
      const join = e.joinDate ? new Date(e.joinDate) : now;
      const years = (now.getTime() - join.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      if (years < 1) under1Year++;
      else if (years <= 3) from1To3Years++;
      else over3Years++;
    });

    const hierarchyStats = buildHierarchyStats(allEmployees).map(item => ({
      level: item.level,
      label: item.label,
      count: item.count,
      percent: item.percent
    }));

    const seniorityStats = [
      { label: 'Dưới 1 năm (Mới gia nhập)', count: under1Year, percent: allEmployees.length > 0 ? Math.round((under1Year / allEmployees.length) * 100) : 0 },
      { label: '1 - 3 năm (Lực lượng nòng cốt)', count: from1To3Years, percent: allEmployees.length > 0 ? Math.round((from1To3Years / allEmployees.length) * 100) : 0 },
      { label: 'Trên 3 năm (Gắn bó lâu dài)', count: over3Years, percent: allEmployees.length > 0 ? Math.round((over3Years / allEmployees.length) * 100) : 0 }
    ];

    // 6. Xu hướng & Tổng hợp Quỹ lương theo từng kỳ (Sắp xếp đúng theo năm-tháng số học, bóc tách chuẩn LLA)
    const allPeriods = await prisma.payrollPeriod.findMany({
      include: {
        payslips: {
          include: { details: true }
        }
      }
    });

    const summarizePeriod = (p: any) => {
      let totalBase = 0;
      let totalSalaryByDays = 0;
      let totalAllowancesAndBonus = 0;
      let totalGross = 0;
      let totalBhxh = 0;
      let totalBhyt = 0;
      let totalBhtn = 0;
      let totalInsurance = 0;
      let totalCompanyPayout = 0;
      let totalAdvance = 0;
      let totalUnionFee = 0;
      let totalLatePenalty = 0;
      let totalNet = 0;
      let splitEmployeesCount = 0;

      for (const ps of p.payslips) {
        const lla = extractLlaPayslipData(ps, p.standardWorkingDays || 26);
        const gross = Math.max(0, Number(lla.salaryByDays || 0) + Number(lla.ctpAndCommission || 0) + Number(lla.fixedAllowance || 0) + Number(lla.otAndBonus || 0));
        totalBase += Math.max(0, Number(lla.baseSalary || 0));
        totalSalaryByDays += Math.max(0, Number(lla.salaryByDays || 0));
        totalAllowancesAndBonus += Math.max(0, Number(lla.ctpAndCommission || 0) + Number(lla.fixedAllowance || 0) + Number(lla.otAndBonus || 0));
        totalGross += gross;
        totalBhxh += Math.max(0, Number(lla.bhxhDeduction || 0));
        totalBhyt += Math.max(0, Number(lla.bhytDeduction || 0));
        totalBhtn += Math.max(0, Number(lla.bhtnDeduction || 0));
        totalInsurance += Math.max(0, Number(lla.insuranceDeduction || 0));
        totalCompanyPayout += Math.max(0, Number(lla.companyPayout || 0));
        totalAdvance += Math.max(0, Number(lla.advanceAmount || 0));
        totalUnionFee += Math.max(0, Number(lla.unionFee || 0));
        totalLatePenalty += Math.max(0, Number(lla.latePenaltyAmount || 0));
        totalNet += Math.max(0, Number(lla.netSalary || 0));
        if (lla.isSplitPeriod) splitEmployeesCount++;
      }

      const totalDeductions = totalInsurance + totalAdvance + totalUnionFee;

      return {
        id: p.id,
        monthYear: p.monthYear,
        name: `Tháng ${p.monthYear}`,
        employees: p.payslips.length,
        splitEmployeesCount,
        totalBase,
        totalSalaryByDays,
        totalAllowancesAndBonus,
        totalGross,
        totalBhxh,
        totalBhyt,
        totalBhtn,
        totalInsurance,
        totalCompanyPayout,
        totalAdvance,
        totalUnionFee,
        totalLatePenalty,
        totalDeductions,
        totalNet,
        status: p.status
      };
    };

    const allSummariesDesc = [...allPeriods]
      .sort((a, b) => {
        const pa = parseMonthYear(a.monthYear);
        const pb = parseMonthYear(b.monthYear);
        return pb.year - pa.year || pb.month - pa.month;
      })
      .map(summarizePeriod);

    const payrollTrends = allSummariesDesc.slice(0, 6).reverse();
    const availablePayrollPeriods = allSummariesDesc.map(p => ({
      id: p.id,
      monthYear: p.monthYear,
      name: p.name,
      status: p.status,
      employees: p.employees,
      hasWorkData: p.totalSalaryByDays > 0
    }));

    const requestedPayrollPeriod = req.query.payrollPeriod ? String(req.query.payrollPeriod).trim() : '';
    let selectedPayroll: any = null;

    if (requestedPayrollPeriod === 'ALL' && allSummariesDesc.length > 0) {
      selectedPayroll = allSummariesDesc.reduce(
        (acc, p) => ({
          id: 'ALL',
          monthYear: 'ALL',
          name: `Lũy kế ${allSummariesDesc.length} kỳ lương`,
          employees: acc.employees + p.employees,
          splitEmployeesCount: acc.splitEmployeesCount + p.splitEmployeesCount,
          totalBase: acc.totalBase + p.totalBase,
          totalSalaryByDays: acc.totalSalaryByDays + p.totalSalaryByDays,
          totalAllowancesAndBonus: acc.totalAllowancesAndBonus + p.totalAllowancesAndBonus,
          totalGross: acc.totalGross + p.totalGross,
          totalBhxh: acc.totalBhxh + p.totalBhxh,
          totalBhyt: acc.totalBhyt + p.totalBhyt,
          totalBhtn: acc.totalBhtn + p.totalBhtn,
          totalInsurance: acc.totalInsurance + p.totalInsurance,
          totalCompanyPayout: acc.totalCompanyPayout + p.totalCompanyPayout,
          totalAdvance: acc.totalAdvance + p.totalAdvance,
          totalUnionFee: acc.totalUnionFee + p.totalUnionFee,
          totalLatePenalty: acc.totalLatePenalty + p.totalLatePenalty,
          totalDeductions: acc.totalDeductions + p.totalDeductions,
          totalNet: acc.totalNet + p.totalNet,
          status: 'ALL',
          isCumulative: true
        }),
        {
          id: 'ALL',
          monthYear: 'ALL',
          name: `Lũy kế ${allSummariesDesc.length} kỳ lương`,
          employees: 0,
          splitEmployeesCount: 0,
          totalBase: 0,
          totalSalaryByDays: 0,
          totalAllowancesAndBonus: 0,
          totalGross: 0,
          totalBhxh: 0,
          totalBhyt: 0,
          totalBhtn: 0,
          totalInsurance: 0,
          totalCompanyPayout: 0,
          totalAdvance: 0,
          totalUnionFee: 0,
          totalLatePenalty: 0,
          totalDeductions: 0,
          totalNet: 0,
          status: 'ALL',
          isCumulative: true
        }
      );
    } else if (requestedPayrollPeriod) {
      selectedPayroll = allSummariesDesc.find(
        p => p.monthYear === requestedPayrollPeriod || p.id === requestedPayrollPeriod
      ) || null;
    }

    if (!selectedPayroll && allSummariesDesc.length > 0) {
      // Mặc định ưu tiên kỳ gần nhất đã có số liệu công thực tế hoặc đã khóa sổ; nếu không có mới lấy kỳ mới nhất
      selectedPayroll =
        allSummariesDesc.find(p => p.status === 'LOCKED' && p.totalSalaryByDays > 0) ||
        allSummariesDesc.find(p => p.totalSalaryByDays > 0) ||
        allSummariesDesc.find(p => p.status === 'LOCKED') ||
        allSummariesDesc[0];
    }

    // 7. Bóc tách thành phần chi phí lương cho kỳ đang chọn (chuẩn LLA: bỏ Thuế TNCN, tách 3 quỹ BH + Công đoàn, Cột O không trừ)
    const latestBaseSum = selectedPayroll ? selectedPayroll.totalBase : 0;
    const latestGrossSum = selectedPayroll ? selectedPayroll.totalGross : 0;
    const latestNetSum = selectedPayroll ? selectedPayroll.totalNet : 0;
    const latestDeductionSum = selectedPayroll ? selectedPayroll.totalDeductions : 0;

    // 8. Tuyển dụng theo phễu (Recruitment Funnel: đếm cả hồ sơ đã qua vòng phỏng vấn/offer dù sau đó bị từ chối)
    const [
      totalJobPostings,
      openJobPostings,
      openTargetAgg,
      totalCandidates,
      hiredCandidates,
      rejectedCandidates,
      screeningReachedCount,
      interviewReachedCount,
      offeredReachedCount,
      totalInterviews,
      offersByStatus
    ] = await Promise.all([
      prisma.jobPosting.count(),
      prisma.jobPosting.count({ where: { status: 'PUBLISHED' } }),
      prisma.jobPosting.aggregate({ where: { status: 'PUBLISHED' }, _sum: { amount: true } }),
      prisma.candidate.count(),
      prisma.candidate.count({ where: { status: 'HIRED' } }),
      prisma.candidate.count({ where: { status: 'REJECTED' } }),
      prisma.candidate.count({
        where: {
          OR: [
            { status: { in: ['SCREENING', 'INTERVIEWING', 'OFFERING', 'HIRED'] } },
            { interviews: { some: {} } },
            { offer: { isNot: null } }
          ]
        }
      }),
      prisma.candidate.count({
        where: {
          OR: [
            { status: { in: ['INTERVIEWING', 'OFFERING', 'HIRED'] } },
            { interviews: { some: {} } },
            { offer: { isNot: null } }
          ]
        }
      }),
      prisma.candidate.count({
        where: {
          OR: [
            { status: { in: ['OFFERING', 'HIRED'] } },
            { offer: { isNot: null } }
          ]
        }
      }),
      prisma.interviewRound.count(),
      prisma.jobOffer.groupBy({ by: ['status'], _count: { _all: true } })
    ]);

    const screeningCount = screeningReachedCount;
    const interviewCount = interviewReachedCount;
    const offeredCount = offeredReachedCount;
    const offerStatusMap = new Map(offersByStatus.map(o => [o.status, o._count._all]));
    const totalOffers = offersByStatus.reduce((s, o) => s + o._count._all, 0);
    const acceptedOffers = offerStatusMap.get('ACCEPTED') || 0;

    const funnelStats = {
      applied: totalCandidates,
      screening: screeningCount,
      interview: interviewCount,
      offered: offeredCount,
      hired: hiredCandidates,
      rejected: rejectedCandidates
    };

    // Quyết định nhân sự (theo loại, trạng thái và tổng tiền thưởng)
    const [totalDecisions, decisionsByType, decisionsByStatus, rewardAgg] = await Promise.all([
      prisma.decision.count(),
      prisma.decision.groupBy({ by: ['type'], _count: { _all: true } }),
      prisma.decision.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.decision.aggregate({ where: { type: 'REWARD', status: 'APPROVED' }, _sum: { rewardAmount: true } })
    ]);
    const decisionStatusMap = new Map(decisionsByStatus.map(d => [d.status, d._count._all]));
    const approvedDecisionsCount = decisionStatusMap.get('APPROVED') || 0;
    const pendingDecisionsCount = (decisionStatusMap.get('PENDING') || 0) + (decisionStatusMap.get('DRAFT') || 0);
    const totalApprovedRewardAmount = Number(rewardAgg._sum.rewardAmount || 0);

    // 9. Thống kê Tài sản & Phân bổ theo Phòng ban, Chủng loại & Trạng thái (hỗ trợ cả bản ghi combo cũ assetId: null)
    const [totalAssets, availableAssets, assignedAssets, maintenanceAssets, assetValueAgg, assetCatStatusRows, assignedAssetsList, activeComboAssignments] = await Promise.all([
      prisma.asset.count({ where: { isDeleted: false } }),
      prisma.asset.count({ where: { status: 'AVAILABLE', isDeleted: false } }),
      prisma.asset.count({ where: { status: 'ASSIGNED', isDeleted: false } }),
      prisma.asset.count({ where: { status: 'MAINTENANCE', isDeleted: false } }),
      prisma.asset.aggregate({ where: { isDeleted: false }, _sum: { price: true } }),
      prisma.asset.groupBy({
        by: ['category', 'status'],
        _count: { _all: true },
        _sum: { price: true },
        where: { isDeleted: false }
      }),
      prisma.asset.findMany({
        where: { status: 'ASSIGNED', isDeleted: false },
        select: {
          id: true,
          code: true,
          serialNumber: true,
          price: true,
          assignments: {
            where: { status: 'ACTIVE' },
            include: {
              employee: { select: { department: { select: { name: true, code: true } } } }
            },
            take: 1
          }
        }
      }),
      prisma.assetAssignment.findMany({
        where: { status: 'ACTIVE', itemsJson: { not: null } },
        select: {
          itemsJson: true,
          employee: { select: { department: { select: { name: true, code: true } } } }
        }
      })
    ]);
    const totalAssetValue = Number(assetValueAgg._sum.price || 0);

    let availableValue = 0;
    let assignedValue = 0;
    let maintenanceValue = 0;
    let disposedOrLostAssets = 0;
    const catMap: Record<string, {
      category: string;
      count: number;
      totalValue: number;
      availableCount: number;
      assignedCount: number;
      maintenanceCount: number;
    }> = {};

    for (const row of assetCatStatusRows) {
      const cnt = row._count._all;
      const val = Number(row._sum.price || 0);
      if (row.status === 'AVAILABLE') availableValue += val;
      else if (row.status === 'ASSIGNED') assignedValue += val;
      else if (row.status === 'MAINTENANCE') maintenanceValue += val;
      else if (row.status === 'DISPOSED' || row.status === 'LOST') disposedOrLostAssets += cnt;

      if (!catMap[row.category]) {
        catMap[row.category] = {
          category: row.category,
          count: 0,
          totalValue: 0,
          availableCount: 0,
          assignedCount: 0,
          maintenanceCount: 0
        };
      }
      catMap[row.category].count += cnt;
      catMap[row.category].totalValue += val;
      if (row.status === 'AVAILABLE') catMap[row.category].availableCount += cnt;
      else if (row.status === 'ASSIGNED') catMap[row.category].assignedCount += cnt;
      else if (row.status === 'MAINTENANCE') catMap[row.category].maintenanceCount += cnt;
    }
    const assetCategoryDetails = Object.values(catMap).sort((a, b) => b.totalValue - a.totalValue || b.count - a.count);

    const parsedActiveCombos = activeComboAssignments.map(cb => {
      let parsedItems: any[] = [];
      try {
        const raw = JSON.parse(cb.itemsJson || '[]');
        if (Array.isArray(raw)) parsedItems = raw;
      } catch {}
      return { deptName: cb.employee?.department?.name || 'Văn phòng hành chính', items: parsedItems };
    });

    const deptAssetMap: Record<string, { name: string; count: number; totalValue: number }> = {};
    for (const asset of assignedAssetsList) {
      let deptName = asset.assignments?.[0]?.employee?.department?.name || '';
      if (!deptName) {
        const matchedCombo = parsedActiveCombos.find(cb =>
          cb.items.some((it: any) =>
            it?.assetId === asset.id ||
            (Array.isArray(it?.assetIds) && it.assetIds.includes(asset.id)) ||
            (it?.code && String(it.code).trim().toUpperCase() === String(asset.code).trim().toUpperCase()) ||
            (it?.serial && (
              String(it.serial).includes(asset.code) ||
              (asset.serialNumber && String(it.serial).includes(asset.serialNumber))
            ))
          )
        );
        deptName = matchedCombo?.deptName || 'Văn phòng hành chính';
      }
      if (!deptAssetMap[deptName]) {
        deptAssetMap[deptName] = { name: deptName, count: 0, totalValue: 0 };
      }
      deptAssetMap[deptName].count++;
      deptAssetMap[deptName].totalValue += Number(asset.price || 0);
    }
    const deptAssets = Object.values(deptAssetMap).sort((a, b) => b.totalValue - a.totalValue);

    // 10. Chuyên cần, Nghỉ phép, Tăng ca & Giải trình công (Hỗ trợ lọc theo tháng/năm)
    const attendanceDateWhere = hasAttendanceFilter ? { date: { gte: filterStartDate!, lte: filterEndDate! } } : {};
    const leaveDateWhere = hasAttendanceFilter ? { startDate: { lte: filterEndDate! }, endDate: { gte: filterStartDate! } } : {};
    const leaveBalanceYear = queryYear || vnNow.year;

    const [
      totalAttendances,
      normalAttendances,
      lateAttendances,
      earlyAttendances,
      absentAttendances,
      onLeaveAttendances,
      holidayAttendances,
      workingDaysAgg,
      approvedLeaves,
      pendingLeaves,
      rejectedLeaves,
      paidLeaves,
      unpaidLeaves,
      leaveBalanceAgg,
      approvedOtRows,
      pendingOtRequests,
      approvedOtRequests,
      rejectedOtRequests,
      pendingAdjustments,
      approvedAdjustments,
      rejectedAdjustments
    ] = await Promise.all([
      prisma.attendance.count({ where: attendanceDateWhere }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'NORMAL' } }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'LATE' } }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'EARLY_LEAVE' } }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'ABSENT' } }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'ON_LEAVE' } }),
      prisma.attendance.count({ where: { ...attendanceDateWhere, status: 'HOLIDAY' } }),
      prisma.attendance.aggregate({ where: attendanceDateWhere, _sum: { workingDay: true } }),
      prisma.leaveRequest.count({ where: { ...leaveDateWhere, status: 'APPROVED' } }),
      prisma.leaveRequest.count({ where: { ...leaveDateWhere, status: 'PENDING' } }),
      prisma.leaveRequest.count({ where: { ...leaveDateWhere, status: 'REJECTED' } }),
      prisma.leaveRequest.count({ where: { ...leaveDateWhere, leaveType: 'PAID', status: 'APPROVED' } }),
      prisma.leaveRequest.count({ where: { ...leaveDateWhere, leaveType: 'UNPAID', status: 'APPROVED' } }),
      prisma.leaveBalance.aggregate({
        where: { year: leaveBalanceYear, employee: { status: { not: 'RESIGNED' } } },
        _sum: { totalDays: true, usedDays: true, carryForwardDays: true, carryForwardUsed: true }
      }),
      prisma.oTRequest.findMany({
        where: { ...attendanceDateWhere, status: 'APPROVED' },
        select: { actualHours: true, requestHours: true }
      }),
      prisma.oTRequest.count({ where: { ...attendanceDateWhere, status: 'PENDING' } }),
      prisma.oTRequest.count({ where: { ...attendanceDateWhere, status: 'APPROVED' } }),
      prisma.oTRequest.count({ where: { ...attendanceDateWhere, status: 'REJECTED' } }),
      prisma.attendanceAdjustment.count({ where: { ...attendanceDateWhere, status: 'PENDING' } }),
      prisma.attendanceAdjustment.count({ where: { ...attendanceDateWhere, status: 'APPROVED' } }),
      prisma.attendanceAdjustment.count({ where: { ...attendanceDateWhere, status: 'REJECTED' } })
    ]);
    const totalOtHours = Number(
      approvedOtRows
        .reduce((sum, ot) => {
          const actual = Number(ot.actualHours ?? 0);
          return sum + Math.max(0, actual > 0 ? actual : Number(ot.requestHours ?? 0));
        }, 0)
        .toFixed(1)
    );
    const totalWorkingDaysRecorded = Number(Number(workingDaysAgg._sum.workingDay || 0).toFixed(1));
    const workStatusTotal = normalAttendances + lateAttendances + earlyAttendances + absentAttendances;
    const punctualityRate = workStatusTotal > 0 ? Math.round((normalAttendances / workStatusTotal) * 100) : 0;
    const totalLeaveDaysGranted = Number(leaveBalanceAgg._sum.totalDays || 0) + Number(leaveBalanceAgg._sum.carryForwardDays || 0);
    const totalLeaveDaysUsed = Number(leaveBalanceAgg._sum.usedDays || 0) + Number(leaveBalanceAgg._sum.carryForwardUsed || 0);

    // 11. Đánh giá KPI & Hiệu suất (kèm ngưỡng động từ SystemSetting, điểm trung bình, theo phòng ban & top nhân sự)
    const [
      allReviews,
      totalKpis,
      completedKpis,
      reviewCyclesCount,
      gradeAMin,
      gradeBMin,
      gradeCMin
    ] = await Promise.all([
      prisma.performanceReview.findMany({
        include: {
          employee: {
            select: {
              code: true,
              fullName: true,
              department: { select: { name: true } }
            }
          },
          reviewCycle: { select: { name: true } }
        },
        orderBy: { score: 'desc' }
      }),
      prisma.kPI.count(),
      prisma.kPI.count({ where: { status: 'COMPLETED' } }),
      prisma.reviewCycle.count(),
      getSettingValue('KPI_RATING_A_MIN', 90),
      getSettingValue('KPI_RATING_B_MIN', 75),
      getSettingValue('KPI_RATING_C_MIN', 60)
    ]);

    const totalReviews = allReviews.length;
    const completedReviewsList = allReviews.filter(r => r.status === 'COMPLETED');
    const completedReviews = completedReviewsList.length;
    let gradeA = 0;
    let gradeB = 0;
    let gradeC = 0;
    let gradeD = 0;
    let scoreSum = 0;
    const deptKpiMap: Record<string, { name: string; count: number; scoreSum: number; gradeACount: number; passCount: number }> = {};

    for (const rv of completedReviewsList) {
      const s = Number(rv.score ?? 0);
      scoreSum += s;
      const g = (rv.finalGrade || '').toUpperCase();
      if (g === 'A') gradeA++;
      else if (g === 'B') gradeB++;
      else if (g === 'C') gradeC++;
      else if (g === 'D') gradeD++;

      const deptName = rv.employee?.department?.name || 'Khác';
      if (!deptKpiMap[deptName]) {
        deptKpiMap[deptName] = { name: deptName, count: 0, scoreSum: 0, gradeACount: 0, passCount: 0 };
      }
      deptKpiMap[deptName].count++;
      deptKpiMap[deptName].scoreSum += s;
      if (g === 'A') deptKpiMap[deptName].gradeACount++;
      if (g === 'A' || g === 'B' || g === 'C') deptKpiMap[deptName].passCount++;
    }

    const avgReviewScore = completedReviews > 0 ? Number((scoreSum / completedReviews).toFixed(1)) : 0;
    const reviewCompletionRate = totalReviews > 0 ? Math.round((completedReviews / totalReviews) * 100) : 0;
    const kpiPassRate = completedReviews > 0 ? Math.round(((gradeA + gradeB + gradeC) / completedReviews) * 100) : 0;
    const kpiCompletionRate = totalKpis > 0 ? Math.round((completedKpis / totalKpis) * 100) : 0;

    const departmentKpis = Object.values(deptKpiMap)
      .map(d => ({
        name: d.name,
        count: d.count,
        avgScore: Number((d.scoreSum / d.count).toFixed(1)),
        gradeACount: d.gradeACount,
        passRate: Math.round((d.passCount / d.count) * 100)
      }))
      .sort((a, b) => b.avgScore - a.avgScore);

    const topPerformers = completedReviewsList.slice(0, 5).map(rv => ({
      id: rv.id,
      employeeCode: rv.employee?.code || '',
      fullName: rv.employee?.fullName || '',
      departmentName: rv.employee?.department?.name || '—',
      cycleName: rv.reviewCycle?.name || '—',
      score: Number(rv.score ?? 0),
      finalGrade: rv.finalGrade || 'D',
      status: rv.status
    }));

    // 12. Tỷ lệ thôi việc
    const turnoverRate = totalEmployees > 0 ? Math.round((resignedEmployees / totalEmployees) * 100) : 0;

    return res.json({
      filter: {
        month: hasAttendanceFilter ? queryMonth : null,
        year: hasAttendanceFilter ? queryYear : null,
        payrollPeriod: selectedPayroll?.monthYear || null
      },
      summary: {
        totalEmployees,
        activeEmployees,
        officialEmployees,
        probationEmployees,
        internshipEmployees,
        onboardingEmployees,
        resignedEmployees,
        totalDepartments: departments.length,
        latestPayrollPeriod: selectedPayroll?.monthYear || null,
        latestPayrollPeriodName: selectedPayroll?.name || null,
        latestPayrollStatus: selectedPayroll?.status || null,
        latestPayrollEmployees: selectedPayroll?.employees || 0,
        latestNetPayroll: latestNetSum,
        latestGrossPayroll: latestGrossSum,
        latestBasePayroll: latestBaseSum,
        latestDeductionPayroll: latestDeductionSum,
        openJobPostings,
        totalCandidates,
        hiredCandidates,
        totalDecisions,
        totalAssets,
        availableAssets,
        assignedAssets,
        maintenanceAssets,
        totalAssetValue,
        approvedLeaves,
        pendingLeaves,
        totalOtHours,
        pendingOtRequests,
        pendingAdjustments,
        turnoverRate,
        punctualityRate,
        expiringContractsCount: expiringContractsTotal,
        contractExpiryWarnDays,
        totalOnboardingTasks,
        completedOnboardingTasks
      },
      departments: departmentStats,
      criticalShortages,
      genderStats,
      contractStats,
      expiringContracts,
      seniorityStats,
      hierarchyStats,
      availablePayrollPeriods,
      allPayrollPeriods: allSummariesDesc,
      selectedPayrollPeriod: selectedPayroll
        ? {
            id: selectedPayroll.id,
            monthYear: selectedPayroll.monthYear,
            name: selectedPayroll.name,
            status: selectedPayroll.status,
            employees: selectedPayroll.employees,
            isCumulative: Boolean(selectedPayroll.isCumulative)
          }
        : null,
      payrollTrends,
      salaryBreakdown: {
        baseSalary: latestBaseSum,
        salaryByDays: selectedPayroll?.totalSalaryByDays || 0,
        allowancesBonus: selectedPayroll?.totalAllowancesAndBonus || 0,
        bhxhDeduction: selectedPayroll?.totalBhxh || 0,
        bhytDeduction: selectedPayroll?.totalBhyt || 0,
        bhtnDeduction: selectedPayroll?.totalBhtn || 0,
        insuranceDeduction: selectedPayroll?.totalInsurance || 0,
        companyPayout: selectedPayroll?.totalCompanyPayout || 0,
        advanceAmount: selectedPayroll?.totalAdvance || 0,
        unionFee: selectedPayroll?.totalUnionFee || 0,
        latePenaltyAmount: selectedPayroll?.totalLatePenalty || 0,
        deductions: latestDeductionSum,
        netPayout: latestNetSum
      },
      assetStats: {
        totalAssets,
        availableAssets,
        assignedAssets,
        maintenanceAssets,
        disposedOrLostAssets,
        totalAssetValue,
        availableValue,
        assignedValue,
        maintenanceValue,
        utilizationRate: totalAssets > 0 ? Math.round((assignedAssets / totalAssets) * 100) : 0,
        categories: assetCategoryDetails,
        deptAllocation: deptAssets
      },
      decisionStats: decisionsByType.map(d => ({ type: d.type, count: d._count._all })),
      decisionSummary: {
        totalDecisions,
        approvedCount: approvedDecisionsCount,
        pendingCount: pendingDecisionsCount,
        totalApprovedRewardAmount
      },
      recruitmentStats: {
        totalJobPostings,
        openJobPostings,
        openTargetHeadcount: Number(openTargetAgg._sum.amount || 0),
        totalCandidates,
        hiredCandidates,
        rejectedCandidates,
        totalInterviews,
        totalOffers,
        acceptedOffers,
        funnel: funnelStats,
        conversionRate: totalCandidates > 0 ? Math.round((hiredCandidates / totalCandidates) * 100) : 0
      },
      attendanceStats: {
        totalRecords: totalAttendances,
        workStatusTotal,
        totalWorkingDaysRecorded,
        punctualityRate,
        normalCount: normalAttendances,
        lateCount: lateAttendances,
        earlyCount: earlyAttendances,
        absentCount: absentAttendances,
        onLeaveCount: onLeaveAttendances,
        holidayCount: holidayAttendances,
        totalOtHours,
        pendingOtRequests,
        approvedOtRequests,
        rejectedOtRequests,
        pendingAdjustments,
        approvedAdjustments,
        rejectedAdjustments,
        approvedLeaves,
        pendingLeaves,
        rejectedLeaves,
        paidLeaves,
        unpaidLeaves,
        leaveBalanceYear,
        totalLeaveDaysGranted,
        totalLeaveDaysUsed
      },
      kpiStats: {
        totalReviews,
        completedReviews,
        pendingReviews: Math.max(0, totalReviews - completedReviews),
        avgReviewScore,
        reviewCompletionRate,
        kpiPassRate,
        reviewCyclesCount,
        gradeA,
        gradeB,
        gradeC,
        gradeD,
        totalKpis,
        completedKpis,
        kpiCompletionRate,
        departmentKpis,
        topPerformers,
        thresholds: {
          gradeAMin: Number(gradeAMin),
          gradeBMin: Number(gradeBMin),
          gradeCMin: Number(gradeCMin)
        }
      }
    });
  } catch (error) {
    console.error('Lỗi API /reports/overview:', error);
    return res.status(500).json({ error: 'Lỗi server khi tổng hợp báo cáo' });
  }
});

export default router;
