import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_hrm_2026';

// 1. POST: Đăng nhập cấp Token (Tách biệt chặt Cổng Quản trị & Cổng Nhân viên)
router.post('/login', async (req: Request, res: Response): Promise<any> => {
  try {
    const { username, password, portal } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập tài khoản và mật khẩu' });
    }

    // 1. Tìm Account theo username
    const account = await prisma.account.findUnique({
      where: { username },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } }
        },
        employee: {
          select: { id: true, fullName: true, code: true, departmentId: true, positionId: true }
        }
      }
    });

    if (!account) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại' });
    }

    if (!account.isActive) {
      return res.status(403).json({ error: 'Tài khoản đã bị vô hiệu hóa hoặc bị khóa' });
    }

    // 2. So sánh mật khẩu an toàn
    let isMatch = false;
    if (account.password.startsWith('$2b$') || account.password.startsWith('$2a$')) {
      isMatch = await bcrypt.compare(password, account.password);
    } else {
      // Legacy plaintext check (nếu seed ban đầu chưa kịp hash)
      isMatch = password === account.password;
    }
    
    if (!isMatch) {
      return res.status(401).json({ error: 'Mật khẩu không chính xác' });
    }

    // 2.1 Kiểm tra đúng cổng đăng nhập (Tách biệt tuyệt đối Admin và Employee)
    const normalizedPortal = String(portal || '').toUpperCase();
    const roleName = String(account.role.name || '').toUpperCase();

    if (normalizedPortal === 'EMPLOYEE') {
      if (roleName !== 'EMPLOYEE' || !account.employeeId) {
        return res.status(403).json({
          error: 'Tài khoản Quản trị viên không thể đăng nhập tại Cổng Nhân viên. Vui lòng sử dụng Cổng Quản trị (/admin).'
        });
      }
    } else if (normalizedPortal === 'ADMIN') {
      if (roleName === 'EMPLOYEE') {
        return res.status(403).json({
          error: 'Tài khoản Nhân viên không có quyền truy cập Cổng Quản trị. Vui lòng đăng nhập tại Cổng Nhân sự (/employee/login).'
        });
      }
    }

    // 3. Tạo Payload cho JWT
    const payload = {
      accountId: account.id,
      employeeId: account.employeeId,
      username: account.username,
      role: account.role.name,
      mustChangePassword: Boolean(account.mustChangePassword),
      permissions: account.role.permissions.map((p: any) => p.permission.action)
    };

    // 4. Ký Token (hết hạn sau 24h)
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });

    await createAuditLog({
      action: 'LOGIN_SUCCESS',
      tableName: 'Account',
      recordId: account.id,
      accountId: account.id,
      details: `Đăng nhập thành công vào hệ thống với vai trò ${account.role.name}`
    });

    return res.json({
      message: 'Đăng nhập thành công',
      token,
      mustChangePassword: Boolean(account.mustChangePassword),
      user: {
        accountId: account.id,
        employeeId: account.employeeId,
        username: account.username,
        role: account.role.name,
        fullName: account.employee?.fullName,
        employeeCode: account.employee?.code,
        mustChangePassword: Boolean(account.mustChangePassword),
        permissions: payload.permissions
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập' });
  }
});

// 2. GET: Lấy thông tin tài khoản hiện tại (Me / Profile)
router.get('/me', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const account = await prisma.account.findUnique({
      where: { id: req.user?.accountId },
      include: {
        role: {
          include: { permissions: { include: { permission: true } } }
        },
        employee: {
          include: {
            department: true,
            position: true
          }
        }
      }
    });

    if (!account) {
      return res.status(404).json({ error: 'Không tìm thấy thông tin tài khoản' });
    }

    return res.json({
      accountId: account.id,
      username: account.username,
      role: account.role.name,
      isActive: account.isActive,
      mustChangePassword: Boolean(account.mustChangePassword),
      employee: account.employee,
      permissions: account.role.permissions.map(p => p.permission.action)
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin người dùng hiện tại' });
  }
});

// 3. POST: Đổi mật khẩu tài khoản hiện tại
router.post('/change-password', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Vui lòng cung cấp mật khẩu hiện tại và mật khẩu mới' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự' });
    }

    const account = await prisma.account.findUnique({
      where: { id: req.user?.accountId }
    });

    if (!account) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    }

    let isMatch = false;
    if (account.password.startsWith('$2b$') || account.password.startsWith('$2a$')) {
      isMatch = await bcrypt.compare(currentPassword, account.password);
    } else {
      isMatch = currentPassword === account.password;
    }

    if (!isMatch) {
      return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.account.update({
      where: { id: account.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false
      }
    });

    await createAuditLog({
      action: 'CHANGE_PASSWORD',
      tableName: 'Account',
      recordId: account.id,
      accountId: account.id,
      details: 'Người dùng đã thay đổi mật khẩu tài khoản thành công'
    });

    return res.json({ message: 'Đổi mật khẩu thành công' });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi đổi mật khẩu' });
  }
});

// 4. POST: Đặt lại mật khẩu lần đầu (khi tài khoản vừa cấp hoặc reset mật khẩu tạm)
router.post('/first-time-change-password', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).trim().length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
    }

    if (String(newPassword).trim() === '123456') {
      return res.status(400).json({ error: 'Vui lòng không sử dụng lại mật khẩu mặc định (123456) để đảm bảo an toàn.' });
    }

    const account = await prisma.account.findUnique({
      where: { id: req.user?.accountId }
    });
    if (!account) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }

    const hashedPassword = await bcrypt.hash(String(newPassword).trim(), 10);
    await prisma.account.update({
      where: { id: account.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false
      }
    });

    await createAuditLog({
      action: 'FIRST_LOGIN_CHANGE_PASSWORD',
      tableName: 'Account',
      recordId: account.id,
      accountId: account.id,
      details: `Nhân viên ${account.username} đã hoàn tất thiết lập mật khẩu mới lần đầu khi đăng nhập.`
    });

    return res.json({
      message: 'Thiết lập mật khẩu mới thành công! Chào mừng bạn đến với Cổng nhân sự.',
      mustChangePassword: false
    });
  } catch (error) {
    console.error('Error in first-time password setup:', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi thiết lập mật khẩu mới.' });
  }
});

// Xuất lại authenticateToken chuẩn từ middleware
export { authenticateToken } from '../../middlewares/auth.middleware';

export default router;
