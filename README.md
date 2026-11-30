# 🏢 Hệ thống Quản trị Nguồn Nhân lực Doanh nghiệp (Enterprise HRM SaaS)

[![Status](https://img.shields.io/badge/Status-Completed-success.svg)](#)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6.svg?logo=typescript&logoColor=white)](#)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg?logo=react&logoColor=black)](#)
[![Vite](https://img.shields.io/badge/Vite-8.0+-646CFF.svg?logo=vite&logoColor=white)](#)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933.svg?logo=node.js&logoColor=white)](#)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748.svg?logo=prisma&logoColor=white)](#)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-4169E1.svg?logo=postgresql&logoColor=white)](#)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](#)

**Enterprise HRM** là giải pháp phần mềm Quản trị Nguồn nhân lực tổng thể, được thiết kế theo mô hình kiến trúc hiện đại, nhằm số hóa và tự động hóa toàn diện vòng đời nhân sự (*Employee Lifecycle*) trong doanh nghiệp — từ thu hút nhân tài, tuyển dụng, tiếp nhận hội nhập, quản lý hồ sơ, chấm công - ca kíp, đánh giá hiệu suất KPI, cho đến tính lương tự động, quản lý tài sản và quy trình thôi việc.

Hệ thống được thiết kế tuân thủ các quy định hiện hành của **Bộ luật Lao động 2019**, **Luật Thuế Thu nhập Cá nhân (TNCN)** và **Luật Bảo hiểm Xã hội (BHXH)**.

---

## 🌟 Cổng Tương Tác Hệ Thống (Multi-Portal Architecture)

Hệ thống phân tách không gian làm việc thành 3 cổng tương tác độc lập, tối ưu trải nghiệm theo từng đối tượng người dùng:

```mermaid
graph LR
    A[Enterprise HRM] --> B[Admin / HR Portal<br/>Cổng Quản trị Nội bộ]
    A --> C[Employee Portal ESS<br/>Cổng Tự phục vụ Nhân viên]
    A --> D[Candidate Portal<br/>Cổng Tuyển dụng Công khai]

    B --> B1[Quản trị Cơ cấu & Định biên]
    B --> B2[Tuyển dụng & Hội nhập ATS]
    B --> B3[Hồ sơ, Hợp đồng & Quyết định]
    B --> B4[Chấm công, Nghỉ phép & OT]
    B --> B5[Hiệu suất KPI & Tiền lương]
    B --> B6[Tài sản & Thủ tục Thôi việc]

    C --> C1[Bảng chấm công cá nhân]
    C --> C2[Đơn giải trình & Nghỉ phép]
    C --> C3[Đăng ký làm thêm giờ OT]
    C --> C4[Tự đánh giá kết quả KPI]
    C --> C5[Tra cứu Phiếu lương điện tử]

    D --> D1[Xem tin tuyển dụng]
    D --> D2[Nộp CV trực tuyến]
    D --> D3[Tra cứu tiến độ & Nhận Offer]
```

1. **Admin / HR Portal (`/login`):** Dành cho Ban Giám đốc, Trưởng phòng ban, Kế toán và Chuyên viên Nhân sự thực hiện toàn bộ nghiệp vụ quản trị, thiết lập tham số, phê duyệt đơn từ và kết xuất báo cáo thống kê.
2. **Employee Self-Service Portal (`/employee/login`):** Dành cho toàn thể nhân sự theo dõi ngày công thực tế, nộp đơn nghỉ phép, đơn giải trình chấm công, đăng ký làm thêm giờ, tự chấm KPI, nhận phiếu lương điện tử và đổi mật khẩu bảo mật.
3. **Candidate Portal (`/jobs`):** Trang thông tin tuyển dụng công khai cho ứng viên tìm kiếm cơ hội nghề nghiệp, nộp CV và theo dõi lộ trình phỏng vấn qua đường dẫn định danh an toàn (*Magic Link*).

---

## 🎯 Các Phân Hệ Nghiệp Vụ Chính (Core Modules)

Hệ thống bao gồm 14 phân hệ chức năng chuyên sâu, liên thông dữ liệu chặt chẽ:

- **1. Cơ cấu Tổ chức & Định biên (Organization):** Quản lý sơ đồ phòng ban hình cây đa cấp, danh mục chức danh/vị trí công việc, kiểm soát định biên nhân sự (*Quota*) và hỗ trợ xuất/nhập danh mục qua Excel.
- **2. Quản trị Tuyển dụng (Recruitment & ATS):** Quản lý yêu cầu tuyển dụng, đăng tin, thu thập hồ sơ ứng viên, quy trình sàng lọc dạng Kanban kéo-thả nhiều vòng, xếp lịch phỏng vấn và gửi thư mời nhận việc (*Offer Letter*).
- **3. Tiếp nhận & Hội nhập (Onboarding):** Cổng nộp hồ sơ trước nhận việc (*Pre-Onboarding Hub*), kiểm tra và duyệt giấy tờ nhân sự, tự động sinh mã nhân viên và cấp tài khoản công tác.
- **4. Hồ sơ Nhân sự & Hợp đồng (Core HR & Contracts):** Quản lý hồ sơ nhân viên toàn diện với 15 nhóm thông tin; quản lý hợp đồng lao động (thử việc tối đa 60 ngày theo BLLĐ 2019, hợp đồng xác định/không xác định thời hạn); quản lý quyết định bổ nhiệm, điều chuyển, tăng lương, khen thưởng và kỷ luật.
- **5. Chấm công & Phân ca làm việc (Attendance & Shifts):** Hỗ trợ linh hoạt các mô hình ca làm việc (hành chính, ca đêm, xoay ca); bảng chấm công ma trận chi tiết; quy trình nộp và duyệt đơn giải trình quên chấm công.
- **6. Quản lý Nghỉ phép & Ngày lễ (Leave & Holidays):** Tự động tính toán hạn mức phép năm, quản lý các loại nghỉ phép (phép năm, phép ốm, thai sản, việc riêng); tích hợp lịch nghỉ Lễ, Tết theo quy định quốc gia.
- **7. Làm thêm giờ (Overtime - OT):** Quy trình đăng ký và duyệt làm thêm giờ; tự động áp dụng hệ số làm thêm giờ theo quy định (150% ngày thường, 200% ngày nghỉ hàng tuần, 300% ngày lễ tết).
- **8. Đánh giá Hiệu suất (Performance & KPI):** Thiết lập bộ tiêu chí và mẫu KPI theo từng vị trí; gán chỉ tiêu với tổng trọng số chuẩn 100%; đánh giá đa chiều (nhân viên tự đánh giá $\rightarrow$ quản lý đánh giá $\rightarrow$ chốt điểm xếp loại A/B/C/D); liên thông tự động kết quả sang tính tiền thưởng lương.
- **9. Tiền lương & Thuế TNCN (Payroll & Taxes):** Chu trình lương chuẩn `DRAFT` $\rightarrow$ `APPROVED` $\rightarrow$ `LOCKED`; bảng lương tổng hợp 16 cột tự động tính công thực tế, phụ cấp, tiền làm thêm giờ, thưởng KPI, trích đóng BHXH (8%), BHYT (1.5%), BHTN (1% có trần riêng); khấu trừ gia cảnh người phụ thuộc; tính Thuế TNCN lũy tiến từng phần; xuất và in phiếu lương tiêu chuẩn khổ A4.
- **10. Quản lý Hành chính & Tài sản (Asset Management):** Theo dõi danh mục thiết bị, trạng thái kho; biên bản cấp phát tài sản (BM-01), biên bản thu hồi tài sản (BM-02); quản lý bồi thường tài sản hỏng/mất và liên thông khấu trừ lương theo giới hạn luật định (tối đa 30% lương).
- **11. Quy trình Thôi việc (Offboarding):** Quy trình thanh lý nghỉ việc 4 bước (Bàn giao công việc $\rightarrow$ Thu hồi tài sản $\rightarrow$ Khóa tài khoản IT $\rightarrow$ Quyết toán lương và sổ BHXH); thanh toán tiền phép tồn chưa sử dụng.
- **12. Cổng Nhân viên Tự phục vụ (ESS Portal):** Giao diện chuyên biệt cho nhân viên; cơ chế tự động yêu cầu đặt lại mật khẩu mới khi đăng nhập lần đầu; chủ động đổi mật khẩu; tra cứu phiếu lương bảo mật (chỉ mở khi kỳ lương đã được duyệt/khóa).
- **13. Báo cáo & Thống kê Quản trị (Reports & Analytics):** Dashboard trực quan hiển thị biến động nhân sự, tỷ lệ chuyên cần, cảnh báo hợp đồng sắp hết hạn trong 30 ngày, phân tích cơ cấu nhân sự theo phòng ban/độ tuổi/giới tính và thống kê chi phí tiền lương.
- **14. Tham số Hệ thống & Kiểm toán (System & Audit Trail):** 28 tham số động (lương cơ sở, mức giảm trừ gia cảnh, tỷ lệ đóng bảo hiểm, ngày chốt công,...); lưu vết nhật ký kiểm toán bất biến (*Audit Log*) ghi nhận các hành động đăng nhập, cập nhật hồ sơ và giao dịch quan trọng.

---

## 💻 Công Nghệ Sử Dụng (Tech Stack)

### Giao diện Người dùng (Frontend)
- **Framework & Bundler:** React.js 19 + Vite 8
- **Định tuyến:** React Router DOM v7
- **Giao diện & Biểu tượng:** Custom Modern UI / Glassmorphism Design System, Lucide React
- **Thông báo & Tương tác:** React Hot Toast, SweetAlert2
- **Xử lý Dữ liệu:** Axios, SheetJS (XLSX)
- **Chất lượng Mã nguồn:** Oxlint

### Máy chủ Dịch vụ & Cơ sở Dữ liệu (Backend)
- **Nền tảng:** Node.js + Express.js Framework (100% TypeScript)
- **ORM & Database Engine:** Prisma ORM + PostgreSQL
- **Xác thực & Bảo mật:** JSON Web Token (JWT), Bcrypt.js (Password Hashing)
- **Dịch vụ Email:** Nodemailer (Hỗ trợ SMTP SSL/TLS)

---

## 🚀 Hướng Dẫn Cài Đặt & Khởi Chạy (Installation & Setup)

### 1. Yêu cầu Môi trường (Prerequisites)
- **Node.js:** Phiên bản `v18.0.0` trở lên (Khuyến nghị bản LTS mới nhất).
- **PostgreSQL:** Phiên bản `14` trở lên (Đã cài đặt và đang chạy dịch vụ cơ sở dữ liệu).
- **Git:** Để quản lý và tải mã nguồn.

---

### 2. Khởi động Nhanh trên Windows (1-Click Launcher)
Nếu bạn đang sử dụng hệ điều hành Windows:
1. Mở file **`start_dev.bat`** (hoặc chạy lệnh `.\start_dev.ps1` trong PowerShell).
2. Trình khởi chạy sẽ tự động bật đồng thời cả **Backend API Server** (Port `5000`) và **Frontend Web App** (Port `5173`) trong hai cửa sổ riêng biệt.

---

### 3. Cài đặt Thủ công Từng Bước (Manual Setup)

#### Bước 3.1: Tải mã nguồn
```bash
git clone https://github.com/<your-username>/HRM-DATN.git
cd HRM-DATN
```

#### Bước 3.2: Cài đặt và cấu hình Backend
1. Di chuyển vào thư mục backend:
   ```bash
   cd hrm-backend
   ```
2. Cài đặt các gói thư viện phụ thuộc:
   ```bash
   npm install
   ```
3. Tạo tệp cấu hình môi trường `.env` trong thư mục `hrm-backend/`:
   ```env
   # Cổng kết nối Backend
   PORT=5000

   # Chuỗi kết nối Cơ sở dữ liệu PostgreSQL
   DATABASE_URL="postgresql://<db_user>:<db_password>@localhost:5432/<db_name>?schema=public"

   # Khóa bí mật ký mã hóa JWT
   JWT_SECRET="your_secure_jwt_secret_key"

   # Cấu hình dịch vụ Email thông báo (Tùy chọn)
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER="your_email@gmail.com"
   SMTP_PASS="your_app_password"
   EMAIL_FROM="Doanh nghiệp - Ban Nhân sự <your_email@gmail.com>"

   # Đường dẫn Cổng thông tin nhân viên
   PORTAL_URL="http://localhost:5173/employee/login"
   ```
   *(Lưu ý: Thay thế các giá trị `<db_user>`, `<db_password>`, `<db_name>` bằng thông tin kết nối PostgreSQL thực tế của bạn).*

4. Đồng bộ Schema Cơ sở dữ liệu và Khởi tạo dữ liệu mẫu:
   ```bash
   # Tạo các bảng cơ sở dữ liệu theo Prisma Schema
   npx prisma db push

   # Nạp dữ liệu mẫu ban đầu (Phòng ban, Vị trí, Tham số, Dữ liệu khởi tạo)
   npm run seed
   ```

5. Khởi động Backend API Server ở chế độ Development:
   ```bash
   npm run dev
   ```
   *Máy chủ API sẽ hoạt động tại:* `http://localhost:5000`

---

#### Bước 3.3: Cài đặt và cấu hình Frontend
1. Mở một cửa sổ Terminal mới và di chuyển vào thư mục frontend:
   ```bash
   cd hrm-frontend
   ```
2. Cài đặt các gói thư viện:
   ```bash
   npm install
   ```
3. Khởi động Frontend Web App:
   ```bash
   npm run dev
   ```
4. Truy cập ứng dụng trên trình duyệt web tại địa chỉ: `http://localhost:5173`

---

## 🌐 Danh Mục Đường Dẫn Truy Cập Hệ Thống

| Cổng chức năng | Đường dẫn (URL) | Mô tả |
|---|---|---|
| **Trang điều hướng Cổng** | `http://localhost:5173/` | Trang lựa chọn cổng truy cập hệ thống |
| **Cổng Quản trị (Admin / HR)** | `http://localhost:5173/login` | Dành cho Cán bộ Quản lý và Chuyên viên Nhân sự |
| **Cổng Nhân viên (ESS Portal)** | `http://localhost:5173/employee/login` | Dành cho Nhân viên xem công, phiếu lương, nộp đơn |
| **Cổng Tuyển dụng Công khai** | `http://localhost:5173/jobs` | Trang tuyển dụng dành cho Ứng viên nộp CV |
| **Tài liệu & Kiểm thử API (Swagger UI)** | `http://localhost:5000/api-docs` | Giao diện Swagger UI trực quan, kiểm thử trực tiếp các API hệ thống (hoặc `http://localhost:5000/api`) |

> **Lưu ý bảo mật về tài khoản đăng nhập:**  
> Dữ liệu tài khoản quản trị và nhân viên mẫu được thiết lập tự động trong quá trình chạy lệnh `npm run seed`. Để đảm bảo an toàn thông tin khi triển khai, vui lòng tham khảo tệp cấu hình nội bộ hoặc khởi tạo tài khoản quản trị mới thông qua bảng điều khiển quản trị. Khi nhân viên được cấp tài khoản mới hoặc đặt lại mật khẩu tạm, hệ thống sẽ tự động kích hoạt tính năng **bắt buộc thay đổi mật khẩu** ngay trong lần đăng nhập đầu tiên.

---

## 📁 Cấu Trúc Thư Mục Dự Án (Project Structure)

```text
HRM-DATN/
├── hrm-backend/                    # Máy chủ API (Node.js + Express + TypeScript)
│   ├── prisma/
│   │   └── schema.prisma           # Định nghĩa cấu trúc Database Models
│   ├── scripts/                    # Scripts nạp dữ liệu mẫu & kiểm thử nghiệp vụ
│   │   ├── seed_lla.ts             # Script nạp dữ liệu hệ thống mẫu
│   │   └── ...
│   ├── src/
│   │   ├── middlewares/            # Middleware xác thực JWT & phân quyền RBAC
│   │   ├── routes/                 # Các API Routes theo từng phân hệ
│   │   │   ├── administrative/     # Tuyến đường Tài sản, Quyết định nhân sự
│   │   │   ├── attendance/         # Tuyến đường Chấm công, Nghỉ phép, OT, Ngày lễ
│   │   │   ├── auth/               # Tuyến đường Xác thực, Đổi mật khẩu
│   │   │   ├── hr/                 # Tuyến đường Hồ sơ, Hợp đồng, Thôi việc, Onboarding
│   │   │   ├── payroll-kpi/        # Tuyến đường Tiền lương & Đánh giá KPI
│   │   │   ├── recruitment/        # Tuyến đường Tuyển dụng & ATS
│   │   │   └── system/             # Tuyến đường Báo cáo, Tham số, Audit Log
│   │   └── index.ts                # Entrypoint cấu hình Express server
│   └── package.json
│
├── hrm-frontend/                   # Giao diện người dùng Web App (React + Vite)
│   ├── public/                     # Tài nguyên tĩnh
│   ├── src/
│   │   ├── components/             # Các thành phần giao diện tái sử dụng
│   │   ├── layouts/                # Bố cục giao diện (AppLayout, TopHeader, Sidebar)
│   │   ├── pages/                  # Các trang chức năng
│   │   │   ├── candidate/          # Giao diện Cổng tuyển dụng Ứng viên
│   │   │   ├── employee/           # Giao diện Cổng Tự phục vụ Nhân viên (ESS)
│   │   │   └── internal/           # Giao diện Cổng Quản trị Nội bộ (Admin/HR)
│   │   ├── utils/                  # Thư viện tiện ích, định dạng tiền tệ, ngày tháng
│   │   ├── App.jsx                 # Cấu hình Router toàn hệ thống
│   │   └── main.jsx                # Entrypoint ứng dụng React
│   └── package.json
│
├── docs/                           # Hồ sơ Đồ án Tốt nghiệp & Tài liệu Nghiệp vụ
│   ├── Ho_So_DATN/                 # 14 Biểu mẫu hồ sơ ĐATN chuẩn quy chế ĐHXDHN
│   ├── Tài liệu BRD/               # Tài liệu yêu cầu nghiệp vụ doanh nghiệp
│   ├── Tài liệu ERD/               # Mô hình cơ sở dữ liệu quan hệ (ERD)
│   ├── Các biểu đồ/                # 144 Biểu đồ UML (Use Case, Sequence, Activity, Class)
│   └── README.md                   # Chỉ mục tra cứu tài liệu đồ án
│
├── start_dev.bat                   # Phím tắt khởi động 1-Click trên Windows
├── start_dev.ps1                   # Script khởi động tự động qua PowerShell
└── README.md                       # Tài liệu giới thiệu & hướng dẫn cài đặt hệ thống
```

---

## 📖 Tài Liệu Tham Khảo (Documentation)

Hệ thống tài liệu hoàn chỉnh của dự án được lưu trữ chi tiết trong thư mục `docs/`:
- 👉 **[Cổng Tra Cứu Tài Liệu Đồ Án (docs/README.md)](./docs/README.md)**: Chỉ mục toàn diện bộ hồ sơ ĐATN, 14 biểu mẫu quy định và thuyết minh chi tiết.
- **Tài liệu Hướng dẫn Sử dụng Chi tiết:**
  - [Cẩm nang Vận hành Cổng Quản trị Nội bộ](./docs/Huong_Dan_Su_Dung/admin_portal_guide.md)
  - [Cẩm nang Dành cho Nhân viên (Cổng ESS)](./docs/Huong_Dan_Su_Dung/employee_portal_guide.md)
  - [Cẩm nang Dành cho Ứng viên (Cổng Tuyển dụng)](./docs/Huong_Dan_Su_Dung/candidate_portal_guide.md)

---

## 📄 Giấy Phép & Bản Quyền (License)

Dự án được phát triển phục vụ mục đích học thuật và nghiên cứu trong khuôn khổ Đồ án Tốt nghiệp Đại học. Mã nguồn được phân phối dưới giấy phép **MIT License**.
