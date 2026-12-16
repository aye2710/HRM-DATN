import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../db';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_hrm_2026';

export interface AuthenticatedRequest extends Express.Request {
  user?: {
    accountId: string;
    employeeId: string | null;
    username: string;
    role: string;
    permissions: string[];
  };
}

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
        employeeId: true,
        role: {
          select: {
            name: true,
            permissions: { select: { permission: { select: { action: true } } } }
          }
        }
      }
    });

    if (!account || !account.isActive) {
      return res.status(401).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' });
    }

    req.user = {
      ...decoded,
      accountId: account.id,
      employeeId: account.employeeId,
      username: account.username,
      role: account.role?.name || decoded.role,
      permissions: account.role?.permissions?.map((p) => p.permission.action) || decoded.permissions || []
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

// Middleware kiểm tra Permission hành động cụ thể
export const requirePermission = (...requiredPermissions: string[]) => {
  return (req: any, res: Response, next: NextFunction): any => {
    if (!req.user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để thực hiện chức năng này.' });
    }
    const userRole = String(req.user.role || '').toUpperCase();
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      return next();
    }
    const perms: string[] = Array.isArray(req.user.permissions) ? req.user.permissions : [];
    if (perms.includes('*') || requiredPermissions.every(p => perms.includes(p))) {
      return next();
    }
    return res.status(403).json({ error: 'Tài khoản không được cấp quyền cho chức năng này.' });
  };
};
