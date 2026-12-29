# Mẫu ĐATN-01: NHIỆM VỤ ĐỒ ÁN TỐT NGHIỆP

**TRƯỜNG ĐẠI HỌC XÂY DỰNG HÀ NỘI**  
**KHOA CÔNG NGHỆ THÔNG TIN**  
**NHÓM CHUYÊN MÔN: CÔNG NGHỆ PHẦN MỀM**  

*(Ban hành kèm theo Quy định số 483/QĐ-ĐHXDHN ngày 20 tháng 03 năm 2026 của Hiệu trưởng Trường Đại học Xây dựng Hà Nội)*

---

| Thông tin | Nội dung | Thông tin | Nội dung |
|---|---|---|---|
| **Họ và tên sinh viên** | Lê Hữu Trúc | **Mã SV** | 0106267 |
| **Lớp** | 67PM2 | **Khóa** | 67 (2022 – 2027) |
| **Ngành / Chuyên ngành** | Công nghệ Thông tin / Công nghệ phần mềm | **Hệ đào tạo** | Kỹ sư – Đại học chính quy (24 tuần) |
| **Tên đề tài ĐATN** | Phân tích, thiết kế và xây dựng Hệ thống Quản trị Nguồn nhân lực tích hợp Chấm công, Tính lương và Đánh giá hiệu suất KPI tại Công ty TNHH Thương mại Dịch vụ và Công nghệ LLA | **Đợt ĐATN** | Đợt 1 năm học 2026 – 2027 (`DATN2026-1`) |
| **Khoa** | Công nghệ Thông tin | **Nhóm chuyên môn** | Công nghệ Phần mềm |
| **GV hướng dẫn** | ThS. Nguyễn Hồng Hạnh | **Email / ĐT** | *(Theo phân công của Khoa)* |
| **GV đồng hướng dẫn** | *(Không có)* | **Địa điểm thực hiện** | Trường Đại học Xây dựng Hà Nội |
| **Thời gian thực hiện** | 03/08/2026 – 24/01/2027 (24 tuần) | **Doanh nghiệp khảo sát** | Công ty TNHH Thương mại Dịch vụ và Công nghệ LLA |

---

### 1. Mục tiêu và yêu cầu của ĐATN
- **Mục tiêu:** Phân tích, thiết kế và xây dựng hoàn chỉnh **Hệ thống Quản trị Nguồn nhân lực Doanh nghiệp (Enterprise HRM)** đa cổng, số hóa trọn vẹn vòng đời nhân sự từ tuyển dụng đến thôi việc, đáp ứng các quy định pháp luật lao động hiện hành tại Việt Nam.
- **Yêu cầu kỹ thuật và nghiệp vụ:**
  - Kiến trúc phân tách 3 cổng người dùng rõ ràng: **Cổng Quản trị Doanh nghiệp**, **Cổng Nhân viên Tự phục vụ (ESS)** và **Cổng Tuyển dụng Công khai**; đảm bảo bảo mật đa tầng (JWT 3 ngữ cảnh có `tokenVersion`, tách cổng đăng nhập, đổi mật khẩu lần đầu bắt buộc, phân quyền vai trò RBAC rút gọn (`ADMIN`, `EMPLOYEE`, `CANDIDATE`), chống xem trộm dữ liệu Anti-IDOR, Signed URL JWT tải tệp bảo mật và Nhật ký kiểm toán 8 phân hệ nghiệp vụ).
  - Thiết kế cơ sở dữ liệu quan hệ chuẩn hóa trên **PostgreSQL** kết hợp **Prisma ORM 7** gồm **41 bảng thực thể và 43 quan hệ khóa ngoại**, bảo đảm toàn vẹn dữ liệu và chống vòng lặp phân cấp cây tổ chức.
  - Tuân thủ chính xác nghiệp vụ và pháp luật lao động: Bộ luật Lao động 2019 (thử việc, tái ký hợp đồng Điều 20, 3 trần làm thêm giờ Điều 107, ngày nghỉ lễ Điều 112, báo trước và quyết toán thôi việc Điều 35 & 48), Nghị định 293/2025/NĐ-CP (mức trần BHTN 106,2 triệu đồng/tháng từ 01/01/2026), Nghị định 13/2023/NĐ-CP (đồng thuận xử lý dữ liệu cá nhân) và quy chế tính lương doanh nghiệp LLA (tách chặng hợp đồng, 3 quỹ bảo hiểm tách riêng BHXH 8% / BHYT 1,5% / BHTN 1%, Quỹ Công đoàn, kiểm tra chéo Pre-lock Check, xuất Excel 24 cột, danh sách chuyển khoản ngân hàng và biểu mẫu BHXH D02-LT).
  - Xây dựng đầy đủ bộ hồ sơ phân tích – thiết kế chuẩn UML 2.5 (Use Case 3 cấp, Sequence theo mô hình BCE, Activity Swimlane, Class Diagram 3 ngăn và ERD Crow's Foot) kèm kiểm thử End-to-End toàn diện.

### 2. Phạm vi, nội dung công việc và sản phẩm cần nộp
- **Phạm vi và nội dung công việc (14 phân hệ trên 3 cổng):**
  1. Xác thực tách cổng, đổi mật khẩu lần đầu bắt buộc & phân quyền 3 vai trò (`ADMIN`, `EMPLOYEE`, `CANDIDATE`).
  2. Cơ cấu Tổ chức (Phòng ban, định biên, nhập/xuất Excel, Vị trí chức danh & Sơ đồ cây phân cấp).
  3. Tuyển dụng & ATS (Yêu cầu tuyển dụng kiểm tra định biên, phễu Kanban 6 cột, Lịch phỏng vấn & đánh giá Magic Link 24h, Thư mời nhận việc Offer & tiến trình tự đóng quá hạn mỗi 15 phút).
  4. Hội nhập nhân sự mới (Tiếp nhận Pre-Onboarding 1-chạm tạo Nhân viên/Hợp đồng/Tài khoản, danh mục 4 nhóm & quy tắc tạm giữ lương quá 7 ngày).
  5. Hồ sơ nhân sự cốt lõi (Core HR 15 mục, Quyết định nhân sự 8 loại & phụ lục tự động, Hợp đồng lao động & cảnh báo 30 ngày, Xét duyệt yêu cầu đổi hồ sơ 2 tầng).
  6. Chấm công & Làm thêm giờ OT (Import log máy chấm công UTC+7, giải trình 3 nhóm Quên chấm / Đi muộn / Về sớm với hạn mức 3 lần/tháng cho đi muộn & về sớm, Ca làm việc, quản lý OT 3 trần Điều 107 — 4h/12h ngày, 40h/tháng, 200h/năm & đối soát giờ ra thực tế).
  7. Nghỉ phép & Lịch nghỉ Lễ, Tết (Loại nghỉ tự sinh mã, chính sách thâm niên, phê duyệt/thu hồi đồng bộ bảng công & hoàn quỹ phép).
  8. Đánh giá hiệu suất KPI (Mẫu tiêu chí tổng trọng số 100%, giao mục tiêu, tự đánh giá 3 hướng đo khóa chỉ tiêu/trọng số, chấm điểm xếp loại A/B/C/D & đồng bộ thưởng lương).
  9. Tiền lương & Phúc lợi LLA (Công chuẩn động Thứ 7 cách tuần, tách chặng hợp đồng, 3 quỹ BHXH/BHYT/BHTN, Pre-lock Check, khóa sổ kỳ lương, xuất Excel 24 cột, chuyển khoản ngân hàng & BHXH D02-LT).
  10. Quản lý Tài sản & Thiết bị IT (Kho thiết bị SKU/Serial theo 8 nhóm `AssetCategory`, cấp phát đa danh mục/Combo BM-01, thu hồi BM-02 & theo dõi bồi thường thiệt hại).
  11. Thôi việc & Bàn giao (13 đầu việc 4 nhóm, chốt chặn 100% tài sản, quyết toán Điều 48 & tiến trình tự động khóa tài khoản lúc 18:00 UTC+7).
  12. Bảng điều khiển điều hành, Radar Tuân thủ Pháp luật 2026, Báo cáo 7 Tab (xuất Excel 8 sheet), Tham số nghiệp vụ động 5 nhóm, Signed URL JWT & Nhật ký kiểm toán 8 phân hệ nghiệp vụ.
  13. Cổng Nhân viên Tự phục vụ (ESS): Tổng quan cá nhân, Chấm công chỉ đọc – Giải trình – OT, Nghỉ phép, Phiếu lương A4 bảo mật Anti-IDOR, Tự đánh giá KPI & Hồ sơ cá nhân 10 Tab.
  14. Cổng Tuyển dụng Công khai: Tìm việc & nộp CV không cần OTP, Đăng ký tài khoản OTP 6 số (cooldown 60s/hạn 5 phút), Tra cứu tiến độ, Phản hồi Magic Link & Khai báo Pre-Onboarding.
- **Sản phẩm cần nộp:**
  - 01 Quyển Thuyết minh ĐATN theo Mẫu ĐATN-14 (bản `.docx` và `.pdf`, nội dung chính ≤ 150 trang A4).
  - Bộ mã nguồn hoàn chỉnh (`hrm-backend` và `hrm-frontend`) kèm `schema.prisma`, dữ liệu mẫu và tài liệu API Swagger.
  - Bộ hồ sơ thiết kế & 5 bộ biểu đồ UML 2.5 chuẩn Draw.io (Use Case, Sequence BCE, Activity Swimlane, Class Diagram, ERD Crow's Foot).
  - Nhật ký thực hiện ĐATN (Mẫu ĐATN-02), danh mục hồ sơ minh chứng (Mẫu ĐATN-09) và Slide bảo vệ.

### 3. Dữ liệu đầu vào, tiêu chuẩn/quy chuẩn và công cụ sử dụng
- **Quy chuẩn & văn bản pháp lý:** Bộ luật Lao động 45/2019/QH14; Luật Bảo hiểm xã hội 41/2024/QH15; Nghị định 293/2025/NĐ-CP; Nghị định 13/2023/NĐ-CP; Quy chế nhân sự & tính lương doanh nghiệp LLA; chuẩn UML 2.5 và IEEE 830.
- **Công cụ & công nghệ:** Node.js v20+, TypeScript 5, Express 5.2.1, Prisma ORM 7.9.1, PostgreSQL 16, React 19.2.8, Vite 8.2.0, Axios, SheetJS (`xlsx`), Nodemailer, Swagger UI, Draw.io, Visual Studio Code, Git/GitHub.

### 4. Kế hoạch / mốc tiến độ dự kiến (24 tuần: 03/08/2026 – 24/01/2027)

| STT | Kế hoạch (Khối lượng / sản phẩm dự kiến) | Thời gian (Mốc) | Ghi chú |
|:---:|---|---|---|
| 1 | Nhận GVHD, trao đổi định hướng đề tài và thống nhất phạm vi bài toán HRM | 03/08/2026 – 09/08/2026 | Tuần 1 |
| 2 | Xét giao đề tài, phê duyệt Nhiệm vụ ĐATN (Mẫu ĐATN-01), lập kế hoạch 24 tuần, khảo sát quy chế LLA | 10/08/2026 – 30/08/2026 | Tuần 2 – 4 |
| 3 | Phân tích nghiệp vụ 14 phân hệ, hoàn thiện Use Case 3 cấp, Activity và thiết kế CSDL 41 bảng (ERD & `schema.prisma`) | 31/08/2026 – 20/09/2026 | Tuần 5 – 7 |
| 4 | Báo cáo kết quả phân tích – thiết kế hệ thống và mô hình dữ liệu | **21/09/2026 – 27/09/2026** | **Đánh giá đầu kỳ M1 (20%)** |
| 5 | Xây dựng Backend API (Express 5 + Prisma 7), bảo mật JWT/Phân quyền 3 vai trò/Signed URL và các phân hệ Tổ chức, Tuyển dụng, Hội nhập, Core HR, Chấm công – Nghỉ phép – OT | 28/09/2026 – 25/10/2026 | Tuần 9 – 12 |
| 6 | Xây dựng Động cơ Tính lương LLA (3 quỹ BH, Pre-lock, D02-LT), KPI, Tài sản, Thôi việc & Cron 18:00, Radar Tuân thủ 2026 | 26/10/2026 – 01/11/2026 | Tuần 13 |
| 7 | Báo cáo tiến độ triển khai Backend, chạy thử API trên Swagger/Postman và nghiệm thu giữa kỳ | **02/11/2026 – 15/11/2026** | **Đánh giá giữa kỳ M2 (30%)** |
| 8 | Hoàn thiện giao diện Frontend 3 cổng trên React 19 + Vite 8 (Cổng Quản trị, Cổng ESS, Cổng Ứng viên) | 16/11/2026 – 22/11/2026 | Tuần 16 |
| 9 | Tích hợp toàn diện Frontend – Backend, kiểm thử bảo mật Anti-IDOR, tối ưu hiệu năng | 23/11/2026 – 29/11/2026 | Tuần 17 |
| 10 | Kiểm thử E2E toàn hệ thống (55+ kịch bản), hoàn thiện 5 bộ biểu đồ Draw.io UML 2.5, viết quyển Thuyết minh Mẫu ĐATN-14 và kiểm tra liêm chính học thuật | 30/11/2026 – 17/01/2027 | Tuần 18 – 23 |
| 11 | Nộp quyển Báo cáo tổng kết (BCTK), bộ hồ sơ minh chứng và tham gia bảo vệ sơ khảo | **18/01/2027 – 22/01/2027** | **Nộp BCTK & Bảo vệ sơ khảo** |
| 12 | Trình bày và bảo vệ Đồ án tốt nghiệp chính thức trước Hội đồng | **23/01/2027 – 24/01/2027** | **Bảo vệ tốt nghiệp M3 (50%)** |

---

*Hà Nội, ngày 10 tháng 08 năm 2026*

| Sinh viên | GV hướng dẫn | Chủ tịch Hội đồng |
|:---:|:---:|:---:|
| *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* | *(Ký, ghi rõ họ tên)* |
| **Lê Hữu Trúc** | **ThS. Nguyễn Hồng Hạnh** | **TS. Lê Văn D** |
