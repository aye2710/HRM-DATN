import { parseCalendarDateToUtc } from './date';

export interface StageCompensationConfig {
  internDurationMonths: number;
  internMonth1Stipend: number;
  internMonth2_3Stipend: number;
  probationSalaryPercent: number;
  defaultFixedAllowance: number;
}

export interface StageCompensationInput {
  contractType: string;
  employeeStatus: string;
  contractBaseSalary: number;
  contractAllowance: number;
  contractInsuranceSalary: number;
  startDate: Date | string | null | undefined;
  payrollYear: number;
  payrollMonth: number;
  targetDate?: Date | string | null;
  config: StageCompensationConfig;
}

export interface StageCompensationResult {
  stageCode: 'INTERN_M1' | 'INTERN_M2_3' | 'INTERN_OVERDUE' | 'PROBATION' | 'OFFICIAL' | 'SPLIT_PERIOD';
  stageLabel: string;
  internMonthIndex: number | null;
  isInternship: boolean;
  isProbation: boolean;
  isOfficialContract: boolean;
  baseSalary: number;
  appliedProbationPct: number;
  appliedMonthSalary: number;
  fixedAllowanceDefault: number;
  contractInsuranceSalary: number;
}

export interface ContractAppendixInput {
  id?: string;
  changeType?: string | null;
  oldSalary?: number | null;
  newSalary?: number | null;
  effectiveDate: Date | string;
}

export interface ContractWindowInput {
  id?: string;
  contractType: string;
  baseSalary: number;
  allowance?: number | null;
  insuranceSalary?: number | null;
  startDate: Date | string;
  endDate?: Date | string | null;
  status?: string;
  appendices?: ContractAppendixInput[];
}

export interface AttendanceDayInput {
  date: Date | string;
  workingDay: number;
}

export interface SplitSalarySegment {
  stageCode: string;
  stageLabel: string;
  contractType: string;
  fromDate: string;
  toDate: string;
  baseSalary: number;
  appliedProbationPct: number;
  appliedMonthSalary: number;
  workingDays: number;
  salaryByDays: number;
  fixedAllowanceRate: number;
  fixedAllowance?: number;
  ctpAndCommission?: number;
  otAndBonus?: number;
  insuranceBaseSalary?: number;
  insuranceDeduction?: number;
  companyPayout?: number;
  advanceAmount?: number;
  latePenaltyAmount?: number;
  unionFee?: number;
  segmentNetSalary?: number;
}

export interface MonthlySplitPayrollResult {
  stageCode: StageCompensationResult['stageCode'];
  stageLabel: string;
  contractType: string;
  internMonthIndex: number | null;
  isSplitPeriod: boolean;
  splitSegments: SplitSalarySegment[];
  isOfficialContract: boolean;
  hasSignedOfficialContract: boolean;
  baseSalary: number;
  appliedProbationPct: number;
  appliedMonthSalary: number;
  totalWorkingDays: number;
  salaryByDays: number;
  fixedAllowanceDefault: number;
  contractInsuranceSalary: number;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const toDateKey = (value: Date | string): string => {
  const parsed = parseCalendarDateToUtc(value);
  if (parsed) return parsed.dateStr;
  const d = new Date(value);
  if (isNaN(d.getTime())) return '1970-01-01';
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
};

const addMonthsMinusOneDay = (startUtc: Date, months: number): string => {
  const startY = startUtc.getUTCFullYear();
  const startM = startUtc.getUTCMonth(); // 0..11
  const startD = startUtc.getUTCDate();
  const targetTotalM = startM + months;
  const targetY = startY + Math.floor(targetTotalM / 12);
  const targetM = targetTotalM % 12;
  const daysInTargetMonth = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startD, daysInTargetMonth);
  const endUtc = new Date(Date.UTC(targetY, targetM, clampedDay));
  endUtc.setUTCDate(endUtc.getUTCDate() - 1);
  return toDateKey(endUtc);
};

const resolveSalaryFromAppendices = (contract: ContractWindowInput, dateKey: string, fallbackSalary: number): number => {
  const currentBase = Number(contract.baseSalary ?? fallbackSalary ?? 0);
  const rawApps = contract.appendices || [];
  const salaryApps = rawApps
    .filter(a => {
      const cType = String((a as any).changeType || 'SALARY_ADJUSTMENT').toUpperCase();
      return cType === 'SALARY_ADJUSTMENT' && a.newSalary !== null && a.newSalary !== undefined;
    })
    .map(a => ({
      effKey: toDateKey(a.effectiveDate),
      oldSalary: a.oldSalary !== null && a.oldSalary !== undefined ? Number(a.oldSalary) : null,
      newSalary: Number(a.newSalary)
    }))
    .sort((a, b) => a.effKey.localeCompare(b.effKey));

  if (salaryApps.length === 0) return currentBase;

  if (dateKey < salaryApps[0].effKey) {
    return salaryApps[0].oldSalary !== null ? salaryApps[0].oldSalary : currentBase;
  }

  let matchedSalary = currentBase;
  for (const app of salaryApps) {
    if (app.effKey <= dateKey) {
      matchedSalary = app.newSalary;
    }
  }
  return matchedSalary;
};

/**
 * Computes compensation parameters for a given contract and target date (or payroll month):
 * - INTERNSHIP (3 months): first 1 month = 800k prorated + 0 allowance;
 *   from month 2 onward = 1.5M prorated + 500k allowance.
 * - PROBATION (2 months): 85% contract baseSalary + 500k allowance, no BHXH.
 * - OFFICIAL (after probation): 100% contract baseSalary + allowance + BHXH.
 */
const safeNum = (val: any, fallback: number): number => {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

export const computeStageCompensation = (input: StageCompensationInput): StageCompensationResult => {
  const {
    contractType,
    employeeStatus,
    contractBaseSalary,
    contractAllowance,
    contractInsuranceSalary,
    startDate,
    payrollYear,
    payrollMonth,
    targetDate,
    config
  } = input;

  const isInternship = contractType === 'INTERNSHIP' || (!contractType && employeeStatus === 'INTERNSHIP');
  const isProbation = !isInternship && (contractType === 'PROBATION' || (!contractType && employeeStatus === 'PROBATION'));

  if (isInternship) {
    const startParts = parseCalendarDateToUtc(startDate);
    const validRef = startParts
      ? startParts.utcDate
      : new Date(Date.UTC(payrollYear, payrollMonth - 1, 1));
    const duration = Math.max(1, config.internDurationMonths || 3);

    const targetParts = targetDate ? parseCalendarDateToUtc(targetDate) : null;
    const daysInPayrollMonth = new Date(Date.UTC(payrollYear, payrollMonth, 0)).getUTCDate();
    const targetUtc = targetParts
      ? targetParts.utcDate
      : new Date(Date.UTC(payrollYear, payrollMonth - 1, Math.min(validRef.getUTCDate(), daysInPayrollMonth)));
    const targetKey = toDateKey(targetUtc);

    let internMonthIndex = duration + 1;
    for (let m = 1; m <= duration; m++) {
      if (targetKey <= addMonthsMinusOneDay(validRef, m)) {
        internMonthIndex = m;
        break;
      }
    }
    if (internMonthIndex > duration) {
      const targetYear = targetUtc.getUTCFullYear();
      const targetMonth = targetUtc.getUTCMonth() + 1;
      const rawDiff = (targetYear - validRef.getUTCFullYear()) * 12 + (targetMonth - (validRef.getUTCMonth() + 1)) + 1;
      internMonthIndex = Math.max(duration + 1, rawDiff);
    }

    if (internMonthIndex === 1) {
      const stipend = safeNum(config.internMonth1Stipend, 800000);
      return {
        stageCode: 'INTERN_M1',
        stageLabel: 'Thực tập T1',
        internMonthIndex,
        isInternship: true,
        isProbation: false,
        isOfficialContract: false,
        baseSalary: stipend,
        appliedProbationPct: 100,
        appliedMonthSalary: stipend,
        fixedAllowanceDefault: 0,
        contractInsuranceSalary: 0
      };
    }

    const stipend = safeNum(config.internMonth2_3Stipend, 1500000);
    const allowance = contractAllowance > 0 ? contractAllowance : safeNum(config.defaultFixedAllowance, 500000);
    const overdue = internMonthIndex > duration;
    return {
      stageCode: overdue ? 'INTERN_OVERDUE' : 'INTERN_M2_3',
      stageLabel: overdue ? `Thực tập T${internMonthIndex} (Quá ${duration}T)` : `Thực tập T${internMonthIndex}`,
      internMonthIndex,
      isInternship: true,
      isProbation: false,
      isOfficialContract: false,
      baseSalary: stipend,
      appliedProbationPct: 100,
      appliedMonthSalary: stipend,
      fixedAllowanceDefault: allowance,
      contractInsuranceSalary: 0
    };
  }

  if (isProbation) {
    const pct = safeNum(config.probationSalaryPercent, 85);
    const baseSalary = Number(contractBaseSalary || 0);
    const allowance = contractAllowance > 0 ? contractAllowance : safeNum(config.defaultFixedAllowance, 500000);
    return {
      stageCode: 'PROBATION',
      stageLabel: `Thử việc ${pct}%`,
      internMonthIndex: null,
      isInternship: false,
      isProbation: true,
      isOfficialContract: false,
      baseSalary,
      appliedProbationPct: pct,
      appliedMonthSalary: Math.round(baseSalary * (pct / 100)),
      fixedAllowanceDefault: allowance,
      contractInsuranceSalary: 0
    };
  }

  const baseSalary = Number(contractBaseSalary || 0);
  const isOfficialContract = contractType === 'OFFICIAL_1Y' || contractType === 'INDEFINITE';
  const allowance = contractAllowance > 0 ? contractAllowance : safeNum(config.defaultFixedAllowance, 500000);
  return {
    stageCode: 'OFFICIAL',
    stageLabel: 'Chính thức 100%',
    internMonthIndex: null,
    isInternship: false,
    isProbation: false,
    isOfficialContract,
    baseSalary,
    appliedProbationPct: 100,
    appliedMonthSalary: baseSalary,
    fixedAllowanceDefault: allowance,
    contractInsuranceSalary: isOfficialContract ? Number(contractInsuranceSalary || baseSalary) : 0
  };
};

const pickContractForDate = (contracts: ContractWindowInput[], dateKey: string): ContractWindowInput => {
  const matching = contracts.filter(c => {
    const startKey = toDateKey(c.startDate);
    const endKey = c.endDate ? toDateKey(c.endDate) : '9999-12-31';
    return startKey <= dateKey && dateKey <= endKey;
  });

  if (matching.length > 0) {
    matching.sort((a, b) => {
      const startDiff = toDateKey(b.startDate).localeCompare(toDateKey(a.startDate));
      if (startDiff !== 0) return startDiff;
      return (b.status === 'ACTIVE' ? 1 : 0) - (a.status === 'ACTIVE' ? 1 : 0);
    });
    return matching[0];
  }

  const startedBefore = contracts
    .filter(c => toDateKey(c.startDate) <= dateKey)
    .sort((a, b) => toDateKey(b.startDate).localeCompare(toDateKey(a.startDate)));
  if (startedBefore.length > 0) return startedBefore[0];

  return [...contracts].sort((a, b) => toDateKey(a.startDate).localeCompare(toDateKey(b.startDate)))[0];
};

/**
 * Splits a payroll month into exact date-based compensation phases whenever an employee
 * transitions mid-month (e.g., Intern M1 -> Intern M2, Intern -> Probation, Probation -> Official,
 * or mid-month contract salary change).
 */
export const computeMonthlySplitCompensation = (params: {
  contracts: ContractWindowInput[];
  employeeStatus: string;
  fallbackSalary: number;
  joinDate: Date | string | null | undefined;
  attendances: AttendanceDayInput[];
  overrideTotalWorkingDays?: number | null;
  standardDays: number;
  payrollYear: number;
  payrollMonth: number;
  config: StageCompensationConfig;
}): MonthlySplitPayrollResult => {
  const {
    contracts,
    employeeStatus,
    fallbackSalary,
    joinDate,
    attendances,
    overrideTotalWorkingDays,
    standardDays,
    payrollYear,
    payrollMonth,
    config
  } = params;

  const sortedContracts = [...contracts].sort((a, b) =>
    toDateKey(a.startDate).localeCompare(toDateKey(b.startDate))
  );
  const latestContract = sortedContracts[sortedContracts.length - 1];

  const doesOfficialContractQualifyDay15 = (contractStart: Date | string): boolean => {
    const startKey = toDateKey(contractStart);
    const monthStartStr = `${payrollYear}-${pad2(payrollMonth)}-01`;
    if (startKey <= monthStartStr) return true;
    const startDay = Number(startKey.slice(8, 10));
    return startDay <= 15;
  };

  const firstOfficialInContracts = sortedContracts.find(
    c => c.contractType === 'OFFICIAL_1Y' || c.contractType === 'INDEFINITE'
  );
  const officialQualifiesDay15 = (fallbackStart: Date | string): boolean =>
    doesOfficialContractQualifyDay15(firstOfficialInContracts ? firstOfficialInContracts.startDate : fallbackStart);

  // If no attendance records exist or explicit single-number override applies (e.g. legacy LLA fixture), use single stage
  if (attendances.length === 0 || (overrideTotalWorkingDays !== undefined && overrideTotalWorkingDays !== null)) {
    const workingDays =
      overrideTotalWorkingDays !== undefined && overrideTotalWorkingDays !== null
        ? Number(overrideTotalWorkingDays)
        : 0;
    const monthPrefix = `${payrollYear}-${pad2(payrollMonth)}`;
    const lastDay = new Date(Date.UTC(payrollYear, payrollMonth, 0)).getUTCDate();
    const monthEndKey = `${monthPrefix}-${pad2(lastDay)}`;
    const effectiveBase = resolveSalaryFromAppendices(latestContract, monthEndKey, fallbackSalary);
    const single = computeStageCompensation({
      contractType: latestContract.contractType,
      employeeStatus,
      contractBaseSalary: effectiveBase,
      contractAllowance: Number(latestContract.allowance || 0),
      contractInsuranceSalary: Number(latestContract.insuranceSalary || 0),
      startDate: latestContract.startDate || joinDate,
      payrollYear,
      payrollMonth,
      config
    });
    const salaryByDays = standardDays > 0 ? Math.round((single.appliedMonthSalary / standardDays) * workingDays) : 0;
    const isOfficialWithDay15 = single.isOfficialContract && officialQualifiesDay15(latestContract.startDate);
    return {
      stageCode: single.stageCode,
      stageLabel: single.stageLabel,
      contractType: latestContract.contractType,
      internMonthIndex: single.internMonthIndex,
      isSplitPeriod: false,
      splitSegments: [
        {
          stageCode: single.stageCode,
          stageLabel: single.stageLabel,
          contractType: latestContract.contractType,
          fromDate: `${monthPrefix}-01`,
          toDate: monthEndKey,
          baseSalary: single.baseSalary,
          appliedProbationPct: single.appliedProbationPct,
          appliedMonthSalary: single.appliedMonthSalary,
          workingDays,
          salaryByDays,
          fixedAllowanceRate: single.fixedAllowanceDefault
        }
      ],
      isOfficialContract: isOfficialWithDay15,
      hasSignedOfficialContract: single.isOfficialContract,
      baseSalary: single.baseSalary,
      appliedProbationPct: single.appliedProbationPct,
      appliedMonthSalary: single.appliedMonthSalary,
      totalWorkingDays: workingDays,
      salaryByDays,
      fixedAllowanceDefault: single.fixedAllowanceDefault,
      contractInsuranceSalary: isOfficialWithDay15 ? single.contractInsuranceSalary : 0
    };
  }

  const orderedAtt = [...attendances].sort((a, b) =>
    toDateKey(a.date).localeCompare(toDateKey(b.date))
  );

  type Bucket = {
    key: string;
    contract: ContractWindowInput;
    comp: StageCompensationResult;
    fromDate: string;
    toDate: string;
    workingDays: number;
  };

  const bucketMap = new Map<string, Bucket>();
  const bucketOrder: Bucket[] = [];

  for (const att of orderedAtt) {
    const dayVal = Number(att.workingDay || 0);
    const dateKey = toDateKey(att.date);
    const matchedContract = pickContractForDate(sortedContracts, dateKey);
    const effectiveBase = resolveSalaryFromAppendices(matchedContract, dateKey, fallbackSalary);
    const comp = computeStageCompensation({
      contractType: matchedContract.contractType,
      employeeStatus,
      contractBaseSalary: effectiveBase,
      contractAllowance: Number(matchedContract.allowance || 0),
      contractInsuranceSalary: Number(matchedContract.insuranceSalary || 0),
      startDate: matchedContract.startDate || joinDate,
      payrollYear,
      payrollMonth,
      targetDate: att.date,
      config
    });

    const groupKey = [
      matchedContract.id || matchedContract.contractType,
      comp.stageCode,
      comp.baseSalary,
      comp.appliedMonthSalary,
      comp.fixedAllowanceDefault
    ].join('|');

    let bucket = bucketMap.get(groupKey);
    if (!bucket) {
      bucket = {
        key: groupKey,
        contract: matchedContract,
        comp,
        fromDate: dateKey,
        toDate: dateKey,
        workingDays: 0
      };
      bucketMap.set(groupKey, bucket);
      bucketOrder.push(bucket);
    }
    if (dateKey < bucket.fromDate) bucket.fromDate = dateKey;
    if (dateKey > bucket.toDate) bucket.toDate = dateKey;
    bucket.workingDays += dayVal;
  }

  // Filter zero-day buckets only if at least one non-zero bucket exists
  const activeBuckets = bucketOrder.some(b => b.workingDays > 0)
    ? bucketOrder.filter(b => b.workingDays > 0)
    : bucketOrder;

  const splitSegments: SplitSalarySegment[] = activeBuckets.map(b => ({
    stageCode: b.comp.stageCode,
    stageLabel: b.comp.stageLabel,
    contractType: b.contract.contractType,
    fromDate: b.fromDate,
    toDate: b.toDate,
    baseSalary: b.comp.baseSalary,
    appliedProbationPct: b.comp.appliedProbationPct,
    appliedMonthSalary: b.comp.appliedMonthSalary,
    workingDays: Number(b.workingDays.toFixed(2)),
    salaryByDays: standardDays > 0 ? Math.round((b.comp.appliedMonthSalary / standardDays) * b.workingDays) : 0,
    fixedAllowanceRate: b.comp.fixedAllowanceDefault
  }));

  const isSplitPeriod = splitSegments.length > 1;
  const totalWorkingDays = Number(
    splitSegments.reduce((s, seg) => s + seg.workingDays, 0).toFixed(2)
  );
  const salaryByDays = splitSegments.reduce((s, seg) => s + seg.salaryByDays, 0);

  if (!isSplitPeriod) {
    const only = activeBuckets[0];
    const isOfficialWithDay15 = only.comp.isOfficialContract && officialQualifiesDay15(only.contract.startDate);
    const signedOfficialExists = bucketOrder.some(b => b.comp.isOfficialContract) ||
      sortedContracts.some(c => c.contractType === 'OFFICIAL_1Y' || c.contractType === 'INDEFINITE');
    return {
      stageCode: only.comp.stageCode,
      stageLabel: only.comp.stageLabel,
      contractType: only.contract.contractType,
      internMonthIndex: only.comp.internMonthIndex,
      isSplitPeriod: false,
      splitSegments,
      isOfficialContract: isOfficialWithDay15,
      hasSignedOfficialContract: signedOfficialExists,
      baseSalary: only.comp.baseSalary,
      appliedProbationPct: only.comp.appliedProbationPct,
      appliedMonthSalary: only.comp.appliedMonthSalary,
      totalWorkingDays,
      salaryByDays,
      fixedAllowanceDefault: only.comp.fixedAllowanceDefault,
      contractInsuranceSalary: isOfficialWithDay15 ? only.comp.contractInsuranceSalary : 0
    };
  }

  // For split months: compute weighted effective fixedAllowance and determine whether BHXH applies
  const uniqueAllowanceRates = new Set(splitSegments.map(s => s.fixedAllowanceRate));
  const fixedAllowanceDefault =
    uniqueAllowanceRates.size === 1
      ? splitSegments[0].fixedAllowanceRate
      : totalWorkingDays > 0
        ? Math.round(
            splitSegments.reduce((s, seg) => s + seg.fixedAllowanceRate * seg.workingDays, 0) /
              totalWorkingDays
          )
        : activeBuckets[activeBuckets.length - 1].comp.fixedAllowanceDefault;

  // Under VN BHXH practice, apply BHXH in transition month if the FIRST official contract started on or before day 15
  // (renewing an existing official contract after day 15 must NOT drop BHXH coverage)
  const officialBuckets = bucketOrder.filter(b => b.comp.isOfficialContract);
  let isOfficialContract = false;
  let contractInsuranceSalary = 0;
  if (officialBuckets.length > 0) {
    const firstOfficial = officialBuckets[0];
    const lastOfficial = officialBuckets[officialBuckets.length - 1];
    if (officialQualifiesDay15(firstOfficial.contract.startDate)) {
      isOfficialContract = true;
      contractInsuranceSalary = lastOfficial.comp.contractInsuranceSalary;
    }
  }

  const hasSignedOfficialContract =
    officialBuckets.length > 0 ||
    sortedContracts.some(c => c.contractType === 'OFFICIAL_1Y' || c.contractType === 'INDEFINITE');

  const latestBucket = activeBuckets[activeBuckets.length - 1];
  const stageLabel = splitSegments.map(s => s.stageLabel).join(' → ');
  const effectiveMonthlySalary =
    totalWorkingDays > 0 && standardDays > 0
      ? Math.round((salaryByDays / totalWorkingDays) * standardDays)
      : latestBucket.comp.appliedMonthSalary;

  return {
    stageCode: 'SPLIT_PERIOD',
    stageLabel,
    contractType: latestBucket.contract.contractType,
    internMonthIndex: latestBucket.comp.internMonthIndex,
    isSplitPeriod: true,
    splitSegments,
    isOfficialContract,
    hasSignedOfficialContract,
    baseSalary: latestBucket.comp.baseSalary,
    appliedProbationPct: latestBucket.comp.appliedProbationPct,
    appliedMonthSalary: effectiveMonthlySalary,
    totalWorkingDays,
    salaryByDays,
    fixedAllowanceDefault,
    contractInsuranceSalary
  };
};
