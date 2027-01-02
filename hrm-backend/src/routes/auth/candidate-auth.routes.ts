import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateCandidateToken } from '../../middlewares/candidate-auth.middleware';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware';
import { checkAndExpireOffers } from '../recruitment/offer.routes';
import { checkAndExpireInterviews } from '../recruitment/interview.routes';
import { assertJobHasOpenSlots, RecruitmentLimitError } from '../../utils/recruitment.helper';
import { sendCandidateVerificationOtpEmail } from '../../utils/mailer';
import { getJwtSecret } from '../../utils/jwt';
import { getVnNowParts, parseCalendarDateToUtc } from '../../utils/date';

const router = Router();
const JWT_SECRET = getJwtSecret();

const candidateOtpLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  keyPrefix: 'candidate-otp',
  message: 'Bạn đã yêu cầu gửi mã OTP quá nhiều lần. Vui lòng thử lại sau 10 phút.'
});

const candidateAuthLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyPrefix: 'candidate-login',
  message: 'Bạn đã thử đăng nhập / đăng ký quá nhiều lần. Vui lòng thử lại sau vài phút.'
});

const magicRespondLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  keyPrefix: 'magic-respond',
  message: 'Quá nhiều yêu cầu xác thực liên kết. Vui lòng thử lại sau.'
});

export { authenticateCandidateToken };

// 1. Gửi mã OTP xác thực email trước khi đăng ký
router.post('/send-register-otp', candidateOtpLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, name } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Vui lòng cung cấp địa chỉ email.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Kiểm tra định dạng email cơ bản
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    }

    // Kiểm tra email đã đăng ký tài khoản chưa
    const existing = await prisma.candidateUser.findUnique({
      where: { email: cleanEmail }
    });

    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký tài khoản ứng viên. Vui lòng chuyển sang tab Đăng nhập.' });
    }

    const existingOtp = await prisma.candidateVerificationOtp.findUnique({
      where: { email: cleanEmail }
    });
    if (existingOtp && existingOtp.createdAt && Date.now() - new Date(existingOtp.createdAt).getTime() < 60 * 1000) {
      return res.status(429).json({ error: 'Vui lòng đợi ít nhất 60 giây trước khi yêu cầu gửi lại mã OTP.' });
    }

    // Tạo mã OTP ngẫu nhiên an toàn 6 chữ số
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 phút

    // Lưu vào bảng xác thực (reset failedAttempts về 0 khi cấp mã mới)
    await prisma.candidateVerificationOtp.upsert({
      where: { email: cleanEmail },
      create: {
        email: cleanEmail,
        otp: otpCode,
        expiresAt,
        failedAttempts: 0
      },
      update: {
        otp: otpCode,
        expiresAt,
        createdAt: new Date(),
        failedAttempts: 0
      }
    });

    // Gửi email chứa mã OTP
    const mailRes = await sendCandidateVerificationOtpEmail({
      to: cleanEmail,
      name: name?.trim() || 'Ứng viên',
      otpCode
    });
    if (!mailRes.success) {
      return res.status(500).json({ error: 'Không thể gửi email xác thực OTP lúc này. Vui lòng thử lại sau.' });
    }

    return res.json({
      message: `Mã xác thực OTP đã được gửi đến email ${cleanEmail}. Vui lòng kiểm tra hộp thư đến (hoặc hòm thư rác/spam).`,
      email: cleanEmail,
      expiresInSeconds: 300
    });
  } catch (error: any) {
    console.error('Send register OTP error:', error);
    return res.status(500).json({ error: 'Lỗi server khi gửi mã xác thực OTP.' });
  }
});

// 2. Đăng ký tài khoản Ứng viên (Yêu cầu mã xác thực OTP)
router.post('/register', candidateAuthLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, password, name, phone, otp } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Họ tên, Email và Mật khẩu.' });
    }

    if (!otp) {
      return res.status(400).json({ error: 'Vui lòng nhập mã xác thực OTP gửi về email.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ error: 'Định dạng email không hợp lệ.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Mật khẩu phải có tối thiểu 6 ký tự.' });
    }
    const cleanOtp = String(otp).trim();

    // 1. Kiểm tra email đã đăng ký chưa
    const existing = await prisma.candidateUser.findUnique({
      where: { email: cleanEmail }
    });

    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký tài khoản ứng viên.' });
    }

    // 2. Xác minh mã OTP trong database
    const otpRecord = await prisma.candidateVerificationOtp.findUnique({
      where: { email: cleanEmail }
    });

    if (!otpRecord) {
      return res.status(400).json({ error: 'Chưa có yêu cầu gửi mã OTP cho email này hoặc mã đã hết hạn. Vui lòng bấm Gửi mã xác thực.' });
    }

    if (new Date() > new Date(otpRecord.expiresAt)) {
      return res.status(400).json({ error: 'Mã xác thực OTP đã hết hạn (sau 5 phút). Vui lòng yêu cầu gửi mã mới.' });
    }

    if (otpRecord.otp !== cleanOtp) {
      const nextAttempts = (otpRecord.failedAttempts || 0) + 1;
      if (nextAttempts >= 5) {
        await prisma.candidateVerificationOtp.delete({ where: { email: cleanEmail } }).catch(() => {});
        return res.status(429).json({
          error: 'Bạn đã nhập sai mã OTP quá 5 lần. Mã OTP cũ đã bị hủy để bảo mật, vui lòng bấm Gửi mã xác thực mới.'
        });
      }
      await prisma.candidateVerificationOtp.update({
        where: { email: cleanEmail },
        data: { failedAttempts: nextAttempts }
      });
      return res.status(400).json({
        error: `Mã xác thực OTP không chính xác (còn ${5 - nextAttempts} lần thử). Vui lòng kiểm tra kỹ email và nhập lại.`
      });
    }

    // 3 & 4. Bọc trong transaction: xác nhận lại OTP, xóa OTP & tạo CandidateUser nguyên tử
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.$transaction(async (tx) => {
      const freshOtp = await tx.candidateVerificationOtp.findUnique({
        where: { email: cleanEmail }
      });
      if (!freshOtp || freshOtp.otp !== cleanOtp || new Date() > new Date(freshOtp.expiresAt)) {
        throw Object.assign(new Error('Mã xác thực OTP đã được sử dụng hoặc đã hết hạn.'), { statusCode: 400 });
      }
      await tx.candidateVerificationOtp.delete({
        where: { email: cleanEmail }
      });
      return tx.candidateUser.create({
        data: {
          email: cleanEmail,
          password: hashedPassword,
          name: name.trim(),
          phone: phone ? phone.trim() : null,
          isVerified: true
        }
      });
    });

    const token = jwt.sign(
      {
        candidateUserId: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: 'CANDIDATE'
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(201).json({
      message: 'Xác thực email và đăng ký tài khoản ứng viên thành công!',
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        phone: newUser.phone
      }
    });
  } catch (error: any) {
    if (error?.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    if (error?.code === 'P2002') {
      return res.status(409).json({ error: 'Email này đã được đăng ký tài khoản ứng viên.' });
    }
    console.error('Candidate register error:', error);
    return res.status(500).json({ error: 'Lỗi server khi đăng ký tài khoản ứng viên.' });
  }
});

// 2. Đăng nhập Ứng viên
router.post('/login', candidateAuthLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập Email và Mật khẩu.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    const user = await prisma.candidateUser.findUnique({
      where: { email: cleanEmail }
    });

    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    }

    const token = jwt.sign(
      {
        candidateUserId: user.id,
        email: user.email,
        name: user.name,
        role: 'CANDIDATE'
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.json({
      message: 'Đăng nhập thành công!',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone
      }
    });
  } catch (error: any) {
    console.error('Candidate login error:', error);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập ứng viên.' });
  }
});

// 4. Lấy danh sách hồ sơ ứng tuyển của Ứng viên hiện tại (tự động theo dõi)
router.get('/my-applications', authenticateCandidateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const email = req.candidateUser.email;

    // Tự động quét và hủy các lịch phỏng vấn và Offer quá hạn
    await checkAndExpireInterviews();
    await checkAndExpireOffers();

    const applications = await prisma.candidate.findMany({
      where: { email: { equals: email, mode: 'insensitive' } },
      include: {
        jobPosting: {
          include: { department: true, position: true }
        },
        interviews: {
          orderBy: { scheduledAt: 'desc' }
        },
        offer: true,
        preOnboarding: true
      },
      orderBy: { id: 'desc' }
    });

    return res.json(applications);
  } catch (error) {
    console.error('Fetch my-applications error:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách hồ sơ ứng tuyển.' });
  }
});

// 5. Ứng viên Đồng ý Offer & Điền hồ sơ Pre-onboarding (BR-CAN-05)
router.post('/offers/:candidateId/accept', authenticateCandidateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { candidateId } = req.params;
    const email = req.candidateUser.email;
    const {
      cccd,
      gender,
      dateOfBirth,
      address,
      nationality,
      maritalStatus,
      taxCode,
      bankName,
      bankAccount,
      socialInsurance,
      healthInsurance,
      emergencyContactName,
      emergencyContactPhone,
      emergencyContactRelation
    } = req.body;

    // 1. Validate bắt buộc các trường nhân thân & pháp lý theo BR-CAN-05 (CCCD 9 hoặc 12 chữ số)
    const cleanCccd = String(cccd || '').trim();
    if (!/^\d{9}(\d{3})?$/.test(cleanCccd)) {
      return res.status(400).json({ error: 'Số CMND/CCCD không hợp lệ. Vui lòng nhập chính xác 9 hoặc 12 chữ số.' });
    }
    if (req.body?.dataConsent === false) {
      return res.status(400).json({ error: 'Bạn cần đồng ý điều khoản xử lý dữ liệu cá nhân để tiếp tục.' });
    }

    const parsedDob = parseCalendarDateToUtc(dateOfBirth);
    const vnTodayDob = getVnNowParts();
    if (!parsedDob || parsedDob.dateStr > vnTodayDob.dateStr) {
      return res.status(400).json({ error: 'Ngày sinh không hợp lệ hoặc không thể ở tương lai.' });
    }

    if (!address?.trim()) {
      return res.status(400).json({ error: 'Vui lòng cung cấp địa chỉ thường trú hoặc nơi ở hiện tại.' });
    }

    // 2. Validate bắt buộc tài khoản ngân hàng & liên hệ khẩn cấp
    if (!bankName?.trim() || !bankAccount?.trim()) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ Tên ngân hàng và Số tài khoản chính chủ để nhận lương.' });
    }

    if (!emergencyContactName?.trim() || !emergencyContactPhone?.trim() || !emergencyContactRelation?.trim()) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin Người liên hệ khẩn cấp (Họ tên, SĐT, Mối quan hệ).' });
    }

    // 3. Kiểm tra quyền sở hữu của ứng viên trên hồ sơ
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: { offer: true }
    });

    if (!candidate || candidate.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(403).json({ error: 'Bạn không có quyền thao tác trên hồ sơ này.' });
    }

    if (!candidate.offer) {
      return res.status(400).json({ error: 'Hồ sơ này chưa có thư mời nhận việc (Offer).' });
    }

    if (candidate.offer.status === 'ACCEPTED') {
      return res.status(400).json({ error: 'Bạn đã xác nhận đồng ý Offer này trước đó rồi.' });
    }

    const now = new Date();
    if (candidate.offer.status === 'REJECTED' || (candidate.offer.expiresAt && now > new Date(candidate.offer.expiresAt))) {
      return res.status(400).json({ error: 'Thư mời nhận việc (Offer) đã quá thời hạn phản hồi hoặc đã bị hủy.' });
    }
    if (candidate.jobPostingId) {
      await assertJobHasOpenSlots(prisma, candidate.jobPostingId);
    }

    // Thực hiện Transaction cập nhật Offer và lưu PreOnboardingProfile
    const result = await prisma.$transaction(async (tx) => {
      // 1. Cập nhật Offer
      const updatedOffer = await tx.jobOffer.update({
        where: { id: candidate.offer!.id },
        data: {
          status: 'ACCEPTED',
          respondedAt: new Date()
        }
      });

      // 2. Lưu/Cập nhật thông tin PreOnboarding
      const preOnboarding = await tx.preOnboardingProfile.upsert({
        where: { candidateId },
        create: {
          candidateId,
          cccd: cccd ? String(cccd).trim() : null,
          gender: gender || null,
          dateOfBirth: parsedDob.utcDate,
          address: address || null,
          nationality: nationality || 'Việt Nam',
          maritalStatus: maritalStatus || null,
          taxCode: taxCode || null,
          bankName: bankName || null,
          bankAccount: bankAccount || null,
          socialInsurance: socialInsurance || null,
          healthInsurance: healthInsurance || null,
          emergencyContactName: emergencyContactName || null,
          emergencyContactPhone: emergencyContactPhone || null,
          emergencyContactRelation: emergencyContactRelation || null,
          dataConsent: req.body?.dataConsent !== false,
          dataConsentAt: new Date(),
          submittedAt: new Date()
        },
        update: {
          cccd: cccd ? String(cccd).trim() : null,
          gender: gender || null,
          dateOfBirth: parsedDob.utcDate,
          address: address || null,
          nationality: nationality || 'Việt Nam',
          maritalStatus: maritalStatus || null,
          taxCode: taxCode || null,
          bankName: bankName || null,
          bankAccount: bankAccount || null,
          socialInsurance: socialInsurance || null,
          healthInsurance: healthInsurance || null,
          emergencyContactName: emergencyContactName || null,
          emergencyContactPhone: emergencyContactPhone || null,
          emergencyContactRelation: emergencyContactRelation || null,
          dataConsent: req.body?.dataConsent !== false,
          dataConsentAt: new Date(),
          submittedAt: new Date()
        }
      });

      return { updatedOffer, preOnboarding };
    });

    return res.json({
      message: 'Chúc mừng bạn đã đồng ý Offer và hoàn tất khai báo hồ sơ tiếp nhận! Bộ phận Nhân sự sẽ đón tiếp bạn vào ngày nhận việc.',
      data: result
    });
  } catch (error: any) {
    if (error instanceof RecruitmentLimitError) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
    console.error('Accept offer error:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi chấp nhận Offer.' });
  }
});

// 6. Ứng viên Từ chối Offer
router.post('/offers/:candidateId/reject', authenticateCandidateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { candidateId } = req.params;
    const email = req.candidateUser.email;
    const { declineReason } = req.body;

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: { offer: true }
    });

    if (!candidate || candidate.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(403).json({ error: 'Bạn không có quyền thao tác trên hồ sơ này.' });
    }

    if (!candidate.offer) {
      return res.status(400).json({ error: 'Hồ sơ này chưa có Offer.' });
    }

    if (candidate.status === 'HIRED' || candidate.offer.status === 'ACCEPTED') {
      return res.status(400).json({ error: 'Bạn đã chấp thuận Offer hoặc đã được tiếp nhận, không thể từ chối qua cổng này.' });
    }

    if (candidate.offer.status === 'REJECTED' || (candidate.offer.expiresAt && new Date() > new Date(candidate.offer.expiresAt))) {
      return res.status(400).json({ error: 'Thư mời nhận việc (Offer) đã quá thời hạn phản hồi.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.jobOffer.update({
        where: { id: candidate.offer!.id },
        data: {
          status: 'REJECTED',
          declineReason: declineReason || 'Ứng viên từ chối Offer',
          respondedAt: new Date()
        }
      });

      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'REJECTED' }
      });
    });

    return res.json({ message: 'Bạn đã từ chối Offer thành công.' });
  } catch (error: any) {
    console.error('Decline offer error:', error);
    return res.status(500).json({ error: 'Lỗi khi từ chối Offer.' });
  }
});

// 7. Ứng viên Xác nhận tham gia Lịch phỏng vấn (trong hạn 24h)
router.post('/interviews/:id/confirm', authenticateCandidateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const interviewId = req.params.id as string;
    const email = req.candidateUser.email;
    const { candidateNotes } = req.body;

    // Tìm lịch phỏng vấn kèm thông tin ứng viên
    const interview = await prisma.interviewRound.findUnique({
      where: { id: interviewId },
      include: { candidate: true }
    });

    if (!interview || interview.candidate.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(403).json({ error: 'Bạn không có quyền thao tác trên lịch hẹn này.' });
    }

    if (['COMPLETED', 'CANCELLED'].includes(String(interview.status || '').toUpperCase())) {
      return res.status(400).json({ error: 'Lịch phỏng vấn này đã kết thúc hoặc đã bị hủy.' });
    }

    if (interview.status !== 'PENDING_CONFIRMATION') {
      return res.status(400).json({ error: `Lịch phỏng vấn hiện đang ở trạng thái "${interview.status}", không thể xác nhận lại.` });
    }

    const now = new Date();
    // Kiểm tra quá hạn 24 giờ
    if (interview.expiresAt && now > new Date(interview.expiresAt)) {
      await prisma.interviewRound.update({
        where: { id: interviewId },
        data: {
          status: 'CANCELLED',
          candidateResponse: 'Đã quá hạn 24 giờ xác nhận. Hệ thống tự động hủy lịch.'
        }
      });
      return res.status(400).json({ error: 'Lịch hẹn phỏng vấn đã quá hạn 24 giờ để xác nhận và đã tự động hủy.' });
    }

    const updated = await prisma.interviewRound.update({
      where: { id: interviewId },
      data: {
        status: 'CONFIRMED',
        respondedAt: now,
        candidateResponse: candidateNotes || 'Ứng viên đã xác nhận tham gia đúng hẹn'
      }
    });

    return res.json({
      message: 'Bạn đã xác nhận tham gia phỏng vấn thành công! Hãy chuẩn bị tốt và có mặt đúng giờ nhé.',
      data: updated
    });
  } catch (error: any) {
    console.error('Confirm interview error:', error);
    return res.status(500).json({ error: 'Lỗi server khi xác nhận lịch phỏng vấn.' });
  }
});

// 8. Ứng viên Từ chối / Báo bận Lịch phỏng vấn
router.post('/interviews/:id/decline', authenticateCandidateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const interviewId = req.params.id as string;
    const email = req.candidateUser.email;
    const { declineReason } = req.body;

    const interview = await prisma.interviewRound.findUnique({
      where: { id: interviewId },
      include: { candidate: true }
    });

    if (!interview || interview.candidate.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(403).json({ error: 'Bạn không có quyền thao tác trên lịch hẹn này.' });
    }

    if (interview.status !== 'PENDING_CONFIRMATION') {
      return res.status(400).json({
        error: interview.status === 'CONFIRMED'
          ? 'Bạn đã xác nhận tham gia buổi phỏng vấn này. Vui lòng liên hệ trực tiếp Bộ phận Tuyển dụng nếu cần thay đổi lịch.'
          : 'Lịch phỏng vấn này đã kết thúc, đã phản hồi hoặc đã bị hủy.'
      });
    }

    const now = new Date();
    if (interview.expiresAt && now > new Date(interview.expiresAt)) {
      return res.status(400).json({ error: 'Lịch hẹn phỏng vấn đã quá hạn 24 giờ phản hồi.' });
    }

    const updated = await prisma.interviewRound.update({
      where: { id: interviewId },
      data: {
        status: 'DECLINED',
        respondedAt: now,
        candidateResponse: declineReason || 'Ứng viên báo bận / xin đổi lịch hẹn khác'
      }
    });

    return res.json({
      message: 'Đã ghi nhận phản hồi từ chối lịch phỏng vấn.',
      data: updated
    });
  } catch (error: any) {
    console.error('Decline interview error:', error);
    return res.status(500).json({ error: 'Lỗi server khi từ chối lịch phỏng vấn.' });
  }
});

// =========================================================================
// 9. PUBLIC MAGIC LINK ENDPOINTS (KHÔNG CẦN ĐĂNG KÝ / ĐĂNG NHẬP TÀI KHOẢN)
// =========================================================================

// GET /magic-respond/:token: Lấy thông tin phỏng vấn hoặc Offer từ Magic Token
router.get('/magic-respond/:token', magicRespondLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const token = req.params.token as string;
    if (!token) {
      return res.status(400).json({ error: 'Thiếu mã xác thực phản hồi (Token).' });
    }

    let payload: any;
    try {
      payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err: any) {
      return res.status(400).json({
        expired: true,
        error: 'Liên kết phản hồi đã hết hạn hoặc không hợp lệ (Vượt quá thời hạn 24 giờ). Vui lòng liên hệ Bộ phận Tuyển dụng.'
      });
    }

    const { purpose, type, targetId, candidateId } = payload;
    if (purpose !== 'MAGIC_RESPONSE') {
      return res.status(400).json({ error: 'Token không đúng mục đích sử dụng.' });
    }

    const now = new Date();

    if (type === 'INTERVIEW') {
      const interview = await prisma.interviewRound.findUnique({
        where: { id: targetId },
        include: {
          candidate: {
            include: {
              jobPosting: {
                include: { department: true, position: true }
              }
            }
          }
        }
      });

      if (!interview || interview.candidateId !== candidateId) {
        return res.status(404).json({ error: 'Không tìm thấy thông tin lịch phỏng vấn.' });
      }

      if (payload.expEpoch && interview.expiresAt && Number(payload.expEpoch) !== new Date(interview.expiresAt).getTime()) {
        return res.status(400).json({
          expired: true,
          error: 'Liên kết mời phỏng vấn này đã hết hiệu lực do lịch hẹn vừa được cập nhật mới. Vui lòng mở email mời phỏng vấn mới nhất.'
        });
      }

      const isAutoCancelledInterview = Boolean(
        interview.status === 'CANCELLED' &&
        !interview.respondedAt &&
        interview.expiresAt &&
        now > new Date(interview.expiresAt)
      );
      const isExpired = Boolean(
        (interview.status === 'PENDING_CONFIRMATION' && interview.expiresAt && now > new Date(interview.expiresAt)) ||
        isAutoCancelledInterview
      );

      return res.json({
        type: 'INTERVIEW',
        expired: isExpired,
        interview: {
          id: interview.id,
          roundName: interview.roundName,
          scheduledAt: interview.scheduledAt,
          location: interview.location,
          status: interview.status,
          expiresAt: interview.expiresAt,
          candidateResponse: interview.candidateResponse,
          respondedAt: interview.respondedAt
        },
        candidate: {
          id: interview.candidate.id,
          name: interview.candidate.name,
          email: interview.candidate.email,
          phone: interview.candidate.phone,
          jobTitle: interview.candidate.jobPosting?.title || 'Vị trí ứng tuyển',
          department: interview.candidate.jobPosting?.department?.name || 'Công ty TNHH LLA'
        }
      });
    }

    if (type === 'OFFER') {
      const offer = await prisma.jobOffer.findUnique({
        where: { id: targetId },
        include: {
          candidate: {
            include: {
              jobPosting: {
                include: { department: true, position: true }
              },
              preOnboarding: true
            }
          }
        }
      });

      if (!offer || offer.candidateId !== candidateId) {
        return res.status(404).json({ error: 'Không tìm thấy thông tin Thư mời nhận việc (Offer).' });
      }

      if (payload.expEpoch && offer.expiresAt && Number(payload.expEpoch) !== new Date(offer.expiresAt).getTime()) {
        return res.status(400).json({
          expired: true,
          error: 'Liên kết Thư mời nhận việc này đã hết hiệu lực do HR vừa gửi phiên bản Offer mới hơn. Vui lòng kiểm tra email mới nhất.'
        });
      }

      const isAutoExpiredOffer = Boolean(
        offer.status === 'REJECTED' &&
        !offer.respondedAt &&
        offer.expiresAt &&
        now > new Date(offer.expiresAt)
      );
      const isExpired = Boolean(
        (offer.status === 'PENDING' && offer.expiresAt && now > new Date(offer.expiresAt)) ||
        isAutoExpiredOffer
      );

      // Không trả về PII nhạy cảm (CCCD, STK, địa chỉ...) qua link công khai sau khi ứng viên đã chấp thuận Offer
      const safePreOnboarding = offer.status === 'ACCEPTED'
        ? (offer.candidate.preOnboarding ? { submitted: true, submittedAt: offer.candidate.preOnboarding.submittedAt } : null)
        : offer.candidate.preOnboarding;

      return res.json({
        type: 'OFFER',
        expired: isExpired,
        offer: {
          id: offer.id,
          baseSalary: offer.baseSalary,
          probationRate: offer.probationRate,
          startDate: offer.startDate,
          contractType: offer.contractType,
          notes: offer.notes,
          status: offer.status,
          createdAt: offer.createdAt,
          expiresAt: offer.expiresAt,
          declineReason: offer.declineReason,
          respondedAt: offer.respondedAt
        },
        preOnboarding: safePreOnboarding,
        candidate: {
          id: offer.candidate.id,
          name: offer.candidate.name,
          email: offer.candidate.email,
          phone: offer.candidate.phone,
          jobTitle: offer.candidate.jobPosting?.title || 'Vị trí công việc',
          department: offer.candidate.jobPosting?.department?.name || 'Công ty TNHH LLA'
        }
      });
    }

    return res.status(400).json({ error: 'Loại phản hồi không hỗ trợ.' });
  } catch (error: any) {
    console.error('Magic respond GET error:', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi lấy dữ liệu phản hồi.' });
  }
});

// POST /magic-respond/:token: Thực hiện phản hồi (Xác nhận/Đổi lịch phỏng vấn HOẶC Đồng ý/Từ chối Offer)
router.post('/magic-respond/:token', magicRespondLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const token = req.params.token as string;
    if (!token) {
      return res.status(400).json({ error: 'Thiếu mã xác thực phản hồi (Token).' });
    }

    let payload: any;
    try {
      payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err: any) {
      return res.status(400).json({
        error: 'Liên kết phản hồi đã hết hạn hoặc không hợp lệ (Vượt quá thời hạn 24 giờ). Vui lòng liên hệ Bộ phận Tuyển dụng.'
      });
    }

    const { purpose, type, targetId, candidateId } = payload;
    if (purpose !== 'MAGIC_RESPONSE') {
      return res.status(400).json({ error: 'Token không đúng mục đích sử dụng.' });
    }

    const now = new Date();

    // 1. XỬ LÝ PHẢN HỒI LỊCH PHỎNG VẤN (CONFIRM / RESCHEDULE / DECLINE)
    if (type === 'INTERVIEW') {
      const { action, candidateNotes, reason, proposedDate, proposedTimeSlot } = req.body;

      const interview = await prisma.interviewRound.findUnique({
        where: { id: targetId },
        include: { candidate: true }
      });

      if (!interview || interview.candidateId !== candidateId) {
        return res.status(404).json({ error: 'Không tìm thấy lịch phỏng vấn tương ứng.' });
      }

      if (payload.expEpoch && interview.expiresAt && Number(payload.expEpoch) !== new Date(interview.expiresAt).getTime()) {
        return res.status(400).json({
          error: 'Liên kết mời phỏng vấn này đã được thay thế bởi lịch hẹn mới hơn. Vui lòng kiểm tra email mới nhất.'
        });
      }

      if (interview.status === 'CONFIRMED') {
        return res.status(400).json({ error: 'Bạn đã xác nhận tham gia buổi phỏng vấn này trước đó rồi.' });
      }
      if (interview.status === 'COMPLETED' || interview.status === 'DECLINED') {
        return res.status(400).json({ error: 'Lịch hẹn phỏng vấn này đã hoàn tất hoặc đã được phản hồi trước đó.' });
      }

      if (interview.status === 'CANCELLED' || (interview.expiresAt && now > new Date(interview.expiresAt))) {
        return res.status(400).json({ error: 'Lịch hẹn phỏng vấn này đã quá thời hạn 24 giờ phản hồi và đã tự động hủy.' });
      }

      if (action === 'CONFIRM') {
        const updated = await prisma.interviewRound.update({
          where: { id: targetId },
          data: {
            status: 'CONFIRMED',
            respondedAt: now,
            candidateResponse: candidateNotes || 'Ứng viên xác nhận tham gia đúng giờ (phản hồi qua email)'
          }
        });
        return res.json({
          message: 'Chúc mừng bạn đã xác nhận tham gia buổi phỏng vấn thành công! Hãy chuẩn bị tốt và có mặt đúng giờ nhé.',
          data: updated
        });
      }

      if (action === 'RESCHEDULE' || action === 'DECLINE') {
        let finalReason = '';
        if (action === 'RESCHEDULE') {
          const timeSlotMap: Record<string, string> = {
            MORNING: 'Buổi sáng (09:00 - 11:30)',
            AFTERNOON: 'Buổi chiều (14:00 - 17:30)',
            AFTER_HOURS: 'Sau giờ hành chính (Sau 17:30)',
            ANY: 'Linh hoạt theo lịch sắp xếp của HR'
          };
          const slotText = timeSlotMap[proposedTimeSlot] || proposedTimeSlot || 'Linh hoạt';
          let dateText = '';
          if (proposedDate) {
            const parsedProposed = new Date(proposedDate);
            if (isNaN(parsedProposed.getTime())) {
              return res.status(400).json({ error: 'Ngày đề xuất dời lịch không hợp lệ.' });
            }
            dateText = ` ngày ${parsedProposed.toLocaleDateString('vi-VN')}`;
          }
          finalReason = `[XIN ĐỔI LỊCH] Lý do: ${reason || 'Trùng lịch bận'}. Đề xuất: ${dateText} - ${slotText}. Lời nhắn: ${candidateNotes || ''}`.trim();
        } else {
          finalReason = `[TỪ CHỐI PHỎNG VẤN] Lý do: ${reason || 'Lý do cá nhân'}. Lời nhắn: ${candidateNotes || ''}`.trim();
        }

        const updated = await prisma.interviewRound.update({
          where: { id: targetId },
          data: {
            status: 'DECLINED',
            respondedAt: now,
            candidateResponse: finalReason
          }
        });

        return res.json({
          message: action === 'RESCHEDULE' ? 'Đã gửi đề xuất dời lịch phỏng vấn đến Bộ phận Tuyển dụng thành công!' : 'Đã ghi nhận phản hồi từ chối lịch phỏng vấn của bạn.',
          data: updated
        });
      }

      return res.status(400).json({ error: 'Hành động không hợp lệ.' });
    }

    // 2. XỬ LÝ PHẢN HỒI THƯ MỜI NHẬN VIỆC (ACCEPT / REJECT)
    if (type === 'OFFER') {
      const {
        action,
        declineReason,
        cccd,
        gender,
        dateOfBirth,
        address,
        nationality,
        maritalStatus,
        taxCode,
        bankName,
        bankAccount,
        socialInsurance,
        healthInsurance,
        emergencyContactName,
        emergencyContactPhone,
        emergencyContactRelation
      } = req.body;

      const offer = await prisma.jobOffer.findUnique({
        where: { id: targetId },
        include: { candidate: true }
      });

      if (!offer || offer.candidateId !== candidateId) {
        return res.status(404).json({ error: 'Không tìm thấy thông tin Offer tương ứng.' });
      }

      if (payload.expEpoch && offer.expiresAt && Number(payload.expEpoch) !== new Date(offer.expiresAt).getTime()) {
        return res.status(400).json({
          error: 'Liên kết Thư mời nhận việc này đã được thay thế bởi phiên bản Offer mới hơn. Vui lòng kiểm tra email mới nhất.'
        });
      }

      if (offer.status === 'ACCEPTED') {
        return res.status(400).json({ error: 'Bạn đã xác nhận đồng ý Offer này trước đó rồi.' });
      }

      if (offer.status === 'REJECTED' || (offer.expiresAt && now > new Date(offer.expiresAt))) {
        return res.status(400).json({ error: 'Thư mời nhận việc (Offer) đã quá thời hạn phản hồi.' });
      }

      if (action === 'REJECT') {
        await prisma.$transaction(async (tx) => {
          await tx.jobOffer.update({
            where: { id: targetId },
            data: {
              status: 'REJECTED',
              declineReason: declineReason || 'Ứng viên từ chối Offer (qua email link)',
              respondedAt: now
            }
          });

          await tx.candidate.update({
            where: { id: candidateId },
            data: { status: 'REJECTED' }
          });
        });

        return res.json({ message: 'Đã ghi nhận phản hồi từ chối Offer của bạn.' });
      }

      if (action === 'ACCEPT') {
        // Validate CCCD 9 hoặc 12 số
        const cleanCccd = String(cccd || '').trim();
        if (!/^\d{9}(\d{3})?$/.test(cleanCccd)) {
          return res.status(400).json({ error: 'Số CMND/CCCD không hợp lệ. Vui lòng nhập chính xác 9 hoặc 12 chữ số.' });
        }

        if (req.body?.dataConsent === false) {
          return res.status(400).json({ error: 'Bạn cần đồng ý điều khoản xử lý dữ liệu cá nhân để tiếp tục.' });
        }

        const parsedMagicDob = parseCalendarDateToUtc(dateOfBirth);
        const vnTodayMagic = getVnNowParts();
        if (!parsedMagicDob || parsedMagicDob.dateStr > vnTodayMagic.dateStr) {
          return res.status(400).json({ error: 'Vui lòng cung cấp ngày sinh hợp lệ và không ở tương lai.' });
        }

        if (!address?.trim()) {
          return res.status(400).json({ error: 'Vui lòng cung cấp địa chỉ thường trú hoặc nơi ở hiện tại.' });
        }

        if (!bankName?.trim() || !bankAccount?.trim()) {
          return res.status(400).json({ error: 'Vui lòng điền đầy đủ Tên ngân hàng và Số tài khoản chính chủ để nhận lương.' });
        }

        if (!emergencyContactName?.trim() || !emergencyContactPhone?.trim() || !emergencyContactRelation?.trim()) {
          return res.status(400).json({ error: 'Vui lòng điền đầy đủ thông tin Người liên hệ khẩn cấp (Họ tên, SĐT, Mối quan hệ).' });
        }

        if (offer.candidate?.jobPostingId) {
          await assertJobHasOpenSlots(prisma, offer.candidate.jobPostingId);
        }

        const result = await prisma.$transaction(async (tx) => {
          const updatedOffer = await tx.jobOffer.update({
            where: { id: targetId },
            data: {
              status: 'ACCEPTED',
              respondedAt: now
            }
          });

          const preOnboarding = await tx.preOnboardingProfile.upsert({
            where: { candidateId },
            create: {
              candidateId,
              cccd: cleanCccd,
              gender: gender || 'MALE',
              dateOfBirth: parsedMagicDob.utcDate,
              address: address.trim(),
              nationality: nationality || 'Việt Nam',
              maritalStatus: maritalStatus || 'SINGLE',
              taxCode: taxCode ? String(taxCode).trim() : null,
              bankName: bankName.trim(),
              bankAccount: bankAccount.trim(),
              socialInsurance: socialInsurance ? String(socialInsurance).trim() : null,
              healthInsurance: healthInsurance ? String(healthInsurance).trim() : null,
              emergencyContactName: emergencyContactName.trim(),
              emergencyContactPhone: emergencyContactPhone.trim(),
              emergencyContactRelation: emergencyContactRelation.trim(),
              dataConsent: true,
              dataConsentAt: now,
              submittedAt: now
            },
            update: {
              cccd: cleanCccd,
              gender: gender || 'MALE',
              dateOfBirth: parsedMagicDob.utcDate,
              address: address.trim(),
              nationality: nationality || 'Việt Nam',
              maritalStatus: maritalStatus || 'SINGLE',
              taxCode: taxCode ? String(taxCode).trim() : null,
              bankName: bankName.trim(),
              bankAccount: bankAccount.trim(),
              socialInsurance: socialInsurance ? String(socialInsurance).trim() : null,
              healthInsurance: healthInsurance ? String(healthInsurance).trim() : null,
              emergencyContactName: emergencyContactName.trim(),
              emergencyContactPhone: emergencyContactPhone.trim(),
              emergencyContactRelation: emergencyContactRelation.trim(),
              dataConsent: true,
              dataConsentAt: now,
              submittedAt: now
            }
          });

          return { updatedOffer, preOnboarding };
        });

        return res.json({
          message: 'Chúc mừng bạn đã đồng ý Offer và hoàn tất khai báo hồ sơ tiếp nhận! Bộ phận Nhân sự sẽ liên hệ và đón tiếp bạn vào ngày nhận việc.',
          data: result
        });
      }

      return res.status(400).json({ error: 'Hành động không hợp lệ.' });
    }

    return res.status(400).json({ error: 'Loại phản hồi không hợp lệ.' });
  } catch (error: any) {
    console.error('Magic respond POST error:', error);
    if (error instanceof RecruitmentLimitError) {
      return res.status(error.statusCode || 400).json({ error: error.message });
    }
    return res.status(500).json({ error: 'Lỗi hệ thống khi xử lý phản hồi.' });
  }
});

export default router;
