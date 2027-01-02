import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { sendInterviewInvitationEmail } from '../../utils/mailer';
import { createAuditLog } from '../../utils/audit';
import { getJwtSecret } from '../../utils/jwt';
import { getFrontendBaseUrl } from '../../utils/url';
import { parseVnDateTime } from '../../utils/date';

const router = Router();
router.use(authenticateToken);
router.use(adminOnly);

// Hàm tiện ích: Tự động kiểm tra và hủy các lịch hẹn phỏng vấn quá 24h mà ứng viên chưa xác nhận
export const checkAndExpireInterviews = async () => {
  try {
    const now = new Date();
    // Chỉ hủy các lịch hẹn PENDING_CONFIRMATION quá 24h VÀ chưa từng có feedback
    const expiredInterviews = await prisma.interviewRound.findMany({
      where: {
        status: 'PENDING_CONFIRMATION',
        expiresAt: { lte: now },
        feedbacks: { none: {} }
      },
      select: { id: true, candidateId: true }
    });

    if (expiredInterviews.length > 0) {
      const expiredIds = expiredInterviews.map(i => i.id);
      const candidateIds = Array.from(new Set(expiredInterviews.map(i => i.candidateId)));

      await prisma.$transaction(async (tx) => {
        await tx.interviewRound.updateMany({
          where: { id: { in: expiredIds } },
          data: {
            status: 'CANCELLED',
            candidateResponse: 'Hệ thống tự động hủy: Ứng viên không xác nhận tham gia trong vòng 24 giờ.'
          }
        });

        // Chỉ loại ứng viên nếu không còn vòng phỏng vấn nào khác đang hoạt động (CONFIRMED / COMPLETED / PENDING_CONFIRMATION)
        for (const cid of candidateIds) {
          const activeRounds = await tx.interviewRound.count({
            where: {
              candidateId: cid,
              status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED', 'COMPLETED'] }
            }
          });
          if (activeRounds === 0) {
            await tx.candidate.updateMany({
              where: { id: cid, status: 'INTERVIEWING' },
              data: { status: 'REJECTED' }
            });
          }
        }
      });
    }
  } catch (error) {
    console.error('Error auto-expiring interviews:', error);
  }
};

// GET: Lấy danh sách lịch phỏng vấn (tự động cập nhật các lịch hết hạn 24h)
router.get('/', async (req: Request, res: Response) => {
  try {
    await checkAndExpireInterviews();

    const interviews = await prisma.interviewRound.findMany({
      include: {
        candidate: {
          include: {
            jobPosting: true
          }
        },
        feedbacks: true
      },
      orderBy: { scheduledAt: 'asc' }
    });
    res.json(interviews);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách phỏng vấn' });
  }
});

// POST: Tạo lịch phỏng vấn mới (thiết lập hạn chót 24h để ứng viên xác nhận)
router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const { candidateId, interviewerId, roundName, scheduledAt, location } = req.body;
    
    if (!candidateId || !interviewerId || !scheduledAt) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ Ứng viên, Người phỏng vấn và Thời gian phỏng vấn.' });
    }

    const now = new Date();
    const parsedScheduledAt = parseVnDateTime(scheduledAt);
    if (isNaN(parsedScheduledAt.getTime())) {
      return res.status(400).json({ error: 'Thời gian phỏng vấn không hợp lệ.' });
    }
    if (parsedScheduledAt.getTime() < now.getTime() - 5 * 60 * 1000) {
      return res.status(400).json({ error: 'Không thể lên lịch phỏng vấn cho thời điểm trong quá khứ.' });
    }

    const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin ứng viên.' });
    }
    if (!['SCREENING', 'INTERVIEWING'].includes(candidate.status)) {
      return res.status(400).json({
        error: `Chỉ có thể lên lịch phỏng vấn cho ứng viên đang ở vòng Sơ loại (SCREENING) hoặc Phỏng vấn (INTERVIEWING). Trạng thái hiện tại: ${candidate.status}.`
      });
    }

    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 giờ kể từ thời điểm tạo
    const cleanRoundName = (roundName as string)?.trim() || 'Phỏng vấn';

    // Chống tạo trùng lịch phỏng vấn khi bấm đúp chuột nhanh hoặc trùng khung giờ
    const windowBefore = new Date(parsedScheduledAt.getTime() - 5 * 60 * 1000);
    const windowAfter = new Date(parsedScheduledAt.getTime() + 5 * 60 * 1000);
    const recentWindow = new Date(now.getTime() - 15 * 1000);

    const newInterview = await prisma.$transaction(async (tx) => {
      const duplicateInterview = await tx.interviewRound.findFirst({
        where: {
          candidateId: candidateId as string,
          status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED'] },
          OR: [
            { scheduledAt: { gte: windowBefore, lte: windowAfter } },
            { roundName: cleanRoundName, createdAt: { gte: recentWindow } }
          ]
        }
      });
      if (duplicateInterview) {
        throw Object.assign(
          new Error('Ứng viên này đã có lịch phỏng vấn trùng giờ hoặc bạn vừa bấm tạo lịch này trước đó!'),
          { statusCode: 409 }
        );
      }

      const created = await tx.interviewRound.create({
        data: { 
          candidateId: candidateId as string,
          interviewerId: interviewerId as string,
          roundName: cleanRoundName,
          scheduledAt: parsedScheduledAt,
          location: location || 'Trực tuyến (Google Meet / Zoom)',
          status: 'PENDING_CONFIRMATION',
          createdAt: now,
          expiresAt: expiresAt
        },
        include: {
          candidate: {
            include: {
              jobPosting: true
            }
          }
        }
      });

      // Cập nhật trạng thái candidate sang INTERVIEWING nếu đang ở vòng SCREENING
      if (candidate.status === 'SCREENING') {
        await tx.candidate.update({
          where: { id: candidateId },
          data: { status: 'INTERVIEWING' }
        });
      }

      return created;
    });

    // Tự động tạo Magic Link (24h) và gửi email mời phỏng vấn tới Ứng viên
    if (candidate.email) {
      try {
        const JWT_SECRET = getJwtSecret();
        const magicToken = jwt.sign(
          {
            purpose: 'MAGIC_RESPONSE',
            type: 'INTERVIEW',
            targetId: newInterview.id,
            candidateId: candidate.id,
            email: candidate.email,
            expEpoch: expiresAt.getTime()
          },
          JWT_SECRET,
          { expiresIn: '24h' }
        );

        const portalBaseUrl = getFrontendBaseUrl();
        const magicLink = `${portalBaseUrl}/candidate/respond?token=${magicToken}`;

        sendInterviewInvitationEmail({
          to: candidate.email,
          name: candidate.name,
          jobTitle: newInterview.candidate?.jobPosting?.title || 'Vị trí ứng tuyển',
          roundName: newInterview.roundName,
          scheduledAt: newInterview.scheduledAt,
          location: newInterview.location || 'Trực tuyến (Google Meet / Zoom)',
          magicLink,
          expiresAt: expiresAt
        }).catch((err) => console.error('Lỗi gửi email phỏng vấn:', err));
      } catch (tokenErr) {
        console.error('Lỗi tạo token mời phỏng vấn:', tokenErr);
      }
    }

    await createAuditLog({
      action: 'CREATE_INTERVIEW',
      tableName: 'InterviewRound',
      recordId: newInterview.id,
      accountId: (req as any).user?.accountId,
      details: `Tạo lịch phỏng vấn "${newInterview.roundName}" cho ứng viên ${newInterview.candidate?.name || newInterview.candidateId}`
    });

    return res.status(201).json(newInterview);
  } catch (error: any) {
    if (error?.statusCode === 409) {
      return res.status(409).json({ error: error.message });
    }
    console.error('Create interview error:', error);
    return res.status(500).json({ error: 'Lỗi khi tạo lịch phỏng vấn' });
  }
});

// POST: Thêm đánh giá (Feedback) cho lịch phỏng vấn (BR-REC-03-03: Thang điểm 1-10)
router.post('/:id/feedback', async (req: Request, res: Response): Promise<any> => {
  try {
    const interviewRoundId = req.params.id as string;
    const { score, comments } = req.body;
    
    if (score === undefined || score === null) {
      return res.status(400).json({ error: 'Vui lòng cung cấp điểm số đánh giá chuyên môn.' });
    }

    const numScore = Number(score);
    if (isNaN(numScore) || !Number.isInteger(numScore) || numScore < 1 || numScore > 10) {
      return res.status(400).json({ error: 'Điểm số đánh giá phải là số nguyên nằm trong thang điểm từ 1 đến 10.' });
    }

    const interview = await prisma.interviewRound.findUnique({
      where: { id: interviewRoundId },
      include: { feedbacks: true }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Không tìm thấy lịch phỏng vấn tương ứng.' });
    }

    if (interview.status === 'CANCELLED' || interview.status === 'DECLINED') {
      return res.status(400).json({ error: 'Lịch phỏng vấn này đã bị hủy hoặc ứng viên từ chối/xin đổi lịch, không thể gửi đánh giá kết quả.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Nếu đã có đánh giá trước đó, cập nhật lại
      if (interview.feedbacks.length > 0) {
        const existingFb = interview.feedbacks[0];
        const updatedFb = await tx.candidateFeedback.update({
          where: { id: existingFb.id },
          data: {
            score: numScore,
            comments: comments as string | undefined
          }
        });
        await tx.interviewRound.update({
          where: { id: interviewRoundId },
          data: { status: 'COMPLETED' }
        });
        return updatedFb;
      }

      // Tạo mới đánh giá và cập nhật trạng thái lịch thành COMPLETED
      const newFeedback = await tx.candidateFeedback.create({
        data: { 
          interviewRoundId,
          score: numScore,
          comments: comments as string | undefined
        }
      });

      await tx.interviewRound.update({
        where: { id: interviewRoundId },
        data: { status: 'COMPLETED' }
      });

      return newFeedback;
    });

    await createAuditLog({
      action: 'ADD_INTERVIEW_FEEDBACK',
      tableName: 'InterviewRound',
      recordId: interviewRoundId,
      accountId: (req as any).user?.accountId,
      details: `Đánh giá phỏng vấn "${interview.roundName}" với điểm ${numScore}/10`
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error("Lỗi khi lưu feedback:", error);
    return res.status(500).json({ error: 'Lỗi khi lưu đánh giá phỏng vấn' });
  }
});

// PUT: Cập nhật lịch phỏng vấn
router.put('/:id', async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { interviewerId, roundName, scheduledAt, location, status } = req.body;
    const existing = await prisma.interviewRound.findUnique({
      where: { id },
      include: { candidate: true }
    });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy lịch phỏng vấn.' });
    }
    if (existing.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Buổi phỏng vấn đã hoàn thành đánh giá, không thể dời lịch lại.' });
    }
    if (existing.candidate && !['SCREENING', 'INTERVIEWING'].includes(existing.candidate.status)) {
      return res.status(400).json({
        error: `Hồ sơ ứng viên đang ở trạng thái ${existing.candidate.status}, không thể chỉnh sửa lịch phỏng vấn.`
      });
    }

    const now = new Date();
    let parsedScheduledAt: Date | undefined;
    if (scheduledAt) {
      parsedScheduledAt = parseVnDateTime(scheduledAt);
      if (isNaN(parsedScheduledAt.getTime())) {
        return res.status(400).json({ error: 'Thời gian phỏng vấn không hợp lệ.' });
      }
      const isTimeChangedFromExisting = Math.abs(parsedScheduledAt.getTime() - existing.scheduledAt.getTime()) > 60 * 1000;
      if (isTimeChangedFromExisting && parsedScheduledAt.getTime() < now.getTime() - 5 * 60 * 1000) {
        return res.status(400).json({ error: 'Không thể dời lịch phỏng vấn về thời điểm trong quá khứ.' });
      }
    }

    const allowedEditStatuses = ['PENDING_CONFIRMATION', 'CONFIRMED', 'DECLINED', 'CANCELLED'];
    const timeChanged = parsedScheduledAt
      ? Math.abs(parsedScheduledAt.getTime() - existing.scheduledAt.getTime()) > 60 * 1000
      : false;
    const locationChanged =
      location !== undefined &&
      String(location || '').trim() !== String(existing.location || '').trim();

    // Nếu lịch đã CONFIRMED và HR chỉ sửa thông tin phụ (người phỏng vấn / tên vòng), giữ nguyên CONFIRMED & phản hồi ứng viên
    const isMinorEditOnConfirmed =
      existing.status === 'CONFIRMED' &&
      !timeChanged &&
      !locationChanged &&
      (!status || String(status).toUpperCase() === 'CONFIRMED');

    const nextStatus = status
      ? String(status).toUpperCase()
      : (isMinorEditOnConfirmed ? 'CONFIRMED' : 'PENDING_CONFIRMATION');
    if (!allowedEditStatuses.includes(nextStatus)) {
      return res.status(400).json({ error: 'Trạng thái lịch phỏng vấn không hợp lệ.' });
    }

    const newExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const updated = await prisma.interviewRound.update({
      where: { id },
      data: {
        interviewerId,
        roundName,
        location,
        status: nextStatus as any,
        scheduledAt: parsedScheduledAt,
        ...(isMinorEditOnConfirmed
          ? {}
          : {
              expiresAt: newExpiresAt,
              candidateResponse: null,
              respondedAt: null
            })
      },
      include: {
        candidate: {
          include: { jobPosting: true }
        }
      }
    });

    // Chỉ gửi lại email mời xác nhận (Magic Link 24h) khi lịch chuyển sang PENDING_CONFIRMATION (dời giờ/địa điểm/đặt lại)
    if (!isMinorEditOnConfirmed && nextStatus === 'PENDING_CONFIRMATION' && updated.candidate?.email) {
      try {
        const JWT_SECRET = getJwtSecret();
        const magicToken = jwt.sign(
          {
            purpose: 'MAGIC_RESPONSE',
            type: 'INTERVIEW',
            targetId: updated.id,
            candidateId: updated.candidate.id,
            email: updated.candidate.email,
            expEpoch: newExpiresAt.getTime()
          },
          JWT_SECRET,
          { expiresIn: '24h' }
        );
        const portalBaseUrl = getFrontendBaseUrl();
        const magicLink = `${portalBaseUrl}/candidate/respond?token=${magicToken}`;

        sendInterviewInvitationEmail({
          to: updated.candidate.email,
          name: updated.candidate.name,
          jobTitle: updated.candidate.jobPosting?.title || 'Vị trí ứng tuyển',
          roundName: updated.roundName,
          scheduledAt: updated.scheduledAt,
          location: updated.location || 'Trực tuyến (Google Meet / Zoom)',
          magicLink,
          expiresAt: updated.expiresAt!
        }).catch((err) => console.error('Lỗi gửi email cập nhật phỏng vấn:', err));
      } catch (err) {
        console.error('Lỗi tạo token cập nhật phỏng vấn:', err);
      }
    }

    await createAuditLog({
      action: 'UPDATE_INTERVIEW',
      tableName: 'InterviewRound',
      recordId: updated.id,
      accountId: (req as any).user?.accountId,
      details: `Cập nhật lịch phỏng vấn "${updated.roundName}"${isMinorEditOnConfirmed ? ' (giữ nguyên xác nhận CONFIRMED)' : ''}`
    });

    return res.json(updated);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật lịch phỏng vấn' });
  }
});

// DELETE: Hủy lịch phỏng vấn (Transaction an toàn, không bị lỗi khóa ngoại P2003)
router.delete('/:id', async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.interviewRound.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy lịch phỏng vấn cần xóa.' });
    }
    if (existing.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Không thể xóa buổi phỏng vấn đã hoàn thành đánh giá.' });
    }

    await prisma.$transaction(async (tx) => {
      // 1. Xóa các feedbacks gắn với vòng phỏng vấn này
      await tx.candidateFeedback.deleteMany({
        where: { interviewRoundId: id }
      });
      // 2. Xóa lịch phỏng vấn
      await tx.interviewRound.delete({
        where: { id }
      });
    });

    await createAuditLog({
      action: 'DELETE_INTERVIEW',
      tableName: 'InterviewRound',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Hủy và xóa lịch phỏng vấn ${id}`
    });

    return res.json({ message: 'Đã hủy lịch phỏng vấn thành công.' });
  } catch (error) {
    console.error("Lỗi khi hủy lịch phỏng vấn:", error);
    return res.status(500).json({ error: 'Lỗi khi hủy lịch phỏng vấn' });
  }
});

// POST: Ghi nhận ứng viên bùng lịch / vắng mặt không lý do (No-Show)
router.post('/:id/no-show', async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { reason, action } = req.body; // action: 'REJECT' (mặc định) | 'RESCHEDULE'

    const interview = await prisma.interviewRound.findUnique({
      where: { id },
      include: { candidate: true }
    });

    if (!interview) {
      return res.status(404).json({ error: 'Không tìm thấy lịch phỏng vấn.' });
    }
    if (interview.candidate?.status === 'HIRED' || interview.candidate?.status === 'REJECTED') {
      return res.status(400).json({ error: `Ứng viên đang ở trạng thái ${interview.candidate.status}, không thể ghi nhận No-show.` });
    }
    if (interview.status === 'COMPLETED' || interview.status === 'CANCELLED' || interview.status === 'DECLINED') {
      return res.status(400).json({ error: 'Chỉ có thể ghi nhận vắng mặt (No-show) cho lịch phỏng vấn đang chờ hoặc đã xác nhận.' });
    }

    const cancelReason = reason || 'Ứng viên vắng mặt không lý do (No-show)';

    await prisma.$transaction(async (tx) => {
      // 1. Cập nhật lịch hiện tại thành CANCELLED
      await tx.interviewRound.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          candidateResponse: cancelReason,
          respondedAt: new Date()
        }
      });

      // 2. Tự động loại hồ sơ ứng viên & hủy toàn bộ lịch PV / Offer đang mở khác nếu không phải dời lịch
      if (action !== 'RESCHEDULE') {
        await tx.candidate.update({
          where: { id: interview.candidateId },
          data: { status: 'REJECTED' }
        });

        await tx.interviewRound.updateMany({
          where: {
            candidateId: interview.candidateId,
            id: { not: id },
            status: { in: ['PENDING_CONFIRMATION', 'CONFIRMED'] }
          },
          data: {
            status: 'CANCELLED',
            candidateResponse: 'Hệ thống tự động hủy do ứng viên vắng mặt (No-show) và hồ sơ bị loại.'
          }
        });

        await tx.jobOffer.updateMany({
          where: {
            candidateId: interview.candidateId,
            status: 'PENDING'
          },
          data: {
            status: 'REJECTED',
            declineReason: 'Hệ thống tự động hủy do ứng viên vắng mặt phỏng vấn (No-show).',
            respondedAt: new Date()
          }
        });
      }
    });

    await createAuditLog({
      action: 'NO_SHOW_INTERVIEW',
      tableName: 'InterviewRound',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Ghi nhận vắng mặt (No-show) ứng viên ${interview.candidate?.name || interview.candidateId}: ${cancelReason}`
    });

    return res.json({ success: true, message: 'Đã ghi nhận ứng viên vắng mặt (No-show) và cập nhật hồ sơ.' });
  } catch (error) {
    console.error('Error marking no-show:', error);
    return res.status(500).json({ error: 'Lỗi khi xử lý trạng thái vắng mặt' });
  }
});

export default router;
