import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { getSettingValue } from './setting.routes';
import { getVnNowParts } from '../../utils/date';
import {
  buildHierarchyStats,
  buildMonthlyEmployeeSeries,
  getPeriodBounds
} from '../../utils/hrAnalytics';

const router = Router();
const managementOnly = adminOnly;

// Áp dụng xác thực cho bảng điều khiển
router.use(authenticateToken);

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function numSetting(val: unknown, fallback: number): number {
  if (val === '' || val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function formatShortDate(date: Date | null | undefined): string {
  if (!date) return '—';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '—';
  const vn = getVnNowParts(d);
  return `${String(vn.day).padStart(2, '0')}/${String(vn.month).padStart(2, '0')}`;
}

function daysBetween(fromDate: Date, toDate: Date): number {
  return Math.ceil((toDate.getTime() - fromDate.getTime()) / MS_PER_DAY);
}

function calendarDaysBetweenUtc(fromUtc: Date, targetDate: Date): number {
  const t = new Date(targetDate);
  const tUtc = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate());
  return Math.round((tUtc - fromUtc.getTime()) / MS_PER_DAY);
}

function buildContractBuckets(
  contracts: Array<{
    id: string;
    contractNumber: string | null;
    status: string;
    endDate: Date | null;
    employeeId: string;
    employee: { fullName: string; status: string; department: { name: string } | null } | null;
  }>,
  warnDays: number,
  nowUtc: Date
) {
  let overdueCount = 0;
  let le15Count = 0;
  let d16to45Count = 0;
  let d46to90Count = 0;
  let expiringWithinWarnCount = 0;
  const expiringAlerts: Array<{
    daysLeft: number;
    title: string;
    subtitle: string;
    badgeText: string;
    severity: 'CRITICAL' | 'WARNING';
    ageDays: number;
    route: string;
  }> = [];

  const employeesWithActive = new Set(
    contracts.filter(c => c.status === 'ACTIVE').map(c => c.employeeId)
  );
  const countedExpiredEmpIds = new Set<string>();

  for (const c of contracts) {
    if (c.status === 'TERMINATED' || c.employee?.status === 'RESIGNED') continue;
    if (c.status === 'EXPIRED') {
      if (!employeesWithActive.has(c.employeeId) && !countedExpiredEmpIds.has(c.employeeId)) {
        countedExpiredEmpIds.add(c.employeeId);
        overdueCount++;
      }
      continue;
    }
    if (c.status !== 'ACTIVE' || !c.endDate) continue;

    const daysLeft = calendarDaysBetweenUtc(nowUtc, new Date(c.endDate));
    if (daysLeft < 0) {
      overdueCount++;
      expiringAlerts.push({
        daysLeft,
        title: `HĐLĐ quá hạn (${c.contractNumber || 'Chưa rõ số'})`,
        subtitle: `${c.employee?.fullName || 'Nhân sự'} • ${c.employee?.department?.name || 'Chưa gán phòng ban'}`,
        badgeText: `Quá ${Math.abs(daysLeft)} ngày`,
        severity: 'CRITICAL',
        ageDays: Math.abs(daysLeft),
        route: `/internal/contracts/${c.employeeId}`
      });
      continue;
    }

    if (daysLeft <= warnDays) expiringWithinWarnCount++;
    if (daysLeft <= 15) {
      le15Count++;
      expiringAlerts.push({
        daysLeft,
        title: 'HĐLĐ hết hạn trong 15 ngày',
        subtitle: `${c.employee?.fullName || 'Nhân sự'} • ${c.employee?.department?.name || 'Chưa gán phòng ban'}`,
        badgeText: daysLeft === 0 ? 'Hết hạn hôm nay' : `Còn ${daysLeft} ngày`,
        severity: 'CRITICAL',
        ageDays: Math.max(0, 15 - daysLeft),
        route: `/internal/contracts/${c.employeeId}`
      });
    } else if (daysLeft <= 45) {
      d16to45Count++;
      if (daysLeft <= warnDays) {
        expiringAlerts.push({
          daysLeft,
          title: `HĐLĐ sắp hết hạn (${daysLeft} ngày)`,
          subtitle: `${c.employee?.fullName || 'Nhân sự'} • ${c.employee?.department?.name || 'Chưa gán phòng ban'}`,
          badgeText: `Còn ${daysLeft} ngày`,
          severity: 'WARNING',
          ageDays: Math.max(0, warnDays - daysLeft),
          route: `/internal/contracts/${c.employeeId}`
        });
      }
    } else if (daysLeft <= 90) {
      d46to90Count++;
    }
  }

  expiringAlerts.sort((a, b) => a.daysLeft - b.daysLeft);

  return {
    overdueCount,
    le15Count,
    d16to45Count,
    d46to90Count,
    expiringWithinWarnCount,
    expiringAlerts
  };
}

function buildDataQualityStats(
  activeEmployees: Array<{
    cccd: string | null;
    bankAccount: string | null;
    taxCode: string | null;
    socialInsurance: string | null;
  }>
) {
  const total = activeEmployees.length;
  const missingCccd = activeEmployees.filter(e => !e.cccd || !e.cccd.trim()).length;
  const missingBank = activeEmployees.filter(e => !e.bankAccount || !e.bankAccount.trim()).length;
  const missingTaxOrBhxh = activeEmployees.filter(e => !e.taxCode || !e.socialInsurance).length;
  const completeProfiles = activeEmployees.filter(
    e => Boolean(e.cccd && e.cccd.trim() && e.bankAccount && e.bankAccount.trim() && e.taxCode && e.socialInsurance)
  ).length;
  const completenessPercent = total > 0 ? Math.round((completeProfiles / total) * 100) : 0;

  return {
    total,
    missingCccd,
    missingBank,
    missingTaxOrBhxh,
    completeProfiles,
    completenessPercent
  };
}

function computePayrollCutoffDays(cutoffDay: number, vnNow: ReturnType<typeof getVnNowParts>): number {
  const today = vnNow.day;
  if (today <= cutoffDay) return cutoffDay - today;
  const daysInMonth = new Date(Date.UTC(vnNow.year, vnNow.month, 0)).getUTCDate();
  return (daysInMonth - today) + cutoffDay;
}

function computeExpiringLeaveDays(
  balances: Array<{
    year: number;
    totalDays: unknown;
    usedDays: unknown;
    carryForwardDays?: unknown;
    carryForwardUsed?: unknown;
  }>,
  carryExpiryMmDd: string,
  maxCarryForward: number,
  vnNow: ReturnType<typeof getVnNowParts>
): number {
  const currentYear = vnNow.year;
  const month = vnNow.month;

  // Trước mốc hết hạn bảo lưu (VD: 31/03): tính phép tồn năm cũ chuyển sang năm nay chưa dùng hết
  const [expMonth, expDay] = String(carryExpiryMmDd || '03-31').split('-').map(Number);
  if (expMonth && expDay) {
    const carryExpiryUtc = new Date(Date.UTC(currentYear, expMonth - 1, expDay));
    const daysToCarryExpiry = Math.round((carryExpiryUtc.getTime() - vnNow.utcDate.getTime()) / MS_PER_DAY);
    if (daysToCarryExpiry >= 0 && daysToCarryExpiry <= 30) {
      return Number(
        balances
          .filter(b => b.year === currentYear)
          .reduce((sum, b) => {
            const carryLeft = Math.max(0, Number(b.carryForwardDays || 0) - Number(b.carryForwardUsed || 0));
            return sum + carryLeft;
          }, 0)
          .toFixed(1)
      );
    }
  }

  // Tháng 12: tính số ngày phép năm nay vượt quá hạn mức chuyển tiếp tối đa sẽ hết hạn cuối năm
  if (month === 12) {
    return Number(
      balances
        .filter(b => b.year === currentYear)
        .reduce((sum, b) => {
          const remaining = Math.max(0, Number(b.totalDays) - Number(b.usedDays));
          return sum + Math.max(0, remaining - maxCarryForward);
        }, 0)
        .toFixed(1)
    );
  }

  return 0;
}

// GET /api/dashboard/overview - Dữ liệu thời gian thực đầy đủ cho trang Tổng quan nội bộ
router.get('/overview', managementOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const now = new Date();
    const vnNow = getVnNowParts(now);
    const bounds = getPeriodBounds(req.query.period, req.query.year, req.query.month, now);
    const periodDateStart = bounds.period === 'YEAR'
      ? new Date(Date.UTC(bounds.year, 0, 1))
      : new Date(Date.UTC(bounds.year, bounds.month - 1, 1));
    const periodDateEnd = bounds.period === 'YEAR'
      ? new Date(Date.UTC(bounds.year, 11, 31, 23, 59, 59, 999))
      : new Date(Date.UTC(bounds.year, bounds.month, 0, 23, 59, 59, 999));

    const [
      warnDaysSetting,
      carryExpirySetting,
      maxCarrySetting,
      internDurationSetting,
      onboardingDeadlineSetting
    ] = await Promise.all([
      getSettingValue('CONTRACT_EXPIRY_WARN_DAYS', 30),
      getSettingValue('CARRY_FORWARD_EXPIRY_DATE', '03-31'),
      getSettingValue('MAX_CARRY_FORWARD_DAYS', 5),
      getSettingValue('INTERN_DURATION_MONTHS', 3),
      getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)
    ]);

    const cutoffDay = new Date(Date.UTC(vnNow.year, vnNow.month, 0)).getUTCDate();
    const warnDays = numSetting(warnDaysSetting, 30);
    const maxCarryForward = numSetting(maxCarrySetting, 5);
    const internDurationMonths = Math.max(1, numSetting(internDurationSetting, 3));
    const onboardingDeadlineDays = Math.max(1, numSetting(onboardingDeadlineSetting, 7));

    const [
      allEmployees,
      allContracts,
      pendingLeavesList,
      pendingAdjustmentsList,
      pendingOTList,
      pendingDecisionsList,
      pendingProfileReqs,
      approvedLeavesInPeriod,
      approvedOTInPeriod,
      approvedAdjustmentsInPeriod,
      lateAttendancesInPeriod,
      publishedJobs,
      candidatesInPeriod,
      totalCandidatesAll,
      onboardingTasks,
      offboardingTasks,
      activeResigningAssets,
      leaveBalances,
      payrollPeriods
    ] = await Promise.all([
      prisma.employee.findMany({
        select: {
          id: true,
          code: true,
          fullName: true,
          status: true,
          joinDate: true,
          probationEndDate: true,
          resignationDate: true,
          cccd: true,
          bankAccount: true,
          taxCode: true,
          socialInsurance: true,
          department: { select: { name: true, code: true } },
          position: { select: { level: true, title: true } }
        }
      }),
      prisma.contract.findMany({
        select: {
          id: true,
          employeeId: true,
          contractNumber: true,
          status: true,
          baseSalary: true,
          allowance: true,
          startDate: true,
          endDate: true,
          employee: {
            select: {
              fullName: true,
              status: true,
              department: { select: { name: true } }
            }
          }
        },
        orderBy: { startDate: 'desc' }
      }),
      prisma.leaveRequest.findMany({
        where: { status: 'PENDING' },
        include: { employee: { select: { fullName: true, code: true } } },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.attendanceAdjustment.findMany({
        where: { status: 'PENDING' },
        include: { employee: { select: { fullName: true, code: true } } },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.oTRequest.findMany({
        where: { status: 'PENDING' },
        include: { employee: { select: { fullName: true, code: true } } },
        orderBy: { date: 'desc' }
      }),
      prisma.decision.findMany({
        where: { status: 'PENDING' },
        include: { employee: { select: { fullName: true, code: true } } },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.profileChangeRequest.findMany({
        where: { status: 'PENDING' },
        include: { employee: { select: { fullName: true, code: true } } },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.leaveRequest.count({
        where: { status: 'APPROVED', startDate: { lte: periodDateEnd }, endDate: { gte: periodDateStart } }
      }),
      prisma.oTRequest.count({
        where: { status: 'APPROVED', date: { gte: periodDateStart, lte: periodDateEnd } }
      }),
      prisma.attendanceAdjustment.count({
        where: { status: 'APPROVED', date: { gte: periodDateStart, lte: periodDateEnd } }
      }),
      prisma.attendance.count({
        where: { status: 'LATE', date: { gte: periodDateStart, lte: periodDateEnd } }
      }),
      prisma.jobPosting.findMany({
        where: { status: 'PUBLISHED' },
        include: {
          department: { select: { name: true } },
          _count: { select: { candidates: true } }
        },
        orderBy: { publishDate: 'desc' }
      }),
      prisma.candidate.count({
        where: { createdAt: { gte: bounds.start, lte: bounds.end } }
      }),
      prisma.candidate.count(),
      prisma.onboardingTask.findMany({
        where: {
          NOT: { category: { startsWith: 'OFFBOARDING_' } },
          employee: { status: { not: 'RESIGNED' } }
        },
        select: {
          employeeId: true,
          isCompleted: true,
          employee: {
            select: {
              fullName: true,
              code: true,
              joinDate: true,
              probationEndDate: true,
              department: { select: { code: true } }
            }
          }
        }
      }),
      prisma.onboardingTask.findMany({
        where: {
          category: { startsWith: 'OFFBOARDING_' },
          isCompleted: false,
          employee: { status: { not: 'RESIGNED' } }
        },
        select: {
          employeeId: true,
          employee: {
            select: {
              fullName: true,
              code: true,
              resignationDate: true,
              department: { select: { name: true } }
            }
          }
        }
      }),
      prisma.assetAssignment.findMany({
        where: {
          status: 'ACTIVE',
          OR: [{ assetId: null }, { asset: { isDeleted: false } }],
          employee: {
            OR: [{ status: 'RESIGNED' }, { resignationDate: { lte: vnNow.utcDate } }]
          }
        },
        include: {
          employee: { select: { fullName: true, department: { select: { name: true } }, resignationDate: true } },
          asset: { select: { name: true } }
        }
      }),
      prisma.leaveBalance.findMany({
        where: {
          year: { in: [vnNow.year - 1, vnNow.year] },
          employee: { status: { not: 'RESIGNED' } }
        },
        select: { year: true, totalDays: true, usedDays: true, carryForwardDays: true, carryForwardUsed: true }
      }),
      prisma.payrollPeriod.findMany({
        include: {
          payslips: {
            select: { grossSalary: true, netSalary: true, baseSalary: true }
          }
        }
      })
    ]);

    // 1. Headcount & Turnover
    const activeEmps = allEmployees.filter(e => e.status !== 'RESIGNED');
    const officialCount = activeEmps.filter(e => e.status === 'ACTIVE').length;
    const probationCount = activeEmps.filter(e => e.status === 'PROBATION').length;
    const otherActiveCount = activeEmps.length - officialCount - probationCount;
    const resignedTotal = allEmployees.length - activeEmps.length;

    const joinedInPeriod = allEmployees.filter(
      e => e.joinDate && e.joinDate >= bounds.start && e.joinDate <= bounds.end
    ).length;
    const resignedInPeriod = allEmployees.filter(
      e => e.status === 'RESIGNED' && e.resignationDate && e.resignationDate >= bounds.start && e.resignationDate <= bounds.end
    ).length;

    const turnoverCumulativeRate =
      allEmployees.length > 0 ? Math.round((resignedTotal / allEmployees.length) * 100) : 0;
    const turnoverPeriodRate =
      activeEmps.length + resignedInPeriod > 0
        ? Math.round((resignedInPeriod / (activeEmps.length + resignedInPeriod)) * 100)
        : 0;
    const retentionRate =
      allEmployees.length > 0
        ? Number((((allEmployees.length - resignedTotal) / allEmployees.length) * 100).toFixed(1))
        : 100;

    // 2. Charts (12m growth, hierarchy donut, 6m in/out movement)
    const { series12Months, series6Months, growthPercent } = buildMonthlyEmployeeSeries(allEmployees, bounds.seriesRefDate, 12);
    const hierarchyStats = buildHierarchyStats(activeEmps);

    // 3. Contracts, Payroll & Data quality
    const contractSummary = buildContractBuckets(allContracts, warnDays, vnNow.utcDate);
    const dataQuality = buildDataQualityStats(activeEmps);

    const vnTodayEndUtc = new Date(Date.UTC(vnNow.year, vnNow.month - 1, vnNow.day, 23, 59, 59, 999));
    const activeContractByEmp = new Map<string, (typeof allContracts)[number]>();
    for (const c of allContracts) {
      if (c.status !== 'ACTIVE' || c.employee?.status === 'RESIGNED') continue;
      if (c.endDate && new Date(c.endDate) < vnNow.utcDate) continue;
      if (c.startDate && new Date(c.startDate) > vnTodayEndUtc) continue;
      if (!activeContractByEmp.has(c.employeeId)) {
        activeContractByEmp.set(c.employeeId, c);
      }
    }
    const activeSalaryContracts = Array.from(activeContractByEmp.values());
    const contractMonthlyTotal = activeSalaryContracts.reduce(
      (sum, c) => sum + Number(c.baseSalary || 0) + Number(c.allowance || 0),
      0
    );

    const matchingPayrollPeriods = payrollPeriods.filter(p => {
      const [mStr, yStr] = String(p.monthYear || '').split('-');
      if (Number(yStr) !== bounds.year) return false;
      if (bounds.period === 'YEAR') return true;
      return Number(mStr) === bounds.month;
    });

    const periodGross = matchingPayrollPeriods.reduce(
      (sum, p) => sum + p.payslips.reduce((s, item) => s + Math.max(0, Number(item.grossSalary || 0)), 0),
      0
    );
    const periodNet = matchingPayrollPeriods.reduce(
      (sum, p) => sum + p.payslips.reduce((s, item) => s + Math.max(0, Number(item.netSalary || 0)), 0),
      0
    );
    const payslipCount = matchingPayrollPeriods.reduce((sum, p) => sum + p.payslips.length, 0);
    const hasPayslips = payslipCount > 0;

    const payrollSummary = {
      source: hasPayslips ? 'PAYROLL' : 'CONTRACTS',
      displayAmount: hasPayslips ? periodGross : contractMonthlyTotal,
      subAmount: hasPayslips ? periodNet : contractMonthlyTotal,
      payslipCount,
      activeContractCount: activeSalaryContracts.length
    };

    // 4. Onboarding summary
    const onbMap = new Map<
      string,
      {
        employeeId: string;
        fullName: string;
        code: string;
        deptCode: string;
        total: number;
        completed: number;
        joinDate: Date;
        probationEndDate: Date | null;
      }
    >();
    for (const t of onboardingTasks) {
      const existing = onbMap.get(t.employeeId) || {
        employeeId: t.employeeId,
        fullName: t.employee.fullName,
        code: t.employee.code,
        deptCode: t.employee.department?.code || 'N/A',
        total: 0,
        completed: 0,
        joinDate: t.employee.joinDate,
        probationEndDate: t.employee.probationEndDate
      };
      existing.total += 1;
      if (t.isCompleted) existing.completed += 1;
      onbMap.set(t.employeeId, existing);
    }
    for (const emp of activeEmps.filter(e => e.status === 'ONBOARDING')) {
      if (!onbMap.has(emp.id)) {
        onbMap.set(emp.id, {
          employeeId: emp.id,
          fullName: emp.fullName,
          code: emp.code,
          deptCode: emp.department?.code || 'N/A',
          total: 0,
          completed: 0,
          joinDate: emp.joinDate,
          probationEndDate: emp.probationEndDate
        });
      }
    }
    const onboardingItems = Array.from(onbMap.values())
      .map(item => {
        const dueDate = item.joinDate
          ? new Date(new Date(item.joinDate).getTime() + onboardingDeadlineDays * 24 * 60 * 60 * 1000)
          : item.probationEndDate;
        return {
          ...item,
          checklistDueDate: dueDate,
          percent: item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0,
          dueDateLabel: formatShortDate(dueDate)
        };
      })
      .sort((a, b) => {
        const aDone = a.percent >= 100 ? 1 : 0;
        const bDone = b.percent >= 100 ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return new Date(b.joinDate).getTime() - new Date(a.joinDate).getTime();
      });
    const activeOnboardingCount = onboardingItems.filter(i => i.percent < 100 || i.total === 0).length;
    const overdueOnboardingCount = onboardingItems.filter(
      i => (i.percent < 100 || i.total === 0) && i.checklistDueDate && new Date(i.checklistDueDate) < vnNow.utcDate
    ).length;

    // 5. Real Urgent Alerts
    const urgentAlerts: Array<{
      title: string;
      subtitle: string;
      badgeText: string;
      severity: 'CRITICAL' | 'WARNING' | 'INFO';
      ageDays: number;
      route: string;
    }> = [...contractSummary.expiringAlerts];

    for (const emp of activeEmps.filter(e => e.status === 'PROBATION')) {
      const daysLeft = emp.probationEndDate ? daysBetween(now, new Date(emp.probationEndDate)) : null;
      if (daysLeft === null || daysLeft <= 15) {
        urgentAlerts.push({
          title: daysLeft !== null && daysLeft < 0 ? 'Thử việc đã quá hạn đánh giá' : 'Đánh giá thử việc sắp đến hạn',
          subtitle: `${emp.fullName} • ${emp.department?.name || 'Chưa gán phòng ban'}`,
          badgeText:
            daysLeft === null
              ? 'Chưa đặt hạn'
              : daysLeft < 0
                ? `Trễ ${Math.abs(daysLeft)} ngày`
                : `Còn ${daysLeft} ngày`,
          severity: daysLeft !== null && daysLeft < 0 ? 'CRITICAL' : 'WARNING',
          ageDays: daysLeft !== null && daysLeft < 0 ? Math.abs(daysLeft) : 1,
          route: `/internal/contracts/${emp.id}?action=sign`
        });
      }
    }

    for (const emp of activeEmps.filter(e => e.status === 'INTERNSHIP')) {
      if (!emp.joinDate) continue;
      const expectedInternEnd = new Date(emp.joinDate);
      expectedInternEnd.setMonth(expectedInternEnd.getMonth() + internDurationMonths);
      const daysLeft = daysBetween(now, expectedInternEnd);
      if (daysLeft <= 15) {
        urgentAlerts.push({
          title: daysLeft < 0 ? `Thực tập quá ${internDurationMonths} tháng (Xét lên Thử việc)` : `Sắp hết ${internDurationMonths} tháng Thực tập`,
          subtitle: `${emp.fullName} • ${emp.department?.name || 'Chưa gán phòng ban'}`,
          badgeText: daysLeft < 0 ? `Quá ${Math.abs(daysLeft)} ngày` : `Còn ${daysLeft} ngày`,
          severity: daysLeft < 0 ? 'CRITICAL' : 'WARNING',
          ageDays: daysLeft < 0 ? Math.abs(daysLeft) : 1,
          route: `/internal/contracts/${emp.id}?action=sign`
        });
      }
    }

    for (const asg of activeResigningAssets) {
      urgentAlerts.push({
        title: `Chưa thu hồi tài sản nghỉ việc (${asg.asset?.name || 'Thiết bị'})`,
        subtitle: `${asg.employee?.fullName || 'Nhân sự'} • ${asg.employee?.department?.name || 'Công ty'}`,
        badgeText: 'Cần thu hồi',
        severity: 'CRITICAL',
        ageDays: asg.employee?.resignationDate ? Math.max(1, daysBetween(new Date(asg.employee.resignationDate), now)) : 1,
        route: '/internal/offboarding/checklist'
      });
    }

    const offboardingEmpMap = new Map<string, { fullName: string; dept: string; count: number; resignDate: Date | null }>();
    for (const ot of offboardingTasks) {
      const cur = offboardingEmpMap.get(ot.employeeId) || {
        fullName: ot.employee.fullName,
        dept: ot.employee.department?.name || 'Chưa rõ phòng ban',
        count: 0,
        resignDate: ot.employee.resignationDate
      };
      cur.count += 1;
      offboardingEmpMap.set(ot.employeeId, cur);
    }
    for (const ob of offboardingEmpMap.values()) {
      const overdueDays = ob.resignDate ? Math.max(0, daysBetween(new Date(ob.resignDate), now)) : 0;
      urgentAlerts.push({
        title: `Bàn giao thôi việc chưa hoàn tất (${ob.count} mục)`,
        subtitle: `${ob.fullName} • ${ob.dept}`,
        badgeText: overdueDays > 0 ? `Quá ${overdueDays} ngày` : 'Đang bàn giao',
        severity: overdueDays > 0 ? 'CRITICAL' : 'WARNING',
        ageDays: overdueDays || 1,
        route: '/internal/offboarding/checklist'
      });
    }

    const incompleteMissingCount = Math.max(dataQuality.missingBank, dataQuality.missingCccd, dataQuality.missingTaxOrBhxh);
    if (incompleteMissingCount > 0) {
      const badgeParts = [];
      if (dataQuality.missingBank > 0) badgeParts.push(`${dataQuality.missingBank} STK`);
      if (dataQuality.missingCccd > 0) badgeParts.push(`${dataQuality.missingCccd} CCCD`);
      if (dataQuality.missingTaxOrBhxh > 0) badgeParts.push(`${dataQuality.missingTaxOrBhxh} MST/BHXH`);
      urgentAlerts.push({
        title: 'Bổ sung thông tin định danh / STK / BHXH',
        subtitle: `${dataQuality.total - dataQuality.completeProfiles} nhân sự chưa hoàn thiện hồ sơ`,
        badgeText: badgeParts.length > 0 ? `Thiếu ${badgeParts.slice(0, 2).join(', ')}` : 'Cần rà soát',
        severity: 'INFO',
        ageDays: 1,
        route: '/internal/employees'
      });
    }

    const severityRank = { CRITICAL: 0, WARNING: 1, INFO: 2 };
    urgentAlerts.sort((a, b) => {
      if (severityRank[a.severity] !== severityRank[b.severity]) {
        return severityRank[a.severity] - severityRank[b.severity];
      }
      return b.ageDays - a.ageDays;
    });

    const avgAlertAgeDays =
      urgentAlerts.length > 0
        ? Number((urgentAlerts.reduce((sum, a) => sum + a.ageDays, 0) / urgentAlerts.length).toFixed(1))
        : 0;

    // 6. Real Pending Approval Queue (round-robin across categories so all pending workflows stay visible)
    type PendingPreviewItem = {
      id: string;
      title: string;
      subtitle: string;
      badgeText: string;
      badgeTone: 'WARNING' | 'CRITICAL' | 'INFO';
      route: string;
    };

    const leaveItems: PendingPreviewItem[] = pendingLeavesList.map(lr => {
      const sVn = getVnNowParts(new Date(lr.startDate));
      const eVn = getVnNowParts(new Date(lr.endDate));
      const rawSpan = Math.max(1, Math.round((eVn.utcDate.getTime() - sVn.utcDate.getTime()) / MS_PER_DAY) + 1);
      let days = rawSpan;
      if (rawSpan === 1) {
        if (
          lr.session === 'MORNING' ||
          lr.session === 'AFTERNOON' ||
          (lr.startSession === 'MORNING' && lr.endSession === 'MORNING') ||
          (lr.startSession === 'AFTERNOON' && lr.endSession === 'AFTERNOON')
        ) {
          days = 0.5;
        }
      } else {
        if (lr.startSession === 'AFTERNOON') days -= 0.5;
        if (lr.endSession === 'MORNING') days -= 0.5;
        days = Math.max(0.5, days);
      }
      const waitDays = Math.max(0, daysBetween(new Date(lr.createdAt), now));
      return {
        id: `leave-${lr.id}`,
        title: lr.leaveType === 'PAID' ? 'Đơn xin nghỉ phép có lương' : 'Đơn xin nghỉ không lương',
        subtitle: `${lr.employee.fullName} • ${days} ngày • ${formatShortDate(lr.startDate)}`,
        badgeText: waitDays >= 2 ? `Chờ ${waitDays}n` : 'Chờ duyệt',
        badgeTone: waitDays >= 2 ? 'CRITICAL' : 'WARNING',
        route: '/internal/leave/requests'
      };
    });

    const adjItems: PendingPreviewItem[] = pendingAdjustmentsList.map(adj => {
      const waitDays = Math.max(0, daysBetween(new Date(adj.createdAt), now));
      return {
        id: `adj-${adj.id}`,
        title: `Giải trình: ${adj.type}`,
        subtitle: `${adj.employee.fullName} • ${formatShortDate(adj.date)}`,
        badgeText: waitDays >= 2 ? `Chờ ${waitDays}n` : 'Chờ duyệt',
        badgeTone: waitDays >= 2 ? 'CRITICAL' : 'WARNING',
        route: '/internal/attendance/adjustments'
      };
    });

    const otItems: PendingPreviewItem[] = pendingOTList.map(ot => ({
      id: `ot-${ot.id}`,
      title: `Đơn tăng ca ngoài giờ (${Number(ot.requestHours)}h)`,
      subtitle: `${ot.employee.fullName} • ${formatShortDate(ot.date)}`,
      badgeText: 'Chờ xem',
      badgeTone: 'INFO',
      route: '/internal/attendance/ot'
    }));

    const profileItems: PendingPreviewItem[] = pendingProfileReqs.map(pr => ({
      id: `prof-${pr.id}`,
      title: 'Yêu cầu cập nhật hồ sơ cá nhân',
      subtitle: `${pr.employee.fullName} • ${formatShortDate(pr.createdAt)}`,
      badgeText: 'Chờ duyệt',
      badgeTone: 'INFO',
      route: '/internal/employees'
    }));

    const decisionItems: PendingPreviewItem[] = pendingDecisionsList.map(dec => ({
      id: `dec-${dec.id}`,
      title: `QĐ: ${dec.decisionNumber}`,
      subtitle: `${dec.employee.fullName} • Hiệu lực ${formatShortDate(dec.effectiveDate)}`,
      badgeText: 'Chờ duyệt',
      badgeTone: 'WARNING',
      route: '/internal/decisions/all'
    }));

    const buckets = [leaveItems, adjItems, otItems, profileItems, decisionItems];
    const totalPendingQueueCount = buckets.reduce((sum, b) => sum + b.length, 0);
    const pendingPreviewItems: PendingPreviewItem[] = [];
    const maxBucketLen = Math.max(0, ...buckets.map(b => b.length));
    for (let i = 0; i < maxBucketLen && pendingPreviewItems.length < 5; i++) {
      for (const bucket of buckets) {
        if (i < bucket.length && pendingPreviewItems.length < 5) {
          pendingPreviewItems.push(bucket[i]);
        }
      }
    }

    const totalPendingApprovals = pendingLeavesList.length + pendingAdjustmentsList.length + pendingOTList.length;

    // 7. Attendance & Leave breakdown (period-scoped)
    const expLeaveDays = computeExpiringLeaveDays(leaveBalances, String(carryExpirySetting || '03-31'), maxCarryForward, vnNow);
    const totalActivityItems = approvedLeavesInPeriod + approvedOTInPeriod + approvedAdjustmentsInPeriod;

    // 8. Running workflows matrix
    const overdueLeaves = pendingLeavesList.filter(l => new Date(l.startDate) < vnNow.utcDate).length;
    const overdueOT = pendingOTList.filter(o => new Date(o.date) < vnNow.utcDate).length;
    const overdueDecisions = pendingDecisionsList.filter(d => new Date(d.effectiveDate) < vnNow.utcDate).length;
    const twoDaysAgo = new Date(now.getTime() - 2 * MS_PER_DAY);
    const overdueAdjs = pendingAdjustmentsList.filter(a => new Date(a.createdAt) < twoDaysAgo).length;
    const overdueProfReqs = pendingProfileReqs.filter(p => new Date(p.createdAt) < twoDaysAgo).length;

    const processes = [
      {
        label: 'Quyết định nhân sự chờ duyệt',
        openCount: pendingDecisionsList.length,
        lateCount: overdueDecisions,
        route: '/internal/decisions/all'
      },
      {
        label: 'Đơn nghỉ phép & OT chờ duyệt',
        openCount: pendingLeavesList.length + pendingOTList.length,
        lateCount: overdueLeaves + overdueOT,
        route: '/internal/leave/requests'
      },
      {
        label: 'Giải trình công & Đổi hồ sơ',
        openCount: pendingAdjustmentsList.length + pendingProfileReqs.length,
        lateCount: overdueAdjs + overdueProfReqs,
        route: '/internal/attendance/adjustments'
      },
      {
        label: 'Onboarding tân binh',
        openCount: activeOnboardingCount,
        lateCount: overdueOnboardingCount,
        route: '/internal/onboarding/checklist'
      }
    ];

    return res.json({
      period: bounds.period,
      year: bounds.year,
      month: bounds.month,
      periodLabel: bounds.label,
      periodShortLabel: bounds.shortLabel,
      headcount: {
        activeTotal: activeEmps.length,
        officialCount,
        probationCount,
        otherActiveCount,
        resignedTotal,
        totalEmployees: allEmployees.length,
        joinedInPeriod,
        resignedInPeriod,
        turnoverCumulativeRate,
        turnoverPeriodRate,
        retentionRate
      },
      growth12Months: {
        points: series12Months,
        growthPercent
      },
      hierarchyStats,
      movement6Months: {
        points: series6Months,
        retentionRate
      },
      payrollCutoff: {
        cutoffDay,
        daysRemaining: computePayrollCutoffDays(cutoffDay, vnNow),
        pendingApprovals: totalPendingApprovals
      },
      alerts: {
        criticalCount: urgentAlerts.filter(a => a.severity === 'CRITICAL').length,
        totalCount: urgentAlerts.length,
        avgAgeDays: avgAlertAgeDays,
        items: urgentAlerts.slice(0, 5)
      },
      pendingQueue: {
        totalCount: totalPendingQueueCount,
        actionApprovalsCount: totalPendingApprovals,
        pendingLeaves: pendingLeavesList.length,
        pendingAdjustments: pendingAdjustmentsList.length,
        pendingOT: pendingOTList.length,
        pendingDecisions: pendingDecisionsList.length,
        items: pendingPreviewItems
      },
      attendanceAndLeave: {
        pendingApprovals: totalPendingApprovals,
        expiringLeaveDays: expLeaveDays,
        breakdown: [
          {
            label: 'Nghỉ phép đã duyệt',
            count: approvedLeavesInPeriod,
            percent: totalActivityItems > 0 ? Math.round((approvedLeavesInPeriod / totalActivityItems) * 100) : 0,
            color: '#2563EB'
          },
          {
            label: 'Tăng ca (OT) đã duyệt',
            count: approvedOTInPeriod,
            percent: totalActivityItems > 0 ? Math.round((approvedOTInPeriod / totalActivityItems) * 100) : 0,
            color: '#7C3AED'
          },
          {
            label: 'Giải trình công đã duyệt',
            count: approvedAdjustmentsInPeriod,
            percent: totalActivityItems > 0 ? Math.round((approvedAdjustmentsInPeriod / totalActivityItems) * 100) : 0,
            color: '#06B6D4'
          }
        ],
        lateAttendanceCount: lateAttendancesInPeriod
      },
      recruitment: {
        openJobsCount: publishedJobs.length,
        candidatesInPeriod,
        totalCandidatesAll,
        openJobs: publishedJobs.slice(0, 3).map(j => ({
          id: j.id,
          title: j.title,
          deptName: j.department?.name || 'Toàn công ty',
          amount: j.amount,
          candidateCount: j._count.candidates
        }))
      },
      onboarding: {
        activeCount: activeOnboardingCount,
        items: onboardingItems.slice(0, 3)
      },
      processes,
      contractsSummary: {
        overdueCount: contractSummary.overdueCount,
        le15Count: contractSummary.le15Count,
        d16to45Count: contractSummary.d16to45Count,
        d46to90Count: contractSummary.d46to90Count,
        expiringWithinWarnCount: contractSummary.expiringWithinWarnCount,
        warnDays
      },
      payrollSummary,
      dataQuality
    });
  } catch (error) {
    console.error('Error fetching dashboard overview:', error);
    return res.status(500).json({ error: 'Lỗi khi tải dữ liệu tổng quan hệ thống' });
  }
});

// ==========================================
// 3. COMPLIANCE RADAR 2026 (Bảng quét rủi ro tuân thủ pháp luật tự động)
// ==========================================
router.get('/compliance-radar', authenticateToken, managementOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const vnNow = getVnNowParts();
    const now = new Date();
    const monthStart = new Date(Date.UTC(vnNow.year, vnNow.month - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(vnNow.year, vnNow.month, 0, 23, 59, 59, 999));
    const yearStart = new Date(Date.UTC(vnNow.year, 0, 1, 0, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(vnNow.year, 11, 31, 23, 59, 59, 999));

    const MIN_WAGE_REGION_1_2026 = 5310000; // Nghị định 293/2025/NĐ-CP (áp dụng từ 01/01/2026)
    const maxOtMonth = numSetting(await getSettingValue('MAX_OT_HOURS_MONTH', 40), 40);
    const maxOtYear = numSetting(await getSettingValue('MAX_OT_HOURS_YEAR', 200), 200);
    const maxDefiniteContracts = numSetting(await getSettingValue('MAX_DEFINITE_CONTRACTS', 2), 2);
    const officialInsuranceDelayMonths = Math.max(0, numSetting(await getSettingValue('OFFICIAL_INSURANCE_DELAY_MONTHS', 3), 3));

    const [activeEmployees, allContracts, approvedOtsYear, activeResigningAssets] = await Promise.all([
      prisma.employee.findMany({
        where: { status: { not: 'RESIGNED' } },
        select: {
          id: true,
          code: true,
          fullName: true,
          status: true,
          joinDate: true,
          cccd: true,
          bankAccount: true,
          socialInsurance: true,
          taxCode: true,
          dataConsent: true,
          resignationDate: true,
          department: { select: { name: true } }
        }
      }),
      prisma.contract.findMany({
        select: {
          id: true,
          employeeId: true,
          contractType: true,
          baseSalary: true,
          startDate: true,
          endDate: true,
          status: true
        },
        orderBy: { startDate: 'desc' }
      }),
      prisma.oTRequest.findMany({
        where: { status: 'APPROVED', date: { gte: yearStart, lte: yearEnd } },
        select: { employeeId: true, date: true, actualHours: true, requestHours: true }
      }),
      prisma.assetAssignment.findMany({
        where: {
          status: 'ACTIVE',
          OR: [{ assetId: null }, { asset: { isDeleted: false } }],
          employee: { OR: [{ status: 'RESIGNED' }, { resignationDate: { lte: vnNow.utcDate } }] }
        },
        include: {
          employee: { select: { id: true, code: true, fullName: true } },
          asset: { select: { name: true } }
        }
      })
    ]);

    const contractsByEmp = new Map<string, typeof allContracts>();
    for (const c of allContracts) {
      const arr = contractsByEmp.get(c.employeeId) || [];
      arr.push(c);
      contractsByEmp.set(c.employeeId, arr);
    }

    const otMonthByEmp = new Map<string, number>();
    const otYearByEmp = new Map<string, number>();
    for (const ot of approvedOtsYear) {
      const hrs = Number(ot.actualHours || 0) > 0 ? Number(ot.actualHours) : Number(ot.requestHours || 0);
      otYearByEmp.set(ot.employeeId, (otYearByEmp.get(ot.employeeId) || 0) + hrs);
      const d = new Date(ot.date);
      if (d >= monthStart && d <= monthEnd) {
        otMonthByEmp.set(ot.employeeId, (otMonthByEmp.get(ot.employeeId) || 0) + hrs);
      }
    }

    type ComplianceIssue = {
      code: string;
      severity: 'CRITICAL' | 'WARNING';
      category: string;
      title: string;
      description: string;
      employeeId?: string;
      employeeCode?: string;
      employeeName?: string;
      link: string;
    };

    const issues: ComplianceIssue[] = [];

    for (const emp of activeEmployees) {
      const empContracts = contractsByEmp.get(emp.id) || [];
      // Ưu tiên hợp đồng ACTIVE đang có hiệu lực (không lấy hợp đồng tương lai đè hợp đồng hiện hành)
      const activeContract =
        empContracts.find(c => c.status === 'ACTIVE' && (!c.startDate || new Date(c.startDate) <= vnNow.utcDate)) ||
        empContracts.find(c => c.status === 'ACTIVE');

      // 1. Lương dưới mức tối thiểu vùng I năm 2026 (5.310.000 đ — áp dụng cho HĐ Thử việc/Chính thức)
      if (activeContract && activeContract.contractType !== 'INTERNSHIP') {
        const baseSal = Number(activeContract.baseSalary || 0);
        if (baseSal > 0 && baseSal < MIN_WAGE_REGION_1_2026) {
          issues.push({
            code: 'MIN_WAGE_2026',
            severity: 'CRITICAL',
            category: 'Lương tối thiểu 2026',
            title: `Lương cơ bản thấp hơn tối thiểu vùng I (${MIN_WAGE_REGION_1_2026.toLocaleString('vi-VN')} đ)`,
            description: `${emp.fullName} (${emp.code}) đang có lương HĐ ${baseSal.toLocaleString('vi-VN')} đ (NĐ 293/2025/NĐ-CP).`,
            employeeId: emp.id,
            employeeCode: emp.code,
            employeeName: emp.fullName,
            link: `/internal/contracts/${emp.id}`
          });
        }
      }

      // 2. Hợp đồng hết hạn chưa gia hạn hoặc đã chạm ngưỡng 2 lần HĐ xác định thời hạn (Điều 20 BLLĐ 2019)
      if (!activeContract && emp.status !== 'ONBOARDING') {
        issues.push({
          code: 'NO_ACTIVE_CONTRACT',
          severity: 'CRITICAL',
          category: 'Hợp đồng lao động',
          title: 'Đang làm việc nhưng chưa có HĐLĐ hiệu lực',
          description: `${emp.fullName} (${emp.code}) chưa có hợp đồng ACTIVE nào trên hệ thống.`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/contracts/${emp.id}`
        });
      } else if (activeContract?.endDate && new Date(activeContract.endDate) < vnNow.utcDate) {
        issues.push({
          code: 'EXPIRED_CONTRACT',
          severity: 'CRITICAL',
          category: 'Hợp đồng lao động',
          title: 'Hợp đồng lao động đã quá hạn chưa tái ký',
          description: `${emp.fullName} (${emp.code}) có HĐ hết hạn ngày ${new Date(activeContract.endDate).toLocaleDateString('vi-VN')}.`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/contracts/${emp.id}`
        });
      }

      const definiteCount = empContracts.filter(c => c.contractType === 'OFFICIAL_1Y').length;
      if (activeContract?.contractType === 'OFFICIAL_1Y' && definiteCount >= maxDefiniteContracts) {
        issues.push({
          code: 'MAX_DEFINITE_LIMIT',
          severity: 'WARNING',
          category: 'Hợp đồng lao động',
          title: `Đã ký đủ ${definiteCount}/${maxDefiniteContracts} lần HĐ xác định thời hạn`,
          description: `${emp.fullName} (${emp.code}): Lần tái ký tiếp theo bắt buộc chuyển sang Không xác định thời hạn (Điều 20 BLLĐ 2019).`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/contracts/${emp.id}`
        });
      }

      // 3. Chạm ngưỡng > 80% trần OT tháng / năm (Điều 107 BLLĐ 2019)
      const mOt = otMonthByEmp.get(emp.id) || 0;
      const yOt = otYearByEmp.get(emp.id) || 0;
      if (mOt >= maxOtMonth * 0.8 || yOt >= maxOtYear * 0.8) {
        issues.push({
          code: 'OT_CAP_WARNING',
          severity: mOt >= maxOtMonth || yOt >= maxOtYear ? 'CRITICAL' : 'WARNING',
          category: 'Trần làm thêm giờ (OT)',
          title: `OT sắp chạm trần luật định (${mOt.toFixed(1)}h/tháng, ${yOt.toFixed(1)}h/năm)`,
          description: `${emp.fullName} (${emp.code}) cần kiểm soát giờ OT để không vượt ${maxOtMonth}h/tháng hoặc ${maxOtYear}h/năm.`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/attendance/ot`
        });
      }

      // 4. Thiếu giấy tờ định danh / STK / BHXH (tôn trọng quy chế chờ BHXH OFFICIAL_INSURANCE_DELAY_MONTHS của LLA)
      const missingFields: string[] = [];
      if (!emp.cccd || !/^\d{9}(\d{3})?$/.test(String(emp.cccd).trim())) missingFields.push('CCCD/CMND (9 hoặc 12 số)');
      if (!emp.bankAccount) missingFields.push('STK ngân hàng');
      if (emp.status === 'ACTIVE' && !emp.socialInsurance) {
        const officialContracts = empContracts
          .filter(c => c.contractType === 'OFFICIAL_1Y' || c.contractType === 'INDEFINITE')
          .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
        const officialStartRef = officialContracts[0]?.startDate || emp.joinDate;
        let isInsuranceDue = officialInsuranceDelayMonths === 0;
        if (!isInsuranceDue && officialStartRef) {
          const refParts = getVnNowParts(new Date(officialStartRef));
          const monthsDiff = (vnNow.year - refParts.year) * 12 + (vnNow.month - refParts.month) - (vnNow.day < refParts.day ? 1 : 0);
          isInsuranceDue = monthsDiff >= officialInsuranceDelayMonths;
        }
        if (isInsuranceDue) {
          missingFields.push('Số sổ BHXH');
        }
      }
      if (missingFields.length > 0) {
        issues.push({
          code: 'MISSING_LEGAL_PROFILE',
          severity: 'WARNING',
          category: 'Hồ sơ pháp lý',
          title: `Thiếu ${missingFields.join(', ')}`,
          description: `${emp.fullName} (${emp.code}) cần bổ sung hồ sơ gốc phục vụ chi lương và báo tăng BHXH.`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/employees/${emp.id}`
        });
      }

      // 5. Thiếu xác nhận đồng ý xử lý dữ liệu cá nhân (Luật 91/2025/QH15)
      if (emp.dataConsent === false) {
        issues.push({
          code: 'MISSING_DATA_CONSENT',
          severity: 'WARNING',
          category: 'Dữ liệu cá nhân 2026',
          title: 'Chưa xác nhận đồng ý xử lý dữ liệu cá nhân',
          description: `${emp.fullName} (${emp.code}) chưa có xác nhận dataConsent theo Luật 91/2025/QH15.`,
          employeeId: emp.id,
          employeeCode: emp.code,
          employeeName: emp.fullName,
          link: `/internal/employees/${emp.id}`
        });
      }
    }

    // 6. Nhân sự nghỉ việc nhưng còn tài sản ACTIVE chưa thu hồi (BM-02)
    const seenAssetEmp = new Set<string>();
    for (const a of activeResigningAssets) {
      if (!a.employee || seenAssetEmp.has(a.employee.id)) continue;
      seenAssetEmp.add(a.employee.id);
      issues.push({
        code: 'UNRETURNED_RESIGNING_ASSET',
        severity: 'CRITICAL',
        category: 'Thu hồi tài sản BM-02',
        title: 'Nhân sự nghỉ việc còn thiết bị chưa thu hồi',
        description: `${a.employee.fullName} (${a.employee.code}) đang giữ "${a.asset?.name || 'Combo thiết bị'}" chưa ký thu hồi BM-02.`,
        employeeId: a.employee.id,
        employeeCode: a.employee.code,
        employeeName: a.employee.fullName,
        link: `/internal/offboarding/checklist`
      });
    }

    const criticalCount = issues.filter(i => i.severity === 'CRITICAL').length;
    const warningCount = issues.filter(i => i.severity === 'WARNING').length;
    const totalActive = Math.max(1, activeEmployees.length);
    const penalty = Math.min(100, Math.round((criticalCount * 12 + warningCount * 4) / Math.max(1, totalActive / 5)));
    const complianceScore = Math.max(0, 100 - penalty);

    const sortedIssues = issues.sort((a, b) => (a.severity === 'CRITICAL' ? -1 : 1) - (b.severity === 'CRITICAL' ? -1 : 1));
    const MAX_RADAR_ISSUES = 25;

    return res.json({
      complianceScore,
      totalActiveEmployees: activeEmployees.length,
      criticalCount,
      warningCount,
      totalIssues: sortedIssues.length,
      totalIssuesCount: sortedIssues.length,
      isTruncated: sortedIssues.length > MAX_RADAR_ISSUES,
      issues: sortedIssues.slice(0, MAX_RADAR_ISSUES)
    });
  } catch (error) {
    console.error('Error building compliance radar:', error);
    return res.status(500).json({ error: 'Lỗi khi quét radar tuân thủ pháp luật' });
  }
});

export default router;
