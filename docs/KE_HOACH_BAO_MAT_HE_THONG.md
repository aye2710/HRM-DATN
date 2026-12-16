# Kế Hoạch Gia Cố Bảo Mật Hệ Thống HRM (3 Cổng)

> Tài liệu này tổng hợp các ý tưởng và phương án kỹ thuật để nâng cấp bảo mật cho hệ thống **LLA Enterprise HRM** (gồm 3 cổng `/` Tuyển dụng, `/employee` Nhân viên và `/admin` Quản trị), đối chiếu trực tiếp với mã nguồn hiện tại và cấu hình deploy trong [render.yaml](../render.yaml). **Tài liệu dùng để lưu ý tưởng & triển khai sau.**

---

## 1. Bức Tranh Hiện Tại Của Hệ Thống

### Những lớp bảo vệ ĐÃ có
- **Phân quyền & tách cổng tại Backend:** [auth.routes.ts](../hrm-backend/src/routes/auth/auth.routes.ts) bắt buộc kiểm tra `portal` (`ADMIN` hoặc `EMPLOYEE`), không cho tài khoản Nhân viên/Ứng viên đăng nhập cổng Quản trị và ngược lại.
- **Xác thực JWT & RBAC/IDOR:** [auth.middleware.ts](../hrm-backend/src/middlewares/auth.middleware.ts) và [candidate-auth.middleware.ts](../hrm-backend/src/middlewares/candidate-auth.middleware.ts) kiểm tra thuật toán `HS256`, `tokenType: 'INTERNAL'`, trạng thái `isActive` trực tiếp từ PostgreSQL, vai trò (`requireRole`), quyền (`requirePermission`) và kiểm soát sở hữu dữ liệu theo `employeeId`.
- **Mã hóa mật khẩu & Audit Log:** Các script khởi tạo ([init_cloud_db.ts](../hrm-backend/scripts/init_cloud_db.ts), [clean_db.ts](../hrm-backend/scripts/clean_db.ts), [create_accounts.ts](../hrm-backend/scripts/create_accounts.ts)) dùng `bcryptjs`; mọi lượt đăng nhập thành công/thất bại/bị chặn và thao tác nhạy cảm đều ghi vào `AuditLog`.
- **Upload CV cơ bản:** [candidate.routes.ts](../hrm-backend/src/routes/recruitment/candidate.routes.ts) lọc phần mở rộng `.pdf`, `.doc`, `.docx` và giới hạn dung lượng `<= 5MB`.

### Các khoảng trống bảo mật CẦN cải tiến

| Hạng mục | Hiện trạng trong code | Rủi ro khi đưa ra Internet |
| :--- | :--- | :--- |
| **Security Headers & CORS** | [index.ts](../hrm-backend/src/index.ts) dùng `app.use(cors())` mở toàn bộ origin; chưa có `helmet` | Thiếu header `X-Frame-Options`, `X-Content-Type-Options`, `HSTS`; mọi web lạ đều gọi được CORS |
| **Swagger công khai** | [index.ts](../hrm-backend/src/index.ts) redirect `/` và `/api` sang `/api-docs` | Người ngoài thấy toàn bộ danh sách API, schema và tham số của hệ thống |
| **Chống Brute-force / Spam** | [package.json](../hrm-backend/package.json) chưa có `express-rate-limit` | Có thể thử dò mật khẩu `/api/auth/login` hoặc spam nộp CV/OTP liên tục |
| **Bảo vệ file CV đã upload** | [index.ts](../hrm-backend/src/index.ts) mở công khai `express.static('/uploads')`; chưa kiểm tra magic bytes | Ai biết URL `/uploads/cvs/...` đều tải được CV; file giả mạo đổi đuôi `.pdf`/`.docx` có thể lọt qua |
| **Secret & Password Legacy** | [auth.routes.ts](../hrm-backend/src/routes/auth/auth.routes.ts) có `JWT_SECRET` fallback mặc định và nhánh kiểm tra plaintext cũ | Rủi ro nếu server production quên set `JWT_SECRET`; còn giữ nhánh so sánh mật khẩu thô |
| **Lưu Token & 2FA / IP** | Frontend lưu JWT trong `localStorage` ([api.js](../hrm-frontend/src/services/api.js)); Admin chưa có 2FA hay khóa IP | Nếu dính XSS có thể đọc token; lộ mật khẩu Admin là đăng nhập được ngay |

---

## 2. Lộ Trình Đề Xuất (Chia Theo Mức Độ Ưu Tiên)

### Phần A — Nên làm trước (Gọn, an toàn cho cả đồ án & deploy Render)

#### Bước 1: Gia cố tầng Express, Headers, CORS & Ẩn Swagger Production
- **Cài đặt gói chuẩn:** Thêm `helmet` và `express-rate-limit` vào [package.json](../hrm-backend/package.json).
- **Cấu hình tại [index.ts](../hrm-backend/src/index.ts):**
  - Bật `app.set('trust proxy', 1)` để lấy đúng IP thật qua Reverse Proxy của Render.
  - Gắn `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false })` để bảo vệ browser headers mà vẫn giữ tương thích khi `hrm-frontend` và `hrm-backend` chạy khác domain trên Render.
  - Siết `cors(...)` chỉ cho phép các domain trong biến môi trường `CORS_ORIGIN`, origin chuẩn hóa từ `PORTAL_URL` (tự động nhận diện `https://...` từ `hrm-frontend` trong [render.yaml](../render.yaml)), và `localhost` khi chạy dev.
  - Giảm `express.json({ limit: '10mb' })` (từ `25mb`).
  - Chỉ bật Swagger UI (`/api-docs`) khi `NODE_ENV !== 'production'` (hoặc có cờ `ENABLE_SWAGGER=true`).
  - Thêm middleware xử lý lỗi tập trung ở cuối Express pipeline để không lộ stack trace ở production.

#### Bước 2: Chống Brute-force, Spam & Siết Secret
- **Tạo `hrm-backend/src/middlewares/security.middleware.ts`:**
  - `loginRateLimiter`: giới hạn tối đa **10 lần sai / 15 phút** cho `POST /api/auth/login` và `POST /api/candidate-auth/login` (`skipSuccessfulRequests: true` để người đăng nhập đúng không bị đếm).
  - `otpRateLimiter`: giới hạn **5 lần / 10 phút** cho `/send-register-otp` và `/register` tại [candidate-auth.routes.ts](../hrm-backend/src/routes/auth/candidate-auth.routes.ts).
  - `publicSubmitRateLimiter`: giới hạn **15 lần / 15 phút** cho nộp hồ sơ công khai `POST /api/candidates` và `POST /api/candidates/upload-cv`.
  - `apiGeneralRateLimiter`: giới hạn tổng quát theo IP cho `/api` để chống quét/flood.
- **Siết cấu hình JWT & mật khẩu:**
  - Dùng chung helper lấy `JWT_SECRET` (nếu `NODE_ENV === 'production'` mà thiếu `JWT_SECRET` thì dừng khởi động thay vì dùng secret mặc định).
  - Gỡ nhánh fallback so sánh mật khẩu thô tại [auth.routes.ts](../hrm-backend/src/routes/auth/auth.routes.ts).

#### Bước 3: Bảo vệ Upload CV & Khóa truy cập `/uploads`
- **Kiểm tra chữ ký nhị phân (Magic Bytes) trong [candidate.routes.ts](../hrm-backend/src/routes/recruitment/candidate.routes.ts):**
  - PDF phải bắt đầu bằng `%PDF-`; DOC phải khớp OLE header (`D0 CF 11 E0`); DOCX phải khớp ZIP header (`PK`).
  - Dùng `crypto.randomUUID()` khi tạo tên file lưu (`${Date.now()}_${crypto.randomUUID()}${ext}`).
- **Ngắt phục vụ tĩnh công khai:**
  - Gỡ bỏ `app.use('/uploads', express.static(uploadsDir))` tại [index.ts](../hrm-backend/src/index.ts).
  - Chuyển việc đọc CV (`/uploads/cvs/:filename` và `/api/candidates/cv/:filename`) qua handler kiểm tra JWT: chỉ cho phép tài khoản nội bộ có quyền quản trị/nhân sự (`!EMPLOYEE`, `!CANDIDATE`), hoặc tài khoản `CANDIDATE` đang đăng nhập sở hữu hồ sơ `Candidate` có `cvUrl` đó; thêm `X-Content-Type-Options: nosniff`.
- **Cập nhật Frontend xem CV:**
  - Trong [RecruitmentATS.jsx](../hrm-frontend/src/pages/internal/recruitment/RecruitmentATS.jsx) và [CandidateApplicationsModal.jsx](../hrm-frontend/src/pages/candidate/CandidateApplicationsModal.jsx): giữ link ngoài (`http(s)://...`) mở trực tiếp, còn CV upload nội bộ (`/uploads/cvs/...`) tải qua `axios` kèm JWT dưới dạng `blob` rồi mở tab mới.

---

### Phần B — Ý tưởng mở rộng nâng cao (Khi đưa vào vận hành doanh nghiệp thật)

1. **Xác thực 2 lớp (2FA) qua Email OTP cho tài khoản `ADMIN`:**
   - Tận dụng [mailer.ts](../hrm-backend/src/utils/mailer.ts) (Nodemailer SMTP có sẵn) kết hợp một tham số bật/tắt trong `SystemSetting` (ví dụ `REQUIRE_ADMIN_2FA`) để khi demo/dev vẫn đăng nhập nhanh, khi vận hành thật bật lên yêu cầu OTP 6 số gửi về email Admin hoặc TOTP (Google Authenticator).
2. **Chuyển JWT sang Cookie `HttpOnly; Secure; SameSite`:**
   - Giảm rủi ro bị đánh cắp token qua `localStorage` nếu chẳng may phát sinh lỗ hổng XSS trên frontend (cần cấu hình đồng nhất CORS `credentials: true` và cơ chế chống CSRF nếu chạy khác domain).
3. **Tách Subdomain riêng cho cổng Quản trị & Tuyển dụng:**
   - Ví dụ: `tuyendung.tencongty.com`, `portal.tencongty.com`, `admin.tencongty.com` để cô lập cookie/origin giữa cổng công khai và cổng quản trị, đồng thời dễ đặt rule WAF / Cloudflare Access hoặc IP Allowlist riêng cho `admin.*`.
4. **Hạ tầng Cloudflare WAF + Lưu file trên Object Storage (S3 / Cloudflare R2):**
   - Dùng Cloudflare đứng trước để chặn DDoS, bot spam nộp hồ sơ (Turnstile CAPTCHA) và lọc IP văn phòng/VPN.
   - Chuyển lưu trữ file CV từ ổ đĩa cục bộ `uploads/cvs` (vốn sẽ mất khi container Render restart ở gói miễn phí) sang Object Storage riêng tư dùng Signed URL hết hạn theo phút.

---

## 3. Kế Hoạch Kiểm Thử (Khi Triển Khai Phần A)

- Biên dịch kiểm tra: `cd hrm-backend; npx tsc --noEmit` và `cd hrm-frontend; npm run build`.
- Kiểm tra runtime:
  1. Gọi `GET /uploads/cvs/<tên_file>` không kèm token → phải trả `401/403`.
  2. Đăng nhập HR hoặc Ứng viên đúng chủ hồ sơ và bấm xem CV trên UI → tải mở được file bình thường; link Google Drive vẫn mở bình thường.
  3. Upload thử file `.txt` đổi tên thành `.pdf` → bị từ chối `400`.
  4. Thử đăng nhập sai mật khẩu quá 10 lần liên tiếp → trả `429 Too Many Requests`.
  5. Chạy với `NODE_ENV=production`: truy cập `/api-docs` không còn mở Swagger UI.
