# Kiến trúc Triển khai Web (Deploy Architecture) — Enterprise HRM

Tài liệu này mô tả chi tiết kiến trúc triển khai hệ thống **HRM-DATN** lên môi trường web thực tế thông qua **Render** (Infrastructure as Code trong tệp [`render.yaml`](../render.yaml)), làm rõ **Database (DB)** đặt ở đâu và vận hành thế nào, **Backend (BE)** cấu hình ra sao, và **Frontend (FE)** được build, định tuyến và kết nối như thế nào.

---

## 1. Tổng quan Kiến trúc Deploy

Hệ thống được triển khai theo mô hình **3 tầng tách biệt (Decoupled 3-Tier)** gồm **Frontend Static Site + Backend API + Cloud PostgreSQL Database**:

```mermaid
flowchart LR
    User["Trình duyệt người dùng"] -->|HTTPS| FE["hrm-frontend\n(Render Static Site / CDN)"]
    FE -->|REST API + JWT\nVITE_API_URL| BE["hrm-backend\n(Render Web Service - Node.js\nRegion: Singapore, Plan: Free)"]
    BE -->|Prisma ORM + pg Pool\nDATABASE_URL| DB[("Neon PostgreSQL\n(Cloud Database)")]
    BE -->|HTTPS 443 hoặc SMTP 465| Mail["Email Gateway\n(GAS Web App / Brevo API / Gmail SMTP)"]
```

- **Tệp cấu hình hạ tầng:** [`render.yaml`](../render.yaml) (Render Blueprint).
- **Hướng dẫn thao tác deploy:** [`docs/HUONG_DAN_DEPLOY_WEB.md`](./HUONG_DAN_DEPLOY_WEB.md).

---

## 2. Cơ sở dữ liệu (Database — PostgreSQL Cloud)

### 2.1. Vị trí & Cách cấp phát DB
- **Hệ quản trị CSDL:** PostgreSQL (`provider = "postgresql"` trong [`hrm-backend/prisma/schema.prisma`](../hrm-backend/prisma/schema.prisma)).
- **Nơi deploy DB (Production):** **Neon** (Serverless PostgreSQL Cloud). Trong [`render.yaml`](../render.yaml) không khai báo khối `databases:` riêng mà cấu hình biến `DATABASE_URL` với `sync: false` để không lộ thông tin kết nối lên Git. Chuỗi kết nối của Neon (dạng `postgresql://user:pass@ep-xxxx.neon.tech/neondb?sslmode=require`) được cấu hình vào biến `DATABASE_URL` của `hrm-backend` tại một trong các vị trí sau:
  1. **Khi deploy lần đầu qua Render Blueprint:** Trên màn hình tạo Blueprint tại [Render Dashboard](https://dashboard.render.com/blueprints), trước khi bấm **Apply**, Render sẽ liệt kê các biến có `sync: false` để bạn dán trực tiếp chuỗi kết nối Neon vào ô `DATABASE_URL`.
  2. **Khi cập nhật lại trên Render sau khi đã tạo service:** Vào **Render Dashboard** $\rightarrow$ chọn Web Service **`hrm-backend`** $\rightarrow$ chọn mục **Environment** ở thanh menu bên trái $\rightarrow$ tìm mục **Environment Variables** $\rightarrow$ sửa hoặc thêm key `DATABASE_URL`, dán chuỗi kết nối Neon vào ô **Value** $\rightarrow$ bấm **Save Changes** (Render sẽ tự động build/redeploy lại `hrm-backend`).
  3. **Khi chạy dưới máy cá nhân (Local Dev):** Tạo/sửa biến `DATABASE_URL` trong tệp `hrm-backend/.env` (mặc định trỏ về PostgreSQL local `localhost:5432/hrm_db`, được nạp bởi `dotenv` tại [`hrm-backend/src/db.ts`](../hrm-backend/src/db.ts)).
- **Cách Backend kết nối DB:** Tại [`hrm-backend/src/db.ts`](../hrm-backend/src/db.ts), hệ thống dùng **Prisma Client** (`@prisma/client`) kết hợp **Connection Pool** của `pg` và `@prisma/adapter-pg` đọc trực tiếp từ `process.env.DATABASE_URL`.

### 2.2. Quy trình khởi tạo Schema & Dữ liệu khi Deploy
Mỗi lần Backend build trên Render (`buildCommand` trong `render.yaml`), hệ thống tự động thực hiện tuần tự:
1. `npx prisma generate` — sinh Prisma Client từ `prisma/schema.prisma`.
2. `npx prisma db push --accept-data-loss` — đồng bộ toàn bộ cấu trúc bảng lên PostgreSQL Cloud.
3. `npx tsx scripts/init_cloud_db.ts` — chạy script khởi tạo dữ liệu nền sạch ([`hrm-backend/scripts/init_cloud_db.ts`](../hrm-backend/scripts/init_cloud_db.ts)):
   - Đồng bộ **5 vai trò RBAC**: `ADMIN`, `HR_MANAGER`, `DEPT_MANAGER`, `ACCOUNTANT`, `EMPLOYEE`.
   - Tạo duy nhất **1 tài khoản quản trị mặc định** `admin` / `123456` (nếu chưa tồn tại; nếu đã có sẽ giữ nguyên).
   - Đồng bộ **18 tham số hệ thống mặc định** (`SystemSetting`) thuộc 3 nhóm `PAYROLL`, `ATTENDANCE`, `LEAVE` (tỷ lệ BHXH/BHYT/BHTN, mức trần bảo hiểm, công đoàn, ngày công chuẩn, giờ làm việc, hệ số OT, phép năm, thử việc).

---

## 3. Máy chủ API (Backend — Node.js / Express / TypeScript)

### 3.1. Thông số Service trên Render (`render.yaml`)

| Thuộc tính | Giá trị cấu hình |
|---|---|
| **Tên service** | `hrm-backend` |
| **Loại service** | `web` (`env: node`) |
| **Region / Plan** | `singapore` / `free` |
| **Thư mục gốc (`rootDir`)** | `hrm-backend` |
| **Build Command** | `npm install && npx prisma generate && npx prisma db push --accept-data-loss && npx tsx scripts/init_cloud_db.ts && npm run build` |
| **Start Command** | `npm run start` (`node dist/index.js`) |

### 3.2. Biến môi trường Backend (`envVars`)

| Biến môi trường | Nguồn / Giá trị trong `render.yaml` | Mục đích |
|---|---|---|
| `DATABASE_URL` | `sync: false` (nhập tay trên Dashboard) | Chuỗi kết nối tới Neon PostgreSQL |
| `JWT_SECRET` | `generateValue: true` (Render tự sinh) | Khóa bí mật ký và xác thực JWT |
| `PORT` | `5000` | Cổng lắng nghe của Express server |
| `PORTAL_URL` | Tự động lấy `host` từ service `hrm-frontend` | URL frontend dùng trong nội dung email/liên kết |
| `EMAIL_FROM` | `"Công ty TNHH LLA - Phòng Nhân Sự <no-reply@lla.vn>"` | Tên & địa chỉ hiển thị người gửi |
| `GAS_MAILER_URL` | `sync: false` | URL Google Apps Script Web App gửi mail qua HTTPS 443 |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | `sync: false` | API Key và email gửi qua Brevo HTTP API |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `smtp.gmail.com` / `465` / `"true"` | Cấu hình máy chủ SMTP |
| `SMTP_USER`, `SMTP_PASS` | `sync: false` | Tài khoản Gmail và App Password |

### 3.3. Chi tiết vận hành trong mã nguồn
- **HTTP & CORS ([`hrm-backend/src/index.ts`](../hrm-backend/src/index.ts)):**
  - Bật `cors()` cho phép Frontend ở domain khác gọi API.
  - Giới hạn payload JSON / URL-encoded tối đa `25mb`.
  - Toàn bộ REST API gắn dưới tiền tố `/api`; Swagger UI phục vụ tại `/api-docs` (truy cập `/` hoặc `/api` từ trình duyệt tự chuyển hướng sang `/api-docs`).
- **Lưu trữ tệp tĩnh (`/uploads`):**
  - Ảnh, hợp đồng, quyết định tải lên được lưu vào `hrm-backend/uploads` và phục vụ qua route `/uploads`.
  - **Lưu ý hạ tầng:** Trên gói `free` của Render, filesystem là *ephemeral* (tạm thời), nên các tệp trong `uploads/` sẽ bị xóa khi container restart hoặc redeploy nếu chưa gắn Persistent Disk hoặc Object Storage ngoài.
- **Tác vụ nền định kỳ (`setInterval` mỗi 15 phút trong `src/index.ts`):**
  - `applyDueDecisions()`: tự động áp dụng các quyết định nhân sự đã phê duyệt khi đến ngày có hiệu lực.
  - `runDailySecurityCutoff('SYSTEM_18H_CRON')`: chạy mỗi ngày từ `18:00` (UTC+7) để tự động khóa tài khoản nhân sự đến hạn thôi việc.
- **Cơ chế gửi Email đa kênh ([`hrm-backend/src/utils/mailer.ts`](../hrm-backend/src/utils/mailer.ts)):**
  - Ưu tiên lần lượt: `GAS_MAILER_URL` (HTTPS 443) $\rightarrow$ `BREVO_API_KEY` (Brevo HTTP API) $\rightarrow$ Nodemailer SMTP (`SMTP_USER` / `SMTP_PASS`) $\rightarrow$ ghi log mô phỏng ra console nếu chưa cấu hình kênh nào.

---

## 4. Giao diện Web (Frontend — React / Vite SPA)

### 4.1. Thông số Service trên Render (`render.yaml`)

| Thuộc tính | Giá trị cấu hình |
|---|---|
| **Tên service** | `hrm-frontend` |
| **Loại service** | `web` (`env: static` — Static Site phát qua CDN của Render) |
| **Thư mục gốc (`rootDir`)** | `hrm-frontend` |
| **Build Command** | `npm install && npm run build` (`vite build`) |
| **Thư mục xuất bản (`staticPublishPath`)** | `dist` |
| **SPA Routing (`routes`)** | Rewrite `/*` $\rightarrow$ `/index.html` |

### 4.2. Kết nối API, Xác thực & Tối ưu Build
- **Tự động nhận URL Backend (`VITE_API_URL`):** Trong `render.yaml`, biến `VITE_API_URL` được gắn tự động với `RENDER_EXTERNAL_URL` của service `hrm-backend` tại thời điểm build.
- **Cơ chế gọi API ([`hrm-frontend/src/services/api.js`](../hrm-frontend/src/services/api.js)):**
  - Axios đọc `import.meta.env.VITE_API_URL` làm `API_BASE_URL` (ở môi trường local fallback về `http://localhost:5000`), timeout mặc định `30000` ms.
  - Request interceptor tự động đính kèm header `Authorization: Bearer <token>` từ `localStorage`.
  - Response interceptor xử lý lỗi `401` (ngoại trừ `/api/auth/login`): xóa thông tin phiên trong `localStorage` và chuyển hướng về `/employee/login` (nếu đang ở `/employee/*`) hoặc `/admin` (nếu đang ở `/internal/*`).
- **Chống lỗi 404 khi F5 / vào thẳng link con:** Quy tắc rewrite `/*` $\rightarrow$ `/index.html` giúp mọi route SPA (`/admin`, `/employee/login`, `/internal/*`, `/jobs`, ...) hoạt động bình thường trên Render CDN.
- **Tối ưu đóng gói ([`hrm-frontend/vite.config.js`](../hrm-frontend/vite.config.js)):** Tách bundle thành các vendor chunk riêng (`vendor-react`, `vendor-icons`, `vendor-ui`, `vendor-utils`, `vendor-libs`) để trình duyệt cache hiệu quả.

---

## 5. Lưu ý vận hành trên môi trường Free

1. **Cold start của Backend:** Do `hrm-backend` chạy gói `free` trên Render, service sẽ tự ngủ nếu không có request trong một khoảng thời gian; request đầu tiên sau khi ngủ có thể mất vài chục giây để khởi động lại (trong khi Frontend vẫn tải tức thì từ CDN).
2. **Bảo mật tài khoản mặc định:** Cần đổi mật khẩu tài khoản `admin` (`123456`) ngay sau lần đăng nhập đầu tiên trên môi trường production.
3. **Cấu hình Email khi deploy:** Trên các nền tảng cloud free thường hạn chế cổng SMTP outbound; ưu tiên cấu hình `GAS_MAILER_URL` hoặc `BREVO_API_KEY` (qua HTTPS) nếu SMTP Gmail gặp timeout.
4. **Dữ liệu upload tạm thời:** File tải lên thư mục `uploads/` sẽ mất khi redeploy/restart trên gói Free; cần lưu ý khi demo hoặc nâng cấp lưu trữ nếu dùng lâu dài.
