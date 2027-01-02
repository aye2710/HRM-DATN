import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue } from '../system/setting.routes';
import { calculateResignationLeaveSettlement } from '../attendance/leave.routes';
import { getVnNowParts, parseCalendarDateToUtc } from '../../utils/date';

const router = Router();
router.use(authenticateToken);
router.use(adminOnly);

const hrOnly = adminOnly;
const hrOrIt = adminOnly;

// Danh mục các đầu việc bàn giao chuẩn 4 khối (Offboarding Checklist Standards)
export const DEFAULT_OFFBOARDING_TASKS = [
  // Khối 1: Bàn giao chuyên môn & Quản lý trực tiếp
  { taskName: 'Bàn giao tài liệu nghiệp vụ, quy trình và đầu việc đang phụ trách', category: 'OFFBOARDING_WORK' },
  { taskName: 'Chuyển giao mã nguồn, tài khoản dự án và đầu mối khách hàng', category: 'OFFBOARDING_WORK' },
  { taskName: 'Trưởng bộ phận ký biên bản nghiệm thu bàn giao chuyên môn', category: 'OFFBOARDING_WORK' },
  
  // Khối 2: Khối IT Support & Hạ tầng Kỹ thuật (BM-02)
  { taskName: 'Kiểm kê và thu hồi Laptop làm việc & Bộ sạc chính hãng', category: 'OFFBOARDING_IT' },
  { taskName: 'Thu hồi tài khoản Email, M365/Workspace và phần mềm nội bộ', category: 'OFFBOARDING_IT' },
  { taskName: 'Thu hồi quyền truy cập VPN, máy chủ và hạ tầng kỹ thuật', category: 'OFFBOARDING_IT' },
  { taskName: 'Lập & ký Biên bản thu hồi tài sản theo biểu mẫu BM-02', category: 'OFFBOARDING_IT' },

  // Khối 3: Khối Hành chính - Quản trị Văn phòng
  { taskName: 'Thu hồi thẻ từ ra vào tòa nhà, thẻ gửi xe công ty', category: 'OFFBOARDING_ADMIN' },
  { taskName: 'Bàn giao chìa khóa tủ cá nhân & các tài sản hành chính', category: 'OFFBOARDING_ADMIN' },

  // Khối 4: Khối Nhân sự & Kế toán Quyết toán
  { taskName: 'Soạn thảo & Ban hành Quyết định chấm dứt HĐLĐ (trình BGĐ)', category: 'OFFBOARDING_HR' },
  { taskName: 'Chốt ngày công thực tế & quyết toán tiền nghỉ phép năm còn tồn', category: 'OFFBOARDING_HR' },
  { taskName: 'Thanh lý hợp đồng lao động & bàn giao sổ BHXH', category: 'OFFBOARDING_HR' },
  { taskName: 'Khóa an ninh tài khoản hệ thống lúc 18:00 ngày làm việc cuối', category: 'OFFBOARDING_HR' },
];

// Helper dùng chung để khởi tạo bộ checklist bàn giao 4 khối (tránh trùng lặp giữa Offboarding & Decision)
export const ensureOffboardingChecklist = async (client: any, employeeId: string) => {
  const existingTasks = await client.onboardingTask.findMany({
    where: {
      employeeId,
      category: { in: ['OFFBOARDING_WORK', 'OFFBOARDING_IT', 'OFFBOARDING_ADMIN', 'OFFBOARDING_HR'] }
    },
    select: { taskName: true, category: true }
  });
  const existingKeys = new Set(existingTasks.map((t: any) => `${t.category}::${t.taskName}`));

  const toCreate = DEFAULT_OFFBOARDING_TASKS
    .filter((t) => !existingKeys.has(`${t.category}::${t.taskName}`))
    .map((t) => ({
      employeeId,
      taskName: t.taskName,
      category: t.category,
      isCompleted: false
    }));

  if (toCreate.length > 0) {
    await client.onboardingTask.createMany({ data: toCreate });
  }
};

// Helper quét khóa an ninh tài khoản đến hạn thôi việc (dùng chung cho API thủ công & lịch tự động 18:00)
export const runDailySecurityCutoff = async (accountId?: string) => {
  const autoLockSetting = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);
  if (autoLockSetting === false || String(autoLockSetting).toLowerCase() === 'false') {
    return { lockedCount: 0, skipped: true };
  }

  const vnNow = getVnNowParts();
  // Trước 18:00 giờ VN chỉ khóa nhân sự đã qua ngày nghỉ việc (< hôm nay); từ 18:00 trở đi khóa cả ngày hôm nay (<= hôm nay)
  const dateFilter = vnNow.hour >= 18 ? { lte: vnNow.utcDate } : { lt: vnNow.utcDate };
  const candidates = await prisma.employee.findMany({
    where: {
      OR: [
        { status: 'RESIGNED' },
        {
          resignationDate: {
            not: null,
            ...dateFilter
          }
        }
      ]
    },
    select: { id: true, code: true, fullName: true }
  });

  const candidateIds = candidates.map((c) => c.id);
  if (candidateIds.length === 0) {
    return { lockedCount: 0 };
  }

  const updateResult = await prisma.account.updateMany({
    where: {
      employeeId: { in: candidateIds },
      isActive: true
    },
    data: {
      isActive: false
    }
  });

  if (updateResult.count > 0) {
    await createAuditLog({
      action: 'TRIGGER_DAILY_SECURITY_CUTOFF',
      tableName: 'Account',
      recordId: 'SYSTEM',
      accountId: accountId || 'SYSTEM',
      details: `Quét an ninh tự động: Đã khóa ${updateResult.count} tài khoản người dùng của nhân sự đã/đến hạn thôi việc.`
    });
  }

  return { lockedCount: updateResult.count };
};

const TERMINATION_DECISION_WHERE = {
  OR: [
    { type: 'TERMINATION' as const },
    { type: 'DISCIPLINE' as const, disciplineForm: { contains: 'sa thải', mode: 'insensitive' as const } }
  ]
};

// 1. GET /api/offboarding/overview: Lấy tổng quan toàn bộ tiến trình nghỉ việc
router.get('/overview', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    // 1.1 Lấy danh sách nhân viên đã nghỉ (RESIGNED)
    const resigned = await prisma.employee.findMany({
      where: { status: 'RESIGNED' },
      include: {
        department: true,
        position: true,
        contracts: { orderBy: { startDate: 'desc' } },
        assetAssignments: {
          include: { asset: true },
          orderBy: { assignedDate: 'desc' }
        },
        decisions: {
          where: TERMINATION_DECISION_WHERE,
          orderBy: { createdAt: 'desc' }
        },
        onboardingTasks: {
          where: { category: { startsWith: 'OFFBOARDING_' } }
        }
      },
      orderBy: { resignationDate: 'desc' }
    });

    // 1.2 Lấy danh sách nhân viên ĐANG TRONG TIẾN TRÌNH THÔI VIỆC (IN PROGRESS)
    // Bao gồm nhân viên có ngày nghỉ trong tương lai HOẶC có checklist bàn giao thôi việc HOẶC có quyết định thôi việc/sa thải đang chờ/đã duyệt
    const inProgress = await prisma.employee.findMany({
      where: {
        status: { not: 'RESIGNED' },
        OR: [
          { resignationDate: { not: null } },
          { onboardingTasks: { some: { category: { startsWith: 'OFFBOARDING_' } } } },
          {
            decisions: {
              some: {
                status: { in: ['PENDING', 'APPROVED'] },
                ...TERMINATION_DECISION_WHERE
              }
            }
          }
        ]
      },
      include: {
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true } },
        contracts: { where: { status: 'ACTIVE' }, orderBy: [{ startDate: 'desc' }, { id: 'desc' }] },
        leaveBalances: true,
        assetAssignments: {
          include: { asset: true },
          orderBy: { assignedDate: 'desc' }
        },
        decisions: {
          where: TERMINATION_DECISION_WHERE,
          orderBy: { createdAt: 'desc' }
        },
        onboardingTasks: {
          where: { category: { startsWith: 'OFFBOARDING_' } }
        }
      },
      orderBy: { joinDate: 'desc' }
    });

    // 1.3 Thống kê
    const pendingAssetReturns = await prisma.assetAssignment.count({
      where: {
        status: 'ACTIVE',
        employee: {
          OR: [
            { status: 'RESIGNED' },
            { resignationDate: { not: null } }
          ]
        }
      }
    });

    return res.json({
      resigned,
      inProgress,
      stats: {
        resignedCount: resigned.length,
        inProgressCount: inProgress.length,
        pendingAssetReturns
      }
    });
  } catch (error: any) {
    console.error('Error in GET /api/offboarding/overview:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy dữ liệu tổng quan thôi việc' });
  }
});

// 2. GET /api/offboarding/:employeeId/detail: Lấy chi tiết tiến độ bàn giao của 1 nhân viên
router.get('/:employeeId/detail', hrOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const employeeId = req.params.employeeId as string;

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        department: true,
        position: true,
        manager: { select: { id: true, fullName: true, code: true, position: { select: { title: true } } } },
        contracts: { orderBy: { startDate: 'desc' }, include: { appendices: true } },
        leaveBalances: true,
        assetAssignments: {
          include: { asset: true },
          orderBy: { assignedDate: 'desc' }
        },
        decisions: {
          where: TERMINATION_DECISION_WHERE,
          orderBy: { createdAt: 'desc' }
        },
        onboardingTasks: {
          where: { category: { startsWith: 'OFFBOARDING_' } }
        }
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân viên' });
    }

    // Tính toán số ngày phép năm còn tồn & tiền quyết toán bằng helper dùng chung (Cách 1 cộng dồn từng tháng, khớp 100% với Bảng lương)
    const refResignDate = employee.resignationDate ? new Date(employee.resignationDate) : new Date();
    const currentYear = refResignDate.getFullYear();
    const currentLeaveBalance = (employee as any).leaveBalances?.find((b: any) => b.year === currentYear);
    const activeContract = (employee as any).contracts?.find((c: any) => c.status === 'ACTIVE') || (employee as any).contracts?.[0];
    const baseSalary = activeContract?.baseSalary ? Number(activeContract.baseSalary) : 0;
    const standardWorkDays = Math.max(1, Number(await getSettingValue('STANDARD_WORKING_DAYS', 26)) || 26);

    const settlementCalc = await calculateResignationLeaveSettlement({
      employee: {
        id: employee.id,
        status: 'RESIGNED', // màn hình offboarding luôn ước tính cho ngày nghỉ việc dự kiến
        joinDate: employee.joinDate,
        officialJoinDate: employee.officialJoinDate,
        resignationDate: refResignDate
      },
      leaveBalance: currentLeaveBalance,
      hasApprovedTerminationDecision: true,
      refDate: refResignDate,
      monthlySalary: baseSalary,
      standardWorkingDays: standardWorkDays
    });
    const totalDays = settlementCalc.totalLeaveDays;
    const usedDays = settlementCalc.usedLeaveDays;
    const remainingLeaveDays = settlementCalc.remainingLeaveDays;
    const estimatedLeavePay = settlementCalc.settlementPay;

    // Kiểm tra thời hạn báo trước theo Điều 35 Bộ luật Lao động 2019 (tính theo ngày khởi tạo/báo nghỉ ổn định, không trôi theo ngày hiện tại)
    const contractType = activeContract?.contractType || 'OFFICIAL_1Y';
    const requiredNoticeDays = contractType === 'INDEFINITE' ? 45 : (contractType === 'OFFICIAL_1Y' ? 30 : 3);
    const latestInitLog = await prisma.auditLog.findFirst({
      where: { action: 'INITIATE_OFFBOARDING', recordId: employeeId },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true }
    });
    const decisionCreatedAt = (employee as any).decisions?.[0]?.createdAt
      ? new Date((employee as any).decisions[0].createdAt)
      : null;
    const initCreatedAt = latestInitLog?.createdAt ? new Date(latestInitLog.createdAt) : null;
    let noticeCreatedRaw: Date;
    if (decisionCreatedAt && initCreatedAt) {
      noticeCreatedRaw = initCreatedAt < decisionCreatedAt ? initCreatedAt : decisionCreatedAt;
    } else {
      noticeCreatedRaw = decisionCreatedAt || initCreatedAt || new Date();
    }
    const resignParsed = parseCalendarDateToUtc(refResignDate) || getVnNowParts();
    const noticeParsed = getVnNowParts(noticeCreatedRaw);
    const actualNoticeDays = Math.max(0, Math.round((resignParsed.utcDate.getTime() - noticeParsed.utcDate.getTime()) / (1000 * 60 * 60 * 24)));

    const activeAssets = ((employee as any).assetAssignments || []).filter((a: any) => a.status === 'ACTIVE');

    return res.json({
      employee,
      activeContract,
      activeAssets,
      settlement: {
        totalLeaveDays: totalDays,
        usedLeaveDays: usedDays,
        seniorityBonusDays: settlementCalc.seniorityBonusDays,
        remainingLeaveDays,
        baseSalary,
        estimatedLeavePay,
        standardWorkDays,
        requiredNoticeDays,
        actualNoticeDays,
        isNoticeCompliant: actualNoticeDays >= requiredNoticeDays
      },
      defaultTasks: DEFAULT_OFFBOARDING_TASKS
    });
  } catch (error: any) {
    console.error('Error in GET /api/offboarding/:employeeId/detail:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy chi tiết bàn giao thôi việc' });
  }
});

// 3. POST /api/offboarding/initiate: Khởi tạo tiến trình thôi việc cho 1 nhân viên đang làm việc
router.post('/initiate', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, resignationDate, resignationReason, note } = req.body;

    if (!employeeId) {
      return res.status(400).json({ error: 'Vui lòng chọn nhân viên' });
    }

    const employee = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!employee) {
      return res.status(404).json({ error: 'Không tìm thấy nhân viên' });
    }
    if (employee.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Nhân viên này đã hoàn tất thủ tục thôi việc (RESIGNED), không thể khởi tạo lại.' });
    }

    const parsedTarget = resignationDate ? parseCalendarDateToUtc(resignationDate) : getVnNowParts();
    if (!parsedTarget) {
      return res.status(400).json({ error: 'Ngày dự kiến nghỉ việc không hợp lệ.' });
    }
    const targetDate = parsedTarget.utcDate;

    await prisma.$transaction(async (tx) => {
      // 1. Cập nhật ngày dự kiến nghỉ và lý do trên Employee
      await tx.employee.update({
        where: { id: employeeId },
        data: {
          resignationDate: targetDate,
          resignationReason: resignationReason || 'Thỏa thuận chấm dứt HĐLĐ'
        }
      });

      // 2. Tự động sinh bộ checklist 4 khối nếu chưa có
      await ensureOffboardingChecklist(tx, employeeId);
    });

    await createAuditLog({
      action: 'INITIATE_OFFBOARDING',
      tableName: 'Employee',
      recordId: employeeId,
      accountId: req.user?.accountId,
      details: `Khởi tạo quy trình thôi việc & bàn giao cho [${employee.fullName}] (${employee.code}) - Ngày dự kiến: ${targetDate.toLocaleDateString('vi-VN')}`
    });

    return res.json({ message: 'Khởi tạo tiến trình thôi việc thành công! Hệ thống đã nạp bộ checklist bàn giao 4 giai đoạn.' });
  } catch (error: any) {
    console.error('Error in POST /api/offboarding/initiate:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi khởi tạo thôi việc' });
  }
});

// 4. POST /api/offboarding/task/toggle: Check / Uncheck một đầu việc trong checklist
router.post('/task/toggle', hrOrIt, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, taskName, category, isCompleted } = req.body;
    const roleUpper = String(req.user?.role || '').toUpperCase();
    if (!employeeId || !taskName || !category) {
      return res.status(400).json({ error: 'Thiếu thông tin employeeId, taskName hoặc category.' });
    }
    if (!String(category).startsWith('OFFBOARDING_')) {
      return res.status(400).json({ error: 'Category không hợp lệ cho checklist thôi việc (phải bắt đầu bằng OFFBOARDING_).' });
    }
    if (roleUpper === 'IT_SUPPORT' && category !== 'OFFBOARDING_IT') {
      return res.status(403).json({ error: 'IT Support chỉ được phép cập nhật các đầu việc thuộc khối OFFBOARDING_IT.' });
    }

    const emp = await prisma.employee.findUnique({ where: { id: employeeId }, select: { status: true } });
    if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể sửa checklist của nhân sự đã hoàn tất thôi việc (RESIGNED).' });
    }

    let task = await prisma.onboardingTask.findFirst({
      where: { employeeId, taskName, category }
    });

    if (task) {
      task = await prisma.onboardingTask.update({
        where: { id: task.id },
        data: { isCompleted: Boolean(isCompleted) }
      });
    } else {
      task = await prisma.onboardingTask.create({
        data: {
          employeeId,
          taskName,
          category,
          isCompleted: Boolean(isCompleted)
        }
      });
    }

    return res.json(task);
  } catch (error: any) {
    console.error('Error in POST /api/offboarding/task/toggle:', error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật trạng thái đầu việc' });
  }
});

// 5. POST /api/offboarding/asset/quick-return: Xác nhận thu hồi tài sản trực tiếp trong màn hình bàn giao
router.post('/asset/quick-return', hrOrIt, async (req: any, res: Response): Promise<any> => {
  try {
    const { assignmentId, conditionOnReturn, notes } = req.body;
    if (!assignmentId) {
      return res.status(400).json({ error: 'Thiếu mã phiếu bàn giao tài sản (assignmentId).' });
    }

    const assignment = await prisma.assetAssignment.findUnique({
      where: { id: assignmentId },
      include: { asset: true, employee: true }
    });

    if (!assignment) {
      return res.status(404).json({ error: 'Không tìm thấy phiếu bàn giao tài sản' });
    }

    if (assignment.status === 'RETURNED' || assignment.status === 'DAMAGED' || assignment.status === 'LOST') {
      return res.status(400).json({ error: 'Tài sản này đã được thu hồi trước đó' });
    }

    const updates: any[] = [
      prisma.assetAssignment.update({
        where: { id: assignmentId },
        data: {
          status: 'RETURNED',
          returnedDate: new Date(),
          conditionOnReturn: conditionOnReturn || 'Đã thu hồi đủ, tình trạng bình thường (BM-02)',
          notes: notes ? `${assignment.notes ? assignment.notes + ' | ' : ''}Thu hồi: ${notes}` : assignment.notes
        }
      })
    ];

    if (assignment.assetId) {
      updates.push(
        prisma.asset.update({
          where: { id: assignment.assetId },
          data: {
            status: 'AVAILABLE',
            condition: conditionOnReturn || assignment.asset?.condition || 'Hoạt động tốt'
          }
        })
      );
    }

    await prisma.$transaction(updates);

    const assetName = assignment.asset?.name || 'Tài sản';
    const assetCode = assignment.asset?.code || '';

    await createAuditLog({
      action: 'OFFBOARDING_ASSET_RETURN',
      tableName: 'AssetAssignment',
      recordId: assignmentId,
      accountId: req.user?.accountId,
      details: `Thu hồi thiết bị [${assetName}] (${assetCode}) từ nhân sự [${assignment.employee?.fullName}] trong tiến trình thôi việc`
    });

    return res.json({ message: `Đã thu hồi tài sản ${assetName} (${assetCode}) thành công!` });
  } catch (error: any) {
    console.error('Error in POST /api/offboarding/asset/quick-return:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi thu hồi tài sản' });
  }
});

// 6. POST /api/offboarding/finalize: Hoàn tất thôi việc chính thức (Kiểm tra an toàn bàn giao)
router.post('/finalize', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, effectiveDate, terminationReason, allowIncomplete } = req.body;

    if (!employeeId) {
      return res.status(400).json({ error: 'Thiếu mã nhân viên cần thôi việc' });
    }

    const explicitEffDate = effectiveDate ? (parseCalendarDateToUtc(effectiveDate)?.utcDate || null) : null;
    if (effectiveDate && !explicitEffDate) {
      return res.status(400).json({ error: 'Ngày hiệu lực thôi việc không hợp lệ.' });
    }
    const autoLock = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);
    const securityTaskName = 'Khóa an ninh tài khoản hệ thống lúc 18:00 ngày làm việc cuối';

    const result = await prisma.$transaction(async (tx) => {
      // 1. Kiểm tra lại tài sản & checklist bên trong transaction chống race condition
      const activeAssets = await tx.assetAssignment.count({
        where: { employeeId, status: 'ACTIVE' }
      });
      if (activeAssets > 0) {
        throw Object.assign(
          new Error(`Không thể hoàn tất thủ tục thôi việc! Nhân viên đang nắm giữ ${activeAssets} tài sản/thiết bị chưa hoàn trả. Vui lòng xác nhận thu hồi đủ theo biên bản BM-02 trước.`),
          { statusCode: 400 }
        );
      }

      const requiredTasks = DEFAULT_OFFBOARDING_TASKS.filter((t) => t.taskName !== securityTaskName);
      const existingOffboardingTasks = await tx.onboardingTask.findMany({
        where: {
          employeeId,
          category: { startsWith: 'OFFBOARDING_' }
        },
        select: { taskName: true, category: true, isCompleted: true }
      });
      const completedKeySet = new Set(
        existingOffboardingTasks
          .filter((t) => t.isCompleted)
          .map((t) => `${t.category}::${t.taskName}`)
      );
      const missingOrIncompleteRequired = requiredTasks.filter(
        (t) => !completedKeySet.has(`${t.category}::${t.taskName}`)
      ).length;
      const extraIncompleteTasks = existingOffboardingTasks.filter(
        (t) =>
          !t.isCompleted &&
          t.taskName !== securityTaskName &&
          !requiredTasks.some((reqT) => reqT.category === t.category && reqT.taskName === t.taskName)
      ).length;
      const incompleteTasks = missingOrIncompleteRequired + extraIncompleteTasks;
      if (incompleteTasks > 0 && !allowIncomplete) {
        throw Object.assign(
          new Error(`Nhân sự vẫn còn ${incompleteTasks} đầu việc bàn giao chưa đánh dấu hoàn thành. Vui lòng hoàn tất checklist hoặc xác nhận chốt ngoại lệ.`),
          { statusCode: 400, code: 'CHECKLIST_INCOMPLETE', incompleteCount: incompleteTasks }
        );
      }

      const currentEmp = await tx.employee.findUnique({ where: { id: employeeId } });
      if (!currentEmp) throw Object.assign(new Error('Không tìm thấy nhân viên'), { statusCode: 404 });
      if (currentEmp.status === 'RESIGNED') {
        throw Object.assign(new Error('Nhân viên này đã hoàn tất thủ tục nghỉ việc (RESIGNED) trước đó.'), { statusCode: 400 });
      }

      // Giữ nguyên resignationDate dự kiến đã lưu trên hồ sơ nếu không truyền effectiveDate mới
      const effDate = explicitEffDate || (currentEmp.resignationDate ? new Date(currentEmp.resignationDate) : getVnNowParts().utcDate);

      // Đổi status sang RESIGNED có điều kiện nguyên tử chống double-finalize
      const claimed = await tx.employee.updateMany({
        where: { id: employeeId, status: { not: 'RESIGNED' } },
        data: {
          status: 'RESIGNED',
          resignationDate: effDate,
          resignationReason: terminationReason || currentEmp.resignationReason || 'Nghỉ việc theo quy trình thôi việc & bàn giao'
        }
      });
      if (claimed.count === 0) {
        throw Object.assign(new Error('Nhân viên này đã hoàn tất thủ tục nghỉ việc (RESIGNED) trước đó.'), { statusCode: 400 });
      }
      const updatedEmp = await tx.employee.findUniqueOrThrow({ where: { id: employeeId } });

      // Tự động đánh dấu hoàn thành đầu việc khóa an ninh tài khoản
      await tx.onboardingTask.updateMany({
        where: { employeeId, taskName: securityTaskName, category: 'OFFBOARDING_HR' },
        data: { isCompleted: true }
      });

      // Đóng các hợp đồng ACTIVE sang TERMINATED (không đặt endDate < startDate cho HĐ tương lai)
      const activeContracts = await tx.contract.findMany({ where: { employeeId, status: 'ACTIVE' } });
      for (const c of activeContracts) {
        const nextEndDate = c.startDate && effDate < c.startDate ? c.startDate : effDate;
        await tx.contract.update({
          where: { id: c.id },
          data: { status: 'TERMINATED', endDate: nextEndDate }
        });
      }

      // Hủy các Quyết định PENDING/APPROVED chưa áp dụng để cron applyDueDecisions không hồi sinh/sửa nhân sự RESIGNED
      await tx.decision.updateMany({
        where: {
          employeeId,
          status: { in: ['DRAFT', 'PENDING', 'APPROVED'] },
          appliedAt: null,
          type: { not: 'TERMINATION' }
        },
        data: {
          status: 'CANCELLED',
          revokeReason: 'Tự động hủy do nhân sự đã hoàn tất thủ tục thôi việc.'
        }
      });

      // Khóa tài khoản an ninh tự động theo tham số AUTO_LOCK_RESIGNED_ACCOUNTS
      if (autoLock !== false && String(autoLock) !== 'false') {
        await tx.account.updateMany({
          where: { employeeId },
          data: { isActive: false }
        });
      }

      // Ghi lịch sử công tác
      await tx.employmentHistory.create({
        data: {
          employeeId,
          departmentId: currentEmp.departmentId,
          positionId: currentEmp.positionId,
          changeReason: terminationReason || 'Thôi việc & Hoàn tất thủ tục bàn giao',
          effectiveDate: effDate
        }
      });

      return updatedEmp;
    });

    await createAuditLog({
      action: 'OFFBOARDING_FINALIZE',
      tableName: 'Employee',
      recordId: employeeId,
      accountId: req.user?.accountId,
      details: `Hoàn tất thủ tục thôi việc & Khóa an ninh cho [${result.fullName}] (${result.code})`
    });

    return res.json({
      message: 'Hoàn tất thủ tục thôi việc thành công! Trạng thái hồ sơ đã chuyển sang RESIGNED và tài khoản đã được khóa an ninh theo quy định.',
      employee: result
    });
  } catch (error: any) {
    console.error('Error in POST /api/offboarding/finalize:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi hoàn tất thôi việc' });
  }
});

// 7. POST /api/offboarding/trigger-daily-cutoff: Quét an ninh tự động khóa tài khoản nhân sự đến hạn thôi việc
router.post('/trigger-daily-cutoff', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { lockedCount } = await runDailySecurityCutoff(req.user?.accountId);

    if (lockedCount === 0) {
      return res.json({ message: 'Không có nhân sự nào đến hạn thôi việc cần khóa an ninh', lockedCount: 0 });
    }

    return res.json({
      message: `Đã hoàn tất rà soát an ninh. Tự động khóa ${lockedCount} tài khoản.`,
      lockedCount
    });
  } catch (error: any) {
    console.error('Error in POST /api/offboarding/trigger-daily-cutoff:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi kích hoạt quét an ninh thôi việc' });
  }
});

export default router;
