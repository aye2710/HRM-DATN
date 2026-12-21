import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue } from '../system/setting.routes';
import { generateUniqueUsername } from '../../utils/recruitment.helper';

const router = Router();
router.use(authenticateToken);
const hrOnlyOnboarding = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'HR_STAFF');
router.use(requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'HR_STAFF', 'IT_SUPPORT'));

// 1. Lấy danh sách nhân viên đang Onboarding (Kèm hạn nộp hồ sơ cứng theo ONBOARDING_CHECKLIST_DEADLINE)
router.get('/newbies', async (req: Request, res: Response) => {
  try {
    const deadlineDays = Number(await getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)) || 7;
    const nowMs = Date.now();

    const newbies = await prisma.employee.findMany({
      where: { status: 'ONBOARDING' },
      include: {
        department: true,
        position: true,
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
      return {
        ...emp,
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
      include: { offer: true }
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

    await prisma.$transaction(async (tx) => {
      await tx.jobOffer.update({
        where: { id: candidate.offer!.id },
        data: {
          status: 'PENDING',
          expiresAt: extendedExpiry,
          notes: `[YÊU CẦU SỬA HỒ SƠ]: ${String(reason).trim()}`
        }
      });
      await tx.candidate.update({
        where: { id: candidateId },
        data: { status: 'OFFERING' }
      });
    });

    await createAuditLog({
      action: 'REQUEST_PREONBOARDING_REVISION',
      tableName: 'PreOnboardingProfile',
      recordId: candidateId,
      accountId: req.user?.accountId,
      details: `Yêu cầu ứng viên ${candidate.name} (${candidate.email}) bổ sung/sửa hồ sơ Pre-Onboarding: ${String(reason).trim()}`
    });

    return res.json({
      message: `Đã gửi yêu cầu bổ sung tới ${candidate.name} và mở lại form Pre-Onboarding cho ứng viên chỉnh sửa trong ${expiryDays} ngày.`
    });
  } catch (error: any) {
    console.error('Error requesting pre-onboarding revision:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi gửi yêu cầu bổ sung hồ sơ.' });
  }
});

// 1c. Giám sát Tuân thủ Hồ sơ & Khóa chi trả (Hồ sơ nhân sự & BOD Logs)
router.get('/compliance-overview', async (req: Request, res: Response) => {
  try {
    const deadlineDays = Number(await getSettingValue('ONBOARDING_CHECKLIST_DEADLINE', 7)) || 7;
    const newbies = await prisma.employee.findMany({
      where: { status: 'ONBOARDING' },
      include: {
        department: true,
        position: true,
        onboardingTasks: {
          where: {
            category: { notIn: ['OFFBOARDING_WORK', 'OFFBOARDING_IT', 'OFFBOARDING_ADMIN', 'OFFBOARDING_HR'] }
          }
        }
      },
      orderBy: { joinDate: 'desc' }
    });
    const auditLogs = await prisma.auditLog.findMany({
      where: { action: 'BOD_OVERRIDE_ONBOARDING_PAYROLL_LOCK' },
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    res.json({ newbies, auditLogs, checklistDeadlineDays: deadlineDays });
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy dữ liệu giám sát hồ sơ và khóa lương' });
  }
});

// 2. Chuyển đổi trạng thái (Check/Uncheck) của 1 task
router.post('/task/toggle', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const { employeeId, taskName, category, isCompleted } = req.body;
    if (!employeeId || !taskName || !category) {
      return res.status(400).json({ error: 'Thiếu thông tin employeeId, taskName hoặc category.' });
    }
    const empExists = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true } });
    if (!empExists) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên.' });
    }
    
    // Tìm task hiện tại
    let task = await prisma.onboardingTask.findFirst({
      where: { employeeId, taskName, category }
    });

    if (task) {
      task = await prisma.onboardingTask.update({
        where: { id: task.id },
        data: { isCompleted }
      });
    } else {
      task = await prisma.onboardingTask.create({
        data: { employeeId, taskName, category, isCompleted }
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
    const { employeeId } = req.body;
    if (!employeeId) {
      return res.status(400).json({ error: 'Thiếu mã nhân viên (employeeId).' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const employee = await tx.employee.findUnique({
        where: { id: employeeId },
        include: {
          position: true,
          account: true,
          contracts: { where: { status: 'ACTIVE' }, orderBy: { startDate: 'desc' } }
        }
      });

      if (!employee) throw new Error('Không tìm thấy nhân viên');
      if (employee.status === 'RESIGNED') {
        throw new Error('Nhân viên đã nghỉ việc (RESIGNED), không thể hoàn tất hội nhập.');
      }
      if (employee.status !== 'ONBOARDING') {
        throw new Error(`Nhân viên đang ở trạng thái ${employee.status}, không nằm trong lộ trình Onboarding.`);
      }

      const activeContractType = employee.contracts?.[0]?.contractType;
      let nextStatus: any = 'PROBATION';
      if (activeContractType === 'INTERNSHIP' || employee.position?.level?.toLowerCase() === 'intern') {
        nextStatus = 'INTERNSHIP';
      } else if (activeContractType === 'OFFICIAL_1Y' || activeContractType === 'INDEFINITE') {
        nextStatus = 'ACTIVE';
      }

      const updatedEmployee = await tx.employee.update({
        where: { id: employeeId },
        data: { status: nextStatus }
      });

      // Nếu nhân viên chưa có Account truy cập cổng ESS, tự động tạo Account
      let account = employee.account;
      if (!account) {
        let employeeRole = await tx.role.findUnique({ where: { name: 'EMPLOYEE' } });
        if (!employeeRole) {
          employeeRole = await tx.role.create({
            data: { name: 'EMPLOYEE', description: 'Nhân viên cổng tự phục vụ ESS' }
          });
        }

        const username = await generateUniqueUsername(tx, employee.code.toLowerCase());
        const hashedPassword = await bcrypt.hash('123456', 10);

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

      return { updatedEmployee, accountCreated: !employee.account };
    });

    await createAuditLog({
      action: 'COMPLETE_ONBOARDING',
      tableName: 'Employee',
      recordId: employeeId,
      accountId: req.user?.accountId,
      details: `Hoàn tất chương trình hội nhập nhân sự ${result.updatedEmployee.fullName} (${result.updatedEmployee.code}). Chuyển trạng thái sang ${result.updatedEmployee.status}.`
    });

    res.json({
      message: 'Hoàn tất hội nhập nhân viên thành công!',
      employee: result.updatedEmployee
    });
  } catch (error: any) {
    console.error('Error completing onboarding:', error);
    res.status(400).json({ error: error.message || 'Lỗi khi hoàn tất hội nhập' });
  }
});

// 4. Phê duyệt ngoại lệ mở khóa lương từ Ban Giám đốc (FE-G06 - BOD Override & Audit Trail)
router.post('/bod-override', authenticateToken, requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER'), async (req: any, res: any) => {
  try {
    const { employeeId, reason } = req.body;
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: 'Bắt buộc nhập lý do ngoại lệ theo chuẩn kiểm toán' });
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId }
    });
    if (!employee) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    }

    // Ghi nhận Audit Log bất biến & mở khóa các phiếu lương đang tạm giữ của nhân sự này
    const log = await createAuditLog({
      action: 'BOD_OVERRIDE_ONBOARDING_PAYROLL_LOCK',
      tableName: 'Employee',
      recordId: employeeId,
      accountId: req.user?.accountId || 'BOD_ADMIN',
      details: `Ban Giám đốc phê duyệt mở khóa chi trả lương ngoại lệ cho ${employee.fullName} (${employee.code}). Lý do: ${reason}`
    });

    const empPayslips = await prisma.payslip.findMany({
      where: {
        employeeId,
        payrollPeriod: { status: { not: 'LOCKED' } }
      },
      include: { details: true }
    });
    for (const ps of empPayslips) {
      await prisma.payslipDetail.deleteMany({
        where: { payslipId: ps.id, type: 'PAYMENT_HOLD' }
      });
      const alreadyUnlocked = ps.details.some((d: any) => d.type === 'PAYMENT_UNLOCKED');
      if (!alreadyUnlocked) {
        await prisma.payslipDetail.create({
          data: {
            payslipId: ps.id,
            type: 'PAYMENT_UNLOCKED',
            amount: 0,
            description: `BGĐ phê duyệt mở khóa ngoại lệ: ${String(reason).trim()}`
          }
        });
      }
    }

    res.json({
      success: true,
      message: 'Phê duyệt ngoại lệ thành công và đã lưu vết Audit Trail',
      log
    });
  } catch (error: any) {
    console.error('Error processing BOD override:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi phê duyệt ngoại lệ' });
  }
});

export default router;

