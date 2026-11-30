import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import apiRouter from './routes';
import { setupSwagger } from './swagger';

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
});

export default app;
