import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { getSettingValue, parseSettingNumber } from '../system/setting.routes';
import { createAuditLog } from '../../utils/audit';
import { isPayrollPeriodLocked } from '../attendance/leave.routes';
import { getVnNowParts } from '../../utils/date';

const router = Router();

// Áp dụng xác thực cho toàn bộ phân hệ Quản lý Hợp đồng lao động
router.use(authenticateToken);
const cbOnly = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER', 'CB_SPECIALIST', 'HR_STAFF');

// GET: Lấy danh sách Hợp đồng
router.get('/', async (req: Request, res: Response) => {
  try {
    // Tự động chuyển các hợp đồng đã thực sự qua ngày kết thúc theo giờ VN (không đóng sớm từ 07:00 sáng ngày cuối cùng)
    const vnToday = getVnNowParts();
    const startOfVnTodayUtc = new Date(Date.UTC(vnToday.year, vnToday.month - 1, vnToday.day, 0, 0, 0, 0));
    await prisma.contract.updateMany({
      where: {
        status: 'ACTIVE',
        endDate: {
          lt: startOfVnTodayUtc
        }
      },
      data: {
        status: 'EXPIRED'
      }
    });

    const warnDays = parseSettingNumber(await getSettingValue('CONTRACT_EXPIRY_WARN_DAYS', 30), 30, { min: 0 });
    const nowMs = Date.now();

    const userRole = (req as any).user?.role?.toUpperCase();
    const userEmpId = (req as any).user?.employeeId;

    const contracts = await prisma.contract.findMany({
      where: userRole === 'EMPLOYEE' && userEmpId ? { employeeId: userEmpId } : undefined,
      include: {
        employee: {
          select: { fullName: true, code: true, highestEducation: true, department: { select: { name: true } }, position: { select: { title: true, level: true } } }
        },
        appendices: {
          orderBy: { effectiveDate: 'desc' }
        }
      },
      orderBy: { startDate: 'desc' }
    });

    const enriched = contracts.map(c => {
      const daysUntilExpiry = c.endDate ? Math.ceil((new Date(c.endDate).getTime() - nowMs) / (1000 * 60 * 60 * 24)) : null;
      return {
        ...c,
        daysUntilExpiry,
        expiryWarnDays: warnDays,
        isExpiringSoon: c.status === 'ACTIVE' && daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= warnDays
      };
    });

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách hợp đồng' });
  }
});

// POST: Tạo Hợp đồng mới (CB/HR Only + Ràng buộc BLLĐ 2019)
router.post('/', cbOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { 
      employeeId, contractNumber, contractType, baseSalary, allowance, insuranceSalary, paymentMethod,
      startDate, endDate, signBy, signDate, workLocation, appendixNote, evaluationResult, fileUrl 
    } = req.body;
    
    const emp = await prisma.employee.findUnique({ where: { id: employeeId } });
    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy hồ sơ nhân sự để ký hợp đồng.' });
    }

    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể tạo hợp đồng mới cho nhân viên đã thôi việc (RESIGNED).' });
    }

    // Nếu Đánh giá KHÔNG ĐẠT thử việc: Chấm dứt thử việc & Chuyển sang thôi việc (Không tạo HĐ mới rác theo chuẩn BLLĐ 2019)
    if (evaluationResult === 'FAILED') {
      const activeAssetsCount = await prisma.assetAssignment.count({
        where: { employeeId, status: 'ACTIVE' }
      });
      if (activeAssetsCount > 0) {
        return res.status(400).json({
          error: `Nhân sự còn ${activeAssetsCount} thiết bị/tài sản chưa thu hồi! Vui lòng hoàn trả tài sản trước khi chấm dứt thử việc.`
        });
      }

      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const effDate = endDate ? new Date(endDate) : now;
      if (isNaN(effDate.getTime())) {
        return res.status(400).json({ error: 'Ngày kết thúc không hợp lệ.' });
      }
      const autoLock = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);

      const result = await prisma.$transaction(async (tx) => {
        await tx.contract.updateMany({
          where: { employeeId, status: 'ACTIVE' },
          data: { 
            status: 'TERMINATED', 
            endDate: effDate, 
            appendixNote: appendixNote ? String(appendixNote).trim() : 'Không đạt đánh giá thử việc (Điều 27 BLLĐ 2019)' 
          }
        });
        const reasonText = appendixNote || (contractType === 'INTERNSHIP' ? 'Không đạt đánh giá thực tập' : 'Không đạt đánh giá thử việc');
        const updatedEmployee = await tx.employee.update({
          where: { id: employeeId },
          data: {
            status: 'RESIGNED',
            resignationDate: effDate,
            resignationReason: reasonText
          }
        });
        if (autoLock !== false && String(autoLock) !== 'false') {
          await tx.account.updateMany({
            where: { employeeId },
            data: { isActive: false }
          });
        }
        await tx.employmentHistory.create({
          data: {
            employeeId,
            departmentId: emp.departmentId,
            positionId: emp.positionId,
            changeReason: reasonText,
            effectiveDate: effDate
          }
        });
        return { contract: null, employee: updatedEmployee };
      });

      await createAuditLog({
        action: 'TERMINATE_EMPLOYEE',
        tableName: 'Employee',
        recordId: employeeId,
        accountId: (req as any).user?.accountId,
        details: `Chấm dứt thử việc/thực tập (Không đạt) đối với ${emp.fullName} (${emp.code})`
      });

      return res.status(200).json(result);
    }

    if (!contractType || baseSalary === undefined || baseSalary === null || !startDate) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ: Nhân viên, loại hợp đồng, lương cơ bản và ngày bắt đầu.' });
    }

    const parsedSalary = Number(baseSalary);
    if (isNaN(parsedSalary) || parsedSalary < 0) {
      return res.status(400).json({ error: 'Mức lương hợp đồng không hợp lệ.' });
    }

    const start = new Date(startDate);
    if (isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Ngày bắt đầu hợp đồng không hợp lệ.' });
    }
    let end = endDate ? new Date(endDate) : null;
    if (end && isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Ngày kết thúc hợp đồng không hợp lệ.' });
    }

    if (contractType === 'INDEFINITE') {
      end = null; // Hợp đồng không xác định thời hạn không có endDate
    } else if (end && end < start) {
      return res.status(400).json({ error: 'Ngày kết thúc hợp đồng không thể trước ngày bắt đầu.' });
    }

    // Tuân thủ Khoản 2 Điều 20 Bộ luật Lao động 2019:
    // Tối đa N lần ký Hợp đồng xác định thời hạn (MAX_DEFINITE_CONTRACTS = 2), lần tiếp theo phải là Không xác định thời hạn (INDEFINITE)
    if (contractType === 'OFFICIAL_1Y') {
      const maxDefinite = Number(await getSettingValue('MAX_DEFINITE_CONTRACTS', 2)) || 2;
      const definiteCount = await prisma.contract.count({
        where: {
          employeeId,
          contractType: 'OFFICIAL_1Y',
          status: { in: ['ACTIVE', 'EXPIRED', 'TERMINATED'] }
        }
      });
      if (definiteCount >= maxDefinite) {
        return res.status(400).json({ 
          error: `Theo Khoản 2 Điều 20 Bộ luật Lao động 2019, nhân sự này đã ký đủ ${maxDefinite} lần Hợp đồng xác định thời hạn. Lần ký tiếp theo bắt buộc phải là Hợp đồng không xác định thời hạn (INDEFINITE).` 
        });
      }
    }

    // Tuân thủ Điều 25 Bộ luật Lao động 2019 & Quy chế công ty:
    // Thử việc tối đa 60 ngày (2 tháng) đối với chuyên môn/đại học, 30 ngày đối với trung cấp/công nhân kỹ thuật.
    // Thực tập tối đa 3 tháng (93 ngày).
    if (contractType === 'PROBATION') {
      if (!end) {
        return res.status(400).json({ error: 'Hợp đồng thử việc bắt buộc phải có ngày kết thúc (Điều 25 BLLĐ 2019).' });
      }
      const probUniDays = Number(await getSettingValue('PROBATION_PERIOD_DAYS', 60)) || 60;
      const probColDays = Number(await getSettingValue('PROBATION_PERIOD_COLLEGE', 30)) || 30;
      const edu = (emp.highestEducation || '').toLowerCase();
      // Điều 27 BLLĐ 2019: Trình độ từ Cao đẳng trở lên tối đa 60 ngày; Trung cấp/Sơ cấp/Công nhân kỹ thuật tối đa 30 ngày
      const isVocational = (edu.includes('trung cấp') || edu.includes('sơ cấp')) && !edu.includes('cao đẳng') && !edu.includes('đại học');
      const maxProbationDays = isVocational ? probColDays : probUniDays;

      const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays > maxProbationDays) {
        return res.status(400).json({ 
          error: `Thời gian thử việc vượt quá giới hạn tối đa theo quy định (Tối đa ${maxProbationDays} ngày / 2 tháng, hiện tại: ${diffDays} ngày).` 
        });
      }
    } else if (contractType === 'INTERNSHIP') {
      if (!end) {
        return res.status(400).json({ error: 'Hợp đồng thực tập bắt buộc phải có ngày kết thúc.' });
      }
      const maxInternDays = Number(await getSettingValue('MAX_INTERNSHIP_DAYS', 93)) || 93; // Mặc định 3 tháng
      const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays > maxInternDays) {
        return res.status(400).json({
          error: `Thời gian thực tập vượt quá giới hạn tối đa theo quy định của công ty (Tối đa ${maxInternDays} ngày, hiện tại: ${diffDays} ngày).`
        });
      }
    }

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const contractStart = new Date(startDate);
    contractStart.setHours(0, 0, 0, 0);

    const result = await prisma.$transaction(async (tx) => {
      // Quy tắc BR-CHR-02-01 (Tính độc quyền hiệu lực):
      if (contractStart <= now) {
        await tx.contract.updateMany({
          where: {
            employeeId,
            status: 'ACTIVE'
          },
          data: {
            status: 'EXPIRED'
          }
        });
      }

      // Tạo hợp đồng mới
      const newContract = await tx.contract.create({
        data: {
          employeeId,
          contractNumber: contractNumber ? String(contractNumber).trim() : `HĐLĐ-${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 900)}/LLA`,
          contractType,
          baseSalary: parsedSalary,
          allowance: allowance !== undefined ? Number(allowance) : 0,
          insuranceSalary: insuranceSalary !== undefined && insuranceSalary !== '' && insuranceSalary !== null ? Number(insuranceSalary) : parsedSalary,
          paymentMethod: paymentMethod || 'BANK_TRANSFER',
          startDate: start,
          endDate: end,
          signBy: signBy ? String(signBy).trim() : 'Ban Giám Đốc',
          signDate: signDate ? new Date(signDate) : new Date(),
          workLocation: workLocation ? String(workLocation).trim() : (emp.workLocation || 'Trụ sở chính'),
          appendixNote: appendixNote ? String(appendixNote).trim() : null,
          fileUrl: fileUrl || null,
          status: 'ACTIVE'
        }
      });

      // Xử lý Đồng bộ trạng thái Nhân sự theo giai đoạn CHỈ KHI hợp đồng đã đến ngày hiệu lực (contractStart <= now)
      let updatedEmployee = null;
      if (contractStart <= now) {
        if (contractType === 'INTERNSHIP') {
          updatedEmployee = await tx.employee.update({
            where: { id: employeeId },
            data: { status: 'INTERNSHIP', probationEndDate: null }
          });
        } else if (contractType === 'PROBATION') {
          updatedEmployee = await tx.employee.update({
            where: { id: employeeId },
            data: { status: 'PROBATION', probationStartDate: start, probationEndDate: end }
          });
        } else if (contractType === 'OFFICIAL_1Y' || contractType === 'INDEFINITE') {
          updatedEmployee = await tx.employee.update({
            where: { id: employeeId },
            data: {
              status: 'ACTIVE',
              officialJoinDate: emp.officialJoinDate || start
            }
          });
        }
      }

      return { contract: newContract, employee: updatedEmployee };
    });

    await createAuditLog({
      action: 'CREATE_CONTRACT',
      tableName: 'Contract',
      recordId: result.contract.id,
      accountId: (req as any).user?.accountId,
      details: `Tạo hợp đồng ${result.contract.contractType} (${result.contract.contractNumber || result.contract.id}) cho nhân viên ${employeeId}`
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error("Create Contract Error:", error);
    return res.status(500).json({ error: 'Lỗi khi tạo hợp đồng mới' });
  }
});

// PATCH: Cập nhật thông tin / tải ảnh hợp đồng đã ký (CB/HR Only)
router.patch('/:id', cbOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { 
      fileUrl, status, contractType, contractNumber, baseSalary, allowance, insuranceSalary, 
      paymentMethod, startDate, endDate, signBy, signDate, workLocation, appendixNote 
    } = req.body;

    const existing = await prisma.contract.findUnique({
      where: { id },
      include: { employee: { select: { status: true } } }
    });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy hợp đồng.' });
    }

    // Chặn sửa hợp đồng đã chạm kỳ lương LOCKED nếu thay đổi các trường ảnh hưởng lương/thời hạn
    const touchesPayrollFields =
      baseSalary !== undefined ||
      allowance !== undefined ||
      insuranceSalary !== undefined ||
      contractType !== undefined ||
      startDate !== undefined ||
      endDate !== undefined ||
      status !== undefined;
    if (touchesPayrollFields) {
      const checkEnd = existing.endDate || new Date();
      if (await isPayrollPeriodLocked(existing.startDate, checkEnd)) {
        return res.status(400).json({ error: 'Hợp đồng nằm trong kỳ lương đã KHÓA SỔ (LOCKED), không thể chỉnh sửa các thông tin lương/loại/thời hạn hợp đồng.' });
      }
    }

    if (status === 'ACTIVE' && existing.status !== 'ACTIVE') {
      if (existing.employee?.status === 'RESIGNED') {
        return res.status(400).json({ error: 'Không thể kích hoạt lại hợp đồng cho nhân sự đã nghỉ việc (RESIGNED).' });
      }
    }

    const nextType = contractType !== undefined ? contractType : existing.contractType;
    const nextStart = startDate !== undefined ? new Date(startDate) : existing.startDate;
    let nextEnd = endDate !== undefined ? (endDate ? new Date(endDate) : null) : existing.endDate;
    if (isNaN(nextStart.getTime()) || (nextEnd && isNaN(nextEnd.getTime()))) {
      return res.status(400).json({ error: 'Ngày bắt đầu / kết thúc hợp đồng không hợp lệ.' });
    }
    if (nextType === 'INDEFINITE') {
      nextEnd = null;
    } else if (nextEnd && nextEnd < nextStart) {
      return res.status(400).json({ error: 'Ngày kết thúc hợp đồng không thể trước ngày bắt đầu.' });
    }
    if (baseSalary !== undefined && (isNaN(Number(baseSalary)) || Number(baseSalary) < 0)) {
      return res.status(400).json({ error: 'Lương cơ bản không hợp lệ.' });
    }
    if (allowance !== undefined && (isNaN(Number(allowance)) || Number(allowance) < 0)) {
      return res.status(400).json({ error: 'Phụ cấp không hợp lệ.' });
    }
    if (insuranceSalary !== undefined && insuranceSalary !== '' && insuranceSalary !== null && (isNaN(Number(insuranceSalary)) || Number(insuranceSalary) < 0)) {
      return res.status(400).json({ error: 'Lương đóng bảo hiểm không hợp lệ.' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'ACTIVE' && existing.status !== 'ACTIVE') {
        await tx.contract.updateMany({
          where: { employeeId: existing.employeeId, status: 'ACTIVE', id: { not: id } },
          data: { status: 'EXPIRED' }
        });
      }
      return tx.contract.update({
        where: { id },
        data: {
          ...(fileUrl !== undefined && { fileUrl }),
          ...(status !== undefined && { status }),
          ...(contractType !== undefined && { contractType }),
          ...(contractNumber !== undefined && { contractNumber: contractNumber ? String(contractNumber).trim() : null }),
          ...(baseSalary !== undefined && { baseSalary: Number(baseSalary) }),
          ...(allowance !== undefined && { allowance: Number(allowance) }),
          ...(insuranceSalary !== undefined && { insuranceSalary: insuranceSalary !== '' && insuranceSalary !== null ? Number(insuranceSalary) : null }),
          ...(paymentMethod !== undefined && { paymentMethod }),
          ...(startDate !== undefined && { startDate: nextStart }),
          ...(endDate !== undefined || nextType === 'INDEFINITE' ? { endDate: nextEnd } : {}),
          ...(signBy !== undefined && { signBy: signBy ? String(signBy).trim() : null }),
          ...(signDate !== undefined && { signDate: signDate && !isNaN(new Date(signDate).getTime()) ? new Date(signDate) : null }),
          ...(workLocation !== undefined && { workLocation: workLocation ? String(workLocation).trim() : null }),
          ...(appendixNote !== undefined && { appendixNote: appendixNote ? String(appendixNote).trim() : null })
        }
      });
    });

    await createAuditLog({
      action: 'UPDATE_CONTRACT',
      tableName: 'Contract',
      recordId: updated.id,
      accountId: (req as any).user?.accountId,
      details: `Cập nhật hợp đồng ${updated.contractNumber || updated.id} (trạng thái: ${updated.status})`
    });

    return res.json(updated);
  } catch (error) {
    console.error("Update Contract Error:", error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật hợp đồng' });
  }
});

// DELETE: Xóa Hợp đồng (CB/HR Only)
router.delete('/:id', cbOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.contract.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy hợp đồng cần xóa.' });
    }
    if (await isPayrollPeriodLocked(existing.startDate, existing.endDate || new Date())) {
      return res.status(400).json({ error: 'Hợp đồng nằm trong kỳ lương đã KHÓA SỔ (LOCKED), không thể xóa.' });
    }
    const payslipCount = await prisma.payslip.count({ where: { employeeId: existing.employeeId } });
    if (payslipCount > 0) {
      return res.status(400).json({
        error: 'Nhân sự đã phát sinh bảng lương liên quan đến lịch sử hợp đồng, không thể xóa trực tiếp.'
      });
    }
    await prisma.contract.delete({ where: { id } });
    await createAuditLog({
      action: 'DELETE_CONTRACT',
      tableName: 'Contract',
      recordId: id,
      accountId: (req as any).user?.accountId,
      details: `Xóa hợp đồng ${existing.contractNumber || id}`
    });
    return res.json({ message: 'Xóa hợp đồng thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi xóa hợp đồng' });
  }
});

// POST: Nhập hàng loạt hợp đồng lao động từ Excel
router.post('/bulk-import', cbOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { contracts } = req.body;
    if (!Array.isArray(contracts) || contracts.length === 0) {
      return res.status(400).json({ error: 'Danh sách hợp đồng không hợp lệ hoặc rỗng.' });
    }

    const [employees, existingContracts] = await Promise.all([
      prisma.employee.findMany({
        select: { id: true, code: true, email: true, fullName: true, status: true, workLocation: true, officialJoinDate: true }
      }),
      prisma.contract.findMany({
        select: { contractNumber: true }
      })
    ]);

    const empByCode = new Map<string, (typeof employees)[0]>();
    const empByEmail = new Map<string, (typeof employees)[0]>();
    employees.forEach((e) => {
      if (e.code) empByCode.set(e.code.trim().toUpperCase(), e);
      if (e.email) empByEmail.set(e.email.trim().toLowerCase(), e);
    });

    const usedNumbers = new Set(
      existingContracts.map((c) => (c.contractNumber || '').trim().toUpperCase()).filter(Boolean)
    );

    const parseDateVal = (val: any): Date | null => {
      if (!val) return null;
      if (typeof val === 'number') {
        const d = new Date(Math.round((val - 25569) * 86400 * 1000));
        return isNaN(d.getTime()) ? null : d;
      }
      const s = String(val).trim();
      if (!s) return null;
      if (s.includes('/')) {
        const parts = s.split('/');
        if (parts.length === 3) {
          const parsed = new Date(`${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`);
          return isNaN(parsed.getTime()) ? null : parsed;
        }
      }
      const d = new Date(s);
      return isNaN(d.getTime()) ? null : d;
    };

    const normalizeContractType = (raw: any): 'INTERNSHIP' | 'PROBATION' | 'OFFICIAL_1Y' | 'INDEFINITE' | '' => {
      const s = String(raw || '').trim().toUpperCase();
      if (!s) return '';
      if (s === 'INTERNSHIP' || s === 'PROBATION' || s === 'OFFICIAL_1Y' || s === 'INDEFINITE') return s;
      if (s.includes('THỰC TẬP') || s.includes('THUC TAP') || s.includes('INTERN')) return 'INTERNSHIP';
      if (s.includes('THỬ VIỆC') || s.includes('THU VIEC') || s.includes('PROBATION')) return 'PROBATION';
      if (s.includes('KHÔNG XÁC ĐỊNH') || s.includes('VÔ THỜI HẠN') || s.includes('INDEFINITE')) return 'INDEFINITE';
      if (s.includes('CHÍNH THỨC') || s.includes('CÓ THỜI HẠN') || s.includes('1 NĂM') || s.includes('OFFICIAL')) return 'OFFICIAL_1Y';
      return '';
    };

    const parseSalaryNum = (raw: any, fallback = 0): number => {
      if (raw === undefined || raw === null || raw === '') return fallback;
      const cleaned = String(raw).replace(/[.,\s]/g, '').replace(/[^\d-]/g, '');
      const n = Number(cleaned);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const results = {
      total: contracts.length,
      successCount: 0,
      skippedCount: 0,
      errors: [] as string[]
    };

    for (let i = 0; i < contracts.length; i++) {
      const row = contracts[i];
      const rawCode = String(row.employeeCode || row.code || '').trim().toUpperCase();
      const rawEmail = String(row.email || '').trim().toLowerCase();

      const emp = (rawCode && empByCode.get(rawCode)) || (rawEmail && empByEmail.get(rawEmail));
      if (!emp) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Không tìm thấy nhân viên "${rawCode || rawEmail || '(trống)'}".`);
        continue;
      }

      if (emp.status === 'RESIGNED') {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Nhân viên đã thôi việc, không thể nhập hợp đồng.`);
        continue;
      }

      const contractType = normalizeContractType(row.contractType);
      if (!contractType) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Loại hợp đồng "${row.contractType || ''}" không hợp lệ.`);
        continue;
      }

      const start = parseDateVal(row.startDate);
      if (!start) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Ngày bắt đầu không hợp lệ.`);
        continue;
      }

      let end = contractType === 'INDEFINITE' ? null : parseDateVal(row.endDate);
      if ((contractType === 'PROBATION' || contractType === 'INTERNSHIP') && !end) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Hợp đồng ${contractType} bắt buộc có ngày kết thúc.`);
        continue;
      }
      if (end && end < start) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Ngày kết thúc không thể trước ngày bắt đầu.`);
        continue;
      }

      const baseSalary = parseSalaryNum(row.baseSalary, -1);
      if (baseSalary < 0) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): Lương cơ bản không hợp lệ.`);
        continue;
      }

      const allowance = parseSalaryNum(row.allowance, 0);
      const insuranceSalary =
        row.insuranceSalary !== undefined && row.insuranceSalary !== null && String(row.insuranceSalary).trim() !== ''
          ? parseSalaryNum(row.insuranceSalary, baseSalary)
          : baseSalary;

      let contractNumber = row.contractNumber ? String(row.contractNumber).trim() : '';
      if (!contractNumber) {
        contractNumber = `HĐLĐ-${start.getFullYear()}/${emp.code}-${String(i + 1).padStart(2, '0')}/LLA`;
      }
      if (usedNumbers.has(contractNumber.toUpperCase())) {
        let suffix = 2;
        while (usedNumbers.has(`${contractNumber}-${suffix}`.toUpperCase())) suffix++;
        contractNumber = `${contractNumber}-${suffix}`;
      }

      const signDate = parseDateVal(row.signDate) || start;
      const contractStart = new Date(start);
      contractStart.setHours(0, 0, 0, 0);

      try {
        await prisma.$transaction(async (tx) => {
          if (contractStart <= now) {
            await tx.contract.updateMany({
              where: { employeeId: emp.id, status: 'ACTIVE' },
              data: { status: 'EXPIRED' }
            });
          }

          await tx.contract.create({
            data: {
              employeeId: emp.id,
              contractNumber,
              contractType,
              baseSalary,
              allowance,
              insuranceSalary,
              paymentMethod: 'BANK_TRANSFER',
              startDate: start,
              endDate: end,
              signBy: row.signBy ? String(row.signBy).trim() : 'Phạm Hoàng Long',
              signDate,
              workLocation: row.workLocation ? String(row.workLocation).trim() : (emp.workLocation || 'Trụ sở chính'),
              appendixNote: row.appendixNote ? String(row.appendixNote).trim() : null,
              status: 'ACTIVE'
            }
          });

          if (contractStart <= now) {
            if (contractType === 'INTERNSHIP') {
              await tx.employee.update({
                where: { id: emp.id },
                data: { status: 'INTERNSHIP', probationEndDate: null }
              });
            } else if (contractType === 'PROBATION') {
              await tx.employee.update({
                where: { id: emp.id },
                data: { status: 'PROBATION', probationStartDate: start, probationEndDate: end }
              });
            } else {
              await tx.employee.update({
                where: { id: emp.id },
                data: { status: 'ACTIVE', officialJoinDate: emp.officialJoinDate || start }
              });
            }
          }
        });

        usedNumbers.add(contractNumber.toUpperCase());
        results.successCount++;
      } catch (err: any) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): ${err.message || 'Lỗi lưu hợp đồng'}`);
      }
    }

    if (results.successCount > 0) {
      await createAuditLog({
        action: 'CREATE_CONTRACT_BATCH',
        tableName: 'Contract',
        recordId: 'BATCH_IMPORT',
        accountId: (req as any).user?.accountId || 'ADMIN',
        details: `Nhập hàng loạt ${results.successCount}/${results.total} hợp đồng lao động từ Excel.`
      });
    }

    return res.status(200).json({
      message: `Đã nạp thành công ${results.successCount}/${results.total} hợp đồng lao động.`,
      ...results
    });
  } catch (error: any) {
    console.error('Bulk Import Contracts Error:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi nhập hàng loạt hợp đồng' });
  }
});

export default router;
