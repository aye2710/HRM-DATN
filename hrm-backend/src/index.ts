import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import apiRouter from './routes';
import { setupSwagger } from './swagger';
import { authenticateUploadAccess } from './routes/system/files.routes';
import { runDailySecurityCutoff } from './routes/hr/offboarding.routes';
import { applyDueDecisions } from './routes/administrative/decision.routes';
import { checkAndExpireOffers } from './routes/recruitment/offer.routes';
import { checkAndExpireInterviews } from './routes/recruitment/interview.routes';

const app = express();
const PORT = process.env.PORT || 5000;

// Tin cậy 1 lớp Reverse Proxy (Render/Nginx) để req.ip chính xác cho Rate Limiter
app.set('trust proxy', 1);

const allowedOrigins = new Set<string>([
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  'https://hrm-frontend-j7q4.onrender.com'
]);
const addAllowedOrigin = (raw: string) => {
  const trimmed = raw.trim();
  if (!trimmed) return;
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    allowedOrigins.add(new URL(normalized).origin);
  } catch {
    allowedOrigins.add(normalized.replace(/\/+$/, ''));
  }
};
addAllowedOrigin(process.env.PORTAL_URL || '');
addAllowedOrigin(process.env.FRONTEND_URL || '');
(process.env.ALLOWED_ORIGINS || '').split(',').forEach(addAllowedOrigin);

app.use(
  cors({
    origin: (origin, callback) => {
      // Cho phép same-origin / server-to-server / Postman hoặc origin nằm rõ trong whitelist
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, '');
      if (
        allowedOrigins.has(cleanOrigin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanOrigin)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Phục vụ tệp tĩnh CÓ XÁC THỰC JWT (chống lộ PII CV/CCCD/Hợp đồng công khai theo Luật 91/2025/QH15)
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', authenticateUploadAccess, express.static(uploadsDir));

// Cấu hình Swagger UI Test & Documentation
setupSwagger(app);

// Chuyển hướng thân thiện khi truy cập vào root hoặc /api từ trình duyệt
app.get('/api', (req, res) => {
  if (req.accepts('html')) {
    return res.redirect('/api-docs');
  }
  return res.json({
    status: 'success',
    message: 'LLA Enterprise HRM Backend API Server is running.',
    documentation: '/api-docs',
    version: '1.0.0',
  });
});

app.get('/', (req, res) => {
  if (req.accepts('html')) {
    return res.redirect('/api-docs');
  }
  return res.json({
    status: 'success',
    message: 'LLA Enterprise HRM API Gateway',
    documentation: '/api-docs',
  });
});

// Gắn kết toàn bộ các phân hệ API của hệ thống HRM
app.use('/api', apiRouter);

// Khởi chạy máy chủ API
app.listen(PORT, () => {
  console.log(`[SERVER] LLA Enterprise HRM Backend is listening on port ${PORT}`);
  console.log(`[SWAGGER] Interactive API Documentation is available at http://localhost:${PORT}/api-docs`);

  // Lịch quét tự động mỗi 15 phút:
  // 1) Áp dụng các quyết định đã phê duyệt đến ngày có hiệu lực
  // 2) Quét an ninh lúc 18:00 (UTC+7) để khóa tài khoản nhân sự đến hạn thôi việc
  let lastCutoffRunDate = '';
  let isJobsRunning = false;
  const runScheduledJobs = async () => {
    if (isJobsRunning) return;
    isJobsRunning = true;
    try {
      try {
        const { appliedCount } = await applyDueDecisions();
        if (appliedCount > 0) {
          console.log(`[DECISION-APPLY] Auto-applied ${appliedCount} due decision(s)`);
        }
      } catch (err) {
        console.error('[DECISION-APPLY] Error applying due decisions:', err);
      }

      try {
        await checkAndExpireOffers();
        await checkAndExpireInterviews();
      } catch (err) {
        console.error('[RECRUITMENT-EXPIRE] Error expiring offers/interviews:', err);
      }

      try {
        const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
        const vnDateStr = vnNow.toISOString().split('T')[0];
        const vnHour = vnNow.getUTCHours();
        if (vnHour >= 18 && lastCutoffRunDate !== vnDateStr) {
          const { lockedCount } = await runDailySecurityCutoff('SYSTEM_18H_CRON');
          lastCutoffRunDate = vnDateStr;
          if (lockedCount > 0) {
            console.log(`[SECURITY-CUTOFF] 18:00 auto-locked ${lockedCount} resigned account(s) on ${vnDateStr}`);
          }
        }
      } catch (err) {
        console.error('[SECURITY-CUTOFF] Error in scheduled 18:00 check:', err);
      }
    } finally {
      isJobsRunning = false;
    }
  };
  runScheduledJobs();
  setInterval(runScheduledJobs, 15 * 60 * 1000);
});

export default app;
