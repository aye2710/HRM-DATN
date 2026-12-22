import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

import { getJwtSecret } from '../utils/jwt';

const JWT_SECRET = getJwtSecret();

// Middleware xác thực JWT Token cho tài khoản Ứng viên (Candidate Portal)
export const authenticateCandidateToken = (req: any, res: Response, next: NextFunction): any => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để thực hiện chức năng này.' });
  }

  jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }, (err: any, user: any) => {
    if (err || !user || user.role !== 'CANDIDATE' || !user.candidateUserId || !user.email) {
      return res.status(403).json({ error: 'Phiên đăng nhập ứng viên đã hết hạn hoặc không hợp lệ.' });
    }
    req.candidateUser = user;
    next();
  });
};
