import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';

const router = Router();

const hrOrgOnly = adminOnly;

// Áp dụng bảo mật cho toàn bộ phân hệ Cơ cấu tổ chức
router.use(authenticateToken);

// GET: Lấy danh sách phòng ban (kèm số lượng nhân sự đang làm việc)
router.get('/', async (req: Request, res: Response) => {
  try {
    const departments = await prisma.department.findMany({
      include: {
        _count: {
          select: {
            employees: { where: { status: { not: 'RESIGNED' } } },
            children: true,
            positions: true
          }
        }
      },
      orderBy: { code: 'asc' }
    });
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi lấy danh sách phòng ban' });
  }
});

// POST: Thêm phòng ban mới
router.post('/', hrOrgOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { code, name, managerName, quota, status, parentId } = req.body;

    if (!code || !String(code).trim() || !name || !String(name).trim()) {
      return res.status(400).json({ error: 'Mã phòng ban và tên phòng ban không được bỏ trống' });
    }

    const cleanCode = String(code).trim().toUpperCase();
    const cleanName = String(name).trim();
    const existing = await prisma.department.findFirst({
      where: {
        OR: [
          { code: cleanCode },
          { name: { equals: cleanName, mode: 'insensitive' } }
        ]
      }
    });
    if (existing) {
      return res.status(400).json({ error: existing.code === cleanCode ? 'Mã phòng ban đã tồn tại trong hệ thống' : `Tên phòng ban "${cleanName}" đã tồn tại trong hệ thống` });
    }

    const parsedQuota = quota !== undefined && quota !== null && quota !== '' ? Number(quota) : 15;
    if (!Number.isInteger(parsedQuota) || parsedQuota < 1) {
      return res.status(400).json({ error: 'Định biên nhân sự phải là số nguyên >= 1 người.' });
    }

    const nextStatus = status !== undefined && status !== null && String(status).trim() !== ''
      ? String(status).trim().toUpperCase()
      : 'ACTIVE';
    if (!['ACTIVE', 'INACTIVE'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Trạng thái phòng ban chỉ nhận ACTIVE hoặc INACTIVE.' });
    }

    const normalizedParentId = parentId ? String(parentId).trim() : null;
    if (normalizedParentId) {
      const parentExists = await prisma.department.findUnique({ where: { id: normalizedParentId }, select: { id: true } });
      if (!parentExists) {
        return res.status(400).json({ error: 'Phòng ban cấp cha không tồn tại.' });
      }
    }

    const newDept = await prisma.department.create({
      data: {
        code: cleanCode,
        name: cleanName,
        managerName: managerName ? String(managerName).trim() : null,
        quota: parsedQuota,
        status: nextStatus,
        parentId: normalizedParentId
      }
    });

    // Ghi nhận nhật ký kiểm toán (Audit Trail)
    await createAuditLog({
      action: 'CREATE_DEPARTMENT',
      tableName: 'Department',
      recordId: newDept.id,
      accountId: (req as any).user?.accountId || 'ADMIN',
      details: `Khởi tạo phòng ban mới: "${newDept.name}" (Mã: ${newDept.code}, Định biên: ${newDept.quota} người, Trạng thái: ${newDept.status})`
    });

    return res.status(201).json(newDept);
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return res.status(400).json({ error: 'Mã hoặc tên phòng ban đã tồn tại trong hệ thống.' });
    }
    return res.status(500).json({ error: 'Lỗi khi thêm phòng ban' });
  }
});

// Helper: Sinh mã phòng ban thông minh phía server nếu người dùng để trống
const generateServerDeptCode = (deptName: string, existingCodes: Set<string>): string => {
  if (!deptName || !deptName.trim()) return 'PB';
  const clean = deptName.trim().toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

  const keywordMap = [
    { regex: /nhan\s*su|tuyen\s*dung|hr/i, code: 'HR' },
    { regex: /tai\s*chinh|ke\s*toan|finance/i, code: 'TCKT' },
    { regex: /phat\s*trien|phan\s*mem|lap\s*trinh|dev|software/i, code: 'DEV' },
    { regex: /kiem\s*thu|tester|qa|qc/i, code: 'TEST' },
    { regex: /phan\s*tich|business\s*analyst|ba/i, code: 'BA' },
    { regex: /giam\s*doc|ban\s*giam\s*doc|board/i, code: 'BGD' },
    { regex: /marketing|truyen\s*thong|mkt/i, code: 'MKT' },
    { regex: /kinh\s*doanh|ban\s*hang|sales/i, code: 'KD' },
    { regex: /ky\s*thuat|cong\s*nghe|it/i, code: 'IT' },
    { regex: /van\s*hanh|operations|ops/i, code: 'OPS' },
    { regex: /hanh\s*chinh|admin/i, code: 'HC' },
    { regex: /phap\s*che|legal/i, code: 'LEGAL' },
    { regex: /cham\s*soc\s*khach\s*hang|cskh/i, code: 'CSKH' },
    { regex: /an\s*ninh|bao\s*mat|security/i, code: 'SEC' }
  ];

  let baseCode = '';
  for (const item of keywordMap) {
    if (item.regex.test(clean)) {
      baseCode = item.code;
      break;
    }
  }

  if (!baseCode) {
    const words = clean.split(/[\s\-_]+/).filter(w => !['phong', 'ban', 'to', 'khoi', 'trung', 'tam', 'bo', 'phan'].includes(w));
    const targetWords = words.length > 0 ? words : clean.split(/[\s\-_]+/);
    baseCode = targetWords.map(w => w[0]?.toUpperCase()).join('').slice(0, 6);
  }

  if (!baseCode) baseCode = 'PB';

  let finalCode = baseCode;
  let counter = 2;
  while (existingCodes.has(finalCode.toUpperCase())) {
    finalCode = `${baseCode}${counter}`;
    counter++;
  }
  return finalCode;
};

// POST: Nạp hàng loạt phòng ban từ file Excel
router.post('/bulk-import', hrOrgOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const { departments } = req.body;
    if (!Array.isArray(departments) || departments.length === 0) {
      return res.status(400).json({ error: 'Danh sách phòng ban không hợp lệ hoặc rỗng.' });
    }

    const currentDepts = await prisma.department.findMany({
      select: { id: true, code: true, name: true }
    });

    const existingCodes = new Set(currentDepts.map(d => d.code.toUpperCase()));
    const deptMapByName = new Map<string, string>();
    const deptMapByCode = new Map<string, string>();

    currentDepts.forEach(d => {
      deptMapByName.set(d.name.trim().toLowerCase(), d.id);
      deptMapByCode.set(d.code.trim().toUpperCase(), d.id);
    });

    const results = {
      total: departments.length,
      successCount: 0,
      skippedCount: 0,
      errors: [] as string[]
    };

    const createdDepts: any[] = [];

    for (let i = 0; i < departments.length; i++) {
      const item = departments[i];
      const rawName = String(item.name || '').trim();

      if (!rawName) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Tên phòng ban không được bỏ trống.`);
        continue;
      }

      // Kiểm tra trùng tên phòng ban
      if (deptMapByName.has(rawName.toLowerCase())) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Phòng ban "${rawName}" đã tồn tại trong hệ thống.`);
        continue;
      }

      // Xử lý mã phòng ban
      let code = item.code ? String(item.code).trim().toUpperCase() : '';
      if (!code) {
        code = generateServerDeptCode(rawName, existingCodes);
      }

      if (existingCodes.has(code)) {
        // Tự động thêm hậu tố để tránh lỗi trùng mã
        let counter = 2;
        let altCode = `${code}${counter}`;
        while (existingCodes.has(altCode)) {
          counter++;
          altCode = `${code}${counter}`;
        }
        code = altCode;
      }

      // Xử lý định biên và trạng thái
      const quota = Math.max(1, parseInt(String(item.quota || 15), 10) || 15);
      const managerName = item.managerName ? String(item.managerName).trim() : null;
      const rawStatusStr = String(item.status || '').trim().toUpperCase();
      const status = (rawStatusStr === 'INACTIVE' || rawStatusStr.includes('KHÓA') || rawStatusStr.includes('NGƯNG')) ? 'INACTIVE' : 'ACTIVE';

      // Xử lý phòng ban cấp cha (nếu có)
      let parentId: string | null = null;
      if (item.parentName) {
        const pName = String(item.parentName).trim().toLowerCase();
        parentId = deptMapByName.get(pName) || null;
        if (!parentId && !item.parentCode) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1}: Không tìm thấy phòng ban cấp cha "${String(item.parentName).trim()}".`);
          continue;
        }
      }
      if (!parentId && item.parentCode) {
        const pCode = String(item.parentCode).trim().toUpperCase();
        parentId = deptMapByCode.get(pCode) || null;
        if (!parentId) {
          results.skippedCount++;
          results.errors.push(`Dòng ${i + 1}: Không tìm thấy mã phòng ban cấp cha "${pCode}".`);
          continue;
        }
      }

      try {
        const newDept = await prisma.department.create({
          data: {
            code,
            name: rawName,
            managerName,
            quota,
            status,
            parentId
          }
        });

        existingCodes.add(code);
        deptMapByName.set(rawName.toLowerCase(), newDept.id);
        deptMapByCode.set(code, newDept.id);
        createdDepts.push(newDept);
        results.successCount++;
      } catch (err: any) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1} (${rawName}): ${err.message || 'Lỗi khi lưu phòng ban'}`);
      }
    }

    if (results.successCount > 0) {
      await createAuditLog({
        action: 'CREATE_DEPARTMENT_BATCH',
        tableName: 'Department',
        recordId: 'BATCH_IMPORT',
        accountId: (req as any).user?.accountId || 'ADMIN',
        details: `Nhập thành công ${results.successCount}/${results.total} phòng ban từ file Excel.`
      });
    }

    return res.status(200).json({
      message: `Đã nạp thành công ${results.successCount}/${results.total} phòng ban vào hệ thống.`,
      ...results
    });
  } catch (error: any) {
    console.error('Error in bulk import departments:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi nhập hàng loạt phòng ban' });
  }
});

// PUT: Cập nhật phòng ban (kèm thuật toán chống vòng lặp phả hệ cha-con và Audit Log)
router.put('/:id', hrOrgOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { code, name, managerName, quota, status, parentId } = req.body;

    const existingDept = await prisma.department.findUnique({ where: { id } });
    if (!existingDept) {
      return res.status(404).json({ error: 'Không tìm thấy phòng ban' });
    }

    // 1. Chống tự chọn chính mình làm phòng ban cha
    const normalizedParentId = parentId === undefined ? undefined : (parentId ? String(parentId).trim() : null);
    if (normalizedParentId && normalizedParentId === id) {
      return res.status(400).json({ error: 'Phòng ban không thể làm phòng ban cha của chính nó!' });
    }

    // 2. Thuật toán đệ quy kiểm tra chống vòng lặp & tồn tại phòng ban cha
    if (normalizedParentId) {
      const visited = new Set<string>([id]);
      let currentParentId: string | null = normalizedParentId;
      while (currentParentId) {
        if (visited.has(currentParentId)) {
          return res.status(400).json({ 
            error: 'Không thể thiết lập phòng ban cấp dưới làm phòng ban cha (phát hiện vòng lặp phân cấp tổ chức).' 
          });
        }
        visited.add(currentParentId);
        const parentDept: { parentId: string | null } | null = await prisma.department.findUnique({
          where: { id: currentParentId },
          select: { parentId: true }
        });
        if (!parentDept) {
          return res.status(400).json({ error: 'Phòng ban cấp cha không tồn tại trong hệ thống.' });
        }
        currentParentId = parentDept.parentId || null;
      }
    }

    let nextQuota: number | undefined;
    if (quota !== undefined) {
      nextQuota = Number(quota);
      if (!Number.isInteger(nextQuota) || nextQuota < 1) {
        return res.status(400).json({ error: 'Định biên nhân sự phải là số nguyên >= 1 người.' });
      }
      const activeEmpCount = await prisma.employee.count({
        where: { departmentId: id, status: { not: 'RESIGNED' } }
      });
      if (nextQuota < activeEmpCount) {
        return res.status(400).json({
          error: `Không thể hạ định biên xuống ${nextQuota} người vì phòng ban đang có ${activeEmpCount} nhân sự làm việc.`
        });
      }
    }

    const cleanName = name !== undefined ? String(name).trim() : undefined;
    if (cleanName !== undefined && !cleanName) {
      return res.status(400).json({ error: 'Tên phòng ban không được để trống.' });
    }

    const normalizedStatus = status !== undefined ? String(status).trim().toUpperCase() : undefined;
    if (normalizedStatus !== undefined && !['ACTIVE', 'INACTIVE'].includes(normalizedStatus)) {
      return res.status(400).json({ error: 'Trạng thái phòng ban chỉ nhận ACTIVE hoặc INACTIVE.' });
    }

    const cleanCode = code ? String(code).trim().toUpperCase() : undefined;
    if (cleanCode && cleanCode !== existingDept.code) {
      const dupCode = await prisma.department.findFirst({
        where: { code: cleanCode, id: { not: id } }
      });
      if (dupCode) {
        return res.status(400).json({ error: `Mã phòng ban "${cleanCode}" đã tồn tại ở đơn vị khác.` });
      }
    }
    if (cleanName && cleanName.toLowerCase() !== existingDept.name.trim().toLowerCase()) {
      const dupName = await prisma.department.findFirst({
        where: { name: { equals: cleanName, mode: 'insensitive' }, id: { not: id } }
      });
      if (dupName) {
        return res.status(400).json({ error: `Tên phòng ban "${cleanName}" đã tồn tại trong hệ thống.` });
      }
    }

    const cleanManagerName = managerName !== undefined ? (managerName ? String(managerName).trim() : null) : undefined;

    const updatedDept = await prisma.department.update({
      where: { id },
      data: {
        ...(cleanCode && { code: cleanCode }),
        ...(cleanName && { name: cleanName }),
        managerName: cleanManagerName,
        quota: nextQuota,
        status: normalizedStatus || undefined,
        ...(normalizedParentId !== undefined && { parentId: normalizedParentId })
      }
    });

    // 3. Ghi nhận nhật ký kiểm toán (Audit Trail)
    let action = 'UPDATE_DEPARTMENT';
    let details = `Cập nhật thông tin phòng ban: "${updatedDept.name}" (${updatedDept.code}).`;

    if (normalizedStatus && normalizedStatus !== existingDept.status) {
      if (normalizedStatus === 'INACTIVE') {
        action = 'LOCK_DEPARTMENT';
        details = `Khóa / Đóng băng phòng ban: "${updatedDept.name}" (Mã: ${updatedDept.code}). Chuyển trạng thái từ ACTIVE sang INACTIVE.`;
      } else {
        action = 'UNLOCK_DEPARTMENT';
        details = `Mở khóa / Kích hoạt lại phòng ban: "${updatedDept.name}" (Mã: ${updatedDept.code}). Chuyển trạng thái sang ACTIVE.`;
      }
    } else {
      const changes: string[] = [];
      if (cleanName && cleanName !== existingDept.name) changes.push(`Tên: "${existingDept.name}" -> "${cleanName}"`);
      if (cleanCode && cleanCode !== existingDept.code) changes.push(`Mã: "${existingDept.code}" -> "${cleanCode}"`);
      if (cleanManagerName !== undefined && cleanManagerName !== existingDept.managerName) changes.push(`Người đại diện: "${existingDept.managerName || 'Chưa có'}" -> "${cleanManagerName || 'Chưa có'}"`);
      if (nextQuota !== undefined && nextQuota !== existingDept.quota) changes.push(`Định biên: ${existingDept.quota} -> ${nextQuota}`);
      if (normalizedParentId !== undefined && normalizedParentId !== existingDept.parentId) changes.push(`Luân chuyển phòng ban cha`);
      if (changes.length > 0) details += ` Các mục thay đổi: ${changes.join(', ')}.`;
    }

    await createAuditLog({
      action,
      tableName: 'Department',
      recordId: updatedDept.id,
      accountId: (req as any).user?.accountId || 'ADMIN',
      details
    });

    return res.json(updatedDept);
  } catch (error: any) {
    console.error('Error updating department:', error);
    return res.status(500).json({ error: 'Lỗi khi cập nhật phòng ban' });
  }
});

// DELETE: Xóa phòng ban (Kiểm tra toàn diện tất cả các bảng quan hệ kèm Audit Log)
router.delete('/:id', hrOrgOnly, async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;

    const deptToDelete = await prisma.department.findUnique({ where: { id } });
    if (!deptToDelete) {
      return res.status(404).json({ error: 'Không tìm thấy phòng ban' });
    }

    // 1. Kiểm tra nhân viên đang thuộc phòng ban (phân biệt rõ đang làm việc vs hồ sơ lịch sử đã thôi việc)
    const [activeEmpCount, resignedEmpCount] = await Promise.all([
      prisma.employee.count({ where: { departmentId: id, status: { not: 'RESIGNED' } } }),
      prisma.employee.count({ where: { departmentId: id, status: 'RESIGNED' } })
    ]);
    if (activeEmpCount > 0) {
      return res.status(400).json({ error: `Không thể xóa phòng ban đang có ${activeEmpCount} nhân viên đang làm việc!` });
    }
    if (resignedEmpCount > 0) {
      return res.status(400).json({
        error: `Phòng ban này vẫn còn liên kết với ${resignedEmpCount} hồ sơ nhân sự đã thôi việc (dữ liệu lịch sử), không thể xóa vĩnh viễn — vui lòng chuyển sang "Ngưng hoạt động".`
      });
    }

    // 2. Kiểm tra các phòng ban con trực thuộc
    const childCount = await prisma.department.count({ where: { parentId: id } });
    if (childCount > 0) {
      return res.status(400).json({ error: `Không thể xóa phòng ban đang có ${childCount} phòng ban con trực thuộc!` });
    }

    // 3. Kiểm tra vị trí chức danh liên kết
    const positionCount = await prisma.position.count({ where: { departmentId: id } });
    if (positionCount > 0) {
      return res.status(400).json({ error: `Không thể xóa phòng ban đang có ${positionCount} vị trí chức danh liên kết!` });
    }

    // 4. Kiểm tra tin tuyển dụng liên kết
    const jobCount = await prisma.jobPosting.count({ where: { departmentId: id } });
    if (jobCount > 0) {
      return res.status(400).json({ error: `Không thể xóa phòng ban đang có ${jobCount} tin tuyển dụng liên kết!` });
    }

    // 5. Kiểm tra lịch sử công tác & quyết định nhân sự gắn với phòng ban
    const [historyCount, decisionCount] = await Promise.all([
      prisma.employmentHistory.count({ where: { departmentId: id } }),
      prisma.decision.count({ where: { newDepartmentId: id } })
    ]);
    if (historyCount > 0 || decisionCount > 0) {
      return res.status(400).json({
        error: 'Phòng ban này đã có lịch sử công tác hoặc quyết định nhân sự liên quan, không thể xóa vĩnh viễn (hãy chuyển sang Ngưng hoạt động).'
      });
    }

    await prisma.department.delete({ where: { id } });

    // Ghi nhận nhật ký kiểm toán (Audit Trail)
    await createAuditLog({
      action: 'DELETE_DEPARTMENT',
      tableName: 'Department',
      recordId: id,
      accountId: (req as any).user?.accountId || 'ADMIN',
      details: `Xóa vĩnh viễn phòng ban: "${deptToDelete.name}" (Mã: ${deptToDelete.code})`
    });

    return res.json({ message: 'Xóa phòng ban thành công' });
  } catch (error: any) {
    console.error('Error deleting department:', error);
    return res.status(500).json({ error: 'Lỗi khi xóa phòng ban' });
  }
});

export default router;
