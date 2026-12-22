import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import path from 'path';
import { prisma } from '../../db';
import { authenticateToken } from '../../middlewares/auth.middleware';
import { getJwtSecret } from '../../utils/jwt';

const router = Router();

/**
 * Ký token ngắn hạn (5 phút) để mở xem file đính kèm (CV, Hợp đồng, ảnh) trong <img> / tab mới
 * mà vẫn đảm bảo người ngoài không đăng nhập bị chặn 401.
 * Hỗ trợ cả JWT nội bộ (INTERNAL) và JWT ứng viên (CANDIDATE — chỉ được ký CV của chính mình).
 */
router.get('/sign', async (req: Request, res: Response): Promise<any> => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để truy cập tệp.' });
    }

    let decoded: any;
    try {
      decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    } catch {
      return res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
    }

    const rawPath = String(req.query.path || '').trim();
    if (!rawPath || !rawPath.startsWith('/uploads/')) {
      return res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
    }
    const normalized = path.posix.normalize(rawPath);
    if (!normalized.startsWith('/uploads/') || normalized.includes('..')) {
      return res.status(400).json({ error: 'Đường dẫn tệp không được phép truy cập.' });
    }

    if (decoded.role === 'CANDIDATE') {
      if (!decoded.email || !normalized.startsWith('/uploads/cvs/')) {
        return res.status(403).json({ error: 'Ứng viên chỉ được phép truy cập CV của chính mình.' });
      }
      const ownCandidate = await prisma.candidate.findFirst({
        where: {
          email: String(decoded.email).toLowerCase(),
          cvUrl: { contains: path.posix.basename(normalized) }
        },
        select: { id: true }
      });
      if (!ownCandidate) {
        return res.status(403).json({ error: 'Bạn chỉ được phép xem CV thuộc hồ sơ của chính mình.' });
      }
    } else if (decoded.tokenType === 'INTERNAL' && decoded.accountId) {
      const account = await prisma.account.findUnique({
        where: { id: String(decoded.accountId) },
        select: { isActive: true, tokenVersion: true, employee: { select: { status: true } } }
      });
      if (!account || !account.isActive || account.employee?.status === 'RESIGNED') {
        return res.status(401).json({ error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' });
      }
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== account.tokenVersion) {
        return res.status(401).json({ error: 'Phiên đăng nhập đã hết hiệu lực sau khi đổi mật khẩu.' });
      }
    } else {
      return res.status(403).json({ error: 'Token không hợp lệ.' });
    }

    const fileToken = jwt.sign(
      {
        tokenType: 'FILE_ACCESS',
        path: normalized,
        accountId: decoded.accountId || null,
        employeeId: decoded.employeeId || null,
        role: decoded.role
      },
      getJwtSecret(),
      { expiresIn: '5m', algorithm: 'HS256' }
    );

    return res.json({
      signedUrl: `${normalized}?token=${encodeURIComponent(fileToken)}`,
      expiresInSeconds: 300
    });
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi tạo đường dẫn bảo mật cho tệp.' });
  }
});

/**
 * Middleware bảo vệ toàn bộ thư mục /uploads khỏi truy cập công khai không đăng nhập
 * (tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15).
 */
export const authenticateUploadAccess = async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const authHeader = req.headers['authorization'];
    const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const token = bearerToken || queryToken;

    if (!token) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để xem hoặc tải tệp đính kèm.' });
    }

    const decoded: any = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    const reqNormalized = path.posix.normalize(`/uploads${req.path}`);
    if (reqNormalized.includes('..')) {
      return res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
    }

    // 1. Signed file token (5 phút)
    if (decoded.tokenType === 'FILE_ACCESS') {
      if (decoded.path !== reqNormalized) {
        return res.status(403).json({ error: 'Token truy cập tệp không khớp đường dẫn yêu cầu.' });
      }
      return next();
    }

    // 2. Internal account JWT
    if (decoded.tokenType === 'INTERNAL' && decoded.accountId) {
      const account = await prisma.account.findUnique({
        where: { id: String(decoded.accountId) },
        select: { isActive: true, tokenVersion: true, employee: { select: { status: true } } }
      });
      if (!account || !account.isActive || account.employee?.status === 'RESIGNED') {
        return res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã bị khóa.' });
      }
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== account.tokenVersion) {
        return res.status(401).json({ error: 'Phiên đăng nhập đã hết hiệu lực sau khi đổi mật khẩu.' });
      }
      return next();
    }

    // 3. Candidate portal JWT (chỉ được xem CV trong /uploads/cvs/)
    if (decoded.role === 'CANDIDATE' && decoded.email && reqNormalized.startsWith('/uploads/cvs/')) {
      const ownCandidate = await prisma.candidate.findFirst({
        where: { email: String(decoded.email).toLowerCase(), cvUrl: { contains: path.posix.basename(reqNormalized) } },
        select: { id: true }
      });
      if (!ownCandidate) {
        return res.status(403).json({ error: 'Bạn chỉ được phép xem CV thuộc hồ sơ của chính mình.' });
      }
      return next();
    }

    return res.status(403).json({ error: 'Không có quyền truy cập tệp này.' });
  } catch {
    return res.status(401).json({ error: 'Phiên truy cập tệp đã hết hạn hoặc không hợp lệ.' });
  }
};

export default router;
