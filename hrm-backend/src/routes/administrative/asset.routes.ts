import express, { Request, Response } from 'express';
import { prisma } from '../../db';
import { AssetCategory, AssetStatus, AssignmentStatus } from '@prisma/client';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getVnNowParts } from '../../utils/date';

const router = express.Router();

const getAssetCategoryPrefix = (category: AssetCategory): string => {
  switch (category) {
    case AssetCategory.DESKTOP: return 'PC';
    case AssetCategory.MONITOR: return 'MON';
    case AssetCategory.LAPTOP: return 'LAP';
    case AssetCategory.PHONE: return 'PHN';
    case AssetCategory.ACCESS_CARD: return 'CRD';
    case AssetCategory.VEHICLE: return 'VEH';
    case AssetCategory.OFFICE_EQUIPMENT: return 'EQ';
    default: return 'OTH';
  }
};

const parseExcelOrIsoDate = (raw: any): Date | null => {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 10000) {
    return new Date(Math.round((raw - 25569) * 86400 * 1000));
  }
  const s = String(raw).trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    return new Date(Math.round((Number(s) - 25569) * 86400 * 1000));
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const doesComboContainAsset = (
  itemsJson: string | null | undefined,
  asset: { id: string; code: string; serialNumber?: string | null }
): boolean => {
  if (!itemsJson) return false;
  try {
    const parsed = JSON.parse(itemsJson);
    if (!Array.isArray(parsed)) return false;
    return parsed.some((it: any) =>
      it?.assetId === asset.id ||
      (Array.isArray(it?.assetIds) && it.assetIds.includes(asset.id)) ||
      (it?.code && String(it.code).trim().toUpperCase() === String(asset.code).trim().toUpperCase()) ||
      (it?.serial && (
        String(it.serial).includes(asset.code) ||
        (asset.serialNumber && String(it.serial).includes(asset.serialNumber))
      ))
    );
  } catch {
    return false;
  }
};

// Áp dụng xác thực cho toàn bộ phân hệ Quản lý Tài sản
router.use(authenticateToken);

const itOrHrOnly = adminOnly;

// 2. GET /api/assets - Danh sách danh mục tài sản (kèm tìm kiếm và lọc)
router.get('/', itOrHrOnly, async (req: Request, res: Response) => {
  try {

    const { search, category, status } = req.query;

    const where: any = { isDeleted: false };
    if (category && category !== 'ALL') {
      where.category = category as AssetCategory;
    }
    if (status && status !== 'ALL') {
      where.status = status as AssetStatus;
    }
    if (search && typeof search === 'string') {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } }
      ];
    }

    const assets = await prisma.asset.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        assignments: {
          where: { status: AssignmentStatus.ACTIVE },
          include: {
            employee: {
              select: {
                id: true,
                code: true,
                fullName: true,
                department: { select: { name: true } },
                position: { select: { title: true } }
              }
            }
          },
          take: 1
        }
      }
    });

    // Fallback: nếu thiết bị ASSIGNED nhưng chưa có assignment trực tiếp (do cấp qua combo)
    const activeCombos = await prisma.assetAssignment.findMany({
      where: { status: AssignmentStatus.ACTIVE, itemsJson: { not: null } },
      include: {
        employee: {
          select: {
            id: true,
            code: true,
            fullName: true,
            department: { select: { name: true } },
            position: { select: { title: true } }
          }
        }
      }
    });

    for (const a of assets) {
      if ((!a.assignments || a.assignments.length === 0) && a.status === 'ASSIGNED') {
        for (const cb of activeCombos) {
          if (doesComboContainAsset(cb.itemsJson, a)) {
            (a as any).assignments = [{
              id: cb.id,
              employeeId: cb.employee?.id || cb.employeeId,
              status: AssignmentStatus.ACTIVE,
              assignedDate: cb.assignedDate,
              handoverDocCode: cb.handoverDocCode,
              conditionOnAssign: cb.conditionOnAssign,
              employee: cb.employee
            }];
            break;
          }
        }
      }
    }

    res.json(assets);
  } catch (error: any) {
    console.error('Error fetching assets:', error);
    res.status(500).json({ error: error.message });
  }
});

// 2.1 GET /api/assets/next-codes - Tính mã tài sản trống tiếp theo cho từng chủng loại (tính cả bản ghi đã xóa mềm isDeleted=true)
router.get('/next-codes', itOrHrOnly, async (req: Request, res: Response) => {
  try {
    const allCodes = await prisma.asset.findMany({
      select: { code: true }
    });
    const nextCodes: Record<string, string> = {};
    for (const cat of Object.values(AssetCategory)) {
      const prefix = getAssetCategoryPrefix(cat);
      const regex = new RegExp(`^TS-${prefix}-(\\d+)$`, 'i');
      let maxNum = 0;
      for (const a of allCodes) {
        const m = a.code?.match(regex);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      nextCodes[cat] = `TS-${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
    }
    return res.json({ nextCodes });
  } catch (error: any) {
    console.error('Error computing next asset codes:', error);
    return res.status(500).json({ error: 'Lỗi khi tính mã tài sản gợi ý' });
  }
});

// 3. GET /api/assets/assignments - Danh sách lịch sử bàn giao & thu hồi (Chống IDOR: Nhân viên chỉ xem tài sản của mình)
router.get('/assignments', async (req: any, res: Response): Promise<any> => {
  try {
    const { status } = req.query;
    let employeeId = req.query.employeeId as string;

    // Chặn IDOR: Chỉ ADMIN được xem toàn bộ; nhân sự khác chỉ xem tài sản của chính mình
    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      employeeId = selfEmpId;
    }

    const where: any = {};
    if (status && status !== 'ALL') {
      where.status = status as AssignmentStatus;
    }
    if (employeeId && typeof employeeId === 'string') {
      where.employeeId = employeeId;
    }

    const assignments = await prisma.assetAssignment.findMany({
      where,
      orderBy: { assignedDate: 'desc' },
      include: {
        asset: true,
        employee: {
          select: {
            id: true,
            code: true,
            fullName: true,
            email: true,
            department: { select: { name: true } },
            position: { select: { title: true } }
          }
        }
      }
    });

    return res.json(assignments);
  } catch (error: any) {
    console.error('Error fetching assignments:', error);
    return res.status(500).json({ error: error.message });
  }
});

// 4. POST /api/assets - Thêm mới tài sản vào kho (IT/HR Only - Hỗ trợ cả nhập đơn lẻ và nhập theo lô)
router.post('/', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { code, name, category, serialNumber, price, purchaseDate, supplier, condition, location, notes, quantity } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ error: 'Tên thiết bị không được để trống.' });
    }

    const parsedPrice = price !== undefined && price !== '' && price !== null ? Number(price) : 0;
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({ error: 'Giá trị tài sản phải là số không âm hợp lệ.' });
    }

    const parsedPurchaseDate = purchaseDate ? new Date(purchaseDate) : null;
    if (parsedPurchaseDate && isNaN(parsedPurchaseDate.getTime())) {
      return res.status(400).json({ error: 'Ngày mua tài sản không hợp lệ.' });
    }

    const nextCategory = (category || AssetCategory.LAPTOP) as AssetCategory;
    if (!Object.values(AssetCategory).includes(nextCategory)) {
      return res.status(400).json({ error: 'Chủng loại tài sản không hợp lệ.' });
    }

    const qty = Math.max(1, Math.min(Number(quantity) || 1, 100));

    // Auto generate base code if empty
    let assetCode = code ? String(code).trim().toUpperCase() : null;
    if (!assetCode) {
      const prefix = getAssetCategoryPrefix(nextCategory);

      const existingAssets = await prisma.asset.findMany({
        where: { code: { startsWith: `TS-${prefix}-` } },
        select: { code: true }
      });
      let maxNum = 0;
      for (const a of existingAssets) {
        const m = a.code.match(new RegExp(`TS-${prefix}-(\\d+)`, 'i'));
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      assetCode = `TS-${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
    }

    if (qty === 1) {
      const existing = await prisma.asset.findUnique({ where: { code: assetCode } });
      if (existing) {
        return res.status(400).json({ error: `Mã tài sản "${assetCode}" đã tồn tại trong hệ thống.` });
      }

      const asset = await prisma.asset.create({
        data: {
          code: assetCode,
          name: String(name).trim(),
          category: nextCategory,
          serialNumber: serialNumber ? String(serialNumber).trim() : null,
          price: parsedPrice,
          purchaseDate: parsedPurchaseDate,
          supplier: supplier ? String(supplier).trim() : null,
          condition: condition ? String(condition).trim() : 'Mới 100%',
          location: location ? String(location).trim() : 'Kho CNTT',
          notes: notes ? String(notes).trim() : null,
          status: AssetStatus.AVAILABLE
        }
      });

      await createAuditLog({
        action: 'CREATE_ASSET',
        tableName: 'Asset',
        recordId: asset.id,
        accountId: req.user?.accountId,
        details: `Nhập kho tài sản mới: [${asset.code}] ${asset.name}`
      });

      return res.status(201).json(asset);
    } else {
      // Nhập theo lô (Bulk Import)
      const match = assetCode.match(/^(.*?)(\d+)$/);
      const prefixPart = match ? match[1] : `${assetCode}-`;
      const startNum = match ? parseInt(match[2], 10) : 1;
      const padLen = match ? match[2].length : 3;

      const itemsToCreate: any[] = [];
      const codesToCheck: string[] = [];

      for (let i = 0; i < qty; i++) {
        const curCode = `${prefixPart}${String(startNum + i).padStart(padLen, '0')}`;
        codesToCheck.push(curCode);
        itemsToCreate.push({
          code: curCode,
          name: String(name).trim(),
          category: nextCategory,
          serialNumber: serialNumber ? `${String(serialNumber).trim()}-${i + 1}` : null,
          price: parsedPrice,
          purchaseDate: parsedPurchaseDate,
          supplier: supplier ? String(supplier).trim() : null,
          condition: condition ? String(condition).trim() : 'Mới 100%',
          location: location ? String(location).trim() : 'Kho CNTT',
          notes: notes ? String(notes).trim() : null,
          status: AssetStatus.AVAILABLE
        });
      }

      await prisma.$transaction(async (tx) => {
        const dupes = await tx.asset.findMany({
          where: { code: { in: codesToCheck } },
          select: { code: true }
        });

        if (dupes.length > 0) {
          throw new Error(`Trùng lặp mã: Các mã [${dupes.map(d => d.code).join(', ')}] đã tồn tại trong hệ thống. Vui lòng chọn số bắt đầu khác.`);
        }

        for (const item of itemsToCreate) {
          await tx.asset.create({ data: item });
        }
      });

      await createAuditLog({
        action: 'CREATE_ASSET_BATCH',
        tableName: 'Asset',
        recordId: 'BATCH',
        accountId: req.user?.accountId,
        details: `Nhập kho theo lô ${qty} tài sản: [${codesToCheck[0]} -> ${codesToCheck[codesToCheck.length - 1]}] ${name}`
      });

      return res.status(201).json({ 
        message: `Đã nhập kho thành công lô ${qty} thiết bị từ [${codesToCheck[0]}] đến [${codesToCheck[codesToCheck.length - 1]}]`,
        count: qty,
        firstCode: codesToCheck[0],
        lastCode: codesToCheck[codesToCheck.length - 1]
      });
    }
  } catch (error: any) {
    console.error('Error creating asset:', error);
    const status = error?.message?.includes('Trùng lặp mã') ? 400 : (error?.code === 'P2002' ? 400 : 500);
    return res.status(status).json({ error: error.message || 'Lỗi khi nhập kho tài sản' });
  }
});

// 2.0 POST /api/assets/bulk-import - Nhập lô thiết bị từ Excel (Hỗ trợ số lượng và tự sinh mã tăng dần)
router.post('/bulk-import', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { assets } = req.body;
    if (!Array.isArray(assets) || assets.length === 0) {
      return res.status(400).json({ error: 'Danh sách thiết bị không hợp lệ hoặc rỗng.' });
    }

    const existingAssets = await prisma.asset.findMany({
      select: { code: true, serialNumber: true }
    });

    const existingCodes = new Set(existingAssets.map(a => a.code?.toUpperCase()));
    const existingSerials = new Set(existingAssets.map(a => a.serialNumber?.toUpperCase()).filter(Boolean));

    const results = {
      totalRows: assets.length,
      successCount: 0,
      skippedCount: 0,
      errors: [] as string[]
    };

    // Helper: Tìm số lớn nhất hiện tại của một tiền tố mã (VD: "TS-PC-")
    const getNextNumberForPrefix = (prefix: string): number => {
      let maxNum = 0;
      for (const c of existingCodes) {
        if (c.startsWith(prefix)) {
          const m = c.substring(prefix.length).match(/^(\d+)/);
          if (m) {
            const val = parseInt(m[1], 10);
            if (val > maxNum) maxNum = val;
          }
        }
      }
      return maxNum + 1;
    };

    for (let i = 0; i < assets.length; i++) {
      const item = assets[i];
      const name = String(item.name || '').trim();

      if (!name) {
        results.skippedCount++;
        results.errors.push(`Dòng ${i + 1}: Tên thiết bị không được để trống.`);
        continue;
      }

      const qty = Math.max(1, Math.min(Number(item.quantity) || 1, 500));

      // Xác định danh mục dựa theo category chuẩn hoặc từ khóa tên thiết bị (hỗ trợ đầy đủ 8 chủng loại)
      const explicitCat = String(item.category || '').trim().toUpperCase();
      let cat: AssetCategory;
      if ((Object.values(AssetCategory) as string[]).includes(explicitCat)) {
        cat = explicitCat as AssetCategory;
      } else {
        const combinedDesc = `${item.category || ''} ${name}`.toUpperCase();
        if (combinedDesc.includes('LAPTOP') || combinedDesc.includes('MACBOOK')) {
          cat = AssetCategory.LAPTOP;
        } else if (combinedDesc.includes('PC') || combinedDesc.includes('DESKTOP') || combinedDesc.includes('MÁY TÍNH')) {
          cat = AssetCategory.DESKTOP;
        } else if (combinedDesc.includes('MONITOR') || combinedDesc.includes('MÀN HÌNH')) {
          cat = AssetCategory.MONITOR;
        } else if (combinedDesc.includes('PHONE') || combinedDesc.includes('ĐIỆN THOẠI') || combinedDesc.includes('IPHONE')) {
          cat = AssetCategory.PHONE;
        } else if (combinedDesc.includes('CARD') || combinedDesc.includes('THẺ TỪ') || combinedDesc.includes('THẺ RA VÀO')) {
          cat = AssetCategory.ACCESS_CARD;
        } else if (combinedDesc.includes('VEHICLE') || combinedDesc.includes('XE ')) {
          cat = AssetCategory.VEHICLE;
        } else if (combinedDesc.includes('OTHER') || combinedDesc.includes('KHÁC')) {
          cat = AssetCategory.OTHER;
        } else {
          cat = AssetCategory.OFFICE_EQUIPMENT;
        }
      }

      // Xử lý tiền tố và số bắt đầu cho mã thiết bị
      let rawCode = String(item.code || '').trim().toUpperCase();
      let prefixPart = '';
      let startNum = 1;
      let padLen = 3;

      if (rawCode) {
        const match = rawCode.match(/^(.*?)(\d+)$/);
        if (match) {
          prefixPart = match[1];
          startNum = parseInt(match[2], 10);
          padLen = match[2].length;
        } else {
          prefixPart = `${rawCode}-`;
          startNum = 1;
          padLen = 3;
        }
      } else {
        const defaultPrefix = `TS-${getAssetCategoryPrefix(cat)}-`;
        prefixPart = defaultPrefix;
        startNum = getNextNumberForPrefix(defaultPrefix);
        padLen = 3;
      }

      const rawPrice = Number(String(item.price || '0').replace(/,/g, '').replace(/[^\d.-]/g, ''));
      const price = Number.isFinite(rawPrice) ? Math.max(0, Math.round(rawPrice)) : 0;
      const purchaseDate = parseExcelOrIsoDate(item.purchaseDate) || new Date();

      const supplier = item.supplier ? String(item.supplier).trim() : 'Chưa có thông tin';
      const condition = item.condition ? String(item.condition).trim() : 'Mới 100%';
      const location = item.location ? String(item.location).trim() : 'Kho thiết bị';
      const notes = item.notes ? String(item.notes).trim() : null;
      const baseSerial = item.serialNumber ? String(item.serialNumber).trim() : null;

      // Sinh danh sách các cá thể thiết bị tương ứng với số lượng (quantity)
      let lineSuccess = 0;
      for (let q = 0; q < qty; q++) {
        let curCode = `${prefixPart}${String(startNum + q).padStart(padLen, '0')}`;
        
        // Nếu mã đã tồn tại, tự động tăng tiếp cho đến khi tìm được mã trống
        while (existingCodes.has(curCode)) {
          startNum++;
          curCode = `${prefixPart}${String(startNum + q).padStart(padLen, '0')}`;
        }

        // Serial cá thể (nếu có)
        let curSerial: string | null = null;
        if (baseSerial) {
          curSerial = qty === 1 ? baseSerial : `${baseSerial}-${String(q + 1).padStart(2, '0')}`;
          if (existingSerials.has(curSerial.toUpperCase())) {
            curSerial = `${curSerial}-${Date.now().toString().slice(-4)}`;
          }
        }

        try {
          await prisma.asset.create({
            data: {
              code: curCode,
              name,
              category: cat,
              serialNumber: curSerial,
              price,
              purchaseDate,
              supplier,
              condition,
              location,
              notes,
              status: AssetStatus.AVAILABLE
            }
          });

          existingCodes.add(curCode.toUpperCase());
          if (curSerial) existingSerials.add(curSerial.toUpperCase());
          lineSuccess++;
          results.successCount++;
        } catch (err: any) {
          results.errors.push(`Dòng ${i + 1} (${curCode}): ${err.message || 'Lỗi lưu thiết bị'}`);
        }
      }

      if (lineSuccess === 0) {
        results.skippedCount++;
      }
    }

    if (results.successCount > 0) {
      await createAuditLog({
        action: 'BULK_IMPORT_ASSETS',
        tableName: 'Asset',
        recordId: 'BATCH_IMPORT',
        accountId: req.user?.accountId,
        details: `Nhập kho hàng loạt ${results.successCount} thiết bị từ ${results.totalRows} dòng Excel.`
      });
    }

    return res.status(200).json({
      message: `Đã nạp thành công ${results.successCount} thiết bị vào kho từ ${results.totalRows} dòng Excel.`,
      ...results
    });
  } catch (error: any) {
    console.error('Error in bulk import assets:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi nhập kho hàng loạt thiết bị' });
  }
});

// 5. PUT /api/assets/:id - Sửa thông tin tài sản (IT/HR Only)
router.put('/:id', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { name, category, serialNumber, price, purchaseDate, supplier, status, condition, location, notes } = req.body;

    const existing = await prisma.asset.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) {
      return res.status(404).json({ error: 'Không tìm thấy tài sản để cập nhật.' });
    }

    let parsedPrice: number | undefined;
    if (price !== undefined && price !== '' && price !== null) {
      parsedPrice = Number(price);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ error: 'Giá trị tài sản phải là số không âm hợp lệ.' });
      }
    }

    let parsedPurchaseDate: Date | null | undefined;
    if (purchaseDate !== undefined) {
      if (purchaseDate) {
        parsedPurchaseDate = new Date(purchaseDate);
        if (isNaN(parsedPurchaseDate.getTime())) {
          return res.status(400).json({ error: 'Ngày mua tài sản không hợp lệ.' });
        }
      } else {
        parsedPurchaseDate = null;
      }
    }

    if (category && !Object.values(AssetCategory).includes(category)) {
      return res.status(400).json({ error: 'Chủng loại tài sản không hợp lệ.' });
    }

    let validatedStatus: AssetStatus | undefined;
    if (status !== undefined && status !== existing.status) {
      if (!Object.values(AssetStatus).includes(status)) {
        return res.status(400).json({ error: 'Trạng thái tài sản không hợp lệ.' });
      }
      if (existing.status === AssetStatus.ASSIGNED || status === AssetStatus.ASSIGNED) {
        return res.status(400).json({ error: 'Không thể đổi trực tiếp trạng thái đang bàn giao (ASSIGNED); vui lòng dùng chức năng Bàn giao / Thu hồi.' });
      }
      validatedStatus = status;
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: {
        ...(name && String(name).trim() && { name: String(name).trim() }),
        ...(category && { category }),
        ...(serialNumber !== undefined && { serialNumber: serialNumber ? String(serialNumber).trim() : null }),
        ...(parsedPrice !== undefined && { price: parsedPrice }),
        ...(parsedPurchaseDate !== undefined && { purchaseDate: parsedPurchaseDate }),
        ...(supplier !== undefined && { supplier: supplier ? String(supplier).trim() : null }),
        ...(validatedStatus && { status: validatedStatus }),
        ...(condition !== undefined && { condition: condition ? String(condition).trim() : null }),
        ...(location !== undefined && { location: location ? String(location).trim() : null }),
        ...(notes !== undefined && { notes: notes ? String(notes).trim() : null })
      }
    });

    await createAuditLog({
      action: 'UPDATE_ASSET',
      tableName: 'Asset',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Cập nhật thông tin tài sản [${updated.code}]`
    });

    return res.json(updated);
  } catch (error: any) {
    console.error('Error updating asset:', error);
    return res.status(500).json({ error: error.message });
  }
});

// 6. DELETE /api/assets/:id - Xóa mềm tài sản / Chuyển sang thanh lý (IT/HR Only - Chặn xóa nếu đang được bàn giao)
router.delete('/:id', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: { assignments: { where: { status: AssignmentStatus.ACTIVE } } }
    });

    if (!asset) {
      return res.status(404).json({ error: 'Không tìm thấy tài sản' });
    }

    if (asset.isDeleted) {
      return res.status(400).json({ error: 'Tài sản đã được thanh lý/xóa trước đó.' });
    }
    if (asset.status === AssetStatus.ASSIGNED || (asset.assignments && asset.assignments.length > 0)) {
      return res.status(400).json({ error: 'Tài sản đang được nhân viên sử dụng. Hãy làm thủ tục thu hồi trước khi xóa!' });
    }

    // Xóa mềm: Chuyển cờ isDeleted = true và status = DISPOSED (Thanh lý) để bảo toàn 100% lịch sử kiểm toán
    await prisma.asset.update({
      where: { id },
      data: {
        isDeleted: true,
        status: AssetStatus.DISPOSED
      }
    });

    await createAuditLog({
      action: 'SOFT_DELETE_ASSET',
      tableName: 'Asset',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Chuyển tài sản sang trạng thái Thanh lý (Xóa mềm): [${asset.code}] ${asset.name}`
    });

    return res.json({ message: 'Đã chuyển tài sản sang trạng thái thanh lý và lưu trữ lịch sử thành công.' });
  } catch (error: any) {
    console.error('Error deleting asset:', error);
    return res.status(500).json({ error: error.message });
  }
});

// 7. POST /api/assets/assign - Bàn giao 1 hoặc nhiều tài sản (mọi AssetCategory) dùng chung mã biên bản handoverDocCode
router.post('/assign', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const {
      assetId,
      assetIds,
      employeeId,
      assignedDate,
      conditionOnAssign,
      handoverDocCode,
      notes,
      items,
      handoverPerson,
      handoverPersonRole
    } = req.body;

    if (!employeeId) {
      return res.status(400).json({ error: 'Vui lòng chọn nhân viên nhận bàn giao' });
    }

    // Gom tất cả mã tài sản thực duy nhất từ assetId, assetIds[] và items[] (hỗ trợ mọi chủng loại tài sản)
    const itemMetaMap = new Map<string, { condition?: string; notes?: string }>();
    const orderedAssetIds: string[] = [];
    const registerAssetId = (rawId: any, meta?: { condition?: string; notes?: string }) => {
      if (!rawId) return;
      const cleanId = String(rawId).trim();
      if (!cleanId) return;
      if (!itemMetaMap.has(cleanId)) {
        orderedAssetIds.push(cleanId);
        itemMetaMap.set(cleanId, meta || {});
      } else if (meta) {
        itemMetaMap.set(cleanId, { ...itemMetaMap.get(cleanId), ...meta });
      }
    };

    if (assetId) registerAssetId(assetId);
    if (Array.isArray(assetIds)) {
      for (const aid of assetIds) registerAssetId(aid);
    }
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item?.assetId) {
          registerAssetId(item.assetId, {
            condition: item.condition,
            notes: item.notes
          });
        }
        if (Array.isArray(item?.assetIds)) {
          for (const subId of item.assetIds) {
            registerAssetId(subId, { condition: item.condition, notes: item.notes });
          }
        }
      }
    }

    if (orderedAssetIds.length === 0) {
      return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 tài sản hợp lệ trong kho để bàn giao.' });
    }

    // Kiểm tra nhân viên còn đang làm việc
    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        department: { select: { name: true } },
        position: { select: { title: true } }
      }
    });
    if (!emp) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin nhân viên nhận bàn giao' });
    }
    if (emp.status === 'RESIGNED') {
      return res.status(400).json({ error: 'Không thể bàn giao tài sản cho nhân sự đã thôi việc (RESIGNED)!' });
    }

    const vnYear = getVnNowParts().year;
    const docCode = handoverDocCode ? String(handoverDocCode).trim() : `${Math.floor(1000 + Math.random() * 9000)}/${vnYear}/BBBG-LLA`;
    const assignDateObj = assignedDate ? new Date(assignedDate) : new Date();
    if (isNaN(assignDateObj.getTime())) {
      return res.status(400).json({ error: 'Ngày bàn giao không hợp lệ.' });
    }

    const cleanHandoverPerson = handoverPerson ? String(handoverPerson).trim() : 'Đỗ Thị Nguyệt';
    const cleanHandoverRole = handoverPersonRole ? String(handoverPersonRole).trim() : 'Hành chính - Kế toán';
    const baseNote = notes ? String(notes).trim() : null;

    // Tạo đúng 1 bản ghi AssetAssignment cho mỗi thiết bị thật (dùng chung handoverDocCode, không nhân dòng giả)
    const createdAssignments = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const targetAssetId of orderedAssetIds) {
        const assetRecord = await tx.asset.findUnique({ where: { id: targetAssetId } });
        if (!assetRecord || assetRecord.isDeleted) {
          throw new Error(`Tài sản (${targetAssetId}) không tồn tại hoặc đã bị thanh lý.`);
        }
        const claimed = await tx.asset.updateMany({
          where: { id: targetAssetId, status: AssetStatus.AVAILABLE, isDeleted: false },
          data: { status: AssetStatus.ASSIGNED }
        });
        if (claimed.count !== 1) {
          throw new Error(`Tài sản [${assetRecord.code}] không ở trạng thái sẵn sàng (AVAILABLE), không thể bàn giao.`);
        }

        const meta = itemMetaMap.get(targetAssetId);
        const rowNote = baseNote || (meta?.notes ? String(meta.notes).trim() : null);

        const created = await tx.assetAssignment.create({
          data: {
            assetId: targetAssetId,
            employeeId,
            assignedDate: assignDateObj,
            conditionOnAssign: meta?.condition || conditionOnAssign || assetRecord.condition || 'Thiết bị hoạt động bình thường, đầy đủ phụ kiện',
            handoverDocCode: docCode,
            notes: rowNote,
            status: AssignmentStatus.ACTIVE,
            handoverPerson: cleanHandoverPerson,
            handoverPersonRole: cleanHandoverRole
          },
          include: {
            asset: true,
            employee: {
              select: {
                id: true,
                code: true,
                fullName: true,
                department: { select: { name: true } },
                position: { select: { title: true } }
              }
            }
          }
        });
        results.push(created);
      }
      return results;
    });

    const primaryAssignment = createdAssignments[0];

    await createAuditLog({
      action: 'ASSIGN_ASSET',
      tableName: 'AssetAssignment',
      recordId: primaryAssignment.id,
      accountId: req.user?.accountId,
      details: `Lập Biên bản bàn giao ${createdAssignments.length} thiết bị [${docCode}] cho nhân viên [${emp.fullName}]`
    });

    return res.status(201).json({
      ...primaryAssignment,
      assignedCount: createdAssignments.length,
      assignments: createdAssignments
    });
  } catch (error: any) {
    console.error('Error assigning asset:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi bàn giao tài sản' });
  }
});

// 7.5 POST /api/assets/assignments/batch-return - Thu hồi trọn bộ thiết bị theo nhân viên (Biểu mẫu BM-02, IT/HR Only)
router.post('/assignments/batch-return', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { 
      employeeId, 
      assetIds, 
      returnedDate, 
      conditionOnReturn, 
      notes, 
      compensationAmount,
      compensationReason,
      handoverPerson,
      handoverPersonRole
    } = req.body;

    if (!employeeId) {
      return res.status(400).json({ error: 'Vui lòng chọn nhân viên cần thu hồi tài sản.' });
    }

    const emp = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, fullName: true, code: true, department: { select: { name: true } }, position: { select: { title: true } } }
    });
    if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

    let whereAsset: any = { status: AssetStatus.ASSIGNED, isDeleted: false };
    if (Array.isArray(assetIds) && assetIds.length > 0) {
      whereAsset.id = { in: assetIds };
    }

    const [assignedAssets, activeCombosForEmp] = await Promise.all([
      prisma.asset.findMany({
        where: whereAsset,
        include: {
          assignments: {
            where: { employeeId, status: AssignmentStatus.ACTIVE },
            take: 1
          }
        }
      }),
      prisma.assetAssignment.findMany({
        where: { employeeId, status: AssignmentStatus.ACTIVE, itemsJson: { not: null } }
      })
    ]);

    // Hỗ trợ cả tài sản gán trực tiếp lẫn bản ghi combo cũ (assetId: null, lưu qua itemsJson)
    for (const a of assignedAssets) {
      if (!a.assignments || a.assignments.length === 0) {
        const matchedCombo = activeCombosForEmp.find(cb => doesComboContainAsset(cb.itemsJson, a));
        if (matchedCombo) {
          (a as any).assignments = [matchedCombo];
        }
      }
    }

    const activeAssetsForEmp = assignedAssets.filter(a => a.assignments && a.assignments.length > 0);
    if (activeAssetsForEmp.length === 0) {
      return res.status(400).json({ error: 'Nhân viên này hiện không giữ tài sản nào đang hoạt động để thu hồi.' });
    }

    const retDate = returnedDate ? new Date(returnedDate) : new Date();
    if (isNaN(retDate.getTime())) {
      return res.status(400).json({ error: 'Ngày thu hồi không hợp lệ.' });
    }
    const retDateKey = getVnNowParts(retDate).dateStr;
    for (const a of activeAssetsForEmp) {
      const activeAsg = a.assignments?.[0];
      if (activeAsg?.assignedDate) {
        const assignDateKey = getVnNowParts(new Date(activeAsg.assignedDate)).dateStr;
        if (retDateKey < assignDateKey) {
          return res.status(400).json({
            error: `Ngày thu hồi (${retDateKey}) không được nhỏ hơn ngày bàn giao (${assignDateKey}) của thiết bị [${a.code}].`
          });
        }
      }
    }
    const parsedComp = compensationAmount !== undefined && compensationAmount !== '' && compensationAmount !== null
      ? Number(compensationAmount)
      : 0;
    if (!Number.isFinite(parsedComp) || parsedComp < 0) {
      return res.status(400).json({ error: 'Số tiền bồi thường không hợp lệ.' });
    }

    const cond = conditionOnReturn || 'Thiết bị hoàn trả đầy đủ phụ kiện, hoạt động bình thường';
    const targetAssetIds = activeAssetsForEmp.map(a => a.id);
    const targetAssetIdSet = new Set(targetAssetIds);
    const docCode = `${Math.floor(1000 + Math.random() * 9000)}/${getVnNowParts().year}/BBTH-LLA`;

    await prisma.$transaction(async (tx) => {
      // 1. Cập nhật các tài sản về AVAILABLE
      await tx.asset.updateMany({
        where: { id: { in: targetAssetIds } },
        data: {
          status: AssetStatus.AVAILABLE,
          condition: cond
        }
      });

      // 2. Cập nhật các Assignment cũ về RETURNED (chỉ ghi compensationAmount lên 1 dòng đầu tiên, không nhân bội)
      let compApplied = false;
      for (const aid of targetAssetIds) {
        const applyComp = !compApplied && parsedComp > 0 ? parsedComp : 0;
        const upd = await tx.assetAssignment.updateMany({
          where: {
            assetId: aid,
            employeeId,
            status: AssignmentStatus.ACTIVE
          },
          data: {
            status: AssignmentStatus.RETURNED,
            returnedDate: retDate,
            conditionOnReturn: cond,
            compensationAmount: applyComp,
            compensationReason: applyComp > 0 && compensationReason ? String(compensationReason).trim() : null,
            notes: notes ? `Thu hồi trọn bộ: ${notes}` : 'Thu hồi trọn bộ'
          }
        });
        if (upd.count > 0 && applyComp > 0) compApplied = true;
      }

      // 3. Đóng các biên bản Combo cha (assetId: null) đang ACTIVE thuộc nhân sự này CHỈ KHI toàn bộ item đã được thu hồi
      const comboParentAssignments = await tx.assetAssignment.findMany({
        where: { employeeId, status: AssignmentStatus.ACTIVE, assetId: null, itemsJson: { not: null } }
      });
      if (comboParentAssignments.length > 0) {
        const remainingAssignedAssets = await tx.asset.findMany({
          where: { status: AssetStatus.ASSIGNED, isDeleted: false },
          select: { id: true, code: true, serialNumber: true }
        });
        for (const cb of comboParentAssignments) {
          try {
            const parsed = JSON.parse(cb.itemsJson || '[]');
            const cbIds: string[] = [];
            if (Array.isArray(parsed)) {
              for (const it of parsed) {
                if (it?.assetId) cbIds.push(it.assetId);
                if (Array.isArray(it?.assetIds)) cbIds.push(...it.assetIds);
              }
            }
            const uniqueCbIds = Array.from(new Set(cbIds));
            const stillHasAssignedAsset = remainingAssignedAssets.some(rem => doesComboContainAsset(cb.itemsJson, rem));
            let allReturned = !stillHasAssignedAsset;
            if (allReturned && uniqueCbIds.length > 0) {
              const remainingActiveCount = await tx.assetAssignment.count({
                where: { employeeId, assetId: { in: uniqueCbIds }, status: AssignmentStatus.ACTIVE }
              });
              allReturned = remainingActiveCount === 0;
            }
            if (allReturned) {
              const applyComp = !compApplied && parsedComp > 0 ? parsedComp : 0;
              if (applyComp > 0) compApplied = true;
              await tx.assetAssignment.update({
                where: { id: cb.id },
                data: {
                  status: AssignmentStatus.RETURNED,
                  returnedDate: retDate,
                  conditionOnReturn: cond,
                  compensationAmount: applyComp,
                  compensationReason: applyComp > 0 && compensationReason ? String(compensationReason).trim() : null,
                  notes: notes ? `Thu hồi trọn bộ: ${notes}` : 'Thu hồi trọn bộ'
                }
              });
            }
          } catch (e) {}
        }
      }
    });

    await createAuditLog({
      action: 'RETURN_ASSET_BATCH',
      tableName: 'AssetAssignment',
      recordId: docCode,
      accountId: req.user?.accountId,
      details: `Thu hồi trọn bộ ${targetAssetIds.length} thiết bị từ nhân viên [${emp.fullName}] (Biên bản ${docCode})`
    });

    const bm02Data = {
      handoverDocCode: docCode,
      returnedDate: retDate,
      employee: emp,
      conditionOnReturn: cond,
      notes,
      handoverPerson: handoverPerson || 'Đỗ Thị Nguyệt',
      handoverPersonRole: handoverPersonRole || 'Hành chính - Kế toán',
      items: activeAssetsForEmp.map(a => ({
        name: a.name,
        code: a.code,
        serial: a.serialNumber || a.code,
        quantity: 1,
        condition: cond
      })),
      compensationAmount: parsedComp,
      compensationReason: compensationReason || null
    };

    return res.json({
      message: `Đã thu hồi thành công ${targetAssetIds.length} thiết bị về kho.`,
      bm02Data
    });
  } catch (error: any) {
    console.error('Error in batch return:', error);
    return res.status(500).json({ error: error.message || 'Lỗi khi thu hồi thiết bị' });
  }
});

// 8. POST /api/assets/:id/maintenance-complete - Hoàn tất bảo trì 1-chạm (Đưa thiết bị về kho AVAILABLE)
router.post('/:id/maintenance-complete', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { condition, maintenanceCost, notes } = req.body;

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) {
      return res.status(404).json({ error: 'Không tìm thấy tài sản.' });
    }

    if (asset.status !== AssetStatus.MAINTENANCE) {
      return res.status(400).json({ error: 'Chỉ có thể hoàn tất bảo trì cho thiết bị đang ở trạng thái MAINTENANCE.' });
    }

    const parsedMaintCost =
      maintenanceCost !== undefined && maintenanceCost !== '' && maintenanceCost !== null
        ? Number(maintenanceCost)
        : 0;
    if (!Number.isFinite(parsedMaintCost) || parsedMaintCost < 0) {
      return res.status(400).json({ error: 'Chi phí bảo trì phải là số không âm (>= 0).' });
    }

    const updated = await prisma.asset.update({
      where: { id },
      data: {
        status: AssetStatus.AVAILABLE,
        condition: condition || 'Đã bảo trì / sửa chữa hoàn tất, hoạt động tốt 100%',
        notes: notes
          ? `${asset.notes ? asset.notes + ' | ' : ''}Bảo trì (${new Date().toLocaleDateString('vi-VN')}): ${notes}${parsedMaintCost > 0 ? ` - Chi phí: ${parsedMaintCost.toLocaleString('vi-VN')} đ` : ''}`
          : (parsedMaintCost > 0 ? `${asset.notes ? asset.notes + ' | ' : ''}Chi phí bảo trì: ${parsedMaintCost.toLocaleString('vi-VN')} đ` : asset.notes)
      }
    });

    await createAuditLog({
      action: 'MAINTENANCE_COMPLETE',
      tableName: 'Asset',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Hoàn tất bảo trì tài sản [${asset.code}] ${asset.name}. Đã chuyển về kho AVAILABLE.`
    });

    return res.json({ message: 'Hoàn tất bảo trì và đã đưa thiết bị về kho.', asset: updated });
  } catch (error: any) {
    console.error('Error completing maintenance:', error);
    return res.status(500).json({ error: error.message });
  }
});

// 10. POST /api/assets/:id/maintenance - Báo hỏng / Chuyển 1 cá thể thiết bị sang bảo trì (từ ma trận sản phẩm)
router.post('/:id/maintenance', itOrHrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { issueDescription, condition } = req.body;

    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset || asset.isDeleted) {
      return res.status(404).json({ error: 'Không tìm thấy tài sản.' });
    }
    if (asset.status === AssetStatus.DISPOSED || (asset.status as string) === 'LOST') {
      return res.status(400).json({ error: 'Không thể báo hỏng/bảo trì tài sản đã thanh lý hoặc đã mất.' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextAsset = await tx.asset.update({
        where: { id },
        data: {
          status: AssetStatus.MAINTENANCE,
          condition: condition || 'Cần sửa chữa / bảo hành',
          notes: issueDescription 
            ? `${asset.notes ? asset.notes + ' | ' : ''}Báo hỏng (${new Date().toLocaleDateString('vi-VN')}): ${issueDescription}` 
            : asset.notes
        }
      });

      await tx.assetAssignment.updateMany({
        where: { assetId: id, status: AssignmentStatus.ACTIVE },
        data: {
          status: AssignmentStatus.DAMAGED,
          conditionOnReturn: condition || issueDescription || 'Báo hỏng trong quá trình sử dụng',
          returnedDate: new Date()
        }
      });

      return nextAsset;
    });

    await createAuditLog({
      action: 'SEND_TO_MAINTENANCE',
      tableName: 'Asset',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Chuyển thiết bị [${asset.code}] sang trạng thái bảo trì/sửa chữa: ${issueDescription || 'Báo hỏng'}`
    });

    return res.json({ message: 'Đã chuyển thiết bị sang trạng thái bảo trì thành công.', asset: updated });
  } catch (error: any) {
    console.error('Error sending asset to maintenance:', error);
    return res.status(500).json({ error: error.message });
  }
});

export default router;
