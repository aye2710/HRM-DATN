import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../db';
import { authenticateToken, isAdminRole } from '../../middlewares/auth.middleware';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware';
import { createAuditLog } from '../../utils/audit';
import { getJwtSecret } from '../../utils/jwt';

const router = Router();
const JWT_SECRET = getJwtSecret();

const loginRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyPrefix: 'internal-login',
  message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau vài phút.'
});

// 1. POST: Đăng nhập cấp Token (Tách biệt chặt Cổng Quản trị & Cổng Nhân viên)
router.post('/login', loginRateLimiter, async (req: Request, res: Response): Promise<any> => {
  try {
    const { username, password, portal } = req.body;
    const cleanUsername = typeof username === 'string' ? username.trim() : '';

    if (!cleanUsername || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập tài khoản và mật khẩu hợp lệ' });
    }

    const normalizedPortal = String(portal || '').trim().toUpperCase();
    if (normalizedPortal !== 'EMPLOYEE' && normalizedPortal !== 'ADMIN') {
      return res.status(400).json({ error: 'Thiếu hoặc sai thông tin cổng đăng nhập (portal).' });
    }

    // 1. Tìm Account theo username
    const account = await prisma.account.findUnique({
      where: { username: cleanUsername },
      include: {
        role: true,
        employee: {
          select: { id: true, fullName: true, code: true, status: true, departmentId: true, positionId: true }
        }
      }
    });

    if (!account) {
      await createAuditLog({
        action: 'LOGIN_FAILED',
        tableName: 'Account',
        recordId: cleanUsername,
        accountId: 'SYSTEM',
        details: `Đăng nhập thất bại: Không tìm thấy tài khoản "${cleanUsername}".`
      });
      return res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác' });
    }

    if (!account.isActive || account.employee?.status === 'RESIGNED') {
      await createAuditLog({
        action: 'LOGIN_BLOCKED',
        tableName: 'Account',
        recordId: account.id,
        accountId: account.id,
        details: `Từ chối đăng nhập do tài khoản "${account.username}" đã bị khóa hoặc nhân sự đã nghỉ việc.`
      });
      return res.status(403).json({ error: 'Tài khoản đã bị vô hiệu hóa hoặc nhân sự đã hoàn tất thôi việc.' });
    }

    // 2. So sánh mật khẩu bằng bcrypt (đã gỡ nhánh plaintext kém an toàn)
    const isMatch = (account.password.startsWith('$2b$') || account.password.startsWith('$2a$'))
      ? await bcrypt.compare(password, account.password)
      : false;
    
    if (!isMatch) {
      await createAuditLog({
        action: 'LOGIN_FAILED',
        tableName: 'Account',
        recordId: account.id,
        accountId: account.id,
        details: `Đăng nhập thất bại: Sai mật khẩu cho tài khoản "${account.username}".`
      });
      return res.status(401).json({ error: 'Tài khoản hoặc mật khẩu không chính xác' });
    }

    // 2.1 Kiểm tra đúng cổng đăng nhập (Tách biệt tuyệt đối Admin và Employee)
    const roleName = String(account.role.name || '').toUpperCase();

    if (normalizedPortal === 'EMPLOYEE') {
      if (roleName !== 'EMPLOYEE' || !account.employeeId) {
        await createAuditLog({
          action: 'LOGIN_BLOCKED',
          tableName: 'Account',
          recordId: account.id,
          accountId: account.id,
          details: `Từ chối đăng nhập sai cổng: Tài khoản "${account.username}" (${roleName}) thử vào Cổng Nhân viên.`
        });
        return res.status(403).json({
          error: 'Tài khoản Quản trị viên không thể đăng nhập tại Cổng Nhân viên. Vui lòng sử dụng Cổng Quản trị (/admin).'
        });
      }
    } else if (normalizedPortal === 'ADMIN') {
      if (!isAdminRole(roleName)) {
        await createAuditLog({
          action: 'LOGIN_BLOCKED',
          tableName: 'Account',
          recordId: account.id,
          accountId: account.id,
          details: `Từ chối đăng nhập sai cổng: Tài khoản "${account.username}" (${roleName}) thử vào Cổng Quản trị.`
        });
        return res.status(403).json({
          error: 'Chỉ tài khoản Quản trị viên (ADMIN) mới được phép truy cập Cổng Quản trị.'
        });
      }
    }

    // 3. Tạo Payload cho JWT
    const payload = {
      tokenType: 'INTERNAL',
      accountId: account.id,
      employeeId: account.employeeId,
      username: account.username,
      role: account.role.name,
      tokenVersion: account.tokenVersion,
      mustChangePassword: Boolean(account.mustChangePassword)
    };

    // 4. Ký Token (hết hạn sau 24h)
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '24h', algorithm: 'HS256' });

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
        mustChangePassword: Boolean(account.mustChangePassword)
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
        role: true,
        employee: {
          include: {
            department: true,
            position: true
          }
        }
      }
    });

    if (!account || !account.isActive) {
      return res.status(403).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa' });
    }

    return res.json({
      accountId: account.id,
      username: account.username,
      role: account.role.name,
      isActive: account.isActive,
      mustChangePassword: Boolean(account.mustChangePassword),
      employee: account.employee
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy thông tin người dùng hiện tại' });
  }
});

// 3. POST: Đổi mật khẩu tài khoản hiện tại
router.post('/change-password', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Vui lòng cung cấp mật khẩu hiện tại và mật khẩu mới hợp lệ' });
    }

    if (newPassword.trim().length === 0 || newPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự và không được toàn khoảng trắng' });
    }
    if (newPassword !== newPassword.trim()) {
      return res.status(400).json({ error: 'Mật khẩu mới không được chứa khoảng trắng ở đầu hoặc cuối' });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ error: 'Mật khẩu mới không được trùng với mật khẩu hiện tại' });
    }
    const cleanNewPassword = newPassword;

    const account = await prisma.account.findUnique({
      where: { id: req.user?.accountId },
      include: {
        role: true
      }
    });

    if (!account || !account.isActive) {
      return res.status(403).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa' });
    }

    const isMatch = (account.password.startsWith('$2b$') || account.password.startsWith('$2a$'))
      ? await bcrypt.compare(currentPassword, account.password)
      : false;

    if (!isMatch) {
      return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác' });
    }

    const hashedPassword = await bcrypt.hash(cleanNewPassword, 10);
    const updatedAcc = await prisma.account.update({
      where: { id: account.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        tokenVersion: { increment: 1 }
      }
    });

    await createAuditLog({
      action: 'CHANGE_PASSWORD',
      tableName: 'Account',
      recordId: account.id,
      accountId: account.id,
      details: 'Người dùng đã thay đổi mật khẩu tài khoản thành công (đã thu hồi toàn bộ phiên cũ)'
    });

    const refreshedToken = jwt.sign(
      {
        tokenType: 'INTERNAL',
        accountId: account.id,
        employeeId: account.employeeId,
        username: account.username,
        role: account.role.name,
        tokenVersion: updatedAcc.tokenVersion,
        mustChangePassword: false
      },
      JWT_SECRET,
      { expiresIn: '24h', algorithm: 'HS256' }
    );

    return res.json({ message: 'Đổi mật khẩu thành công', token: refreshedToken });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi đổi mật khẩu' });
  }
});

// 4. POST: Đặt lại mật khẩu lần đầu (khi tài khoản vừa cấp hoặc reset mật khẩu tạm)
router.post('/first-time-change-password', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { newPassword } = req.body;
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6 || newPassword !== newPassword.trim()) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự và không chứa khoảng trắng đầu/cuối.' });
    }

    if (newPassword === '123456') {
      return res.status(400).json({ error: 'Vui lòng không sử dụng lại mật khẩu mặc định (123456) để đảm bảo an toàn.' });
    }

    const account = await prisma.account.findUnique({
      where: { id: req.user?.accountId },
      include: {
        role: true
      }
    });
    if (!account || !account.isActive) {
      return res.status(403).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' });
    }
    if (!account.mustChangePassword) {
      return res.status(400).json({ error: 'Tài khoản không ở trạng thái bắt buộc đổi mật khẩu lần đầu. Vui lòng sử dụng chức năng Đổi mật khẩu chuẩn.' });
    }

    const isSameAsTemp = (account.password.startsWith('$2b$') || account.password.startsWith('$2a$'))
      ? await bcrypt.compare(newPassword, account.password)
      : false;
    if (isSameAsTemp) {
      return res.status(400).json({ error: 'Mật khẩu mới phải khác mật khẩu tạm hiện tại.' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const updatedAcc = await prisma.account.update({
      where: { id: account.id },
      data: {
        password: hashedPassword,
        mustChangePassword: false,
        tokenVersion: { increment: 1 }
      }
    });

    await createAuditLog({
      action: 'FIRST_LOGIN_CHANGE_PASSWORD',
      tableName: 'Account',
      recordId: account.id,
      accountId: account.id,
      details: `Nhân viên ${account.username} đã hoàn tất thiết lập mật khẩu mới lần đầu khi đăng nhập.`
    });

    const refreshedPayload = {
      tokenType: 'INTERNAL',
      accountId: account.id,
      employeeId: account.employeeId,
      username: account.username,
      role: account.role.name,
      tokenVersion: updatedAcc.tokenVersion,
      mustChangePassword: false
    };
    const refreshedToken = jwt.sign(refreshedPayload, JWT_SECRET, { expiresIn: '24h', algorithm: 'HS256' });

    return res.json({
      message: 'Thiết lập mật khẩu mới thành công! Chào mừng bạn đến với Cổng nhân sự.',
      mustChangePassword: false,
      token: refreshedToken
    });
  } catch (error) {
    console.error('Error in first-time password setup:', error);
    return res.status(500).json({ error: 'Lỗi máy chủ khi thiết lập mật khẩu mới.' });
  }
});

// Xuất lại authenticateToken chuẩn từ middleware
export { authenticateToken } from '../../middlewares/auth.middleware';

export default router;
