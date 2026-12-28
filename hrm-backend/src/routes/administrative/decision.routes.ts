import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { isPayrollPeriodLocked } from '../attendance/leave.routes';
import { ensureOffboardingChecklist } from '../hr/offboarding.routes';

const cleanupOrphanedOffboarding = async (employeeId: string, excludeDecisionId?: string) => {
  const otherTermCount = await prisma.decision.count({
    where: {
      employeeId,
      type: 'TERMINATION',
      status: { in: ['PENDING', 'APPROVED'] },
      ...(excludeDecisionId ? { id: { not: excludeDecisionId } } : {})
    }
  });
  if (otherTermCount > 0) return;

  const empCheck = await prisma.employee.findUnique({ where: { id: employeeId }, select: { status: true } });
  if (empCheck && empCheck.status !== 'RESIGNED') {
    await prisma.employee.update({
      where: { id: employeeId },
      data: { resignationDate: null, resignationReason: null }
    });
    await prisma.onboardingTask.deleteMany({
      where: {
        employeeId,
        category: { startsWith: 'OFFBOARDING_' },
        isCompleted: false
      }
    });
  }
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
 * Cập nhật lương cơ bản trên HĐLĐ ACTIVE chỉ khi chưa có Phụ lục lương nào có hiệu lực mới hơn
 * (chống quyết định lùi ngày ghi đè hạ lương hiện hành).
 */
const updateContractSalaryIfLatest = async (tx: any, empId: string, newSalary: any, effectiveDate: Date) => {
  if (!newSalary || Number(newSalary) <= 0) return;
  const activeContract = await tx.contract.findFirst({
    where: { employeeId: empId, status: 'ACTIVE' },
    orderBy: { startDate: 'desc' }
  });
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
  const empRecord = await tx.employee.findUnique({ where: { id: empId }, select: { id: true, status: true } });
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

  if (decision.type === 'SALARY_ADJUSTMENT' && decision.newSalary) {
    await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
  }

  if ((decision.type === 'PROMOTION' || decision.type === 'DEMOTION') && (decision.newPositionId || decision.newSalary || decision.newDepartmentId)) {
    const empUpdate: any = {};
    if (decision.newPositionId) empUpdate.positionId = decision.newPositionId;
    if (decision.newDepartmentId) empUpdate.departmentId = decision.newDepartmentId;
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
    if (decision.newPositionId) empUpdate.positionId = decision.newPositionId;
    if (Object.keys(empUpdate).length > 0) {
      await tx.employee.update({ where: { id: empId }, data: empUpdate });
    }

    if (decision.newSalary) {
      await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
    }
  }

  if (decision.type === 'RECRUITMENT') {
    const empUpdate: any = { status: 'ACTIVE' };
    if (decision.newPositionId) empUpdate.positionId = decision.newPositionId;
    if (decision.newDepartmentId) empUpdate.departmentId = decision.newDepartmentId;
    await tx.employee.update({ where: { id: empId }, data: empUpdate });
    if (decision.newSalary) {
      await updateContractSalaryIfLatest(tx, empId, decision.newSalary, effDate);
    }
  }

  if (decision.type === 'DISCIPLINE') {
    if (decision.disciplineForm && decision.disciplineForm.toLowerCase().includes('cách chức') && decision.newPositionId) {
      await tx.employee.update({
        where: { id: empId },
        data: {
          positionId: decision.newPositionId,
          departmentId: decision.newDepartmentId || undefined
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
      include: { contracts: { where: { status: 'ACTIVE' } } }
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

    if (newDepartmentId && newDepartmentId !== emp.departmentId && ['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(type)) {
      const destDept = await prisma.department.findUnique({
        where: { id: newDepartmentId },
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
          newDepartmentId: newDepartmentId || null,
          oldPositionId: oldPositionId || currentPosId,
          newPositionId: newPositionId || null,
          reason: reason ? String(reason).trim() : '',
          effectiveDate: parsedEffectiveDate,
          status: status === 'DRAFT' ? 'DRAFT' : 'PENDING',
          signBy: signBy ? String(signBy).trim() : 'Ban Giám Đốc',
          fileUrl: fileUrl || null,
          rewardAmount: rewardAmount ? parseFloat(String(rewardAmount)) : null,
          disciplineForm: disciplineForm || null,
          disciplineDuration: disciplineDuration || null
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

    // Nếu không phải bản nháp (DRAFT): chỉ cho phép cập nhật bản scan đính kèm (fileUrl)
    if (existing.status !== 'DRAFT') {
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
      include: { contracts: { where: { status: 'ACTIVE' } } }
    });
    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy nhân sự' });
    }
    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể cập nhật hoặc gửi duyệt quyết định cho nhân sự đã thôi việc (RESIGNED)!' });
    }

    const nextType = type || existing.type;
    const effectiveNewSalary = newSalary !== undefined ? newSalary : existing.newSalary;
    const effectiveRewardAmount = rewardAmount !== undefined ? rewardAmount : existing.rewardAmount;
    const targetNewDeptId = newDepartmentId !== undefined ? (newDepartmentId || null) : existing.newDepartmentId;
    const targetNewPosId = newPositionId !== undefined ? (newPositionId || null) : existing.newPositionId;
    const effectiveDisciplineForm = disciplineForm !== undefined ? (disciplineForm || null) : existing.disciplineForm;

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

    if (targetNewDeptId && targetNewDeptId !== emp.departmentId && ['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(nextType)) {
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
          rewardAmount: rewardAmount !== undefined ? (rewardAmount ? parseFloat(String(rewardAmount)) : null) : existing.rewardAmount,
          disciplineForm: effectiveDisciplineForm,
          disciplineDuration: disciplineDuration !== undefined ? (disciplineDuration || null) : existing.disciplineDuration,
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

      if (decision.newDepartmentId && decision.newDepartmentId !== decision.employee?.departmentId && ['TRANSFER', 'PROMOTION', 'DEMOTION', 'RECRUITMENT'].includes(decision.type)) {
        const destDept = await tx.department.findUnique({
          where: { id: decision.newDepartmentId },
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
      if (['REWARD', 'SALARY_ADJUSTMENT', 'TERMINATION'].includes(decision.type)) {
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
        const activeContract = await tx.contract.findFirst({
          where: { employeeId: empId, status: 'ACTIVE' }
        });
        if (activeContract) {
          // Lưu vết bằng Phụ lục hợp đồng (Contract Appendix) thay vì ghi đè mất dấu
          const appendixCount = await tx.contractAppendix.count({ where: { contractId: activeContract.id } });
          const year = new Date().getFullYear();
          const appNumber = `PLHĐ-${year}/${String(appendixCount + 1).padStart(2, '0')}/${activeContract.contractNumber ? activeContract.contractNumber.split('/')[0] : 'LLA'}`;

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
      if ((decision.type === 'PROMOTION' || decision.type === 'DEMOTION') && (decision.newPositionId || decision.newSalary || decision.newDepartmentId)) {
        // Nếu có hợp đồng ACTIVE -> Tự động sinh Phụ lục HĐLĐ ghi nhận chức danh mới & lương mới
        const activeContract = await tx.contract.findFirst({
          where: { employeeId: empId, status: 'ACTIVE' }
        });
        if (activeContract) {
          const appendixCount = await tx.contractAppendix.count({ where: { contractId: activeContract.id } });
          const year = new Date().getFullYear();
          const appNumber = `PLHĐ-${year}/${String(appendixCount + 1).padStart(2, '0')}/${activeContract.contractNumber ? activeContract.contractNumber.split('/')[0] : 'LLA'}`;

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
            departmentId: decision.newDepartmentId || decision.oldDepartmentId || undefined,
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
        const activeContract = await tx.contract.findFirst({
          where: { employeeId: empId, status: 'ACTIVE' }
        });
        if (activeContract) {
          const appendixCount = await tx.contractAppendix.count({ where: { contractId: activeContract.id } });
          const year = new Date().getFullYear();
          const appNumber = `PLHĐ-${year}/${String(appendixCount + 1).padStart(2, '0')}/${activeContract.contractNumber ? activeContract.contractNumber.split('/')[0] : 'LLA'}`;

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

      if (decision.type === 'TERMINATION' && decision.employee?.status !== 'RESIGNED') {
        const otherActiveTerm = await tx.decision.count({
          where: {
            employeeId: decision.employeeId,
            id: { not: id },
            type: 'TERMINATION',
            status: { in: ['PENDING', 'APPROVED'] }
          }
        });
        if (otherActiveTerm === 0) {
          await tx.employee.update({
            where: { id: decision.employeeId },
            data: {
              resignationDate: null,
              resignationReason: null
            }
          });
        }
      }

      const updatedDecision = await tx.decision.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          revokeReason: String(revokeReason).trim(),
          revokedAt: new Date()
        }
      });

      return { updatedDecision, decNumber: decision.decisionNumber, decType: decision.type, empId: decision.employeeId, empName: decision.employee?.fullName };
    });

    if (result.decType === 'TERMINATION') {
      await cleanupOrphanedOffboarding(result.empId);
    }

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
