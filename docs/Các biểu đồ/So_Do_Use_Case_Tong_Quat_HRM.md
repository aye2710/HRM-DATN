# BỘ HỒ SƠ SƠ ĐỒ USE CASE 3 CẤP ĐỘ & ĐẶC TẢ CHI TIẾT TOÀN DIỆN HỆ THỐNG HRM
## TỔ CHỨC THEO MÔ HÌNH: SƠ ĐỒ CẤP 1 -> SƠ ĐỒ CẤP 2 -> SƠ ĐỒ CẤP 3 -> ĐẶC TẢ NGHIỆP VỤ CHI TIẾT NGAY DƯỚI SƠ ĐỒ CẤP 3

> **Dự án ĐATN:** Hệ Thống Quản Trị Nguồn Nhân Lực Doanh Nghiệp (Enterprise HRM SaaS)  
> **Sinh viên thực hiện:** Lê Hữu Trúc | **Lớp:** 66PM1 | **Khoa:** CNTT - ĐHXDHN  
> **Quy chuẩn bố cục tài liệu:**  
> 1. **Cấp 1 (System Level):** Sơ đồ Use Case Tổng quát toàn hệ thống (3 Actor -> Phân hệ lớn).  
> 2. **Cấp 2 (Module Level):** Sơ đồ Use Case Phân rã từng Phân hệ lớn (Actor -> Cụm màn hình/chức năng).  
> 3. **Cấp 3 (Detailed Level):** Sơ đồ Use Case Chi tiết cho từng màn hình (Actor -> Hành động con cụ thể: Thêm, Sửa, Xóa, Khóa, Tìm kiếm...).  
> 4. **Đặc tả nghiệp vụ chi tiết:** Được đặt **ngay dưới Sơ đồ Cấp 3 tương ứng**, bóc tách đầy đủ từng ca sử dụng con bằng ngôn ngữ nghiệp vụ thuần túy.

---

# PHẦN 1: MÔ HÌNH 3 TÁC NHÂN CHÍNH (PRIMARY ACTORS)

| STT | Tác nhân (Actor) | Biểu tượng | Phạm vi truy cập | Vai trò & Trách nhiệm nghiệp vụ |
| :-: | :--- | :---: | :--- | :--- |
| **1** | **Ứng viên** *(Candidate)* | | Cổng Tuyển dụng Công khai (`/`) | Tra cứu vị trí việc làm, nộp hồ sơ CV (không cần OTP, chặn spam 60s khi gửi OTP), đăng ký tài khoản bằng OTP 6 số, theo dõi tiến độ phỏng vấn, phản hồi qua Magic Link (GET chỉ đọc, POST xác nhận) và khai báo hồ sơ Pre-Onboarding. |
| **2** | **Nhân viên** *(Employee)* | | Cổng Tự phục vụ (`/employee`) | Bắt buộc đổi mật khẩu lần đầu nếu cần, xem Dashboard ESS, tra cứu công chỉ đọc (Lịch/Bảng), gửi giải trình 3 loại & đơn OT, quản lý hồ sơ 10 Tab (3 tầng sửa), nộp đơn nghỉ phép, xem & in Phiếu lương A4 (không PIT) và tự đánh giá KPI. |
| **3** | **Quản trị viên** *(Admin)* | | Cổng Quản trị Doanh nghiệp (`/admin`, `/internal`) | Vận hành toàn diện các phân hệ: Dashboard điều hành, Cơ cấu tổ chức (Bulk Import Excel), ATS Kanban 6 cột, Hội nhập 4 nhóm & BOD Override, Hồ sơ 15 mục & Quyết định (8 loại)/Hợp đồng (kèm Đánh giá thử việc), Chấm công (Import máy chấm công `.xlsx/.csv` UTC+7)/Ca/Lễ, Nghỉ phép/Chính sách phép & OT, KPI & Thưởng KPI, Kỳ lương & Bảng lương LLA (tách 3 quỹ BH, Công đoàn, không PIT, xuất Excel 24 cột), Kho tài sản SKU/Serial & Bàn giao/Thu hồi BM-01/02, Thôi việc & Cron 18:00, Báo cáo 7 Tab (8 sheet), Tham số động & Nhật ký kiểm toán 9 phân hệ. |

---

# PHẦN 2: SƠ ĐỒ USE CASE CẤP 1 - TỔNG QUÁT TOÀN HỆ THỐNG (SYSTEM LEVEL)

```mermaid
flowchart LR
    CAND["Ứng viên\n(Candidate)"]
    EMP["Nhân viên\n(Employee)"]
    ADMIN["Quản trị viên\n(Admin / HR / Manager)"]

    subgraph HRM_SYSTEM ["HỆ THỐNG QUẢN TRỊ NGUỒN NHÂN LỰC DOANH NGHIỆP (ENTERPRISE HRM)"]
        
        subgraph PORTAL_CAND ["CỔNG TUYỂN DỤNG CÔNG KHAI (Candidate Portal)"]
            UC_C1(["Tìm kiếm việc làm & Nộp hồ sơ"])
            UC_C2(["Tra cứu tiến trình & Phản hồi Offer"])
            UC_C3(["Khai báo thông tin nhận việc (Pre-Onboarding)"])
        end

        subgraph PORTAL_EMP ["CỔNG NHÂN VIÊN TỰ PHỤC VỤ (Employee ESS Portal)"]
            UC_E0(["Tổng quan ESS & Đổi mật khẩu lần đầu"])
            UC_E1(["Chấm công chỉ đọc, Giải trình 3 loại & Đăng ký OT"])
            UC_E2(["Quản lý hồ sơ 10 Tab (3 tầng sửa & Đề nghị HR duyệt)"])
            UC_E3(["Quản lý nghỉ phép & Quỹ phép thâm niên"])
            UC_E4(["Tra cứu & In phiếu lương điện tử A4 (Không PIT)"])
            UC_E5(["Mục tiêu & Tự đánh giá KPI"])
        end

        subgraph PORTAL_ADMIN ["CỔNG QUẢN TRỊ DOANH NGHIỆP (Admin / Internal Portal)"]
            UC_M0(["0. Dashboard Điều hành Tổng quan"])
            UC_M1(["1. Quản lý Cơ cấu Tổ chức (Bulk Import Excel)"])
            UC_M2(["2. Quản lý Tuyển dụng & ATS Kanban 6 cột"])
            UC_M3(["3. Quản lý Hội nhập (Pre-Onboarding & Checklist 4 nhóm)"])
            UC_M4(["4. Quản lý Nhân sự 15 mục, Quyết định & HĐLĐ (Thử việc)"])
            UC_M5(["5. Quản lý Chấm công (Import máy UTC+7), Ca làm & OT"])
            UC_M6(["6. Quản lý Nghỉ phép, Chính sách phép & Ngày lễ"])
            UC_M7(["7. Quản lý Đánh giá Hiệu suất KPI & Thưởng KPI"])
            UC_M8(["8. Quản lý Kỳ lương & Bảng lương LLA (Tách BH, Không PIT)"])
            UC_M9(["9. Quản lý Kho SKU/Serial & Bàn giao/Thu hồi BM-01/02"])
            UC_M10(["10. Quản lý Thôi việc, Bàn giao & Cron khóa 18:00"])
            UC_M11(["11. Báo cáo 7 Tab (8 sheet), Tham số & Audit Log 9 phân hệ"])
        end

        UC_AUTH(["Xác thực đa cổng (Portal Check ADMIN/EMPLOYEE, OTP 60s, Đổi MK lần đầu)"])
    end

    CAND --> UC_AUTH
    CAND --> UC_C1
    CAND --> UC_C2
    CAND --> UC_C3

    EMP --> UC_AUTH
    EMP --> UC_E0
    EMP --> UC_E1
    EMP --> UC_E2
    EMP --> UC_E3
    EMP --> UC_E4
    EMP --> UC_E5

    ADMIN --> UC_AUTH
    ADMIN --> UC_M0
    ADMIN --> UC_M1
    ADMIN --> UC_M2
    ADMIN --> UC_M3
    ADMIN --> UC_M4
    ADMIN --> UC_M5
    ADMIN --> UC_M6
    ADMIN --> UC_M7
    ADMIN --> UC_M8
    ADMIN --> UC_M9
    ADMIN --> UC_M10
    ADMIN --> UC_M11

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef auth fill:#dc2626,stroke:#f87171,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef ucCand fill:#f0fdf4,stroke:#16a34a,stroke-width:1.5px,color:#14532d;
    classDef ucEmp fill:#eff6ff,stroke:#2563eb,stroke-width:1.5px,color:#1e3a8a;
    classDef ucAdmin fill:#faf5ff,stroke:#7c3aed,stroke-width:1.5px,color:#4c1d95;

    class CAND,EMP,ADMIN actor;
    class UC_AUTH auth;
    class UC_C1,UC_C2,UC_C3 ucCand;
    class UC_E0,UC_E1,UC_E2,UC_E3,UC_E4,UC_E5 ucEmp;
    class UC_M0,UC_M1,UC_M2,UC_M3,UC_M4,UC_M5,UC_M6,UC_M7,UC_M8,UC_M9,UC_M10,UC_M11 ucAdmin;
```

---

# PHẦN 3: SƠ ĐỒ CẤP 2, SƠ ĐỒ CẤP 3 & ĐẶC TẢ CHI TIẾT TỪNG PHÂN HỆ

---

## 3.1. PHÂN HỆ 1: CƠ CẤU TỔ CHỨC (ORGANIZATION MANAGEMENT)

### 3.1.0. Sơ đồ Use Case Cấp 2: Phân hệ Cơ cấu Tổ chức
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_ORG ["PHÂN HỆ: CƠ CẤU TỔ CHỨC (Organization Management)"]
        UC_SUB_DEPT(["Quản lý Phòng ban (kèm Bulk Import Excel)"])
        UC_SUB_POS(["Quản lý Vị trí Chức danh & Dải lương (kèm Bulk Import Excel)"])
        UC_SUB_CHART(["Xem & Tra cứu Sơ đồ Cây Tổ chức"])
    end

    ADMIN --> UC_SUB_DEPT
    ADMIN --> UC_SUB_POS
    ADMIN --> UC_SUB_CHART

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_DEPT,UC_SUB_POS,UC_SUB_CHART uc;
```

---

### 3.1.1. Chức năng Quản lý Phòng ban (`Departments.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quản lý Phòng ban
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_DEPT ["CHỨC NĂNG: QUẢN LÝ PHÒNG BAN (Departments)"]
        UC1(["UC-ORG-01-01: Xem danh sách phòng ban"])
        UC2(["UC-ORG-01-02: Tìm kiếm & Lọc phòng ban"])
        UC3(["UC-ORG-01-03: Thêm mới & Bulk Import Excel phòng ban"])
        UC4(["UC-ORG-01-04: Cập nhật thông tin (kiểm tra vòng lặp & hạ quota)"])
        UC5(["UC-ORG-01-05: Khóa / Mở khóa phòng ban"])
        UC6(["UC-ORG-01-06: Xóa đơn lẻ / Xóa hàng loạt phòng ban"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5
    ADMIN --> UC6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5,UC6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ORG-01-01: Xem danh sách phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-01` |
| **Tên Use Case** | Xem danh sách phòng ban |
| **Mục tiêu** | Theo dõi toàn bộ cơ cấu các phòng ban hiện hữu, người đứng đầu phụ trách và tỷ lệ lấp đầy định biên nhân sự. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng đã đăng nhập hệ thống và có quyền quản lý tổ chức. |
| **Kích hoạt (Trigger)** | Chọn chức năng "Phòng ban" trong menu Cơ cấu Tổ chức. |
| **Luồng chính (Basic Flow)** | 1. Người dùng chọn chức năng "Phòng ban" trên menu điều hướng.<br>2. Hệ thống tải và hiển thị danh mục phòng ban: Mã phòng ban, Tên phòng ban, Người quản lý, Tiến độ Định biên (% nhân sự thực tế / định biên tối đa được duyệt kèm thanh tiến độ), Trạng thái hoạt động.<br>3. Hệ thống sắp xếp danh sách theo thứ tự mã phòng ban và tự động phân trang (10 phòng ban/trang). |
| **Luồng thay thế** | Nếu chưa có dữ liệu, hiển thị thông báo: *"Chưa có dữ liệu phòng ban. Bấm '+ Thêm phòng ban' để khởi tạo."*. |
| **Luồng ngoại lệ** | Người dùng không có quyền truy cập $\rightarrow$ Hệ thống thông báo từ chối quyền. |
| **Hậu điều kiện** | Người dùng nắm bắt được cơ cấu phòng ban và tình trạng định biên nhân sự toàn công ty. |

##### UC-ORG-01-02: Tìm kiếm & Lọc phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-02` |
| **Tên Use Case** | Tìm kiếm & Lọc phòng ban |
| **Mục tiêu** | Tra cứu nhanh chóng phòng ban theo tên gọi, mã viết tắt hoặc trạng thái mà không phải tìm qua nhiều trang. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Danh sách phòng ban đã hiển thị trên màn hình. |
| **Kích hoạt (Trigger)** | Người dùng nhập từ khóa vào ô tìm kiếm hoặc chọn lọc trạng thái. |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhập từ khóa tìm kiếm (theo tên phòng ban hoặc mã viết tắt, ví dụ: *"Kỹ thuật"*, *"DEV"*).<br>2. Hệ thống so khớp từ khóa không phân biệt hoa thường và lọc tức thì các phòng ban phù hợp.<br>3. Hệ thống tự động chuyển số trang hiển thị về trang 1 và hiển thị tổng số kết quả tìm thấy. |
| **Luồng thay thế** | Kết hợp lọc theo trạng thái "Đang hoạt động" hoặc "Ngừng hoạt động" $\rightarrow$ Hệ thống lọc đồng thời cả 2 điều kiện. |
| **Luồng ngoại lệ** | Không có phòng ban khớp từ khóa $\rightarrow$ Thông báo: *"Không tìm thấy phòng ban nào phù hợp."*. |
| **Hậu điều kiện** | Bảng danh sách hiển thị đúng tập phòng ban người dùng cần tra cứu. |

##### UC-ORG-01-03: Thêm mới phòng ban & Gán định biên

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-03` |
| **Tên Use Case** | Thêm mới phòng ban & Gán định biên |
| **Mục tiêu** | Khởi tạo đơn vị mới vào sơ đồ cây tổ chức và ấn định chỉ tiêu định biên nhân sự tối đa (`quota`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng có quyền thêm mới tổ chức. |
| **Kích hoạt (Trigger)** | Người dùng nhấn nút **"+ Thêm phòng ban"**. |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhấn nút "+ Thêm phòng ban".<br>2. Hệ thống hiển thị biểu mẫu, tự động điền sẵn Định mức nhân sự mặc định = 15 người và Trạng thái = Đang hoạt động.<br>3. Người dùng nhập Tên phòng ban (ví dụ: *"Phòng Truyền thông & Thương hiệu"*).<br>4. Hệ thống tự động gợi ý Mã phòng ban viết tắt (ví dụ: `MKT`), kiểm tra trùng lặp thời gian thực.<br>5. Người dùng kiểm tra mã, chọn Người quản lý, điều chỉnh Định biên và chọn Phòng ban cha (nếu trực thuộc).<br>6. Người dùng nhấn "Lưu thông tin".<br>7. Hệ thống kiểm tra hợp lệ: Mã và Tên không được để trống, Mã chưa từng tồn tại, Định biên là số nguyên dương $\ge 1$.<br>8. Hệ thống lưu phòng ban mới, thông báo thành công: *"Thêm mới phòng ban thành công!"* và cập nhật lên bảng danh sách. |
| **Luồng thay thế** | Không chọn phòng ban cha $\rightarrow$ Hệ thống ghi nhận phòng ban này là nhánh cây độc lập cao nhất. |
| **Luồng ngoại lệ** | - Trùng mã phòng ban $\rightarrow$ Báo lỗi: *"Mã phòng ban đã tồn tại trong hệ thống, vui lòng nhập mã khác."*.<br>- Định biên $\le 0$ $\rightarrow$ Báo lỗi: *"Định mức nhân sự phải là số nguyên dương từ 1 trở lên."*. |
| **Hậu điều kiện** | Phòng ban mới xuất hiện trong cơ cấu tổ chức, sẵn sàng tiếp nhận nhân sự và tuyển dụng. |

##### UC-ORG-01-04: Cập nhật thông tin phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-04` |
| **Tên Use Case** | Cập nhật thông tin phòng ban |
| **Mục tiêu** | Điều chỉnh tên đơn vị, Trưởng phòng, nâng/hạ định biên hoặc luân chuyển đơn vị cấp trên trực tiếp. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Phòng ban cần chỉnh sửa đang tồn tại. |
| **Kích hoạt (Trigger)** | Người dùng nhấn biểu tượng "Chỉnh sửa" tại dòng phòng ban. |
| **Luồng chính (Basic Flow)** | 1. Người dùng chọn biểu tượng "Chỉnh sửa" tại phòng ban tương ứng.<br>2. Hệ thống nạp toàn bộ thông tin hiện tại vào biểu mẫu.<br>3. Người dùng thay đổi thông tin (Quota, Người quản lý, Đơn vị cấp trên) và nhấn "Lưu thay đổi".<br>4. Hệ thống kiểm tra quy tắc cấu trúc cây: không tự chọn chính mình làm cha; không chọn phòng ban cấp dưới trực thuộc làm cha (chống vòng lặp tổ chức).<br>5. Hệ thống lưu thay đổi và thông báo: *"Cập nhật thông tin phòng ban thành công!"*. |
| **Luồng ngoại lệ** | - Tự chọn chính mình làm cha $\rightarrow$ Báo lỗi: *"Phòng ban không thể làm phòng ban cha của chính nó."*.<br>- Chọn phòng con làm phòng cha $\rightarrow$ Báo lỗi: *"Không thể thiết lập phòng ban cấp dưới làm phòng ban cha (phát hiện vòng lặp phân cấp tổ chức)."*. |
| **Hậu điều kiện** | Cơ cấu tổ chức cập nhật thông tin mới, sơ đồ cây tự động điều chỉnh nhánh phân cấp. |

##### UC-ORG-01-05: Khóa / Mở khóa phòng ban (ACTIVE <-> INACTIVE)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-05` |
| **Tên Use Case** | Khóa / Mở khóa phòng ban (ACTIVE <-> INACTIVE) |
| **Mục tiêu** | Chuyển đổi qua lại trạng thái hoạt động (`ACTIVE` <-> `INACTIVE`) của phòng ban mà không làm mất dữ liệu lịch sử nhân sự cũ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Phòng ban đang tồn tại trong hệ thống. |
| **Kích hoạt (Trigger)** | Người dùng nhấn biểu tượng Khóa / Mở khóa tại cột thao tác. |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhấn biểu tượng Khóa / Mở khóa tại dòng phòng ban.<br>2. Hệ thống hiển thị hộp thoại xác nhận chuyển đổi trạng thái hoạt động.<br>3. Người dùng nhấn "Xác nhận".<br>4. Hệ thống đảo cờ trạng thái phòng ban (`ACTIVE <-> INACTIVE`) trực tiếp (không chặn theo dữ liệu phụ thuộc), cập nhật huy hiệu màu sắc và thông báo thành công. |
| **Luồng ngoại lệ** | Không tìm thấy phòng ban hợp lệ $\rightarrow$ Hệ thống báo lỗi và giữ nguyên trạng thái cũ. |
| **Hậu điều kiện** | Phòng ban chuyển sang trạng thái mới; nếu `INACTIVE`, đơn vị sẽ ẩn khỏi danh sách chọn khi mở tuyển dụng mới. |

##### UC-ORG-01-06: Xóa phòng ban (Hard Delete)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-01-06` |
| **Tên Use Case** | Xóa phòng ban (Hard Delete) |
| **Mục tiêu** | Xóa vĩnh viễn các phòng ban tạo nhầm hoặc phòng ban trống không còn nhu cầu sử dụng. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng có quyền Quản trị viên cấp cao. |
| **Kích hoạt (Trigger)** | Người dùng nhấn biểu tượng Thùng rác đỏ. |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhấn biểu tượng Thùng rác tại dòng phòng ban cần xóa.<br>2. Hệ thống hiển thị cảnh báo nghiêm trọng: *"Hành động này sẽ xóa vĩnh viễn phòng ban khỏi hệ thống và không thể hoàn tác. Bạn có chắc chắn muốn tiếp tục?"*.<br>3. Người dùng nhấn "Xác nhận xóa".<br>4. Hệ thống kiểm tra an toàn 4 chốt chặn nghiệp vụ: không có nhân viên đang làm việc; không có phòng ban con; không có chức danh công tác gắn liền; không có tin tuyển dụng đang mở.<br>5. Khi thỏa mãn đầy đủ, hệ thống xóa phòng ban và thông báo: *"Đã xóa phòng ban thành công!"*. |
| **Luồng ngoại lệ** | - Đang có nhân sự làm việc $\rightarrow$ Báo lỗi: *"Không thể xóa phòng ban đang có [X] nhân viên làm việc! Vui lòng chuyển nhân sự hoặc dùng tính năng Khóa phòng ban."*.<br>- Đang có phòng ban con $\rightarrow$ Báo lỗi: *"Không thể xóa phòng ban đang có đơn vị con trực thuộc!"*. |
| **Hậu điều kiện** | Phòng ban bị loại bỏ hoàn toàn khỏi hệ thống. |

---

### 3.1.2. Chức năng Quản lý Vị trí Chức danh (`Positions.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quản lý Vị trí Chức danh
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_POS ["CHỨC NĂNG: QUẢN LÝ VỊ TRÍ CHỨC DANH (Positions)"]
        UC1(["UC-ORG-02-01: Xem danh mục vị trí"])
        UC2(["UC-ORG-02-02: Thêm mới & Bulk Import Excel vị trí/khung lương"])
        UC3(["UC-ORG-02-03: Cập nhật thông tin chức danh"])
        UC4(["UC-ORG-02-04: Khóa / Mở khóa vị trí"])
        UC5(["UC-ORG-02-05: Xóa vị trí chức danh"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ORG-02-01: Xem danh mục vị trí chức danh

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-02-01` |
| **Tên Use Case** | Xem danh mục vị trí chức danh |
| **Mục tiêu** | Theo dõi danh mục các vị trí công tác, cấp bậc chuyên môn và khung dải lương quy định. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh mục vị trí chức danh". |
| **Luồng chính (Basic Flow)** | Người dùng truy cập "Vị trí" $\rightarrow$ Hệ thống hiển thị bảng danh mục vị trí gồm: Mã vị trí, Tên chức danh, Phòng ban trực thuộc, Cấp bậc chuyên môn (Staff, Leader, Manager), Khung lương tối thiểu - tối đa, Trạng thái hoạt động. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh mục vị trí chức danh" và cập nhật trạng thái hiển thị. |

##### UC-ORG-02-02: Thêm mới vị trí & Khung dải lương

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-02-02` |
| **Tên Use Case** | Thêm mới vị trí & Khung dải lương |
| **Mục tiêu** | Thiết lập chức danh mới, cấp bậc và ấn định khung dải lương tuyển dụng (`minSalary` - `maxSalary`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Thêm mới vị trí & Khung dải lương". |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhấn "+ Thêm vị trí", chọn phòng ban trực thuộc (ví dụ: `Phòng Kỹ thuật`).<br>2. Nhập Tên chức danh (ví dụ: *"Lập trình viên Frontend"*).<br>3. Hệ thống tự động gợi ý mã chuẩn kết hợp: `[MÃ_PB]-[VỊ_TRÍ]` (ví dụ: `DEV-FE`).<br>4. Chọn Cấp bậc chuyên môn, nhập Mức lương tối thiểu và Mức lương tối đa, nhập mô tả công việc.<br>5. Nhấn "Lưu thông tin". Hệ thống kiểm tra: Mức lương tối đa phải $\ge$ Mức lương tối thiểu; Mã vị trí duy nhất.<br>6. Hệ thống lưu vị trí mới và thông báo: *"Thêm vị trí chức danh thành công!"*. |
| **Luồng ngoại lệ** | Lương tối đa nhỏ hơn tối thiểu $\rightarrow$ Báo lỗi: *"Mức lương tối đa không được nhỏ hơn mức lương tối thiểu!"*. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thêm mới vị trí & Khung dải lương" và cập nhật trạng thái hiển thị. |

##### UC-ORG-02-03: Cập nhật vị trí chức danh

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-02-03` |
| **Tên Use Case** | Cập nhật vị trí chức danh |
| **Mục tiêu** | Điều chỉnh tên chức danh, sửa dải lương hoặc thay đổi cấp bậc chuyên môn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Cập nhật vị trí chức danh". |
| **Luồng chính (Basic Flow)** | Chọn icon "Sửa" $\rightarrow$ Thay đổi thông tin $\rightarrow$ Nhấn "Lưu thay đổi" $\rightarrow$ Hệ thống cập nhật và thông báo thành công. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Cập nhật vị trí chức danh" và cập nhật trạng thái hiển thị. |

##### UC-ORG-02-04: Khóa / Đóng băng vị trí chức danh

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-02-04` |
| **Tên Use Case** | Khóa / Đóng băng vị trí chức danh |
| **Mục tiêu** | Ngừng mở tuyển dụng hoặc ngừng bổ nhiệm vào vị trí chức danh cũ mà vẫn giữ nguyên hợp đồng của nhân sự đang nắm giữ vị trí này. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Khóa / Đóng băng vị trí chức danh". |
| **Luồng chính (Basic Flow)** | Nhấn icon Khóa $\rightarrow$ Xác nhận $\rightarrow$ Chuyển trạng thái sang "Ngừng hoạt động", ẩn khỏi danh sách mở tuyển dụng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khóa / Đóng băng vị trí chức danh" và cập nhật trạng thái hiển thị. |

##### UC-ORG-02-05: Xóa vị trí chức danh

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-02-05` |
| **Tên Use Case** | Xóa vị trí chức danh |
| **Mục tiêu** | Xóa vị trí chức danh không còn tồn tại trong doanh nghiệp. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xóa vị trí chức danh". |
| **Luồng chính (Basic Flow)** | Nhấn biểu tượng Xóa $\rightarrow$ Xác nhận $\rightarrow$ Hệ thống kiểm tra nếu không có nhân viên nào đang giữ vị trí này và không có tin tuyển dụng nào đang mở thì cho phép xóa. |
| **Luồng ngoại lệ** | Nếu đang có nhân sự giữ vị trí $\rightarrow$ Từ chối xóa và báo lỗi: *"Không thể xóa vị trí đang có nhân viên đảm nhiệm!"*. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xóa vị trí chức danh" và cập nhật trạng thái hiển thị. |

---

### 3.1.3. Chức năng Xem Sơ đồ Cây Tổ chức (`OrgChart.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Sơ đồ Cây Tổ chức
```mermaid
flowchart LR
    USER["Quản trị viên / Nhân viên"]

    subgraph FUNC_CHART ["CHỨC NĂNG: SƠ ĐỒ CÂY TỔ CHỨC"]
        UC1(["UC-ORG-03-01: Xem biểu đồ phân cấp"])
        UC2(["UC-ORG-03-02: Thu gọn / Mở rộng nhánh"])
        UC3(["UC-ORG-03-03: Xem tỷ lệ định biên phòng ban"])
        UC4(["UC-ORG-03-04: Xem danh sách nhân sự trực thuộc"])
    end

    USER --> UC1
    USER --> UC2
    USER --> UC3
    USER --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class USER actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ORG-03-01: Xem biểu đồ phân cấp tổ chức hình cây

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-03-01` |
| **Tên Use Case** | Xem biểu đồ phân cấp tổ chức hình cây |
| **Mục tiêu** | Trực quan hóa toàn bộ mô hình phân cấp tổ chức doanh nghiệp (Ban Giám Đốc $\rightarrow$ Khối $\rightarrow$ Phòng ban $\rightarrow$ Bộ phận con). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem biểu đồ phân cấp tổ chức hình cây". |
| **Luồng chính (Basic Flow)** | Người dùng truy cập "Sơ đồ tổ chức" $\rightarrow$ Hệ thống dựng sơ đồ hình cây phân cấp nhiều tầng; mỗi nút hiển thị: Tên phòng ban, Họ tên trưởng bộ phận, Số lượng nhân sự thực tế và Chỉ tiêu định biên. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem biểu đồ phân cấp tổ chức hình cây" và cập nhật trạng thái hiển thị. |

##### UC-ORG-03-02: Thu gọn / Mở rộng nhánh cây tổ chức

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-03-02` |
| **Tên Use Case** | Thu gọn / Mở rộng nhánh cây tổ chức |
| **Mục tiêu** | Cho phép người dùng tùy biến tầm nhìn sơ đồ cây bằng cách thu gọn các phòng ban cấp dưới hoặc mở rộng toàn bộ cấu trúc. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Thu gọn / Mở rộng nhánh cây tổ chức". |
| **Luồng chính (Basic Flow)** | Nhấp vào nút mở rộng/thu gọn trên từng khối phòng ban cha $\rightarrow$ Hệ thống ẩn/hiện nhánh con tương ứng mượt mà. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thu gọn / Mở rộng nhánh cây tổ chức" và cập nhật trạng thái hiển thị. |

##### UC-ORG-03-03: Xem tỷ lệ lấp đầy định biên trên sơ đồ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-03-03` |
| **Tên Use Case** | Xem tỷ lệ lấp đầy định biên trên sơ đồ |
| **Mục tiêu** | Giúp lãnh đạo nhận diện nhanh các phòng ban đang thừa hoặc thiếu nhân sự so với chỉ tiêu được duyệt. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem tỷ lệ lấp đầy định biên trên sơ đồ". |
| **Luồng chính (Basic Flow)** | Hệ thống hiển thị thanh tiến độ phần trăm % lấp đầy ngay trên từng khối phòng ban: Màu xanh (đủ định biên), Màu vàng (đang thiếu người), Màu đỏ (vượt định biên). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem tỷ lệ lấp đầy định biên trên sơ đồ" và cập nhật trạng thái hiển thị. |

##### UC-ORG-03-04: Xem danh sách nhân sự trực thuộc phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-03-04` |
| **Tên Use Case** | Xem danh sách nhân sự trực thuộc phòng ban |
| **Mục tiêu** | Bấm vào một khối phòng ban để tra cứu nhanh danh sách các nhân viên đang làm việc tại đơn vị đó. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách nhân sự trực thuộc phòng ban". |
| **Luồng chính (Basic Flow)** | Nhấp vào khối phòng ban $\rightarrow$ Hệ thống mở danh sách nhân sự trực thuộc gồm: Mã nhân viên, Họ tên, Chức vụ và Email liên hệ. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách nhân sự trực thuộc phòng ban" và cập nhật trạng thái hiển thị. |

---

## 3.2. PHÂN HỆ 2: TUYỂN DỤNG & ATS KANBAN (RECRUITMENT)

### 3.2.0. Sơ đồ Use Case Cấp 2: Tuyển dụng & ATS
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_REC ["PHÂN HỆ: TUYỂN DỤNG & ATS (Recruitment)"]
        UC_SUB_REQ(["Quản lý Yêu cầu Tuyển dụng"])
        UC_SUB_ATS(["Quản lý Phễu Ứng viên ATS Kanban"])
        UC_SUB_INT(["Quản lý Lịch & Đánh giá Phỏng vấn"])
        UC_SUB_OFF(["Quản lý Thư mời Nhận việc Offer"])
    end

    ADMIN --> UC_SUB_REQ
    ADMIN --> UC_SUB_ATS
    ADMIN --> UC_SUB_INT
    ADMIN --> UC_SUB_OFF

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_REQ,UC_SUB_ATS,UC_SUB_INT,UC_SUB_OFF uc;
```

---

### 3.2.1. Chức năng Yêu cầu Tuyển dụng (`Requisitions.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Yêu cầu Tuyển dụng
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_REQ ["CHỨC NĂNG: YÊU CẦU TUYỂN DỤNG (Requisitions)"]
        UC1(["UC-REC-01-01: Xem danh sách yêu cầu"])
        UC2(["UC-REC-01-02: Lập yêu cầu & Kiểm tra định biên"])
        UC3(["UC-REC-01-03: Chỉnh sửa yêu cầu"])
        UC4(["UC-REC-01-04: Xuất bản tin ra Cổng Tuyển dụng"])
        UC5(["UC-REC-01-05: Đóng nhận hồ sơ tuyển dụng"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-REC-01-01: Xem danh sách yêu cầu tuyển dụng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-01-01` |
| **Tên Use Case** | Xem danh sách yêu cầu tuyển dụng |
| **Mục tiêu** | Theo dõi tình trạng các vị trí đang cần tuyển dụng, số lượng chỉ tiêu và tiến độ tuyển thực tế. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách yêu cầu tuyển dụng". |
| **Luồng chính (Basic Flow)** | Mở "Yêu cầu tuyển dụng" $\rightarrow$ Xem bảng danh sách các tin: Tiêu đề vị trí, Phòng ban, Số lượng cần tuyển, Đã tuyển được, Hạn nộp hồ sơ, Trạng thái (Bản nháp, Đang đăng, Đã đóng). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách yêu cầu tuyển dụng" và cập nhật trạng thái hiển thị. |

##### UC-REC-01-02: Lập yêu cầu tuyển dụng & Kiểm tra định biên

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-01-02` |
| **Tên Use Case** | Lập yêu cầu tuyển dụng & Kiểm tra định biên |
| **Mục tiêu** | Tạo phiếu đề xuất bổ sung nhân sự, hệ thống tự động kiểm tra trần định biên để tránh tuyển vượt chỉ tiêu. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Lập yêu cầu tuyển dụng & Kiểm tra định biên". |
| **Luồng chính (Basic Flow)** | 1. Nhấn nút "+ Tạo yêu cầu tuyển dụng".<br>2. Chọn phòng ban, chức danh và nhập số lượng nhân sự cần tuyển.<br>3. Hệ thống kiểm tra: Số nhân sự hiện có + Số lượng cần tuyển $\le$ Chỉ tiêu định biên quota.<br>4. Nhập dải lương dự kiến, hạn chót nhận hồ sơ, mô tả công việc (JD) và lý do tuyển dụng (mở rộng, thay thế, dự án).<br>5. Nhấn "Lưu yêu cầu". Phiếu tuyển dụng được lưu ở trạng thái Bản nháp hoặc Xuất bản. |
| **Luồng ngoại lệ** | Vượt quá hạn ngạch định biên (`nhân sự hiện có + đang tuyển + đề xuất > quota`) $\rightarrow$ Hệ thống chặn tạo mới và yêu cầu nâng định biên phòng ban trước. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Lập yêu cầu tuyển dụng & Kiểm tra định biên" và cập nhật trạng thái hiển thị. |

##### UC-REC-01-03: Chỉnh sửa yêu cầu tuyển dụng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-01-03` |
| **Tên Use Case** | Chỉnh sửa yêu cầu tuyển dụng |
| **Mục tiêu** | Cập nhật lại mô tả công việc, hạn nộp hoặc chuyển trạng thái tin tuyển dụng (kể cả khi `PUBLISHED` hoặc `CLOSED` với các trường được phép). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Chỉnh sửa yêu cầu tuyển dụng". |
| **Luồng chính (Basic Flow)** | Chọn icon "Sửa" tại phiếu tuyển dụng (`DRAFT` / `PUBLISHED` / `CLOSED`) $\rightarrow$ Chỉnh sửa trường được phép (khi `PUBLISHED` khóa trường cốt lõi như vị trí/số lượng, cho gia hạn hạn nộp/mô tả hoặc chuyển `CLOSED`) $\rightarrow$ Lưu thay đổi. |
| **Luồng ngoại lệ** | Đã có ứng viên nộp mà cố hạ về `DRAFT` khi đang `PUBLISHED`, hạ số lượng `< hiredCount`, hoặc đổi vị trí/phòng ban khi `hasCandidates` $\rightarrow$ Hệ thống từ chối và thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Chỉnh sửa yêu cầu tuyển dụng" và cập nhật trạng thái hiển thị. |

##### UC-REC-01-04: Xuất bản tin ra Cổng Tuyển dụng Công khai

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-01-04` |
| **Tên Use Case** | Xuất bản tin ra Cổng Tuyển dụng Công khai |
| **Mục tiêu** | Đưa tin tuyển dụng lên trang chủ việc làm để ứng viên bên ngoài tiếp cận và nộp hồ sơ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xuất bản tin ra Cổng Tuyển dụng Công khai". |
| **Luồng chính (Basic Flow)** | Nhấn "Xuất bản tin" $\rightarrow$ Trạng thái chuyển sang `PUBLISHED`, tin tự động xuất hiện trên Cổng Tuyển dụng Công khai. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xuất bản tin ra Cổng Tuyển dụng Công khai" và cập nhật trạng thái hiển thị. |

##### UC-REC-01-05: Đóng nhận hồ sơ tuyển dụng (Thủ công & Tự động)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-01-05` |
| **Tên Use Case** | Đóng nhận hồ sơ tuyển dụng (Thủ công & Tự động) |
| **Mục tiêu** | Dừng nhận hồ sơ khi đã tuyển đủ chỉ tiêu (hệ thống tự đóng) hoặc khi Admin đóng thủ công. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đóng nhận hồ sơ tuyển dụng (Thủ công & Tự động)". |
| **Luồng chính (Basic Flow)** | Nhấn "Đóng tin" (hoặc khi số lượng ứng viên `HIRED` đạt đủ chỉ tiêu) $\rightarrow$ Trạng thái chuyển sang `CLOSED`, Cổng Tuyển dụng ẩn nút nộp hồ sơ cho vị trí này. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đóng nhận hồ sơ tuyển dụng (Thủ công & Tự động)" và cập nhật trạng thái hiển thị. |

---

### 3.2.2. Chức năng Phễu Ứng viên ATS Kanban (`RecruitmentATS.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Phễu ATS Kanban
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ATS ["CHỨC NĂNG: PHỄU ỨNG VIÊN ATS (KANBAN / BẢNG)"]
        UC1(["UC-REC-02-01: Xem bảng Kanban 6 cột / Dạng bảng & Xuất CSV"])
        UC2(["UC-REC-02-02: Kéo thả chuyển giai đoạn & Thêm ứng viên thủ công"])
        UC3(["UC-REC-02-03: Xem chi tiết CV & Đánh giá"])
        UC4(["UC-REC-02-04: Loại bỏ / Từ chối hồ sơ"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-REC-02-01: Xem bảng Kanban phân loại 6 cột

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-02-01` |
| **Tên Use Case** | Xem bảng Kanban phân loại 6 cột |
| **Mục tiêu** | Theo dõi toàn bộ ứng viên trên màn hình Kanban hoặc Dạng Bảng theo đúng 6 cột: *Sàng lọc hồ sơ (`SOURCED` — gộp `APPLIED`+`SOURCED`) $\rightarrow$ Sơ loại (`SCREENING`) $\rightarrow$ Phỏng vấn (`INTERVIEWING`) $\rightarrow$ Đề nghị nhận việc (`OFFERING`) $\rightarrow$ Đã tuyển (`HIRED`) / Từ chối (`REJECTED`)*. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem bảng Kanban phân loại 6 cột". |
| **Luồng chính (Basic Flow)** | Mở màn hình ATS $\rightarrow$ Chuyển đổi giữa chế độ Kanban 6 cột hoặc Bảng dữ liệu (hỗ trợ lọc, thêm ứng viên thủ công `+ Thêm Ứng viên` và `Xuất CSV`); mỗi thẻ hiển thị Họ tên, Mã tra cứu (`LLA-...`), Email, SĐT, Điểm phỏng vấn. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem bảng Kanban phân loại 6 cột" và cập nhật trạng thái hiển thị. |

##### UC-REC-02-02: Kéo thả chuyển trạng thái ứng viên (Theo ma trận hợp lệ)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-02-02` |
| **Tên Use Case** | Kéo thả chuyển trạng thái ứng viên (Theo ma trận hợp lệ) |
| **Mục tiêu** | Cập nhật tiến độ tuyển dụng trực quan nhưng vẫn kiểm soát chặt bước chuyển theo ma trận trạng thái hợp lệ (`validTransitions`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Kéo thả chuyển trạng thái ứng viên (Theo ma trận hợp lệ)". |
| **Luồng chính (Basic Flow)** | Kéo thẻ ứng viên thả sang cột kế tiếp hợp lệ $\rightarrow$ Hệ thống kiểm tra ma trận chuyển trạng thái $\rightarrow$ Cập nhật trạng thái mới và ghi vết lịch sử. |
| **Luồng ngoại lệ** | Kéo nhảy cóc sai quy trình (không nằm trong `validTransitions`) $\rightarrow$ Hệ thống từ chối chuyển trạng thái và hoàn nguyên vị trí thẻ. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Kéo thả chuyển trạng thái ứng viên (Theo ma trận hợp lệ)" và cập nhật trạng thái hiển thị. |

##### UC-REC-02-03: Xem chi tiết CV & Đánh giá

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-02-03` |
| **Tên Use Case** | Xem chi tiết CV & Đánh giá |
| **Mục tiêu** | Xem trực tiếp file hồ sơ CV của ứng viên và ghi chú nhận xét ban đầu. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem chi tiết CV & Đánh giá". |
| **Luồng chính (Basic Flow)** | Nhấp vào thẻ ứng viên $\rightarrow$ Hệ thống mở Modal xem file CV, thông tin liên lạc và lịch sử đánh giá. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem chi tiết CV & Đánh giá" và cập nhật trạng thái hiển thị. |

##### UC-REC-02-04: Loại bỏ / Từ chối hồ sơ (Reject)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-02-04` |
| **Tên Use Case** | Loại bỏ / Từ chối hồ sơ (Reject) |
| **Mục tiêu** | Đánh dấu không phù hợp đối với các ứng viên không đạt yêu cầu. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Loại bỏ / Từ chối hồ sơ (Reject)". |
| **Luồng chính (Basic Flow)** | Kéo ứng viên vào cột "Từ chối (`REJECTED`)" hoặc nhấn "Loại hồ sơ" $\rightarrow$ Nhập lý do từ chối $\rightarrow$ Hệ thống cập nhật trạng thái và gửi email thông báo từ chối (nếu chọn). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Loại bỏ / Từ chối hồ sơ (Reject)" và cập nhật trạng thái hiển thị. |

---

### 3.2.3. Chức năng Lịch Phỏng vấn & Chấm điểm (`Interviews.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Lịch Phỏng vấn & Chấm điểm
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_INT ["CHỨC NĂNG: LỊCH PHỎNG VẤN & ĐÁNH GIÁ"]
        UC1(["UC-REC-03-01: Xem lịch phỏng vấn"])
        UC2(["UC-REC-03-02: Tạo lịch & Gửi Magic Link 24h"])
        UC3(["UC-REC-03-03: Đánh dấu Vắng mặt (No-show)"])
        UC4(["UC-REC-03-04: Nhập điểm (1–10) & Nhận xét"])
        UC5(["UC-REC-03-05: Hủy / Đổi thời gian phỏng vấn"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-REC-03-01: Xem lịch phỏng vấn

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-03-01` |
| **Tên Use Case** | Xem lịch phỏng vấn |
| **Mục tiêu** | Theo dõi danh sách các buổi phỏng vấn sắp diễn ra và trạng thái xác nhận Magic Link từ ứng viên. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem lịch phỏng vấn". |
| **Luồng chính (Basic Flow)** | Mở "Lịch phỏng vấn" $\rightarrow$ Xem danh sách gồm: Tên ứng viên, Vị trí ứng tuyển, Vòng phỏng vấn, Thời gian, Hình thức, Người phỏng vấn và trạng thái phản hồi của ứng viên. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem lịch phỏng vấn" và cập nhật trạng thái hiển thị. |

##### UC-REC-03-02: Tạo lịch phỏng vấn & Gửi Magic Link xác nhận tự động (24h)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-03-02` |
| **Tên Use Case** | Tạo lịch phỏng vấn & Gửi Magic Link xác nhận tự động (24h) |
| **Mục tiêu** | Xếp lịch phỏng vấn, phân công người phỏng vấn và tự động gửi email kèm Magic Link hiệu lực 24h cho ứng viên xác nhận 1-chạm. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tạo lịch phỏng vấn & Gửi Magic Link xác nhận tự động (24h)". |
| **Luồng chính (Basic Flow)** | Chọn ứng viên $\rightarrow$ Chọn Vòng phỏng vấn, Ngày giờ, Địa điểm/Link họp, chọn một hoặc nhiều Người phỏng vấn nội bộ (hệ thống cảnh báo quy tắc tự hủy sau 24h) $\rightarrow$ Lưu lịch $\rightarrow$ Hệ thống sinh Magic Link 24h và tự động gửi email mời phỏng vấn đến ứng viên. |
| **Luồng ngoại lệ** | Thời gian phỏng vấn không hợp lệ hoặc thiếu người phỏng vấn $\rightarrow$ Hệ thống báo lỗi và yêu cầu bổ sung. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tạo lịch phỏng vấn & Gửi Magic Link xác nhận tự động (24h)" và cập nhật trạng thái hiển thị. |

##### UC-REC-03-03: Đánh dấu Ứng viên Vắng mặt không lý do (No-show)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-03-03` |
| **Tên Use Case** | Đánh dấu Ứng viên Vắng mặt không lý do (No-show) |
| **Mục tiêu** | Ghi nhận tình trạng ứng viên không tham gia buổi phỏng vấn đã hẹn để hủy/loại hồ sơ hoặc dời lịch lại. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Báo ứng viên bùng hẹn / vắng mặt". |
| **Luồng chính (Basic Flow)** | Chọn buổi phỏng vấn $\rightarrow$ Nhấn nút báo vắng mặt, chọn **`Loại hồ sơ (Bùng lịch)`** (chuyển vòng sang `CANCELLED` và từ chối ứng viên `REJECTED`) hoặc **`Dời lại lịch hẹn`** (giữ trạng thái ứng viên để lên lịch mới). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đánh dấu Ứng viên Vắng mặt không lý do (No-show)" và cập nhật trạng thái hiển thị. |

##### UC-REC-03-04: Nhập điểm và Nhận xét đánh giá (Thang 1–10)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-03-04` |
| **Tên Use Case** | Nhập điểm và Nhận xét đánh giá (Thang 1–10) |
| **Mục tiêu** | Ghi nhận kết quả đánh giá năng lực ứng viên theo thang điểm 1–10 và đề xuất chuyển nhanh sang `OFFERING` hoặc `REJECTED`. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Nhập điểm và Nhận xét đánh giá (Thang 1–10)". |
| **Luồng chính (Basic Flow)** | Mở lịch phỏng vấn $\rightarrow$ Kéo thanh điểm nguyên thang **1–10** và nhập nhận xét chi tiết $\rightarrow$ Nhấn "Lưu kết quả" $\rightarrow$ Sau khi lưu điểm, hệ thống bật hộp thoại hỏi nhanh chuyển ứng viên sang **`Chốt Offer` (`OFFERING`)**, **`Từ chối (Loại)` (`REJECTED`)**, hoặc **`Để sau`**. |
| **Luồng ngoại lệ** | Điểm nhập ngoài khoảng 1–10 $\rightarrow$ Hệ thống từ chối lưu và yêu cầu nhập lại đúng thang điểm. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Nhập điểm và Nhận xét đánh giá (Thang 1–10)" và cập nhật trạng thái hiển thị. |

##### UC-REC-03-05: Hủy / Đổi thời gian phỏng vấn

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-03-05` |
| **Tên Use Case** | Hủy / Đổi thời gian phỏng vấn |
| **Mục tiêu** | Hủy lịch hoặc điều chỉnh thời gian phỏng vấn khi có phát sinh từ ứng viên hoặc hội đồng phỏng vấn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Hủy / Đổi thời gian phỏng vấn". |
| **Luồng chính (Basic Flow)** | Chọn lịch cần đổi/hủy $\rightarrow$ Cập nhật thời gian mới (kèm tùy chọn phát hành lại Magic Link 24h) hoặc chuyển trạng thái `CANCELLED` $\rightarrow$ Gửi email thông báo cho ứng viên. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Hủy / Đổi thời gian phỏng vấn" và cập nhật trạng thái hiển thị. |

---

### 3.2.4. Chức năng Quản lý Thư mời Nhận việc (`Offers.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quản lý Thư mời Nhận việc (Offer)
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_OFF ["CHỨC NĂNG: QUẢN LÝ THƯ MỜI OFFER"]
        UC1(["UC-REC-04-01: Xem danh sách Offer"])
        UC2(["UC-REC-04-02: Soạn thảo & Gửi Offer (Tuân thủ BLLĐ)"])
        UC3(["UC-REC-04-03: Theo dõi & Xử lý Offer Quá hạn"])
        UC4(["UC-REC-04-04: Duyệt tiếp nhận Pre-Onboarding"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-REC-04-01: Xem danh sách Thư mời nhận việc

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-04-01` |
| **Tên Use Case** | Xem danh sách Thư mời nhận việc |
| **Mục tiêu** | Theo dõi tình trạng các thư mời nhận việc đã phát hành, mức lương đề nghị và hạn phản hồi của ứng viên. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách Thư mời nhận việc". |
| **Luồng chính (Basic Flow)** | Mở "Quản lý Offer" $\rightarrow$ Xem danh sách: Tên ứng viên, Vị trí tuyển dụng, Lương cơ bản, Lương thử việc, Ngày đi làm dự kiến, Hạn phản hồi, Trạng thái (`PENDING`, `ACCEPTED`, `REJECTED` — hiển thị *"Từ chối / Quá hạn"* nếu hết hạn). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách Thư mời nhận việc" và cập nhật trạng thái hiển thị. |

##### UC-REC-04-02: Soạn thảo và Gửi Thư mời Offer (Tuân thủ BLLĐ)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-04-02` |
| **Tên Use Case** | Soạn thảo và Gửi Thư mời Offer (Tuân thủ BLLĐ) |
| **Mục tiêu** | Soạn thảo và gửi thư mời nhận việc qua email kèm Magic Link, đảm bảo lương thử việc tối thiểu bằng 85% lương chính thức theo Điều 26 BLLĐ 2019. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Soạn thảo và Gửi Thư mời Offer (Tuân thủ BLLĐ)". |
| **Luồng chính (Basic Flow)** | 1. Chọn ứng viên đã đạt phỏng vấn và nhấn "Tạo Offer".<br>2. Nhập Mức lương chính thức và Mức lương thử việc (hệ thống kiểm tra lương thử việc $\ge$ 85% lương chính thức).<br>3. Chọn Ngày nhận việc dự kiến và thiết lập thời hạn phản hồi theo cấu hình `OFFER_EXPIRY_DAYS` (mặc định 3 ngày).<br>4. Nhấn "Gửi Offer" $\rightarrow$ Hệ thống lưu Offer và gửi email đính kèm Magic Link bảo mật tới ứng viên. |
| **Luồng ngoại lệ** | Lương thử việc $< 85\%$ lương chính thức $\rightarrow$ Hệ thống báo lỗi vi phạm Điều 26 BLLĐ và chặn gửi Offer. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Soạn thảo và Gửi Thư mời Offer (Tuân thủ BLLĐ)" và cập nhật trạng thái hiển thị. |

##### UC-REC-04-03: Theo dõi & Xử lý Offer Quá hạn

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-04-03` |
| **Tên Use Case** | Theo dõi & Xử lý Offer Quá hạn |
| **Mục tiêu** | Giám sát thời hạn phản hồi `OFFER_EXPIRY_DAYS`; tự động chuyển các Offer quá hạn chưa phản hồi sang `REJECTED` (kèm trạng thái ứng viên `REJECTED`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Hệ thống quét tự động (`checkAndExpireOffers`) khi tải danh sách Offer hoặc khi ứng viên truy cập trang theo dõi. |
| **Luồng chính (Basic Flow)** | Hệ thống đối chiếu thời hạn Offer (`expiresAt`). Nếu quá hạn `OFFER_EXPIRY_DAYS` mà chưa phản hồi $\rightarrow$ Chuyển trạng thái Offer sang `REJECTED` (ghi lý do quá hạn) và đóng hồ sơ ứng viên (`REJECTED`), hiển thị trên UI là *"Từ chối / Quá hạn"*. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Theo dõi & Xử lý Offer Quá hạn" và cập nhật trạng thái hiển thị. |

##### UC-REC-04-04: Duyệt tiếp nhận Pre-Onboarding & Chuyển đổi thành Nhân viên (Tại `PreOnboardingHub`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-REC-04-04` |
| **Tên Use Case** | Duyệt tiếp nhận Pre-Onboarding & Chuyển đổi thành Nhân viên |
| **Mục tiêu** | Tiếp nhận ứng viên đã đồng ý Offer tại màn hình `PreOnboardingHub.jsx` để chuyển đổi 1-chạm thành Nhân viên chính thức (cho phép HR bổ sung CCCD 12 số nếu ứng viên chưa tự kê khai). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác "Accept & Onboard" tại `PreOnboardingHub.jsx` (`/internal/onboarding/pre-onboarding`). |
| **Luồng chính (Basic Flow)** | Sau khi ứng viên `ACCEPT` Offer $\rightarrow$ Quản trị viên kiểm tra tại `PreOnboardingHub` và nhấn "Accept & Onboard" (nhập CCCD 12 số nếu thiếu) $\rightarrow$ Hệ thống tạo Hồ sơ Nhân viên (`ONBOARDING`), Tài khoản đăng nhập ESS (mật khẩu tạm ngẫu nhiên `LLA@...`, `mustChangePassword: true`), Hợp đồng và tăng quân số phòng ban trong cùng Transaction. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Duyệt tiếp nhận Pre-Onboarding & Chuyển đổi thành Nhân viên" và cập nhật trạng thái hiển thị. |

---

## 3.3. PHÂN HỆ 3: HỘI NHẬP NHÂN SỰ MỚI (ONBOARDING)

### 3.3.0. Sơ đồ Use Case Cấp 2: Hội nhập Onboarding
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_ONB ["PHÂN HỆ: HỘI NHẬP NHÂN SỰ (Onboarding)"]
        UC_SUB_PRE(["Tiếp nhận Hồ sơ Pre-Onboarding"])
        UC_SUB_CHK(["Quản lý Tiến độ Checklist Nhận việc"])
    end

    ADMIN --> UC_SUB_PRE
    ADMIN --> UC_SUB_CHK

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_PRE,UC_SUB_CHK uc;
```

---

### 3.3.1. Chức năng Tiếp nhận Pre-Onboarding (`PreOnboardingHub.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Tiếp nhận Pre-Onboarding
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_PRE ["CHỨC NĂNG: TIẾP NHẬN PRE-ONBOARDING"]
        UC1(["UC-ONB-01-01: Xem hồ sơ ứng viên tự khai"])
        UC2(["UC-ONB-01-02: Đối soát thông tin CCCD & Ngân hàng"])
        UC3(["UC-ONB-01-03: Duyệt tạo Nhân viên & Tài khoản 1-chạm"])
        UC4(["UC-ONB-01-04: Yêu cầu bổ sung thông tin"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ONB-01-01: Xem hồ sơ ứng viên tự kê khai

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-01-01` |
| **Tên Use Case** | Xem hồ sơ ứng viên tự kê khai |
| **Mục tiêu** | Kiểm tra các thông tin cá nhân, CCCD, số tài khoản ngân hàng và người thân do ứng viên trúng tuyển tự khai trực tuyến trước ngày đi làm. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem hồ sơ ứng viên tự kê khai". |
| **Luồng chính (Basic Flow)** | Mở "Trung tâm Tiếp nhận Pre-Onboarding" $\rightarrow$ Xem danh sách ứng viên đã nộp hồ sơ nhận việc $\rightarrow$ Bấm xem chi tiết từng bản khai. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem hồ sơ ứng viên tự kê khai" và cập nhật trạng thái hiển thị. |

##### UC-ONB-01-02: Đối soát thông tin CCCD & Tài khoản Ngân hàng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-01-02` |
| **Tên Use Case** | Đối soát thông tin CCCD & Tài khoản Ngân hàng |
| **Mục tiêu** | Đảm bảo thông tin số định danh cá nhân và số tài khoản ngân hàng chi trả lương là chính xác và khớp với chứng từ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đối soát thông tin CCCD & Tài khoản Ngân hàng". |
| **Luồng chính (Basic Flow)** | Kiểm tra ảnh chụp 2 mặt CCCD, đối chiếu số CCCD, ngày cấp, nơi cấp và số tài khoản ngân hàng chi trả lương. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đối soát thông tin CCCD & Tài khoản Ngân hàng" và cập nhật trạng thái hiển thị. |

##### UC-ONB-01-03: Phê duyệt 1-chạm: Tự động tạo Nhân viên, Cấp tài khoản & Hợp đồng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-01-03` |
| **Tên Use Case** | Phê duyệt 1-chạm: Tự động tạo Nhân viên, Cấp tài khoản & Hợp đồng |
| **Mục tiêu** | Chuyển đổi ứng viên thành nhân viên chính thức chỉ bằng 1 thao tác phê duyệt, xóa bỏ hoàn toàn việc nhập tay trùng lặp. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Phê duyệt 1-chạm: Tự động tạo Nhân viên, Cấp tài khoản & Hợp đồng". |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhấn nút "Phê duyệt tiếp nhận nhân sự" (chọn ngày nhận việc, bổ sung CCCD 12 số nếu thiếu).<br>2. Hệ thống tự động thực hiện chuỗi giao dịch nguyên tử:<br>- Tự động cấp Mã nhân viên mới (ví dụ: `NV0145`).<br>- Chuyển toàn bộ dữ liệu cá nhân sang hồ sơ nhân viên (`ONBOARDING`).<br>- Khởi tạo tài khoản đăng nhập Cổng Tự phục vụ ESS với mật khẩu tạm sinh ngẫu nhiên dạng `LLA@...` (`mustChangePassword = true`) và hiển thị modal bàn giao cho HR.<br>- Tự động lập Hợp đồng thử việc/chính thức theo mức lương đã chốt trên Offer.<br>- Gửi email chào mừng kèm thông tin đăng nhập đến hòm thư nhân viên mới.<br>3. Hệ thống thông báo thành công: *"Đã tiếp nhận nhân viên mới và khởi tạo tài khoản thành công!"*. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Phê duyệt 1-chạm: Tự động tạo Nhân viên, Cấp tài khoản & Hợp đồng" và cập nhật trạng thái hiển thị. |

##### UC-ONB-01-04: Yêu cầu bổ sung / chỉnh sửa thông tin

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-01-04` |
| **Tên Use Case** | Yêu cầu bổ sung / chỉnh sửa thông tin |
| **Mục tiêu** | Trả lại hồ sơ yêu cầu ứng viên kê khai lại khi phát hiện sai sót (ví dụ mờ ảnh CCCD hoặc sai số tài khoản). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Yêu cầu bổ sung / chỉnh sửa thông tin". |
| **Luồng chính (Basic Flow)** | Nhập lý do yêu cầu sửa đổi $\rightarrow$ Nhấn "Yêu cầu khai báo lại" $\rightarrow$ Hệ thống gửi email thông báo cho ứng viên mở lại form để chỉnh sửa. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Yêu cầu bổ sung / chỉnh sửa thông tin" và cập nhật trạng thái hiển thị. |

---

### 3.3.2. Chức năng Checklist Hội nhập 4 Nhóm (`OnboardingMgmt.jsx`)
*(Ghi chú: Nghiệp vụ **Đánh giá kết thúc Thử việc / Thực tập `PASSED/FAILED`** được thực hiện trực tiếp tại phân hệ **Hợp đồng `3.4.3 Contracts.jsx / ContractDetail.jsx`**.)*

#### A. Sơ đồ Use Case Cấp 3: Checklist Hội nhập 4 Nhóm
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ONB_CHK ["CHỨC NĂNG: CHECKLIST HỘI NHẬP 4 NHÓM (OnboardingMgmt)"]
        UC1(["UC-ONB-02-01: Giám sát tiến độ 4 nhóm - 12 đầu việc"])
        UC2(["UC-ONB-02-02: Hoàn thành hạng mục & BOD Override mở giữ lương"])
    end

    ADMIN --> UC1
    ADMIN --> UC2

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ONB-02-01: Giám sát tiến độ hội nhập qua 4 nhóm liên phòng ban (12 đầu việc)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-02-01` |
| **Tên Use Case** | Giám sát tiến độ hội nhập qua 4 nhóm liên phòng ban (12 đầu việc) |
| **Mục tiêu** | Theo dõi tiến độ hoàn thành checklist hội nhập gồm 12 đầu việc chia theo 4 nhóm trách nhiệm (`IT_SUPPORT`: 3 việc, `ADMIN`: 3 việc, `HR`: 3 việc, `MANAGER`: 3 việc). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Giám sát tiến độ hội nhập". |
| **Luồng chính (Basic Flow)** | Mở màn hình Quản lý Hội nhập $\rightarrow$ Theo dõi thanh tiến độ % hoàn thành 12 đầu việc theo 4 nhóm và cảnh báo quá hạn nộp hồ sơ (> 7 ngày kể từ ngày nhận việc). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Giám sát tiến độ hội nhập" và cập nhật trạng thái hiển thị. |

##### UC-ONB-02-02: Đánh dấu hoàn thành các hạng mục nhận việc, Chốt hội nhập & BOD Override

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ONB-02-02` |
| **Tên Use Case** | Đánh dấu hoàn thành các hạng mục nhận việc, Chốt hội nhập & BOD Override |
| **Mục tiêu** | Ghi nhận hoàn tất từng đầu việc hội nhập, hoàn tất hội nhập (`complete`), hoặc thực hiện ngoại lệ mở khóa giữ lương (BOD Override) cho nhân sự quá hạn bổ sung hồ sơ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đánh dấu hoàn thành các hạng mục nhận việc & BOD Override". |
| **Luồng chính (Basic Flow)** | Tích chọn hoàn thành từng đầu việc trong 12 task $\rightarrow$ Khi đủ 100%, nhấn "Hoàn tất hội nhập". Nếu nhân sự bị tạm giữ lương do thiếu hồ sơ > 7 ngày, Quản trị viên có thể thực hiện `BOD Override` kèm lý do để mở khóa chi trả lương trên các phiếu lương. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đánh dấu hoàn thành các hạng mục nhận việc & BOD Override" và cập nhật trạng thái hiển thị. |

---

## 3.4. PHÂN HỆ 4: HỒ SƠ NHÂN SỰ 360°, HỢP ĐỒNG & QUYẾT ĐỊNH (CORE HR)

### 3.4.0. Sơ đồ Use Case Cấp 2: Core HR
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_CORE ["PHÂN HỆ: CORE HR"]
        UC_SUB_EMP(["Quản lý Hồ sơ Nhân sự 15 mục & Import/Export Excel"])
        UC_SUB_DEC(["Quản lý Quyết định Nhân sự (8 loại DB / 7 loại tạo mới)"])
        UC_SUB_CTR(["Quản lý Hợp đồng, Phụ lục & Đánh giá Thử việc"])
    end

    ADMIN --> UC_SUB_EMP
    ADMIN --> UC_SUB_DEC
    ADMIN --> UC_SUB_CTR

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_EMP,UC_SUB_DEC,UC_SUB_CTR uc;
```

---

### 3.4.1. Chức năng Hồ sơ Nhân sự 360° (`EmployeeDetail.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Hồ sơ Nhân sự 360°
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_EMP ["CHỨC NĂNG: HỒ SƠ NHÂN SỰ 360°"]
        UC1(["UC-CORE-01-01: Xem danh sách, Lọc & Import/Export Excel"])
        UC2(["UC-CORE-01-02: Xem chi tiết hồ sơ 15 mục (kèm Tài khoản ESS)"])
        UC3(["UC-CORE-01-03: Cập nhật định danh cá nhân"])
        UC4(["UC-CORE-01-04: Quản lý Người thân & Người phụ thuộc"])
        UC5(["UC-CORE-01-05: Quản lý Bằng cấp & Chứng chỉ"])
        UC6(["UC-CORE-01-06: Đóng băng hồ sơ / Quản trị Tài khoản ESS"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5
    ADMIN --> UC6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5,UC6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-CORE-01-01: Xem danh sách & Lọc nhân sự đa tiêu chí

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-01` |
| **Tên Use Case** | Xem danh sách & Lọc nhân sự đa tiêu chí |
| **Mục tiêu** | Quản lý toàn bộ danh sách nhân viên trong công ty, lọc theo phòng ban, trạng thái (Chính thức, Thử việc, Đã thôi việc). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách & Lọc nhân sự đa tiêu chí". |
| **Luồng chính (Basic Flow)** | Mở "Hồ sơ nhân sự" $\rightarrow$ Xem bảng nhân sự: Mã NV, Họ tên, Phòng ban, Chức danh, Email, Số điện thoại, Trạng thái $\rightarrow$ Tìm kiếm theo tên hoặc lọc theo phòng ban. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách & Lọc nhân sự đa tiêu chí" và cập nhật trạng thái hiển thị. |

##### UC-CORE-01-02: Xem chi tiết hồ sơ 15 mục chuyên sâu

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-02` |
| **Tên Use Case** | Xem chi tiết hồ sơ 15 mục chuyên sâu |
| **Mục tiêu** | Nắm bắt trọn vẹn lý lịch 360° của người lao động qua 15 phân mục điều hướng (bao gồm quản trị Tài khoản & Bảo mật ESS). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem chi tiết hồ sơ 15 mục chuyên sâu". |
| **Luồng chính (Basic Flow)** | Bấm vào tên nhân viên $\rightarrow$ Xem chi tiết 15 mục: *Tổng quan, Liên hệ, Phân công công việc, Cư trú, Ngân hàng/Thuế/BHXH, Người thân & Phụ thuộc, Đào tạo, Bằng cấp, Chứng chỉ, Kinh nghiệm làm việc, Hợp đồng & Lương, Tài sản, Quá trình công tác nội bộ, Hồ sơ đính kèm, và Tài khoản & Bảo mật (cấp/khóa/reset mật khẩu/xem log bảo mật ESS)*. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem chi tiết hồ sơ 15 mục chuyên sâu" và cập nhật trạng thái hiển thị. |

##### UC-CORE-01-03: Cập nhật thông tin định danh cá nhân

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-03` |
| **Tên Use Case** | Cập nhật thông tin định danh cá nhân |
| **Mục tiêu** | Điều chỉnh số CCCD, địa chỉ thường trú, tạm trú, số tài khoản ngân hàng chi trả lương khi có biến động. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Cập nhật thông tin định danh cá nhân". |
| **Luồng chính (Basic Flow)** | Vào tab "Cá nhân & Định danh" $\rightarrow$ Nhập thông tin mới $\rightarrow$ Lưu thông tin. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Cập nhật thông tin định danh cá nhân" và cập nhật trạng thái hiển thị. |

##### UC-CORE-01-04: Quản lý Thông tin Thân nhân & Người phụ thuộc

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-04` |
| **Tên Use Case** | Quản lý Thông tin Thân nhân & Người phụ thuộc |
| **Mục tiêu** | Lưu trữ thông tin gia đình (Bố, Mẹ, Vợ/Chồng, Con) và danh sách người phụ thuộc phục vụ hồ sơ nhân khẩu học & liên hệ khẩn cấp *(động cơ lương LLA hiện đặt thuế TNCN = `0`, không tính giảm trừ gia cảnh)*. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Quản lý Thông tin Thân nhân & Người phụ thuộc". |
| **Luồng chính (Basic Flow)** | Vào tab "Người thân & Phụ thuộc" $\rightarrow$ Nhấn "+ Thêm thân nhân" $\rightarrow$ Nhập Họ tên, Quan hệ, Ngày sinh, Mã số thuế, tích chọn người phụ thuộc (nếu có) $\rightarrow$ Lưu thông tin vào bảng `Relative`. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý Thông tin Thân nhân & Người phụ thuộc" và cập nhật trạng thái hiển thị. |

##### UC-CORE-01-05: Quản lý Bằng cấp & Chứng chỉ chuyên môn

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-05` |
| **Tên Use Case** | Quản lý Bằng cấp & Chứng chỉ chuyên môn |
| **Mục tiêu** | Lưu trữ trình độ học vấn (Đại học, Thạc sĩ) và các chứng chỉ nghề nghiệp quốc tế (AWS, PMP, CPA) phục vụ nâng lương và bổ nhiệm. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Quản lý Bằng cấp & Chứng chỉ chuyên môn". |
| **Luồng chính (Basic Flow)** | Mở tab "Học vấn & Bằng cấp" $\rightarrow$ Nhập Tên bằng cấp, Chuyên ngành, Nơi đào tạo, Năm tốt nghiệp, Tải ảnh scan bằng gốc $\rightarrow$ Lưu vào hồ sơ. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý Bằng cấp & Chứng chỉ chuyên môn" và cập nhật trạng thái hiển thị. |

##### UC-CORE-01-06: Đóng băng hồ sơ nhân sự (Inactive)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-01-06` |
| **Tên Use Case** | Đóng băng hồ sơ nhân sự (Inactive) |
| **Mục tiêu** | Tạm hoãn hợp đồng lao động hoặc chuyển nhân viên sang diện nghỉ không lương mà không xóa dữ liệu. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đóng băng hồ sơ nhân sự (Inactive)". |
| **Luồng chính (Basic Flow)** | Chọn trạng thái "Tạm hoãn HĐLĐ" hoặc "Nghỉ thai sản" $\rightarrow$ Hệ thống chuyển trạng thái nhân viên, tạm ngừng chấm công và tính lương trong giai đoạn này. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đóng băng hồ sơ nhân sự (Inactive)" và cập nhật trạng thái hiển thị. |

---

### 3.4.2. Chức năng Quyết định Nhân sự (`Decisions.jsx` / `DecisionCreate.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quyết định Nhân sự (Bao gồm Điều chuyển)
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_DEC ["CHỨC NĂNG: QUYẾT ĐỊNH NHÂN SỰ"]
        UC1(["UC-CORE-02-01: Xem danh mục văn bản quyết định"])
        UC2(["UC-CORE-02-02: Lập dự thảo Quyết định (7 Loại UI / Điều chuyển)"])
        UC3(["UC-CORE-02-03: Phê duyệt / Thu hồi Quyết định"])
        UC4(["UC-CORE-02-04: Đồng bộ Lương, Hồ sơ & Lịch sử công tác"])
        UC5(["UC-CORE-02-05: Tự động sinh Phụ lục Hợp đồng"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    UC3 -. "<<include>>" .-> UC4
    UC3 -. "<<include>>" .-> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-CORE-02-01: Xem danh mục văn bản quyết định

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-02-01` |
| **Tên Use Case** | Xem danh mục văn bản quyết định |
| **Mục tiêu** | Tra cứu toàn bộ các văn bản quyết định nhân sự (bao gồm Điều chuyển công tác) đã ban hành trong doanh nghiệp. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh mục văn bản quyết định". |
| **Luồng chính (Basic Flow)** | Mở "Quyết định nhân sự" (`8` loại gồm `RECRUITMENT` và `7` loại tạo mới trên `DecisionCreate.jsx`) $\rightarrow$ Xem danh sách: Số hiệu quyết định, Tiêu đề văn bản, Loại quyết định, Nhân viên thụ hưởng, Ngày có hiệu lực và Trạng thái (`DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh mục văn bản quyết định" và cập nhật trạng thái hiển thị. |

##### UC-CORE-02-02: Khởi tạo dự thảo Quyết định (Bao gồm Điều chuyển & 7 loại trên giao diện)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-02-02` |
| **Tên Use Case** | Khởi tạo dự thảo Quyết định (Bao gồm Điều chuyển & 7 loại trên giao diện) |
| **Mục tiêu** | Tuyệt đối không cho phép sửa trực tiếp lương hay đơn vị trên hồ sơ; mọi thay đổi bắt buộc qua dự thảo Quyết định (7 loại nghiệp vụ trên giao diện, bao gồm Điều chuyển `TRANSFER`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Khởi tạo dự thảo Quyết định (Bao gồm Điều chuyển & 7 loại trên giao diện)". |
| **Luồng chính (Basic Flow)** | 1. Nhấn "+ Tạo quyết định mới" (hoặc "+ Lập lệnh điều chuyển").<br>2. Chọn loại Quyết định, chọn nhân viên và nhập thông số mới (Lương mới, Phòng ban mới, Chức danh mới, Ngày hiệu lực, Lý do).<br>3. Nếu là **Điều chuyển (`TRANSFER`)**, hệ thống kiểm tra trần định biên của phòng ban tiếp nhận (`currentEmployees < quota`).<br>4. Nhấn "Lưu dự thảo". |
| **Luồng ngoại lệ** | Phòng ban tiếp nhận hết định biên hoặc thiếu thông tin bắt buộc $\rightarrow$ Hệ thống từ chối lưu dự thảo và cảnh báo. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khởi tạo dự thảo Quyết định (Bao gồm Điều chuyển & 7 loại trên giao diện)" và cập nhật trạng thái hiển thị. |

##### UC-CORE-02-03 & 02-04 & 02-05: Phê duyệt / Thu hồi Quyết định & Đồng bộ Hồ sơ - Phụ lục HĐ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-02-03` (bao gồm `UC-CORE-02-04`, `UC-CORE-02-05`) |
| **Tên Use Case** | Phê duyệt / Thu hồi Quyết định & Đồng bộ Hồ sơ - Phụ lục HĐ |
| **Mục tiêu** | Thực thi giao dịch nguyên tử khi duyệt quyết định (sinh số hiệu văn bản, cập nhật Lương/Phòng ban/Chức danh, ghi `EmploymentHistory` và tự động sinh Phụ lục HĐLĐ), hoặc Thu hồi quyết định để hoàn tác nguyên trạng. |
| **Tác nhân chính** | Quản trị viên (Admin) |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal) và tồn tại dự thảo quyết định. |
| **Kích hoạt (Trigger)** | Nhấn "Phê duyệt" hoặc "Thu hồi" tại chi tiết quyết định nhân sự. |
| **Luồng chính (Basic Flow)** | 1. Chọn quyết định `PENDING` và nhấn "Phê duyệt" $\rightarrow$ Hệ thống cập nhật đồng bộ Lương/Đơn vị/Chức danh vào Hồ sơ nhân viên, ghi `EmploymentHistory`, tự động sinh Phụ lục HĐLĐ (nếu đổi lương/chức danh) hoặc đồng bộ sang quy trình Thôi việc (nếu là `TERMINATION` / `DISCIPLINE` Sa thải); hỗ trợ xem trước/In văn bản A4 & tải bản scan.<br>2. Nếu nhấn "Thu hồi (`CANCELLED`)" trên quyết định đã duyệt $\rightarrow$ Hệ thống hoàn tác nguyên trạng Lương, Phòng ban và Chức danh cũ cho nhân viên, đồng thời hủy Phụ lục HĐLĐ liên kết. |
| **Luồng ngoại lệ** | Quyết định không ở trạng thái hợp lệ để duyệt/thu hồi $\rightarrow$ Hệ thống từ chối thao tác và thông báo lỗi. |
| **Hậu điều kiện** | Hồ sơ nhân sự, lịch sử công tác và phụ lục hợp đồng được đồng bộ hoặc hoàn tác nhất quán. |

---

### 3.4.3. Chức năng Hợp đồng Lao động (`Contracts.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Hợp đồng Lao động & Phụ lục
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_CTR ["CHỨC NĂNG: HỢP ĐỒNG LAO ĐỘNG (Contracts / ContractDetail)"]
        UC1(["UC-CORE-03-01: Xem danh sách hợp đồng (Anti-IDOR)"])
        UC2(["UC-CORE-03-02: Ký mới / Gia hạn HĐLĐ (BLLĐ 2019)"])
        UC3(["UC-CORE-03-03: Quản lý Phụ lục & In HĐ A4 / Upload Scan"])
        UC4(["UC-CORE-03-04: Cảnh báo HĐLĐ sắp hết hạn 30 ngày"])
        UC5(["UC-CORE-03-05: Chấm dứt HĐLĐ (TERMINATED)"])
        UC6(["UC-CORE-03-06: Đánh giá kết thúc Thử việc / Thực tập (PASSED/FAILED)"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5
    ADMIN --> UC6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5,UC6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-CORE-03-01: Xem danh sách hợp đồng (Có kiểm soát Anti-IDOR)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-03-01` |
| **Tên Use Case** | Xem danh sách hợp đồng (Có kiểm soát Anti-IDOR) |
| **Mục tiêu** | Theo dõi tình trạng hợp đồng lao động với cơ chế Anti-IDOR bảo vệ quyền riêng tư khi nhân viên truy cập hợp đồng cá nhân. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách hợp đồng (Có kiểm soát Anti-IDOR)". |
| **Luồng chính (Basic Flow)** | Mở "Hợp đồng lao động" $\rightarrow$ Hệ thống kiểm tra quyền truy cập Anti-IDOR và hiển thị bảng: Số hợp đồng, Nhân viên, Loại hợp đồng, Lương cơ bản, Lương đóng bảo hiểm, Ngày bắt đầu, Ngày kết thúc, Trạng thái. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách hợp đồng (Có kiểm soát Anti-IDOR)" và cập nhật trạng thái hiển thị. |

##### UC-CORE-03-02: Ký mới / Gia hạn Hợp đồng lao động (Tuân thủ BLLĐ 2019)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-03-02` |
| **Tên Use Case** | Ký mới / Gia hạn Hợp đồng lao động (Tuân thủ BLLĐ 2019) |
| **Mục tiêu** | Thiết lập hợp đồng lao động tuân thủ giới hạn thực tập tối đa **93 ngày** và **Điều 20 BLLĐ 2019** (tối đa 2 lần hợp đồng xác định thời hạn liên tiếp). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Ký mới / Gia hạn Hợp đồng lao động (Tuân thủ BLLĐ 2019)". |
| **Luồng chính (Basic Flow)** | Nhấn "+ Thêm hợp đồng" $\rightarrow$ Chọn nhân viên, Loại hợp đồng, Lương cơ bản, Phụ cấp, Lương đóng BHXH, Ngày bắt đầu/kết thúc $\rightarrow$ Hệ thống kiểm tra thời hạn thực tập ($\le 93$ ngày) và số lần ký HĐ xác định thời hạn ($\le 2$ lần liên tiếp) $\rightarrow$ Lưu hợp đồng. |
| **Luồng ngoại lệ** | Vượt quá 93 ngày thực tập hoặc ký lần thứ 3 hợp đồng xác định thời hạn liên tiếp $\rightarrow$ Hệ thống từ chối và yêu cầu chuyển sang hợp đồng không xác định thời hạn. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Ký mới / Gia hạn Hợp đồng lao động (Tuân thủ BLLĐ 2019)" và cập nhật trạng thái hiển thị. |

##### UC-CORE-03-03 & 03-04: Quản lý Phụ lục & Cảnh báo Hợp đồng sắp hết hạn (30 ngày)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-03-03`, `UC-CORE-03-04` |
| **Tên Use Case** | Quản lý Phụ lục & Cảnh báo Hợp đồng sắp hết hạn (30 ngày) |
| **Mục tiêu** | Theo dõi phụ lục điều chỉnh gắn liền hợp đồng gốc và cảnh báo chủ động các hợp đồng còn $\le 30$ ngày trước khi hết hạn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Quản lý Phụ lục & Cảnh báo Hợp đồng sắp hết hạn (30 ngày)". |
| **Luồng chính (Basic Flow)** | Xem tab Phụ lục trong chi tiết hợp đồng và lọc/theo dõi huy hiệu cảnh báo **"Sắp hết hạn ($\le 30$ ngày)"** để kịp thời tái ký hoặc thanh lý. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý Phụ lục & Cảnh báo Hợp đồng sắp hết hạn (30 ngày)" và cập nhật trạng thái hiển thị. |

##### UC-CORE-03-05: Thanh lý / Chấm dứt hợp đồng lao động (Chuyển trạng thái, Không xóa cứng)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-03-05` |
| **Tên Use Case** | Thanh lý / Chấm dứt hợp đồng lao động (Chuyển trạng thái, Không xóa cứng) |
| **Mục tiêu** | Chấm dứt hiệu lực hợp đồng bằng cách cập nhật trạng thái `TERMINATED`, tuyệt đối không xóa cứng bản ghi khỏi CSDL. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Thanh lý / Chấm dứt hợp đồng lao động (Chuyển trạng thái, Không xóa cứng)". |
| **Luồng chính (Basic Flow)** | Chọn hợp đồng đang hiệu lực $\rightarrow$ Nhấn "Chấm dứt hợp đồng" và nhập lý do $\rightarrow$ Hệ thống chuyển trạng thái sang `TERMINATED` và bảo toàn toàn bộ dữ liệu lịch sử. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thanh lý / Chấm dứt hợp đồng lao động (Chuyển trạng thái, Không xóa cứng)" và cập nhật trạng thái hiển thị. |

##### UC-CORE-03-06: Đánh giá kết thúc Thử việc / Thực tập (`PASSED` / `FAILED`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-03-06` |
| **Tên Use Case** | Đánh giá kết thúc Thử việc / Thực tập (`PASSED` / `FAILED`) |
| **Mục tiêu** | Chốt kết quả cuối kỳ thử việc/thực tập tại màn hình Hợp đồng (`Contracts.jsx` / `ContractDetail.jsx`) để ký hợp đồng chính thức hoặc thanh lý nghỉ việc an toàn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Nhân viên đang có hợp đồng Thực tập hoặc Thử việc hiệu lực. |
| **Kích hoạt (Trigger)** | Nhấn đánh giá thử việc (`openSignModal` / `POST /api/contracts`). |
| **Luồng chính (Basic Flow)** | Chọn nhân sự $\rightarrow$ Chọn kết quả:<br>- Nếu **Đạt (`PASSED`)**: Lưu đánh giá Đạt và tiếp tục ký Hợp đồng chính thức.<br>- Nếu **Không đạt (`FAILED`)**: Hệ thống kiểm tra 0 tài sản đang giữ (`ACTIVE`), thanh lý hợp đồng đang hiệu lực (`TERMINATED`), chuyển trạng thái nhân viên sang `RESIGNED` và khóa tài khoản nếu bật tham số tương ứng. |
| **Luồng ngoại lệ** | Nhân viên chưa bàn giao hết tài sản đang giữ $\rightarrow$ Hệ thống chặn đánh giá `FAILED` và yêu cầu thu hồi tài sản trước. |
| **Hậu điều kiện** | Trạng thái hợp đồng, nhân sự và tài khoản được đồng bộ an toàn. |

---

## 3.5. PHÂN HỆ 5: CA LÀM VIỆC & CHẤM CÔNG (TIME & ATTENDANCE)

### 3.5.0. Sơ đồ Use Case Cấp 2: Chấm công & Ca làm việc
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_ATT ["PHÂN HỆ: CHẤM CÔNG (Attendance)"]
        UC_SUB_SHF(["Quản lý Ca làm việc"])
        UC_SUB_REC(["Quản lý Bảng chấm công"])
        UC_SUB_ADJ(["Phê duyệt Điều chỉnh Chấm công"])
    end

    ADMIN --> UC_SUB_SHF
    ADMIN --> UC_SUB_REC
    ADMIN --> UC_SUB_ADJ

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_SHF,UC_SUB_REC,UC_SUB_ADJ uc;
```

---

### 3.5.1. Chức năng Bảng Chấm công Tổng hợp (`Attendance.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Bảng Chấm công
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ATT ["CHỨC NĂNG: BẢNG CHẤM CÔNG (Attendance)"]
        UC1(["UC-ATT-01-01: Xem Ma trận, Nhật ký ngày & Tổng hợp tháng"])
        UC2(["UC-ATT-01-02: Lọc phòng ban, Trạng thái & Cảnh báo WFH"])
        UC3(["UC-ATT-01-03: Đồng bộ tháng, Import máy .xlsx/.csv (UTC+7) & Sửa tay"])
        UC4(["UC-ATT-01-04: Quét chốt công ngày & Ghi nhận Lễ Điều 112 BLLĐ"])
        UC5(["UC-ATT-01-05: Xuất bảng chấm công CSV"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ATT-01-01: Xem bảng công toàn công ty theo tháng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-01-01` |
| **Tên Use Case** | Xem bảng công toàn công ty theo tháng |
| **Mục tiêu** | Theo dõi tình hình đi làm thực tế của toàn bộ nhân viên trong tháng được chọn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem bảng công toàn công ty theo tháng". |
| **Luồng chính (Basic Flow)** | Mở "Bảng công" $\rightarrow$ Chọn Tháng/Năm và chuyển đổi 3 tab hiển thị (`Ma trận`, `Nhật ký theo ngày`, `Tổng hợp công tháng`) $\rightarrow$ Hệ thống hiển thị giờ vào/ra, cảnh báo đi muộn/về sớm/thiếu giờ ra, và các ký hiệu công thực tế: **`P`** (1.0 công), **`P/2`** (0.5 công), **`KL`** (nghỉ không lương), **`Lễ`** (HOLIDAY), **`KP`** (ABSENT), **`WFH`** (cảnh báo nếu vượt ngưỡng `WFH_ALERT_THRESHOLD` 30%) cùng Tổng công thực tế. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem bảng công toàn công ty theo tháng" và cập nhật trạng thái hiển thị. |

##### UC-ATT-01-02: Lọc bảng công theo phòng ban & Trạng thái

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-01-02` |
| **Tên Use Case** | Lọc bảng công theo phòng ban & Trạng thái |
| **Mục tiêu** | Giúp quản lý chỉ theo dõi bảng công thuộc phòng ban mình phụ trách hoặc lọc các nhân sự đi trễ/vắng mặt. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Lọc bảng công theo phòng ban & Trạng thái". |
| **Luồng chính (Basic Flow)** | Chọn phòng ban trong dropdown hoặc lọc trạng thái "Đi muộn", "Vắng mặt" $\rightarrow$ Hệ thống lọc nhanh danh sách hiển thị tương ứng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Lọc bảng công theo phòng ban & Trạng thái" và cập nhật trạng thái hiển thị. |

##### UC-ATT-01-03: Đồng bộ tháng, Import file máy chấm công (.xlsx/.csv) & Điều chỉnh công thủ công

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-01-03` |
| **Tên Use Case** | Đồng bộ tháng, Import file máy chấm công (.xlsx/.csv) & Điều chỉnh công thủ công |
| **Mục tiêu** | Nạp dữ liệu vân tay/khuôn mặt từ file xuất máy chấm công (chuẩn hóa giờ Việt Nam UTC+7), đồng bộ Thứ 7 cách tuần `x2` công hoặc sửa tay ô công trên ma trận (có ghi AuditLog). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Nhấn "Import file máy", "Đồng bộ máy chấm công" hoặc click trực tiếp vào một ô công để điều chỉnh. |
| **Luồng chính (Basic Flow)** | 1. Chọn "Import file máy" tải lên `.xlsx/.xls/.csv` $\rightarrow$ Hệ thống chuẩn hóa múi giờ `+07:00`, bảo vệ không ghi đè ngày Lễ / Nghỉ phép cả ngày, tính công theo ca và cập nhật theo batch.<br>2. Hoặc click ô công để sửa tay (`POST /api/attendance/manual`) kèm ghi chú vào `AuditLog`. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quét chốt công & Tự động tính ngày công chuẩn" và cập nhật trạng thái hiển thị. |

##### UC-ATT-01-04: Tự động ghi nhận công Nghỉ Lễ theo Điều 112 BLLĐ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-01-04` |
| **Tên Use Case** | Tự động ghi nhận công Nghỉ Lễ theo Điều 112 BLLĐ |
| **Mục tiêu** | Đảm bảo quyền lợi hưởng nguyên lương ngày lễ tết theo đúng Bộ luật Lao động Việt Nam. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tự động ghi nhận công Nghỉ Lễ theo Điều 112 BLLĐ". |
| **Luồng chính (Basic Flow)** | Vào các ngày nghỉ lễ quốc gia theo lịch luật định (Tết Dương lịch, Tết Âm lịch, 30/4 - 1/5, Quốc khánh, Giỗ Tổ Hùng Vương), hệ thống tự động ghi nhận 1.0 ngày công chuẩn cho toàn thể nhân sự đang làm việc mà không bắt buộc nhân viên phải điểm danh. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tự động ghi nhận công Nghỉ Lễ theo Điều 112 BLLĐ" và cập nhật trạng thái hiển thị. |

##### UC-ATT-01-05: Xuất bảng chấm công sang file CSV

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-01-05` |
| **Tên Use Case** | Xuất bảng chấm công sang file CSV |
| **Mục tiêu** | Xuất bảng công dạng CSV chi tiết ngày hoặc tổng hợp tháng để đối soát/lưu trữ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xuất bảng chấm công". |
| **Luồng chính (Basic Flow)** | Nhấn nút "Xuất Excel/CSV" $\rightarrow$ Trình duyệt tạo trực tiếp file `Bang_Cong_Ngay_*.csv` hoặc `Tong_Hop_Cong_Thang_*.csv` và tải về máy tính. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xuất bảng chấm công sang file Excel" và cập nhật trạng thái hiển thị. |

---

### 3.5.2. Chức năng Điều chỉnh Chấm công (`Adjustments.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Điều chỉnh Chấm công
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ADJ ["CHỨC NĂNG: ĐIỀU CHỈNH CHẤM CÔNG"]
        UC1(["UC-ATT-02-01: Xem danh sách giải trình"])
        UC2(["UC-ATT-02-02: Phê duyệt đơn & Tự động bù ngày công"])
        UC3(["UC-ATT-02-03: Từ chối đơn giải trình kèm lý do"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ATT-02-01: Xem danh sách đơn giải trình chấm công

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-02-01` |
| **Tên Use Case** | Xem danh sách đơn giải trình chấm công |
| **Mục tiêu** | Cấp quản lý xem các đề xuất bù giờ vào/ra do nhân viên quên chấm công hoặc lỗi máy quét. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách đơn giải trình chấm công". |
| **Luồng chính (Basic Flow)** | Mở "Điều chỉnh công" $\rightarrow$ Xem danh sách: Nhân viên làm đơn, Ngày cần giải trình, Giờ vào/ra đề xuất bổ sung, Lý do giải trình (đi gặp khách hàng, quên quẹt thẻ) và Trạng thái (Chờ duyệt, Đã duyệt, Đã từ chối). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách đơn giải trình chấm công" và cập nhật trạng thái hiển thị. |

##### UC-ATT-02-02: Phê duyệt đơn & Tự động bù ngày công

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-02-02` |
| **Tên Use Case** | Phê duyệt đơn & Tự động bù ngày công |
| **Mục tiêu** | Chấp thuận lý do giải trình hợp lệ và tự động cập nhật lại ngày công trên bảng chấm công. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Phê duyệt đơn & Tự động bù ngày công". |
| **Luồng chính (Basic Flow)** | Nhấn nút "Phê duyệt" $\rightarrow$ Hệ thống cập nhật trạng thái đơn thành "Đã duyệt", đồng thời tự động cập nhật lại giờ công hợp lệ và cộng bù ngày công tương ứng trên bảng chấm công tháng của nhân viên. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Phê duyệt đơn & Tự động bù ngày công" và cập nhật trạng thái hiển thị. |

##### UC-ATT-02-03: Từ chối đơn giải trình kèm lý do

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-02-03` |
| **Tên Use Case** | Từ chối đơn giải trình kèm lý do |
| **Mục tiêu** | Không chấp thuận các giải trình không có căn cứ hoặc vi phạm nội quy. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Từ chối đơn giải trình kèm lý do". |
| **Luồng chính (Basic Flow)** | Nhấn "Từ chối" $\rightarrow$ Nhập lý do từ chối (Không có xác nhận đi khách, giải trình quá hạn...) $\rightarrow$ Hệ thống chuyển trạng thái "Đã từ chối" và gửi thông báo phản hồi cho nhân viên. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Từ chối đơn giải trình kèm lý do" và cập nhật trạng thái hiển thị. |

---

### 3.5.3. Chức năng Quản lý Ca làm việc (`Shifts.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quản lý Ca làm việc
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_SHF ["CHỨC NĂNG: QUẢN LÝ CA LÀM VIỆC (Shifts)"]
        UC1(["UC-ATT-03-01: Xem danh mục ca làm việc"])
        UC2(["UC-ATT-03-02: Thiết lập khung giờ ca & Nghỉ giữa giờ"])
        UC3(["UC-ATT-03-03: Cấu hình thời gian ân hạn đi muộn"])
        UC4(["UC-ATT-03-04: Kích hoạt / Tạm dừng ca làm việc"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ATT-03-01: Xem danh mục ca làm việc

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-03-01` |
| **Tên Use Case** | Xem danh mục ca làm việc |
| **Mục tiêu** | Quản trị các ca làm việc đang áp dụng trong doanh nghiệp (Ca hành chính 08:00 - 17:30, Ca sáng, Ca chiều). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh mục ca làm việc". |
| **Luồng chính (Basic Flow)** | Mở "Ca làm việc" $\rightarrow$ Xem danh sách: Tên ca, Giờ bắt đầu, Giờ kết thúc, Thời gian nghỉ giữa ca (phút) và Trạng thái kích hoạt. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh mục ca làm việc" và cập nhật trạng thái hiển thị. |

##### UC-ATT-03-02: Thiết lập khung giờ ca & Nghỉ giữa ca

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-03-02` |
| **Tên Use Case** | Thiết lập khung giờ ca & Nghỉ giữa ca |
| **Mục tiêu** | Thêm mới hoặc điều chỉnh khung giờ làm việc và thời lượng nghỉ giữa ca theo quy chế công ty. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Thiết lập khung giờ ca & Nghỉ giữa ca". |
| **Luồng chính (Basic Flow)** | Nhấn "+ Thêm ca làm việc" $\rightarrow$ Nhập Tên ca, Giờ bắt đầu, Giờ kết thúc, Thời gian nghỉ giữa ca $\rightarrow$ Lưu thông tin. |
| **Luồng ngoại lệ** | Khung giờ không hợp lệ hoặc thiếu tên ca $\rightarrow$ Hệ thống báo lỗi và giữ lại biểu mẫu. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thiết lập khung giờ ca & Nghỉ giữa ca" và cập nhật trạng thái hiển thị. |

##### UC-ATT-03-03: Cấu hình thời gian ân hạn đi muộn toàn cục (Grace Period)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-03-03` |
| **Tên Use Case** | Cấu hình thời gian ân hạn đi muộn toàn cục (Grace Period) |
| **Mục tiêu** | Thiết lập tham số số phút ân hạn đi muộn toàn cục (`LATE_GRACE_PERIOD_MINUTES`) áp dụng chung cho toàn hệ thống. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Cấu hình thời gian ân hạn đi muộn toàn cục (Grace Period)". |
| **Luồng chính (Basic Flow)** | Cấu hình thời gian ân hạn toàn cục vào bảng `SystemSetting` $\rightarrow$ Động cơ tính công tự động áp dụng ngưỡng này khi chấm công muộn. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Cấu hình thời gian ân hạn đi muộn toàn cục (Grace Period)" và cập nhật trạng thái hiển thị. |

##### UC-ATT-03-04: Kích hoạt / Tạm dừng ca làm việc

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ATT-03-04` |
| **Tên Use Case** | Kích hoạt / Tạm dừng ca làm việc |
| **Mục tiêu** | Chuyển đổi trạng thái hoạt động (`Active`/`Inactive`) của ca làm việc mà không làm mất lịch sử chấm công cũ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Kích hoạt / Tạm dừng ca làm việc". |
| **Luồng chính (Basic Flow)** | Bật/tắt công tắc trạng thái ca $\rightarrow$ Hệ thống cập nhật trực tiếp cờ trạng thái trong CSDL. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Kích hoạt / Tạm dừng ca làm việc" và cập nhật trạng thái hiển thị. |

---

## 3.6. PHÂN HỆ 6: NGHỈ PHÉP & LÀM THÊM GIỜ (LEAVE & OVERTIME)

### 3.6.0. Sơ đồ Use Case Cấp 2: Nghỉ phép & OT
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_LEA ["PHÂN HỆ: NGHỈ PHÉP & OT"]
        UC_SUB_LRQ(["Phê duyệt Đơn xin Nghỉ phép"])
        UC_SUB_LPOL(["Quản lý Quỹ phép năm & Thâm niên"])
        UC_SUB_OTM(["Phê duyệt Đăng ký Làm thêm giờ OT"])
    end

    ADMIN --> UC_SUB_LRQ
    ADMIN --> UC_SUB_LPOL
    ADMIN --> UC_SUB_OTM

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_LRQ,UC_SUB_LPOL,UC_SUB_OTM uc;
```

---

### 3.6.1. Chức năng Phê duyệt Nghỉ phép (`LeaveMgmt.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Phê duyệt Nghỉ phép
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_LEA ["CHỨC NĂNG: QUẢN LÝ NGHỈ PHÉP"]
        UC1(["UC-LEA-01-01: Xem danh sách đơn nghỉ toàn công ty"])
        UC2(["UC-LEA-01-02: Kiểm tra số dư quỹ phép năm"])
        UC3(["UC-LEA-01-03: Phê duyệt đơn & Trừ quỹ phép năm"])
        UC4(["UC-LEA-01-04: Từ chối đơn xin nghỉ phép"])
        UC5(["UC-LEA-01-05: Theo dõi lịch nghỉ phòng ban"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-LEA-01-01: Xem danh sách đơn xin nghỉ phép

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-01-01` |
| **Tên Use Case** | Xem danh sách đơn xin nghỉ phép |
| **Mục tiêu** | Quản lý tập trung toàn bộ các đơn xin nghỉ phép của nhân viên trong công ty. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách đơn xin nghỉ phép". |
| **Luồng chính (Basic Flow)** | Mở "Nghỉ phép" $\rightarrow$ Xem bảng danh sách đơn: Nhân viên, Loại nghỉ (Phép năm, Ốm đau, Nghỉ không lương), Buổi nghỉ (Sáng, Chiều, Cả ngày), Ngày bắt đầu, Ngày kết thúc, Số ngày nghỉ, Lý do và Trạng thái phê duyệt. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách đơn xin nghỉ phép" và cập nhật trạng thái hiển thị. |

##### UC-LEA-01-02: Quản lý Loại nghỉ phép, Chính sách phép & Lịch nghỉ lễ (`LeaveTypes` / `LeavePolicies` / `Holidays`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-01-02` |
| **Tên Use Case** | Quản lý Loại nghỉ phép, Chính sách phép & Lịch nghỉ lễ |
| **Mục tiêu** | Cấu hình Loại nghỉ phép (tự sinh mã `LP01`, `LP02`...), xem quy tắc Chính sách phép SOP-91 (`LeavePolicies.jsx`), và khai báo/xóa Lịch nghỉ Lễ, Tết Điều 112 BLLĐ (`Holidays.jsx`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại các màn hình Cấu hình Loại nghỉ, Chính sách phép hoặc Lịch nghỉ lễ. |
| **Luồng chính (Basic Flow)** | Mở Loại nghỉ phép (thêm/sửa/xóa, tự sinh mã `LPxx`), Chính sách phép (quy tắc báo trước 48h, bàn giao >=3 ngày, chuyển tồn tối đa 5 ngày đến 31/03, chốt ngày 15) hoặc Lịch nghỉ lễ (thêm/xóa ngày lễ; hệ thống kiểm tra kỳ lương chưa khóa). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý Danh mục Loại nghỉ phép (Tự sinh mã) & Lịch nghỉ lễ" và cập nhật trạng thái hiển thị. |

##### UC-LEA-01-03: Phê duyệt đơn nghỉ phép & Đồng bộ Bảng công

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-01-03` |
| **Tên Use Case** | Phê duyệt đơn nghỉ phép & Đồng bộ Bảng công |
| **Mục tiêu** | Phê duyệt đơn nghỉ phép sau khi kiểm tra khóa sổ kỳ lương và chặn tự duyệt, trừ quỹ phép và đồng bộ trạng thái `ON_LEAVE` sang Bảng chấm công. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Phê duyệt đơn nghỉ phép & Đồng bộ Bảng công". |
| **Luồng chính (Basic Flow)** | Nhấn "Phê duyệt" $\rightarrow$ Hệ thống kiểm tra kỳ lương chưa khóa sổ và người duyệt khác người nộp đơn $\rightarrow$ Chuyển trạng thái `APPROVED`, trừ quỹ phép năm chính thức và ghi nhận `ON_LEAVE` lên Bảng chấm công. |
| **Luồng ngoại lệ** | Kỳ lương đã khóa sổ hoặc tự duyệt đơn của chính mình $\rightarrow$ Hệ thống từ chối phê duyệt và cảnh báo. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Phê duyệt đơn nghỉ phép & Đồng bộ Bảng công" và cập nhật trạng thái hiển thị. |

##### UC-LEA-01-04: Từ chối hoặc Thu hồi đơn nghỉ phép (Hoàn phép & Rollback công)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-01-04` |
| **Tên Use Case** | Từ chối hoặc Thu hồi đơn nghỉ phép (Hoàn phép & Rollback công) |
| **Mục tiêu** | Từ chối đơn đang chờ duyệt hoặc thu hồi đơn đã duyệt (`APPROVED -> REJECTED`) kèm hoàn trả quỹ phép và hoàn tác bản ghi `ON_LEAVE` trên Bảng công. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Từ chối hoặc Thu hồi đơn nghỉ phép (Hoàn phép & Rollback công)". |
| **Luồng chính (Basic Flow)** | Nhấn "Từ chối" (nếu `PENDING`) hoặc "Thu hồi" (nếu `APPROVED`) kèm lý do $\rightarrow$ Hệ thống kiểm tra kỳ lương chưa khóa $\rightarrow$ Giải phóng Soft-lock hoặc hoàn trả quỹ phép đã trừ và hoàn tác bản ghi chấm công `ON_LEAVE`. |
| **Luồng ngoại lệ** | Kỳ lương đã khóa sổ $\rightarrow$ Chặn thao tác từ chối/thu hồi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Từ chối hoặc Thu hồi đơn nghỉ phép (Hoàn phép & Rollback công)" và cập nhật trạng thái hiển thị. |

##### UC-LEA-01-05: Theo dõi lịch nghỉ của toàn bộ phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-01-05` |
| **Tên Use Case** | Theo dõi lịch nghỉ của toàn bộ phòng ban |
| **Mục tiêu** | Nhìn tổng thể lịch vắng mặt của các nhân sự trong phòng ban để sắp xếp công việc và phân công người trực hợp lý. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Theo dõi lịch nghỉ của toàn bộ phòng ban". |
| **Luồng chính (Basic Flow)** | Mở xem "Lịch nghỉ phòng ban" $\rightarrow$ Hệ thống hiển thị dạng lịch trực quan các ngày nhân viên vắng mặt. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Theo dõi lịch nghỉ của toàn bộ phòng ban" và cập nhật trạng thái hiển thị. |

---

### 3.6.2. Chức năng Làm thêm giờ OT (`OTMgmt.jsx` / `ot.routes.ts`)

#### A. Sơ đồ Use Case Cấp 3: Phê duyệt Làm thêm giờ OT
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_OT ["CHỨC NĂNG: PHÊ DUYỆT TĂNG CA (Overtime)"]
        UC1(["UC-LEA-02-01: Xem danh sách đăng ký OT"])
        UC2(["UC-LEA-02-02: Phê duyệt OT áp dụng hệ số BLLĐ (150%, 200%, 300%)"])
        UC3(["UC-LEA-02-03: Từ chối đăng ký OT"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-LEA-02-01: Xem danh sách đăng ký làm thêm giờ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-02-01` |
| **Tên Use Case** | Xem danh sách đăng ký làm thêm giờ |
| **Mục tiêu** | Quản lý các đề xuất làm thêm giờ của nhân viên theo dự án hoặc khối lượng công việc. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách đăng ký làm thêm giờ". |
| **Luồng chính (Basic Flow)** | Mở danh sách đăng ký OT $\rightarrow$ Xem: Tên nhân viên, Ngày làm thêm, Khung giờ dự kiến, Số giờ đăng ký, Nội dung công việc cần làm thêm. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách đăng ký làm thêm giờ" và cập nhật trạng thái hiển thị. |

##### UC-LEA-02-02: Đối soát Log chấm công & Phê duyệt OT theo Điều 98 BLLĐ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-02-02` |
| **Tên Use Case** | Đối soát Log chấm công & Phê duyệt OT theo Điều 98 BLLĐ |
| **Mục tiêu** | Đối soát giờ ra thực tế trên máy chấm công với giờ OT đăng ký (phân loại `QUALIFIED` / `UNDER_HOURS` / `ZERO_OT` / `NO_CHECKOUT`) và phê duyệt theo hệ số Điều 98 BLLĐ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đối soát Log chấm công & Phê duyệt OT theo Điều 98 BLLĐ". |
| **Luồng chính (Basic Flow)** | 1. Kiểm tra kết quả đối soát giờ Check-out thực tế từ máy chấm công và xác nhận số giờ OT thực nhận.<br>2. Kiểm tra kỳ lương chưa khóa và chặn tự duyệt.<br>3. Bấm "Phê duyệt" $\rightarrow$ Hệ thống tự động áp dụng hệ số lương chuẩn: Ngày thường **150%**, Cuối tuần **200%**, Ngày lễ/Tết **300%**. |
| **Luồng ngoại lệ** | Kỳ lương đã khóa sổ hoặc vi phạm tự duyệt $\rightarrow$ Chặn phê duyệt và thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đối soát Log chấm công & Phê duyệt OT theo Điều 98 BLLĐ" và cập nhật trạng thái hiển thị. |

##### UC-LEA-02-03: Từ chối đăng ký làm thêm giờ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-02-03` |
| **Tên Use Case** | Từ chối đăng ký làm thêm giờ |
| **Mục tiêu** | Không duyệt OT khi công việc không cấp thiết hoặc vượt trần ngân sách làm thêm. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Từ chối đăng ký làm thêm giờ". |
| **Luồng chính (Basic Flow)** | Nhấn "Từ chối" kèm lý do $\rightarrow$ Hệ thống thông báo cho nhân viên và không ghi nhận tính tiền OT. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Từ chối đăng ký làm thêm giờ" và cập nhật trạng thái hiển thị. |

---

## 3.7. PHÂN HỆ 7: ĐÁNH GIÁ HIỆU SUẤT KPI (PERFORMANCE MANAGEMENT)

### 3.7.0. Sơ đồ Use Case Cấp 2: Đánh giá Hiệu suất KPI
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_KPI ["PHÂN HỆ: ĐÁNH GIÁ HIỆU SUẤT (KPI)"]
        UC_SUB_TPL(["Quản lý Mẫu tiêu chí KPI"])
        UC_SUB_ASG(["Giao Mục tiêu KPI theo Chu kỳ"])
        UC_SUB_REV(["Chấm điểm & Xếp loại Ngưỡng A/B/C/D"])
    end

    ADMIN --> UC_SUB_TPL
    ADMIN --> UC_SUB_ASG
    ADMIN --> UC_SUB_REV

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_TPL,UC_SUB_ASG,UC_SUB_REV uc;
```

---

### 3.7.1. Chức năng Chấm điểm & Xếp loại Hiệu suất (`Performance.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Chấm điểm & Xếp loại Hiệu suất
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_KPI ["CHỨC NĂNG: CHẤM ĐIỂM & XẾP LOẠI HIỆU SUẤT"]
        UC1(["UC-KPI-01-01: Xem danh sách đánh giá chu kỳ"])
        UC2(["UC-KPI-01-02: Xem điểm tự chấm của nhân viên"])
        UC3(["UC-KPI-01-03: Quản lý chấm điểm & Ghi nhận xét"])
        UC4(["UC-KPI-01-04: Xếp loại A/B/C/D theo ngưỡng điểm"])
        UC5(["UC-KPI-01-05: Chốt duyệt kỳ đánh giá hiệu suất"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-KPI-01-01: Xem danh sách đánh giá theo chu kỳ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-01-01` |
| **Tên Use Case** | Xem danh sách đánh giá theo chu kỳ |
| **Mục tiêu** | Theo dõi tiến độ chấm điểm hiệu suất của toàn thể nhân sự theo từng chu kỳ (Quý 1, Quý 2, Cả năm). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách đánh giá theo chu kỳ". |
| **Luồng chính (Basic Flow)** | Mở "Đánh giá KPI" $\rightarrow$ Chọn chu kỳ $\rightarrow$ Xem bảng tổng hợp: Tên nhân viên, Phòng ban, Điểm nhân viên tự chấm, Điểm quản lý chấm, Điểm tổng kết, Xếp loại hiệu suất. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách đánh giá theo chu kỳ" và cập nhật trạng thái hiển thị. |

##### UC-KPI-01-02: Xem điểm tự đánh giá của nhân viên

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-01-02` |
| **Tên Use Case** | Xem điểm tự đánh giá của nhân viên |
| **Mục tiêu** | Tham khảo kết quả tự nhận xét và tự chấm điểm của cấp dưới đối với các mục tiêu công việc được giao. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem điểm tự đánh giá của nhân viên". |
| **Luồng chính (Basic Flow)** | Nhấp vào hồ sơ đánh giá của nhân viên $\rightarrow$ Xem số liệu tự khai (Mục tiêu giao, Thực tế đạt được, Tỷ lệ hoàn thành %, Điểm tự chấm). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem điểm tự đánh giá của nhân viên" và cập nhật trạng thái hiển thị. |

##### UC-KPI-01-03: Quản lý chấm điểm & Nhận xét hiệu suất

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-01-03` |
| **Tên Use Case** | Quản lý chấm điểm & Nhận xét hiệu suất |
| **Mục tiêu** | Quản trị viên đưa ra điểm đánh giá chính thức và phản hồi định hướng phát triển cho nhân viên. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Quản lý chấm điểm & Nhận xét hiệu suất". |
| **Luồng chính (Basic Flow)** | Nhập điểm số cho từng tiêu chí $\rightarrow$ Nhập nhận xét cụ thể $\rightarrow$ Nhấn "Lưu kết quả chấm điểm". |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý chấm điểm & Nhận xét hiệu suất" và cập nhật trạng thái hiển thị. |

##### UC-KPI-01-04: Xếp loại hiệu suất A/B/C/D theo ngưỡng điểm

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-01-04` |
| **Tên Use Case** | Xếp loại hiệu suất A/B/C/D theo ngưỡng điểm |
| **Mục tiêu** | Tự động phân loại hạng hiệu suất nhân viên dựa trên tổng điểm có trọng số đạt được. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xếp loại hiệu suất A/B/C/D theo ngưỡng điểm". |
| **Luồng chính (Basic Flow)** | Khi tổng hợp điểm đánh giá, hệ thống tự động xếp loại theo 4 ngưỡng cố định:<br>- **Loại A (Xuất sắc):** Tổng điểm $\ge 90$.<br>- **Loại B (Tốt):** Tổng điểm $\ge 75$.<br>- **Loại C (Đạt):** Tổng điểm $\ge 60$.<br>- **Loại D (Cần cải thiện):** Tổng điểm $< 60$. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xếp loại hiệu suất A/B/C/D theo ngưỡng điểm" và cập nhật trạng thái hiển thị. |

##### UC-KPI-01-05: Chốt duyệt kỳ đánh giá hiệu suất

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-01-05` |
| **Tên Use Case** | Chốt duyệt kỳ đánh giá hiệu suất |
| **Mục tiêu** | Khóa kết quả đánh giá cuối kỳ (`status = COMPLETED`) làm căn cứ xét thưởng KPI trên bảng lương LLA (`KPI_BONUS_GRADE_A/B/C/D`), tách khỏi công thức tính/trừ lương cơ bản. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng chấm điểm và hoàn tất đánh giá KPI (`PUT /api/kpi/reviews/:id`). |
| **Luồng chính (Basic Flow)** | Quản lý nhập điểm năng lực & nhận xét $\rightarrow$ Hệ thống tự tổng hợp theo tỷ trọng 70% KPI + 30% Năng lực, xếp hạng `A/B/C/D`, chuyển `COMPLETED` và tự động đổ mức thưởng `KPI_BONUS_GRADE_A/B/C/D` (mặc định `1.000.000 / 500.000 / 0 / 0 đ`) vào Cột G (`ctpAndCommission`) trên Bảng lương LLA (không khấu trừ lương cơ bản nếu điểm thấp). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Chốt duyệt kỳ đánh giá hiệu suất" và cập nhật trạng thái hiển thị. |

---

### 3.7.2. Chức năng Quản lý Mẫu tiêu chí KPI (`KPITemplates.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Mẫu tiêu chí KPI
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_TPL ["CHỨC NĂNG: MẪU TIÊU CHÍ KPI (KPITemplates)"]
        UC1(["UC-KPI-02-01: Xem thư viện mẫu tiêu chí chuẩn"])
        UC2(["UC-KPI-02-02: Tạo bộ mẫu tiêu chí & Ràng buộc 100% trọng số"])
        UC3(["UC-KPI-02-03: Chỉnh sửa bộ tiêu chuẩn phòng ban"])
        UC4(["UC-KPI-02-04: Xóa mẫu tiêu chí & Phân trang"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-KPI-02-01: Xem thư viện mẫu tiêu chí chuẩn hóa

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-02-01` |
| **Tên Use Case** | Xem thư viện mẫu tiêu chí chuẩn hóa |
| **Mục tiêu** | Quản trị danh mục các bộ tiêu chí đánh giá KPI chuẩn hóa theo từng phòng ban và vị trí chức danh. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem thư viện mẫu tiêu chí chuẩn hóa". |
| **Luồng chính (Basic Flow)** | Mở "Mẫu KPI" $\rightarrow$ Xem bảng danh mục: Tên mẫu đánh giá, Phòng ban áp dụng, Số tiêu chí, Tổng trọng số (100%), Trạng thái hoạt động, Cột thao tác tối giản icon (Xem, Sửa, Xóa). Hệ thống hỗ trợ phân trang chuẩn hóa (10 mẫu/trang). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem thư viện mẫu tiêu chí chuẩn hóa" và cập nhật trạng thái hiển thị. |

##### UC-KPI-02-02: Tạo bộ mẫu tiêu chí mới & Ràng buộc 100% trọng số

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-02-02` |
| **Tên Use Case** | Tạo bộ mẫu tiêu chí mới & Ràng buộc 100% trọng số |
| **Mục tiêu** | Xây dựng khung đánh giá hiệu suất định kỳ chuẩn hóa theo Sổ tay LLA (ví dụ DEV: 40% Tiến độ UCP, 30% Review, 20% Git/Wiki, 10% Teamwork). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tạo bộ mẫu tiêu chí mới & Ràng buộc 100% trọng số". |
| **Luồng chính (Basic Flow)** | 1. Nhấn nút "+ Tạo Mẫu KPI mới".<br>2. Nhập Tên mẫu, chọn Phòng ban áp dụng, nhập Mô tả chuẩn hóa.<br>3. Thêm các tiêu chí thành phần: Tên tiêu chí, Mô tả, Chỉ tiêu mục tiêu (Target), Đơn vị đo, Trọng số (Weight %).<br>4. Hệ thống kiểm tra: Tổng trọng số các tiêu chí bắt buộc phải vừa đúng $100\%$.<br>5. Nhấn "Lưu mẫu KPI". Hệ thống lưu trữ và kích hoạt mẫu chuẩn. |
| **Luồng ngoại lệ** | Tổng trọng số khác 100% $\rightarrow$ Hệ thống cảnh báo màu đỏ và chặn lưu: *"Tổng trọng số của các tiêu chí phải đạt chính xác 100% (Hiện tại: X%)"*. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tạo bộ mẫu tiêu chí mới & Ràng buộc 100% trọng số" và cập nhật trạng thái hiển thị. |

##### UC-KPI-02-03: Chỉnh sửa bộ tiêu chuẩn phòng ban

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-02-03` |
| **Tên Use Case** | Chỉnh sửa bộ tiêu chuẩn phòng ban |
| **Mục tiêu** | Điều chỉnh nội dung tiêu chí hoặc phân bổ lại trọng số theo yêu cầu vận hành mới. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Chỉnh sửa bộ tiêu chuẩn phòng ban". |
| **Luồng chính (Basic Flow)** | Nhấn icon "Sửa" $\rightarrow$ Modal hiển thị qua `createPortal` $\rightarrow$ Điều chỉnh chỉ tiêu/trọng số $\rightarrow$ Kiểm tra cân bằng 100% $\rightarrow$ Lưu thay đổi thành công. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Chỉnh sửa bộ tiêu chuẩn phòng ban" và cập nhật trạng thái hiển thị. |

##### UC-KPI-02-04: Xóa mẫu tiêu chí & Phân trang quản trị

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-02-04` |
| **Tên Use Case** | Xóa mẫu tiêu chí & Phân trang quản trị |
| **Mục tiêu** | Loại bỏ các mẫu cũ không còn sử dụng khi chưa có nhân sự nào được giao chỉ tiêu theo mẫu này. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xóa mẫu tiêu chí & Phân trang quản trị". |
| **Luồng chính (Basic Flow)** | Nhấn icon "Xóa" $\rightarrow$ Xác nhận $\rightarrow$ Hệ thống xóa mẫu và tự động cập nhật lại danh sách phân trang. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xóa mẫu tiêu chí & Phân trang quản trị" và cập nhật trạng thái hiển thị. |

---

### 3.7.3. Chức năng Giao Mục tiêu KPI theo Chu kỳ (`KPIAssignments.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Giao Mục tiêu KPI
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ASG ["CHỨC NĂNG: GIAO MỤC TIÊU KPI (KPIAssignments)"]
        UC1(["UC-KPI-03-01: Xem danh sách KPI đã giao"])
        UC2(["UC-KPI-03-02: Giao KPI 1-chạm từ Mẫu chuẩn"])
        UC3(["UC-KPI-03-03: Thiết lập Target & Khóa cứng Weight"])
        UC4(["UC-KPI-03-04: Lọc & Phân trang bảng giao KPI"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-KPI-03-01: Xem danh sách KPI đã giao theo chu kỳ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-03-01` |
| **Tên Use Case** | Xem danh sách KPI đã giao theo chu kỳ |
| **Mục tiêu** | Theo dõi tình hình giao chỉ tiêu công việc cho từng cán bộ nhân viên trong từng chu kỳ đánh giá (Tháng, Quý, Năm). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách KPI đã giao theo chu kỳ". |
| **Luồng chính (Basic Flow)** | Mở "Giao KPI" $\rightarrow$ Xem bảng: Mã NV, Họ tên, Phòng ban, Tiêu chí KPI, Chỉ tiêu giao (Target), Kết quả thực tế (Achieved), Trọng số %, Điểm tự chấm, Điểm quản lý chấm, Trạng thái (Đang thực hiện, Hoàn thành). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách KPI đã giao theo chu kỳ" và cập nhật trạng thái hiển thị. |

##### UC-KPI-03-02: Giao mục tiêu theo mẫu chuẩn phòng ban 1-chạm

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-03-02` |
| **Tên Use Case** | Giao mục tiêu theo mẫu chuẩn phòng ban 1-chạm |
| **Mục tiêu** | Giao trọn bộ 4-5 tiêu chí KPI cho nhân viên mới vào đơn vị chỉ bằng một thao tác chọn mẫu chuẩn. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Giao mục tiêu theo mẫu chuẩn phòng ban 1-chạm". |
| **Luồng chính (Basic Flow)** | Nhấn "+ Giao KPI mới" $\rightarrow$ Chọn nhân viên $\rightarrow$ Chọn Mẫu KPI của phòng ban $\rightarrow$ Hệ thống tự động điền sẵn tên các tiêu chí, đơn vị đo và tỷ lệ trọng số chuẩn $\rightarrow$ Chọn Chu kỳ đánh giá $\rightarrow$ Nhấn "Xác nhận giao". |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Giao mục tiêu theo mẫu chuẩn phòng ban 1-chạm" và cập nhật trạng thái hiển thị. |

##### UC-KPI-03-03: Thiết lập Target & Khóa cứng Weight bảo vệ dữ liệu

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-03-03` |
| **Tên Use Case** | Thiết lập Target & Khóa cứng Weight bảo vệ dữ liệu |
| **Mục tiêu** | Tùy biến chỉ tiêu phù hợp năng lực nhân sự nhưng khóa cứng trọng số để đảm bảo tính công bằng toàn công ty. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Thiết lập Target & Khóa cứng Weight bảo vệ dữ liệu". |
| **Luồng chính (Basic Flow)** | Nhập số lượng chỉ tiêu cần đạt (ví dụ: `Target: 100 UCP`) $\rightarrow$ Khóa cứng trường Weight để nhân viên khi tự đánh giá không can thiệp làm sai lệch điểm số $\rightarrow$ Lưu thông tin. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thiết lập Target & Khóa cứng Weight bảo vệ dữ liệu" và cập nhật trạng thái hiển thị. |

##### UC-KPI-03-04: Lọc & Phân trang bảng giao KPI

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-KPI-03-04` |
| **Tên Use Case** | Lọc & Phân trang bảng giao KPI |
| **Mục tiêu** | Tìm kiếm nhanh nhân sự theo tên/mã, lọc theo phòng ban và duyệt danh sách theo từng trang (10 bản ghi/trang). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Lọc & Phân trang bảng giao KPI". |
| **Luồng chính (Basic Flow)** | Nhập từ khóa hoặc chọn phòng ban $\rightarrow$ Bảng tự động lọc kết quả và hiển thị chân trang phân trang đầy đủ số lượng bản ghi. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Lọc & Phân trang bảng giao KPI" và cập nhật trạng thái hiển thị. |

---

## 3.8. PHÂN HỆ 8: TIỀN LƯƠNG & BẢNG LƯƠNG LLA (PAYROLL ENGINE)

### 3.8.0. Sơ đồ Use Case Cấp 2: Tiền lương & Phúc lợi
```mermaid
flowchart LR
    ADMIN["Quản trị viên / Kế toán"]

    subgraph MOD_PAY ["PHÂN HỆ: TIỀN LƯƠNG LLA (Payroll)"]
        UC_SUB_PER(["Quản lý Kỳ lương & Khóa sổ (PayrollPeriods)"])
        UC_SUB_CALC(["Chạy Động cơ Lương LLA (Tách chặng, 3 quỹ BH, Công đoàn, Không PIT)"])
        UC_SUB_SLIP(["Sửa dòng LLA, In Phiếu lương A4 & Xuất Excel 24 cột"])
        UC_SUB_HOLD(["Tạm khóa/Mở khóa chi trả & Che bảo mật số liệu"])
    end

    ADMIN --> UC_SUB_PER
    ADMIN --> UC_SUB_CALC
    ADMIN --> UC_SUB_SLIP
    ADMIN --> UC_SUB_HOLD

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_PER,UC_SUB_CALC,UC_SUB_SLIP,UC_SUB_HOLD uc;
```

---

### 3.8.1. Chức năng Chạy Bảng lương Chuẩn LLA (`Payroll.jsx` / `PayrollPeriods.jsx` / `PayslipDetail.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Bảng lương Chuẩn LLA
```mermaid
flowchart LR
    ADMIN["Quản trị viên / Kế toán"]

    subgraph FUNC_PAY ["CHỨC NĂNG: BẢNG LƯƠNG LLA & PHIẾU LƯƠNG"]
        UC1(["UC-PAY-01-01: Xem bảng lương LLA 17 cột A-R & Che bảo mật"])
        UC2(["UC-PAY-01-02: Tính lương tự động LLA (Tách BH 8/1.5/1%, Công đoàn, Không PIT)"])
        UC3(["UC-PAY-01-03: Quản lý Kỳ lương & Khóa/Mở khóa sổ"])
        UC4(["UC-PAY-01-04: Tạm khóa chi trả do thiếu hồ sơ cứng"])
        UC5(["UC-PAY-01-05: Chỉnh sửa dòng lương LLA & Xem/In Phiếu lương A4"])
        UC6(["UC-PAY-01-06: Xuất bảng lương Excel chuẩn LLA (24 cột)"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5
    ADMIN --> UC6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5,UC6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-PAY-01-01: Xem bảng lương tổng hợp LLA (17 cột A–R & Che bảo mật)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-01` |
| **Tên Use Case** | Xem bảng lương tổng hợp LLA (17 cột A–R & Che bảo mật) |
| **Mục tiêu** | Theo dõi chi tiết các khoản thu nhập, khấu trừ 3 quỹ BHXH/BHYT/BHTN, Quỹ Công đoàn, Cột O phạt đi muộn (không trừ lương) và Thực nhận Net của toàn công ty. |
| **Tác nhân chính** | Quản trị viên (Admin / Kế toán). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại màn hình Bảng lương (`Payroll.jsx`). |
| **Luồng chính (Basic Flow)** | Mở "Bảng lương" $\rightarrow$ Chọn Tháng/Năm $\rightarrow$ Xem bảng 17 cột dữ liệu (A–R, tách chặng Q/R Thực nhận + cột Thao tác): Mã NV, Họ tên, Lương CB, Công chuẩn/thực tế, Lương theo công, CTP/Thưởng KPI/OT, Phụ cấp cố định (`500k`), BHXH (8%), BHYT (1.5%), BHTN (1%), Tạm ứng, Phạt đi muộn (Cột O — chỉ ghi nhận không trừ Net), Quỹ Công đoàn (`100k`), Thực nhận Net và Trạng thái chi trả; hỗ trợ bật/tắt `Che bảo mật` (`maskSalary`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hiển thị đúng bảng lương kỳ đang chọn và bảo mật số liệu khi bật chế độ che. |

##### UC-PAY-01-02: Chạy tính toán lương tự động chuẩn LLA (Tách chặng, Không PIT)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-02` |
| **Tên Use Case** | Chạy tính toán lương tự động chuẩn LLA (Tách chặng, Không PIT) |
| **Mục tiêu** | Tính bảng lương theo ngày công chuẩn động Thứ 7 cách tuần `x2`, tách chặng lương/hợp đồng, áp dụng phụ cấp cố định, thưởng KPI/OT, tách riêng 3 quỹ bảo hiểm (kèm trần riêng & thời gian chờ 3 tháng), Quỹ Công đoàn 100k và đặt `taxDeduction = 0` (không trừ PIT). |
| **Tác nhân chính** | Quản trị viên (Admin / Kế toán). |
| **Tiền điều kiện** | Kỳ lương chưa ở trạng thái Khóa sổ (`LOCKED`). |
| **Kích hoạt (Trigger)** | Nhấn nút **"Tính toán bảng lương"** (`POST /api/payroll/calculate`). |
| **Luồng chính (Basic Flow)** | 1. Chọn Tháng/Năm và nhấn **"Tính toán bảng lương"**.<br>2. Động cơ lương LLA tự động tính:<br>- Tính ngày công chuẩn động (`SATURDAY_WORK_MODE=ALTERNATING`, `x2` Thứ 7) và tách chặng hợp đồng nếu chuyển giai đoạn (Thực tập M1 800k / M2–3 1.5tr, Thử việc 85%, Chính thức 100%, mốc ngày 15).<br>- Cộng Phụ cấp cố định (`DEFAULT_FIXED_ALLOWANCE = 500k`, 0 công = 0 phụ cấp), Thưởng KPI theo hạng hoàn tất (`KPI_BONUS_GRADE_A/B/C/D`), Quyết định khen thưởng (`REWARD`), OT (150%/200%/300%) và quyết toán phép tồn nghỉ việc.<br>- Trích nộp tách 3 quỹ: **BHXH `8%` + BHYT `1.5%`** (trần `46.800.000đ`), **BHTN `1%`** (trần `99.200.000đ`), áp dụng sau đủ `OFFICIAL_INSURANCE_DELAY_MONTHS = 3 tháng` chính thức (miễn nếu nghỉ không lương $\ge 14$ ngày hoặc qua mốc ngày 15).<br>- Khấu trừ **Quỹ Công đoàn `100.000đ`** sau khi đã ký HĐ chính thức (`totalWorkingDays > 0`).<br>- Đặt **`taxDeduction = 0`** (không tính Thuế TNCN); ghi nhận **Phạt đi muộn (Cột O)** chỉ để theo dõi, không trừ vào `netSalary`.<br>- Quét hồ sơ cứng: Nhân sự mới quá 7 ngày chưa đủ hồ sơ và chưa có `BOD Override` $\rightarrow$ Gắn cờ tạm giữ lương (`PAYMENT_HOLD`).<br>3. Lưu dữ liệu `Payslip` & `LLA_META` (`PayslipDetail`) và hiển thị lên bảng. |
| **Luồng ngoại lệ** | Nếu kỳ lương đã bị khóa sổ (`LOCKED`) $\rightarrow$ Hệ thống từ chối tính lại. |
| **Hậu điều kiện** | Toàn bộ bảng lương và chi tiết LLA của kỳ được tính toán và lưu trữ nhất quán. |

##### UC-PAY-01-03: Khóa / Mở khóa sổ kỳ lương (Strict Lockout Rule)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-03` |
| **Tên Use Case** | Khóa / Mở khóa sổ kỳ lương (Strict Lockout Rule) |
| **Mục tiêu** | Đóng băng bảng lương sang trạng thái Chỉ đọc (Read-Only) sau khi Ban Giám đốc duyệt, ngăn chặn tuyệt đối mọi hành vi sửa đổi dữ liệu hồi tố. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Khóa / Mở khóa sổ kỳ lương (Strict Lockout Rule)". |
| **Luồng chính (Basic Flow)** | Nhấn "Khóa Sổ" $\rightarrow$ Xác nhận $\rightarrow$ Kỳ lương chuyển sang trạng thái **`ĐÃ KHÓA SỔ`**, nút tính toán bị vô hiệu hóa, toàn bộ chứng từ được bảo toàn bất biến phục vụ kế toán chi trả ngân hàng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khóa / Mở khóa sổ kỳ lương (Strict Lockout Rule)" và cập nhật trạng thái hiển thị. |

##### UC-PAY-01-04: Tạm khóa chi trả lương do chậm nộp hồ sơ cứng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-04` |
| **Tên Use Case** | Tạm khóa chi trả lương do chậm nộp hồ sơ cứng |
| **Mục tiêu** | Chế tài hành chính tự động giữ lệnh chi trả lương tháng đầu tiên đối với nhân viên mới quá 7 ngày làm việc chưa nộp đủ hồ sơ gốc bản cứng (CCCD sao y, Giấy khám sức khỏe, Bằng cấp công chứng). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tạm khóa chi trả lương do chậm nộp hồ sơ cứng". |
| **Luồng chính (Basic Flow)** | Khi chạy lương, hệ thống gắn cờ "Tạm khóa chi trả" đối với nhân sự nộp thiếu hồ sơ. Khi nhân viên nộp đủ bản cứng, HR nhấn nút "Mở khóa chi trả" $\rightarrow$ Kế toán mới được phép xuất lệnh chuyển tiền. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tạm khóa chi trả lương do chậm nộp hồ sơ cứng" và cập nhật trạng thái hiển thị. |

##### UC-PAY-01-05: Chỉnh sửa dòng lương LLA & Xem/In Phiếu lương A4 (`PayslipDetail.jsx`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-05` |
| **Tên Use Case** | Chỉnh sửa dòng lương LLA & Xem/In Phiếu lương A4 |
| **Mục tiêu** | Cho phép Kế toán/HR hiệu chỉnh trực tiếp các khoản CTP, phụ cấp, tạm ứng, quỹ công đoàn hoặc tỷ lệ bảo hiểm trên dòng lương khi kỳ chưa khóa (`lla-adjust`) và mở trang chi tiết phiếu lương A4 để đối soát/in ấn. |
| **Tác nhân chính** | Quản trị viên (Admin / Kế toán). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Nhấn sửa dòng trên bảng lương hoặc bấm xem chi tiết phiếu lương (`PayslipDetail.jsx`). |
| **Luồng chính (Basic Flow)** | 1. Bấm sửa trực tiếp trên dòng nhân viên (khi kỳ `DRAFT`), hệ thống tính lại real-time `companyPayout`/`netSalary` và lưu qua `PUT /api/payroll/payslip/:id/lla-adjust`.<br>2. Bấm vào chi tiết để mở Phiếu lương A4 gồm 3 phần: Thu nhập & Phụ cấp/Thưởng KPI, Chi tiết 3 quỹ BHXH/BHYT/BHTN + Tạm ứng + Công đoàn + Cột O (không trừ lương), và Thực lĩnh Net kèm nút In A4. |
| **Luồng ngoại lệ** | Kỳ lương đã khóa sổ (`LOCKED`) $\rightarrow$ Khóa toàn bộ thao tác sửa dòng lương. |
| **Hậu điều kiện** | Số liệu điều chỉnh và bản in A4 được đồng bộ chính xác. |

##### UC-PAY-01-06: Xuất bảng lương Excel chuẩn LLA (24 cột)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-PAY-01-06` |
| **Tên Use Case** | Xuất bảng lương Excel chuẩn LLA (24 cột) |
| **Mục tiêu** | Xuất toàn bộ bảng lương tháng chuẩn LLA dạng `.xlsx` gồm 24 cột chi tiết (tách riêng Xếp loại/Điểm/Thưởng KPI, Lương đóng BHTN, 3 quỹ BHXH/BHYT/BHTN, Cột O phạt muộn và Thực nhận chặng/tổng) phục vụ lưu trữ và đối soát kế toán. |
| **Tác nhân chính** | Quản trị viên (Admin / Kế toán). |
| **Tiền điều kiện** | Đã có dữ liệu bảng lương trong kỳ đang xem. |
| **Kích hoạt (Trigger)** | Nhấn nút **"Xuất Excel LLA"** trên thanh công cụ `Payroll.jsx`. |
| **Luồng chính (Basic Flow)** | Nhấn "Xuất Excel LLA" $\rightarrow$ Trình duyệt tự động tổng hợp 24 cột chuẩn định dạng kế toán LLA và tải về tệp `BANG_LUONG_LLA_THANG_MM_YYYY.xlsx`. |
| **Luồng ngoại lệ** | Kỳ lương chưa có dòng phiếu lương nào $\rightarrow$ Hệ thống thông báo chưa có dữ liệu để xuất. |
| **Hậu điều kiện** | Tệp bảng lương Excel 24 cột được xuất thành công về máy người dùng. |

---

## 3.9. PHÂN HỆ 9: QUẢN LÝ TÀI SẢN & THIẾT BỊ IT (ASSET MANAGEMENT)

### 3.9.0. Sơ đồ Use Case Cấp 2: Quản lý Tài sản
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_AST ["PHÂN HỆ: QUẢN LÝ TÀI SẢN (Assets)"]
        UC_SUB_INV(["Quản lý Kho Thiết bị Định danh Serial"])
        UC_SUB_ASN(["Bàn giao Onboarding Combo (BM-01)"])
        UC_SUB_RET(["Thu hồi Thôi việc & Bồi thường (BM-02)"])
    end

    ADMIN --> UC_SUB_INV
    ADMIN --> UC_SUB_ASN
    ADMIN --> UC_SUB_RET

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_INV,UC_SUB_ASN,UC_SUB_RET uc;
```

---

### 3.9.1. Chức năng Bàn giao BM-01 & Thu hồi BM-02 (`AssetAssignments.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Bàn giao & Thu hồi Tài sản
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_ASN ["CHỨC NĂNG: BÀN GIAO & THU HỒI TÀI SẢN"]
        UC1(["UC-AST-01-01: Xem lịch sử cấp phát theo nhân viên"])
        UC2(["UC-AST-01-02: Bàn giao Combo Onboarding & In BM-01"])
        UC3(["UC-AST-01-03: Thu hồi Thôi việc & Xuất BM-02"])
        UC4(["UC-AST-01-04: Xử lý Bồi thường hư hỏng (Điều 129 BLLĐ)"])
        UC5(["UC-AST-01-05: Xác nhận Xóa an toàn dữ liệu (Security Wipe)"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4
    ADMIN --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-AST-01-01: Xem lịch sử cấp phát tài sản theo nhân viên

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-01-01` |
| **Tên Use Case** | Xem lịch sử cấp phát tài sản theo nhân viên |
| **Mục tiêu** | Theo dõi các thiết bị mà mỗi nhân viên đang trực tiếp quản lý và sử dụng. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem lịch sử cấp phát tài sản theo nhân viên". |
| **Luồng chính (Basic Flow)** | Mở "Bàn giao & Thu hồi" $\rightarrow$ Xem danh sách: Tên nhân viên, Phòng ban, Danh mục thiết bị đang giữ, Số biên bản bàn giao, Ngày nhận, Trạng thái (Đang sử dụng, Đã thu hồi). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem lịch sử cấp phát tài sản theo nhân viên" và cập nhật trạng thái hiển thị. |

##### UC-AST-01-02: Lập Biên bản Bàn giao Onboarding (Biểu mẫu BM-01)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-01-02` |
| **Tên Use Case** | Lập Biên bản Bàn giao Onboarding (Biểu mẫu BM-01) |
| **Mục tiêu** | Cấp phát trọn bộ thiết bị làm việc cho nhân viên mới và xuất biên bản bàn giao pháp lý mẫu **BM-01 (BBBG-LLA)**. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Lập Biên bản Bàn giao Onboarding (Biểu mẫu BM-01)". |
| **Luồng chính (Basic Flow)** | 1. Chọn nhân viên mới và chọn chế độ cấp phát đơn lẻ hoặc trọn bộ Workstation theo 3 Preset (`FULL_WORKSTATION`: PC + 2 Màn hình + Arm F160 + Phím chuột; `BASIC_SINGLE_MONITOR`: PC + 1 Màn hình + Phím chuột; `MONITORS_ONLY`: 2 Màn hình + Arm F160 — hỗ trợ chọn 1 hoặc 2 màn hình và tách riêng Arm `TS-ARM-*` với Phím chuột `TS-KB-*`).<br>2. Hệ thống tự động sinh số biên bản (`BG-...`) và kiểm tra nguyên tử trạng thái `AVAILABLE` trong `$transaction` để chống cấp trùng.<br>3. Nhấn "Xác nhận cấp phát" và xuất bản in biên bản BM-01 (3 bên ký). |
| **Luồng ngoại lệ** | Thiết bị đã bị người khác cấp phát hoặc chọn trùng 2 màn hình giống nhau $\rightarrow$ Hệ thống từ chối giao dịch và thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống chuyển các thiết bị sang `ASSIGNED`, gắn trách nhiệm vật chất vào hồ sơ nhân viên và lưu biên bản BM-01. |

##### UC-AST-01-03: Thu hồi Thiết bị đơn lẻ / Hàng loạt khi Thôi việc (Biểu mẫu BM-02)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-01-03` |
| **Tên Use Case** | Thu hồi Thiết bị đơn lẻ / Hàng loạt khi Thôi việc (Biểu mẫu BM-02) |
| **Mục tiêu** | Thu hồi một phần hoặc toàn bộ trang thiết bị của một nhân sự cùng lúc (`batch-return`) khi rời công ty để đưa về kho. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác "Thu hồi" hoặc "Thu hồi hàng loạt theo nhân sự" (`POST /api/assets/assignments/batch-return`). |
| **Luồng chính (Basic Flow)** | Chọn nhân sự / danh sách thiết bị đang giữ $\rightarrow$ Kiểm tra hiện trạng từng món, tiền bồi thường (nếu có) và xác nhận Security Wipe $\rightarrow$ Nhấn "Hoàn tất thu hồi" $\rightarrow$ Hệ thống đóng `AssetAssignment` (`RETURNED`), cập nhật trạng thái thiết bị (`AVAILABLE`/`DAMAGED`/`LOST`) và xuất biên bản thu hồi BM-02. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thu hồi Thiết bị khi Thôi việc (Biểu mẫu BM-02)" và cập nhật trạng thái hiển thị. |

##### UC-AST-01-04: Xử lý Bồi thường thiệt hại tài sản (Điều 129 BLLĐ)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-01-04` |
| **Tên Use Case** | Xử lý Bồi thường thiệt hại tài sản (Điều 129 BLLĐ) |
| **Mục tiêu** | Ghi nhận trách nhiệm vật chất đối với các thiết bị bị làm mất mát hoặc hư hỏng do lỗi chủ quan. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xử lý Bồi thường thiệt hại tài sản (Điều 129 BLLĐ)". |
| **Luồng chính (Basic Flow)** | Khi thu hồi, nếu phát hiện máy vỡ màn hình hoặc mất phụ kiện $\rightarrow$ Nhập số tiền bồi thường thiệt hại và lý do $\rightarrow$ Số tiền này được kẹp vào biên bản BM-02 làm căn cứ khấu trừ vào lương tháng cuối (khấu trừ không quá 30% lương theo Điều 102 BLLĐ). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xử lý Bồi thường thiệt hại tài sản (Điều 129 BLLĐ)" và cập nhật trạng thái hiển thị. |

##### UC-AST-01-05: Xác nhận Xóa an toàn dữ liệu công vụ (Security Wipe)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-01-05` |
| **Tên Use Case** | Xác nhận Xóa an toàn dữ liệu công vụ (Security Wipe) |
| **Mục tiêu** | Tuân thủ an toàn thông tin và bảo vệ dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP trước khi bàn giao máy cho người khác. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xác nhận Xóa an toàn dữ liệu công vụ (Security Wipe)". |
| **Luồng chính (Basic Flow)** | Khi thu hồi thiết bị theo biên bản BM-02, Quản trị viên tích chọn xác nhận **"Đã xóa an toàn dữ liệu (Security Wipe)"** và nhập ghi chú xóa dữ liệu (`dataWipeNotes`); hệ thống gắn cờ `securityWiped` và đưa thiết bị về kho (không xóa cứng bản ghi). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xác nhận Xóa an toàn dữ liệu công vụ (Security Wipe)" và cập nhật trạng thái hiển thị. |

---

### 3.9.2. Chức năng Quản lý Kho Thiết bị Định danh Serial (`AssetInventory.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Kho Thiết bị Định danh Serial
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_INV ["CHỨC NĂNG: KHO THIẾT BỊ (AssetInventory)"]
        UC1(["UC-AST-02-01: Xem Kho SKU (PRODUCT_CATALOG) / Cá thể (UNIT_LIST) & Ma trận"])
        UC2(["UC-AST-02-02: Nhập mới, Nhập lô & Bulk Import Excel"])
        UC3(["UC-AST-02-03: Quy trình Bảo trì 2 bước (Sửa chữa & Hoàn tất nhập kho)"])
        UC4(["UC-AST-02-04: Thanh lý / Xóa mềm đơn lẻ & hàng loạt"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-AST-02-01: Xem danh mục kho thiết bị & Tình trạng sử dụng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-02-01` |
| **Tên Use Case** | Xem danh mục kho thiết bị & Tình trạng sử dụng |
| **Mục tiêu** | Theo dõi toàn bộ số lượng trang thiết bị công nghệ hiện có trong kho công ty và tình trạng cấp phát. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh mục kho thiết bị & Tình trạng sử dụng". |
| **Luồng chính (Basic Flow)** | Mở "Kho tài sản" $\rightarrow$ Chuyển đổi 2 chế độ xem: **`PRODUCT_CATALOG`** (mặc định: gom nhóm theo dòng sản phẩm SKU như `SP-PC-XEON`, `SP-MON-EDRA27`, `SP-ARM-F160`, `SP-KB-EDRA`, số lượng tồn/cấp/thanh lý + **Modal Ma trận phân bổ chi tiết**) hoặc **`UNIT_LIST`** (từng thiết bị định danh Mã TS, Chủng loại, Serial, Giá mua, Tình trạng, Người giữ), kèm nút Xuất Excel. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh mục kho thiết bị & Tình trạng sử dụng" và cập nhật trạng thái hiển thị. |

##### UC-AST-02-02: Nhập mới thiết bị đơn lẻ, theo lô & Bulk Import Excel

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-02-02` |
| **Tên Use Case** | Nhập mới thiết bị đơn lẻ, theo lô & Bulk Import Excel |
| **Mục tiêu** | Nhập kho từng máy hoặc hàng loạt thiết bị mới mua sắm qua form nhập lô hoặc tải file Excel (`POST /api/assets/bulk-import`), kiểm soát duy nhất theo Mã tài sản (`code`). |
| **Tác nhân chính** | Quản trị viên (Admin / IT). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Nhấn "+ Thêm tài sản" hoặc "Nhập Excel" (`UniversalImportModal`). |
| **Luồng chính (Basic Flow)** | Nhấn "+ Thêm tài sản" (nhập Mã TS, Tên, Chủng loại, Số lượng lô, Serial, Vị trí, Giá mua) hoặc tải lên file Excel danh mục tài sản $\rightarrow$ Hệ thống kiểm tra trùng Mã tài sản (`code`) và lưu vào kho ở trạng thái `AVAILABLE` ("Sẵn sàng cấp phát"). |
| **Luồng ngoại lệ** | Mã tài sản bị trùng, giá âm hoặc thiếu thông tin bắt buộc $\rightarrow$ Hệ thống báo lỗi chi tiết và không lưu. |
| **Hậu điều kiện** | Danh mục tài sản mới được thêm vào kho và sẵn sàng cấp phát. |

##### UC-AST-02-03: Quy trình Bảo trì 2 bước (Chuyển sửa chữa & Hoàn tất)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-02-03` |
| **Tên Use Case** | Quy trình Bảo trì 2 bước (Chuyển sửa chữa & Hoàn tất) |
| **Mục tiêu** | Ghi nhận chuyển thiết bị đi sửa chữa/bảo dưỡng (tự động đóng biên bản đang cấp phát sang `DAMAGED` nếu máy đang giao) và hoàn tất bảo trì đưa lại về kho `AVAILABLE`. |
| **Tác nhân chính** | Quản trị viên (Admin / IT). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Nhấn "Chuyển bảo trì" (`POST /api/assets/:id/maintenance`) hoặc "Hoàn tất bảo trì" (`POST /api/assets/:id/maintenance-complete`). |
| **Luồng chính (Basic Flow)** | 1. Chọn thiết bị $\rightarrow$ Chuyển bảo trì (nhập lý do): hệ thống chuyển `Asset.status = MAINTENANCE` (nếu đang `ASSIGNED` sẽ đóng `AssetAssignment` sang `DAMAGED`).<br>2. Khi sửa xong, nhấn "Hoàn tất bảo trì" kèm chi phí bảo dưỡng (0đ hoặc số tiền thực tế) $\rightarrow$ Đưa máy về `AVAILABLE`. |
| **Luồng ngoại lệ** | Dữ liệu chi phí âm hoặc trạng thái thiết bị không hợp lệ $\rightarrow$ Hệ thống từ chối thực hiện. |
| **Hậu điều kiện** | Lịch sử bảo dưỡng và trạng thái kho thiết bị được cập nhật đồng bộ. |

##### UC-AST-02-04: Thanh lý / Xóa mềm đơn lẻ & hàng loạt

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-AST-02-04` |
| **Tên Use Case** | Thanh lý / Xóa mềm đơn lẻ & hàng loạt |
| **Mục tiêu** | Thanh lý và xóa mềm (`isDeleted = true`, `status = DISPOSED`) đối với các thiết bị hỏng hoặc hết khấu hao không còn cấp phát. |
| **Tác nhân chính** | Quản trị viên (Admin / IT). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Chọn một hoặc nhiều dòng tài sản và nhấn "Thanh lý / Xóa". |
| **Luồng chính (Basic Flow)** | Chọn thiết bị chưa có người giữ (`ACTIVE = 0`) $\rightarrow$ Xác nhận thanh lý $\rightarrow$ Hệ thống cập nhật `isDeleted = true, status = DISPOSED` để loại khỏi danh mục cấp phát nhưng vẫn bảo toàn lịch sử đối soát. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Thanh lý / Loại bỏ thiết bị hư hỏng khỏi kho" và cập nhật trạng thái hiển thị. |

---

## 3.10. PHÂN HỆ 10: THÔI VIỆC & BÀN GIAO (OFFBOARDING)

### 3.10.0. Sơ đồ Use Case Cấp 2: Thôi việc & Bàn giao
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_OFFB ["PHÂN HỆ: THÔI VIỆC & BÀN GIAO (Offboarding)"]
        UC_SUB_INIT(["Khởi tạo Quy trình Thôi việc"])
        UC_SUB_OGC(["Kiểm soát Checklist Bàn giao Đa phòng ban"])
        UC_SUB_HIST(["Sổ Lịch sử Thôi việc & Quyết toán"])
    end

    ADMIN --> UC_SUB_INIT
    ADMIN --> UC_SUB_OGC
    ADMIN --> UC_SUB_HIST

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_INIT,UC_SUB_OGC,UC_SUB_HIST uc;
```

---

### 3.10.1. Chức năng Quy trình Thôi việc (`OffboardingInitiate.jsx` / `OffboardingChecklist.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quy trình Thôi việc & Bàn giao
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_OFFB ["CHỨC NĂNG: QUY TRÌNH THÔI VIỆC"]
        UC1(["UC-OFFB-01-01: Khởi tạo / Đồng bộ QĐ TERMINATION (13 đầu việc 4 nhóm)"])
        UC2(["UC-OFFB-01-02: Chốt bàn giao 4 Tab, Thu hồi BM-02 & Ngoại lệ allowIncomplete"])
        UC3(["UC-OFFB-01-03: Khóa an ninh tài khoản (Finalize & Cron 18:00 hàng ngày)"])
        UC4(["UC-OFFB-01-04: Quyết toán Thôi việc (Điều 35 & 48 BLLĐ)"])
    end

    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3
    ADMIN --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-OFFB-01-01: Khởi tạo hồ sơ thôi việc (Sinh 13 đầu việc 4 nhóm)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-OFFB-01-01` |
| **Tên Use Case** | Khởi tạo hồ sơ thôi việc (Sinh 13 đầu việc 4 nhóm) |
| **Mục tiêu** | Tiếp nhận yêu cầu thôi việc (hoặc tự đồng bộ từ Quyết định `TERMINATION`), kiểm tra thời hạn báo trước theo Điều 35 BLLĐ (45/30/3 ngày) và tự động sinh bộ 13 đầu việc chia theo 4 nhóm (`Chuyên môn`, `Tài sản & IT`, `Hành chính`, `Nhân sự & Pháp lý`). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác khởi tạo thôi việc hoặc duyệt Quyết định `TERMINATION`. |
| **Luồng chính (Basic Flow)** | Chọn nhân sự, Loại nghỉ việc, Ngày nộp đơn, Ngày làm việc cuối cùng (hoặc lập ngay `+ Quyết định Thôi việc`) $\rightarrow$ Hệ thống đối chiếu Điều 35 BLLĐ và khởi tạo checklist 13 đầu việc 4 nhóm. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khởi tạo hồ sơ thôi việc (Sinh 13 đầu việc 4 nhóm)" và cập nhật trạng thái hiển thị. |

##### UC-OFFB-01-02: Chốt chặn bàn giao 4 Tab, Thu hồi nhanh BM-02 & Ngoại lệ `allowIncomplete`

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-OFFB-01-02` |
| **Tên Use Case** | Chốt chặn bàn giao 4 Tab, Thu hồi nhanh BM-02 & Ngoại lệ `allowIncomplete` |
| **Mục tiêu** | Ngăn chặn thất thoát thiết bị trước khi hoàn tất thôi việc, hỗ trợ thu hồi tài sản nhanh ngay trong tab Tài sản và cho phép HR xác nhận ngoại lệ checklist khi cần thiết. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Thao tác trên Modal Handover 4 Tab (`OffboardingModals.jsx`). |
| **Luồng chính (Basic Flow)** | Quản lý 4 tab (`Chuyên môn`, `Tài sản & IT BM-02`, `Hành chính`, `Nhân sự & Pháp lý`), thu hồi nhanh tài sản (`quick-return`) và in `BM-02`. Khi nhấn Hoàn tất (`finalize`): hệ thống **chặn cứng** nếu còn tài sản chưa thu hồi (`activeAssets > 0`); nếu còn đầu việc checklist chưa tick, hiển thị cảnh báo cho phép HR xác nhận ngoại lệ (`allowIncomplete = true`). |
| **Luồng ngoại lệ** | Còn tài sản `ACTIVE` chưa thu hồi $\rightarrow$ Hệ thống bắt buộc thu hồi trước khi cho phép Hoàn tất. |
| **Hậu điều kiện** | Hồ sơ bàn giao và tài sản được kiểm soát chặt chẽ trước khi khóa sổ nghỉ việc. |

##### UC-OFFB-01-03: Khóa an ninh tài khoản khi Hoàn tất & Cron tự động lúc 18:00 (UTC+7)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-OFFB-01-03` |
| **Tên Use Case** | Khóa an ninh tài khoản khi Hoàn tất & Cron tự động lúc 18:00 (UTC+7) |
| **Mục tiêu** | Thu hồi quyền truy cập hệ thống ngay khi Hoàn tất thôi việc (`Finalize`), hoặc tự động quét khóa hàng ngày lúc **18:00 (UTC+7)** (và nút quét thủ công) đối với nhân sự đã đến ngày nghỉ việc cuối cùng. |
| **Tác nhân chính** | Quản trị viên (Admin) & Hệ thống Cron tự động (`SYSTEM_18H_CRON`). |
| **Tiền điều kiện** | Nhân sự đang trong quy trình thôi việc và bật tham số `AUTO_LOCK_RESIGNED_ACCOUNTS`. |
| **Kích hoạt (Trigger)** | Nhấn "Hoàn tất thôi việc", bấm nút **"Quét an ninh khóa tài khoản"** (`trigger-daily-cutoff`), hoặc lịch tự động 18:00 mỗi ngày. |
| **Luồng chính (Basic Flow)** | 1. Khi nhấn `Finalize`: khóa tài khoản ngay (`isActive = false`), chuyển hợp đồng sang `TERMINATED` và nhân viên sang `RESIGNED`.<br>2. Hàng ngày lúc 18:00 (UTC+7), Cron tự động gọi `runDailySecurityCutoff` để khóa toàn bộ tài khoản đến/quá `lastWorkingDate` và ghi `AuditLog`. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khóa an ninh tài khoản khi Hoàn tất thôi việc" và cập nhật trạng thái hiển thị. |

##### UC-OFFB-01-04: Quyết toán Thôi việc theo Điều 35 & Điều 48 BLLĐ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-OFFB-01-04` |
| **Tên Use Case** | Quyết toán Thôi việc theo Điều 35 & Điều 48 BLLĐ |
| **Mục tiêu** | Tính toán khoản thanh toán phép năm chưa nghỉ hết (`estimatedLeavePay`) và đối chiếu nghĩa vụ báo trước theo Điều 35, Điều 48 BLLĐ. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Quyết toán Thôi việc theo Điều 35 & Điều 48 BLLĐ". |
| **Luồng chính (Basic Flow)** | Hệ thống tính tiền phép năm còn dư dựa trên lương cơ bản, đối chiếu nghĩa vụ báo trước Điều 35 BLLĐ và xuất số liệu quyết toán chi trả theo Điều 48 BLLĐ. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quyết toán Thôi việc theo Điều 35 & Điều 48 BLLĐ" và cập nhật trạng thái hiển thị. |

---

## 3.11. PHÂN HỆ 11: TỔNG QUAN ĐIỀU HÀNH, BÁO CÁO & QUẢN TRỊ HỆ THỐNG

### 3.11.0. Sơ đồ Use Case Cấp 2: Tổng quan, Báo cáo & Hệ thống
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph MOD_SYS ["PHÂN HỆ: TỔNG QUAN, BÁO CÁO & HỆ THỐNG"]
        UC_SUB_DSH(["Dashboard Điều hành Tổng quan (Dashboard.jsx)"])
        UC_SUB_REP(["Báo cáo Phân tích 7 Tab & Xuất Excel 8 Sheet"])
        UC_SUB_PAR(["Quản trị 5 Nhóm Tham số Nghiệp vụ Động"])
        UC_SUB_AUD(["Tra cứu & Ghi chú Audit Log 9 Phân hệ"])
    end

    ADMIN --> UC_SUB_DSH
    ADMIN --> UC_SUB_REP
    ADMIN --> UC_SUB_PAR
    ADMIN --> UC_SUB_AUD

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC_SUB_DSH,UC_SUB_REP,UC_SUB_PAR,UC_SUB_AUD uc;
```

---

### 3.11.1. Chức năng Tổng quan, Báo cáo & Quản trị Hệ thống (`Dashboard.jsx` / `ReportsDashboard.jsx` / `SystemParameters.jsx` / `AuditLogs.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Tổng quan, Báo cáo & Hệ thống
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]

    subgraph FUNC_SYS ["CHỨC NĂNG: TỔNG QUAN, BÁO CÁO & HỆ THỐNG"]
        UC0(["UC-SYS-01-00: Xem Dashboard Điều hành Tổng quan (6 KPI & 8 Widget)"])
        UC1(["UC-SYS-01-01: Xem Báo cáo 7 Tab & Xuất Excel 8 Sheet"])
        UC2(["UC-SYS-01-02: Điều chỉnh 5 Nhóm Tham số Động (Diff & Khôi phục)"])
        UC3(["UC-SYS-01-03: Tra cứu, Xuất Excel & Tạo ghi chú Audit Log 9 Phân hệ"])
    end

    ADMIN --> UC0
    ADMIN --> UC1
    ADMIN --> UC2
    ADMIN --> UC3

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN actor;
    class UC0,UC1,UC2,UC3 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-SYS-01-00: Xem Dashboard Điều hành Tổng quan (`Dashboard.jsx`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-01-00` |
| **Tên Use Case** | Xem Dashboard Điều hành Tổng quan (`Dashboard.jsx`) |
| **Mục tiêu** | Cung cấp bức tranh vận hành thời gian thực theo Tháng hoặc Năm cho Ban Giám đốc & HR. |
| **Tác nhân chính** | Quản trị viên (Admin / HR / Manager). |
| **Tiền điều kiện** | Đã đăng nhập Cổng Quản trị (`/internal/dashboard`). |
| **Kích hoạt (Trigger)** | Mở trang Tổng quan hoặc đổi bộ lọc Tháng / Năm. |
| **Luồng chính (Basic Flow)** | Hệ thống gọi `GET /api/dashboard/overview` hiển thị 6 thẻ KPI điều hành, 3 biểu đồ (Quy mô 12 tháng, Cơ cấu cấp bậc, Biến động 6 tháng) và 8 widget cảnh báo (Việc chờ duyệt, Hợp đồng sắp hết hạn, Chấm công/Phép, Tuyển dụng, Hội nhập, Quy trình/Quyết định, Chất lượng hồ sơ...). |
| **Luồng ngoại lệ** | Tài khoản không thuộc cấp quản trị bị từ chối quyền truy cập API dashboard. |
| **Hậu điều kiện** | Số liệu điều hành được hiển thị trực quan theo thời gian thực. |

##### UC-SYS-01-01: Xem Báo cáo Tổng hợp 7 Tab & Xuất Excel 8 Sheet (`ReportsDashboard.jsx`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-01-01` |
| **Tên Use Case** | Xem Báo cáo Tổng hợp 7 Tab & Xuất Excel 8 Sheet |
| **Mục tiêu** | Hợp nhất phân tích đa chiều phục vụ ra quyết định từ 7 phân hệ nghiệp vụ và xuất báo cáo Excel tổng hợp. |
| **Tác nhân chính** | Quản trị viên (Admin / HR / Manager). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Mở "Báo cáo" (`ReportsDashboard.jsx`), chuyển tab hoặc bấm "Xuất Báo Cáo Excel (.xlsx)". |
| **Luồng chính (Basic Flow)** | Mở "Báo cáo" $\rightarrow$ Chuyển đổi 7 tab: **`DEPT_QUOTA`** (Định biên), **`PAYROLL`** (Quỹ lương LLA — chọn từng kỳ hoặc lũy kế `ALL`, bóc tách BHXH 8%/BHYT 1.5%/BHTN 1%, Công đoàn, Tạm ứng, Cột O không trừ lương), **`DEMOGRAPHICS`** (Giới tính, Thâm niên, HĐLĐ, Cấp bậc), **`ASSETS`**, **`RECRUITMENT`**, **`ATTENDANCE`** (Toàn bộ hoặc theo tháng), **`KPI`** (chỉ tính phiếu `COMPLETED`) $\rightarrow$ Có thể bấm xuất file Excel gồm **8 sheet** (`1_Tong_Quan`..`8_KPI`, bao gồm toàn bộ các kỳ lương `allPayrollPeriods`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc mất kết nối $\rightarrow$ Hệ thống hiển thị trạng thái lỗi kèm nút tải lại. |
| **Hậu điều kiện** | Dữ liệu phân tích 7 phân hệ và tệp Excel 8 sheet phản ánh đúng thực tế CSDL. |

##### UC-SYS-01-02: Điều chỉnh 5 Nhóm Tham số Nghiệp vụ Động (`SystemParameters.jsx`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-01-02` |
| **Tên Use Case** | Điều chỉnh 5 Nhóm Tham số Nghiệp vụ Động (`SystemSetting`) |
| **Mục tiêu** | Cho phép quản trị viên tùy biến các tham số quy chế LLA và pháp luật (BHXH `8%`, BHYT `1.5%`, BHTN `1%`, trần BHXH/BHTN, độ trễ `3 tháng`, Quỹ Công đoàn `100k`, Phụ cấp cố định `500k`, Thứ 7 cách tuần, OT, Phép, Tuyển dụng, Thưởng KPI, Khóa tài khoản 18h) trực tiếp từ giao diện 2 chế độ Grid/Table *(không còn các tham số giảm trừ thuế TNCN PIT)*. |
| **Tác nhân chính** | Quản trị viên (Admin / HR). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Sửa giá trị tham số trên `SystemParameters.jsx` hoặc nhấn "Mặc định pháp luật". |
| **Luồng chính (Basic Flow)** | 1. Chọn chế độ xem lưới 2 cột (`GRID`) hoặc bảng (`TABLE`), lọc trong 5 nhóm (`PAYROLL`, `ATTENDANCE`, `HR`, `RECRUITMENT`, `PERFORMANCE`), bật lọc tham số đã sửa (`onlyDirty`) hoặc khác mặc định (`onlyCustomDefault`).<br>2. Thanh nổi hiển thị số thay đổi chưa lưu; khi lưu tham số nhạy cảm (`PAYROLL`/`SALARY`/`BONUS`), bật hộp thoại SweetAlert2 **đối chiếu Giá trị cũ $\rightarrow$ Giá trị mới** trước khi gọi `PUT /api/settings/bulk` (chỉ gửi các mục đã sửa).<br>3. Hỗ trợ khôi phục chuẩn mặc định qua `POST /api/settings/reset`. |
| **Luồng ngoại lệ** | Định dạng giờ `HH:mm` hoặc giá trị số âm / vượt ngưỡng không hợp lệ $\rightarrow$ Hệ thống chặn lưu và cảnh báo. |
| **Hậu điều kiện** | Tham số mới được lưu CSDL, ghi `AuditLog` diff và áp dụng cho các động cơ tính toán. |

##### UC-SYS-01-03: Tra cứu, Xuất Excel & Tạo ghi chú Kiểm toán (`AuditLogs.jsx`)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-01-03` |
| **Tên Use Case** | Tra cứu, Xuất Excel & Tạo ghi chú Kiểm toán (`Audit Logs`) |
| **Mục tiêu** | Giám sát truy vết toàn hệ thống theo 9 phân hệ nghiệp vụ và lưu trữ biên bản kiểm toán bất biến. |
| **Tác nhân chính** | Quản trị viên (Admin / HR). |
| **Tiền điều kiện** | Quản trị viên đã đăng nhập Cổng Quản trị hệ thống (/internal). |
| **Kích hoạt (Trigger)** | Mở "Nhật ký hệ thống" (`AuditLogs.jsx`). |
| **Luồng chính (Basic Flow)** | Mở "Nhật ký hệ thống" $\rightarrow$ Lọc theo **9 Tab phân hệ** (`ALL`, `SECURITY`, `HR`, `ATTENDANCE`, `LEAVE`, `PAYROLL`, `KPI`, `RECRUITMENT`, `ASSET`), **4 nhóm thao tác** (`CREATE`, `UPDATE`, `APPROVE`, `DELETE`), mã bảng, hành động đã Việt hóa, khoảng ngày (`fromDate <= toDate`), tìm kiếm tự do $\rightarrow$ Xem chi tiết, xuất Excel `.xlsx` (chống formula injection, tối đa 2.000 dòng) hoặc tạo **Ghi chú kiểm toán thủ công** (`POST /api/settings/audit-logs`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tra cứu Nhật ký Kiểm toán Hệ thống (Audit Logs)" và cập nhật trạng thái hiển thị. |

---

## 3.12. CỔNG TỰ PHỤC VỤ NHÂN VIÊN (EMPLOYEE ESS PORTAL)

### 3.12.0. Sơ đồ Use Case Cấp 2: Cổng Nhân viên ESS
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph MOD_ESS ["CỔNG NHÂN VIÊN TỰ PHỤC VỤ (ESS)"]
        UC_SUB_DSH(["0. Dashboard Cá nhân ESS & Đổi mật khẩu lần đầu"])
        UC_SUB_ATT(["1. Chấm công chỉ đọc, Giải trình 3 loại & Đăng ký OT"])
        UC_SUB_LEA(["2. Quản lý Nghỉ phép Cá nhân"])
        UC_SUB_PAY(["3. Tra cứu & In Phiếu lương Bảo mật A4"])
        UC_SUB_KPI(["4. Mục tiêu & Tự đánh giá KPI"])
        UC_SUB_PRF(["5. Quản lý Hồ sơ 10 Tab (3 tầng sửa)"])
    end

    EMP --> UC_SUB_DSH
    EMP --> UC_SUB_ATT
    EMP --> UC_SUB_LEA
    EMP --> UC_SUB_PAY
    EMP --> UC_SUB_KPI
    EMP --> UC_SUB_PRF

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC_SUB_DSH,UC_SUB_ATT,UC_SUB_LEA,UC_SUB_PAY,UC_SUB_KPI,UC_SUB_PRF uc;
```

---

### 3.12.1. Chức năng Phiếu lương Cá nhân Bảo mật (`Payslip.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Phiếu lương Cá nhân ESS
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_ESS_PAY ["CỔNG ESS: PHIẾU LƯƠNG CÁ NHÂN"]
        UC1(["UC-ESS-03-01: Xem danh sách phiếu lương & Ẩn/Hiện số tiền"])
        UC2(["UC-ESS-03-02: Xác thực quyền riêng tư (Chống xem trộm)"])
        UC3(["UC-ESS-03-03: Xem thu nhập, Ngày công, Tách chặng & Thưởng KPI"])
        UC4(["UC-ESS-03-04: Xem tách 3 quỹ BH (8/1.5/1%), Tạm ứng & Công đoàn"])
        UC5(["UC-ESS-03-05: In Phiếu lương A4 & Gửi thắc mắc lương"])
        UC6(["UC-ESS-03-06: Xem số tiền thực nhận (Net Salary)"])
    end

    EMP --> UC1
    EMP --> UC2
    EMP --> UC3
    EMP --> UC4
    EMP --> UC5
    EMP --> UC6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC1,UC2,UC3,UC4,UC5,UC6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ESS-03-01: Xem danh sách phiếu lương các tháng

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-01` |
| **Tên Use Case** | Xem danh sách phiếu lương các tháng |
| **Mục tiêu** | Người lao động theo dõi lịch sử thu nhập hàng tháng của bản thân. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh sách phiếu lương các tháng". |
| **Luồng chính (Basic Flow)** | Mở "Phiếu lương" $\rightarrow$ Xem danh sách các tháng đã được quyết toán lương. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh sách phiếu lương các tháng" và cập nhật trạng thái hiển thị. |

##### UC-ESS-03-02: Xác thực quyền riêng tư (Chống xem trộm dữ liệu)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-02` |
| **Tên Use Case** | Xác thực quyền riêng tư (Chống xem trộm dữ liệu) |
| **Mục tiêu** | Bảo vệ tính bí mật tiền lương trong doanh nghiệp, đảm bảo mỗi nhân viên **chỉ nhìn thấy duy nhất phiếu lương của chính mình**, tuyệt đối không thể xem trộm phiếu lương của người khác. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xác thực quyền riêng tư (Chống xem trộm dữ liệu)". |
| **Luồng chính (Basic Flow)** | Nhân viên chọn tháng cần tra cứu $\rightarrow$ Hệ thống tự động nhận diện danh tính của tài khoản đang đăng nhập và chỉ truy xuất đúng phiếu lương thuộc sở hữu của nhân viên này. |
| **Luồng ngoại lệ** | Nếu cố tình thay đổi tham số để truy vấn lương của đồng nghiệp $\rightarrow$ Hệ thống phát hiện vi phạm quyền riêng tư, từ chối và cảnh báo: *"Bạn không có quyền xem thông tin thu nhập của nhân sự khác!"*. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xác thực quyền riêng tư (Chống xem trộm dữ liệu)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-03-03: Xem chi tiết thu nhập & Ngày công thực tế

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-03` |
| **Tên Use Case** | Xem chi tiết thu nhập & Ngày công thực tế |
| **Mục tiêu** | Minh bạch số ngày công thực tế và các khoản tiền làm thêm giờ. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem chi tiết thu nhập & Ngày công thực tế". |
| **Luồng chính (Basic Flow)** | Hiển thị Phần I của phiếu lương: Lương cơ bản theo hợp đồng, Số ngày công thực tế đi làm, Tiền làm thêm giờ (OT), Các khoản phụ cấp cố định $\rightarrow$ Tổng thu nhập Gross. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem chi tiết thu nhập & Ngày công thực tế" và cập nhật trạng thái hiển thị. |

##### UC-ESS-03-04: Xem chi tiết tách 3 quỹ Bảo hiểm, Tạm ứng & Quỹ Công đoàn

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-04` |
| **Tên Use Case** | Xem chi tiết tách 3 quỹ Bảo hiểm, Tạm ứng & Quỹ Công đoàn |
| **Mục tiêu** | Người lao động nắm rõ từng khoản khấu trừ theo chuẩn LLA *(không trừ Thuế TNCN)*. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Mở chi tiết một kỳ phiếu lương trên `Payslip.jsx`. |
| **Luồng chính (Basic Flow)** | Hiển thị Phần II: Tách riêng 3 dòng bảo hiểm **BHXH (8%)**, **BHYT (1.5%)**, **BHTN (1%)**, **Tạm ứng**, **Quỹ Công đoàn (`100.000đ` sau khi ký HĐ chính thức)** và dòng theo dõi **Phạt đi muộn Cột O (không trừ vào lương Net)**. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hiển thị minh bạch toàn bộ các khoản trích nộp và khấu trừ của kỳ lương. |

##### UC-ESS-03-05: In Phiếu lương A4 & Gửi thắc mắc lương

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-05` |
| **Tên Use Case** | In Phiếu lương A4 & Gửi thắc mắc lương |
| **Mục tiêu** | Cho phép nhân viên in lưu phiếu lương định dạng A4 hoặc phản hồi ngay cho bộ phận C&B khi phát hiện sai lệch. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Nhấn nút "In phiếu lương" hoặc "Gửi thắc mắc lương". |
| **Luồng chính (Basic Flow)** | Nhấn In phiếu lương để mở cửa sổ `window.print` khổ A4, hoặc bấm Gửi thắc mắc (`mailto:cb@lla.vn`) kèm tiêu đề kỳ lương và mã nhân viên; hỗ trợ nút ẩn/hiện số tiền bảo mật. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Nhân viên xuất được bản in A4 hoặc mở thư phản hồi C&B nhanh chóng. |

##### UC-ESS-03-06: Xem số tiền thực nhận (Net Salary)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-03-06` |
| **Tên Use Case** | Xem số tiền thực nhận (Net Salary) |
| **Mục tiêu** | Xác nhận số tiền thực nhận chuyển về tài khoản ngân hàng. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem số tiền thực nhận (Net Salary)". |
| **Luồng chính (Basic Flow)** | Hiển thị Phần III: Số tiền thực nhận nổi bật màu xanh lá cây kèm thông tin tài khoản ngân hàng thụ hưởng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem số tiền thực nhận (Net Salary)" và cập nhật trạng thái hiển thị. |

---

### 3.12.2. Chức năng Đồng bộ Chấm công & Giải trình công (`Attendance.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Chấm công & Giải trình công ESS
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_ESS_ATT ["CỔNG ESS: CHẤM CÔNG, GIẢI TRÌNH & OT"]
        UC1(["UC-ESS-01-01: Đồng bộ công từ Máy vân tay (Chặn tự điểm danh)"])
        UC2(["UC-ESS-01-02: Tra cứu Log vân tay (Lịch tháng / Bảng)"])
        UC3(["UC-ESS-01-03: Lập Đơn xác nhận công & In biên bản A4"])
        UC4(["UC-ESS-01-04: Lập Đơn xin đi muộn / về sớm (Hạn mức 3 lần)"])
        UC5(["UC-ESS-01-05: Đăng ký & Tự hủy đơn Làm thêm giờ OT (EmployeeOT)"])
    end

    EMP --> UC1
    EMP --> UC2
    EMP --> UC3
    EMP --> UC4
    EMP --> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ESS-01-01: Đồng bộ dữ liệu Chấm công từ Máy vân tay / Khuôn mặt (Chặn tự điểm danh online)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-01-01` |
| **Tên Use Case** | Đồng bộ dữ liệu Chấm công từ Máy vân tay / Khuôn mặt (Chặn tự điểm danh online) |
| **Mục tiêu** | Hiển thị dữ liệu chấm công đồng bộ một chiều từ thiết bị vật lý (chỉ đọc) trên cổng ESS và chặn mọi thao tác tự điểm danh online từ tài khoản Nhân viên. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đồng bộ dữ liệu Chấm công từ Máy vân tay / Khuôn mặt (Chặn tự điểm danh online)". |
| **Luồng chính (Basic Flow)** | Nhân viên mở màn hình "Chấm công & Giải trình" $\rightarrow$ Hệ thống hiển thị dữ liệu vào/ra đã đồng bộ từ máy chấm công ở chế độ Chỉ đọc (không có nút tự Check-in/Check-out). |
| **Luồng ngoại lệ** | Nếu phát sinh yêu cầu tự điểm danh online từ tài khoản `EMPLOYEE` $\rightarrow$ Hệ thống chặn và từ chối quyền thao tác. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đồng bộ dữ liệu Chấm công từ Máy vân tay / Khuôn mặt (Chặn tự điểm danh online)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-01-02: Tra cứu Log vân tay & Lịch sử ngày công cá nhân

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-01-02` |
| **Tên Use Case** | Tra cứu Log vân tay & Lịch sử ngày công cá nhân |
| **Mục tiêu** | Tự kiểm tra lịch sử quẹt vân tay, giờ In/Out và số ngày công tích lũy theo từng tháng. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tra cứu Log vân tay & Lịch sử ngày công cá nhân". |
| **Luồng chính (Basic Flow)** | Chọn Tháng/Năm $\rightarrow$ Bảng hiển thị danh sách các ngày làm việc: Ngày, Giờ vào, Giờ ra, Phút đi muộn, Trạng thái và Tổng công tích lũy tháng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tra cứu Log vân tay & Lịch sử ngày công cá nhân" và cập nhật trạng thái hiển thị. |

##### UC-ESS-01-03: Lập Đơn xin xác nhận chấm công & In biên bản A4

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-01-03` |
| **Tên Use Case** | Lập Đơn xin xác nhận chấm công & In biên bản A4 |
| **Mục tiêu** | Lập văn bản giải trình khi quên quẹt vân tay để trình ký xác nhận và in biên bản A4. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Lập Đơn xin xác nhận chấm công & In biên bản A4". |
| **Luồng chính (Basic Flow)** | Nhấn "Làm Đơn xác nhận công" $\rightarrow$ Chọn Ngày, Loại giải trình (Quên Check-out / Quên Check-in / Chưa làm vân tay), Lý do (nhân viên không tự nhập giờ công, có xem trước biên bản A4) $\rightarrow$ Hệ thống kiểm tra kỳ lương chưa khóa $\rightarrow$ Lưu đơn `PENDING` và hỗ trợ "In biên bản A4". |
| **Luồng ngoại lệ** | Kỳ lương đã khóa sổ (`LOCKED`) $\rightarrow$ Chặn gửi đơn giải trình. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Lập Đơn xin xác nhận chấm công & In biên bản A4" và cập nhật trạng thái hiển thị. |

##### UC-ESS-01-04: Lập Đơn xin phép đi muộn / về sớm (Hạn mức 3 lần/tháng miễn phạt)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-01-04` |
| **Tên Use Case** | Lập Đơn xin phép đi muộn / về sớm (Hạn mức 3 lần/tháng miễn phạt) |
| **Mục tiêu** | Xin phép đến muộn (`LATE_PERMISSION`) hoặc về sớm (`EARLY_LEAVE_PERMISSION`) theo quy chuẩn LLA (hạn mức miễn phạt 3 lần/tháng). |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại màn hình `AttendanceExplanations.jsx`. |
| **Luồng chính (Basic Flow)** | Nhấn lập đơn đi muộn hoặc xin phép về sớm $\rightarrow$ Chọn ngày, khoảng thời gian (15 phút – 2 tiếng), lý do $\rightarrow$ Hiển thị cảnh báo nếu vượt hạn mức miễn phạt 3 lần/tháng $\rightarrow$ Gửi đơn lên hệ thống (`PENDING`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Lập Đơn xin phép đi muộn (Hạn mức 3 lần/tháng miễn phạt)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-01-05: Đăng ký Làm thêm giờ OT (Tuân thủ 3 trần Điều 107 BLLĐ)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-01-05` |
| **Tên Use Case** | Đăng ký Làm thêm giờ OT (Tuân thủ 3 trần Điều 107 BLLĐ) |
| **Mục tiêu** | Đăng ký làm thêm giờ kiểm soát chặt 3 trần Điều 107 BLLĐ ($\le 4\text{h/ngày}$, $\le 40\text{h/tháng}$, $\le 200\text{h/năm}$), không trùng ngày nghỉ phép đã duyệt và kỳ lương chưa khóa. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Đăng ký Làm thêm giờ OT (Tuân thủ 3 trần Điều 107 BLLĐ)". |
| **Luồng chính (Basic Flow)** | Nhấn "Đăng ký làm thêm (OT)" $\rightarrow$ Nhập Ngày, Số giờ, Lý do $\rightarrow$ Hệ thống kiểm tra kỳ lương chưa khóa, không trùng ngày nghỉ phép đã duyệt và cả 3 trần ($\le 4\text{h/ngày}$, $\le 40\text{h/tháng}$, $\le 200\text{h/năm}$) $\rightarrow$ Lưu đơn `PENDING`. |
| **Luồng ngoại lệ** | Vượt bất kỳ trần nào hoặc trùng ngày nghỉ phép / kỳ lương đã khóa $\rightarrow$ Hệ thống chặn gửi và báo lỗi chi tiết. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Đăng ký Làm thêm giờ OT (Tuân thủ 3 trần Điều 107 BLLĐ)" và cập nhật trạng thái hiển thị. |

---

### 3.12.3. Chức năng Quản lý Nghỉ phép Cá nhân (`Leave.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Quản lý Nghỉ phép ESS
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_ESS_LEA ["CỔNG ESS: NGHỈ PHÉP CÁ NHÂN"]
        UC1(["UC-ESS-02-01: Tra cứu quỹ phép năm & Phép thâm niên"])
        UC2(["UC-ESS-02-02: Nộp đơn xin nghỉ phép (Khóa sổ, Trùng lịch, Bàn giao)"])
        UC3(["UC-ESS-02-03: Ràng buộc tồn quỹ phép & Đăng ký UNPAID"])
        UC4(["UC-ESS-02-04: Theo dõi & Tự hủy đơn PENDING (Xóa đơn)"])
    end

    EMP --> UC1
    EMP --> UC2
    EMP --> UC3
    EMP --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ESS-02-01: Tra cứu quỹ phép năm & Ngày phép thâm niên

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-02-01` |
| **Tên Use Case** | Tra cứu quỹ phép năm & Ngày phép thâm niên |
| **Mục tiêu** | Nắm rõ số ngày nghỉ phép năm được hưởng theo luật, số ngày đã sử dụng và số dư phép năm khả dụng. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tra cứu quỹ phép năm & Ngày phép thâm niên". |
| **Luồng chính (Basic Flow)** | Mở "Quản lý nghỉ phép" $\rightarrow$ Xem thẻ thống kê: Tổng quỹ phép năm (12 ngày + thâm niên), Đã sử dụng, Tạm giữ (Soft-lock) và Số dư khả dụng. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tra cứu quỹ phép năm & Ngày phép thâm niên" và cập nhật trạng thái hiển thị. |

##### UC-ESS-02-02: Nộp đơn xin nghỉ phép (Kiểm tra khóa sổ, trùng lịch, bàn giao & Điều 115)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-02-02` |
| **Tên Use Case** | Nộp đơn xin nghỉ phép (Kiểm tra khóa sổ, trùng lịch, bàn giao & Điều 115) |
| **Mục tiêu** | Gửi yêu cầu xin nghỉ làm việc sau khi kiểm tra khóa sổ kỳ lương, trùng lịch (`checkLeaveOverlap`), người bàn giao & duyệt BOD nếu nghỉ $> 2$ ngày, và trần Điều 115 (`maxDaysPerOccasion`). |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Nộp đơn xin nghỉ phép (Kiểm tra khóa sổ, trùng lịch, bàn giao & Điều 115)". |
| **Luồng chính (Basic Flow)** | 1. Nhấn "+ Tạo đơn xin nghỉ", chọn Loại nghỉ, Thời gian, Ca nghỉ (Cả ngày / Sáng / Chiều), Lý do và Người bàn giao (bắt buộc nếu $> 2$ ngày).<br>2. Hệ thống trừ ngày nghỉ tuần và ngày Lễ (Điều 112), kiểm tra khóa sổ kỳ lương, chống trùng lịch, trần Điều 115 và số dư phép khả dụng.<br>3. Lưu đơn `PENDING` và Soft-lock số ngày phép tương ứng. |
| **Luồng ngoại lệ** | Vi phạm khóa sổ, trùng lịch, thiếu người bàn giao khi nghỉ $> 2$ ngày hoặc vượt trần Điều 115 $\rightarrow$ Hệ thống từ chối tạo đơn. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Nộp đơn xin nghỉ phép (Kiểm tra khóa sổ, trùng lịch, bàn giao & Điều 115)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-02-03: Ràng buộc tồn quỹ phép & Đăng ký Nghỉ không lương (UNPAID)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-02-03` |
| **Tên Use Case** | Ràng buộc tồn quỹ phép & Đăng ký Nghỉ không lương (UNPAID) |
| **Mục tiêu** | Chặn nộp đơn nghỉ có lương vượt quá tồn quỹ phép và hỗ trợ nhân viên chủ động chọn loại Nghỉ không lương (`UNPAID`). |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Ràng buộc tồn quỹ phép & Đăng ký Nghỉ không lương (UNPAID)". |
| **Luồng chính (Basic Flow)** | Người dùng thực hiện thao tác theo quy trình chuẩn trên màn hình. |
| **Luồng ngoại lệ** | Nếu số ngày phép năm yêu cầu > Số dư khả dụng $\rightarrow$ Hệ thống báo lỗi vượt quỹ phép (không tự động chuyển loại); nhân viên chủ động chọn lại loại `UNPAID` để gửi đơn không trừ quỹ phép. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Ràng buộc tồn quỹ phép & Đăng ký Nghỉ không lương (UNPAID)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-02-04: Theo dõi tiến trình & Tự hủy đơn PENDING (Xóa đơn + Giải phóng Soft-lock)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-02-04` |
| **Tên Use Case** | Theo dõi tiến trình & Tự hủy đơn PENDING (Xóa đơn + Giải phóng Soft-lock) |
| **Mục tiêu** | Theo dõi trạng thái duyệt và chủ động hủy đơn khi còn `PENDING` bằng cách xóa hẳn bản ghi đơn khỏi CSDL và giải phóng Soft-lock. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Theo dõi tiến trình & Tự hủy đơn PENDING (Xóa đơn + Giải phóng Soft-lock)". |
| **Luồng chính (Basic Flow)** | Nhấn "Hủy đơn" trên đơn `PENDING` $\rightarrow$ Xác nhận $\rightarrow$ Hệ thống giải phóng số ngày phép đang tạm giữ và xóa hẳn bản ghi `LeaveRequest` khỏi CSDL. |
| **Luồng ngoại lệ** | Đơn đã được duyệt hoặc từ chối $\rightarrow$ Không cho phép nhân viên tự hủy. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Theo dõi tiến trình & Tự hủy đơn PENDING (Xóa đơn + Giải phóng Soft-lock)" và cập nhật trạng thái hiển thị. |

---

### 3.12.4. Chức năng Mục tiêu & Tự đánh giá KPI (`KPI.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Mục tiêu & Tự đánh giá KPI
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_ESS_KPI ["CỔNG ESS: MỤC TIÊU & ĐÁNH GIÁ KPI"]
        UC1(["UC-ESS-04-01: Xem danh mục mục tiêu KPI được giao"])
        UC2(["UC-ESS-04-02: Cập nhật kết quả thực tế đạt được Achieved"])
        UC3(["UC-ESS-04-03: Tự động tính điểm tự chấm theo trọng số"])
        UC4(["UC-ESS-04-04: Khóa cứng Target/Weight chống gian lận"])
    end

    EMP --> UC1
    EMP --> UC2
    EMP --> UC3
    EMP --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ESS-04-01: Xem danh mục mục tiêu KPI được giao theo chu kỳ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-04-01` |
| **Tên Use Case** | Xem danh mục mục tiêu KPI được giao theo chu kỳ |
| **Mục tiêu** | Người lao động nắm rõ các chỉ tiêu công việc và tỷ lệ trọng số chịu trách nhiệm trong kỳ. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem danh mục mục tiêu KPI được giao theo chu kỳ". |
| **Luồng chính (Basic Flow)** | Mở "Mục tiêu & Đánh giá KPI" $\rightarrow$ Xem danh sách tiêu chí: Tên tiêu chí, Mô tả phương pháp đo, Chỉ tiêu giao (Target), Trọng số %, Kết quả thực tế, Thanh tiến độ hoàn thành %. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem danh mục mục tiêu KPI được giao theo chu kỳ" và cập nhật trạng thái hiển thị. |

##### UC-ESS-04-02: Cập nhật kết quả thực tế đạt được (Achieved)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-04-02` |
| **Tên Use Case** | Cập nhật kết quả thực tế đạt được (Achieved) |
| **Mục tiêu** | Ghi nhận sản lượng hoặc tiến độ thực tế hoàn thành định kỳ. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Cập nhật kết quả thực tế đạt được (Achieved)". |
| **Luồng chính (Basic Flow)** | Nhập số lượng thực tế đạt được vào ô `Achieved` $\rightarrow$ Nhập ghi chú minh chứng công việc $\rightarrow$ Bấm "Cập nhật tiến độ". |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Cập nhật kết quả thực tế đạt được (Achieved)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-04-03: Tự động tính điểm tự đánh giá theo trọng số (Self Score)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-04-03` |
| **Tên Use Case** | Tự động tính điểm tự đánh giá theo trọng số (Self Score) |
| **Mục tiêu** | Minh bạch hóa điểm số năng lực cá nhân thời gian thực. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tự động tính điểm tự đánh giá theo trọng số (Self Score)". |
| **Luồng chính (Basic Flow)** | Khi nhân viên nhập kết quả thực tế (`PUT /api/kpi/kpi/:id`), hệ thống tính % hoàn thành qua hàm `calculateKpiProgress` hỗ trợ 3 chiều (`HIGHER_IS_BETTER` trần `maxScoreCap=120%`, `LOWER_IS_BETTER` cho phép `target=0`, `BOOLEAN`). Sau đó nhân viên chủ động bấm "Gửi tự đánh giá" (`PUT /api/kpi/reviews/:id/self-review`) để ghi nhận `selfScore` và nhận xét tự đánh giá sang màn hình Quản lý (`/internal/performance/reviews`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tự động tính điểm tự đánh giá theo trọng số (Self Score)" và cập nhật trạng thái hiển thị. |

##### UC-ESS-04-04: Khóa cứng Target & Trọng số chống gian lận

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-04-04` |
| **Tên Use Case** | Khóa cứng Target & Trọng số chống gian lận |
| **Mục tiêu** | Bảo toàn tính liêm chính dữ liệu đánh giá hiệu suất. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Khóa cứng Target & Trọng số chống gian lận". |
| **Luồng chính (Basic Flow)** | Hệ thống khóa hoàn toàn chế độ chỉnh sửa đối với cột Chỉ tiêu (Target) và Trọng số (Weight) trên giao diện nhân viên, chỉ cho phép chỉnh sửa giá trị Kết quả thực tế (`Achieved`). |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Khóa cứng Target & Trọng số chống gian lận" và cập nhật trạng thái hiển thị. |

---

### 3.12.5. Chức năng Hồ sơ Cá nhân & Đăng ký Thân nhân (`Profile.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Hồ sơ Cá nhân & Thân nhân ESS
```mermaid
flowchart LR
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_ESS_PRF ["CỔNG ESS: HỒ SƠ CÁ NHÂN & THÂN NHÂN"]
        UC1(["UC-ESS-05-01: Xem chi tiết lý lịch 10 Tab thông tin"])
        UC2(["UC-ESS-05-02: Sửa 3 tầng (Lưu ngay vs Gửi HR duyệt ProfileChangeRequest)"])
        UC3(["UC-ESS-05-03: Quản lý Người thân & Người phụ thuộc"])
        UC4(["UC-ESS-05-04: Tải lên & Quản lý scan Bằng cấp, Chứng chỉ"])
    end

    EMP --> UC1
    EMP --> UC2
    EMP --> UC3
    EMP --> UC4

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class EMP actor;
    class UC1,UC2,UC3,UC4 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-ESS-05-01: Xem chi tiết lý lịch 10 Tab thông tin

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-05-01` |
| **Tên Use Case** | Xem chi tiết lý lịch 10 Tab thông tin |
| **Mục tiêu** | Người lao động tra cứu hồ sơ 360° gồm 10 Tab thông tin (kèm thanh % hoàn thiện hồ sơ và Tài khoản & Bảo mật) của chính mình. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem chi tiết lý lịch 10 Tab thông tin". |
| **Luồng chính (Basic Flow)** | Mở "Hồ sơ cá nhân" (`Profile.jsx`) $\rightarrow$ Xem 10 nhóm thông tin: *Lý lịch & Liên hệ, Công việc & Tổ chức, Hợp đồng & Lương, Ngân hàng/Thuế/BHXH, Người thân & Phụ thuộc, Học vấn & Kinh nghiệm, Tài sản & Thiết bị, Quyết định & Lịch sử, Hồ sơ đính kèm, Tài khoản & Bảo mật*. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem chi tiết lý lịch 10 Tab thông tin" và cập nhật trạng thái hiển thị. |

##### UC-ESS-05-02: Chỉnh sửa thông tin hồ sơ theo 3 tầng bảo mật

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-05-02` |
| **Tên Use Case** | Chỉnh sửa thông tin hồ sơ theo 3 tầng bảo mật |
| **Mục tiêu** | Phân tách rõ dữ liệu nhân viên tự cập nhật ngay với dữ liệu định danh/tài chính nhạy cảm bắt buộc gửi HR kiểm duyệt (`ProfileChangeRequest`). |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Nhấn lưu chỉnh sửa trên `Profile.jsx` (`PUT /api/employees/:id`). |
| **Luồng chính (Basic Flow)** | - Nhóm **Lưu ngay**: SĐT, Email cá nhân, Chỗ ở hiện tại/tạm trú, Liên hệ khẩn cấp, Kinh nghiệm, Tài liệu đính kèm $\rightarrow$ Cập nhật trực tiếp.<br>- Nhóm **Cần HR duyệt** (Địa chỉ thường trú, Tên/STK ngân hàng, CCCD, MST, BHXH, Họ tên, Ngày sinh...): Hệ thống **không ghi đè trực tiếp**, mà tự động tạo `ProfileChangeRequest` (`PENDING`) gửi lên HR xét duyệt. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc thiếu minh chứng $\rightarrow$ Hệ thống từ chối và thông báo lỗi. |
| **Hậu điều kiện** | Thông tin thường cập nhật ngay; thông tin nhạy cảm chờ HR phê duyệt an toàn. |

##### UC-ESS-05-03: Quản lý Danh sách Người thân & Người phụ thuộc

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-05-03` |
| **Tên Use Case** | Quản lý Danh sách Người thân & Người phụ thuộc |
| **Mục tiêu** | Lưu trữ thông tin người thân và người phụ thuộc trong hồ sơ cá nhân *(động cơ lương LLA hiện đặt thuế TNCN = `0`, không tính giảm trừ gia cảnh)*. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại tab Người thân trên `Profile.jsx`. |
| **Luồng chính (Basic Flow)** | Vào tab "Người thân & Phụ thuộc" $\rightarrow$ Nhấn "+ Thêm người thân" $\rightarrow$ Nhập Họ tên, Mối quan hệ, Ngày sinh, Số CCCD, Mã số thuế (nếu có) $\rightarrow$ Lưu vào `Relative`. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Quản lý Danh sách Người thân & Người phụ thuộc" và cập nhật trạng thái hiển thị. |

##### UC-ESS-05-04: Tải lên & Quản lý file scan Bằng cấp, Chứng chỉ

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ESS-05-04` |
| **Tên Use Case** | Tải lên & Quản lý file scan Bằng cấp, Chứng chỉ |
| **Mục tiêu** | Lưu trữ và cập nhật các văn bằng tốt nghiệp, chứng chỉ nghề nghiệp mới hoàn thành. |
| **Tác nhân chính** | Nhân viên. |
| **Tiền điều kiện** | Nhân viên đã đăng nhập Cổng Tự phục vụ (ESS). |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Tải lên & Quản lý file scan Bằng cấp, Chứng chỉ". |
| **Luồng chính (Basic Flow)** | Vào tab "Học vấn & Bằng cấp" $\rightarrow$ Thêm bằng cấp/chứng chỉ $\rightarrow$ Tải tệp scan chứng chỉ/bằng đại học $\rightarrow$ Hỗ trợ xem trước phóng to trực tiếp trên giao diện. |
| **Luồng ngoại lệ** | Dữ liệu nhập không hợp lệ hoặc vi phạm ràng buộc nghiệp vụ $\rightarrow$ Hệ thống từ chối thực hiện và hiển thị thông báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tải lên & Quản lý file scan Bằng cấp, Chứng chỉ" và cập nhật trạng thái hiển thị. |

---

## 3.13. CỔNG TUYỂN DỤNG ỨNG VIÊN CÔNG KHAI (CANDIDATE CAREER PORTAL)

### 3.13.0. Sơ đồ Use Case Cấp 2: Cổng Tuyển dụng Ứng viên
```mermaid
flowchart LR
    CAND["Ứng viên (Candidate)"]

    subgraph MOD_CAND ["CỔNG TUYỂN DỤNG CÔNG KHAI"]
        UC_SUB_JOB(["Tìm kiếm & Xem Việc làm"])
        UC_SUB_APP(["Nộp Hồ sơ CV (Không cần OTP) & Đăng ký OTP"])
        UC_SUB_TRK(["Tra cứu & Phản hồi Phỏng vấn (Magic Link)"])
        UC_SUB_PRE(["Phản hồi Offer & Khai báo Pre-Onboarding"])
    end

    CAND --> UC_SUB_JOB
    CAND --> UC_SUB_APP
    CAND --> UC_SUB_TRK
    CAND --> UC_SUB_PRE

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class CAND actor;
    class UC_SUB_JOB,UC_SUB_APP,UC_SUB_TRK,UC_SUB_PRE uc;
```

---

### 3.13.1. Chức năng Nộp hồ sơ, Đăng ký OTP & Magic Link (`LandingPage.jsx`)

#### A. Sơ đồ Use Case Cấp 3: Nộp hồ sơ & Pre-Onboarding
```mermaid
flowchart LR
    CAND["Ứng viên (Candidate)"]

    subgraph FUNC_CAND ["CỔNG ỨNG VIÊN: NỘP HỒ SƠ & MAGIC LINK"]
        UC1(["UC-CAN-01-01: Xem việc làm & Nộp CV (Không cần OTP)"])
        UC2(["UC-CAN-01-02: Đăng ký tài khoản & Xác thực OTP 6 số"])
        UC3(["UC-CAN-01-03: Tra cứu & Phản hồi Lịch PV (Magic Link)"])
        UC4(["UC-CAN-01-04: Phản hồi Offer qua Magic Link"])
        UC5(["UC-CAN-01-05: Khai báo Pre-Onboarding (CCCD/Ngân hàng)"])
    end

    CAND --> UC1
    CAND --> UC2
    CAND --> UC3
    CAND --> UC4
    UC4 -. "<<extend>>" .-> UC5

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class CAND actor;
    class UC1,UC2,UC3,UC4,UC5 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-CAN-01-01: Xem việc làm và Nộp CV trực tuyến (Không cần OTP)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CAN-01-01` |
| **Tên Use Case** | Xem việc làm và Nộp CV trực tuyến (Không cần OTP) |
| **Mục tiêu** | Ứng viên xem các tin tuyển dụng đang mở (`PUBLISHED`) và nộp hồ sơ trực tuyến ngay không cần tài khoản hay OTP. |
| **Tác nhân chính** | Ứng viên. |
| **Tiền điều kiện** | Ứng viên truy cập Cổng Tuyển dụng Công khai hoặc mở Magic Link hợp lệ. |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Xem việc làm và Nộp CV trực tuyến (Không cần OTP)". |
| **Luồng chính (Basic Flow)** | 1. Ứng viên tra cứu, lọc tin tuyển dụng đang `PUBLISHED`.<br>2. Nhấn "Nộp CV", điền Họ tên, Email, SĐT và tải file CV (`POST /api/candidates/upload-cv`, tối đa 5MB `.pdf/.doc/.docx`).<br>3. Hệ thống kiểm tra tin còn mở, còn chỉ tiêu trống (`assertJobHasOpenSlots`) và Email chưa từng nộp vào vị trí này $\rightarrow$ Lưu `Candidate` trạng thái `APPLIED` và cấp mã tra cứu `LLA-XXXXXXXX`. |
| **Luồng ngoại lệ** | Đã nộp vào vị trí này trước đó, hết chỉ tiêu tuyển hoặc tin đã đóng $\rightarrow$ Hệ thống từ chối tiếp nhận và báo lỗi. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Xem việc làm và Nộp CV trực tuyến (Không cần OTP)" và cập nhật trạng thái hiển thị. |

##### UC-CAN-01-02: Đăng ký tài khoản Ứng viên & Xác thực OTP Email (Cooldown 60s)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CAN-01-02` |
| **Tên Use Case** | Đăng ký tài khoản Ứng viên & Xác thực OTP Email |
| **Mục tiêu** | Ứng viên tạo tài khoản riêng trên Cổng Ứng viên (`/candidate/register` hoặc Modal) với mã OTP 6 chữ số (hiệu lực 5 phút, chống spam gửi lại 60 giây). |
| **Tác nhân chính** | Ứng viên. |
| **Tiền điều kiện** | Ứng viên truy cập Cổng Tuyển dụng Công khai. |
| **Kích hoạt (Trigger)** | Người dùng thao tác gửi OTP và đăng ký tài khoản. |
| **Luồng chính (Basic Flow)** | Nhập Email $\rightarrow$ Nhận mã OTP 6 số (hạn 5 phút, cooldown gửi lại 60 giây — HTTP 429) $\rightarrow$ Nhập OTP, Họ tên và Mật khẩu ($\ge 6$ ký tự) $\rightarrow$ Hệ thống tạo `CandidateUser` và trả JWT riêng (`CANDIDATE`), khớp động hồ sơ ứng tuyển theo Email khi mở danh sách. |
| **Luồng ngoại lệ** | OTP sai, hết hạn 5 phút, yêu cầu gửi lại trong < 60 giây hoặc Email đã có tài khoản $\rightarrow$ Hệ thống báo lỗi và từ chối. |
| **Hậu điều kiện** | Tài khoản ứng viên được kích hoạt và đăng nhập thành công. |

##### UC-CAN-01-03: Tra cứu tiến độ & Phản hồi Lịch phỏng vấn (Magic Link GET Read-Only / POST Xác nhận)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CAN-01-03` |
| **Tên Use Case** | Tra cứu tiến độ & Phản hồi Lịch phỏng vấn (Magic Link 1-chạm) |
| **Mục tiêu** | Ứng viên tự tra cứu tiến độ (Email + Mã `LLA-...`/SĐT) hoặc mở Magic Link 24h trong email mời phỏng vấn để phản hồi (`CONFIRM` / `RESCHEDULE` / `DECLINE`) mà không bị bot quét link kích hoạt nhầm. |
| **Tác nhân chính** | Ứng viên. |
| **Tiền điều kiện** | Ứng viên truy cập Cổng Tuyển dụng Công khai hoặc mở Magic Link hợp lệ. |
| **Kích hoạt (Trigger)** | Người dùng mở Magic Link hoặc nhấn xác nhận trên `CandidateMagicResponse.jsx`. |
| **Luồng chính (Basic Flow)** | Mở Magic Link 24h (`GET /magic-respond/:token` **chỉ đọc dữ liệu**, không sửa DB) $\rightarrow$ Nhấn nút chọn `CONFIRM` / `RESCHEDULE` / `DECLINE` gửi `POST /magic-respond/:token` $\rightarrow$ Hệ thống cập nhật vào `InterviewRound` (`CONFIRMED` hoặc `DECLINED` kèm tiền tố xin dời lịch/từ chối). |
| **Luồng ngoại lệ** | Token sai hoặc quá hạn 24h $\rightarrow$ Hệ thống chặn phản hồi và thông báo liên kết hết hạn. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Tra cứu tiến độ & Phản hồi Lịch phỏng vấn (Magic Link 1-chạm)" và cập nhật trạng thái hiển thị. |

##### UC-CAN-01-04 & 01-05: Phản hồi Offer qua Magic Link & Khai báo Pre-Onboarding

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CAN-01-04`, `UC-CAN-01-05` |
| **Tên Use Case** | Phản hồi Offer qua Magic Link & Khai báo Pre-Onboarding |
| **Mục tiêu** | Ứng viên mở Magic Link Offer để Từ chối (`REJECT`) hoặc Đồng ý (`ACCEPT`) kèm khai báo hồ sơ Pre-Onboarding (CCCD 12 số, ngân hàng, liên hệ khẩn cấp) trong cùng Transaction. |
| **Tác nhân chính** | Ứng viên. |
| **Tiền điều kiện** | Ứng viên truy cập Cổng Tuyển dụng Công khai hoặc mở Magic Link hợp lệ. |
| **Kích hoạt (Trigger)** | Người dùng thao tác tại chức năng "Phản hồi Offer qua Magic Link & Khai báo Pre-Onboarding". |
| **Luồng chính (Basic Flow)** | Mở Magic Link Offer $\rightarrow$ Chọn `REJECT` (đóng Offer & Candidate) HOẶC chọn `ACCEPT` và điền CCCD 12 số, ngày sinh, địa chỉ, STK ngân hàng, liên hệ khẩn cấp $\rightarrow$ Hệ thống lưu `JobOffer (ACCEPTED)` và `PreOnboardingProfile` trong cùng Transaction. |
| **Luồng ngoại lệ** | Offer quá hạn `OFFER_EXPIRY_DAYS`, đã phản hồi trước đó hoặc sai định dạng CCCD 12 số $\rightarrow$ Hệ thống từ chối lưu. |
| **Hậu điều kiện** | Hệ thống hoàn tất xử lý nghiệp vụ "Phản hồi Offer qua Magic Link & Khai báo Pre-Onboarding" và cập nhật trạng thái hiển thị. |

---

## 3.14. PHÂN HỆ BỔ SUNG ĐỒNG BỘ MÃ NGUỒN (AUTH, BULK IMPORT & CẤU HÌNH)

### 3.14.0. Sơ đồ Use Case Cấp 3: Các Chức năng Bổ sung Đồng bộ Mã nguồn
```mermaid
flowchart LR
    ADMIN["Quản trị viên (Admin)"]
    EMP["Nhân viên (Employee)"]

    subgraph FUNC_EXT ["CHỨC NĂNG BỔ SUNG ĐỒNG BỘ MÃ NGUỒN"]
        UC_EXT1(["UC-SYS-02-01: Đăng nhập & Kiểm tra khóa tài khoản"])
        UC_EXT2(["UC-SYS-02-02: Đổi mật khẩu cá nhân"])
        UC_EXT3(["UC-ORG-04-01: Nhập Excel Phòng ban & Vị trí (Bulk Import)"])
        UC_EXT4(["UC-LEA-03-01: Cấu hình Loại nghỉ phép (Tự sinh LP01)"])
        UC_EXT5(["UC-LEA-03-02: Khai báo & Quản lý Lịch nghỉ Lễ, Tết"])
        UC_EXT6(["UC-CORE-05-01: Gửi & Duyệt Yêu cầu đổi hồ sơ (ProfileChangeRequest)"])
    end

    ADMIN --> UC_EXT1
    ADMIN --> UC_EXT2
    ADMIN --> UC_EXT3
    ADMIN --> UC_EXT4
    ADMIN --> UC_EXT5
    ADMIN --> UC_EXT6

    EMP --> UC_EXT1
    EMP --> UC_EXT2
    EMP --> UC_EXT6

    classDef actor fill:#0284c7,stroke:#38bdf8,stroke-width:2px,color:#ffffff,font-weight:bold;
    classDef uc fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a;
    class ADMIN,EMP actor;
    class UC_EXT1,UC_EXT2,UC_EXT3,UC_EXT4,UC_EXT5,UC_EXT6 uc;
```

#### B. Bản đặc tả chi tiết nghiệp vụ từng Use Case con:

##### UC-SYS-02-01: Đăng nhập hệ thống nội bộ & Kiểm tra khóa tài khoản

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-02-01` |
| **Tên Use Case** | Đăng nhập hệ thống nội bộ (Tách cổng `ADMIN`/`EMPLOYEE`) & Kiểm tra khóa tài khoản |
| **Mục tiêu** | Xác thực tài khoản nội bộ theo đúng cổng đăng nhập (`ADMIN` tại `/admin` vs `EMPLOYEE` tại `/employee/login`, không có bypass), kiểm tra trạng thái khóa (`isActive`) và bắt buộc đổi mật khẩu lần đầu nếu `mustChangePassword = true`. |
| **Tác nhân chính** | Quản trị viên (Admin), Nhân viên. |
| **Tiền điều kiện** | Người dùng có tài khoản nội bộ trong hệ thống. |
| **Kích hoạt (Trigger)** | Nhập tài khoản, mật khẩu và nhấn "Đăng nhập". |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhập tên đăng nhập và mật khẩu tại cổng tương ứng (`portal = ADMIN` hoặc `EMPLOYEE`).<br>2. Hệ thống đối chiếu mật khẩu `bcryptjs`, kiểm tra `isActive = true` và vai trò khớp cổng đăng nhập.<br>3. Cấp JWT `INTERNAL` (`HS256`), ghi `AuditLog` (`LOGIN_SUCCESS`/`LOGIN_FAILED`/`LOGIN_BLOCKED`) và nếu `mustChangePassword = true` bắt buộc chuyển qua màn hình đổi mật khẩu lần đầu (cấm `'123456'`). |
| **Luồng ngoại lệ** | Sai mật khẩu, sai cổng đăng nhập hoặc tài khoản đã khóa (`isActive = false`) $\rightarrow$ Hệ thống từ chối và ghi vết bảo mật. |
| **Hậu điều kiện** | Phiên làm việc đúng cổng được khởi tạo an toàn. |

##### UC-SYS-02-02: Đổi mật khẩu lần đầu & Đổi mật khẩu cá nhân

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-SYS-02-02` |
| **Tên Use Case** | Đổi mật khẩu lần đầu & Đổi mật khẩu cá nhân |
| **Mục tiêu** | Bắt buộc nhân sự mới đổi mật khẩu tạm lần đầu (`/first-time-change-password`, cấp JWT mới) và cho phép người dùng chủ động đổi mật khẩu cá nhân (`/change-password`). |
| **Tác nhân chính** | Quản trị viên (Admin), Nhân viên. |
| **Tiền điều kiện** | Người dùng đã đăng nhập hệ thống. |
| **Kích hoạt (Trigger)** | Mở chức năng Đổi mật khẩu và nhấn "Lưu mật khẩu mới". |
| **Luồng chính (Basic Flow)** | 1. Người dùng nhập Mật khẩu cũ, Mật khẩu mới và Xác nhận mật khẩu mới.<br>2. Hệ thống kiểm tra mật khẩu cũ khớp và mật khẩu mới hợp lệ.<br>3. Hệ thống mã hóa và lưu mật khẩu mới vào CSDL. |
| **Luồng ngoại lệ** | Mật khẩu cũ không đúng hoặc xác nhận mật khẩu mới không khớp $\rightarrow$ Hệ thống báo lỗi và giữ nguyên mật khẩu cũ. |
| **Hậu điều kiện** | Mật khẩu mới có hiệu lực từ lần đăng nhập tiếp theo. |

##### UC-ORG-04-01: Nhập hàng loạt Phòng ban & Vị trí từ file Excel (Bulk Import)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-ORG-04-01` |
| **Tên Use Case** | Nhập hàng loạt Phòng ban & Vị trí từ file Excel (Bulk Import) |
| **Mục tiêu** | Cho phép Quản trị viên nhập hàng loạt dữ liệu Phòng ban hoặc Vị trí chức danh từ file Excel mẫu. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng chuẩn bị sẵn file Excel đúng định dạng mẫu. |
| **Kích hoạt (Trigger)** | Chọn file Excel và nhấn "Nhập dữ liệu (Import)". |
| **Luồng chính (Basic Flow)** | 1. Quản trị viên tải lên file Excel danh mục Phòng ban hoặc Vị trí.<br>2. Hệ thống đọc dữ liệu từng dòng, kiểm tra trường bắt buộc và chống trùng mã trong CSDL.<br>3. Hệ thống lưu hàng loạt bản ghi hợp lệ vào CSDL và làm mới danh sách. |
| **Luồng ngoại lệ** | File sai định dạng hoặc có dòng bị trùng mã $\rightarrow$ Hệ thống báo lỗi chi tiết các dòng cần chỉnh sửa. |
| **Hậu điều kiện** | Danh mục Phòng ban / Vị trí được cập nhật hàng loạt vào cơ cấu tổ chức. |

##### UC-LEA-03-01: Cấu hình Loại nghỉ phép (Tự động sinh mã LP01 & Chỉnh sửa)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-03-01` |
| **Tên Use Case** | Cấu hình Loại nghỉ phép (Tự động sinh mã LP01 & Chỉnh sửa) |
| **Mục tiêu** | Quản trị danh mục các loại nghỉ phép của công ty với cơ chế tự động sinh mã tăng dần (`LP01`, `LP02`...). |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng đang ở màn hình Cấu hình Loại nghỉ phép. |
| **Kích hoạt (Trigger)** | Nhấn "+ Thêm loại nghỉ phép" hoặc biểu tượng "Sửa". |
| **Luồng chính (Basic Flow)** | 1. Quản trị viên nhập Tên loại nghỉ, Số ngày tối đa/lần và chế độ hưởng lương.<br>2. Nếu tạo mới, hệ thống truy vấn mã lớn nhất hiện tại và tự động sinh mã tiếp theo (`LP01`, `LP02`...).<br>3. Hệ thống lưu cấu hình loại nghỉ phép vào CSDL. |
| **Luồng ngoại lệ** | Thiếu tên loại nghỉ hoặc tham số số ngày âm $\rightarrow$ Hệ thống báo lỗi và không lưu. |
| **Hậu điều kiện** | Danh mục loại nghỉ phép được đồng bộ với cổng đăng ký nghỉ phép ESS. |

##### UC-LEA-03-02: Khai báo & Quản lý Lịch nghỉ Lễ, Tết (Điều 112 BLLĐ)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-LEA-03-02` |
| **Tên Use Case** | Khai báo & Quản lý Lịch nghỉ Lễ, Tết (Điều 112 BLLĐ) |
| **Mục tiêu** | Thiết lập danh sách các ngày nghỉ Lễ, Tết theo Điều 112 BLLĐ để loại trừ khi đếm ngày phép và áp dụng hệ số OT 300%. |
| **Tác nhân chính** | Quản trị viên (Admin). |
| **Tiền điều kiện** | Người dùng đang ở màn hình Cấu hình Lịch nghỉ Lễ, Tết. |
| **Kích hoạt (Trigger)** | Thêm mới, chỉnh sửa hoặc xóa bản ghi ngày nghỉ Lễ, Tết. |
| **Luồng chính (Basic Flow)** | 1. Quản trị viên nhập Tên ngày lễ và khoảng thời gian nghỉ (Từ ngày - Đến ngày).<br>2. Hệ thống kiểm tra không trùng lặp khoảng thời gian lễ đã khai báo.<br>3. Hệ thống lưu lịch nghỉ lễ vào CSDL. |
| **Luồng ngoại lệ** | Ngày lễ bị trùng lặp hoặc thiếu tên ngày lễ $\rightarrow$ Hệ thống cảnh báo lỗi. |
| **Hậu điều kiện** | Động cơ chấm công, nghỉ phép và OT tự động nhận diện ngày lễ theo Điều 112 BLLĐ. |

##### UC-CORE-05-01: Gửi & Duyệt Yêu cầu thay đổi thông tin hồ sơ (ProfileChangeRequest)

| Thành phần | Nội dung chi tiết |
| :--- | :--- |
| **Mã Use Case** | `UC-CORE-05-01` |
| **Tên Use Case** | Gửi & Duyệt Yêu cầu thay đổi thông tin hồ sơ (ProfileChangeRequest) |
| **Mục tiêu** | Nhân viên gửi yêu cầu thay đổi thông tin hồ sơ nhạy cảm cần kiểm duyệt, và Quản trị viên xem xét Phê duyệt hoặc Từ chối. |
| **Tác nhân chính** | Nhân viên, Quản trị viên (Admin). |
| **Tiền điều kiện** | Nhân viên đã đăng nhập cổng ESS; Quản trị viên truy cập danh sách yêu cầu chỉnh sửa hồ sơ. |
| **Kích hoạt (Trigger)** | Nhân viên gửi yêu cầu đổi thông tin hoặc Quản trị viên nhấn "Phê duyệt / Từ chối". |
| **Luồng chính (Basic Flow)** | 1. Nhân viên nhập thông tin cần điều chỉnh, lý do và gửi yêu cầu (`PENDING`).<br>2. Quản trị viên đối chiếu thông tin cũ/mới và chọn Phê duyệt hoặc Từ chối.<br>3. Nếu Phê duyệt, hệ thống cập nhật trạng thái `APPROVED` và ghi đè thông tin mới vào Hồ sơ nhân sự chính thức. |
| **Luồng ngoại lệ** | Quản trị viên Từ chối $\rightarrow$ Hệ thống lưu trạng thái `REJECTED` kèm lý do và giữ nguyên hồ sơ gốc. |
| **Hậu điều kiện** | Thông tin hồ sơ nhạy cảm được kiểm soát chặt chẽ trước khi thay đổi. |

---

# PHẦN 4: BẢNG TỔNG KẾT QUY TẮC NGHIỆP VỤ BẮT BUỘC (BUSINESS RULES)

| Mã Quy Tắc | Phân Hệ | Tên Quy Tắc | Tóm Tắt Luật Nghiệp Vụ Bắt Buộc |
|:---:|:---:|---|---|
| **BR-ORG-01** | Tổ chức | Duy nhất mã phòng | Mã phòng ban là duy nhất trên toàn doanh nghiệp (không phân biệt hoa/thường). |
| **BR-ORG-02** | Tổ chức | Chống vòng lặp cây | Phòng ban không được tự làm cha của chính mình và không chọn phòng con làm cha. |
| **BR-ORG-03** | Tổ chức | An toàn khi xóa | Tuyệt đối không xóa phòng ban nếu đang có nhân sự, phòng con hoặc tin tuyển dụng liên kết; bật/tắt trạng thái `ACTIVE <-> INACTIVE` không chặn phụ thuộc. |
| **BR-REC-01** | Tuyển dụng | Trần định biên quota | Mở tuyển dụng mới bắt buộc thỏa `nhân sự hiện có + đang tuyển + đề xuất <= quota`. |
| **BR-REC-02** | Tuyển dụng | Lương thử việc 85% | Lương thử việc trên Offer tối thiểu bằng tham số `PROBATION_SALARY_PERCENT` (mặc định 85%) lương chính thức theo Điều 26 BLLĐ. |
| **BR-CORE-01** | Core HR | Trục quyết định | Lương và vị trí/phòng ban thay đổi bắt buộc qua Quyết định (`TRANSFER`/`PROMOTION`/`DEMOTION` kiểm tra định biên), tự sinh Phụ lục HĐLĐ; thu hồi chuyển `CANCELLED` hoàn tác nguyên trạng; quyết định `TERMINATION`/`DISCIPLINE` (Sa thải) đồng bộ sang Offboarding. |
| **BR-CORE-02** | Core HR | Tuân thủ BLLĐ hợp đồng | Thử việc tối đa 60/30 ngày theo trình độ; HĐ xác định thời hạn tối đa 2 lần liên tiếp (Điều 20 BLLĐ); đánh giá thử việc `FAILED` kiểm tra 0 tài sản trước khi thanh lý `TERMINATED`. |
| **BR-ATT-01** | Chấm công | Công lễ Điều 112 & UTC+7 | Ngày nghỉ Lễ, Tết theo Điều 112 BLLĐ được loại trừ khỏi ngày nghỉ phép và áp dụng OT 300%; import log máy chấm công chuẩn hóa múi giờ UTC+7. |
| **BR-LEA-01** | Nghỉ phép | Phép năm & Điều 115 | Đủ 12 tháng được 12 ngày phép (+1 ngày/5 năm thâm niên, cộng phép tồn `carryForward`); nghỉ $> 2$ ngày cần người bàn giao và duyệt BOD; kiểm tra trùng lịch và khóa sổ kỳ lương. |
| **BR-LEA-02** | Nghỉ phép & OT | Trần & Hệ số OT | Tuân thủ 3 trần Điều 107 ($\le 4\text{h/ngày}$, $\le 40\text{h/tháng}$, $\le 200\text{h/năm}$); đối soát log máy chấm công; hệ số 150%/200%/300% tính khi chạy bảng lương. |
| **BR-PAY-01** | Tiền lương | 3 quỹ BH, Trễ 3T & Công đoàn | Tách 3 quỹ `BHXH_RATE` (8%) + `BHYT_RATE` (1.5%) trần 46.8M và `BHTN_RATE` (1%) trần 99.2M, áp dụng sau `OFFICIAL_INSURANCE_DELAY_MONTHS` (3 tháng) chính thức (miễn nếu nghỉ không lương $\ge 14$ ngày hoặc qua mốc ngày 15); trích `UNION_FEE_RATE` (100k) sau HĐ chính thức; hỗ trợ tách chặng. |
| **BR-PAY-02** | Tiền lương | LLA Không PIT, Cột O & KPI | Hệ thống lương LLA **không trừ Thuế TNCN (`taxDeduction = 0`)**; phụ cấp cố định `DEFAULT_FIXED_ALLOWANCE` (500k) theo ngày công; Phạt đi muộn Cột O chỉ ghi nhận theo dõi (không trừ Net); Thưởng KPI (`KPI_BONUS_GRADE_A/B/C/D`) cộng vào Cột G; công chuẩn động Thứ 7 cách tuần `x2`. |
| **BR-PAY-03** | Tiền lương | Khóa sổ kỳ lương | Kỳ lương `LOCKED` đóng băng toàn bộ chấm công, nghỉ phép, OT và chặn tính lại bảng lương. |
| **BR-PAY-04** | Tiền lương | Chế tài hồ sơ cứng | Nhân sự mới quá 7 ngày chưa đủ hồ sơ bị tạm giữ chi trả lương (`PAYMENT_HOLD`) cho đến khi nộp đủ hoặc có `BOD Override`. |
| **BR-AST-01** | Tài sản | Cấp phát nguyên tử & BM-02 | Cấp phát kiểm tra `AVAILABLE` nguyên tử trong transaction (3 Preset Workstation, tách Arm/Bàn phím); thu hồi `BM-02` hỗ trợ bồi thường Điều 129 BLLĐ & `securityWiped`. |
| **BR-OFFB-01** | Thôi việc | Chốt chặn bàn giao | Thu hồi 100% tài sản `ACTIVE` (chặn cứng); checklist 13 đầu việc 4 nhóm hỗ trợ cờ ngoại lệ `allowIncomplete` khi HR xác nhận chốt. |
| **BR-OFFB-02** | Thôi việc | Khóa tài khoản & Cron 18h | Khi Hoàn tất thôi việc, đánh giá thử việc `FAILED`, hoặc đến giờ quét **Cron 18:00 (UTC+7)** hàng ngày, hệ thống tự khóa tài khoản (`isActive = false`). |
| **BR-AUTH-01** | Bảo mật | Cách ly Cổng & Token | Kiểm tra chặt `portal` (`ADMIN` vs `EMPLOYEE`), `tokenType: 'INTERNAL'`/`CANDIDATE`, `isActive` theo DB, OTP cooldown 60s và Magic Link GET chỉ đọc (chỉ POST mới ghi DB). |
| **BR-ESS-01** | Cổng ESS | Riêng tư & 3 tầng sửa | Anti-IDOR bảo vệ phiếu lương/hợp đồng cá nhân; chặn tự điểm danh online; 22 trường hồ sơ nhạy cảm bắt buộc tạo `ProfileChangeRequest` chờ HR duyệt. |
