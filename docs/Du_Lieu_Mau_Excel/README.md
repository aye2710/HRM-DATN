# 📊 BỘ FILE DỮ LIỆU EXCEL MẪU NHẬP LIỆU HỆ THỐNG HRM

Thư mục này chứa sẵn 4 tệp dữ liệu Excel (`.xlsx`) chuẩn doanh nghiệp, được thiết kế đồng bộ 100% với cấu trúc CSDL và các trường trong Cổng Quản trị (`UniversalImportModal`).

Bạn có thể sử dụng trực tiếp 4 file này hoặc chỉnh sửa nội dung theo ý muốn để nạp dữ liệu thật vào hệ thống một cách nhanh chóng mà không cần nhập tay từng dòng.

---

## 📌 QUY TRÌNH & THỨ TỰ NHẬP LIỆU BẮT BUỘC

Vì các thực thể trong cơ sở dữ liệu có quan hệ phụ thuộc lẫn nhau (Khóa ngoại), bạn **bắt buộc phải nhập theo thứ tự 4 bước sau**:

```mermaid
flowchart LR
    A["Bước 1<br/><b>01_Nhap_Phong_Ban_Chuan.xlsx</b><br/>(Cơ cấu tổ chức)"] --> B["Bước 2<br/><b>02_Nhap_Vi_Tri_Chuc_Danh_Chuan.xlsx</b><br/>(Chức danh theo phòng ban)"]
    B --> C["Bước 3<br/><b>03_Nhap_Nhan_Vien_Chuan.xlsx</b><br/>(Nhân sự vào vị trí)"]
    C --> D["Bước 4<br/><b>04_Nhap_Tai_San_Thiet_Bi_Chuan.xlsx</b><br/>(Kho tài sản cấp phát)"]
```

---

### 1️⃣ Bước 1: Nhập Phòng ban (`01_Nhap_Phong_Ban_Chuan.xlsx`)
- **Đường dẫn giao diện:** `Cổng Quản trị` ➔ Menu `Cơ cấu tổ chức` ➔ `Phòng ban` ➔ Bấm nút **"Nhập Excel"** ở góc phải.
- **Nội dung:** Danh mục 7 phòng ban chuẩn (Ban Giám đốc, Khối Kỹ thuật & Công nghệ, Phòng Phát triển Phần mềm, Phòng QA, Phòng Nhân sự, Phòng Kế toán, Phòng Kinh doanh) kèm cơ chế cây phân cấp và định biên nhân sự.

---

### 2️⃣ Bước 2: Nhập Vị trí Chức danh (`02_Nhap_Vi_Tri_Chuc_Danh_Chuan.xlsx`)
- **Đường dẫn giao diện:** `Cổng Quản trị` ➔ Menu `Cơ cấu tổ chức` ➔ `Vị trí chức danh` ➔ Bấm nút **"Nhập Excel"**.
- **Nội dung:** Danh mục các chức danh gắn liền với các phòng ban đã tạo ở Bước 1 (CEO, CTO, Senior Frontend, Senior Backend, QA Engineer, Kế toán trưởng, HR Manager,... kèm khung bậc lương).

---

### 3️⃣ Bước 3: Nhập Danh sách Nhân sự (`03_Nhap_Nhan_Vien_Chuan.xlsx`)
- **Đường dẫn giao diện:** `Cổng Quản trị` ➔ Menu `Hồ sơ nhân viên` ➔ `Danh sách nhân viên` ➔ Bấm nút **"Nhập Excel"**.
- **Nội dung:** Danh sách nhân viên đầy đủ thông tin định danh: Mã NV, Họ tên, CCCD, Số điện thoại, Email, Giới tính, Ngày sinh, Ngày vào làm, Phòng ban, Chức danh, Số tài khoản ngân hàng, Tên ngân hàng, Mã số thuế và Số sổ BHXH.
- *Lưu ý: Hệ thống sẽ tự động đối soát và gắn nhân sự vào đúng Phòng ban và Chức danh tương ứng.*

---

### 4️⃣ Bước 4: Nhập Danh mục Tài sản Thiết bị (`04_Nhap_Tai_San_Thiet_Bi_Chuan.xlsx`)
- **Đường dẫn giao diện:** `Cổng Quản trị` ➔ Menu `Hành chính & Tài sản` ➔ `Kho tài sản` ➔ Bấm nút **"Nhập Excel"**.
- **Nội dung:** Các dòng thiết bị máy móc văn phòng: Máy tính bộ Dell, Màn hình UltraSharp, Laptop Dell Latitude, Bàn phím cơ Filco, Chuột Logitech, Ghế công thái học Sihoo... sẵn sàng trong kho để tiến hành cấp phát (BM-01).

---

*Mọi thắc mắc hoặc cần tùy biến dữ liệu, bạn có thể mở các file Excel trên bằng Microsoft Excel hoặc Google Sheets để chỉnh sửa và lưu lại trước khi bấm Nhập.*
