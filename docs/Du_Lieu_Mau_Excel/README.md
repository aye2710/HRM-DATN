# 📊 BỘ FILE DỮ LIỆU EXCEL MẪU NHẬP LIỆU HỆ THỐNG HRM

Thư mục này chứa trọn bộ **6 tệp Excel (`.xlsx`) doanh nghiệp quy mô chuẩn**, đã được kiểm tra toàn vẹn khóa ngoại và liên kết chéo **100% khớp (0 lỗi)**, giúp bạn nhanh chóng nạp đầy đủ dữ liệu thực tế vào hệ thống HRM sau khi dọn sạch CSDL.

---

## 📌 QUY TRÌNH & THỨ TỰ NHẬP LIỆU CHUẨN (5 BƯỚC)

Vì dữ liệu có quan hệ ràng buộc (Phòng ban ➔ Vị trí ➔ Nhân sự ➔ Chấm công), vui lòng nhập đúng theo thứ tự sau:

```mermaid
flowchart LR
    A["Bước 1<br/><b>01_Nhap_Phong_Ban</b><br/>(9 phòng ban - 3 tầng)"] --> B["Bước 2<br/><b>02_Nhap_Vi_Tri</b><br/>(45 chức danh)"]
    B --> C["Bước 3<br/><b>03_Nhap_Nhan_Vien</b><br/>(29 nhân sự NV001-NV029)"]
    C --> D["Bước 4<br/><b>04_Nhap_Tai_San</b><br/>(12 lô ~216 thiết bị)"]
    D --> E["Bước 5<br/><b>05 & 06_Log_May_Cham_Cong</b><br/>(1.095 dòng log tháng 11 & 12)"]
```

---

### 1️⃣ Bước 1: Nhập Phòng ban (`01_Nhap_Phong_Ban_Chuan.xlsx`)
- **Vị trí trên Web:** `Tổ chức` ➔ `Phòng ban` ➔ Bấm nút **"Nhập dữ liệu"** (góc trên bên phải).
- **Quy mô:** **9 phòng ban** theo sơ đồ cây 3 tầng (`Ban Giám đốc` ➔ `Phòng Sản xuất kỹ thuật`, `Hạ tầng và vận hành hệ thống`, `Kinh doanh`, `Hành chính và nhân sự`, `Tài chính và kế toán` ➔ `DEV`, `QA`, `BA`).

### 2️⃣ Bước 2: Nhập Vị trí Chức danh (`02_Nhap_Vi_Tri_Chuc_Danh_Chuan.xlsx`)
- **Vị trí trên Web:** `Tổ chức` ➔ `Vị trí` ➔ Bấm nút **"Nhập dữ liệu"**.
- **Quy mô:** **45 chức danh** đầy đủ các cấp bậc (`Director`, `Deputy Director`, `Manager`, `Deputy Manager`, `Lead`, `Senior`, `Mid-level`, `Junior`, `Fresher`, `Intern`) cùng khung lương trần/sàn, liên kết chính xác với 9 phòng ban ở Bước 1.

### 3️⃣ Bước 3: Nhập Danh sách Nhân sự (`03_Nhap_Nhan_Vien_Chuan.xlsx`)
- **Vị trí trên Web:** `Nhân sự` ➔ Bấm nút **"Nhập dữ liệu"**.
- **Quy mô:** **29 nhân sự** (`NV001` đến `NV029`) phân bổ vào 9 phòng ban & chức danh tương ứng, đầy đủ CCCD, SĐT, Email `@lla.net.vn`, Tài khoản ngân hàng, MST và sổ BHXH.

### 4️⃣ Bước 4: Nhập Kho Tài sản & Thiết bị (`04_Nhap_Tai_San_Thiet_Bi_Chuan.xlsx`)
- **Vị trí trên Web:** `Tài sản & Thiết bị` ➔ `Kho tài sản` ➔ Bấm nút **"Nhập dữ liệu"**.
- **Quy mô:** **12 lô thiết bị** (~**216 thiết bị cá thể** sau khi hệ thống tự tách mã): PC Dell OptiPlex, Workstation Xeon, Màn hình Dell 27", Màn hình LG 24", Laptop Dell Latitude, MacBook Pro 14 M3, Bàn phím cơ Keychron, Chuột Logitech MX Master 3S, Arm màn hình, Tai nghe Sony XM5, Ghế công thái học, Máy in Canon.

### 5️⃣ Bước 5: Import File Excel Log Máy Chấm Công (`05` & `06_Log_May_Cham_Cong_*.xlsx`)
- **Vị trí trên Web:** `Chấm công` ➔ `Bảng chấm công` ➔ Bấm nút **"Import file máy"** (hỗ trợ trực tiếp `.xlsx`, `.xls` và `.csv`).
- **Quy mô:**
  - **`05_Log_May_Cham_Cong_Thang_11_2026.xlsx`**: **705 dòng log** chấm công trọn vẹn tháng **11/2026** (Thứ 2 – Thứ 7) của 29 nhân viên (`NV001`–`NV029`) để tính bảng công và chạy thử **Bảng lương tháng 11/2026**.
  - **`06_Log_May_Cham_Cong_Thang_12_2026.xlsx`**: **390 dòng log** chấm công tháng **12/2026** (từ `01/12` đến `16/12/2026`, Thứ 2 – Thứ 7) giúp Dashboard và bảng công tháng 12 hiển thị đầy đủ số liệu.
- **Kịch bản nghiệp vụ tích hợp sẵn trong log:** Đúng giờ, đi muộn nhẹ (phạt trễ), đi muộn nặng sau 09:00 (cắt công sáng), về sớm, quên chấm công ra (tạo case giải trình công) và làm thêm giờ buổi tối (đối soát OT).

### 6️⃣ Bước 6 (Hoặc ngay sau Bước 3): Nhập Hợp đồng Lao động (`07_Nhap_Hop_Dong_Chuan.xlsx`)
- **Vị trí trên Web:** `Hợp đồng` ➔ Bấm nút **"Nhập dữ liệu"** (góc trên bên phải).
- **Quy mô:** **29 hợp đồng** (`NV001`–`NV029`) khớp `Ngày vào làm` ở Bước 3 và nằm trong đúng dải lương của từng vị trí ở Bước 2 (`INDEFINITE` / `OFFICIAL_1Y`), đồng bộ tự động trạng thái nhân sự và lương đóng BHXH để chạy bảng lương ngay.
