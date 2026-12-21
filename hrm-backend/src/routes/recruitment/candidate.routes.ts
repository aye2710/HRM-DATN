import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware';
import {
  assertJobHasOpenSlots,
  autoCloseJobIfFilled,
  RecruitmentLimitError,
  generateUniqueEmployeeCode,
  generateUniqueUsername,
  buildInitialContractEndDate
} from '../../utils/recruitment.helper';
import { sendWelcomeAccountEmail } from '../../utils/mailer';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue, parseSettingNumber } from '../system/setting.routes';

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
router.get('/track', async (req: Request, res: Response): Promise<any> => {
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
    
    const applications = await prisma.candidate.findMany({
      where: { 
        email: { equals: email, mode: 'insensitive' },
        OR: [
          { id: { startsWith: cleanCode, mode: 'insensitive' } },
          { phone: { equals: code } }
        ]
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
router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const { name, email, phone, cvUrl, jobPostingId } = req.body;
    
    // 1. Validate Input cơ bản
    if (!name?.trim() || !email?.trim() || !jobPostingId?.trim()) {
      return res.status(400).json({ error: 'Họ tên, email và vị trí tuyển dụng không được để trống.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    }

    // 2. BR-CAN-01: Kiểm tra vị trí tuyển dụng có đang mở (PUBLISHED), đã đến ngày phát hành, chưa hết hạn & còn chỉ tiêu
    const job = await prisma.jobPosting.findUnique({
      where: { id: jobPostingId.trim() },
      select: { id: true, status: true, title: true, publishDate: true, deadline: true }
    });

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    if (!job || job.status !== 'PUBLISHED') {
      return res.status(400).json({ error: 'Vị trí tuyển dụng này hiện không mở tiếp nhận hồ sơ.' });
    }
    if (job.publishDate && new Date(job.publishDate) > now) {
      return res.status(400).json({ error: 'Tin tuyển dụng này chưa tới ngày phát hành.' });
    }
    if (job.deadline && new Date(job.deadline) < startOfToday) {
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
router.use(requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'RECRUITER'));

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

    // 2. Xử lý trường hợp chuyển sang HIRED (Auto-provisioning Employee & Contract & Account)
    // Tuyệt đối không chạy lại khi ứng viên đã là HIRED
    if (status === 'HIRED' && candidate.status !== 'HIRED') {
      if (!candidate.offer || candidate.offer.status !== 'ACCEPTED') {
        return res.status(400).json({ error: 'Chỉ có thể tiếp nhận (HIRED) ứng viên đã chấp thuận Offer (ACCEPTED).' });
      }
      if (!candidate.preOnboarding?.cccd || !/^\d{12}$/.test(String(candidate.preOnboarding.cccd).trim())) {
        return res.status(400).json({ error: 'Ứng viên chưa hoàn tất số CCCD 12 chữ số trong hồ sơ Pre-Onboarding.' });
      }
      const result = await prisma.$transaction(async (tx) => {
        // Kiểm tra chiến dịch tuyển dụng còn chỉ tiêu hay đã tuyển đủ
        if (candidate.jobPostingId) {
          await assertJobHasOpenSlots(tx, candidate.jobPostingId);
        }

        // Kiểm tra xem đã có Employee tương ứng chưa
        const existingEmp = await tx.employee.findFirst({
          where: {
            OR: [
              { email: candidate.email },
              ...(candidate.preOnboarding?.cccd ? [{ cccd: candidate.preOnboarding.cccd }] : [])
            ]
          }
        });
        if (existingEmp) {
          throw new Error(`Đã tồn tại hồ sơ nhân viên ${existingEmp.fullName} (${existingEmp.code}) trùng Email hoặc CCCD trong hệ thống.`);
        }

        // Cập nhật trạng thái ứng viên
        const updatedCandidate = await tx.candidate.update({
          where: { id },
          data: { status: 'HIRED' },
          include: {
            jobPosting: {
              include: { department: true, position: true }
            }
          }
        });

        const candidateCode = await generateUniqueEmployeeCode(tx);
        const po = candidate.preOnboarding;
        const offer = candidate.offer;
        const baseSalary = offer ? Number(offer.baseSalary) : 10000000;
        const contractStartDate = offer?.startDate ? new Date(offer.startDate) : new Date();
        const contractType = (offer?.contractType as any) || 'PROBATION';
        const probationDays = parseSettingNumber(await getSettingValue('PROBATION_PERIOD_DAYS', 60), 60, { min: 1 });
        const internDays = parseSettingNumber(await getSettingValue('MAX_INTERNSHIP_DAYS', 93), 93, { min: 1 });
        const contractEndDate = buildInitialContractEndDate(contractType, contractStartDate, probationDays, internDays);

        // Kế thừa toàn bộ dữ liệu Pre-Onboarding do ứng viên tự khai
        const newEmployee = await tx.employee.create({
          data: {
            code: candidateCode,
            fullName: updatedCandidate.name,
            email: candidate.email,
            phone: candidate.phone,
            cccd: po?.cccd || null,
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
            status: 'ONBOARDING',
            joinDate: contractStartDate,
            probationStartDate: contractType === 'PROBATION' ? contractStartDate : null,
            probationEndDate: contractType === 'PROBATION' ? contractEndDate : null,
            departmentId: candidate.jobPosting?.departmentId || null,
            positionId: candidate.jobPosting?.positionId || null
          }
        });

        // Tạo Hợp đồng lao động đầu tiên
        await tx.contract.create({
          data: {
            employeeId: newEmployee.id,
            contractNumber: `HĐLĐ-${new Date().getFullYear()}/${candidateCode}/LLA`,
            contractType,
            baseSalary,
            startDate: contractStartDate,
            endDate: contractEndDate,
            status: 'ACTIVE'
          }
        });

        // Tạo Lịch sử công tác ban đầu (EmploymentHistory)
        await tx.employmentHistory.create({
          data: {
            employeeId: newEmployee.id,
            departmentId: candidate.jobPosting?.departmentId || null,
            positionId: candidate.jobPosting?.positionId || null,
            changeReason: 'Tuyển mới (New Hire - Auto Provisioned)',
            salary: baseSalary,
            effectiveDate: contractStartDate
          }
        });

        // Tự động cấp tài khoản ESS (Employee Role + bắt buộc đổi mật khẩu lần đầu)
        let employeeRole = await tx.role.findFirst({ where: { name: 'EMPLOYEE' } });
        if (!employeeRole) {
          employeeRole = await tx.role.create({
            data: { name: 'EMPLOYEE', description: 'Nhân viên công ty' }
          });
        }
        const username = await generateUniqueUsername(tx, candidateCode.toLowerCase());
        const tempPassword = 'LLA@' + Math.floor(100000 + Math.random() * 900000);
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

        // Cập nhật JobOffer thành ACCEPTED nếu có
        if (candidate.offer && candidate.offer.status !== 'ACCEPTED') {
          await tx.jobOffer.update({
            where: { id: candidate.offer.id },
            data: { status: 'ACCEPTED', respondedAt: new Date() }
          });
        }

        // Auto-close JobPosting nếu đủ quân số
        if (candidate.jobPostingId) {
          await autoCloseJobIfFilled(tx, candidate.jobPostingId);
        }

        return { updatedCandidate, newEmployee, username, tempPassword };
      });

      if (candidate.email && result.tempPassword) {
        sendWelcomeAccountEmail({
          to: candidate.email,
          fullName: result.newEmployee.fullName,
          employeeCode: result.newEmployee.code,
          username: result.username,
          temporaryPassword: result.tempPassword,
          positionTitle: result.updatedCandidate.jobPosting?.position?.title || 'Nhân sự mới',
          departmentName: result.updatedCandidate.jobPosting?.department?.name || 'Công ty TNHH LLA'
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

    // 3. Các trường hợp cập nhật thông thường khác
    const updatedCandidate = await prisma.candidate.update({
      where: { id },
      data: { 
        name: name !== undefined ? name as string : undefined,
        email: email !== undefined ? (email as string).toLowerCase().trim() : undefined,
        phone: phone !== undefined ? phone as string : undefined,
        cvUrl: cvUrl !== undefined ? cvUrl as string : undefined,
        jobPostingId: jobPostingId !== undefined ? jobPostingId as string : undefined,
        status: status !== undefined ? status as any : undefined
      }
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

// DELETE: Xóa Ứng viên (Ràng buộc BR-REC-02-05)
router.delete('/:id', async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      include: {
        interviews: { include: { feedbacks: true } },
        offer: true,
        preOnboarding: true
      }
    });

    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ ứng viên để xóa.' });
    }

    // BR-REC-02-05: Chặn xóa ứng viên đang đánh giá hoặc đã tuyển
    if (['SCREENING', 'INTERVIEWING', 'OFFERING', 'HIRED'].includes(candidate.status)) {
      return res.status(400).json({ 
        error: `Không thể xóa hồ sơ ứng viên đang ở giai đoạn [${candidate.status}]! Chỉ được phép xóa ứng viên ở trạng thái Nguồn mới (SOURCED/APPLIED) hoặc Đã từ chối (REJECTED).` 
      });
    }

    // Xóa an toàn trong Transaction để tránh lỗi khóa ngoại Foreign Key (P2003)
    await prisma.$transaction(async (tx) => {
      // 1. Xóa các đánh giá phỏng vấn
      for (const inv of candidate.interviews) {
        await tx.candidateFeedback.deleteMany({ where: { interviewRoundId: inv.id } });
      }
      // 2. Xóa các vòng phỏng vấn
      await tx.interviewRound.deleteMany({ where: { candidateId: id } });
      // 3. Xóa JobOffer nếu có
      await tx.jobOffer.deleteMany({ where: { candidateId: id } });
      // 4. Xóa PreOnboarding nếu có
      await tx.preOnboardingProfile.deleteMany({ where: { candidateId: id } });
      // 5. Xóa Candidate
      await tx.candidate.delete({ where: { id } });
    });

    await createAuditLog({
      action: 'DELETE_CANDIDATE',
      tableName: 'Candidate',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Xóa hồ sơ ứng viên ${candidate.name} (${candidate.email})`
    });

    return res.json({ message: 'Xóa hồ sơ ứng viên thành công.' });
  } catch (error) {
    console.error("Lỗi khi xóa ứng viên:", error);
    return res.status(500).json({ error: 'Lỗi khi xóa ứng viên.' });
  }
});

export default router;
