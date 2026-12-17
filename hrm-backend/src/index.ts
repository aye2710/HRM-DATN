import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import apiRouter from './routes';
import { setupSwagger } from './swagger';
import { runDailySecurityCutoff } from './routes/hr/offboarding.routes';
import { applyDueDecisions } from './routes/administrative/decision.routes';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Phục vụ tệp tĩnh (ảnh tải lên, hợp đồng, quyết định)
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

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
  const runScheduledJobs = async () => {
    try {
      const { appliedCount } = await applyDueDecisions();
      if (appliedCount > 0) {
        console.log(`[DECISION-APPLY] Auto-applied ${appliedCount} due decision(s)`);
      }
    } catch (err) {
      console.error('[DECISION-APPLY] Error applying due decisions:', err);
    }

    try {
      const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
      const vnDateStr = vnNow.toISOString().split('T')[0];
      const vnHour = vnNow.getUTCHours();
      if (vnHour >= 18 && lastCutoffRunDate !== vnDateStr) {
        lastCutoffRunDate = vnDateStr;
        const { lockedCount } = await runDailySecurityCutoff('SYSTEM_18H_CRON');
        if (lockedCount > 0) {
          console.log(`[SECURITY-CUTOFF] 18:00 auto-locked ${lockedCount} resigned account(s) on ${vnDateStr}`);
        }
      }
    } catch (err) {
      console.error('[SECURITY-CUTOFF] Error in scheduled 18:00 check:', err);
    }
  };
  runScheduledJobs();
  setInterval(runScheduledJobs, 15 * 60 * 1000);
});

export default app;
