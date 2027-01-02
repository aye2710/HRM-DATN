import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware';
import { getVnNowParts } from '../../utils/date';
import {
  assertJobHasOpenSlots,
  RecruitmentLimitError
} from '../../utils/recruitment.helper';
import { hireCandidateTx } from '../../services/recruitment.service';
import { sendWelcomeAccountEmail } from '../../utils/mailer';
import { createAuditLog } from '../../utils/audit';

const router = Router();

// ==========================================
// 1. PUBLIC ENDPOINTS (Cổng Tuyển Dụng Ứng Viên)
// ==========================================

const cvUploadLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 10,
  keyPrefix: 'upload-cv',
  message: 'Bạn đã tải lên quá nhiều CV trong 5 phút. Vui lòng thử lại sau.'
});

const trackLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  keyPrefix: 'track-candidate',
  message: 'Bạn đã tra cứu hồ sơ quá nhiều lần. Vui lòng thử lại sau vài phút.'
});

const applyLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  keyPrefix: 'apply-candidate',
  message: 'Bạn đã nộp quá nhiều hồ sơ trong thời gian ngắn. Vui lòng thử lại sau.'
});

const isValidCvUrl = (raw?: string | null): boolean => {
  if (!raw) return true;
  const s = String(raw).trim();
  if (!s) return true;
  if (s.startsWith('/uploads/cvs/') && !s.includes('..')) return true;
  return /^https?:\/\/[^\s]+$/i.test(s);
};

const hasValidCvMagicBytes = (buf: Buffer, ext: string): boolean => {
  if (buf.length < 4) return false;
  // %PDF-
  if (ext === '.pdf') {
    return buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
  }
  // OLE Compound Document (.doc): D0 CF 11 E0
  if (ext === '.doc') {
    return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  }
  // ZIP / OOXML (.docx): 50 4B 03 04
  if (ext === '.docx') {
    return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  }
  return false;
};

// POST: Upload file CV thật (PDF/DOC/DOCX <= 5MB, kiểm tra magic bytes & rate-limit) lưu vào /uploads/cvs
router.post('/upload-cv', cvUploadLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { fileName, contentBase64 } = req.body;
    if (!fileName || !contentBase64) {
      return res.status(400).json({ error: 'Thiếu tên file hoặc nội dung tệp CV.' });
    }

    const cleanName = path.basename(String(fileName));
    const ext = path.extname(cleanName).toLowerCase();
    if (!['.pdf', '.doc', '.docx'].includes(ext)) {
      return res.status(400).json({ error: 'Chỉ chấp nhận tệp CV định dạng .PDF, .DOC hoặc .DOCX.' });
    }

    const rawBase64 = String(contentBase64).includes(',') ? String(contentBase64).split(',')[1] : String(contentBase64);
    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Kích thước tệp CV không hợp lệ hoặc vượt quá 5MB.' });
    }
    if (!hasValidCvMagicBytes(buffer, ext)) {
      return res.status(400).json({ error: `Nội dung tệp không khớp định dạng ${ext.toUpperCase()} hợp lệ (phát hiện tệp giả mạo phần mở rộng).` });
    }

    const cvDir = path.join(__dirname, '../../../uploads/cvs');
    if (!fs.existsSync(cvDir)) {
      fs.mkdirSync(cvDir, { recursive: true });
    }
    const safeBase = cleanName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    const savedName = `${Date.now()}_${safeBase}`;
    fs.writeFileSync(path.join(cvDir, savedName), buffer);

    return res.status(201).json({ cvUrl: `/uploads/cvs/${savedName}` });
  } catch (error) {
    console.error('Error uploading CV:', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tải lên tệp CV.' });
  }
});

// GET: Tra cứu trạng thái hồ sơ theo email và mã bảo mật (BR-CAN-08)
router.get('/track', trackLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const email = (req.query.email as string)?.trim().toLowerCase();
    const code = (req.query.code as string)?.trim();
    
    // Bắt buộc cả 2 yếu tố xác thực theo chuẩn BR-CAN-08
    if (!email || !code) {
      return res.status(400).json({ 
        error: 'Vui lòng cung cấp cả Địa chỉ Email và Mã hồ sơ bảo mật (hoặc SĐT đã đăng ký) để tra cứu.' 
      });
    }
    
    const cleanCode = code.replace(/^(LLA-APP-|LLA-|APP-)/i, '').trim();
    const isValidPrefixCode = /^[a-f0-9-]{8,}$/i.test(cleanCode);
    const isPhoneQuery = /^\+?\d[\d\s.-]{7,15}$/.test(code);
    if (!isValidPrefixCode && !isPhoneQuery) {
      return res.status(400).json({
        error: 'Mã hồ sơ phải đủ tối thiểu 8 ký tự (VD: LLA-XXXXXXXX) hoặc số điện thoại đã đăng ký.'
      });
    }

    const matchConditions: any[] = [];
    if (isValidPrefixCode) {
      matchConditions.push({ id: { startsWith: cleanCode, mode: 'insensitive' } });
    }
    if (isPhoneQuery) {
      matchConditions.push({ phone: { equals: code } });
    }
    
    const applications = await prisma.candidate.findMany({
      where: { 
        email: { equals: email, mode: 'insensitive' },
        OR: matchConditions
      },
      include: { 
        jobPosting: {
          select: {
            title: true,
            department: { select: { name: true } }
          }
        },
        interviews: {
          select: { scheduledAt: true, roundName: true, status: true, location: true },
          orderBy: { scheduledAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    if (applications.length === 0) {
      return res.status(404).json({ 
        error: 'Không tìm thấy hồ sơ nào khớp với Email và Mã xác thực bạn đã cung cấp.' 
      });
    }
    
    const safeData = applications.map(app => ({
      id: `LLA-${app.id.substring(0, 8).toUpperCase()}`,
      jobTitle: app.jobPosting?.title || 'Không rõ',
      department: app.jobPosting?.department?.name || '',
      status: app.status,
      appliedAt: app.createdAt || null,
      latestInterview: app.interviews.length > 0 ? {
        roundName: app.interviews[0].roundName,
        scheduledAt: app.interviews[0].scheduledAt,
        status: app.interviews[0].status
      } : null
    }));
    
    return res.json(safeData);
  } catch (error) {
    console.error('Error tracking candidate:', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi tra cứu hồ sơ.' });
  }
});

// POST: Nộp hồ sơ Ứng viên mới trực tuyến (UC-CAN-03-01 & BR-CAN-03, BR-CAN-04)
router.post('/', applyLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { name, email, phone, cvUrl, jobPostingId } = req.body;
    
    // 1. Validate Input cơ bản
    if (!name?.trim() || !email?.trim() || !jobPostingId?.trim()) {
      return res.status(400).json({ error: 'Họ tên, email và vị trí tuyển dụng không được để trống.' });
    }

    if (!isValidCvUrl(cvUrl)) {
      return res.status(400).json({ error: 'Đường dẫn CV không hợp lệ (chỉ chấp nhận tệp tải lên /uploads/cvs/ hoặc liên kết http/https).' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    }

    // 2. BR-CAN-01: Kiểm tra vị trí tuyển dụng có đang mở (PUBLISHED), đã đến ngày phát hành, chưa hết hạn (giờ VN) & còn chỉ tiêu
    const job = await prisma.jobPosting.findUnique({
      where: { id: jobPostingId.trim() },
      select: { id: true, status: true, title: true, publishDate: true, deadline: true }
    });

    const now = new Date();
    const vnToday = getVnNowParts(now);
    const vnTodayEndUtc = new Date(Date.UTC(vnToday.year, vnToday.month - 1, vnToday.day, 23, 59, 59, 999));

    if (!job || job.status !== 'PUBLISHED') {
      return res.status(400).json({ error: 'Vị trí tuyển dụng này hiện không mở tiếp nhận hồ sơ.' });
    }
    if (job.publishDate && new Date(job.publishDate) > vnTodayEndUtc) {
      return res.status(400).json({ error: 'Tin tuyển dụng này chưa tới ngày phát hành.' });
    }
    if (job.deadline && new Date(job.deadline) < vnToday.utcDate) {
      return res.status(400).json({ error: 'Tin tuyển dụng này đã hết hạn nộp hồ sơ.' });
    }
    await assertJobHasOpenSlots(prisma, job.id);

    // 3. BR-CAN-04: Kiểm tra chống nộp trùng lặp (Cùng email cho cùng 1 job)
    const existing = await prisma.candidate.findFirst({
      where: {
        email: cleanEmail,
        jobPostingId: job.id
      }
    });

    if (existing) {
      return res.status(409).json({ 
        error: 'Email của bạn đã nộp hồ sơ cho vị trí này rồi! Vui lòng theo dõi trong mục "Hồ sơ của tôi".' 
      });
    }

    // 4. BR-CAN-03: Cố định status = 'APPLIED' (Triệt tiêu Mass Assignment)
    const newCandidate = await prisma.candidate.create({
      data: { 
        name: name.trim(),
        email: cleanEmail,
        phone: phone ? phone.trim() : null,
        cvUrl: cvUrl ? cvUrl.trim() : null,
        jobPostingId: job.id,
        status: 'APPLIED'
      },
      include: {
        jobPosting: { select: { title: true } }
      }
    });

    const trackingCode = `LLA-${newCandidate.id.substring(0, 8).toUpperCase()}`;

    await createAuditLog({
      action: 'CREATE_CANDIDATE',
      tableName: 'Candidate',
      recordId: newCandidate.id,
      accountId: 'PUBLIC_PORTAL',
      details: `Ứng viên ${newCandidate.name} (${newCandidate.email}) nộp hồ sơ trực tuyến vào vị trí "${newCandidate.jobPosting?.title || ''}"`
    });

    return res.status(201).json({
      ...newCandidate,
      trackingCode,
      message: 'Nộp hồ sơ ứng tuyển thành công!'
    });
  } catch (error: any) {
    if (error instanceof RecruitmentLimitError) {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ 
        error: 'Email của bạn đã nộp hồ sơ cho vị trí này rồi! Vui lòng theo dõi trong mục "Hồ sơ của tôi".' 
      });
    }
    console.error("Lỗi khi thêm ứng viên:", error);
    return res.status(500).json({ error: 'Lỗi khi thêm ứng viên' });
  }
});

// ==========================================
// ==========================================
// 2. INTERNAL HR & ATS MANAGEMENT ENDPOINTS (Bắt buộc Token + Role)
// ==========================================
router.use(authenticateToken);
router.use(adminOnly);

// POST: HR tiếp nhận / tạo hồ sơ ứng viên nội bộ (không dính rate-limit public và ghi đúng accountId vào Audit Log)
router.post('/internal', async (req: any, res: Response): Promise<any> => {
  try {
    const { name, email, phone, cvUrl, jobPostingId } = req.body;

    if (!name?.trim() || !email?.trim() || !jobPostingId?.trim()) {
      return res.status(400).json({ error: 'Họ tên, email và vị trí tuyển dụng không được để trống.' });
    }
    if (!isValidCvUrl(cvUrl)) {
      return res.status(400).json({ error: 'Đường dẫn CV không hợp lệ (chỉ chấp nhận tệp tải lên /uploads/cvs/ hoặc liên kết http/https).' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    }

    const job = await prisma.jobPosting.findUnique({
      where: { id: String(jobPostingId).trim() },
      select: { id: true, status: true, title: true, publishDate: true, deadline: true }
    });

    const now = new Date();
    const vnToday = getVnNowParts(now);
    const vnTodayEndUtc = new Date(Date.UTC(vnToday.year, vnToday.month - 1, vnToday.day, 23, 59, 59, 999));

    if (!job || job.status !== 'PUBLISHED') {
      return res.status(400).json({ error: 'Vị trí tuyển dụng này hiện không ở trạng thái đang phát hành.' });
    }
    if (job.publishDate && new Date(job.publishDate) > vnTodayEndUtc) {
      return res.status(400).json({ error: 'Tin tuyển dụng này chưa tới ngày phát hành.' });
    }
    if (job.deadline && new Date(job.deadline) < vnToday.utcDate) {
      return res.status(400).json({ error: 'Tin tuyển dụng này đã hết hạn tiếp nhận hồ sơ.' });
    }
    await assertJobHasOpenSlots(prisma, job.id);

    const existing = await prisma.candidate.findFirst({
      where: { email: cleanEmail, jobPostingId: job.id }
    });
    if (existing) {
      return res.status(409).json({
        error: 'Ứng viên với email này đã tồn tại trong chiến dịch tuyển dụng đã chọn.'
      });
    }

    const newCandidate = await prisma.candidate.create({
      data: {
        name: String(name).trim(),
        email: cleanEmail,
        phone: phone ? String(phone).trim() : null,
        cvUrl: cvUrl ? String(cvUrl).trim() : null,
        jobPostingId: job.id,
        status: 'SOURCED'
      },
      include: {
        jobPosting: { select: { title: true } }
      }
    });

    await createAuditLog({
      action: 'CREATE_CANDIDATE_INTERNAL',
      tableName: 'Candidate',
      recordId: newCandidate.id,
      accountId: req.user?.accountId,
      details: `HR tạo hồ sơ ứng viên nội bộ ${newCandidate.name} (${newCandidate.email}) cho vị trí "${newCandidate.jobPosting?.title || ''}"`
    });

    return res.status(201).json(newCandidate);
  } catch (error: any) {
    if (error instanceof RecruitmentLimitError) {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({
        error: 'Ứng viên với email này đã tồn tại trong chiến dịch tuyển dụng đã chọn.'
      });
    }
    console.error('Lỗi khi HR thêm ứng viên nội bộ:', error);
    return res.status(500).json({ error: 'Lỗi khi thêm ứng viên' });
  }
});

// GET: Lấy danh sách Ứng viên (cho ATS Kanban)
router.get('/', async (req: Request, res: Response) => {
  try {
    const candidates = await prisma.candidate.findMany({
      include: {
        jobPosting: {
          include: {
            department: true,
            position: true
          }
        },
        offer: true,
        preOnboarding: true,
        interviews: {
          include: { feedbacks: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(candidates);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách ứng viên' });
  }
});

// Bảng kiểm tra chuyển trạng thái hợp lệ trong phễu tuyển dụng (BR-REC-02-01)
const validTransitions: Record<string, string[]> = {
  SOURCED: ['SCREENING', 'REJECTED'],
  APPLIED: ['SCREENING', 'SOURCED', 'REJECTED'],
  SCREENING: ['INTERVIEWING', 'REJECTED'],
  INTERVIEWING: ['OFFERING', 'REJECTED'],
  OFFERING: ['HIRED', 'REJECTED'],
  HIRED: [], // Tuyệt đối không cho phép kéo lùi khi đã tuyển dụng
  REJECTED: ['SOURCED', 'APPLIED', 'SCREENING'] // Cho phép kích hoạt lại hồ sơ
};

// PUT: Cập nhật Ứng viên (chuyển trạng thái kéo thả Kanban hoặc sửa thông tin)
router.put('/:id', async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { name, email, phone, cvUrl, jobPostingId, status } = req.body;
    
    // Tìm ứng viên hiện tại
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      include: {
        jobPosting: { include: { department: true, position: true } },
        offer: true,
        preOnboarding: true
      }
    });

    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ ứng viên.' });
    }

    // 0. Chặn sửa Email/JobPosting khi ứng viên đã HIRED & kiểm tra cvUrl/email hợp lệ
    if (candidate.status === 'HIRED') {
      const emailChanged = email !== undefined && String(email).trim().toLowerCase() !== candidate.email.toLowerCase();
      const jobChanged = jobPostingId !== undefined && String(jobPostingId || '') !== String(candidate.jobPostingId || '');
      if (emailChanged || jobChanged) {
        return res.status(400).json({
          error: 'Ứng viên đã được tiếp nhận chính thức (HIRED), không thể thay đổi Email hoặc Chiến dịch tuyển dụng.'
        });
      }
    }
    if (cvUrl !== undefined && !isValidCvUrl(cvUrl)) {
      return res.status(400).json({
        error: 'Đường dẫn CV không hợp lệ (chỉ chấp nhận tệp /uploads/cvs/ hoặc liên kết http/https).'
      });
    }
    if (email !== undefined) {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
      }
    }

    // 1. Kiểm tra quy tắc chuyển trạng thái (BR-REC-02-01 Strict Pipeline)
    if (status && status !== candidate.status) {
      if (candidate.status === 'HIRED') {
        return res.status(400).json({ 
          error: 'Ứng viên đã được tiếp nhận chính thức (HIRED), không thể thay đổi trạng thái hoặc lùi quy trình!' 
        });
      }

      const allowedNext = validTransitions[candidate.status] || [];
      if (!allowedNext.includes(status)) {
        return res.status(400).json({ 
          error: `Quy trình tuyển dụng không hợp lệ: Không thể di chuyển hồ sơ từ [${candidate.status}] sang [${status}]. Chỉ được phép chuyển tiếp vòng sau hoặc Đánh dấu từ chối (REJECTED).` 
        });
      }
    }

    // 2. Xử lý trường hợp chuyển sang HIRED (dùng chung hireCandidateTx có khóa slot & quota phòng ban)
    if (status === 'HIRED' && candidate.status !== 'HIRED') {
      const result = await prisma.$transaction(async (tx) => {
        return hireCandidateTx(tx, {
          candidateId: id,
          changeReason: 'Tuyển mới (New Hire - Auto Provisioned)'
        });
      });

      if (result.candidateEmail && result.accountInfo.temporaryPassword) {
        sendWelcomeAccountEmail({
          to: result.candidateEmail,
          fullName: result.newEmployee.fullName,
          employeeCode: result.newEmployee.code,
          username: result.accountInfo.username,
          temporaryPassword: result.accountInfo.temporaryPassword,
          positionTitle: result.positionTitle || 'Nhân sự mới',
          departmentName: result.departmentName || 'Công ty TNHH LLA'
        }).catch((err) => console.error('Lỗi khi gửi email chào mừng:', err));
      }

      await createAuditLog({
        action: 'ACCEPT_OFFER_HIRE',
        tableName: 'Candidate',
        recordId: id,
        accountId: (req as any).user?.accountId,
        details: `Tiếp nhận ứng viên ${result.newEmployee.fullName} (${result.newEmployee.code}) từ bảng ATS sang Onboarding`
      });

      return res.json(result.updatedCandidate);
    }

    // 3. Các trường hợp cập nhật thông thường khác (nếu chuyển REJECTED thì tự động hủy lịch PV & Offer đang mở)
    const isTransitioningToRejected = status === 'REJECTED' && candidate.status !== 'REJECTED';
    const updatedCandidate = await prisma.$transaction(async (tx) => {
      const updated = await tx.candidate.update({
        where: { id },
        data: {
          name: name !== undefined ? String(name).trim() : undefined,
          email: email !== undefined ? String(email).toLowerCase().trim() : undefined,
          phone: phone !== undefined ? (phone ? String(phone).trim() : null) : undefined,
          cvUrl: cvUrl !== undefined ? (cvUrl ? String(cvUrl).trim() : null) : undefined,
          jobPostingId: jobPostingId !== undefined ? (jobPostingId as string) : undefined,
          status: status !== undefined ? (status as any) : undefined
        }
      });

      if (isTransitioningToRejected) {
        await tx.interviewRound.updateMany({
          where: {
            candidateId: id,
            status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED'] }
          },
          data: {
            status: 'CANCELLED',
            candidateResponse: 'Hệ thống tự động hủy do hồ sơ ứng viên đã chuyển sang Từ chối (REJECTED).'
          }
        });
        await tx.jobOffer.updateMany({
          where: {
            candidateId: id,
            status: 'PENDING'
          },
          data: {
            status: 'REJECTED',
            declineReason: 'Hệ thống tự động hủy do hồ sơ ứng viên đã chuyển sang Từ chối (REJECTED).',
            respondedAt: new Date()
          }
        });
      }

      return updated;
    });

    await createAuditLog({
      action: 'UPDATE_CANDIDATE',
      tableName: 'Candidate',
      recordId: updatedCandidate.id,
      accountId: (req as any).user?.accountId,
      details: `Cập nhật ứng viên ${updatedCandidate.name} (trạng thái: ${updatedCandidate.status})`
    });

    return res.json(updatedCandidate);
  } catch (error: any) {
    if (error instanceof RecruitmentLimitError) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Lỗi cập nhật ứng viên:", error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Mã nhân viên, CCCD hoặc email đã tồn tại trong hệ thống.' });
    }
    return res.status(500).json({ error: error.message || 'Lỗi khi cập nhật ứng viên.' });
  }
});

export default router;
