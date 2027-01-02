import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { isPayrollPeriodLocked } from '../attendance/leave.routes';
import { ensureOffboardingChecklist } from '../hr/offboarding.routes';

const cleanupOrphanedOffboarding = async (employeeId: string, excludeDecisionId?: string, dbClient: any = prisma) => {
  const otherTermCount = await dbClient.decision.count({
    where: {
      employeeId,
      type: 'TERMINATION',
      status: { in: ['PENDING', 'APPROVED'] },
      ...(excludeDecisionId ? { id: { not: excludeDecisionId } } : {})
    }
  });
  if (otherTermCount > 0) return;

  const empCheck = await dbClient.employee.findUnique({ where: { id: employeeId }, select: { status: true } });
  if (!empCheck || empCheck.status === 'RESIGNED') return;

  // Nếu nhân sự đã có ít nhất 1 đầu việc bàn giao hoàn thành -> giữ nguyên tiến trình & ngày nghỉ dự kiến (tránh xóa dở dang làm nhảy 100%)
  const completedOffboardingCount = await dbClient.onboardingTask.count({
    where: {
      employeeId,
      category: { startsWith: 'OFFBOARDING_' },
      isCompleted: true
    }
  });
  if (completedOffboardingCount > 0) return;

  await dbClient.employee.update({
    where: { id: employeeId },
    data: { resignationDate: null, resignationReason: null }
  });
  await dbClient.onboardingTask.deleteMany({
    where: {
      employeeId,
      category: { startsWith: 'OFFBOARDING_' }
    }
  });
};

const toVnDateKey = (d: Date | string): string => {
  const vnTime = new Date(new Date(d).getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().split('T')[0];
};

const isDecisionEffectiveDue = (effectiveDate: Date | string): boolean => {
  return toVnDateKey(effectiveDate) <= toVnDateKey(new Date());
};

const ALLOWED_DECISION_TYPES = [
  'SALARY_ADJUSTMENT',
  'PROMOTION',
  'DEMOTION',
  'TRANSFER',
  'TERMINATION',
  'REWARD',
  'DISCIPLINE',
  'RECRUITMENT'
] as const;

const validateDecisionPayload = (
  type: string,
  payload: {
    newSalary?: any;
    newDepartmentId?: any;
    newPositionId?: any;
    rewardAmount?: any;
    disciplineForm?: any;
  }
): string | null => {
  if (!ALLOWED_DECISION_TYPES.includes(type as any)) {
    return 'Loại quyết định nhân sự không hợp lệ.';
  }

  const hasNewSalary = payload.newSalary !== undefined && payload.newSalary !== '' && payload.newSalary !== null;
  if (hasNewSalary) {
    const sal = Number(payload.newSalary);
    if (!Number.isFinite(sal) || sal <= 0) {
      return 'Mức lương mới phải là số dương lớn hơn 0.';
    }
  }

  const hasReward = payload.rewardAmount !== undefined && payload.rewardAmount !== '' && payload.rewardAmount !== null;
  if (hasReward) {
    const rew = Number(payload.rewardAmount);
    if (!Number.isFinite(rew) || rew <= 0) {
      return 'Mức tiền thưởng phải là số dương lớn hơn 0.';
    }
  }

  if (type === 'SALARY_ADJUSTMENT' && !hasNewSalary) {
    return 'Quyết định Điều chỉnh lương bắt buộc phải nhập Mức lương mới (> 0).';
  }
  if ((type === 'PROMOTION' || type === 'DEMOTION') && !payload.newPositionId && !payload.newDepartmentId && !hasNewSalary) {
    return 'Quyết định Bổ nhiệm / Miễn nhiệm cần có ít nhất Chức vụ mới, Phòng ban mới hoặc Mức lương mới.';
  }
  if (type === 'TRANSFER' && !payload.newDepartmentId && !payload.newPositionId) {
    return 'Quyết định Điều chuyển bắt buộc chọn Phòng ban mới hoặc Chức vụ mới.';
  }
  if (type === 'REWARD' && !hasReward) {
    return 'Quyết định Khen thưởng bắt buộc nhập Mức tiền thưởng (> 0).';
  }
  if (type === 'DISCIPLINE') {
    const form = String(payload.disciplineForm || '').trim();
    if (!form) {
      return 'Quyết định Kỷ luật bắt buộc chọn Hình thức kỷ luật.';
    }
    if (form.toLowerCase().includes('cách chức') && !payload.newPositionId) {
      return 'Hình thức kỷ luật Cách chức bắt buộc chọn Chức danh mới sau khi cách chức.';
    }
  }

  return null;
};

/**
 * Suy luận managementRole phù hợp từ vị trí chức danh mới (level/title).
 */
const deriveManagementRoleFromPosition = (pos?: { level?: string | null; title?: string | null } | null): string => {
  const level = String(pos?.level || '').trim().toLowerCase();
  const title = String(pos?.title || '').trim().toLowerCase();
  if (title.includes('tổng giám đốc') || title.includes('ceo') || title.includes('chủ tịch') || level === 'bod') {
    return 'BOD';
  }
  if (title.includes('phó giám đốc') || title.includes('deputy director')) {
    return 'DEPUTY_DIRECTOR';
  }
  if (level === 'director' || title.includes('giám đốc') || title.includes('director')) {
    return 'DIRECTOR';
  }
  if (title.includes('phó trưởng phòng') || title.includes('phó phòng') || title.includes('deputy manager')) {
    return 'DEPUTY_MANAGER';
  }
  if (level === 'manager' || title.includes('trưởng phòng') || title.includes('manager')) {
    return 'MANAGER';
  }
  if (level === 'lead' || title.includes('trưởng nhóm') || title.includes('team lead') || title.includes('leader')) {
    return 'TEAM_LEAD';
  }
  return 'STAFF';
};

/**
 * Tìm Hợp đồng ACTIVE mới nhất của nhân sự theo thứ tự ổn định (tránh lệch HĐ khi có HĐ gia hạn tương lai).
 */
const findLatestActiveContract = async (tx: any, empId: string) => {
  return tx.contract.findFirst({
    where: { employeeId: empId, status: 'ACTIVE' },
    orderBy: [{ startDate: 'desc' }, { id: 'desc' }]
  });
};

/**
 * Sinh số Phụ lục HĐLĐ duy nhất theo mã nhân viên (tránh trùng PLHĐ-YYYY/01/HĐLĐ giữa các nhân sự).
 */
const generateUniqueAppendixNumber = async (tx: any, contractId: string, empCode?: string | null): Promise<string> => {
  const year = new Date().getFullYear();
  const codeSuffix = String(empCode || 'LLA').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  let seq = (await tx.contractAppendix.count({ where: { contractId } })) + 1;
  let candidate = `PLHĐ-${year}/${String(seq).padStart(2, '0')}/${codeSuffix || 'LLA'}`;
  while (await tx.contractAppendix.findUnique({ where: { appendixNumber: candidate }, select: { id: true } })) {
    seq++;
    candidate = `PLHĐ-${year}/${String(seq).padStart(2, '0')}/${codeSuffix || 'LLA'}`;
  }
  return candidate;
};

/**
 * Cập nhật lương cơ bản trên HĐLĐ ACTIVE chỉ khi chưa có Phụ lục lương nào có hiệu lực mới hơn
 * (chống quyết định lùi ngày ghi đè hạ lương hiện hành).
 */
const updateContractSalaryIfLatest = async (tx: any, empId: string, newSalary: any, effectiveDate: Date) => {
  if (!newSalary || Number(newSalary) <= 0) return;
  const activeContract = await findLatestActiveContract(tx, empId);
  if (!activeContract) return;

  const newerAppendix = await tx.contractAppendix.findFirst({
    where: {
      contractId: activeContract.id,
      newSalary: { not: null },
      effectiveDate: { gt: effectiveDate }
    },
    select: { id: true }
  });
  if (newerAppendix) return;

  await tx.contract.update({
    where: { id: activeContract.id },
    data: { baseSalary: newSalary }
  });
};

/**
 * Áp dụng các thay đổi lên hồ sơ nhân sự (phòng ban, chức vụ, trạng thái)
 * và lương cơ bản trên hợp đồng ACTIVE khi quyết định đến ngày có hiệu lực.
 */
const applyDecisionProfileEffects = async (tx: any, decision: any) => {
  const empId = decision.employeeId;
  const empRecord = await tx.employee.findUnique({
    where: { id: empId },
    select: { id: true, status: true, officialJoinDate: true }
  });
  // Tuyệt đối không hồi sinh hoặc sửa hồ sơ nhân sự đã hoàn tất thôi việc (RESIGNED).
  // Ngoại lệ: Quyết định TERMINATION hoặc Kỷ luật Sa thải đã APPROVED của nhân sự đã RESIGNED chỉ đánh dấu appliedAt, KHÔNG tự hủy!
  const isTerminationLike =
    decision.type === 'TERMINATION' ||
    (decision.type === 'DISCIPLINE' && String(decision.disciplineForm || '').toLowerCase().includes('sa thải'));
  if (!empRecord || empRecord.status === 'RESIGNED') {
    if (isTerminationLike) {
      await tx.decision.update({
        where: { id: decision.id },
        data: { appliedAt: new Date() }
      });
      return;
    }
    await tx.decision.update({
      where: { id: decision.id },
      data: {
        status: 'CANCELLED',
        revokeReason: 'Tự động hủy khi đến hạn do nhân sự đã nghỉ việc (RESIGNED).'
      }
    });
    return;
  }

  const effDate = decision.effectiveDate ? new Date(decision.effectiveDate) : new Date();
  const newPosRecord = decision.newPositionId
    ? await tx.position.findUnique({
        where: { id: decision.newPositionId },
        select: { id: true, level: true, title: true, departmentId: true }
      })
    : null;

  if (decision.type === 'SALARY_ADJUSTMENT' && decision.newSalary) {
    await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
  }

  if ((decision.type === 'PROMOTION' || decision.type === 'DEMOTION') && (decision.newPositionId || decision.newSalary || decision.newDepartmentId)) {
    const empUpdate: any = {};
    if (decision.newPositionId) {
      empUpdate.positionId = decision.newPositionId;
      if (newPosRecord) {
        empUpdate.managementRole = deriveManagementRoleFromPosition(newPosRecord);
      }
    }
    const targetDept = decision.newDepartmentId || newPosRecord?.departmentId || null;
    if (targetDept) empUpdate.departmentId = targetDept;
    if (Object.keys(empUpdate).length > 0) {
      await tx.employee.update({ where: { id: empId }, data: empUpdate });
    }

    if (decision.newSalary) {
      await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
    }
  }

  if (decision.type === 'TRANSFER' && (decision.newDepartmentId || decision.newPositionId || decision.newSalary)) {
    const empUpdate: any = {};
    if (decision.newDepartmentId) empUpdate.departmentId = decision.newDepartmentId;
    if (decision.newPositionId) {
      empUpdate.positionId = decision.newPositionId;
      if (newPosRecord) {
        empUpdate.managementRole = deriveManagementRoleFromPosition(newPosRecord);
      }
    }
    if (Object.keys(empUpdate).length > 0) {
      await tx.employee.update({ where: { id: empId }, data: empUpdate });
    }

    if (decision.newSalary) {
      await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
    }
  }

  if (decision.type === 'RECRUITMENT') {
    const empUpdate: any = { status: 'ACTIVE' };
    if (!empRecord.officialJoinDate) {
      empUpdate.officialJoinDate = effDate;
    }
    if (decision.newPositionId) {
      empUpdate.positionId = decision.newPositionId;
      if (newPosRecord) {
        empUpdate.managementRole = deriveManagementRoleFromPosition(newPosRecord);
      }
    }
    const targetDept = decision.newDepartmentId || newPosRecord?.departmentId || null;
    if (targetDept) empUpdate.departmentId = targetDept;
    await tx.employee.update({ where: { id: empId }, data: empUpdate });
    if (decision.newSalary) {
      await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
    }
  }

  if (decision.type === 'DISCIPLINE') {
    if (decision.disciplineForm && decision.disciplineForm.toLowerCase().includes('cách chức') && decision.newPositionId) {
      const targetDept = decision.newDepartmentId || newPosRecord?.departmentId || undefined;
      await tx.employee.update({
        where: { id: empId },
        data: {
          positionId: decision.newPositionId,
          ...(targetDept && { departmentId: targetDept }),
          ...(newPosRecord && { managementRole: deriveManagementRoleFromPosition(newPosRecord) })
        }
      });
    }
  }

  await tx.decision.update({
    where: { id: decision.id },
    data: { appliedAt: new Date() }
  });
};

export const applyDueDecisions = async (): Promise<{ appliedCount: number }> => {
  const pendingApply = await prisma.decision.findMany({
    where: {
      status: 'APPROVED',
      appliedAt: null
    },
    orderBy: [{ effectiveDate: 'asc' }, { signDate: 'asc' }]
  });

  const dueDecisions = pendingApply.filter((d) => isDecisionEffectiveDue(d.effectiveDate));
  if (dueDecisions.length === 0) return { appliedCount: 0 };

  let appliedCount = 0;
  for (const dec of dueDecisions) {
    try {
      const didApply = await prisma.$transaction(async (tx) => {
        const fresh = await tx.decision.findUnique({ where: { id: dec.id } });
        if (!fresh || fresh.status !== 'APPROVED' || fresh.appliedAt) return false;
        await applyDecisionProfileEffects(tx, fresh);
        return true;
      });
      if (didApply) appliedCount++;
    } catch (err) {
      console.error(`[DECISION-APPLY] Failed to apply decision ${dec.decisionNumber}:`, err);
    }
  }

  return { appliedCount };
};

const router = Router();

// Áp dụng xác thực danh tính cho toàn bộ phân hệ Quyết định Nhân sự
router.use(authenticateToken);

const hrManagerOnly = adminOnly;

// 1. GET: Danh sách Quyết định Nhân sự (Chống IDOR: Chỉ ADMIN xem toàn bộ, Nhân viên chỉ xem quyết định APPROVED của bản thân)
router.get('/', async (req: any, res: Response): Promise<any> => {
  try {
    await applyDueDecisions();
    const { type, status } = req.query;
    let employeeId = req.query.employeeId as string;
    const isAdmin = isAdminRole(req.user?.role);

    let whereClause: any = {};
    if (!isAdmin) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      employeeId = selfEmpId;
      whereClause.status = 'APPROVED';
    } else if (status) {
      whereClause.status = status;
    }

    if (type) whereClause.type = type;
    if (employeeId) whereClause.employeeId = employeeId;

    const decisions = await prisma.decision.findMany({
      where: whereClause,
      include: {
        employee: {
          select: { id: true, fullName: true, code: true, department: { select: { name: true } }, position: { select: { title: true } } }
        },
        newDepartment: { select: { id: true, name: true } },
        newPosition: { select: { id: true, title: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    return res.json(decisions);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách quyết định nhân sự' });
  }
});

// 2. GET: Chi tiết 1 Quyết định (Chống IDOR)
router.get('/:id', async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const isAdmin = isAdminRole(req.user?.role);

    const decision = await prisma.decision.findUnique({
      where: { id },
      include: {
        employee: {
          include: { department: true, position: true, contracts: { where: { status: 'ACTIVE' } } }
        },
        newDepartment: true,
        newPosition: true
      }
    });

    if (!decision) return res.status(404).json({ error: 'Không tìm thấy quyết định' });

    // Chặn IDOR: Không phải ADMIN chỉ được xem quyết định đã APPROVED của chính mình
    if (!isAdmin) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (decision.employeeId !== selfEmpId || decision.status !== 'APPROVED') {
        return res.status(403).json({ error: 'Bạn không có quyền xem thông tin quyết định này.' });
      }
    }

    return res.json(decision);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin quyết định' });
  }
});

// 3. POST: Khởi tạo Quyết định Nhân sự mới (HR Manager / Admin Only)
router.post('/', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const {
      decisionNumber,
      title,
      type,
      employeeId,
      oldSalary,
      newSalary,
      oldDepartmentId,
      newDepartmentId,
      oldPositionId,
      newPositionId,
      reason,
      effectiveDate,
      signBy,
      fileUrl,
      rewardAmount,
      disciplineForm,
      disciplineDuration,
      status
    } = req.body;

    if (!title?.trim() || !type || !employeeId) {
      return res.status(400).json({ error: 'Vui lòng điền đủ Tiêu đề, Loại quyết định và Nhân sự áp dụng' });
    }

    // Tự sinh số quyết định tự động (VD: QĐ-2026/001/LLA)
    const year = new Date().getFullYear();
    let finalDecNumber = decisionNumber ? String(decisionNumber).trim().toUpperCase() : null;
    
    // Nếu không nhập hoặc số gửi lên đã tồn tại, tự sinh số thứ tự tiếp theo
    if (!finalDecNumber || (await prisma.decision.findUnique({ where: { decisionNumber: finalDecNumber } }))) {
      const count = await prisma.decision.count();
      let seq = count + 1;
      let candidate = `QĐ-${year}/${String(seq).padStart(3, '0')}/LLA`;
      while (await prisma.decision.findUnique({ where: { decisionNumber: candidate } })) {
        seq++;
        candidate = `QĐ-${year}/${String(seq).padStart(3, '0')}/LLA`;
      }
      finalDecNumber = candidate;
    }

    // Lấy thông tin hiện tại của nhân sự để lưu snapshot
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: { contracts: { where: { status: 'ACTIVE' }, orderBy: [{ startDate: 'desc' }, { id: 'desc' }] } }
    });

    if (!emp) return res.status(404).json({ error: 'Nhân sự không tồn tại' });
    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể ban hành quyết định mới cho nhân sự đã thôi việc (RESIGNED)!' });
    }

    const currentSalary = emp.contracts[0]?.baseSalary || 0;
    const currentDeptId = emp.departmentId || null;
    const currentPosId = emp.positionId || null;
    const parsedEffectiveDate = effectiveDate ? new Date(effectiveDate) : new Date();
    if (isNaN(parsedEffectiveDate.getTime())) {
      return res.status(400).json({ error: 'Ngày hiệu lực quyết định không hợp lệ.' });
    }
    const validationErr = validateDecisionPayload(String(type), {
      newSalary,
      newDepartmentId,
      newPositionId,
      rewardAmount,
      disciplineForm
    });
    if (validationErr) {
      return res.status(400).json({ error: validationErr });
    }

    // Kiểm tra vị trí chức danh mới tồn tại & đang ACTIVE; đồng thời đồng bộ newDepartmentId nếu vị trí gắn phòng ban cụ thể
    let resolvedNewDeptId = newDepartmentId || null;
    if (newPositionId) {
      const targetPos = await prisma.position.findUnique({
        where: { id: newPositionId },
        select: { id: true, title: true, status: true, departmentId: true }
      });
      if (!targetPos) {
        return res.status(400).json({ error: 'Vị trí chức danh mới không tồn tại trong hệ thống.' });
      }
      if (targetPos.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Vị trí chức danh "${targetPos.title}" hiện đã ngừng hoạt động.` });
      }
      if (!resolvedNewDeptId && targetPos.departmentId && ['PROMOTION', 'DEMOTION', 'RECRUITMENT', 'DISCIPLINE'].includes(type)) {
        resolvedNewDeptId = targetPos.departmentId;
      }
    }

    const needsDeptQuotaCheck =
      resolvedNewDeptId &&
      resolvedNewDeptId !== emp.departmentId &&
      (['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(type) ||
        (type === 'DISCIPLINE' && String(disciplineForm || '').toLowerCase().includes('cách chức')));

    if (needsDeptQuotaCheck) {
      const destDept = await prisma.department.findUnique({
        where: { id: resolvedNewDeptId },
        include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
      });
      if (!destDept) {
        return res.status(400).json({ error: 'Phòng ban đích không tồn tại trong hệ thống.' });
      }
      if (destDept.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Phòng ban đích "${destDept.name}" hiện đã ngừng hoạt động.` });
      }
      if (destDept.quota && destDept._count.employees >= destDept.quota) {
        return res.status(400).json({
          error: `Phòng ban đích "${destDept.name}" đã đạt trần định biên nhân sự (${destDept._count.employees}/${destDept.quota}).`
        });
      }
    }

    const newDecision = await prisma.$transaction(async (tx) => {
      const created = await tx.decision.create({
        data: {
          decisionNumber: finalDecNumber,
          title: String(title).trim(),
          type,
          employeeId,
          oldSalary: oldSalary !== undefined ? oldSalary : currentSalary,
          newSalary: newSalary !== undefined && newSalary !== '' && newSalary !== null ? parseFloat(String(newSalary)) : null,
          oldDepartmentId: oldDepartmentId || currentDeptId,
          newDepartmentId: resolvedNewDeptId,
          oldPositionId: oldPositionId || currentPosId,
          newPositionId: newPositionId || null,
          reason: reason ? String(reason).trim() : '',
          effectiveDate: parsedEffectiveDate,
          status: status === 'DRAFT' ? 'DRAFT' : 'PENDING',
          signBy: signBy ? String(signBy).trim() : 'Ban Giám Đốc',
          fileUrl: fileUrl || null,
          rewardAmount: type === 'REWARD' && rewardAmount ? parseFloat(String(rewardAmount)) : null,
          disciplineForm: type === 'DISCIPLINE' ? (disciplineForm || null) : null,
          disciplineDuration: type === 'DISCIPLINE' ? (disciplineDuration || null) : null
        }
      });

      // Nếu là Quyết định Thôi việc / Chấm dứt HĐ ở trạng thái chờ duyệt (PENDING): Tự động đồng bộ sang phân hệ Thôi việc & Bàn giao
      if (type === 'TERMINATION' && created.status !== 'DRAFT') {
        await tx.employee.update({
          where: { id: employeeId },
          data: {
            resignationDate: parsedEffectiveDate,
            resignationReason: reason ? String(reason).trim() : title
          }
        });

        await ensureOffboardingChecklist(tx, employeeId);
      }

      return created;
    });

    await createAuditLog({
      action: 'CREATE_DECISION',
      tableName: 'Decision',
      recordId: newDecision.id,
      accountId: req.user?.accountId,
      details: `Khởi tạo quyết định nhân sự: [${newDecision.decisionNumber}] ${newDecision.title} cho nhân sự ${emp.fullName}`
    });

    return res.status(201).json(newDecision);
  } catch (error: any) {
    console.error('ERROR IN POST /api/decisions:', error);
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Số quyết định đã tồn tại, vui lòng chọn số khác!' });
    }
    return res.status(500).json({ error: error.message || 'Lỗi khi tạo quyết định nhân sự' });
  }
});

// 3.5. PUT: Cập nhật thông tin quyết định (Chỉnh sửa toàn bộ khi là DRAFT, hoặc bổ sung bản scan)
router.put('/:id', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const {
      decisionNumber,
      title,
      type,
      employeeId,
      newSalary,
      newDepartmentId,
      newPositionId,
      reason,
      effectiveDate,
      signBy,
      fileUrl,
      rewardAmount,
      disciplineForm,
      disciplineDuration,
      status
    } = req.body;

    const existing = await prisma.decision.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy quyết định.' });
    }

    // Nếu không phải bản nháp (DRAFT), HOẶC là thao tác chỉ bổ sung tệp scan (fileUrl): chỉ cập nhật fileUrl (tránh ghi đè snapshot / dính quota)
    const bodyKeys = Object.keys(req.body || {}).filter((k) => req.body[k] !== undefined);
    const isScanOnlyUpdate = bodyKeys.length === 1 && bodyKeys[0] === 'fileUrl';
    if (existing.status !== 'DRAFT' || isScanOnlyUpdate) {
      const updatedScan = await prisma.decision.update({
        where: { id },
        data: {
          ...(fileUrl !== undefined && { fileUrl })
        }
      });
      await createAuditLog({
        action: 'UPDATE_DECISION',
        tableName: 'Decision',
        recordId: updatedScan.id,
        accountId: req.user?.accountId,
        details: `Cập nhật bản scan đính kèm quyết định [${updatedScan.decisionNumber}]`
      });
      return res.json(updatedScan);
    }

    // Khi là Bản nháp (DRAFT): cho phép chỉnh sửa toàn bộ nội dung và gửi phê duyệt (PENDING)
    const targetEmpId = employeeId || existing.employeeId;
    const emp = await prisma.employee.findUnique({
      where: { id: targetEmpId },
      include: { contracts: { where: { status: 'ACTIVE' }, orderBy: [{ startDate: 'desc' }, { id: 'desc' }] } }
    });
    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy nhân sự' });
    }
    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể cập nhật hoặc gửi duyệt quyết định cho nhân sự đã thôi việc (RESIGNED)!' });
    }

    const nextType = type || existing.type;
    const effectiveNewSalary = newSalary !== undefined ? newSalary : existing.newSalary;
    const effectiveRewardAmount = nextType === 'REWARD'
      ? (rewardAmount !== undefined ? rewardAmount : existing.rewardAmount)
      : null;
    let targetNewDeptId = newDepartmentId !== undefined ? (newDepartmentId || null) : existing.newDepartmentId;
    const targetNewPosId = newPositionId !== undefined ? (newPositionId || null) : existing.newPositionId;
    const effectiveDisciplineForm = nextType === 'DISCIPLINE'
      ? (disciplineForm !== undefined ? (disciplineForm || null) : existing.disciplineForm)
      : null;
    const effectiveDisciplineDuration = nextType === 'DISCIPLINE'
      ? (disciplineDuration !== undefined ? (disciplineDuration || null) : existing.disciplineDuration)
      : null;

    const validationErr = validateDecisionPayload(String(nextType), {
      newSalary: effectiveNewSalary,
      newDepartmentId: targetNewDeptId,
      newPositionId: targetNewPosId,
      rewardAmount: effectiveRewardAmount,
      disciplineForm: effectiveDisciplineForm
    });
    if (validationErr) {
      return res.status(400).json({ error: validationErr });
    }

    if (targetNewPosId) {
      const targetPos = await prisma.position.findUnique({
        where: { id: targetNewPosId },
        select: { id: true, title: true, status: true, departmentId: true }
      });
      if (!targetPos) {
        return res.status(400).json({ error: 'Vị trí chức danh mới không tồn tại trong hệ thống.' });
      }
      if (targetPos.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Vị trí chức danh "${targetPos.title}" hiện đã ngừng hoạt động.` });
      }
      if (!targetNewDeptId && targetPos.departmentId && ['PROMOTION', 'DEMOTION', 'RECRUITMENT', 'DISCIPLINE'].includes(nextType)) {
        targetNewDeptId = targetPos.departmentId;
      }
    }

    const needsDraftQuotaCheck =
      targetNewDeptId &&
      targetNewDeptId !== emp.departmentId &&
      (['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(nextType) ||
        (nextType === 'DISCIPLINE' && String(effectiveDisciplineForm || '').toLowerCase().includes('cách chức')));

    if (needsDraftQuotaCheck) {
      const targetDept = await prisma.department.findUnique({
        where: { id: targetNewDeptId },
        include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
      });
      if (!targetDept) {
        return res.status(400).json({ error: 'Phòng ban đích không tồn tại trong hệ thống.' });
      }
      if (targetDept.status !== 'ACTIVE') {
        return res.status(400).json({ error: `Phòng ban "${targetDept.name}" hiện đã ngừng hoạt động.` });
      }
      if (targetDept.quota > 0 && targetDept._count.employees >= targetDept.quota) {
        return res.status(400).json({
          error: `Phòng ban "${targetDept.name}" đã đạt giới hạn định biên nhân sự (${targetDept._count.employees}/${targetDept.quota}). Vui lòng điều chỉnh định biên trước khi chuyển!`
        });
      }
    }

    const parsedEffectiveDate = effectiveDate ? new Date(effectiveDate) : existing.effectiveDate;
    if (!parsedEffectiveDate || isNaN(parsedEffectiveDate.getTime())) {
      return res.status(400).json({ error: 'Ngày hiệu lực quyết định không hợp lệ.' });
    }

    const activeContract = emp.contracts?.[0];
    const currentSalary = activeContract ? Number(activeContract.baseSalary) : existing.oldSalary;
    const nextStatus = status === 'PENDING' ? 'PENDING' : 'DRAFT';

    const updated = await prisma.$transaction(async (tx) => {
      const upd = await tx.decision.update({
        where: { id },
        data: {
          ...(decisionNumber !== undefined && { decisionNumber: String(decisionNumber).trim() }),
          ...(title !== undefined && { title: String(title).trim() }),
          type: nextType,
          employeeId: targetEmpId,
          oldDepartmentId: emp.departmentId,
          oldPositionId: emp.positionId,
          oldSalary: currentSalary,
          newSalary: newSalary !== undefined ? (newSalary ? parseFloat(String(newSalary)) : null) : existing.newSalary,
          newDepartmentId: targetNewDeptId,
          newPositionId: targetNewPosId,
          reason: reason !== undefined ? reason : existing.reason,
          effectiveDate: parsedEffectiveDate,
          signBy: signBy !== undefined ? signBy : existing.signBy,
          fileUrl: fileUrl !== undefined ? fileUrl : existing.fileUrl,
          rewardAmount: nextType === 'REWARD'
            ? (rewardAmount !== undefined ? (rewardAmount ? parseFloat(String(rewardAmount)) : null) : existing.rewardAmount)
            : null,
          disciplineForm: effectiveDisciplineForm,
          disciplineDuration: effectiveDisciplineDuration,
          status: nextStatus
        }
      });

      if (nextStatus === 'PENDING' && upd.type === 'TERMINATION') {
        await tx.employee.update({
          where: { id: upd.employeeId },
          data: {
            resignationDate: upd.effectiveDate || new Date(),
            resignationReason: upd.reason || upd.title
          }
        });
        await ensureOffboardingChecklist(tx, upd.employeeId);
      }

      return upd;
    });

    await createAuditLog({
      action: 'UPDATE_DECISION',
      tableName: 'Decision',
      recordId: updated.id,
      accountId: req.user?.accountId,
      details: `Cập nhật bản nháp quyết định [${updated.decisionNumber}]${nextStatus === 'PENDING' ? ' (Gửi phê duyệt)' : ''}`
    });

    return res.json(updated);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Số quyết định đã tồn tại, vui lòng chọn số khác!' });
    }
    return res.status(500).json({ error: error.message || 'Lỗi khi cập nhật quyết định' });
  }
});

// 4. PUT: Phê duyệt & Ban hành Quyết định (HR Manager / Admin Only)
// Tự động kiểm tra thu hồi tài sản khi thôi việc, đồng bộ Hồ sơ, Hợp đồng & Lịch sử
router.put('/:id/approve', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { signBy } = req.body;

    const result = await prisma.$transaction(async (tx) => {
      const decision = await tx.decision.findUnique({
        where: { id },
        include: { employee: true }
      });

      if (!decision) throw new Error('Không tìm thấy quyết định');
      if (decision.status === 'APPROVED') {
        throw new Error('Quyết định này đã được phê duyệt và ban hành trước đó!');
      }
      if (decision.status !== 'PENDING') {
        throw new Error(`Chỉ có thể phê duyệt quyết định đang ở trạng thái Chờ phê duyệt (PENDING). Trạng thái hiện tại: ${decision.status}.`);
      }
      if (decision.employee?.status === 'RESIGNED') {
        throw new Error('Nhân sự đã hoàn tất nghỉ việc (RESIGNED), không thể phê duyệt quyết định này!');
      }

      let approveTargetDeptId = decision.newDepartmentId || null;
      if (decision.newPositionId) {
        const approvePos = await tx.position.findUnique({
          where: { id: decision.newPositionId },
          select: { id: true, title: true, status: true, departmentId: true }
        });
        if (!approvePos || approvePos.status !== 'ACTIVE') {
          throw new Error('Vị trí chức danh mới không tồn tại hoặc đã ngừng hoạt động.');
        }
        if (!approveTargetDeptId && approvePos.departmentId && ['PROMOTION', 'DEMOTION', 'RECRUITMENT', 'DISCIPLINE'].includes(decision.type)) {
          approveTargetDeptId = approvePos.departmentId;
        }
      }

      const needsApproveQuotaCheck =
        approveTargetDeptId &&
        approveTargetDeptId !== decision.employee?.departmentId &&
        (['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(decision.type) ||
          (decision.type === 'DISCIPLINE' && String(decision.disciplineForm || '').toLowerCase().includes('cách chức')));

      if (needsApproveQuotaCheck && approveTargetDeptId) {
        const destDept = await tx.department.findUnique({
          where: { id: approveTargetDeptId },
          include: { _count: { select: { employees: { where: { status: { not: 'RESIGNED' } } } } } }
        });
        if (!destDept || destDept.status !== 'ACTIVE') {
          throw new Error(`Phòng ban đích không tồn tại hoặc đã ngừng hoạt động.`);
        }
        if (destDept.quota && destDept._count.employees >= destDept.quota) {
          throw new Error(`Phòng ban đích "${destDept.name}" đã đạt trần định biên nhân sự (${destDept._count.employees}/${destDept.quota}).`);
        }
      }

      const empId = decision.employeeId;
      const effDate = decision.effectiveDate || new Date();
      const affectsPayroll =
        ['REWARD', 'SALARY_ADJUSTMENT', 'TERMINATION'].includes(decision.type) ||
        Boolean(decision.newSalary && Number(decision.newSalary) > 0) ||
        (decision.type === 'DISCIPLINE' && String(decision.disciplineForm || '').toLowerCase().includes('sa thải'));
      if (affectsPayroll) {
        if (await isPayrollPeriodLocked(effDate, effDate)) {
          throw new Error('Ngày hiệu lực của quyết định rơi vào kỳ lương đã KHÓA SỔ (LOCKED), không thể phê duyệt!');
        }
      }
      const isDue = isDecisionEffectiveDue(effDate);

      // Atomic claim chống bấm đúp phê duyệt sinh 2 Phụ lục / 2 EmploymentHistory
      const claimed = await tx.decision.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          signDate: new Date(),
          signBy: signBy || decision.signBy || 'Ban Giám Đốc',
          ...(approveTargetDeptId && !decision.newDepartmentId && { newDepartmentId: approveTargetDeptId }),
          appliedAt: isDue ? new Date() : null
        }
      });
      if (claimed.count === 0) {
        throw new Error('Quyết định này đã được phê duyệt hoặc thay đổi trạng thái trước đó!');
      }
      const updatedDecision = await tx.decision.findUniqueOrThrow({ where: { id } });

      // Áp dụng biến động nghiệp vụ theo loại quyết định:
      // A. ĐIỀU CHỈNH LƯƠNG
      if (decision.type === 'SALARY_ADJUSTMENT' && decision.newSalary) {
        const activeContract = await findLatestActiveContract(tx, empId);
        if (activeContract) {
          // Lưu vết bằng Phụ lục hợp đồng (Contract Appendix) thay vì ghi đè mất dấu
          const appNumber = await generateUniqueAppendixNumber(tx, activeContract.id, decision.employee?.code);

          await tx.contractAppendix.create({
            data: {
              appendixNumber: appNumber,
              contractId: activeContract.id,
              decisionId: decision.id,
              title: `Phụ lục điều chỉnh mức lương theo ${decision.decisionNumber}`,
              changeType: 'SALARY_ADJUSTMENT',
              oldSalary: decision.oldSalary || activeContract.baseSalary,
              newSalary: decision.newSalary,
              effectiveDate: effDate,
              content: `Căn cứ Quyết định số ${decision.decisionNumber}, hai bên thống nhất điều chỉnh mức lương cơ bản từ ${Number(decision.oldSalary || activeContract.baseSalary).toLocaleString('vi-VN')} VNĐ lên ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ/tháng kể từ ngày ${effDate.toLocaleDateString('vi-VN')}.`
            }
          });
        }

        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            departmentId: decision.oldDepartmentId || undefined,
            positionId: decision.oldPositionId || undefined,
            changeReason: `Điều chỉnh lương theo ${decision.decisionNumber}: ${Number(decision.oldSalary || 0).toLocaleString()} ➔ ${Number(decision.newSalary).toLocaleString()} VNĐ`,
            salary: decision.newSalary,
            effectiveDate: effDate
          }
        });
      }

      // B. BỔ NHIỆM / THĂNG CHỨC HOẶC MIỄN NHIỆM
      if ((decision.type === 'PROMOTION' || decision.type === 'DEMOTION') && (decision.newPositionId || decision.newSalary || approveTargetDeptId)) {
        // Nếu có hợp đồng ACTIVE -> Tự động sinh Phụ lục HĐLĐ ghi nhận chức danh mới & lương mới
        const activeContract = await findLatestActiveContract(tx, empId);
        if (activeContract) {
          const appNumber = await generateUniqueAppendixNumber(tx, activeContract.id, decision.employee?.code);

          let posTitle = '';
          if (decision.newPositionId) {
            const p = await tx.position.findUnique({ where: { id: decision.newPositionId } });
            posTitle = p?.title || '';
          }

          const isDemotion = decision.type === 'DEMOTION';
          const actionText = isDemotion ? 'miễn nhiệm & chuyển giao vị trí' : 'bổ nhiệm chức vụ';
          const changes = [];
          if (posTitle) changes.push(`chức danh đảm nhiệm mới: ${posTitle}`);
          if (decision.newSalary) changes.push(`mức lương mới: ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ/tháng (mức cũ: ${Number(decision.oldSalary || activeContract.baseSalary).toLocaleString('vi-VN')} VNĐ)`);

          await tx.contractAppendix.create({
            data: {
              appendixNumber: appNumber,
              contractId: activeContract.id,
              decisionId: decision.id,
              title: isDemotion ? `Phụ lục miễn nhiệm chức vụ theo ${decision.decisionNumber}` : `Phụ lục bổ nhiệm chức vụ theo ${decision.decisionNumber}`,
              changeType: decision.newSalary ? 'SALARY_ADJUSTMENT' : 'POSITION_CHANGE',
              oldSalary: decision.oldSalary || activeContract.baseSalary,
              newSalary: decision.newSalary || null,
              effectiveDate: effDate,
              content: `Căn cứ Quyết định ${actionText} số ${decision.decisionNumber}, hai bên thống nhất áp dụng ${changes.join(', ')} kể từ ngày ${effDate.toLocaleDateString('vi-VN')}.`
            }
          });
        }

        const isDemotion = decision.type === 'DEMOTION';
        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            departmentId: approveTargetDeptId || decision.oldDepartmentId || undefined,
            positionId: decision.newPositionId || decision.oldPositionId || undefined,
            changeReason: isDemotion
              ? `Miễn nhiệm chức vụ theo ${decision.decisionNumber}${decision.newSalary ? ` (Lương mới: ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ)` : ''}`
              : `Bổ nhiệm chức vụ theo ${decision.decisionNumber}${decision.newSalary ? ` (Lương mới: ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ)` : ''}`,
            salary: decision.newSalary || undefined,
            effectiveDate: effDate
          }
        });
      }

      // C. ĐIỀU CHUYỂN CÔNG TÁC / VỊ TRÍ CHUYÊN MÔN (BA ➔ DEV, Chuyển phòng ban...)
      if (decision.type === 'TRANSFER' && (decision.newDepartmentId || decision.newPositionId || decision.newSalary)) {
        // Tự động sinh Phụ lục Hợp đồng nếu có HĐ ACTIVE
        const activeContract = await findLatestActiveContract(tx, empId);
        if (activeContract) {
          const appNumber = await generateUniqueAppendixNumber(tx, activeContract.id, decision.employee?.code);

          let posTitle = '';
          if (decision.newPositionId) {
            const p = await tx.position.findUnique({ where: { id: decision.newPositionId } });
            posTitle = p?.title || '';
          }
          let deptName = '';
          if (decision.newDepartmentId) {
            const d = await tx.department.findUnique({ where: { id: decision.newDepartmentId } });
            deptName = d?.name || '';
          }

          const changes = [];
          if (posTitle) changes.push(`vị trí chức danh mới: ${posTitle}`);
          if (deptName) changes.push(`đơn vị tiếp nhận mới: ${deptName}`);
          if (decision.newSalary) changes.push(`mức lương mới: ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ/tháng (mức cũ: ${Number(decision.oldSalary || activeContract.baseSalary).toLocaleString('vi-VN')} VNĐ)`);

          await tx.contractAppendix.create({
            data: {
              appendixNumber: appNumber,
              contractId: activeContract.id,
              decisionId: decision.id,
              title: `Phụ lục điều chuyển vị trí & công tác theo ${decision.decisionNumber}`,
              changeType: decision.newSalary ? 'SALARY_ADJUSTMENT' : 'POSITION_CHANGE',
              oldSalary: decision.oldSalary || activeContract.baseSalary,
              newSalary: decision.newSalary || null,
              effectiveDate: effDate,
              content: `Căn cứ Quyết định điều chuyển số ${decision.decisionNumber}, hai bên thống nhất điều chuyển và áp dụng ${changes.join(', ')} kể từ ngày ${effDate.toLocaleDateString('vi-VN')}.`
            }
          });
        }

        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            departmentId: decision.newDepartmentId || decision.oldDepartmentId || undefined,
            positionId: decision.newPositionId || decision.oldPositionId || undefined,
            changeReason: `Điều chuyển công tác / vị trí theo ${decision.decisionNumber}${decision.newSalary ? ` (Lương mới: ${Number(decision.newSalary).toLocaleString('vi-VN')} VNĐ)` : ''}`,
            salary: decision.newSalary || undefined,
            effectiveDate: effDate
          }
        });
      }

      // D. THÔI VIỆC / CHẤM DỨT HỢP ĐỒNG (Kích hoạt quy trình bàn giao thôi việc)
      if (decision.type === 'TERMINATION') {
        // Cập nhật ngày nghỉ và lý do, nhưng VẪN GIỮ trạng thái ACTIVE để nhân sự bàn giao
        await tx.employee.update({
          where: { id: empId },
          data: {
            resignationDate: effDate,
            resignationReason: decision.reason || decision.title
          }
        });

        // Tự động nạp bộ checklist 4 giai đoạn nếu chưa có
        await ensureOffboardingChecklist(tx, empId);

        // Tự động đánh dấu đầu việc "Soạn thảo & Ban hành Quyết định chấm dứt HĐLĐ (trình BGĐ)" thành HOÀN THÀNH
        const decTask = await tx.onboardingTask.findFirst({
          where: {
            employeeId: empId,
            taskName: 'Soạn thảo & Ban hành Quyết định chấm dứt HĐLĐ (trình BGĐ)'
          }
        });
        if (decTask) {
          await tx.onboardingTask.update({
            where: { id: decTask.id },
            data: { isCompleted: true }
          });
        }

        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            changeReason: `Ban hành Quyết định thôi việc ${decision.decisionNumber} (Đang tiến hành quy trình bàn giao thôi việc)`,
            effectiveDate: effDate
          }
        });
      }

      // E. KHEN THƯỞNG
      if (decision.type === 'REWARD') {
        const rewardText = decision.rewardAmount 
          ? `Khen thưởng: ${decision.title} (${decision.decisionNumber}) - Mức thưởng: ${Number(decision.rewardAmount).toLocaleString('vi-VN')} VNĐ`
          : `Khen thưởng: ${decision.title} (${decision.decisionNumber})`;
        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            changeReason: rewardText,
            effectiveDate: effDate
          }
        });
      }

      // G. TUYỂN DỤNG / TIẾP NHẬN CHÍNH THỨC
      if (decision.type === 'RECRUITMENT') {
        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            departmentId: decision.newDepartmentId || decision.oldDepartmentId || undefined,
            positionId: decision.newPositionId || decision.oldPositionId || undefined,
            changeReason: `Tiếp nhận nhân sự chính thức theo ${decision.decisionNumber}`,
            salary: decision.newSalary || decision.oldSalary || undefined,
            effectiveDate: effDate
          }
        });
      }

      // F. KỶ LUẬT
      if (decision.type === 'DISCIPLINE') {
        let discText = `Kỷ luật: [${decision.disciplineForm || 'Khiển trách'}] ${decision.title} (${decision.decisionNumber})`;
        if (decision.disciplineDuration) {
          discText += ` - Thời hạn hoãn nâng lương: ${decision.disciplineDuration}`;
        }
        if (decision.disciplineForm && decision.disciplineForm.toLowerCase().includes('cách chức') && decision.newPositionId) {
          const newPos = await tx.position.findUnique({ where: { id: decision.newPositionId } });
          discText += ` - Giáng cấp bố trí chức danh mới: ${newPos?.title || 'Chuyên viên'}`;
        }

        await tx.employmentHistory.create({
          data: {
            employeeId: empId,
            changeReason: discText,
            effectiveDate: effDate
          }
        });

        // Nếu hình thức kỷ luật là Sa thải (Chấm dứt hợp đồng lao động theo Điều 124, 125 BLLĐ 2019):
        // Tự động kích hoạt quy trình thôi việc & nạp checklist bàn giao 4 bên BM-02
        if (decision.disciplineForm && decision.disciplineForm.toLowerCase().includes('sa thải')) {
          await tx.employee.update({
            where: { id: empId },
            data: {
              resignationDate: effDate,
              resignationReason: `Kỷ luật sa thải theo ${decision.decisionNumber}: ${decision.reason || decision.title}`
            }
          });

          await ensureOffboardingChecklist(tx, empId);
          await tx.onboardingTask.updateMany({
            where: {
              employeeId: empId,
              taskName: 'Soạn thảo & Ban hành Quyết định chấm dứt HĐLĐ (trình BGĐ)'
            },
            data: { isCompleted: true }
          });
        }
      }

      // Chỉ áp dụng biến động hồ sơ/lương cơ bản ngay nếu đã đến hoặc qua ngày hiệu lực
      if (isDue) {
        await applyDecisionProfileEffects(tx, updatedDecision);
      }

      return { updatedDecision, decNumber: decision.decisionNumber, decType: decision.type, empName: decision.employee?.fullName, isDue, effDate };
    });

    await createAuditLog({
      action: 'APPROVE_DECISION',
      tableName: 'Decision',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Phê duyệt và ban hành quyết định [${result.decNumber} - ${result.decType}] cho nhân sự ${result.empName}${result.isDue ? '' : ` (Hẹn áp dụng ngày ${toVnDateKey(result.effDate)})`}`
    });

    return res.json({
      message: result.isDue
        ? `Đã phê duyệt và ban hành quyết định ${result.decNumber} thành công! Hồ sơ nhân sự, hợp đồng và tài khoản đã được tự động đồng bộ.`
        : `Đã phê duyệt quyết định ${result.decNumber} thành công! Thay đổi hồ sơ/mức lương sẽ tự động áp dụng vào ngày có hiệu lực (${result.effDate.toLocaleDateString('vi-VN')}).`,
      decision: result.updatedDecision
    });
  } catch (error: any) {
    console.error('Error approving decision:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi phê duyệt quyết định' });
  }
});

// 5. PUT: Từ chối / Hủy quyết định (HR Manager / Admin Only)
router.put('/:id/reject', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { reason } = req.body;

    const existing = await prisma.decision.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy quyết định' });
    }
    if (existing.status === 'APPROVED' || existing.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Không thể từ chối quyết định đã được ban hành hoặc đã thu hồi!' });
    }

    const rejectNote = reason && String(reason).trim() ? `[LÝ DO TỪ CHỐI]: ${String(reason).trim()}` : '';
    const preservedReason = rejectNote
      ? (existing.reason ? `${existing.reason}\n${rejectNote}` : rejectNote)
      : undefined;

    const updated = await prisma.decision.update({
      where: { id },
      data: {
        status: 'REJECTED',
        ...(preservedReason !== undefined && { reason: preservedReason })
      }
    });

    if (existing.type === 'TERMINATION') {
      await cleanupOrphanedOffboarding(existing.employeeId, id);
    }

    await createAuditLog({
      action: 'REJECT_DECISION',
      tableName: 'Decision',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Từ chối quyết định ${existing.decisionNumber}. Lý do: ${reason || 'Không'}`
    });

    return res.json({ message: 'Đã từ chối quyết định', decision: updated });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi từ chối quyết định' });
  }
});

// 6. DELETE: Chỉ cho phép xóa quyết định đang ở Bản nháp (DRAFT) hoặc Đã thu hồi (CANCELLED)
router.delete('/:id', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const dec = await prisma.decision.findUnique({ where: { id } });
    if (!dec) return res.status(404).json({ error: 'Không tìm thấy quyết định' });
    if (dec.status !== 'DRAFT' && dec.status !== 'CANCELLED') {
      return res.status(400).json({ error: 'Chỉ được phép xóa quyết định đang ở trạng thái Bản nháp hoặc Đã thu hồi!' });
    }

    await prisma.decision.delete({ where: { id } });

    if (dec.type === 'TERMINATION') {
      await cleanupOrphanedOffboarding(dec.employeeId);
    }

    await createAuditLog({
      action: 'DELETE_DECISION',
      tableName: 'Decision',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Xóa quyết định ${dec.decisionNumber}`
    });

    return res.json({ message: 'Đã xóa quyết định thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa quyết định' });
  }
});

// 7. PUT: Thu hồi quyết định đang Chờ phê duyệt (PENDING -> CANCELLED)
router.put('/:id/revoke', hrManagerOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const revokeReason = req.body.revokeReason || req.body.reason;

    if (!revokeReason?.trim()) {
      return res.status(400).json({ error: 'Vui lòng cung cấp lý do thu hồi quyết định!' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const decision = await tx.decision.findUnique({
        where: { id },
        include: { employee: true }
      });

      if (!decision) throw new Error('Không tìm thấy quyết định');
      if (decision.status !== 'PENDING') {
        throw new Error('Chỉ có thể thu hồi quyết định đang ở trạng thái Chờ phê duyệt (PENDING)!');
      }

      const updatedDecision = await tx.decision.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          revokeReason: String(revokeReason).trim(),
          revokedAt: new Date()
        }
      });

      if (decision.type === 'TERMINATION') {
        await cleanupOrphanedOffboarding(decision.employeeId, id, tx);
      }

      return { updatedDecision, decNumber: decision.decisionNumber, decType: decision.type, empId: decision.employeeId, empName: decision.employee?.fullName };
    });

    await createAuditLog({
      action: 'REVOKE_DECISION',
      tableName: 'Decision',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Thu hồi quyết định [${result.decNumber}] đang chờ phê duyệt của nhân sự ${result.empName}. Lý do: ${revokeReason}`
    });

    return res.json({
      message: `Đã thu hồi quyết định ${result.decNumber} sang trạng thái Đã thu hồi.`,
      decision: result.updatedDecision
    });
  } catch (error: any) {
    console.error('Error revoking decision:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi thu hồi quyết định' });
  }
});

export default router;
