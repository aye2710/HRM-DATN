import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';
import { getJwtSecret } from '../utils/jwt';

const JWT_SECRET = getJwtSecret();

export interface AuthenticatedRequest extends Express.Request {
  user?: {
    accountId: string;
    employeeId: string | null;
    username: string;
    role: string;
  };
}

export const isAdminRole = (role?: string | null): boolean => {
  const normalized = String(role || '').trim().toUpperCase();
  return normalized === 'ADMIN' || normalized === 'SUPER_ADMIN';
};

// Middleware xác thực JWT Token cho tài khoản nội bộ (Admin, HR, Manager, Employee)
export const authenticateToken = async (req: any, res: Response, next: NextFunction): Promise<any> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để truy cập hệ thống.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }) as any;

    if (
      !decoded ||
      !decoded.accountId ||
      String(decoded.role || '').toUpperCase() === 'CANDIDATE' ||
      decoded.purpose === 'MAGIC_RESPONSE' ||
      (decoded.tokenType && decoded.tokenType !== 'INTERNAL')
    ) {
      return res.status(403).json({ error: 'Token không hợp lệ cho tài khoản nội bộ.' });
    }

    const account = await prisma.account.findUnique({
      where: { id: String(decoded.accountId) },
      select: {
        id: true,
        username: true,
        isActive: true,
        mustChangePassword: true,
        tokenVersion: true,
        employeeId: true,
        employee: { select: { status: true } },
        role: {
          select: {
            name: true
          }
        }
      }
    });

    if (!account || !account.isActive) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' });
    }
    if (typeof decoded.tokenVersion !== 'number' || decoded.tokenVersion !== account.tokenVersion) {
      return res.status(401).json({ error: 'Phiên đăng nhập đã hết hiệu lực do mật khẩu vừa được thay đổi. Vui lòng đăng nhập lại.' });
    }
    if (account.employee?.status === 'RESIGNED') {
      return res.status(403).json({ error: 'Nhân sự đã hoàn tất thôi việc (RESIGNED), tài khoản không còn quyền truy cập.' });
    }
    if (account.mustChangePassword) {
      const fullPath = `${req.baseUrl || ''}${req.path || ''}`.toLowerCase();
      const allowedWhileMustChange =
        fullPath.includes('/auth/first-time-change-password') ||
        fullPath.includes('/auth/change-password') ||
        fullPath.includes('/auth/me');
      if (!allowedWhileMustChange) {
        return res.status(403).json({
          code: 'MUST_CHANGE_PASSWORD',
          error: 'Tài khoản đang ở trạng thái bắt buộc đổi mật khẩu lần đầu trước khi sử dụng hệ thống.'
        });
      }
    }

    req.user = {
      ...decoded,
      accountId: account.id,
      employeeId: account.employeeId,
      username: account.username,
      role: account.role?.name || decoded.role
    };

    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
  }
};

// Middleware kiểm tra Role
export const requireRole = (...allowedRoles: string[]) => {
  const normalizedAllowed = allowedRoles.map(r => r.toUpperCase());
  return (req: any, res: Response, next: NextFunction): any => {
    if (!req.user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để thực hiện chức năng này.' });
    }
    const userRole = String(req.user.role || '').toUpperCase();
    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác này.' });
    }
    return next();
  };
};

// Middleware kiểm tra quyền Quản trị viên (ADMIN)
export const adminOnly = requireRole('ADMIN', 'SUPER_ADMIN');

// Helper: Xác định employeeId hợp lệ cho người dùng không phải ADMIN (chống IDOR & chống null employeeId bypass)
export const requireSelfEmployeeId = (req: any, res: Response): string | null => {
  const empId = req.user?.employeeId ? String(req.user.employeeId).trim() : '';
  if (!empId) {
    res.status(403).json({ error: 'Tài khoản chưa được liên kết hồ sơ nhân sự hợp lệ.' });
    return null;
  }
  return empId;
};

// Helper: Kiểm tra quyền ADMIN hoặc chính chủ hồ sơ nhân sự
export const canAccessEmployee = (req: any, targetEmployeeId: string): boolean => {
  if (isAdminRole(req.user?.role)) return true;
  return Boolean(req.user?.employeeId && req.user.employeeId === targetEmployeeId);
};
