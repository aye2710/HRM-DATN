import { prisma } from '../db';
import { getVnNowParts, parseCalendarDateToUtc } from '../utils/date';
import { getSettingValue } from '../routes/system/setting.routes';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Parse chuỗi tiền tệ an toàn (hỗ trợ cả "10.000.000", "10,000,000", "10000000.50", hoặc số thuần).
 */
export function parseSalaryNum(raw: any, fallback = -1): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : fallback;
  }
  const str = String(raw).trim().replace(/\s+/g, '');
  if (!str) return fallback;

  // Nếu có đúng 1 dấu chấm ở phần thập phân (VD: "10000000.5" hoặc "10000000.00") và không có dấu phẩy
  if (/^-?\d+\.\d{1,2}$/.test(str)) {
    const n = Number(str);
    return Number.isFinite(n) ? Math.round(n) : fallback;
  }
  // Nếu có dấu phẩy phân cách hàng nghìn và 1 dấu chấm thập phân (VD: "10,000,000.50")
  if (/^-?\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(str)) {
    const n = Number(str.replace(/,/g, ''));
    return Number.isFinite(n) ? Math.round(n) : fallback;
  }
  // Kiểu Việt Nam phân cách hàng nghìn bằng dấu chấm hoặc phẩy (VD: "10.000.000")
  const cleaned = str.replace(/[.,]/g, '').replace(/[^\d-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Kiểm tra tuân thủ Bộ luật Lao động 2019 & quy chế LLA cho Hợp đồng lao động
 * (dùng chung cho POST /api/contracts, PATCH /api/contracts/:id và POST /api/contracts/bulk-import).
 */
export async function validateContractCompliance(params: {
  employeeId: string;
  highestEducation?: string | null;
  contractType: string;
  baseSalary: number;
  allowance?: number;
  insuranceSalary?: number | null;
  startDate: Date;
  endDate: Date | null;
  excludeContractId?: string;
  dbClient?: any;
}): Promise<{ ok: true; normalizedEndDate: Date | null } | { ok: false; error: string }> {
  const {
    employeeId,
    highestEducation,
    contractType,
    baseSalary,
    allowance = 0,
    insuranceSalary,
    startDate,
    endDate,
    excludeContractId,
    dbClient = prisma
  } = params;

  const ALLOWED_TYPES = ['INTERNSHIP', 'PROBATION', 'OFFICIAL_1Y', 'INDEFINITE'];
  if (!ALLOWED_TYPES.includes(contractType)) {
    return { ok: false, error: `Loại hợp đồng "${contractType}" không hợp lệ.` };
  }

  // Quy chế LLA đã chốt: mọi hợp đồng yêu cầu baseSalary > 0 (Thực tập mặc định gợi ý 800.000đ)
  if (!Number.isFinite(baseSalary) || baseSalary <= 0) {
    return { ok: false, error: 'Mức lương cơ bản hợp đồng bắt buộc phải lớn hơn 0 VNĐ.' };
  }
  if (!Number.isFinite(allowance) || allowance < 0) {
    return { ok: false, error: 'Phụ cấp hợp đồng không được âm.' };
  }
  if (insuranceSalary !== undefined && insuranceSalary !== null && (!Number.isFinite(insuranceSalary) || insuranceSalary < 0)) {
    return { ok: false, error: 'Mức lương đóng BHXH không được âm.' };
  }

  const startParsed = parseCalendarDateToUtc(startDate);
  if (!startParsed) {
    return { ok: false, error: 'Ngày bắt đầu hợp đồng không hợp lệ.' };
  }
  let normalizedEndDate: Date | null = endDate;
  if (contractType === 'INDEFINITE') {
    normalizedEndDate = null;
  } else if (normalizedEndDate) {
    const endParsed = parseCalendarDateToUtc(normalizedEndDate);
    if (!endParsed) {
      return { ok: false, error: 'Ngày kết thúc hợp đồng không hợp lệ.' };
    }
    if (endParsed.utcDate < startParsed.utcDate) {
      return { ok: false, error: 'Ngày kết thúc hợp đồng không thể trước ngày bắt đầu.' };
    }
  }

  // Khoản 1 & 2 Điều 20 BLLĐ 2019: HĐ xác định thời hạn bắt buộc có ngày kết thúc (tối đa 36 tháng) & tối đa 2 lần ký
  if (contractType === 'OFFICIAL_1Y') {
    if (!normalizedEndDate) {
      return {
        ok: false,
        error: 'Hợp đồng xác định thời hạn bắt buộc phải có ngày kết thúc (tối đa 36 tháng theo Khoản 1 Điều 20 BLLĐ 2019).'
      };
    }
    const endParsed = parseCalendarDateToUtc(normalizedEndDate)!;
    const maxEnd36Months = new Date(Date.UTC(startParsed.year, startParsed.month - 1 + 36, startParsed.day));
    if (endParsed.utcDate > maxEnd36Months) {
      return {
        ok: false,
        error: 'Thời hạn Hợp đồng xác định thời hạn không được vượt quá 36 tháng (Khoản 1 Điều 20 BLLĐ 2019).'
      };
    }

    const maxDefinite = Number(await getSettingValue('MAX_DEFINITE_CONTRACTS', 2)) || 2;
    const definiteCount = await dbClient.contract.count({
      where: {
        employeeId,
        contractType: 'OFFICIAL_1Y',
        status: { in: ['ACTIVE', 'EXPIRED', 'TERMINATED'] },
        ...(excludeContractId ? { id: { not: excludeContractId } } : {})
      }
    });
    if (definiteCount >= maxDefinite) {
      return {
        ok: false,
        error: `Theo Khoản 2 Điều 20 BLLĐ 2019, nhân sự này đã ký đủ ${maxDefinite} lần Hợp đồng xác định thời hạn. Lần ký tiếp theo bắt buộc là Hợp đồng không xác định thời hạn (INDEFINITE).`
      };
    }
  }

  // Điều 25 BLLĐ 2019: Thời gian thử việc tính inclusive (cả ngày đầu và ngày cuối)
  if (contractType === 'PROBATION') {
    if (!normalizedEndDate) {
      return { ok: false, error: 'Hợp đồng thử việc bắt buộc phải có ngày kết thúc (Điều 25 BLLĐ 2019).' };
    }
    const endParsed = parseCalendarDateToUtc(normalizedEndDate)!;
    const probUniDays = Number(await getSettingValue('PROBATION_PERIOD_DAYS', 60)) || 60;
    const probColDays = Number(await getSettingValue('PROBATION_PERIOD_COLLEGE', 30)) || 30;
    const edu = String(highestEducation || '').toLowerCase();
    const isVocational =
      (edu.includes('trung cấp') || edu.includes('sơ cấp')) &&
      !edu.includes('cao đẳng') &&
      !edu.includes('đại học');
    const maxProbationDays = isVocational ? probColDays : probUniDays;

    const inclusiveDays = Math.round((endParsed.utcDate.getTime() - startParsed.utcDate.getTime()) / MS_PER_DAY) + 1;
    if (inclusiveDays > maxProbationDays) {
      return {
        ok: false,
        error: `Thời gian thử việc vượt quá giới hạn tối đa theo Điều 25 BLLĐ 2019 (Tối đa ${maxProbationDays} ngày tính cả hai đầu mút, hiện tại: ${inclusiveDays} ngày).`
      };
    }
  } else if (contractType === 'INTERNSHIP') {
    if (!normalizedEndDate) {
      return { ok: false, error: 'Hợp đồng thực tập bắt buộc phải có ngày kết thúc.' };
    }
    const endParsed = parseCalendarDateToUtc(normalizedEndDate)!;
    const maxInternDays = Number(await getSettingValue('MAX_INTERNSHIP_DAYS', 93)) || 93;
    const inclusiveDays = Math.round((endParsed.utcDate.getTime() - startParsed.utcDate.getTime()) / MS_PER_DAY) + 1;
    if (inclusiveDays > maxInternDays) {
      return {
        ok: false,
        error: `Thời gian thực tập vượt quá giới hạn tối đa theo quy định công ty (Tối đa ${maxInternDays} ngày, hiện tại: ${inclusiveDays} ngày).`
      };
    }
  }

  return { ok: true, normalizedEndDate };
}

/**
 * Tự động chuyển các hợp đồng ACTIVE đã thực sự qua ngày kết thúc theo lịch Việt Nam (UTC+7)
 * sang EXPIRED, và chuyển hợp đồng cũ sang EXPIRED khi hợp đồng tương lai kế tiếp đến ngày startDate.
 */
export const expireOverdueContracts = async (employeeId?: string) => {
  const vnToday = getVnNowParts();
  const expiredRes = await prisma.contract.updateMany({
    where: {
      ...(employeeId ? { employeeId } : {}),
      status: 'ACTIVE',
      endDate: {
        lt: vnToday.utcDate
      }
    },
    data: {
      status: 'EXPIRED'
    }
  });

  // Nếu nhân sự có nhiều hơn 1 HĐ ACTIVE đã đến hiệu lực (do HĐ tương lai vừa tới ngày startDate), đóng HĐ cũ sang EXPIRED
  const activeContracts = await prisma.contract.findMany({
    where: {
      ...(employeeId ? { employeeId } : {}),
      status: 'ACTIVE',
      startDate: { lte: vnToday.utcDate }
    },
    select: {
      id: true,
      employeeId: true,
      contractType: true,
      startDate: true,
      endDate: true,
      employee: { select: { status: true, officialJoinDate: true } }
    },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }]
  });

  const seenEmp = new Set<string>();
  const oldIdsToExpire: string[] = [];
  for (const c of activeContracts) {
    if (seenEmp.has(c.employeeId)) {
      oldIdsToExpire.push(c.id);
    } else {
      seenEmp.add(c.employeeId);
    }
  }

  if (oldIdsToExpire.length > 0) {
    await prisma.contract.updateMany({
      where: { id: { in: oldIdsToExpire } },
      data: { status: 'EXPIRED' }
    });
  }

  return expiredRes;
};
