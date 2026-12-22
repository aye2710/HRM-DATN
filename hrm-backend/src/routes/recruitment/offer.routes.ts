import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { sendWelcomeAccountEmail, sendJobOfferEmail } from '../../utils/mailer';
import { getSettingValue, parseSettingNumber } from '../system/setting.routes';
import {
  assertJobHasOpenSlots,
  autoCloseJobIfFilled,
  RecruitmentLimitError,
  generateUniqueEmployeeCode,
  generateUniqueUsername,
  buildInitialContractEndDate
} from '../../utils/recruitment.helper';
import { createAuditLog } from '../../utils/audit';
import { getJwtSecret } from '../../utils/jwt';

const router = Router();
router.use(authenticateToken);
router.use(requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER'));

// Hàm tiện ích: Tự động kiểm tra và hủy các Offer quá hạn mà ứng viên chưa phản hồi
export const checkAndExpireOffers = async () => {
  try {
    const now = new Date();
    const expiredOffers = await prisma.jobOffer.findMany({
      where: {
        status: 'PENDING',
        expiresAt: {
          lte: now
        }
      }
    });

    if (expiredOffers.length > 0) {
      const expiredCandidateIds = expiredOffers.map((o) => o.candidateId);
      await prisma.$transaction(async (tx) => {
        await tx.jobOffer.updateMany({
          where: {
            id: { in: expiredOffers.map((o) => o.id) }
          },
          data: {
            status: 'REJECTED',
            declineReason: 'Hệ thống tự động hủy: Đã quá thời hạn phản hồi Thư mời nhận việc (Offer).'
          }
        });

        await tx.candidate.updateMany({
          where: {
            id: { in: expiredCandidateIds },
            status: 'OFFERING'
          },
          data: {
            status: 'REJECTED'
          }
        });
      });
    }
  } catch (error) {
    console.error('Error auto-expiring offers:', error);
  }
};

// GET: Lấy danh sách Offer và tình trạng phản hồi của Ứng viên
router.get('/', async (req: Request, res: Response) => {
  try {
    await checkAndExpireOffers();

    const candidates = await prisma.candidate.findMany({
      where: {
        OR: [
          { status: 'OFFERING' },
          { offer: { isNot: null } }
        ]
      },
      include: {
        jobPosting: {
          include: { department: true, position: true }
        },
        offer: true,
        preOnboarding: true
      },
      orderBy: { id: 'desc' }
    });
    res.json(candidates);
  } catch (error) {
    console.error("Lỗi khi lấy danh sách Offer:", error);
    res.status(500).json({ error: 'Lỗi khi lấy danh sách Offer' });
  }
});

// POST: HR Tạo & Gửi Offer cho Ứng viên (Thời hạn phản hồi theo OFFER_EXPIRY_DAYS, Lương thử việc >= PROBATION_SALARY_PERCENT theo Điều 26 BLLĐ)
router.post('/send-offer', async (req: Request, res: Response): Promise<any> => {
  try {
    const { candidateId, baseSalary, probationRate, startDate, contractType, notes } = req.body;

    if (!candidateId || baseSalary === undefined || baseSalary === null || !startDate) {
      return res.status(400).json({ error: 'Vui lòng nhập Lương thỏa thuận và Ngày dự kiến nhận việc.' });
    }

    const parsedSalary = Number(baseSalary);
    if (isNaN(parsedSalary) || parsedSalary <= 0) {
      return res.status(400).json({ error: 'Mức lương đề xuất phải lớn hơn 0.' });
    }

    const parsedStartDate = new Date(startDate);
    if (isNaN(parsedStartDate.getTime())) {
      return res.status(400).json({ error: 'Ngày dự kiến nhận việc không hợp lệ.' });
    }

    const allowedContractTypes = ['INTERNSHIP', 'PROBATION', 'OFFICIAL_1Y', 'INDEFINITE'];
    const finalContractType = contractType ? String(contractType) : 'PROBATION';
    if (!allowedContractTypes.includes(finalContractType)) {
      return res.status(400).json({ error: 'Loại hợp đồng không hợp lệ.' });
    }

    const rawMinRate = Number(await getSettingValue('PROBATION_SALARY_PERCENT', 85));
    const minProbationRate = isNaN(rawMinRate) ? 85 : rawMinRate;
    const rawExpiryDays = Number(await getSettingValue('OFFER_EXPIRY_DAYS', 3));
    const offerExpiryDays = isNaN(rawExpiryDays) || rawExpiryDays < 1 ? 3 : rawExpiryDays;

    const effectiveProbationRate = probationRate !== undefined && probationRate !== '' ? Number(probationRate) : minProbationRate;
    if (isNaN(effectiveProbationRate) || effectiveProbationRate < minProbationRate || effectiveProbationRate > 100) {
      return res.status(400).json({
        error: `Theo quy định Điều 26 Bộ luật Lao động 2019 và cấu hình công ty, tỷ lệ lương thử việc phải nằm trong khoảng ${minProbationRate}% - 100%.`
      });
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: {
        jobPosting: true,
        offer: true
      }
    });

    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin ứng viên.' });
    }

    if (candidate.status === 'HIRED') {
      return res.status(400).json({ error: 'Ứng viên này đã được tiếp nhận chính thức thành nhân viên, không thể gửi lại Offer.' });
    }
    if (candidate.status === 'REJECTED') {
      return res.status(400).json({ error: 'Ứng viên đang ở trạng thái Đã từ chối/Loại. Vui lòng kích hoạt lại hồ sơ trước khi gửi Offer.' });
    }
    if (candidate.offer?.status === 'ACCEPTED') {
      return res.status(400).json({ error: 'Ứng viên đã xác nhận đồng ý Offer trước đó, không thể ghi đè thành PENDING.' });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + offerExpiryDays * 24 * 60 * 60 * 1000); // Hạn phản hồi theo OFFER_EXPIRY_DAYS

    const result = await prisma.$transaction(async (tx) => {
      if (candidate.jobPostingId) {
        await assertJobHasOpenSlots(tx, candidate.jobPostingId);
      }

      // 1. Cập nhật hoặc tạo mới JobOffer
      const offer = await tx.jobOffer.upsert({
        where: { candidateId },
        create: {
          candidateId,
          baseSalary: parsedSalary,
          probationRate: effectiveProbationRate,
          startDate: parsedStartDate,
          contractType: finalContractType,
          notes: notes || null,
          status: 'PENDING',
          createdAt: now,
          expiresAt: expiresAt
        },
        update: {
          baseSalary: parsedSalary,
          probationRate: effectiveProbationRate,
          startDate: parsedStartDate,
          contractType: finalContractType,
          notes: notes || null,
          status: 'PENDING',
          respondedAt: null,
          declineReason: null,
          createdAt: now,
          expiresAt: expiresAt
        }
      });

      // 2. Chuyển trạng thái Candidate sang OFFERING
      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'OFFERING' }
      });

      return offer;
    });

    // Tự động tạo Magic Link và gửi email Job Offer tới Ứng viên
    if (candidate.email) {
      try {
        const JWT_SECRET = getJwtSecret();
        const magicToken = jwt.sign(
          {
            purpose: 'MAGIC_RESPONSE',
            type: 'OFFER',
            targetId: result.id,
            candidateId: candidate.id,
            email: candidate.email
          },
          JWT_SECRET,
          { expiresIn: `${offerExpiryDays}d` }
        );

        const portalBaseUrl = (process.env.FRONTEND_URL || (process.env.PORTAL_URL ? process.env.PORTAL_URL.replace(/\/+$/, '').replace(/\/employee\/login$/, '') : 'http://localhost:5173')).replace(/\/+$/, '');
        const magicLink = `${portalBaseUrl}/candidate/respond?token=${magicToken}`;

        sendJobOfferEmail({
          to: candidate.email,
          name: candidate.name,
          jobTitle: candidate.jobPosting?.title || 'Vị trí công việc',
          baseSalary: parsedSalary,
          probationRate: effectiveProbationRate,
          startDate: parsedStartDate,
          contractType: finalContractType,
          notes: notes || undefined,
          magicLink,
          expiresAt: expiresAt
        }).catch((err) => console.error('Lỗi gửi email Job Offer:', err));
      } catch (tokenErr) {
        console.error('Lỗi tạo token Offer:', tokenErr);
      }
    }

    await createAuditLog({
      action: 'SEND_OFFER',
      tableName: 'JobOffer',
      recordId: result.id,
      accountId: (req as any).user?.accountId,
      details: `Gửi Offer tới ứng viên ${candidateId} (mức lương: ${baseSalary || 'theo thỏa thuận'})`
    });

    return res.status(201).json({ message: `Đã gửi Thư mời nhận việc (Offer) tới Ứng viên (Hạn phản hồi ${offerExpiryDays} ngày)!`, offer: result });
  } catch (error: any) {
    if (error instanceof RecruitmentLimitError) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Lỗi khi gửi Offer:", error);
    return res.status(500).json({ error: error.message || 'Lỗi hệ thống khi gửi Offer.' });
  }
});

// POST: HR Tiếp nhận & Kích hoạt Nhân viên khi Ứng viên đến công ty (UC-REC-04-04 & BR-REC-04-03)
router.post('/accept', async (req: Request, res: Response): Promise<any> => {
  try {
    const { candidateId, employeeCode, joinDate, cccd, baseSalary, contractType, departmentId, positionId } = req.body;
    
    if (!candidateId) {
      return res.status(400).json({ error: 'Thiếu thông tin bắt buộc (candidateId).' });
    }

    // Thực hiện Transaction để đảm bảo tính toàn vẹn dữ liệu
    const result = await prisma.$transaction(async (tx) => {
      // 1. Lấy thông tin ứng viên kèm hồ sơ Pre-Onboarding & Offer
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
      if (!candidate) throw new Error("Không tìm thấy ứng viên.");

      // Kiểm tra xem ứng viên đã được tiếp nhận trước đó hoặc bị từ chối chưa
      if (candidate.status === 'HIRED') {
        throw new RecruitmentLimitError("Ứng viên này đã được tiếp nhận thành nhân viên chính thức trước đó!");
      }
      if (candidate.status === 'REJECTED' || candidate.offer?.status === 'REJECTED') {
        throw new RecruitmentLimitError("Ứng viên hoặc thư mời Offer này đã bị từ chối/hủy trước đó.");
      }
      if (candidate.status !== 'OFFERING') {
        throw new RecruitmentLimitError(`Ứng viên đang ở vòng [${candidate.status}], chỉ có thể tiếp nhận từ vòng OFFERING.`);
      }
      if (!candidate.offer || candidate.offer.status !== 'ACCEPTED') {
        throw new RecruitmentLimitError("Ứng viên chưa có Thư mời nhận việc (Offer) ở trạng thái ACCEPTED.");
      }
      if (candidate.offer.expiresAt && new Date() > new Date(candidate.offer.expiresAt) && candidate.offer.status !== 'ACCEPTED') {
        throw new RecruitmentLimitError("Thư mời nhận việc (Offer) đã hết hạn phản hồi.");
      }

      // Kiểm tra chiến dịch tuyển dụng còn chỉ tiêu hay đã tuyển đủ
      if (candidate.jobPostingId) {
        await assertJobHasOpenSlots(tx, candidate.jobPostingId);
      }

      const po = candidate.preOnboarding;
      const offer = candidate.offer;

      // Kiểm tra CCCD bắt buộc (12 chữ số)
      const finalCccd = po?.cccd ? String(po.cccd).trim() : (cccd ? String(cccd).trim() : '');
      if (!/^\d{12}$/.test(finalCccd)) {
        throw new Error("Số CCCD gắn chip bắt buộc phải đủ 12 chữ số (Kiểm tra hồ sơ Pre-Onboarding hoặc nhập bổ sung khi tiếp nhận).");
      }

      const parsedJoinDate = new Date(joinDate || offer?.startDate || new Date());
      if (isNaN(parsedJoinDate.getTime())) {
        throw new Error("Ngày nhận việc không hợp lệ.");
      }

      // Kiểm tra trùng Employee theo email hoặc CCCD
      const duplicateEmp = await tx.employee.findFirst({
        where: {
          OR: [
            { email: candidate.email },
            { cccd: finalCccd }
          ]
        }
      });
      if (duplicateEmp) {
        throw new Error(`Đã tồn tại nhân viên ${duplicateEmp.fullName} (${duplicateEmp.code}) trùng Email hoặc số CCCD.`);
      }

      // Tự động sinh mã nhân viên nếu chưa truyền vào
      let finalCode = employeeCode ? String(employeeCode).trim() : '';
      if (!finalCode) {
        finalCode = await generateUniqueEmployeeCode(tx);
      }

      const finalSalary = baseSalary !== undefined && baseSalary !== null && baseSalary !== ''
        ? Number(baseSalary)
        : (offer ? Number(offer.baseSalary) : 10000000);
      if (!Number.isFinite(finalSalary) || finalSalary <= 0) {
        throw new Error("Mức lương hợp đồng phải lớn hơn 0.");
      }
      const targetDeptId = departmentId || candidate.jobPosting?.departmentId || null;
      if (targetDeptId) {
        const dept = await tx.department.findUnique({ where: { id: targetDeptId }, select: { name: true, quota: true } });
        if (dept && dept.quota > 0) {
          const activeCount = await tx.employee.count({ where: { departmentId: targetDeptId, status: { not: 'RESIGNED' } } });
          if (activeCount >= dept.quota) {
            throw new RecruitmentLimitError(`Phòng ban "${dept.name}" đã đủ định biên (${activeCount}/${dept.quota}).`);
          }
        }
      }
      const finalContractType = contractType || (offer?.contractType as any) || 'PROBATION';
      const contractStartDate = parsedJoinDate;
      const probationDays = parseSettingNumber(await getSettingValue('PROBATION_PERIOD_DAYS', 60), 60, { min: 1 });
      const internDays = parseSettingNumber(await getSettingValue('MAX_INTERNSHIP_DAYS', 93), 93, { min: 1 });
      const contractEndDate = buildInitialContractEndDate(finalContractType, contractStartDate, probationDays, internDays);

      // 2. Tạo bản ghi Nhân viên (Employee) với đầy đủ dữ liệu từ Pre-Onboarding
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
          status: 'ONBOARDING', // Đưa vào lộ trình Hội nhập để bàn giao thiết bị & tài khoản
          joinDate: contractStartDate,
          probationStartDate: finalContractType === 'PROBATION' ? contractStartDate : null,
          probationEndDate: finalContractType === 'PROBATION' ? contractEndDate : null,
          departmentId: departmentId || candidate.jobPosting?.departmentId || null,
          positionId: positionId || candidate.jobPosting?.positionId || null
        }
      });

      // 3. Tạo bản ghi Hợp đồng lao động đầu tiên
      await tx.contract.create({
        data: {
          employeeId: newEmployee.id,
          contractNumber: `HĐLĐ-${new Date().getFullYear()}/${finalCode}/LLA`,
          contractType: finalContractType,
          baseSalary: finalSalary,
          startDate: contractStartDate,
          endDate: contractEndDate,
          status: 'ACTIVE'
        }
      });

      // 3.5. Tạo bản ghi Lịch sử công tác ban đầu (EmploymentHistory)
      await tx.employmentHistory.create({
        data: {
          employeeId: newEmployee.id,
          departmentId: departmentId || candidate.jobPosting?.departmentId || null,
          positionId: positionId || candidate.jobPosting?.positionId || null,
          changeReason: 'Tuyển mới (New Hire)',
          salary: finalSalary,
          effectiveDate: contractStartDate
        }
      });

      // 3.6. Tự động tạo Tài khoản Cổng nhân sự (Role: EMPLOYEE)
      let employeeRole = await tx.role.findFirst({
        where: { name: 'EMPLOYEE' }
      });
      if (!employeeRole) {
        employeeRole = await tx.role.create({
          data: { name: 'EMPLOYEE', description: 'Nhân viên công ty' }
        });
      }

      const tempPassword = 'LLA@' + Math.floor(100000 + Math.random() * 900000);
      const hashedPassword = await bcrypt.hash(tempPassword, 10);
      const username = await generateUniqueUsername(tx, finalCode.toLowerCase());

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
      const accountInfo: { username: string; temporaryPassword: string } = { username, temporaryPassword: tempPassword };

      // 4. Đổi trạng thái Ứng viên thành HIRED
      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'HIRED' }
      });

      // 5. Nếu có offer, đánh dấu là ACCEPTED
      if (offer && offer.status !== 'ACCEPTED') {
        await tx.jobOffer.update({
          where: { id: offer.id },
          data: { status: 'ACCEPTED', respondedAt: new Date() }
        });
      }

      // 6. Tự động đóng Tin tuyển dụng nếu đã tuyển đủ chỉ tiêu
      if (candidate.jobPostingId) {
        await autoCloseJobIfFilled(tx, candidate.jobPostingId);
      }

      return {
        newEmployee,
        accountInfo,
        candidateEmail: candidate.email,
        candidateName: candidate.name,
        positionTitle: candidate.jobPosting?.position?.title,
        departmentName: candidate.jobPosting?.department?.name
      };
    });

    // 7. Gửi Email thông tin tài khoản tự động (Chạy nền - Không chặn API response)
    if (result.accountInfo?.temporaryPassword && result.candidateEmail) {
      sendWelcomeAccountEmail({
        to: result.candidateEmail,
        fullName: result.candidateName,
        employeeCode: result.newEmployee.code,
        username: result.accountInfo.username,
        temporaryPassword: result.accountInfo.temporaryPassword,
        positionTitle: result.positionTitle || 'Nhân sự mới',
        departmentName: result.departmentName || 'Công ty TNHH LLA'
      }).catch((err) => console.error("Lỗi khi gửi email chào mừng:", err));
    }

    await createAuditLog({
      action: 'ACCEPT_OFFER_HIRE',
      tableName: 'JobOffer',
      recordId: candidateId,
      accountId: (req as any).user?.accountId,
      details: `Tiếp nhận ứng viên ${result.newEmployee.fullName} (${result.newEmployee.code}) thành nhân viên`
    });

    return res.status(201).json({
      message: 'Kích hoạt hồ sơ nhân viên thành công!',
      employee: result.newEmployee,
      account: result.accountInfo
    });
  } catch (error: any) {
    console.error("Lỗi khi tiếp nhận ứng viên:", error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Mã nhân viên, CCCD hoặc email đã tồn tại trong hệ thống.' });
    }
    return res.status(400).json({ error: error.message || 'Lỗi hệ thống khi khởi tạo hồ sơ nhân viên.' });
  }
});

// POST: Từ chối / Hủy Offer (BR-REC-04-05: Ghi nhận lý do và thời gian)
router.post('/:id/reject', async (req: Request, res: Response): Promise<any> => {
  try {
    const candidateId = req.params.id as string;
    const declineReason = req.body.declineReason || req.body.reason || 'HR từ chối hoặc hủy Thư mời nhận việc.';

    const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin ứng viên.' });
    }
    if (candidate.status === 'HIRED') {
      return res.status(400).json({ error: 'Ứng viên đã được tiếp nhận chính thức (HIRED), không thể hủy Offer.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'REJECTED' }
      });
      await tx.jobOffer.updateMany({
        where: { candidateId },
        data: { 
          status: 'REJECTED', 
          declineReason,
          respondedAt: new Date() 
        }
      });
    });
    await createAuditLog({
      action: 'REJECT_OFFER',
      tableName: 'JobOffer',
      recordId: candidateId,
      accountId: (req as any).user?.accountId,
      details: `Từ chối / hủy Offer ứng viên ${candidateId}: ${declineReason}`
    });
    return res.json({ message: 'Đã hủy Offer thành công.' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi từ chối Offer' });
  }
});

export default router;

