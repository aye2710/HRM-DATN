import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getVnNowParts, parseCalendarDateToUtc } from '../../utils/date';

const router = Router();

const hasTextFieldChanged = (incoming: unknown, existing: string | null | undefined): boolean => {
  if (incoming === undefined) return false;
  return String(incoming ?? '').trim() !== String(existing ?? '').trim();
};

const hasIdFieldChanged = (incoming: unknown, existing: string | null | undefined): boolean => {
  if (incoming === undefined) return false;
  const normalizedIncoming = incoming === '' || incoming === null ? null : String(incoming);
  const normalizedExisting = existing || null;
  return normalizedIncoming !== normalizedExisting;
};

const hasDateFieldChanged = (incoming: unknown, existing: Date | null | undefined): boolean => {
  if (incoming === undefined) return false;
  const incomingStr = incoming ? String(incoming).trim().slice(0, 10) : '';
  if (!incomingStr && !existing) return false;
  if (!incomingStr || !existing) return true;
  const utcStr = existing.toISOString().slice(0, 10);
  const vnStr = getVnNowParts(existing).dateStr;
  return incomingStr !== utcStr && incomingStr !== vnStr;
};

// GET: Lấy danh sách Job Posting (hỗ trợ ?status=PUBLISHED cho Cổng tuyển dụng công khai)
router.get('/', async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const statusQuery = req.query.status as string;

    // BR-CAN-01: Cổng ứng viên chỉ nhận tin PUBLISHED, đã đến ngày phát hành và chưa hết hạn (theo ngày lịch VN UTC+7)
    if (statusQuery === 'PUBLISHED') {
      const now = new Date();
      const vnToday = getVnNowParts(now);
      const vnTodayEndUtc = new Date(Date.UTC(vnToday.year, vnToday.month - 1, vnToday.day, 23, 59, 59, 999));

      const publicJobs = await prisma.jobPosting.findMany({
        where: {
          status: 'PUBLISHED',
          AND: [
            {
              OR: [
                { publishDate: null },
                { publishDate: { lte: vnTodayEndUtc } }
              ]
            },
            {
              OR: [
                { deadline: null },
                { deadline: { gte: vnToday.utcDate } }
              ]
            }
          ]
        },
        include: {
          department: {
            select: { name: true }
          },
          position: {
            select: { title: true }
          }
        },
        orderBy: { title: 'asc' }
      });
      return res.json(publicJobs);
    }

    // Luồng quản trị nội bộ: Bắt buộc Token + quyền ADMIN (chặn EMPLOYEE xem tin DRAFT/CLOSED)
    return authenticateToken(req, res, () => {
      return adminOnly(req, res, async () => {
        try {
          const jobs = await prisma.jobPosting.findMany({
            include: {
              _count: {
                select: { candidates: true }
              },
              candidates: {
                select: { status: true }
              },
              department: {
                select: { name: true }
              },
              position: {
                select: { title: true }
              }
            },
            orderBy: { title: 'asc' }
          });
          return res.json(jobs);
        } catch (err) {
          return res.status(500).json({ error: 'Lỗi khi lấy danh sách tin tuyển dụng nội bộ' });
        }
      });
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách tin tuyển dụng' });
  }
});

// POST: Tạo Job Posting (Bảo vệ bằng authenticateToken + requireRole)
router.post('/', authenticateToken, adminOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { 
      title, description, status, amount, publishDate, deadline, departmentId, positionId, 
      salaryRange, jobType, level, location, workplaceType, experienceLevel, 
      recruitmentReason, recruiterName, targetStartDate 
    } = req.body;
    
    if (!title || !String(title).trim()) return res.status(400).json({ error: 'Tiêu đề không được bỏ trống' });

    const allowedStatuses = ['DRAFT', 'PUBLISHED', 'CLOSED'];
    const targetStatus = status ? String(status).toUpperCase() : 'DRAFT';
    if (!allowedStatuses.includes(targetStatus)) {
      return res.status(400).json({ error: 'Trạng thái chiến dịch không hợp lệ (chỉ chấp nhận DRAFT, PUBLISHED, CLOSED).' });
    }

    const parsedAmount = amount !== undefined ? parseInt(String(amount), 10) : 1;
    if (isNaN(parsedAmount) || parsedAmount < 1) {
      return res.status(400).json({ error: 'Số lượng cần tuyển phải là số nguyên >= 1.' });
    }

    const vnToday = getVnNowParts();
    const parsedPublishPart = publishDate ? parseCalendarDateToUtc(publishDate) : vnToday;
    const parsedDeadlinePart = deadline ? parseCalendarDateToUtc(deadline) : null;
    const parsedTargetStartPart = targetStartDate ? parseCalendarDateToUtc(targetStartDate) : null;
    if (!parsedPublishPart || (deadline && !parsedDeadlinePart) || (targetStartDate && !parsedTargetStartPart)) {
      return res.status(400).json({ error: 'Định dạng ngày phát hành / ngày kết thúc / ngày nhận việc dự kiến không hợp lệ.' });
    }
    const parsedPublish = parsedPublishPart.utcDate;
    const parsedDeadline = parsedDeadlinePart ? parsedDeadlinePart.utcDate : null;
    const parsedTargetStart = parsedTargetStartPart ? parsedTargetStartPart.utcDate : null;
    if (parsedDeadlinePart && parsedDeadlinePart.dateStr < parsedPublishPart.dateStr) {
      return res.status(400).json({ error: 'Ngày kết thúc không được nhỏ hơn Ngày phát hành.' });
    }

    // 1. Kiểm tra Định biên nhân sự (Quota) của phòng ban (cộng tổng các chiến dịch đang mở/nháp)
    if (departmentId && targetStatus !== 'CLOSED') {
      const dept = await prisma.department.findUnique({
        where: { id: departmentId as string },
        include: {
          _count: {
            select: {
              employees: {
                where: { status: { not: 'RESIGNED' } }
              }
            }
          }
        }
      });

      if (!dept) {
        return res.status(400).json({ error: 'Phòng ban được chọn không tồn tại.' });
      }
      if (dept.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Phòng ban "${dept.name}" hiện đã ngừng hoạt động, không thể mở tin tuyển dụng.` });
      }

      const otherOpenJobs = await prisma.jobPosting.findMany({
        where: {
          departmentId: dept.id,
          status: { in: ['PUBLISHED', 'DRAFT'] }
        },
        select: {
          amount: true,
          candidates: { where: { status: 'HIRED' }, select: { id: true } }
        }
      });
      const otherOpenSlots = otherOpenJobs.reduce(
        (sum, j) => sum + Math.max(0, j.amount - j.candidates.length),
        0
      );

      const currentEmployees = dept._count.employees;
      const quota = dept.quota || 15;

      if (currentEmployees + otherOpenSlots + parsedAmount > quota) {
        return res.status(400).json({
          error: `Phòng ban "${dept.name}" đã vượt trần định biên nhân sự! (Hiện tại: ${currentEmployees}/${quota} nhân sự, chỉ tiêu đang mở ở tin khác: ${otherOpenSlots}, yêu cầu thêm: ${parsedAmount}). Cần nâng định biên hoặc đóng tin cũ trước khi đăng tuyển.`
        });
      }
    }

    const newJob = await prisma.jobPosting.create({
      data: { 
        title: String(title).trim(),
        description: (description as string) || '',
        status: targetStatus,
        amount: parsedAmount,
        publishDate: parsedPublish,
        deadline: parsedDeadline,
        targetStartDate: parsedTargetStart,
        departmentId: departmentId ? (departmentId as string) : null,
        positionId: positionId ? (positionId as string) : null,
        salaryRange: salaryRange ? (salaryRange as string) : null,
        jobType: jobType ? (jobType as string) : 'Full-time',
        level: level ? (level as string) : null,
        location: location || 'Hà Nội',
        workplaceType: workplaceType || 'On-site',
        experienceLevel: experienceLevel || 'Không yêu cầu',
        recruitmentReason: recruitmentReason || 'EXPANSION',
        recruiterName: recruiterName || null
      }
    });
    await createAuditLog({
      action: 'CREATE_JOB_POSTING',
      tableName: 'JobPosting',
      recordId: newJob.id,
      accountId: (req as any).user?.accountId,
      details: `Tạo tin tuyển dụng "${newJob.title}" (${newJob.status}, số lượng: ${newJob.amount})`
    });
    return res.status(201).json(newJob);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi thêm tin tuyển dụng' });
  }
});

// PUT: Cập nhật Job Posting (Khóa thông tin cốt lõi khi đang Phát hành hoặc đã có ứng viên)
router.put('/:id', authenticateToken, adminOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const {
      title, description, status, amount, publishDate, deadline, departmentId, positionId,
      salaryRange, jobType, level, location, workplaceType, experienceLevel,
      recruitmentReason, recruiterName, targetStartDate
    } = req.body;

    const existingJob = await prisma.jobPosting.findUnique({
      where: { id },
      include: { _count: { select: { candidates: true } } }
    });
    if (!existingJob) {
      return res.status(404).json({ error: 'Không tìm thấy tin tuyển dụng.' });
    }

    const candidateCount = existingJob._count.candidates;
    const hiredCount = await prisma.candidate.count({
      where: { jobPostingId: id, status: 'HIRED' }
    });

    // 1. Khi đã có ứng viên ứng tuyển (bất kể trạng thái): khóa cố định Vị trí và Phòng ban
    if (candidateCount > 0 && (hasIdFieldChanged(positionId, existingJob.positionId) || hasIdFieldChanged(departmentId, existingJob.departmentId))) {
      return res.status(400).json({
        error: `Chiến dịch đã có ${candidateCount} ứng viên ứng tuyển, không thể thay đổi Vị trí hoặc Phòng ban để đảm bảo toàn vẹn hồ sơ.`
      });
    }

    // 2. Khi đang Phát hành (PUBLISHED): khóa các trường cốt lõi, chỉ mở gia hạn ngày kết thúc, số lượng & trạng thái
    const isPublished = existingJob.status === 'PUBLISHED';
    if (isPublished) {
      const coreModified =
        hasTextFieldChanged(title, existingJob.title) ||
        hasTextFieldChanged(description, existingJob.description) ||
        hasIdFieldChanged(positionId, existingJob.positionId) ||
        hasIdFieldChanged(departmentId, existingJob.departmentId) ||
        hasTextFieldChanged(salaryRange, existingJob.salaryRange) ||
        hasTextFieldChanged(jobType, existingJob.jobType) ||
        hasTextFieldChanged(level, existingJob.level) ||
        hasTextFieldChanged(location, existingJob.location) ||
        hasTextFieldChanged(workplaceType, existingJob.workplaceType) ||
        hasTextFieldChanged(experienceLevel, existingJob.experienceLevel) ||
        hasTextFieldChanged(recruitmentReason, existingJob.recruitmentReason) ||
        hasTextFieldChanged(recruiterName, existingJob.recruiterName) ||
        hasDateFieldChanged(publishDate, existingJob.publishDate) ||
        hasDateFieldChanged(targetStartDate, existingJob.targetStartDate);

      if (coreModified) {
        return res.status(400).json({
          error: 'Chiến dịch đang Phát hành công khai! Không được sửa thông tin cốt lõi (Vị trí, Tiêu đề, Mức lương, Ngày phát hành, JD...). Chỉ được gia hạn Ngày kết thúc, điều chỉnh Số lượng hoặc Ngừng phát hành.'
        });
      }
    }

    const normalizedIncomingStatus = status !== undefined ? String(status).toUpperCase() : existingJob.status;
    if (!['DRAFT', 'PUBLISHED', 'CLOSED'].includes(normalizedIncomingStatus)) {
      return res.status(400).json({ error: 'Trạng thái chiến dịch không hợp lệ.' });
    }
    if (isPublished && normalizedIncomingStatus === 'DRAFT' && candidateCount > 0) {
      return res.status(400).json({
        error: `Chiến dịch đã có ${candidateCount} ứng viên ứng tuyển, vui lòng chuyển sang "Ngừng phát hành" thay vì đưa về Bản nháp.`
      });
    }

    // 3. Kiểm tra Số lượng cần tuyển (>= số đã HIRED và không vượt trần định biên khi mở/giữ PUBLISHED)
    const parsedAmount = amount !== undefined ? parseInt(String(amount), 10) : existingJob.amount;
    if (isNaN(parsedAmount) || parsedAmount < 1) {
      return res.status(400).json({ error: 'Số lượng cần tuyển phải lớn hơn hoặc bằng 1.' });
    }
    if (parsedAmount < hiredCount) {
      return res.status(400).json({
        error: `Số lượng cần tuyển (${parsedAmount}) không được nhỏ hơn số nhân sự đã tiếp nhận (${hiredCount}).`
      });
    }
    const targetUpdateStatus = normalizedIncomingStatus;
    if (existingJob.status === 'CLOSED' && targetUpdateStatus === 'PUBLISHED' && hiredCount >= parsedAmount) {
      return res.status(400).json({ error: `Chiến dịch đã tuyển đủ ${hiredCount}/${parsedAmount} chỉ tiêu, cần tăng số lượng tuyển trước khi mở lại.` });
    }
    const effectiveFinalStatus = targetUpdateStatus === 'PUBLISHED' && hiredCount >= parsedAmount ? 'CLOSED' : targetUpdateStatus;

    const effectiveDeptId = departmentId === '' ? null : (departmentId ? String(departmentId) : existingJob.departmentId);
    // Chỉ kiểm tra định biên khi tin ở trạng thái mở/nháp (không chặn khi HR đóng chiến dịch CLOSED!)
    if (effectiveDeptId && effectiveFinalStatus !== 'CLOSED') {
      const dept = await prisma.department.findUnique({
        where: { id: effectiveDeptId },
        include: {
          _count: {
            select: { employees: { where: { status: { not: 'RESIGNED' } } } }
          }
        }
      });

      if (!dept) {
        return res.status(400).json({ error: 'Phòng ban không tồn tại.' });
      }
      if (dept.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Phòng ban "${dept.name}" đã ngừng hoạt động, không thể phát hành chiến dịch tuyển dụng.` });
      }

      const otherOpenJobs = await prisma.jobPosting.findMany({
        where: {
          departmentId: dept.id,
          id: { not: id },
          status: { in: ['PUBLISHED', 'DRAFT'] }
        },
        select: {
          amount: true,
          candidates: { where: { status: 'HIRED' }, select: { id: true } }
        }
      });
      const otherOpenSlots = otherOpenJobs.reduce(
        (sum, j) => sum + Math.max(0, j.amount - j.candidates.length),
        0
      );

      const currentEmployees = dept._count.employees;
      const remainingNeeded = Math.max(0, parsedAmount - hiredCount);
      const quota = dept.quota || 15;

      if (currentEmployees + otherOpenSlots + remainingNeeded > quota) {
        return res.status(400).json({
          error: `Phòng ban "${dept.name}" vượt trần định biên! (Hiện có: ${currentEmployees}/${quota}, tin mở khác: ${otherOpenSlots}, tin này cần thêm: ${remainingNeeded}).`
        });
      }
    }

    // 4. Kiểm tra Ngày kết thúc >= Ngày phát hành (chuẩn hóa theo ngày lịch UTC midnight, tránh lệch giờ VN)
    const parsedPublishPart = publishDate !== undefined ? (publishDate ? parseCalendarDateToUtc(publishDate) : null) : (existingJob.publishDate ? parseCalendarDateToUtc(existingJob.publishDate) : null);
    const parsedDeadlinePart = deadline !== undefined ? (deadline ? parseCalendarDateToUtc(deadline) : null) : (existingJob.deadline ? parseCalendarDateToUtc(existingJob.deadline) : null);
    const parsedTargetStartPart = targetStartDate !== undefined ? (targetStartDate ? parseCalendarDateToUtc(targetStartDate) : null) : (existingJob.targetStartDate ? parseCalendarDateToUtc(existingJob.targetStartDate) : null);
    if (
      (publishDate !== undefined && publishDate && !parsedPublishPart) ||
      (deadline !== undefined && deadline && !parsedDeadlinePart) ||
      (targetStartDate !== undefined && targetStartDate && !parsedTargetStartPart)
    ) {
      return res.status(400).json({ error: 'Định dạng ngày phát hành / ngày kết thúc / ngày nhận việc dự kiến không hợp lệ.' });
    }
    if (parsedPublishPart && parsedDeadlinePart) {
      if (parsedDeadlinePart.dateStr < parsedPublishPart.dateStr) {
        return res.status(400).json({ error: 'Ngày kết thúc không được nhỏ hơn Ngày phát hành.' });
      }
    }

    // Nếu đang PUBLISHED, chỉ cập nhật đúng các trường vận hành được phép (status, deadline, amount)
    const updateData = isPublished
      ? {
          status: effectiveFinalStatus,
          amount: parsedAmount,
          deadline: deadline !== undefined ? (parsedDeadlinePart ? parsedDeadlinePart.utcDate : null) : undefined
        }
      : {
          title: title as string,
          description: description as string,
          status: effectiveFinalStatus,
          amount: parsedAmount,
          publishDate: publishDate !== undefined ? (parsedPublishPart ? parsedPublishPart.utcDate : null) : undefined,
          deadline: deadline !== undefined ? (parsedDeadlinePart ? parsedDeadlinePart.utcDate : null) : undefined,
          targetStartDate: targetStartDate !== undefined ? (parsedTargetStartPart ? parsedTargetStartPart.utcDate : null) : undefined,
          departmentId: departmentId === '' ? null : (departmentId ? (departmentId as string) : undefined),
          positionId: positionId === '' ? null : (positionId ? (positionId as string) : undefined),
          salaryRange: salaryRange !== undefined ? (salaryRange as string) : undefined,
          jobType: jobType !== undefined ? (jobType as string) : undefined,
          level: level !== undefined ? (level as string) : undefined,
          location: location !== undefined ? (location as string) : undefined,
          workplaceType: workplaceType !== undefined ? (workplaceType as string) : undefined,
          experienceLevel: experienceLevel !== undefined ? (experienceLevel as string) : undefined,
          recruitmentReason: recruitmentReason !== undefined ? (recruitmentReason as string) : undefined,
          recruiterName: recruiterName !== undefined ? (recruiterName as string) : undefined
        };

    const updatedJob = await prisma.jobPosting.update({
      where: { id },
      data: updateData
    });
    await createAuditLog({
      action: 'UPDATE_JOB_POSTING',
      tableName: 'JobPosting',
      recordId: updatedJob.id,
      accountId: (req as any).user?.accountId,
      details: `Cập nhật tin tuyển dụng "${updatedJob.title}" (trạng thái: ${updatedJob.status})`
    });
    return res.json(updatedJob);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi cập nhật tin tuyển dụng' });
  }
});

// DELETE: Xóa Job Posting (Chỉ Admin và HR Manager; chặn xóa khi đang PUBLISHED hoặc đã có ứng viên)
router.delete('/:id', authenticateToken, adminOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;

    const job = await prisma.jobPosting.findUnique({
      where: { id },
      include: { _count: { select: { candidates: true } } }
    });
    if (!job) {
      return res.status(404).json({ error: 'Không tìm thấy tin tuyển dụng.' });
    }
    if (job.status === 'PUBLISHED') {
      return res.status(400).json({ error: 'Không thể xóa tin tuyển dụng đang ở trạng thái Phát hành! Vui lòng chuyển sang Ngừng phát hành trước.' });
    }
    if (job._count.candidates > 0) {
      return res.status(400).json({ error: 'Không thể xóa tin tuyển dụng đang có ứng viên ứng tuyển.' });
    }

    await prisma.jobPosting.delete({ where: { id } });
    await createAuditLog({
      action: 'DELETE_JOB_POSTING',
      tableName: 'JobPosting',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Xóa tin tuyển dụng "${job.title}"`
    });
    return res.json({ message: 'Xóa tin tuyển dụng thành công.' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa tin tuyển dụng' });
  }
});

export default router;
