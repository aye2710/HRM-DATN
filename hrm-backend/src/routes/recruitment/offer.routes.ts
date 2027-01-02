import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { sendWelcomeAccountEmail, sendJobOfferEmail } from '../../utils/mailer';
import { getSettingValue } from '../system/setting.routes';
import {
  assertJobHasOpenSlots,
  RecruitmentLimitError
} from '../../utils/recruitment.helper';
import { hireCandidateTx } from '../../services/recruitment.service';
import { createAuditLog } from '../../utils/audit';
import { getJwtSecret } from '../../utils/jwt';
import { getFrontendBaseUrl } from '../../utils/url';

const router = Router();
router.use(authenticateToken);
router.use(adminOnly);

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
    const canResendOffer = candidate.status === 'REJECTED' && Boolean(candidate.offer);
    if (!['INTERVIEWING', 'OFFERING'].includes(candidate.status) && !canResendOffer) {
      return res.status(400).json({
        error: `Chỉ có thể gửi Thư mời nhận việc (Offer) cho ứng viên ở vòng Phỏng vấn (INTERVIEWING), Đề nghị Offer (OFFERING), hoặc gửi lại Offer cho ứng viên đã từng nhận Offer. Trạng thái hiện tại: ${candidate.status}.`
      });
    }
    if (candidate.jobPosting?.status === 'CLOSED') {
      return res.status(400).json({ error: 'Tin tuyển dụng của ứng viên này đã đóng (CLOSED), không thể gửi Thư mời nhận việc.' });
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
            email: candidate.email,
            expEpoch: expiresAt.getTime()
          },
          JWT_SECRET,
          { expiresIn: `${offerExpiryDays}d` }
        );

        const portalBaseUrl = getFrontendBaseUrl();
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

    // Thực hiện Transaction dùng chung hireCandidateTx để đảm bảo toàn vẹn slot & quota
    const result = await prisma.$transaction(async (tx) => {
      return hireCandidateTx(tx, {
        candidateId,
        employeeCode,
        joinDate,
        cccd,
        baseSalary,
        contractType,
        departmentId,
        positionId,
        changeReason: 'Tuyển mới (New Hire)'
      });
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
    if (error instanceof RecruitmentLimitError) {
      return res.status(400).json({ error: error.message });
    }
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

