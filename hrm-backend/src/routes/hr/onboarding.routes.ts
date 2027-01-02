import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue } from '../system/setting.routes';
import { generateUniqueUsername } from '../../utils/recruitment.helper';
import { sendJobOfferEmail, sendWelcomeAccountEmail } from '../../utils/mailer';
import { getJwtSecret } from '../../utils/jwt';
import { getFrontendBaseUrl } from '../../utils/url';

const router = Router();
router.use(authenticateToken);
router.use(adminOnly);
const hrOnlyOnboarding = adminOnly;

const ALLOWED_ONBOARDING_CATEGORIES = ['IT_SUPPORT', 'ADMIN', 'HR', 'MANAGER'] as const;

const STANDARD_ONBOARDING_TASKS: Array<{ category: string; taskName: string }> = [
  { category: 'IT_SUPPORT', taskName: 'Khởi tạo Email công ty & cấp tài khoản M365/Workspace' },
  { category: 'IT_SUPPORT', taskName: 'Cấp tài khoản phần mềm HRM & phân quyền chức vụ' },
  { category: 'IT_SUPPORT', taskName: 'Cấp phát Laptop/PC và cài đặt phần mềm làm việc' },
  { category: 'ADMIN', taskName: 'Bố trí bàn làm việc, ghế ngồi & văn phòng phẩm' },
  { category: 'ADMIN', taskName: 'In và cấp Thẻ từ nhân viên ra vào tòa nhà' },
  { category: 'ADMIN', taskName: 'Lập biên bản bàn giao tài sản thiết bị (Mẫu BM-01)' },
  { category: 'HR', taskName: 'Hướng dẫn ký Hợp đồng thử việc & Đóng dấu lưu trữ' },
  { category: 'HR', taskName: 'Ký Cam kết Bảo mật thông tin (NDA) & Nội quy lao động' },
  { category: 'HR', taskName: 'Thu nộp & đối soát hồ sơ bản cứng (CCCD, Bằng cấp)' },
  { category: 'MANAGER', taskName: 'Chỉ định Người hướng dẫn (Mentor / Buddy kèm cặp)' },
  { category: 'MANAGER', taskName: 'Giao Bản mô tả công việc & Mục tiêu KPI thử việc' },
  { category: 'MANAGER', taskName: 'Họp tiếp nhận thành viên mới cùng toàn đội ngũ (Team)' }
];

const resolvePostOnboardingStatus = (
  activeContractType?: string | null,
  positionLevel?: string | null
): 'INTERNSHIP' | 'ACTIVE' | 'PROBATION' => {
  if (activeContractType === 'INTERNSHIP' || positionLevel?.toLowerCase() === 'intern') {
    return 'INTERNSHIP';
  }
  if (activeContractType === 'OFFICIAL_1Y' || activeContractType === 'INDEFINITE') {
    return 'ACTIVE';
  }
  return 'PROBATION';
};

// 1. Lấy danh sách nhân viên đang Onboarding (Kèm hạn nộp hồ sơ cứng theo ONBOARDING_CHECKLIST_DEADLINE & hợp đồng hiện hành)
router.get('/newbies', async (req: Request, res: Response) => {
  try {
    const deadlineDays = Number(await getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)) || 7;
    const nowMs = Date.now();

    const newbies = await prisma.employee.findMany({
      where: { status: 'ONBOARDING' },
      include: {
        department: true,
        position: true,
        contracts: {
          where: { status: 'ACTIVE' },
          orderBy: { startDate: 'desc' },
          take: 1,
          select: { id: true, contractType: true }
        },
        onboardingTasks: {
          where: {
            category: { notIn: ['OFFBOARDING_WORK', 'OFFBOARDING_IT', 'OFFBOARDING_ADMIN', 'OFFBOARDING_HR'] }
          }
        }
      },
      orderBy: { joinDate: 'desc' }
    });

    const enriched = newbies.map(emp => {
      const joinMs = emp.joinDate ? new Date(emp.joinDate).getTime() : nowMs;
      const deadlineDate = new Date(joinMs + deadlineDays * 24 * 60 * 60 * 1000);
      const daysRemaining = Math.ceil((deadlineDate.getTime() - nowMs) / (1000 * 60 * 60 * 24));
      const targetStatus = resolvePostOnboardingStatus(
        emp.contracts?.[0]?.contractType,
        emp.position?.level
      );
      return {
        ...emp,
        targetStatus,
        checklistDeadlineDays: deadlineDays,
        checklistDeadlineDate: deadlineDate,
        checklistDaysRemaining: daysRemaining,
        isChecklistOverdue: daysRemaining < 0
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách nhân sự Onboarding' });
  }
});

// 1b. Lấy danh sách Ứng viên đang chờ Hội nhập (Pre-onboarding Hub)
router.get('/pre-onboarding', async (req: Request, res: Response) => {
  try {
    const candidates = await prisma.candidate.findMany({
      where: {
        offer: {
          status: 'ACCEPTED'
        },
        status: {
          not: 'HIRED'
        }
      },
      include: {
        jobPosting: {
          include: { department: true, position: true }
        },
        offer: true,
        preOnboarding: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(candidates);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách ứng viên Pre-onboarding' });
  }
});

// 1b2. POST /api/onboarding/pre-onboarding/:candidateId/request-revision: Yêu cầu ứng viên bổ sung / chỉnh sửa hồ sơ Pre-Onboarding
router.post('/pre-onboarding/:candidateId/request-revision', hrOnlyOnboarding, async (req: any, res: Response): Promise<any> => {
  try {
    const candidateId = req.params.candidateId as string;
    const { reason } = req.body;
    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung cần ứng viên bổ sung hoặc chỉnh sửa.' });
    }

    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      include: { offer: true, jobPosting: true }
    });
    if (!candidate) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ ứng viên.' });
    }
    if (candidate.status === 'HIRED') {
      return res.status(400).json({ error: 'Ứng viên đã được tiếp nhận thành nhân viên chính thức.' });
    }
    if (!candidate.offer) {
      return res.status(400).json({ error: 'Ứng viên chưa có Offer để mở lại chỉnh sửa hồ sơ.' });
    }

    const rawExpiryDays = Number(await getSettingValue('OFFER_EXPIRY_DAYS', 3));
    const expiryDays = isNaN(rawExpiryDays) || rawExpiryDays < 1 ? 3 : rawExpiryDays;
    const extendedExpiry = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);

    const cleanReason = String(reason).trim();
    const baseOfferNotes = String(candidate.offer.notes || '')
      .replace(/(?:\r?\n\r?\n)?\[YÊU CẦU SỬA HỒ SƠ\]:[\s\S]*$/i, '')
      .trim();
    const revisionTag = `[YÊU CẦU SỬA HỒ SƠ]: ${cleanReason}`;
    const updatedNotes = baseOfferNotes ? `${baseOfferNotes}\n\n${revisionTag}` : revisionTag;

    const updatedOffer = await prisma.$transaction(async (tx) => {
      const offerRes = await tx.jobOffer.update({
        where: { id: candidate.offer!.id },
        data: {
          status: 'PENDING',
          respondedAt: null,
          expiresAt: extendedExpiry,
          notes: updatedNotes
        }
      });
      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'OFFERING' }
      });
      return offerRes;
    });

    if (candidate.email) {
      try {
        const JWT_SECRET = getJwtSecret();
        const magicToken = jwt.sign(
          {
            purpose: 'MAGIC_RESPONSE',
            type: 'OFFER',
            targetId: updatedOffer.id,
            candidateId: candidate.id,
            email: candidate.email,
            expEpoch: extendedExpiry.getTime()
          },
          JWT_SECRET,
          { expiresIn: `${expiryDays}d` }
        );
        const portalBaseUrl = getFrontendBaseUrl();
        const magicLink = `${portalBaseUrl}/candidate/respond?token=${magicToken}`;

        sendJobOfferEmail({
          to: candidate.email,
          name: candidate.name,
          jobTitle: candidate.jobPosting?.title || 'Vị trí công việc',
          baseSalary: Number(updatedOffer.baseSalary),
          probationRate: Number(updatedOffer.probationRate ?? 85),
          startDate: updatedOffer.startDate || new Date(),
          contractType: updatedOffer.contractType || 'PROBATION',
          notes: updatedNotes,
          magicLink,
          expiresAt: extendedExpiry
        }).catch((err) => console.error('Lỗi gửi email yêu cầu bổ sung hồ sơ Pre-Onboarding:', err));
      } catch (tokenErr) {
        console.error('Lỗi tạo Magic Link yêu cầu bổ sung Pre-Onboarding:', tokenErr);
      }
    }

    await createAuditLog({
      action: 'REQUEST_PREONBOARDING_REVISION',
      tableName: 'PreOnboardingProfile',
      recordId: candidateId,
      accountId: req.user?.accountId,
      details: `Yêu cầu ứng viên ${candidate.name} (${candidate.email}) bổ sung/sửa hồ sơ Pre-Onboarding: ${cleanReason}`
    });

    return res.json({
      message: `Đã gửi yêu cầu bổ sung tới ${candidate.name} và mở lại form Pre-Onboarding cho ứng viên chỉnh sửa trong ${expiryDays} ngày.`
    });
  } catch (error: any) {
    console.error('Error requesting pre-onboarding revision:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi gửi yêu cầu bổ sung hồ sơ.' });
  }
});

// 2. Chuyển đổi trạng thái (Check/Uncheck) của 1 task
router.post('/task/toggle', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const { employeeId, taskName, category, isCompleted } = req.body;
    const cleanTaskName = typeof taskName === 'string' ? taskName.trim() : '';
    const cleanCategory = typeof category === 'string' ? category.trim() : '';

    if (!employeeId || !cleanTaskName || !cleanCategory) {
      return res.status(400).json({ error: 'Thiếu thông tin employeeId, taskName hoặc category.' });
    }
    if (typeof isCompleted !== 'boolean') {
      return res.status(400).json({ error: 'Trạng thái hoàn thành (isCompleted) phải là kiểu boolean (true/false).' });
    }
    if (!(ALLOWED_ONBOARDING_CATEGORIES as readonly string[]).includes(cleanCategory)) {
      return res.status(400).json({
        error: `Danh mục checklist "${cleanCategory}" không hợp lệ (chỉ chấp nhận: ${ALLOWED_ONBOARDING_CATEGORIES.join(', ')}).`
      });
    }

    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, status: true }
    });
    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên.' });
    }
    if (emp.status !== 'ONBOARDING') {
      return res.status(400).json({
        error: `Nhân viên đang ở trạng thái ${emp.status}, chỉ có thể cập nhật checklist hội nhập khi đang ONBOARDING.`
      });
    }
    
    // Tìm task hiện tại
    let task = await prisma.onboardingTask.findFirst({
      where: { employeeId, taskName: cleanTaskName, category: cleanCategory }
    });

    if (task) {
      task = await prisma.onboardingTask.update({
        where: { id: task.id },
        data: { isCompleted }
      });
    } else {
      task = await prisma.onboardingTask.create({
        data: { employeeId, taskName: cleanTaskName, category: cleanCategory, isCompleted }
      });
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi cập nhật tiến độ công việc' });
  }
});

// 3. Hoàn tất Hội nhập -> Chuyển sang PROBATION / INTERNSHIP / ACTIVE theo Hợp đồng & Tự động kích hoạt tài khoản
router.post('/complete', authenticateToken, hrOnlyOnboarding, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, allowIncomplete } = req.body;
    if (!employeeId) {
      return res.status(400).json({ error: 'Thiếu mã nhân viên (employeeId).' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
        include: {
          department: true,
          position: true,
          account: true,
          contracts: { where: { status: 'ACTIVE' }, orderBy: { startDate: 'desc' } },
          onboardingTasks: {
            where: {
              category: { notIn: ['OFFBOARDING_WORK', 'OFFBOARDING_IT', 'OFFBOARDING_ADMIN', 'OFFBOARDING_HR'] }
            }
          }
        }
      });

      if (!employee) throw new Error('Không tìm thấy nhân viên');
      if (employee.status === 'RESIGNED') {
        throw new Error('Nhân viên đã nghỉ việc (RESIGNED), không thể hoàn tất hội nhập.');
      }
      if (employee.status !== 'ONBOARDING') {
        throw new Error(`Nhân viên đang ở trạng thái ${employee.status}, không nằm trong lộ trình Onboarding.`);
      }

      // Đếm số đầu việc chuẩn (12 mục) chưa được tick hoàn thành (chặn trường hợp onboardingTasks rỗng 0/12 vẫn cho qua)
      const missingStandardTasks = STANDARD_ONBOARDING_TASKS.filter(
        std => !employee.onboardingTasks.some(t => t.category === std.category && t.taskName === std.taskName && t.isCompleted)
      ).length;
      const otherIncompleteTasks = employee.onboardingTasks.filter(
        t =>
          !t.isCompleted &&
          !STANDARD_ONBOARDING_TASKS.some(std => std.category === t.category && std.taskName === t.taskName)
      ).length;
      const totalIncomplete = missingStandardTasks + otherIncompleteTasks;

      if (totalIncomplete > 0 && !allowIncomplete) {
        throw new Error(`Nhân sự vẫn còn ${totalIncomplete}/${STANDARD_ONBOARDING_TASKS.length} đầu việc hội nhập chưa hoàn thành. Vui lòng hoàn tất checklist trước khi tốt nghiệp Onboarding.`);
      }

      const nextStatus = resolvePostOnboardingStatus(
        employee.contracts?.[0]?.contractType,
        employee.position?.level
      );

      const updatedEmployee = await tx.employee.update({
        where: { id: employeeId },
        data: { status: nextStatus }
      });

      // Nếu nhân viên chưa có Account truy cập cổng ESS, tự động tạo Account với mật khẩu tạm ngẫu nhiên an toàn
      let account = employee.account;
      let temporaryPassword: string | null = null;
      if (!account) {
        let employeeRole = await tx.role.findUnique({ where: { name: 'EMPLOYEE' } });
        if (!employeeRole) {
          employeeRole = await tx.role.create({
            data: { name: 'EMPLOYEE', description: 'Nhân viên cổng tự phục vụ ESS' }
          });
        }

        const username = await generateUniqueUsername(tx, employee.code.toLowerCase());
        temporaryPassword = `LLA@${crypto.randomBytes(4).toString('hex')}`;
        const hashedPassword = await bcrypt.hash(temporaryPassword, 10);

        account = await tx.account.create({
          data: {
            username,
            password: hashedPassword,
            employeeId: employee.id,
            roleId: employeeRole.id,
            isActive: true,
            mustChangePassword: true
          }
        });
      } else if (!account.isActive) {
        await tx.account.update({
          where: { id: account.id },
          data: { isActive: true }
        });
      }

      return {
        updatedEmployee,
        accountCreated: !employee.account,
        username: account.username,
        temporaryPassword,
        positionTitle: employee.position?.title || 'Nhân sự mới',
        departmentName: employee.department?.name || 'Công ty TNHH LLA'
      };
    });

    if (result.accountCreated && result.temporaryPassword && result.updatedEmployee.email) {
      sendWelcomeAccountEmail({
        to: result.updatedEmployee.email,
        fullName: result.updatedEmployee.fullName,
        employeeCode: result.updatedEmployee.code,
        username: result.username,
        temporaryPassword: result.temporaryPassword,
        positionTitle: result.positionTitle,
        departmentName: result.departmentName
      }).catch((err) => console.error('Lỗi gửi email thông tin tài khoản ESS sau Onboarding:', err));
    }

    await createAuditLog({
      action: 'COMPLETE_ONBOARDING',
      tableName: 'Employee',
      recordId: employeeId,
      accountId: req.user?.accountId,
      details: `Hoàn tất chương trình hội nhập nhân sự ${result.updatedEmployee.fullName} (${result.updatedEmployee.code}). Chuyển trạng thái sang ${result.updatedEmployee.status}.`
    });

    res.json({
      message: 'Hoàn tất hội nhập nhân viên thành công!',
      employee: result.updatedEmployee,
      ...(result.accountCreated ? { account: { username: result.username, temporaryPassword: result.temporaryPassword } } : {})
    });
  } catch (error: any) {
    console.error('Error completing onboarding:', error);
    res.status(400).json({ error: error.message || 'Lỗi khi hoàn tất hội nhập' });
  }
});

export default router;

