import { Prisma } from '@prisma/client';
import { prisma } from '../db';

type PrismaLike = Prisma.TransactionClient | typeof prisma;

export class RecruitmentLimitError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'RecruitmentLimitError';
  }
}

/**
 * Kiểm tra chiến dịch tuyển dụng còn chỉ tiêu hay đã tuyển đủ số lượng yêu cầu.
 * Ném lỗi 400 nếu số nhân sự đã tuyển (HIRED) >= chỉ tiêu (amount).
 */
export async function assertJobHasOpenSlots(tx: PrismaLike, jobPostingId: string): Promise<{
  jobTitle: string;
  amount: number;
  hiredCount: number;
}> {
  const job = await tx.jobPosting.findUnique({
    where: { id: jobPostingId },
    select: { id: true, title: true, amount: true, status: true }
  });

  if (!job) {
    throw new RecruitmentLimitError('Không tìm thấy chiến dịch tuyển dụng liên kết.');
  }

  const hiredCount = await tx.candidate.count({
    where: { jobPostingId: job.id, status: 'HIRED' }
  });

  if (hiredCount >= job.amount) {
    throw new RecruitmentLimitError(
      `Chiến dịch "${job.title}" đã tuyển đủ chỉ tiêu (${hiredCount}/${job.amount}), không thể tuyển vượt quá số lượng yêu cầu.`
    );
  }

  return { jobTitle: job.title, amount: job.amount, hiredCount };
}

/**
 * Tự động đóng tin tuyển dụng khi số lượng ứng viên HIRED đạt đủ chỉ tiêu.
 */
export async function autoCloseJobIfFilled(tx: PrismaLike, jobPostingId: string): Promise<void> {
  const job = await tx.jobPosting.findUnique({
    where: { id: jobPostingId },
    select: { id: true, amount: true, status: true }
  });

  if (!job || job.status === 'CLOSED') return;

  const hiredCount = await tx.candidate.count({
    where: { jobPostingId: job.id, status: 'HIRED' }
  });

  if (hiredCount >= job.amount) {
    await tx.jobPosting.update({
      where: { id: job.id },
      data: { status: 'CLOSED' }
    });
  }
}

export async function generateUniqueEmployeeCode(tx: PrismaLike): Promise<string> {
  const existingEmployees = await tx.employee.findMany({
    where: { code: { startsWith: 'NV' } },
    select: { code: true }
  });
  let maxNum = existingEmployees.length;
  for (const e of existingEmployees) {
    const match = /^NV(\d+)$/i.exec(e.code || '');
    if (match) {
      const n = Number(match[1]);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  let nextNum = maxNum + 1;
  let code = `NV${String(nextNum).padStart(4, '0')}`;
  while (await tx.employee.findUnique({ where: { code } })) {
    nextNum++;
    code = `NV${String(nextNum).padStart(4, '0')}`;
  }
  return code;
}

export async function generateUniqueUsername(tx: PrismaLike, base: string): Promise<string> {
  const cleanBase = (base || 'nv').toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'nv';
  let candidate = cleanBase;
  let suffix = 1;
  while (await tx.account.findUnique({ where: { username: candidate } })) {
    candidate = `${cleanBase}_${suffix}`;
    suffix++;
  }
  return candidate;
}

export function buildInitialContractEndDate(contractType: string, startDate: Date, probationDays = 60, internDays = 93): Date | null {
  if (contractType === 'INDEFINITE') return null;
  const end = new Date(startDate);
  if (contractType === 'PROBATION') {
    end.setDate(end.getDate() + Math.max(0, probationDays - 1));
    return end;
  }
  if (contractType === 'INTERNSHIP') {
    end.setDate(end.getDate() + Math.max(0, internDays - 1));
    return end;
  }
  // OFFICIAL_1Y or others: tròn 1 năm dương lịch (tính inclusive, VD 01/01 -> 31/12)
  end.setFullYear(end.getFullYear() + 1);
  end.setDate(end.getDate() - 1);
  return end;
}

