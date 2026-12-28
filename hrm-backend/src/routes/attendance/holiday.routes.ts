import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { parseCalendarDateToUtc } from '../../utils/date';
import { isPayrollPeriodLocked } from './leave.routes';

const router = Router();

// Áp dụng xác thực cho toàn bộ phân hệ Ngày lễ
router.use(authenticateToken);

const hrOnly = adminOnly;

// 1. Lấy danh sách ngày lễ (Toàn bộ nhân viên xem được để theo dõi lịch nghỉ)
router.get('/', async (req: Request, res: Response) => {
  try {
    const holidays = await prisma.holiday.findMany({
      orderBy: { date: 'asc' }
    });
    res.json(holidays);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi lấy danh sách ngày lễ' });
  }
});

// 2. Thêm ngày lễ (Chỉ HR / Admin)
router.post('/', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { name, date } = req.body;
    if (!name?.trim() || !date) {
      return res.status(400).json({ error: 'Tên ngày lễ và ngày áp dụng không được để trống.' });
    }

    const parsedDate = parseCalendarDateToUtc(date);
    if (!parsedDate) {
      return res.status(400).json({ error: 'Định dạng ngày áp dụng không hợp lệ.' });
    }
    const holidayDate = parsedDate.utcDate;

    if (await isPayrollPeriodLocked(holidayDate, holidayDate)) {
      return res.status(403).json({
        error: 'Kỳ công/lương của tháng này đã KHÓA SỔ (LOCKED). Không thể thêm mới ngày nghỉ lễ vào kỳ đã quyết toán!'
      });
    }

    const nextUtc = new Date(holidayDate.getTime() + 86400000);
    const existing = await prisma.holiday.findFirst({
      where: { date: { gte: holidayDate, lt: nextUtc } }
    });
    if (existing) {
      return res.status(400).json({ error: `Đã tồn tại ngày nghỉ lễ "${existing.name}" vào ngày ${parsedDate.dateStr}.` });
    }

    const holiday = await prisma.holiday.create({
      data: { name: name.trim(), date: holidayDate }
    });

    await createAuditLog({
      action: 'CREATE_HOLIDAY',
      tableName: 'Holiday',
      recordId: holiday.id,
      accountId: req.user?.accountId,
      details: `Khai báo ngày nghỉ lễ "${holiday.name}" ngày ${parsedDate.dateStr} (Điều 112 BLLĐ 2019)`
    });

    return res.status(201).json(holiday);
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return res.status(400).json({ error: 'Ngày nghỉ lễ này đã tồn tại trong hệ thống.' });
    }
    return res.status(400).json({ error: 'Lỗi thêm ngày lễ' });
  }
});

// 3. Xóa ngày lễ (Chỉ HR / Admin)
router.delete('/:id', hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const holiday = await prisma.holiday.findUnique({ where: { id } });
    if (!holiday) {
      return res.status(404).json({ error: 'Không tìm thấy ngày lễ để xóa.' });
    }

    if (await isPayrollPeriodLocked(holiday.date, holiday.date)) {
      return res.status(403).json({
        error: 'Kỳ công/lương của tháng này đã KHÓA SỔ (LOCKED). Không thể xóa ngày nghỉ lễ thuộc kỳ đã quyết toán!'
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.holiday.delete({ where: { id } });
      // Thu hồi các bản ghi Attendance HOLIDAY tự động (chưa có check-in/check-out thực tế) trong ngày lễ vừa xóa
      const nextUtc = new Date(holiday.date.getTime() + 86400000);
      await tx.attendance.deleteMany({
        where: {
          status: 'HOLIDAY',
          checkIn: null,
          checkOut: null,
          date: { gte: holiday.date, lt: nextUtc }
        }
      });
    });

    await createAuditLog({
      action: 'DELETE_HOLIDAY',
      tableName: 'Holiday',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Xóa ngày nghỉ lễ "${holiday.name}"`
    });

    return res.json({ message: 'Xóa thành công' });
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi xóa ngày lễ' });
  }
});

export default router;
