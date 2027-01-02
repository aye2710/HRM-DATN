import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { getSettingValue } from '../system/setting.routes';
import { createAuditLog } from '../../utils/audit';
import { isPayrollPeriodLocked } from '../attendance/leave.routes';
import { getVnNowParts, parseCalendarDateToUtc } from '../../utils/date';
import { validateContractCompliance, parseSalaryNum } from '../../services/contract.service';

const router = Router();

// Áp dụng xác thực + quyền ADMIN cho toàn bộ phân hệ Quản lý Hợp đồng lao động
router.use(authenticateToken);
const cbOnly = adminOnly;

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

      let effDate = getVnNowParts().utcDate;
      if (endDate) {
        const parsedEnd = parseCalendarDateToUtc(endDate);
        if (!parsedEnd) {
          return res.status(400).json({ error: 'Ngày kết thúc không hợp lệ.' });
        }
        effDate = parsedEnd.utcDate;
      }
      const autoLock = await getSettingValue('AUTO_LOCK_RESIGNED_ACCOUNTS', true);
      const isInternFail = contractType === 'INTERNSHIP' || emp.status === 'INTERNSHIP';
      const defaultFailReason = isInternFail
        ? 'Không đạt đánh giá thực tập'
        : 'Không đạt đánh giá thử việc (Điều 27 BLLĐ 2019)';
      const cleanNote = appendixNote ? String(appendixNote).trim() : '';
      const reasonText = cleanNote || defaultFailReason;

      const result = await prisma.$transaction(async (tx) => {
        const activeContracts = await tx.contract.findMany({
          where: { employeeId, status: 'ACTIVE' }
        });
        for (const c of activeContracts) {
          const nextEndDate = c.startDate && effDate < c.startDate ? c.startDate : effDate;
          await tx.contract.update({
            where: { id: c.id },
            data: {
              status: 'TERMINATED',
              endDate: nextEndDate,
              appendixNote: reasonText
            }
          });
        }
        const updatedEmployee = await tx.employee.update({
          where: { id: employeeId },
          data: {
            status: 'RESIGNED',
            resignationDate: effDate,
            resignationReason: reasonText
          }
        });
        await tx.decision.updateMany({
          where: {
            employeeId,
            status: { in: ['DRAFT', 'PENDING', 'APPROVED'] },
            appliedAt: null,
            type: { not: 'TERMINATION' }
          },
          data: {
            status: 'CANCELLED',
            revokeReason: 'Tự động hủy do nhân sự không đạt đánh giá thử việc/thực tập và đã thôi việc.'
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
    const parsedAllowance = allowance !== undefined && allowance !== '' && allowance !== null ? Number(allowance) : 0;
    const parsedInsSalary = insuranceSalary !== undefined && insuranceSalary !== '' && insuranceSalary !== null
      ? Number(insuranceSalary)
      : parsedSalary;

    const startParsed = parseCalendarDateToUtc(startDate);
    if (!startParsed) {
      return res.status(400).json({ error: 'Ngày bắt đầu hợp đồng không hợp lệ.' });
    }
    const start = startParsed.utcDate;
    let end: Date | null = null;
    if (endDate) {
      const endParsed = parseCalendarDateToUtc(endDate);
      if (!endParsed) {
        return res.status(400).json({ error: 'Ngày kết thúc hợp đồng không hợp lệ.' });
      }
      end = endParsed.utcDate;
    }

    const compliance = await validateContractCompliance({
      employeeId,
      highestEducation: emp.highestEducation,
      contractType,
      baseSalary: parsedSalary,
      allowance: parsedAllowance,
      insuranceSalary: parsedInsSalary,
      startDate: start,
      endDate: end
    });
    if (!compliance.ok) {
      return res.status(400).json({ error: compliance.error });
    }
    end = compliance.normalizedEndDate;

    const vnToday = getVnNowParts();
    const isEffectiveNow = startParsed.utcDate <= vnToday.utcDate;

    const result = await prisma.$transaction(async (tx) => {
      // Quy tắc BR-CHR-02-01 (Tính độc quyền hiệu lực): chỉ đóng HĐ cũ khi HĐ mới đã đến ngày bắt đầu (startDate <= today VN)
      if (isEffectiveNow) {
        await tx.contract.updateMany({
          where: {
            employeeId,
            status: 'ACTIVE',
            startDate: { lte: start }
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
          contractNumber: contractNumber ? String(contractNumber).trim() : `HĐLĐ-${vnToday.year}/${Math.floor(100 + Math.random() * 900)}/LLA`,
          contractType,
          baseSalary: parsedSalary,
          allowance: parsedAllowance,
          insuranceSalary: parsedInsSalary,
          paymentMethod: paymentMethod || 'BANK_TRANSFER',
          startDate: start,
          endDate: end,
          signBy: signBy ? String(signBy).trim() : 'Ban Giám Đốc',
          signDate: signDate ? (parseCalendarDateToUtc(signDate)?.utcDate || vnToday.utcDate) : vnToday.utcDate,
          workLocation: workLocation ? String(workLocation).trim() : (emp.workLocation || 'Trụ sở chính'),
          appendixNote: appendixNote ? String(appendixNote).trim() : null,
          fileUrl: fileUrl || null,
          status: 'ACTIVE'
        }
      });

      // Xử lý Đồng bộ trạng thái Nhân sự theo giai đoạn CHỈ KHI hợp đồng đã đến ngày hiệu lực (startDate <= today VN)
      let updatedEmployee = null;
      if (isEffectiveNow) {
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
      include: { employee: { select: { status: true, highestEducation: true } } }
    });
    if (!existing) {
      return res.status(404).json({ error: 'Không tìm thấy hợp đồng.' });
    }

    // Chỉ cho phép cập nhật bản scan (fileUrl) trên hợp đồng đã chấm dứt (TERMINATED)
    const touchesPayrollFields =
      baseSalary !== undefined ||
      allowance !== undefined ||
      insuranceSalary !== undefined ||
      contractType !== undefined ||
      startDate !== undefined ||
      endDate !== undefined ||
      status !== undefined;
    if (existing.status === 'TERMINATED' && touchesPayrollFields) {
      return res.status(400).json({ error: 'Hợp đồng đã chấm dứt (TERMINATED) không thể chỉnh sửa nội dung hoặc kích hoạt lại.' });
    }

    // Chặn sửa hợp đồng đã chạm kỳ lương LOCKED nếu thay đổi các trường ảnh hưởng lương/thời hạn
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
    const nextStartParsed = startDate !== undefined ? parseCalendarDateToUtc(startDate) : parseCalendarDateToUtc(existing.startDate);
    if (!nextStartParsed) {
      return res.status(400).json({ error: 'Ngày bắt đầu hợp đồng không hợp lệ.' });
    }
    const nextStart = nextStartParsed.utcDate;
    let nextEnd: Date | null = existing.endDate;
    if (endDate !== undefined) {
      if (!endDate) {
        nextEnd = null;
      } else {
        const endParsed = parseCalendarDateToUtc(endDate);
        if (!endParsed) return res.status(400).json({ error: 'Ngày kết thúc hợp đồng không hợp lệ.' });
        nextEnd = endParsed.utcDate;
      }
    }
    const nextBaseSalary = baseSalary !== undefined ? Number(baseSalary) : Number(existing.baseSalary);
    const nextAllowance = allowance !== undefined ? Number(allowance) : Number(existing.allowance || 0);
    const nextInsSalary = insuranceSalary !== undefined
      ? (insuranceSalary !== '' && insuranceSalary !== null ? Number(insuranceSalary) : null)
      : (existing.insuranceSalary !== null ? Number(existing.insuranceSalary) : null);

    if (touchesPayrollFields) {
      const compliance = await validateContractCompliance({
        employeeId: existing.employeeId,
        highestEducation: existing.employee?.highestEducation,
        contractType: nextType,
        baseSalary: nextBaseSalary,
        allowance: nextAllowance,
        insuranceSalary: nextInsSalary,
        startDate: nextStart,
        endDate: nextEnd,
        excludeContractId: id
      });
      if (!compliance.ok) {
        return res.status(400).json({ error: compliance.error });
      }
      nextEnd = compliance.normalizedEndDate;
    }

    const vnToday = getVnNowParts();
    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'ACTIVE' && existing.status !== 'ACTIVE' && nextStart <= vnToday.utcDate) {
        await tx.contract.updateMany({
          where: { employeeId: existing.employeeId, status: 'ACTIVE', id: { not: id }, startDate: { lte: nextStart } },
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

// POST: Nhập hàng loạt hợp đồng lao động từ Excel
router.post('/bulk-import', cbOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { contracts } = req.body;
    if (!Array.isArray(contracts) || contracts.length === 0) {
      return res.status(400).json({ error: 'Danh sách hợp đồng không hợp lệ hoặc rỗng.' });
    }

    const [employees, existingContracts] = await Promise.all([
      prisma.employee.findMany({
        select: { id: true, code: true, email: true, fullName: true, status: true, highestEducation: true, workLocation: true, officialJoinDate: true }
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
        return parseCalendarDateToUtc(d)?.utcDate || null;
      }
      return parseCalendarDateToUtc(val)?.utcDate || null;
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

    const vnToday = getVnNowParts();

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
      const baseSalary = parseSalaryNum(row.baseSalary, -1);
      const allowance = parseSalaryNum(row.allowance, 0);
      const insuranceSalary =
        row.insuranceSalary !== undefined && row.insuranceSalary !== null && String(row.insuranceSalary).trim() !== ''
          ? parseSalaryNum(row.insuranceSalary, baseSalary)
          : baseSalary;

      const compliance = await validateContractCompliance({
        employeeId: emp.id,
        highestEducation: emp.highestEducation,
        contractType,
        baseSalary,
        allowance,
        insuranceSalary,
        startDate: start,
        endDate: end
      });
      if (!compliance.ok) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${emp.code}): ${compliance.error}`);
        continue;
      }
      end = compliance.normalizedEndDate;

      let contractNumber = row.contractNumber ? String(row.contractNumber).trim() : '';
      if (!contractNumber) {
        contractNumber = `HĐLĐ-${start.getUTCFullYear()}/${emp.code}-${String(i + 1).padStart(2, '0')}/LLA`;
      }
      if (usedNumbers.has(contractNumber.toUpperCase())) {
        let suffix = 2;
        while (usedNumbers.has(`${contractNumber}-${suffix}`.toUpperCase())) suffix++;
        contractNumber = `${contractNumber}-${suffix}`;
      }

      const signDate = parseDateVal(row.signDate) || start;
      const isEffectiveNow = start <= vnToday.utcDate;

      try {
        await prisma.$transaction(async (tx) => {
          if (isEffectiveNow) {
            await tx.contract.updateMany({
              where: { employeeId: emp.id, status: 'ACTIVE', startDate: { lte: start } },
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

          if (isEffectiveNow) {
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
