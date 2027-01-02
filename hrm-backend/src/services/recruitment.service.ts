import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import {
  assertJobHasOpenSlots,
  autoCloseJobIfFilled,
  RecruitmentLimitError,
  generateUniqueEmployeeCode,
  generateUniqueUsername,
  buildInitialContractEndDate
} from '../utils/recruitment.helper';
import { getSettingValue, parseSettingNumber } from '../routes/system/setting.routes';
import { getVnNowParts } from '../utils/date';

export const isValidCccd = (raw?: string | null): boolean => {
  const s = String(raw || '').trim();
  return /^\d{9}(\d{3})?$/.test(s);
};

export interface HireCandidateParams {
  candidateId: string;
  employeeCode?: string;
  joinDate?: string | Date;
  cccd?: string;
  baseSalary?: number | string;
  contractType?: string;
  departmentId?: string;
  positionId?: string;
  changeReason?: string;
}

export interface HireCandidateResult {
  updatedCandidate: any;
  newEmployee: any;
  accountInfo: { username: string; temporaryPassword: string };
  candidateEmail: string | null;
  candidateName: string;
  positionTitle?: string | null;
  departmentName?: string | null;
}

const ALLOWED_CONTRACT_TYPES = ['INTERNSHIP', 'PROBATION', 'OFFICIAL_1Y', 'INDEFINITE'] as const;

/**
 * Nghiệp vụ tiếp nhận ứng viên thành nhân viên chính thức (HIRED -> ONBOARDING).
 * Dùng chung cho cả ATS Kanban (PUT /api/candidates/:id) và Offer Accept (POST /api/offers/accept).
 * Đảm bảo khóa slot chiến dịch + khóa định biên phòng ban bằng PostgreSQL advisory lock.
 */
export async function hireCandidateTx(
  tx: Prisma.TransactionClient,
  params: HireCandidateParams
): Promise<HireCandidateResult> {
  const {
    candidateId,
    employeeCode,
    joinDate,
    cccd,
    baseSalary,
    contractType,
    departmentId,
    positionId,
    changeReason
  } = params;

  // Khóa ứng viên để chống bấm đúp tiếp nhận đồng thời
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cand:${candidateId}`}))`;

  const candidate = await tx.candidate.findUnique({
    where: { id: candidateId },
    include: {
      jobPosting: {
        include: { department: true, position: true }
      },
      offer: true,
      preOnboarding: true
    }
  });

  if (!candidate) {
    throw new RecruitmentLimitError('Không tìm thấy thông tin ứng viên.');
  }
  if (candidate.status === 'HIRED') {
    throw new RecruitmentLimitError('Ứng viên này đã được tiếp nhận thành nhân viên chính thức trước đó!');
  }
  if (candidate.status === 'REJECTED' || candidate.offer?.status === 'REJECTED') {
    throw new RecruitmentLimitError('Ứng viên hoặc thư mời Offer này đã bị từ chối/hủy trước đó.');
  }
  if (candidate.status !== 'OFFERING') {
    throw new RecruitmentLimitError(`Ứng viên đang ở vòng [${candidate.status}], chỉ có thể tiếp nhận từ vòng OFFERING.`);
  }
  if (!candidate.offer || candidate.offer.status !== 'ACCEPTED') {
    throw new RecruitmentLimitError('Chỉ có thể tiếp nhận (HIRED) ứng viên đã chấp thuận Thư mời nhận việc (Offer ACCEPTED).');
  }

  const targetDeptId = departmentId || candidate.jobPosting?.departmentId || null;
  const targetPosId = positionId || candidate.jobPosting?.positionId || null;

  // Khóa chiến dịch tuyển dụng và phòng ban đích theo thứ tự ổn định tránh deadlock
  if (candidate.jobPostingId) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`job:${candidate.jobPostingId}`}))`;
    await assertJobHasOpenSlots(tx, candidate.jobPostingId);
  }

  if (targetDeptId) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`dept:${targetDeptId}`}))`;
    const dept = await tx.department.findUnique({
      where: { id: targetDeptId },
      select: { name: true, quota: true, status: true }
    });
    if (!dept) {
      throw new RecruitmentLimitError('Phòng ban tiếp nhận không tồn tại trong hệ thống.');
    }
    if (dept.status !== 'ACTIVE') {
      throw new RecruitmentLimitError(`Phòng ban "${dept.name}" hiện đã ngừng hoạt động, không thể tiếp nhận nhân sự mới.`);
    }
    if (dept.quota > 0) {
      const activeCount = await tx.employee.count({
        where: { departmentId: targetDeptId, status: { not: 'RESIGNED' } }
      });
      if (activeCount >= dept.quota) {
        throw new RecruitmentLimitError(`Phòng ban "${dept.name}" đã đủ định biên nhân sự (${activeCount}/${dept.quota}).`);
      }
    }
  }

  const po = candidate.preOnboarding;
  const offer = candidate.offer;

  // CCCD chấp nhận 9 hoặc 12 chữ số theo quy tắc đã chốt
  const finalCccd = po?.cccd ? String(po.cccd).trim() : (cccd ? String(cccd).trim() : '');
  if (!isValidCccd(finalCccd)) {
    throw new RecruitmentLimitError('Số CMND/CCCD bắt buộc phải có 9 hoặc 12 chữ số (kiểm tra hồ sơ Pre-Onboarding hoặc bổ sung khi tiếp nhận).');
  }

  const parsedJoinDate = new Date(joinDate || offer?.startDate || new Date());
  if (isNaN(parsedJoinDate.getTime())) {
    throw new RecruitmentLimitError('Ngày nhận việc không hợp lệ.');
  }

  // Kiểm tra trùng Employee theo email (không phân biệt hoa/thường) hoặc CCCD
  const duplicateEmp = await tx.employee.findFirst({
    where: {
      OR: [
        { email: { equals: candidate.email, mode: 'insensitive' } },
        { cccd: finalCccd }
      ]
    }
  });
  if (duplicateEmp) {
    throw new RecruitmentLimitError(`Đã tồn tại hồ sơ nhân viên ${duplicateEmp.fullName} (${duplicateEmp.code}) trùng Email hoặc số CCCD.`);
  }

  // Mã nhân viên duy nhất
  let finalCode = employeeCode ? String(employeeCode).trim().toUpperCase() : '';
  if (finalCode) {
    const dupCode = await tx.employee.findUnique({ where: { code: finalCode }, select: { id: true } });
    if (dupCode) {
      throw new RecruitmentLimitError(`Mã nhân viên "${finalCode}" đã tồn tại trong hệ thống.`);
    }
  } else {
    finalCode = await generateUniqueEmployeeCode(tx);
  }

  // Lương cơ bản hợp đồng > 0
  const finalSalary =
    baseSalary !== undefined && baseSalary !== null && baseSalary !== ''
      ? Number(baseSalary)
      : Number(offer.baseSalary);
  if (!Number.isFinite(finalSalary) || finalSalary <= 0) {
    throw new RecruitmentLimitError('Mức lương hợp đồng phải là số dương lớn hơn 0.');
  }

  const finalContractType = String(contractType || offer.contractType || 'PROBATION').toUpperCase();
  if (!ALLOWED_CONTRACT_TYPES.includes(finalContractType as any)) {
    throw new RecruitmentLimitError('Loại hợp đồng lao động không hợp lệ.');
  }

  const probationDays = parseSettingNumber(await getSettingValue('PROBATION_PERIOD_DAYS', 60), 60, { min: 1 });
  const internDays = parseSettingNumber(await getSettingValue('MAX_INTERNSHIP_DAYS', 93), 93, { min: 1 });
  const contractEndDate = buildInitialContractEndDate(finalContractType, parsedJoinDate, probationDays, internDays);

  // 1. Tạo Employee (ONBOARDING) kế thừa toàn bộ Pre-Onboarding
  const newEmployee = await tx.employee.create({
    data: {
      code: finalCode,
      fullName: candidate.name,
      email: candidate.email,
      phone: candidate.phone,
      cccd: finalCccd,
      gender: po?.gender || null,
      dateOfBirth: po?.dateOfBirth ? new Date(po.dateOfBirth) : null,
      address: po?.address || null,
      permanentAddress: po?.address || null,
      nationality: po?.nationality || 'Việt Nam',
      maritalStatus: po?.maritalStatus || null,
      taxCode: po?.taxCode || null,
      bankName: po?.bankName || null,
      bankAccount: po?.bankAccount || null,
      socialInsurance: po?.socialInsurance || null,
      healthInsurance: po?.healthInsurance || null,
      emergencyContactName: po?.emergencyContactName || null,
      emergencyContactPhone: po?.emergencyContactPhone || null,
      emergencyContactRelation: po?.emergencyContactRelation || null,
      status: 'ONBOARDING',
      joinDate: parsedJoinDate,
      probationStartDate: finalContractType === 'PROBATION' ? parsedJoinDate : null,
      probationEndDate: finalContractType === 'PROBATION' ? contractEndDate : null,
      departmentId: targetDeptId,
      positionId: targetPosId
    }
  });

  // 2. Tạo Hợp đồng lao động đầu tiên
  const vnYear = getVnNowParts().year;
  await tx.contract.create({
    data: {
      employeeId: newEmployee.id,
      contractNumber: `HĐLĐ-${vnYear}/${finalCode}/LLA`,
      contractType: finalContractType as any,
      baseSalary: finalSalary,
      startDate: parsedJoinDate,
      endDate: contractEndDate,
      status: 'ACTIVE'
    }
  });

  // 3. Tạo Lịch sử công tác ban đầu
  await tx.employmentHistory.create({
    data: {
      employeeId: newEmployee.id,
      departmentId: targetDeptId,
      positionId: targetPosId,
      changeReason: changeReason || 'Tuyển mới (New Hire)',
      salary: finalSalary,
      effectiveDate: parsedJoinDate
    }
  });

  // 4. Tự động cấp Tài khoản Cổng nhân sự (Role EMPLOYEE, mật khẩu ngẫu nhiên an toàn)
  let employeeRole = await tx.role.findFirst({ where: { name: 'EMPLOYEE' } });
  if (!employeeRole) {
    employeeRole = await tx.role.create({
      data: { name: 'EMPLOYEE', description: 'Nhân viên công ty' }
    });
  }
  const username = await generateUniqueUsername(tx, finalCode.toLowerCase());
  const tempPassword = 'LLA@' + crypto.randomBytes(4).toString('hex').toUpperCase();
  const hashedPassword = await bcrypt.hash(tempPassword, 10);

  await tx.account.create({
    data: {
      username,
      password: hashedPassword,
      employeeId: newEmployee.id,
      roleId: employeeRole.id,
      isActive: true,
      mustChangePassword: true
    }
  });

  // 5. Cập nhật trạng thái Candidate -> HIRED
  const updatedCandidate = await tx.candidate.update({
    where: { id: candidateId },
    data: { status: 'HIRED' },
    include: {
      jobPosting: {
        include: { department: true, position: true }
      }
    }
  });

  // 6. Đóng tin tuyển dụng nếu đã tuyển đủ chỉ tiêu
  if (candidate.jobPostingId) {
    await autoCloseJobIfFilled(tx, candidate.jobPostingId);
  }

  return {
    updatedCandidate,
    newEmployee,
    accountInfo: { username, temporaryPassword: tempPassword },
    candidateEmail: candidate.email,
    candidateName: candidate.name,
    positionTitle: updatedCandidate.jobPosting?.position?.title,
    departmentName: updatedCandidate.jobPosting?.department?.name
  };
}
