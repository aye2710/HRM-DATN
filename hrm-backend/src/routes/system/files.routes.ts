import { Router, Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import path from 'path';
import { prisma } from '../../db';
import { isAdminRole } from '../../middlewares/auth.middleware';
import { getJwtSecret } from '../../utils/jwt';

const router = Router();

const safeDecodePath = (raw: string): string | null => {
  try {
    const decoded = decodeURIComponent(raw);
    const normalized = path.posix.normalize(decoded);
    if (!normalized.startsWith('/uploads/') || normalized.includes('..') || normalized.includes('\0')) {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
};

const verifyCandidateOwnsCv = async (email: string, normalizedPath: string): Promise<boolean> => {
  if (!email || !normalizedPath.startsWith('/uploads/cvs/')) return false;
  const ownCandidate = await prisma.candidate.findFirst({
    where: {
      email: { equals: email.trim(), mode: 'insensitive' },
      cvUrl: normalizedPath
    },
    select: { id: true }
  });
  return Boolean(ownCandidate);
};

const verifyEmployeeOwnsFile = async (employeeId: string | null, normalizedPath: string): Promise<boolean> => {
  if (!employeeId) return false;
  // Nhân viên thường tuyệt đối không được xem CV ứng viên trong /uploads/cvs/
  if (normalizedPath.startsWith('/uploads/cvs/')) return false;

  const [emp, contract, degree, cert, decision, changeReq, leaveReq] = await Promise.all([
    prisma.employee.findUnique({ where: { id: employeeId }, select: { attachedFiles: true } }),
    prisma.contract.findFirst({
      where: { employeeId, fileUrl: { contains: normalizedPath } },
      select: { id: true }
    }),
    prisma.degree.findFirst({
      where: { employeeId, fileUrl: normalizedPath },
      select: { id: true }
    }),
    prisma.certificate.findFirst({
      where: { employeeId, fileUrl: normalizedPath },
      select: { id: true }
    }),
    prisma.decision.findFirst({
      where: { employeeId, status: 'APPROVED', fileUrl: { contains: normalizedPath } },
      select: { id: true }
    }),
    prisma.profileChangeRequest.findFirst({
      where: { employeeId, attachmentUrl: normalizedPath },
      select: { id: true }
    }),
    prisma.leaveRequest.findFirst({
      where: { employeeId, attachmentUrl: normalizedPath },
      select: { id: true }
    })
  ]);

  if (contract || degree || cert || decision || changeReq || leaveReq) return true;
  if (emp?.attachedFiles && emp.attachedFiles.includes(normalizedPath)) return true;
  return false;
};

const authorizeInternalFileAccess = async (decoded: any, normalizedPath: string): Promise<{ ok: boolean; status?: number; error?: string }> => {
  const account = await prisma.account.findUnique({
    where: { id: String(decoded.accountId) },
    select: {
      isActive: true,
      mustChangePassword: true,
      tokenVersion: true,
      employeeId: true,
      employee: { select: { status: true } },
      role: { select: { name: true } }
    }
  });
  if (!account || !account.isActive || account.employee?.status === 'RESIGNED') {
    return { ok: false, status: 401, error: 'Tài khoản không tồn tại hoặc đã bị vô hiệu hóa.' };
  }
  if (typeof decoded.tokenVersion !== 'number' || decoded.tokenVersion !== account.tokenVersion) {
    return { ok: false, status: 401, error: 'Phiên đăng nhập đã hết hiệu lực sau khi đổi mật khẩu.' };
  }
  if (account.mustChangePassword) {
    return { ok: false, status: 403, error: 'Vui lòng đổi mật khẩu lần đầu trước khi truy cập tài liệu.' };
  }

  // ADMIN được xem toàn bộ tệp nghiệp vụ
  if (isAdminRole(account.role?.name)) {
    return { ok: true };
  }

  // Nhân viên (EMPLOYEE) chỉ được xem tệp gắn với chính hồ sơ của mình (tuyệt đối chặn CV ứng viên)
  const ownsFile = await verifyEmployeeOwnsFile(account.employeeId, normalizedPath);
  if (!ownsFile) {
    return { ok: false, status: 403, error: 'Bạn không có quyền truy cập tệp tài liệu này.' };
  }
  return { ok: true };
};

/**
 * Ký token ngắn hạn (5 phút) để mở xem file đính kèm (CV, Hợp đồng, ảnh) trong <img> / tab mới
 * mà vẫn đảm bảo kiểm soát quyền chặt chẽ (chống IDOR theo Luật 91/2025/QH15).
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
    const normalized = safeDecodePath(rawPath);
    if (!normalized) {
      return res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ hoặc không được phép truy cập.' });
    }

    if (decoded.role === 'CANDIDATE') {
      const ownsCv = await verifyCandidateOwnsCv(String(decoded.email || ''), normalized);
      if (!ownsCv) {
        return res.status(403).json({ error: 'Bạn chỉ được phép xem CV thuộc hồ sơ của chính mình.' });
      }
    } else if (decoded.tokenType === 'INTERNAL' && decoded.accountId) {
      const check = await authorizeInternalFileAccess(decoded, normalized);
      if (!check.ok) {
        return res.status(check.status || 403).json({ error: check.error });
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
 * Middleware bảo vệ toàn bộ thư mục /uploads khỏi truy cập công khai & IDOR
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
    const reqNormalized = safeDecodePath(`/uploads${req.path}`);
    if (!reqNormalized) {
      return res.status(400).json({ error: 'Đường dẫn tệp không hợp lệ.' });
    }

    // 1. Signed file token ngắn hạn (5 phút)
    if (decoded.tokenType === 'FILE_ACCESS') {
      if (decoded.path !== reqNormalized) {
        return res.status(403).json({ error: 'Token truy cập tệp không khớp đường dẫn yêu cầu.' });
      }
      return next();
    }

    // 2. Internal account JWT
    if (decoded.tokenType === 'INTERNAL' && decoded.accountId) {
      const check = await authorizeInternalFileAccess(decoded, reqNormalized);
      if (!check.ok) {
        return res.status(check.status || 403).json({ error: check.error });
      }
      return next();
    }

    // 3. Candidate portal JWT (chỉ được xem CV của chính mình)
    if (decoded.role === 'CANDIDATE') {
      const ownsCv = await verifyCandidateOwnsCv(String(decoded.email || ''), reqNormalized);
      if (!ownsCv) {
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
