# BỘ HỒ SƠ SƠ ĐỒ TUẦN TỰ (SEQUENCE DIAGRAMS) TOÀN DIỆN HỆ THỐNG HRM
## ĐẶC TẢ CHI TIẾT TỪNG CA SỬ DỤNG CON CẤP 3 THEO MÔ HÌNH BCE (BOUNDARY - CONTROL - ENTITY)

> **Dự án ĐATN:** Hệ Thống Quản Trị Nguồn Nhân Lực Doanh Nghiệp (Enterprise HRM SaaS)  
> **Sinh viên thực hiện:** Lê Hữu Trúc | **Lớp:** 66PM1 | **Khoa:** CNTT - ĐHXDHN  
> **Quy chuẩn thiết kế biểu đồ tuần tự:**  
> 1. **Nguyên tắc bóc tách:** Mỗi Use Case con chi tiết Cấp 3 được mô hình hóa bằng **đúng 1 Sơ đồ Tuần tự tương ứng**, đảm bảo sự liên kết 1:1 xuyên suốt từ Use Case đến Tuần tự.  
> 2. **Mô hình kiến trúc BCE chuẩn mực:**  
>    - `User (Actor)`: Tác nhân người dùng tương tác trực tiếp (Quản trị viên, Quản lý, Nhân viên, Ứng viên).  
>    - `UI (Boundary)`: Giao diện màn hình tiếp nhận sự kiện và hiển thị phản hồi.  
>    - `Ctrl (Control)`: Bộ điều khiển nghiệp vụ, kiểm tra ràng buộc logic và điều phối luồng.  
>    - `DB (Entity)`: Lớp thực thể duy trì tính toàn vẹn dữ liệu và lưu vết.  
> 3. **Cấu trúc thông điệp (Messages):** Thể hiện rõ các thông điệp đồng bộ (`->>`), thông điệp phản hồi (`-->>`) và các khối điều kiện kiểm thử rẽ nhánh (`alt...else...end`).  
> 4. **Ngôn ngữ thuần nghiệp vụ:** Hoàn toàn không đưa mã kỹ thuật (HTTP code 200/500, GET/POST, URL, JWT, SQL) vào sơ đồ phân tích nghiệp vụ.

---


## 1. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ORG-01
---

### 1.1. Sơ đồ Tuần tự cho UC-ORG-01-01: Xem danh sách phòng ban
> **Mục tiêu ca sử dụng:** Theo dõi toàn bộ cơ cấu các phòng ban hiện hữu, người đứng đầu phụ trách và tỷ lệ lấp đầy định biên nhân sự thực tế.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn chức năng "Phòng ban" trong menu Cơ cấu Tổ chức.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban & Nhân sự

    User->>UI: Chọn mục Phòng ban trong Cơ cấu Tổ chức
    UI->>Ctrl: Yêu cầu tải danh sách phòng ban kèm thống kê nhân sự
    Ctrl->>DB: Truy vấn danh mục Department, Trưởng phòng và đếm nhân sự đang làm việc
    DB-->>Ctrl: Trả về danh sách phòng ban và số lượng nhân sự hiện có
    Ctrl->>Ctrl: Tính tỷ lệ lấp đầy so với chỉ tiêu định biên (quota)
    Ctrl-->>UI: Phản hồi danh sách phòng ban kèm chỉ số định biên
    UI->>UI: Hiển thị bảng dữ liệu trực quan trên màn hình
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên truy cập màn hình Phòng ban.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất danh sách phòng ban và đếm nhân sự thực tế để tính tỷ lệ lấp đầy định biên (`headCount / quota`).
- **Kết thúc:** Bảng phòng ban hiển thị đầy đủ thông tin đơn vị và cảnh báo định biên.

---

### 1.2. Sơ đồ Tuần tự cho UC-ORG-01-02: Tìm kiếm và Lọc phòng ban
> **Mục tiêu ca sử dụng:** Tra cứu nhanh chóng phòng ban theo tên gọi, mã viết tắt hoặc trạng thái hoạt động ngay trên giao diện.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Người dùng nhập từ khóa vào ô tìm kiếm hoặc chọn lọc trạng thái.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban

    User->>UI: Nhập từ khóa (Tên / Mã phòng ban) hoặc chọn bộ lọc Trạng thái (ACTIVE / INACTIVE)
    UI->>UI: Lọc tức thì trên danh sách phòng ban đang nạp tại trình duyệt
    alt Có kết quả khớp tiêu chí
        UI->>UI: Hiển thị các phòng ban thỏa mãn kèm phân trang
    else Không tìm thấy bản ghi phù hợp
        UI->>UI: Hiển thị trạng thái danh sách trống kèm gợi ý xóa bộ lọc
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhập từ khóa hoặc chọn bộ lọc trạng thái phòng ban.
- **Xử lý nghiệp vụ:** Giao diện lọc client-side danh sách đã tải về không phân biệt chữ hoa/thường.
- **Kết thúc:** Kết quả tìm kiếm cập nhật tức thì trên bảng.

---

### 1.3. Sơ đồ Tuần tự cho UC-ORG-01-03: Thêm mới phòng ban và Gán định biên
> **Mục tiêu ca sử dụng:** Khởi tạo đơn vị mới vào sơ đồ cây tổ chức, gán phòng ban cha và ấn định chỉ tiêu định biên nhân sự tối đa (`quota`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Người dùng nhấn nút "+ Thêm phòng ban".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban

    User->>UI: Nhấn "+ Thêm phòng ban", nhập Mã, Tên, Phòng ban cha, Trưởng phòng & Định biên (quota)
    UI->>Ctrl: Gửi thông tin khởi tạo phòng ban mới
    Ctrl->>DB: Kiểm tra Mã phòng ban duy nhất & phòng ban cha hợp lệ
    DB-->>Ctrl: Kết quả kiểm tra dữ liệu
    alt Dữ liệu hợp lệ và không trùng mã
        Ctrl->>DB: Lưu bản ghi phòng ban mới (trạng thái ACTIVE) & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu bản ghi thành công
        Ctrl-->>UI: Phản hồi tạo phòng ban thành công
        UI->>UI: Đóng hộp thoại và làm mới danh sách phòng ban
    else Trùng mã phòng ban hoặc thiếu thông tin bắt buộc
        Ctrl-->>UI: Trả về thông báo lỗi nghiệp vụ chi tiết
        UI->>UI: Cảnh báo lỗi trên biểu mẫu để người dùng sửa đổi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên nhấn "+ Thêm phòng ban" và điền thông tin đơn vị mới.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực tính duy nhất của mã phòng ban và tính hợp lệ của đơn vị cấp trên trước khi lưu.
- **Kết thúc:** Phòng ban mới được lưu kèm nhật ký kiểm toán.

---

### 1.4. Sơ đồ Tuần tự cho UC-ORG-01-04: Cập nhật thông tin phòng ban
> **Mục tiêu ca sử dụng:** Điều chỉnh tên đơn vị, Trưởng phòng, nâng/hạ định biên (`quota`) hoặc thay đổi đơn vị cấp trên trực tiếp (kiểm tra chống tham chiếu vòng).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Người dùng nhấn biểu tượng "Chỉnh sửa" tại dòng phòng ban.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban

    User->>UI: Chọn "Chỉnh sửa" tại dòng phòng ban
    UI->>UI: Đổ dữ liệu hiện tại của phòng ban vào biểu mẫu chỉnh sửa
    User->>UI: Hiệu chỉnh Tên, Trưởng phòng, Định biên hoặc Phòng ban cha và nhấn Lưu
    UI->>Ctrl: Gửi thông tin cập nhật phòng ban
    Ctrl->>DB: Kiểm tra không chọn chính nó làm phòng ban cha & không trùng mã phòng ban
    DB-->>Ctrl: Trả về kết quả kiểm tra ràng buộc
    alt Dữ liệu cập nhật hợp lệ và không tạo vòng lặp phân cấp
        Ctrl->>DB: Cập nhật bản ghi Department vào CSDL & ghi Audit Log
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Báo cập nhật phòng ban thành công
        UI->>UI: Làm mới danh sách và sơ đồ tổ chức
    else Phát hiện trùng mã hoặc vòng lặp phòng ban cha-con
        Ctrl-->>UI: Báo lỗi xung đột phân cấp / trùng mã
        UI->>UI: Giữ nguyên biểu mẫu và hiển thị hướng dẫn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng chọn chỉnh sửa thông tin phòng ban.
- **Xử lý nghiệp vụ:** Bộ điều khiển kiểm tra tránh vòng lặp cha-con trên cây tổ chức và tính duy nhất của mã phòng ban.
- **Kết thúc:** Thông tin phòng ban mới được đồng bộ toàn hệ thống.

---

### 1.5. Sơ đồ Tuần tự cho UC-ORG-01-05: Khóa hoặc Mở khóa phòng ban (`ACTIVE <-> INACTIVE`)
> **Mục tiêu ca sử dụng:** Tạm dừng hoạt động hoặc giải thể mềm phòng ban mà không xóa dữ liệu, bảo toàn 100% lịch sử nhân sự cũ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Người dùng nhấn biểu tượng Ổ khóa tại cột thao tác.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban

    User->>UI: Nhấn thao tác Khóa hoặc Mở khóa phòng ban (ACTIVE <-> INACTIVE)
    UI->>UI: Hiển thị hộp thoại xác nhận chuyển đổi trạng thái
    User->>UI: Xác nhận thực hiện hành động
    UI->>Ctrl: Gửi yêu cầu đảo trạng thái hoạt động của phòng ban
    Ctrl->>DB: Kiểm tra sự tồn tại của phòng ban
    DB-->>Ctrl: Trả về thông tin phòng ban hiện tại
    alt Tìm thấy phòng ban hợp lệ
        Ctrl->>DB: Đổi cờ trạng thái (ACTIVE <-> INACTIVE) và ghi nhật ký
        DB-->>Ctrl: Xác nhận lưu trạng thái mới
        Ctrl-->>UI: Thông báo chuyển trạng thái thành công
        UI->>UI: Cập nhật huy hiệu trạng thái tương ứng trên bảng
    else Không tìm thấy phòng ban hoặc lỗi thao tác
        Ctrl-->>UI: Báo lỗi không thể cập nhật trạng thái
        UI->>UI: Giữ nguyên trạng thái cũ và hiển thị thông báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên nhấn biểu tượng Khóa / Mở khóa tại dòng phòng ban cần thay đổi trạng thái.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác nhận tồn tại phòng ban và đảo trạng thái hoạt động (`ACTIVE <-> INACTIVE`) kèm lưu nhật ký kiểm toán, không làm mất dữ liệu lịch sử nhân sự cũ.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu bản ghi không tồn tại hoặc phát sinh lỗi, hệ thống giữ nguyên trạng thái cũ và cảnh báo.
- **Kết thúc:** Huy hiệu trạng thái phòng ban cập nhật tức thì trên giao diện.

---

### 1.6. Sơ đồ Tuần tự cho UC-ORG-01-06: Xóa phòng ban chưa phát sinh liên kết
> **Mục tiêu ca sử dụng:** Xóa vĩnh viễn các phòng ban tạo nhầm hoặc phòng ban trống không còn nhu cầu sử dụng.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Người dùng nhấn biểu tượng Thùng rác đỏ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Phòng ban
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban

    User->>UI: Chọn bản ghi và nhấn biểu tượng Xóa dữ liệu
    UI->>UI: Cảnh báo hành động không thể khôi phục và yêu cầu xác nhận
    User->>UI: Người dùng xác nhận xóa vĩnh viễn
    UI->>Ctrl: Yêu cầu xóa bản ghi khỏi hệ thống
    Ctrl->>DB: Quét khóa ngoại và liên kết dữ liệu lịch sử
    DB-->>Ctrl: Kết quả kiểm tra ràng buộc toàn vẹn
    alt Không có dữ liệu phụ thuộc ràng buộc
        Ctrl->>DB: Xóa hoàn toàn bản ghi khỏi CSDL
        DB-->>Ctrl: Xác nhận xóa hoàn tất
        Ctrl-->>UI: Báo xóa thành công
        UI->>UI: Loại bỏ dòng bản ghi khỏi bảng hiển thị
    else Có dữ liệu ràng buộc khóa ngoại
        Ctrl-->>UI: Từ chối xóa do vi phạm ràng buộc dữ liệu
        UI->>UI: Yêu cầu sử dụng chức năng Đóng băng thay thế
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn phòng ban trống và nhấn biểu tượng Xóa vĩnh viễn.
- **Xử lý nghiệp vụ:** Bộ điều khiển quét các ràng buộc khóa ngoại (nhân sự, vị trí chức danh, phòng ban con, tin tuyển dụng); chỉ xóa khi không còn dữ liệu phụ thuộc.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu vẫn còn dữ liệu liên kết, hệ thống từ chối xóa và khuyến nghị dùng tính năng Khóa tạm dừng (`INACTIVE`).
- **Kết thúc:** Dòng phòng ban trống được loại bỏ khỏi danh sách.

---


## 2. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ORG-02
---

### 2.1. Sơ đồ Tuần tự cho UC-ORG-02-01: Xem danh mục vị trí chức danh
> **Mục tiêu ca sử dụng:** Theo dõi danh mục các vị trí công tác, cấp bậc chuyên môn, phòng ban trực thuộc và khung dải lương quy định.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn mục "Vị trí chức danh" trong Cơ cấu Tổ chức.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Chức danh
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Vị trí Chức danh

    User->>UI: Truy cập màn hình Vị trí chức danh
    UI->>Ctrl: Yêu cầu nạp danh mục vị trí kèm thống kê nhân sự & phòng ban
    Ctrl->>DB: Truy vấn bảng Position liên kết Department và đếm nhân sự giữ chức danh
    DB-->>Ctrl: Trả về danh mục vị trí chức danh
    Ctrl-->>UI: Phản hồi danh sách chức danh cùng khung lương
    UI->>UI: Hiển thị bảng chức danh và bộ lọc tìm kiếm
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở màn hình Vị trí chức danh.
- **Xử lý nghiệp vụ:** Hệ thống truy vấn danh mục vị trí kèm thông tin phòng ban và quân số hiện giữ chức danh.
- **Kết thúc:** Bảng vị trí chức danh hiển thị rõ ràng cấp bậc và khung lương.

---

### 2.2. Sơ đồ Tuần tự cho UC-ORG-02-02: Thêm mới vị trí và Khung dải lương
> **Mục tiêu ca sử dụng:** Thiết lập chức danh mới, cấp bậc, phòng ban trực thuộc và ấn định khung dải lương (`minSalary <= maxSalary`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "+ Thêm vị trí mới".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Chức danh
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Vị trí Chức danh

    User->>UI: Nhấn "+ Thêm vị trí mới", nhập Mã, Tên, Cấp bậc, Phòng ban & Dải lương (min-max)
    UI->>Ctrl: Gửi thông tin khởi tạo vị trí chức danh
    Ctrl->>Ctrl: Kiểm tra tính hợp lệ dải lương (minSalary <= maxSalary)
    Ctrl->>DB: Kiểm tra Mã vị trí chưa từng tồn tại trong CSDL
    DB-->>Ctrl: Kết quả kiểm tra mã vị trí
    alt Dữ liệu hợp lệ và không trùng mã
        Ctrl->>DB: Lưu bản ghi Position mới (trạng thái ACTIVE) & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu bản ghi thành công
        Ctrl-->>UI: Phản hồi tạo vị trí chức danh thành công
        UI->>UI: Đóng biểu mẫu và làm mới danh mục chức danh
    else Dữ liệu không hợp lệ, dải lương ngược hoặc trùng mã
        Ctrl-->>UI: Trả về thông báo lỗi nghiệp vụ chi tiết
        UI->>UI: Cảnh báo lỗi trên giao diện để người dùng sửa đổi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhấn "+ Thêm vị trí mới".
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực dải lương `minSalary <= maxSalary` và tính duy nhất của mã vị trí.
- **Kết thúc:** Chức danh mới được lưu trữ phục vụ bổ nhiệm và tuyển dụng.

---

### 2.3. Sơ đồ Tuần tự cho UC-ORG-02-03: Cập nhật vị trí chức danh
> **Mục tiêu ca sử dụng:** Điều chỉnh tên chức danh, sửa dải lương hoặc thay đổi cấp bậc chuyên môn và phòng ban liên kết.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn biểu tượng "Chỉnh sửa" tại dòng vị trí.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Chức danh
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Vị trí Chức danh

    User->>UI: Chọn vị trí cần sửa và bấm biểu tượng "Chỉnh sửa"
    UI->>UI: Hiển thị biểu mẫu với thông số hiện tại của chức danh
    User->>UI: Điều chỉnh Tên, Cấp bậc, Phòng ban hoặc Khung lương và nhấn Lưu
    UI->>Ctrl: Gửi thông tin hiệu chỉnh vị trí chức danh
    Ctrl->>DB: Kiểm tra mã không trùng lặp & dải lương min <= max
    DB-->>Ctrl: Kết quả kiểm tra dữ liệu
    alt Dữ liệu cập nhật hợp lệ
        Ctrl->>DB: Cập nhật bản ghi Position vào CSDL & ghi Audit Log
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Báo cập nhật vị trí thành công
        UI->>UI: Làm mới danh sách chức danh
    else Trùng mã hoặc khung lương không hợp lệ
        Ctrl-->>UI: Báo lỗi ràng buộc dữ liệu
        UI->>UI: Giữ nguyên màn hình và hiển thị hướng dẫn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chỉnh sửa thông số vị trí chức danh.
- **Xử lý nghiệp vụ:** Bộ điều khiển kiểm tra khung lương và mã vị trí trước khi cập nhật CSDL.
- **Kết thúc:** Dữ liệu vị trí chức danh được cập nhật an toàn.

---

### 2.4. Sơ đồ Tuần tự cho UC-ORG-02-04: Bật hoặc Tắt trạng thái vị trí chức danh (`ACTIVE <-> INACTIVE`)
> **Mục tiêu ca sử dụng:** Ngừng mở tuyển dụng/bổ nhiệm hoặc kích hoạt lại vị trí chức danh mà vẫn giữ nguyên hồ sơ nhân sự đang nắm giữ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn biểu tượng Khóa / Mở khóa tại dòng vị trí.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Chức danh
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Vị trí Chức danh

    User->>UI: Nhấn thao tác Khóa hoặc Mở khóa vị trí chức danh
    UI->>UI: Hiển thị hộp thoại xác nhận chuyển đổi trạng thái
    User->>UI: Xác nhận thực hiện chuyển đổi
    UI->>Ctrl: Gửi yêu cầu đảo trạng thái hoạt động của vị trí (ACTIVE <-> INACTIVE)
    Ctrl->>DB: Kiểm tra vị trí tồn tại trong CSDL
    DB-->>Ctrl: Trả về bản ghi vị trí
    alt Tìm thấy vị trí hợp lệ
        Ctrl->>DB: Cập nhật trạng thái mới (ACTIVE <-> INACTIVE) & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu trạng thái mới
        Ctrl-->>UI: Thông báo chuyển trạng thái thành công
        UI->>UI: Cập nhật huy hiệu trạng thái trên bảng danh sách
    else Không tìm thấy vị trí
        Ctrl-->>UI: Báo lỗi bản ghi không tồn tại
        UI->>UI: Hiển thị thông báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhấn đổi trạng thái vị trí chức danh.
- **Xử lý nghiệp vụ:** Hệ thống cho phép bật/tắt trực tiếp cờ trạng thái của vị trí (không làm gián đoạn hợp đồng của nhân sự đang giữ chức danh cũ).
- **Kết thúc:** Trạng thái chức danh cập nhật tức thì trên danh mục.

---

### 2.5. Sơ đồ Tuần tự cho UC-ORG-02-05: Xóa vị trí chức danh
> **Mục tiêu ca sử dụng:** Xóa vị trí chức danh tạo nhầm khi chưa phát sinh nhân sự hoặc tin tuyển dụng ràng buộc.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn biểu tượng Thùng rác tại dòng vị trí.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Chức danh
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Vị trí Chức danh

    User->>UI: Chọn vị trí và nhấn biểu tượng Xóa
    UI->>UI: Yêu cầu xác nhận xóa vị trí chức danh
    User->>UI: Xác nhận xóa
    UI->>Ctrl: Yêu cầu xóa bản ghi vị trí khỏi hệ thống
    Ctrl->>DB: Quét nhân sự & tin tuyển dụng đang gắn với vị trí này
    DB-->>Ctrl: Kết quả kiểm tra ràng buộc khóa ngoại
    alt Không có dữ liệu phụ thuộc ràng buộc
        Ctrl->>DB: Xóa hoàn toàn bản ghi khỏi CSDL & ghi Audit Log
        DB-->>Ctrl: Xác nhận xóa hoàn tất
        Ctrl-->>UI: Báo xóa vị trí thành công
        UI->>UI: Loại bỏ dòng bản ghi khỏi bảng hiển thị
    else Có nhân sự hoặc tin tuyển dụng đang tham chiếu
        Ctrl-->>UI: Từ chối xóa do còn dữ liệu liên kết
        UI->>UI: Khuyến nghị sử dụng chức năng Khóa (INACTIVE) thay thế
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên yêu cầu xóa một vị trí chức danh.
- **Xử lý nghiệp vụ:** Bộ điều khiển quét toàn vẹn tham chiếu trước khi cho phép xóa vĩnh viễn.
- **Kết thúc:** Chức danh trống được xóa sạch hoặc bảo toàn nếu đang sử dụng.

---


## 3. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ORG-03
---

### 3.1. Sơ đồ Tuần tự cho UC-ORG-03-01: Xem biểu đồ phân cấp tổ chức hình cây
> **Mục tiêu ca sử dụng:** Trực quan hóa toàn bộ mô hình phân cấp tổ chức doanh nghiệp (Ban Giám Đốc -> Khối -> Phòng ban -> Bộ phận con) kèm chỉ số định biên.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập màn hình "Sơ đồ Tổ chức".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Sơ đồ Cây
    participant Ctrl as Bộ điều khiển Tổ chức
    participant DB as CSDL Phòng ban & Nhân sự

    User->>UI: Truy cập màn hình Sơ đồ Tổ chức
    UI->>Ctrl: Yêu cầu nạp cấu trúc cây phòng ban và quân số hiện tại
    Ctrl->>DB: Truy vấn toàn bộ Department kèm quan hệ cha-con, Trưởng phòng & headCount
    DB-->>Ctrl: Trả về danh sách nút tổ chức
    Ctrl-->>UI: Phản hồi dữ liệu cấu trúc phân cấp
    UI->>UI: Dựng sơ đồ cây tổ chức trực quan từ cấp gốc đến đơn vị con
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng truy cập giao diện Sơ đồ Tổ chức.
- **Xử lý nghiệp vụ:** Hệ thống dựng cây phân cấp cha-con kèm Trưởng phòng và quân số từng khối.
- **Kết thúc:** Toàn cảnh cơ cấu công ty hiển thị dưới dạng sơ đồ cây trực quan.

---

### 3.2. Sơ đồ Tuần tự cho UC-ORG-03-02: Thu gọn hoặc Mở rộng nhánh cây tổ chức
> **Mục tiêu ca sử dụng:** Tùy biến tầm nhìn sơ đồ cây ngay trên trình duyệt bằng cách thu gọn hoặc mở rộng các nhánh phòng ban cấp dưới.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút `+ / -` trên một nút phòng ban.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Sơ đồ Cây

    User->>UI: Nhấn nút Mở rộng / Thu gọn trên nút phòng ban cha
    UI->>UI: Đảo trạng thái mở/đóng cục bộ của nhánh cây trên trình duyệt
    alt Nhánh đang mở rộng
        UI->>UI: Ẩn các đơn vị trực thuộc con để thu gọn tầm nhìn
    else Nhánh đang thu gọn
        UI->>UI: Hiển thị các phòng ban / tổ đội con bên dưới
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng tương tác trực tiếp trên nút thu gọn/mở rộng của sơ đồ cây.
- **Xử lý nghiệp vụ:** Thao tác xử lý tức thì trên UI không cần truy vấn lại máy chủ.
- **Kết thúc:** Sơ đồ cây co giãn theo góc nhìn người dùng.

---

### 3.3. Sơ đồ Tuần tự cho UC-ORG-03-03: Xem tỷ lệ lấp đầy định biên trên sơ đồ
> **Mục tiêu ca sử dụng:** Giúp lãnh đạo nhận diện nhanh các phòng ban đang đủ, thiếu hoặc vượt chỉ tiêu định biên (`headCount / quota`) ngay trên từng thẻ sơ đồ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Hiển thị sơ đồ cây tổ chức.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Sơ đồ Cây

    User->>UI: Quan sát các thẻ đơn vị trên Sơ đồ Tổ chức
    UI->>UI: Tính toán phần trăm lấp đầy định biên (Quân số thực tế / Định biên quota) cho từng nút
    alt Vượt hoặc đạt 100% định biên
        UI->>UI: Gắn nhãn cảnh báo đầy/vượt chỉ tiêu định biên
    else Còn trống định biên
        UI->>UI: Hiển thị thanh tiến độ và số vị trí còn thiếu cần tuyển
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Sơ đồ cây nạp hoàn tất dữ liệu quân số và định biên từng đơn vị.
- **Xử lý nghiệp vụ:** Giao diện tính toán và tô màu trực quan tỷ lệ lấp đầy định biên trên mỗi khối.
- **Kết thúc:** Nhà quản trị nắm bắt ngay đơn vị nào cần bổ sung nhân sự.

---

### 3.4. Sơ đồ Tuần tự cho UC-ORG-03-04: Xem danh sách nhân sự trực thuộc phòng ban
> **Mục tiêu ca sử dụng:** Nhấp vào một khối phòng ban trên sơ đồ để xem nhanh danh sách nhân sự đang làm việc tại đơn vị đó.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấp chọn một phòng ban trên sơ đồ cây.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Sơ đồ Cây
    participant Ctrl as Bộ điều khiển Nhân sự
    participant DB as CSDL Nhân sự

    User->>UI: Nhấp chọn khối phòng ban trên sơ đồ để xem nhân sự trực thuộc
    UI->>Ctrl: Gửi yêu cầu lấy danh sách nhân sự theo mã phòng ban
    Ctrl->>DB: Truy vấn danh sách Employee thuộc phòng ban đó (trạng thái làm việc & chức danh)
    DB-->>Ctrl: Trả về danh sách nhân viên trực thuộc
    Ctrl-->>UI: Phản hồi danh sách nhân sự của phòng ban
    UI->>UI: Mở ngăn chi tiết hiển thị danh sách thành viên thuộc đơn vị
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhấp chọn một nút phòng ban trên sơ đồ tổ chức.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất và hiển thị danh sách nhân sự thuộc đơn vị đã chọn.
- **Kết thúc:** Danh sách nhân viên của phòng ban hiển thị chi tiết.

---


## 4. SƠ ĐỒ TUẦN TỰ PHÂN HỆ REC-01
---

### 4.1. Sơ đồ Tuần tự cho UC-REC-01-01: Xem danh sách yêu cầu tuyển dụng
> **Mục tiêu ca sử dụng:** Theo dõi danh sách tin tuyển dụng (`DRAFT`, `PUBLISHED`, `CLOSED`), số lượng chỉ tiêu và tiến độ hồ sơ đã tiếp nhận/trúng tuyển.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở mục Tin tuyển dụng.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Yêu cầu Tuyển dụng
    participant Ctrl as Bộ điều khiển Tuyển dụng
    participant DB as CSDL Đợt Tuyển dụng

    User->>UI: Truy cập màn hình Quản lý Tin tuyển dụng
    UI->>Ctrl: Gửi yêu cầu nạp danh sách tin tuyển dụng kèm số liệu ứng viên
    Ctrl->>DB: Truy vấn JobPosting liên kết Phòng ban, Vị trí và đếm số lượng Candidate
    DB-->>Ctrl: Trả về danh sách tin tuyển dụng và tiến độ tuyển
    Ctrl-->>UI: Phản hồi dữ liệu danh sách kèm bộ lọc trạng thái (DRAFT/PUBLISHED/CLOSED)
    UI->>UI: Hiển thị bảng tin tuyển dụng trực quan kèm tiến độ tuyển thực tế
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở phân hệ quản lý tin tuyển dụng.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy vấn toàn bộ tin tuyển dụng kèm phòng ban, vị trí và số hồ sơ đã nhận.
- **Kết thúc:** Bảng tin tuyển dụng hiển thị rõ ràng trạng thái và số lượng ứng viên.

---

### 4.2. Sơ đồ Tuần tự cho UC-REC-01-02: Lập yêu cầu tuyển dụng và Kiểm tra định biên
> **Mục tiêu ca sử dụng:** Tạo tin tuyển dụng mới và kiểm tra trần định biên phòng ban (`currentEmployees + requestedAmount <= quota`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Tạo tin tuyển dụng".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tin Tuyển dụng
    participant Ctrl as Bộ điều khiển Tuyển dụng
    participant DB as CSDL Tuyển dụng & Tổ chức

    User->>UI: Nhấn "+ Tạo tin tuyển dụng"
    UI->>UI: Hiển thị biểu mẫu nhập thông tin tin tuyển dụng
    User->>UI: Chọn Phòng ban, Vị trí, nhập Số lượng, Dải lương, Hạn nộp
    UI->>Ctrl: Gửi yêu cầu khởi tạo tin tuyển dụng
    Ctrl->>DB: Đếm số nhân sự hiện tại & truy vấn chỉ tiêu định biên phòng ban
    DB-->>Ctrl: Trả về định biên phòng ban và quân số hiện có
    alt Dữ liệu hợp lệ và không vượt trần định biên
        Ctrl->>DB: Lưu bản ghi JobPosting mới
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Phản hồi tạo tin thành công
        UI->>UI: Hiển thị thông báo và cập nhật danh sách tin
    else Vượt trần định biên hoặc thiếu trường bắt buộc
        Ctrl-->>UI: Trả về thông báo lỗi vượt chỉ tiêu định biên
        UI->>UI: Cảnh báo lỗi trên biểu mẫu để điều chỉnh
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin mở form tạo tin tuyển dụng.
- **Xử lý nghiệp vụ:** Bộ điều khiển cộng dồn nhân sự hiện tại và số lượng yêu cầu tuyển để đối chiếu định biên phòng ban.
- **Xử lý ngoại lệ / Rẽ nhánh:** Vượt định biên sẽ chặn lưu và báo lỗi cụ thể.
- **Kết thúc:** Tin tuyển dụng mới được lưu thành công.

---

### 4.3. Sơ đồ Tuần tự cho UC-REC-01-03: Chỉnh sửa yêu cầu tuyển dụng (Khóa trường khi PUBLISHED)
> **Mục tiêu ca sử dụng:** Cập nhật số lượng, hạn nộp hoặc nội dung tin theo quy tắc khóa các trường cốt lõi khi tin đã xuất bản (`PUBLISHED`) hoặc đã có ứng viên.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn "Chỉnh sửa" tin tuyển dụng.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tin Tuyển dụng
    participant Ctrl as Bộ điều khiển Tuyển dụng
    participant DB as CSDL Tuyển dụng

    User->>UI: Chọn tin tuyển dụng cần chỉnh sửa
    UI->>Ctrl: Yêu cầu nạp thông tin tin tuyển dụng & số ứng viên đã nộp
    Ctrl->>DB: Truy vấn JobPosting và đếm Candidate liên quan
    DB-->>Ctrl: Trả về dữ liệu tin và trạng thái ràng buộc
    Ctrl-->>UI: Hiển thị biểu mẫu (khóa trường cốt lõi nếu đã PUBLISHED/có ứng viên)
    User->>UI: Cập nhật thông tin cho phép và nhấn Lưu
    UI->>Ctrl: Gửi dữ liệu cập nhật
    Ctrl->>Ctrl: Kiểm tra quy tắc khóa trường, cấm về DRAFT khi có ứng viên & định biên
    alt Cập nhật hợp lệ
        Ctrl->>DB: Cập nhật JobPosting vào CSDL
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Báo cập nhật thành công
        UI->>UI: Làm mới danh sách tin tuyển dụng
    else Vi phạm quy tắc khóa trường hoặc định biên
        Ctrl-->>UI: Trả về thông báo lỗi ràng buộc
        UI->>UI: Giữ nguyên màn hình và hiển thị cảnh báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin mở form chỉnh sửa tin tuyển dụng.
- **Xử lý nghiệp vụ:** Hệ thống khóa các trường cốt lõi nếu tin đang `PUBLISHED` và cấm chuyển về `DRAFT` nếu đã phát sinh hồ sơ ứng viên.
- **Xử lý ngoại lệ / Rẽ nhánh:** Vi phạm quy tắc sẽ báo lỗi và từ chối lưu.
- **Kết thúc:** Tin tuyển dụng được cập nhật an toàn.

---

### 4.4. Sơ đồ Tuần tự cho UC-REC-01-04: Xuất bản tin ra Cổng Tuyển dụng Công khai
> **Mục tiêu ca sử dụng:** Chuyển tin tuyển dụng từ Nháp (`DRAFT`) sang Đang tuyển (`PUBLISHED`) để hiển thị công khai cho ứng viên nộp CV.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Xuất bản" trên tin tuyển dụng.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tin Tuyển dụng
    participant Ctrl as Bộ điều khiển Tuyển dụng
    participant DB as CSDL Tuyển dụng

    User->>UI: Chọn tin Nháp và nhấn "Xuất bản"
    UI->>Ctrl: Gửi yêu cầu xuất bản tin tuyển dụng
    Ctrl->>DB: Kiểm tra hạn nộp hiệu lực & chỉ tiêu định biên phòng ban
    DB-->>Ctrl: Trả về kết quả kiểm tra điều kiện
    alt Đủ điều kiện xuất bản
        Ctrl->>DB: Cập nhật trạng thái tin thành PUBLISHED
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Phản hồi xuất bản thành công
        UI->>UI: Hiển thị tin đang mở trên Cổng Tuyển dụng Công khai
    else Hết hạn nộp hoặc vượt định biên
        Ctrl-->>UI: Trả về lý do không thể xuất bản
        UI->>UI: Hiển thị cảnh báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin bấm Xuất bản tin tuyển dụng.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực hạn nộp và định biên phòng ban trước khi công khai.
- **Xử lý ngoại lệ / Rẽ nhánh:** Không đủ điều kiện sẽ từ chối xuất bản.
- **Kết thúc:** Tin tuyển dụng hiển thị công khai trên Trang tuyển dụng.

---

### 4.5. Sơ đồ Tuần tự cho UC-REC-01-05: Đóng nhận hồ sơ tuyển dụng (Thủ công & Tự động)
> **Mục tiêu ca sử dụng:** Ngừng nhận hồ sơ khi đóng tin thủ công hoặc hệ thống tự động đóng tin khi đã tuyển đủ chỉ tiêu `HIRED`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Đóng tin" hoặc ứng viên thứ N chuyển sang `HIRED`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tin Tuyển dụng
    participant Ctrl as Bộ điều khiển Tuyển dụng
    participant DB as CSDL Tuyển dụng

    User->>UI: Nhấn "Đóng tin" (hoặc sự kiện tiếp nhận đủ chỉ tiêu HIRED)
    UI->>Ctrl: Gửi yêu cầu đóng tin tuyển dụng
    Ctrl->>DB: Kiểm tra số lượng ứng viên HIRED so với chỉ tiêu tin
    DB-->>Ctrl: Trả về số lượng đã tuyển và chỉ tiêu
    alt Đóng thủ công hoặc Đã tuyển đủ chỉ tiêu
        Ctrl->>DB: Cập nhật trạng thái JobPosting -> CLOSED
        DB-->>Ctrl: Xác nhận đóng tin thành công
        Ctrl-->>UI: Thông báo tin đã đóng & gỡ khỏi Cổng công khai
        UI->>UI: Cập nhật huy hiệu trạng thái Đã đóng
    else Chưa đủ chỉ tiêu (đóng tự động)
        Ctrl-->>UI: Giữ nguyên trạng thái PUBLISHED
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin đóng tin thủ công hoặc kích hoạt kiểm tra sau khi có người nhận việc.
- **Xử lý nghiệp vụ:** Khi đủ chỉ tiêu hoặc có lệnh đóng thủ công, chuyển trạng thái sang `CLOSED`.
- **Xử lý ngoại lệ / Rẽ nhánh:** Chưa đủ chỉ tiêu (ở chế độ tự động) sẽ giữ nguyên trạng thái Đang tuyển.
- **Kết thúc:** Tin ngừng tiếp nhận hồ sơ mới.

---


## 5. SƠ ĐỒ TUẦN TỰ PHÂN HỆ REC-02
---

### 5.1. Sơ đồ Tuần tự cho UC-REC-02-01: Xem bảng Kanban 6 cột & Chế độ Bảng / Xuất CSV
> **Mục tiêu ca sử dụng:** Theo dõi phễu ứng viên qua **6 cột Kanban** (Tiếp nhận `SOURCED/APPLIED` -> Sơ loại `SCREENING` -> Phỏng vấn `INTERVIEW` -> Đề nghị việc `OFFER` -> Tiếp nhận `HIRED` -> Từ chối `REJECTED`), chuyển đổi sang **Chế độ Bảng (Table)** và **Xuất CSV** danh sách ứng viên.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình ATS Kanban.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng ATS Kanban / Table
    participant Ctrl as Bộ điều khiển Phễu Tuyển dụng
    participant DB as CSDL Hồ sơ Ứng viên

    User->>UI: Truy cập màn hình ATS (có thể lọc theo tin tuyển dụng)
    UI->>Ctrl: Yêu cầu nạp danh sách ứng viên kèm lịch PV & Offer
    Ctrl->>DB: Truy vấn Candidate, InterviewRound và JobOffer
    DB-->>Ctrl: Trả về tập dữ liệu ứng viên
    Ctrl->>Ctrl: Gom nhóm SOURCED & APPLIED vào cột đầu thành 6 cột Kanban chuẩn
    Ctrl-->>UI: Phản hồi dữ liệu ứng viên
    UI->>UI: Hiển thị dạng Kanban 6 cột (hoặc Bảng Table & hỗ trợ Xuất CSV)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin mở màn hình ATS.
- **Xử lý nghiệp vụ:** Bộ điều khiển gom nhóm thành 6 cột Kanban chuẩn và hỗ trợ chuyển đổi sang Bảng dữ liệu hoặc Xuất CSV trên giao diện.
- **Kết thúc:** Bảng Kanban/Table hiển thị đầy đủ thẻ ứng viên.

---

### 5.2. Sơ đồ Tuần tự cho UC-REC-02-02: Chuyển trạng thái ứng viên (Theo ma trận `validTransitions` & Bảo vệ chỉ tiêu)
> **Mục tiêu ca sử dụng:** Cập nhật tiến độ ứng viên theo ma trận `validTransitions` (`HIRED` khóa cứng không kéo lùi, `REJECTED` cho phép khôi phục), kiểm tra chỉ tiêu tuyển dụng còn trống và tự động đóng tin nếu đạt đủ `HIRED`. (Lưu ý: tạo Employee/Contract/Account được xử lý tập trung qua Pre-Onboarding Hub).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Kéo thả thẻ ứng viên hoặc chọn chuyển trạng thái trên ATS.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng ATS Kanban
    participant Ctrl as Bộ điều khiển Phễu Tuyển dụng
    participant DB as CSDL Ứng viên & Tin Tuyển dụng

    User->>UI: Kéo thả thẻ ứng viên sang cột trạng thái mới
    UI->>Ctrl: Gửi yêu cầu chuyển trạng thái ứng viên
    Ctrl->>DB: Lấy trạng thái hiện tại của ứng viên và chỉ tiêu tin tuyển dụng
    DB-->>Ctrl: Trả về trạng thái gốc và số chỉ tiêu còn trống
    Ctrl->>Ctrl: Kiểm tra ma trận validTransitions & kiểm tra chỉ tiêu nếu chuyển sang HIRED
    alt Chuyển trạng thái hợp lệ và còn chỉ tiêu
        Ctrl->>DB: Cập nhật trạng thái mới cho Candidate
        opt Đích là HIRED và đạt đủ chỉ tiêu tin tuyển dụng
            Ctrl->>DB: Tự động chuyển JobPosting -> CLOSED
        end
        DB-->>Ctrl: Xác nhận lưu cập nhật thành công
        Ctrl-->>UI: Phản hồi chuyển trạng thái thành công
        UI->>UI: Cập nhật vị trí thẻ ứng viên trên Kanban
    else Bước chuyển không hợp lệ hoặc tin tuyển dụng đã đủ chỉ tiêu HIRED
        Ctrl-->>UI: Báo lỗi vi phạm quy trình chuyển trạng thái hoặc hết chỉ tiêu
        UI->>UI: Giữ thẻ ở cột cũ và hiển thị cảnh báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin kéo thả thẻ ứng viên trên bảng ATS.
- **Xử lý nghiệp vụ:** Bộ điều khiển đối chiếu ma trận chuyển trạng thái hợp lệ (`validTransitions`); nếu chuyển sang `HIRED`, hệ thống kiểm tra chỉ tiêu còn trống và tự động đóng tin tuyển dụng khi đã tuyển đủ (việc khởi tạo Nhân viên, Hợp đồng và Tài khoản được thực hiện tập trung tại bước duyệt Pre-Onboarding Hub).
- **Xử lý ngoại lệ / Rẽ nhánh:** Chặn kéo lùi ứng viên đã `HIRED`.
- **Kết thúc:** Trạng thái ứng viên và dữ liệu nhân sự đồng bộ an toàn.

---

### 5.3. Sơ đồ Tuần tự cho UC-REC-02-03: Xem chi tiết CV và Đánh giá
> **Mục tiêu ca sử dụng:** Xem trực tiếp hồ sơ CV, các vòng phỏng vấn, điểm số và thông tin Offer của ứng viên.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấp vào thẻ ứng viên trên Kanban.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng ATS Kanban
    participant Ctrl as Bộ điều khiển Phễu Tuyển dụng
    participant DB as CSDL Hồ sơ Ứng viên

    User->>UI: Nhấp chọn thẻ ứng viên cần xem chi tiết
    UI->>Ctrl: Yêu cầu nạp hồ sơ chi tiết ứng viên
    Ctrl->>DB: Truy vấn Candidate kèm InterviewRound, CandidateFeedback, JobOffer & PreOnboarding
    DB-->>Ctrl: Trả về đầy đủ dữ liệu hồ sơ
    Ctrl-->>UI: Phản hồi dữ liệu chi tiết ứng viên
    UI->>UI: Hiển thị hộp thoại chi tiết CV và lịch sử đánh giá
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin mở chi tiết một ứng viên.
- **Xử lý nghiệp vụ:** Tổng hợp CV, lịch sử các vòng phỏng vấn và Offer liên quan.
- **Xử lý ngoại lệ / Rẽ nhánh:** Đảm bảo hiển thị đầy đủ thông tin kể cả khi chưa có Offer.
- **Kết thúc:** Thông tin chi tiết hiển thị trực quan.

---

### 5.4. Sơ đồ Tuần tự cho UC-REC-02-04: Loại bỏ hoặc Từ chối hồ sơ (Reject)
> **Mục tiêu ca sử dụng:** Chuyển ứng viên không đạt yêu cầu sang trạng thái `REJECTED` (cho phép khôi phục lại về `SOURCED`/`APPLIED`/`SCREENING` khi cần).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Kéo thẻ ứng viên sang cột Từ chối.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng ATS Kanban
    participant Ctrl as Bộ điều khiển Phễu Tuyển dụng
    participant DB as CSDL Hồ sơ Ứng viên

    User->>UI: Kéo ứng viên sang cột Từ chối (hoặc nhấn Từ chối)
    UI->>Ctrl: Gửi yêu cầu chuyển trạng thái sang REJECTED
    Ctrl->>DB: Kiểm tra trạng thái hiện tại của ứng viên
    DB-->>Ctrl: Trả về trạng thái gốc
    alt Chưa ở trạng thái HIRED
        Ctrl->>DB: Cập nhật trạng thái Candidate -> REJECTED
        DB-->>Ctrl: Xác nhận lưu trạng thái mới
        Ctrl-->>UI: Thông báo đã chuyển sang Từ chối
        UI->>UI: Đưa thẻ vào cột Từ chối trên Kanban
    else Đã ở trạng thái HIRED
        Ctrl-->>UI: Báo lỗi không thể loại bỏ ứng viên đã tiếp nhận
        UI->>UI: Giữ nguyên thẻ và hiển thị cảnh báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin chuyển ứng viên sang cột Từ chối.
- **Xử lý nghiệp vụ:** Chỉ cho phép từ chối các ứng viên chưa `HIRED`.
- **Xử lý ngoại lệ / Rẽ nhánh:** Chặn nếu ứng viên đã thành nhân viên chính thức.
- **Kết thúc:** Hồ sơ được phân loại vào cột Từ chối.

---


## 6. SƠ ĐỒ TUẦN TỰ PHÂN HỆ REC-03
---

### 6.1. Sơ đồ Tuần tự cho UC-REC-03-01: Xem lịch phỏng vấn
> **Mục tiêu ca sử dụng:** Theo dõi danh sách các buổi phỏng vấn, trạng thái xác nhận Magic Link của ứng viên và kết quả đánh giá.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở mục Phỏng vấn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch Phỏng vấn
    participant Ctrl as Bộ điều khiển Phỏng vấn
    participant DB as CSDL Lịch và Phiếu điểm

    User->>UI: Truy cập màn hình Quản lý Lịch phỏng vấn
    UI->>Ctrl: Gửi yêu cầu nạp danh sách vòng phỏng vấn
    Ctrl->>DB: Truy vấn InterviewRound kèm thông tin Candidate & CandidateFeedback
    DB-->>Ctrl: Trả về danh sách lịch phỏng vấn
    Ctrl-->>UI: Phản hồi tập dữ liệu kết quả
    UI->>UI: Hiển thị lịch phỏng vấn và trạng thái xác nhận của ứng viên
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin truy cập mục Lịch phỏng vấn.
- **Xử lý nghiệp vụ:** Truy vấn toàn bộ vòng phỏng vấn kèm phản hồi và điểm đánh giá.
- **Xử lý ngoại lệ / Rẽ nhánh:** Hiển thị thông báo trống nếu chưa có lịch.
- **Kết thúc:** Danh sách lịch phỏng vấn hiển thị đầy đủ.

---

### 6.2. Sơ đồ Tuần tự cho UC-REC-03-02: Tạo lịch phỏng vấn (Hội đồng nhiều người) & Gửi Magic Link
> **Mục tiêu ca sử dụng:** Xếp lịch phỏng vấn (cho phép chọn nhiều người phỏng vấn), tự động đặt hạn phản hồi 24 giờ, sinh Magic Link và gửi email mời ngay lập tức.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Lên lịch phỏng vấn".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch Phỏng vấn
    participant Ctrl as Bộ điều khiển Phỏng vấn
    participant DB as CSDL Lịch và Ứng viên
    participant Mail as Dịch vụ Email

    User->>UI: Nhấn "+ Lên lịch phỏng vấn", chọn Ứng viên, Vòng, Thời gian, Địa điểm & Danh sách Người phỏng vấn
    UI->>Ctrl: Gửi thông tin khởi tạo lịch phỏng vấn
    Ctrl->>Ctrl: Kiểm tra tính hợp lệ của dữ liệu đầu vào
    alt Dữ liệu hợp lệ
        Ctrl->>DB: Lưu InterviewRound (gắn danh sách người phỏng vấn, hạn +24 giờ) & nâng Candidate -> INTERVIEW
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl->>Mail: Sinh liên kết Magic Link 24h & gửi email mời phỏng vấn cho ứng viên
        Mail-->>Ctrl: Xác nhận gửi email thành công
        Ctrl-->>UI: Phản hồi xếp lịch & gửi email thành công
        UI->>UI: Cập nhật bảng lịch phỏng vấn
    else Thiếu thông tin bắt buộc
        Ctrl-->>UI: Trả về lỗi dữ liệu không hợp lệ
        UI->>UI: Hiển thị cảnh báo lỗi trên biểu mẫu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin lên lịch phỏng vấn mới kèm hội đồng nhiều người phỏng vấn cho ứng viên.
- **Xử lý nghiệp vụ:** Lưu lịch với thời hạn 24h, tự động chuyển ứng viên sang `INTERVIEW` và gửi email đính kèm Magic Link 1-chạm.
- **Kết thúc:** Lịch phỏng vấn được tạo và thư mời đã gửi tới ứng viên.

---

### 6.3. Sơ đồ Tuần tự cho UC-REC-03-03: Đánh dấu Ứng viên Vắng mặt không lý do (No-show -> `CANCELLED`)
> **Mục tiêu ca sử dụng:** Ghi nhận ứng viên vắng mặt không lý do bằng cách chuyển `InterviewRound` sang `CANCELLED` kèm tiền tố `[NO_SHOW]` trong ghi chú (kèm tùy chọn loại hồ sơ ứng viên sang `REJECTED`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Đánh dấu No-show" trên lịch phỏng vấn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch Phỏng vấn
    participant Ctrl as Bộ điều khiển Phỏng vấn
    participant DB as CSDL Lịch và AuditLog

    User->>UI: Chọn lịch phỏng vấn và nhấn "Đánh dấu No-show"
    UI->>Ctrl: Gửi yêu cầu ghi nhận ứng viên vắng mặt
    Ctrl->>DB: Cập nhật InterviewRound -> CANCELLED kèm ghi chú bắt đầu bằng [NO_SHOW]
    opt Có chọn tự động loại hồ sơ
        Ctrl->>DB: Cập nhật trạng thái Candidate -> REJECTED
    end
    Ctrl->>DB: Ghi Audit Log sự kiện No-show
    DB-->>Ctrl: Xác nhận hoàn tất cập nhật
    Ctrl-->>UI: Phản hồi cập nhật thành công
    UI->>UI: Hiển thị nhãn Vắng mặt (No-show) trên lịch phỏng vấn
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin báo ứng viên vắng mặt không lý do.
- **Xử lý nghiệp vụ:** Đổi trạng thái vòng phỏng vấn sang `CANCELLED` kèm tiền tố ghi chú `[NO_SHOW]`, tùy chọn chuyển ứng viên sang `REJECTED` và lưu Audit Log.
- **Kết thúc:** Kết quả vắng mặt được lưu vết minh bạch.

---

### 6.4. Sơ đồ Tuần tự cho UC-REC-03-04: Nhập điểm (1–10), Hoàn tất (`COMPLETED`) & Đề xuất Offer nhanh
> **Mục tiêu ca sử dụng:** Ghi nhận kết quả chấm điểm năng lực theo thang điểm nguyên 1–10 và nhận xét chuyên môn; chuyển lịch sang `COMPLETED` để mở nút tạo Thư mời Offer nhanh.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở form đánh giá trên vòng phỏng vấn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch Phỏng vấn
    participant Ctrl as Bộ điều khiển Phỏng vấn
    participant DB as CSDL Phiếu điểm

    User->>UI: Chọn vòng phỏng vấn, nhập Điểm (1–10), Kết luận & Nhận xét
    UI->>Ctrl: Gửi dữ liệu chấm điểm đánh giá
    Ctrl->>Ctrl: Kiểm tra điểm là số nguyên từ 1 đến 10 & nhận xét không rỗng
    alt Điểm số 1–10 và nhận xét hợp lệ
        Ctrl->>DB: Lưu CandidateFeedback và chuyển InterviewRound -> COMPLETED
        DB-->>Ctrl: Xác nhận lưu đánh giá thành công
        Ctrl-->>UI: Báo lưu đánh giá thành công
        UI->>UI: Hiển thị điểm, trạng thái COMPLETED & nút Gửi Offer nhanh (nếu Đạt)
    else Điểm ngoài thang 1–10 hoặc thiếu nhận xét
        Ctrl-->>UI: Báo lỗi thang điểm bắt buộc từ 1 đến 10
        UI->>UI: Yêu cầu nhập lại điểm hợp lệ
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin nhập điểm và nhận xét buổi phỏng vấn.
- **Xử lý nghiệp vụ:** Xác thực chặt chẽ thang điểm nguyên 1–10.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nhập ngoài khoảng 1–10 sẽ bị từ chối.
- **Kết thúc:** Phiếu điểm được lưu làm căn cứ ra Offer.

---

### 6.5. Sơ đồ Tuần tự cho UC-REC-03-05: Hủy hoặc Đổi thời gian phỏng vấn
> **Mục tiêu ca sử dụng:** Cập nhật thời gian mới (reset hạn 24h và gửi lại email Magic Link) hoặc hủy bỏ vòng phỏng vấn trong Transaction.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn "Đổi lịch" hoặc "Hủy lịch" phỏng vấn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch Phỏng vấn
    participant Ctrl as Bộ điều khiển Phỏng vấn
    participant DB as CSDL Lịch và Phiếu điểm
    participant Mail as Dịch vụ Email

    User->>UI: Chọn vòng phỏng vấn và thao tác Đổi lịch hoặc Hủy lịch
    alt Đổi thời gian / địa điểm phỏng vấn
        User->>UI: Nhập thời gian/địa điểm mới và bấm Lưu
        UI->>Ctrl: Gửi thông tin dời lịch
        Ctrl->>DB: Cập nhật lịch mới & reset hạn phản hồi +24 giờ
        DB-->>Ctrl: Xác nhận cập nhật
        Ctrl->>Mail: Sinh lại Magic Link & gửi email dời lịch cho ứng viên
        Mail-->>Ctrl: Xác nhận đã gửi email
        Ctrl-->>UI: Báo đổi lịch & gửi email thành công
    else Hủy vòng phỏng vấn
        User->>UI: Xác nhận hủy lịch phỏng vấn
        UI->>Ctrl: Gửi yêu cầu hủy lịch
        Ctrl->>DB: Transaction xóa CandidateFeedback liên quan & xóa InterviewRound
        DB-->>Ctrl: Xác nhận đã hủy lịch
        Ctrl-->>UI: Thông báo hủy lịch thành công
    end
    UI->>UI: Làm mới danh sách lịch phỏng vấn
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin chọn Đổi lịch hoặc Hủy lịch phỏng vấn.
- **Xử lý nghiệp vụ:** Đổi lịch tự động gia hạn Magic Link 24h và gửi lại email; Hủy lịch dọn dẹp dữ liệu trong Transaction an toàn.
- **Xử lý ngoại lệ / Rẽ nhánh:** Tách biệt rõ hai nhánh Đổi lịch và Hủy lịch.
- **Kết thúc:** Danh sách phỏng vấn được cập nhật đồng bộ.

---


## 7. SƠ ĐỒ TUẦN TỰ PHÂN HỆ REC-04
---

### 7.1. Sơ đồ Tuần tự cho UC-REC-04-01: Xem danh sách Thư mời nhận việc
> **Mục tiêu ca sử dụng:** Theo dõi tình trạng các thư mời nhận việc đã phát hành, hạn phản hồi và trạng thái Pre-Onboarding.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Quản lý Offer.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Thư mời Offer
    participant Ctrl as Bộ điều khiển Offer
    participant DB as CSDL Thư mời Offer

    User->>UI: Truy cập màn hình Quản lý Offer
    UI->>Ctrl: Gửi yêu cầu nạp danh sách Offer
    Ctrl->>DB: Truy vấn JobOffer kèm thông tin Candidate & PreOnboardingProfile
    DB-->>Ctrl: Trả về danh sách Offer
    Ctrl->>Ctrl: Đối chiếu hạn phản hồi expiresAt với thời điểm hiện tại
    Ctrl-->>UI: Phản hồi danh sách kèm trạng thái thực (PENDING/ACCEPTED/REJECTED) & nhãn quá hạn
    UI->>UI: Hiển thị bảng danh sách Offer trực quan (gắn nhãn Quá hạn nếu vượt expiresAt)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin truy cập màn hình Offer.
- **Xử lý nghiệp vụ:** Truy vấn Offer kèm hồ sơ Pre-Onboarding và kiểm tra trạng thái quá hạn hiển thị trên giao diện.
- **Kết thúc:** Bảng quản lý Offer hiển thị đầy đủ.

---

### 7.2. Sơ đồ Tuần tự cho UC-REC-04-02: Soạn thảo và Gửi Thư mời Offer (Tuân thủ BLLĐ)
> **Mục tiêu ca sử dụng:** Tạo Offer với tỷ lệ lương thử việc >= 85% (Điều 26 BLLĐ), hạn phản hồi theo `OFFER_EXPIRY_DAYS` (mặc định 3 ngày) và tự động gửi email kèm Magic Link.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Tạo Thư mời Offer".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Thư mời Offer
    participant Ctrl as Bộ điều khiển Offer
    participant DB as CSDL Offer và Tham số
    participant Mail as Dịch vụ Email

    User->>UI: Nhấn "+ Tạo Thư mời Offer", nhập Lương, Tỷ lệ thử việc (>=85%), Ngày nhận việc
    UI->>Ctrl: Gửi dữ liệu phát hành Offer
    Ctrl->>DB: Đọc tham số PROBATION_SALARY_PERCENT (85%) & OFFER_EXPIRY_DAYS (3 ngày)
    DB-->>Ctrl: Trả về cấu hình tham số
    Ctrl->>Ctrl: Kiểm tra tỷ lệ lương thử việc >= 85% & lương > 0
    alt Hợp lệ theo BLLĐ
        Ctrl->>DB: Lưu JobOffer (PENDING, tính expiresAt = +OFFER_EXPIRY_DAYS) & nâng Candidate -> OFFER
        DB-->>Ctrl: Xác nhận lưu Offer thành công
        Ctrl->>Mail: Sinh liên kết Magic Link & gửi Email Thư mời nhận việc cho ứng viên
        Mail-->>Ctrl: Xác nhận gửi email thành công
        Ctrl-->>UI: Phản hồi tạo và gửi Offer thành công
        UI->>UI: Cập nhật danh sách Offer
    else Tỷ lệ thử việc < 85% hoặc thiếu dữ liệu
        Ctrl-->>UI: Báo lỗi vi phạm Điều 26 BLLĐ (lương thử việc tối thiểu 85%)
        UI->>UI: Hiển thị cảnh báo lỗi trên form
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin soạn thảo và phát hành Thư mời nhận việc.
- **Xử lý nghiệp vụ:** Đọc tham số động `PROBATION_SALARY_PERCENT` (85%) và `OFFER_EXPIRY_DAYS` (3 ngày), lưu Offer và gửi email Magic Link.
- **Kết thúc:** Offer được phát hành và gửi tới ứng viên.

---

### 7.3. Sơ đồ Tuần tự cho UC-REC-04-03: Theo dõi & Xử lý Offer Quá hạn (`REJECTED`)
> **Mục tiêu ca sử dụng:** Giám sát thời hạn phản hồi Offer theo tham số `OFFER_EXPIRY_DAYS` (mặc định 3 ngày); nếu ứng viên phản hồi khi đã quá hạn `expiresAt`, hệ thống tự chuyển trạng thái Offer sang `REJECTED` kèm lý do quá hạn và từ chối tiếp nhận.  
> **Tác nhân tương tác:** Quản trị viên (Admin) / Hệ thống. | **Sự kiện kích hoạt:** Kiểm tra hiệu lực Offer.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Thư mời Offer
    participant Ctrl as Bộ điều khiển Offer
    participant DB as CSDL Thư mời Offer

    User->>UI: Kiểm tra trạng thái phản hồi Offer
    UI->>Ctrl: Yêu cầu kiểm tra hiệu lực các Offer đang PENDING
    Ctrl->>DB: Truy vấn danh sách Offer và mốc expiresAt
    DB-->>Ctrl: Trả về dữ liệu Offer
    alt Thời gian hiện tại > expiresAt và vẫn PENDING
        Ctrl->>DB: Đánh dấu Offer -> REJECTED (ghi nhận quá hạn phản hồi)
        DB-->>Ctrl: Xác nhận cập nhật trạng thái
        Ctrl-->>UI: Hiển thị nhãn Quá hạn / REJECTED trên danh sách
    else Vẫn còn trong hạn phản hồi
        Ctrl-->>UI: Giữ nguyên trạng thái Chờ phản hồi (PENDING)
    end
    UI->>UI: Hiển thị kết quả hiệu lực Offer
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Kiểm tra hạn hiệu lực của Offer.
- **Xử lý nghiệp vụ:** So sánh thời gian hiện tại với `expiresAt` (tính theo `OFFER_EXPIRY_DAYS`); quá hạn sẽ khóa phản hồi và chuyển về `REJECTED`.
- **Kết thúc:** Trạng thái hiệu lực Offer được phản ánh chính xác.

---

### 7.4. Sơ đồ Tuần tự cho UC-REC-04-04: Duyệt tiếp nhận Pre-Onboarding & Chuyển đổi thành Nhân viên
> **Mục tiêu ca sử dụng:** Admin kiểm tra hồ sơ Pre-Onboarding do ứng viên đã khai báo và bấm duyệt tiếp nhận để tự động sinh Nhân viên, Hợp đồng, Lịch sử công tác, Tài khoản `EMPLOYEE` & gửi email chào mừng (Checklist Onboarding sẽ được khởi tạo khi mở phân hệ `OnboardingMgmt`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Xác nhận Tiếp nhận" tại Pre-Onboarding Hub.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Pre-Onboarding Hub
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Nhân sự, HĐ & Tài khoản
    participant Mail as Dịch vụ Email

    User->>UI: Kiểm tra thông tin Pre-Onboarding và nhấn "Xác nhận Tiếp nhận"
    UI->>Ctrl: Gửi yêu cầu tiếp nhận nhân sự mới
    Ctrl->>DB: Kiểm tra Offer đã ACCEPTED và đã có PreOnboardingProfile
    DB-->>Ctrl: Trả về dữ liệu Offer & Pre-Onboarding
    alt Đủ điều kiện tiếp nhận
        Ctrl->>DB: Transaction: Tạo Employee (ONBOARDING), Contract, EmploymentHistory & Account EMPLOYEE
        Ctrl->>DB: Cập nhật Candidate -> HIRED & tự động đóng Tin tuyển dụng nếu đủ chỉ tiêu
        DB-->>Ctrl: Xác nhận hoàn tất giao dịch tạo nhân sự
        Ctrl->>Mail: Gửi email chào mừng kèm Username & Mật khẩu đăng nhập ESS
        Mail-->>Ctrl: Xác nhận gửi email thành công
        Ctrl-->>UI: Phản hồi tiếp nhận thành công
        UI->>UI: Thông báo đã tạo Hồ sơ Nhân viên, Hợp đồng & Tài khoản
    else Thiếu hồ sơ Pre-Onboarding hoặc chưa ACCEPTED
        Ctrl-->>UI: Trả về thông báo lỗi chưa đủ điều kiện tiếp nhận
        UI->>UI: Hiển thị cảnh báo lỗi trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Admin kiểm tra hồ sơ ứng viên đã khai báo Pre-Onboarding và bấm duyệt tiếp nhận.
- **Xử lý nghiệp vụ:** Thực thi Transaction đồng bộ tạo Employee, Hợp đồng, Lịch sử công tác, Tài khoản `EMPLOYEE` (`mustChangePassword = true`) và đóng tin tuyển dụng nếu đủ chỉ tiêu (Checklist Onboarding được khởi tạo khi mở màn hình Quản lý Hội nhập).
- **Kết thúc:** Nhân sự mới được cấp tài khoản và nhận email chào mừng.


## 8. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ONB-01
---

### 8.1. Sơ đồ Tuần tự cho UC-ONB-01-01: Xem hồ sơ ứng viên tự kê khai
> **Mục tiêu ca sử dụng:** Kiểm tra các thông tin cá nhân, CCCD 12 số, số tài khoản ngân hàng, mã số thuế và liên hệ khẩn cấp do ứng viên trúng tuyển tự kê khai qua Magic Link Offer.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Pre-Onboarding Hub.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Duyệt Pre-Onboarding
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Offer & PreOnboarding

    User->>UI: Truy cập màn hình Pre-Onboarding Hub
    UI->>Ctrl: Yêu cầu tải danh sách các Offer đã ACCEPTED kèm hồ sơ Pre-Onboarding
    Ctrl->>DB: Truy vấn JobOffer (ACCEPTED) liên kết Candidate & PreOnboardingProfile
    DB-->>Ctrl: Trả về danh sách hồ sơ tự kê khai trước ngày nhận việc
    Ctrl-->>UI: Phản hồi danh sách hồ sơ kèm trạng thái đối soát
    UI->>UI: Hiển thị bảng hồ sơ ứng viên chờ tiếp nhận
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở màn hình Pre-Onboarding Hub.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy vấn các Offer đã chấp thuận kèm dữ liệu tự kê khai của ứng viên.
- **Kết thúc:** Danh sách ứng viên sẵn sàng để HR kiểm tra và tiếp nhận.

---

### 8.2. Sơ đồ Tuần tự cho UC-ONB-01-02: Đối soát thông tin CCCD 12 số và Tài khoản Ngân hàng
> **Mục tiêu ca sử dụng:** Kiểm tra tính đầy đủ, chính xác của số CCCD 12 chữ số, tài khoản ngân hàng nhận lương, mã số thuế và liên hệ khẩn cấp trước khi duyệt tiếp nhận chính thức.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở ngăn chi tiết Pre-Onboarding của 1 ứng viên.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Duyệt Pre-Onboarding
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Hồ sơ Tự kê khai

    User->>UI: Nhấp chọn hồ sơ ứng viên để mở ngăn kiểm tra chi tiết
    UI->>Ctrl: Lấy thông tin PreOnboardingProfile và JobOffer tương ứng
    Ctrl->>DB: Truy vấn CCCD, Ngân hàng, Ngày sinh, Địa chỉ & Liên hệ khẩn cấp
    DB-->>Ctrl: Trả về hồ sơ chi tiết của ứng viên
    Ctrl-->>UI: Hiển thị đầy đủ dữ liệu kê khai để HR đối chiếu
    UI->>UI: Kiểm tra trực quan các trường định danh & tài chính
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở hồ sơ kê khai chi tiết của ứng viên trúng tuyển.
- **Xử lý nghiệp vụ:** Hiển thị đầy đủ dữ liệu định danh (CCCD 12 số) và ngân hàng để đối soát trước bước tạo hợp đồng.
- **Kết thúc:** HR xác nhận thông tin khớp với hồ sơ tuyển dụng.

---

### 8.3. Sơ đồ Tuần tự cho UC-ONB-01-03: Phê duyệt 1-chạm: Tự động tạo Nhân viên, Cấp tài khoản và Hợp đồng
> **Mục tiêu ca sử dụng:** Chuyển đổi ứng viên thành nhân viên chính thức (`ONBOARDING`) chỉ bằng 1 thao tác duyệt tiếp nhận, tự động sinh Mã nhân viên, Hợp đồng lao động, Tài khoản ESS và gửi Email thông báo.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "Duyệt tiếp nhận (Accept & Onboard)".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Duyệt Pre-Onboarding
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Nhân sự, HĐ & Tài khoản
    participant Mail as Dịch vụ Email

    User->>UI: Kiểm tra đủ điều kiện và nhấn "Duyệt tiếp nhận (Accept & Onboard)"
    UI->>Ctrl: Gửi lệnh duyệt tiếp nhận nhân sự mới
    Ctrl->>DB: Kiểm tra Offer đang ACCEPTED, chưa có Employee trùng lặp & Tin còn chỉ tiêu
    DB-->>Ctrl: Trả về kết quả kiểm tra điều kiện
    alt Đủ điều kiện chuyển đổi
        Ctrl->>DB: Transaction: Tạo Employee, Contract (theo loại Offer), EmploymentHistory & Account EMPLOYEE
        Ctrl->>DB: Chuyển Candidate -> HIRED & đóng Tin tuyển dụng nếu đủ quota
        DB-->>Ctrl: Xác nhận hoàn tất giao dịch 1-chạm
        Ctrl->>Mail: Gửi email chào mừng kèm tên đăng nhập & mật khẩu khởi tạo
        Ctrl-->>UI: Thông báo chuyển đổi thành Nhân viên thành công
        UI->>UI: Cập nhật trạng thái Đã tiếp nhận trên Hub
    else Đã được tiếp nhận trước đó hoặc hết chỉ tiêu tuyển
        Ctrl-->>UI: Báo lỗi xung đột hoặc đã hoàn tất tiếp nhận
        UI->>UI: Hiển thị cảnh báo trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên bấm nút duyệt tiếp nhận 1-chạm trên Pre-Onboarding Hub.
- **Xử lý nghiệp vụ:** Hệ thống thực hiện giao dịch nguyên tử tạo đồng thời Employee, Hợp đồng, Lịch sử công tác và Tài khoản ESS, đồng thời gửi email thông tin đăng nhập.
- **Kết thúc:** Ứng viên chính thức gia nhập công ty không cần nhập lại tay.

---

### 8.4. Sơ đồ Tuần tự cho UC-ONB-01-04: Cập nhật / Hiệu chỉnh thông tin hồ sơ Pre-Onboarding
> **Mục tiêu ca sử dụng:** Cho phép HR chỉnh sửa bổ sung các trường thông tin kê khai sai sót hoặc cập nhật ngày nhận việc chính thức trước khi bấm Duyệt tiếp nhận.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Sửa thông tin Pre-Onboarding và bấm Lưu trước khi tiếp nhận.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Duyệt Pre-Onboarding
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Hồ sơ Tự kê khai

    User->>UI: Chọn hồ sơ Pre-Onboarding cần bổ sung / điều chỉnh thông tin
    UI->>UI: Mở biểu mẫu chỉnh sửa các trường định danh / ngân hàng / liên hệ
    User->>UI: Cập nhật giá trị đúng (CCCD 12 số, STK...) và nhấn Lưu thay đổi
    UI->>Ctrl: Gửi thông tin hiệu chỉnh PreOnboardingProfile
    Ctrl->>Ctrl: Kiểm tra định dạng CCCD 12 số, STK ngân hàng & ngày sinh hợp lệ
    alt Dữ liệu cập nhật hợp lệ
        Ctrl->>DB: Cập nhật bản ghi PreOnboardingProfile vào CSDL
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Báo cập nhật thông tin Pre-Onboarding thành công
        UI->>UI: Làm mới dữ liệu sẵn sàng cho bước Duyệt tiếp nhận
    else Dữ liệu sai định dạng bắt buộc
        Ctrl-->>UI: Báo lỗi định dạng CCCD hoặc thiếu thông tin
        UI->>UI: Giữ nguyên biểu mẫu và hiển thị hướng dẫn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** HR chỉnh sửa trực tiếp các sai sót trong hồ sơ ứng viên tự kê khai trước khi duyệt tiếp nhận.
- **Xử lý nghiệp vụ:** Kiểm tra định dạng CCCD 12 số và trường tài chính rồi cập nhật vào `PreOnboardingProfile`.
- **Kết thúc:** Hồ sơ được chuẩn hóa trước khi sinh Hợp đồng lao động.

---


## 9. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ONB-02
---

### 9.1. Sơ đồ Tuần tự cho UC-ONB-02-01: Giám sát tiến độ hội nhập qua 4 nhóm liên phòng ban
> **Mục tiêu ca sử dụng:** Theo dõi tiến độ hoàn thành checklist hội nhập của nhân sự mới (tự động khởi tạo checklist lần đầu khi mở màn hình nếu chưa có) và kiểm tra cảnh báo quá hạn **7 ngày lịch** thiếu hồ sơ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn nhân sự mới trên bảng theo dõi Hội nhập (`OnboardingMgmt`).

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Checklist Hội nhập
    participant Ctrl as Bộ điều khiển Hội nhập
    participant DB as CSDL Checklist Hội nhập

    User->>UI: Chọn nhân sự mới cần giám sát tiến độ hội nhập
    UI->>Ctrl: Yêu cầu tải danh sách hạng mục và tiến độ hội nhập
    Ctrl->>DB: Truy vấn checklist theo 4 nhóm (Hồ sơ nhân sự, IT, Hành chính, Đào tạo)
    opt Chưa có Checklist Onboarding
        Ctrl->>DB: Tự động khởi tạo danh sách đầu việc hội nhập chuẩn
    end
    DB-->>Ctrl: Trả về danh sách đầu việc, trạng thái và ngày vào làm (joinDate)
    Ctrl->>Ctrl: Tính tỷ lệ hoàn thành (%) và đếm số ngày lịch từ joinDate (> 7 ngày lịch)
    opt Chưa hoàn tất hồ sơ bắt buộc quá 7 ngày lịch
        Ctrl->>Ctrl: Gắn cờ cảnh báo Tạm giữ chi trả lương kỳ tới
    end
    Ctrl-->>UI: Phản hồi chi tiết tiến độ hội nhập
    UI->>UI: Hiển thị thanh tiến độ, checklist 4 nhóm và cảnh báo (nếu có)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn hồ sơ hội nhập của nhân viên mới.
- **Xử lý nghiệp vụ:** Bộ điều khiển khởi tạo (nếu chưa có) và tổng hợp checklist thuộc 4 nhóm phòng ban, đồng thời kiểm tra ngưỡng cảnh báo chậm hồ sơ quá 7 ngày lịch.
- **Kết thúc:** Giao diện hiển thị phần trăm hoàn tất và các hạng mục còn tồn đọng.

---

### 9.2. Sơ đồ Tuần tự cho UC-ONB-02-02: Đánh dấu hoàn thành các hạng mục nhận việc & BOD Override
> **Mục tiêu ca sử dụng:** Cập nhật trạng thái hoàn tất từng đầu việc hội nhập trên `OnboardingMgmt` hoặc thực hiện ngoại lệ mở khóa giữ lương (`BOD Override` từ màn hình Bảng lương/Hội nhập) khi nhân sự quá hạn 7 ngày lịch bổ sung hồ sơ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Tích chọn hoàn thành hạng mục hoặc nhấn "Mở khóa giữ lương (BOD Override)".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hội nhập / Bảng lương
    participant Ctrl as Bộ điều khiển Hội nhập & Lương
    participant DB as CSDL Checklist & Hồ sơ

    User->>UI: Chọn thao tác (Đánh dấu hoàn thành hạng mục hoặc BOD Override mở khóa giữ lương)
    UI->>Ctrl: Gửi yêu cầu cập nhật trạng thái hội nhập
    alt Đánh dấu hoàn thành hạng mục
        Ctrl->>DB: Cập nhật trạng thái hạng mục OnboardingTask thành Hoàn tất
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl->>Ctrl: Tính lại tỷ lệ hoàn thành tổng thể
        Ctrl-->>UI: Phản hồi cập nhật hạng mục thành công
        UI->>UI: Cập nhật tiến độ mới lên màn hình
    else Thực hiện BOD Override (Mở khóa giữ lương từ Bảng lương)
        Ctrl->>DB: Ghi nhận cờ ngoại lệ bodPaymentOverride và lý do mở khóa của Ban Giám đốc
        DB-->>Ctrl: Xác nhận mở khóa giữ lương thành công
        Ctrl-->>UI: Thông báo đã gỡ trạng thái tạm giữ lương
        UI->>UI: Hiển thị trạng thái cho phép tính và chi trả lương kỳ tới
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên cập nhật tiến độ đầu việc hoặc xử lý trường hợp bị tạm giữ lương do thiếu hồ sơ quá 7 ngày lịch.
- **Xử lý nghiệp vụ:** Hệ thống cập nhật trạng thái checklist hoặc ghi nhận phê duyệt ngoại lệ `BOD Override` từ Ban Giám đốc để giải phóng chi trả lương.
- **Kết thúc:** Trạng thái hội nhập và quyền chi trả lương được cập nhật tức thì.

---

### 9.3. Sơ đồ Tuần tự cho UC-ONB-02-03: Đánh giá kết thúc Thử việc (Chuyển sang Phân hệ Hợp đồng `Contracts`)
> **Mục tiêu ca sử dụng:** Chốt kết quả đánh giá cuối kỳ thử việc (`PASSED` / `FAILED`) ngay tại phân hệ **Hợp đồng lao động (`Contracts`)**: sẵn sàng ký HĐ chính thức nếu Đạt, hoặc kiểm tra thu hồi sạch tài sản (`activeAssetsCount == 0`) rồi thanh lý hợp đồng `TERMINATED`, chuyển `Employee -> RESIGNED` và khóa tài khoản nếu Không đạt.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn "Đánh giá Thử việc (PASSED / FAILED)" trên màn hình Hợp đồng lao động.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hợp đồng Lao động
    participant Ctrl as Bộ điều khiển Hợp đồng
    participant DB as CSDL Nhân sự, HĐ, Tài sản & Tài khoản

    User->>UI: Mở hợp đồng thử việc và chọn kết quả đánh giá (PASSED / FAILED) kèm nhận xét
    UI->>Ctrl: Gửi kết quả đánh giá kết thúc thử việc
    Ctrl->>DB: Kiểm tra hợp đồng hiện hành và đếm số tài sản nhân viên đang giữ (activeAssetsCount)
    DB-->>Ctrl: Trả về thông tin hợp đồng và tình trạng tài sản
    alt Kết quả Đạt (PASSED)
        Ctrl->>DB: Ghi nhận kết quả Đạt thử việc & lưu Audit Log
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Thông báo Đạt thử việc (sẵn sàng chuyển ký hợp đồng chính thức)
        UI->>UI: Hiển thị trạng thái Đạt trên hồ sơ hợp đồng
    else Kết quả Không đạt (FAILED)
        alt Còn giữ tài sản công ty (activeAssetsCount > 0)
            Ctrl-->>UI: CHẶN THAO TÁC: Yêu cầu thu hồi hết tài sản trước khi kết thúc thử việc FAILED
            UI->>UI: Hiển thị cảnh báo nợ tài sản cần bàn giao
        else Đã thu hồi sạch tài sản (activeAssetsCount = 0)
            Ctrl->>DB: Transaction: Đóng HĐ -> TERMINATED, chuyển Employee -> RESIGNED & khóa Tài khoản
            DB-->>Ctrl: Xác nhận hoàn tất giao dịch xử lý Không đạt
            Ctrl-->>UI: Thông báo đã chốt Không đạt, chấm dứt hợp đồng và khóa tài khoản
            UI->>UI: Cập nhật trạng thái nhân sự thành Đã nghỉ việc
        end
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên nhập kết quả đánh giá thử việc tại phân hệ Hợp đồng lao động.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu kết quả là `FAILED`, hệ thống bắt buộc kiểm tra đã trả hết tài sản (`activeAssetsCount = 0`) trước khi thanh lý hợp đồng, chuyển nhân sự sang `RESIGNED` và khóa tài khoản.
- **Kết thúc:** Trạng thái nhân sự và hợp đồng phản ánh chính xác quyết định đánh giá.

---


## 10. SƠ ĐỒ TUẦN TỰ PHÂN HỆ CORE-01
---

### 10.1. Sơ đồ Tuần tự cho UC-CORE-01-01: Xem danh sách và Lọc nhân sự đa tiêu chí
> **Mục tiêu ca sử dụng:** Quản lý toàn bộ danh sách nhân viên trong công ty, lọc theo phòng ban, loại hợp đồng và trạng thái công tác (`ACTIVE`, `UNPAID_LEAVE`, `MATERNITY_LEAVE`, `SUSPENDED`, `RESIGNED`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở danh sách Nhân sự.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 360
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Nhân sự & Hợp đồng

    User->>UI: Truy cập danh sách Nhân sự và chọn bộ lọc (Phòng ban / Trạng thái / Từ khóa)
    UI->>Ctrl: Gửi yêu cầu lấy danh sách nhân sự
    Ctrl->>DB: Truy vấn danh sách Employee kèm Phòng ban, Vị trí và Hợp đồng hiện hành
    DB-->>Ctrl: Trả về tập dữ liệu nhân sự
    Ctrl-->>UI: Phản hồi danh sách nhân sự kèm thông số thống kê
    UI->>UI: Hiển thị bảng danh sách nhân sự với huy hiệu trạng thái & bộ lọc
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở danh sách nhân sự công ty.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất nhân sự kèm phòng ban, chức danh và hợp đồng hiệu lực để lọc theo nhiều tiêu chí.
- **Kết thúc:** Danh sách nhân sự hiển thị đầy đủ trên màn hình.

---

### 10.2. Sơ đồ Tuần tự cho UC-CORE-01-02: Xem chi tiết hồ sơ 15 mục chuyên sâu (`EmployeeDetail`)
> **Mục tiêu ca sử dụng:** Nắm bắt trọn vẹn lý lịch 360° của người lao động qua sidebar **15 mục (`navItems`)**, từ Định danh, Hợp đồng, Quá trình công tác, Bằng cấp/Chứng chỉ, Thân nhân, Tài sản đến **#15 Tài khoản & Bảo mật** (nhật ký đăng nhập & khóa/mở tài khoản).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn 1 nhân viên trong danh sách.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 15 mục
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Hồ sơ, Nhật ký & Liên quan

    User->>UI: Nhấp chọn xem chi tiết 1 hồ sơ nhân sự
    UI->>Ctrl: Yêu cầu tải hồ sơ 360° và nhật ký đăng nhập tài khoản
    Ctrl->>DB: Truy vấn Employee kèm 15 nhóm dữ liệu (HĐ, Lịch sử, Bằng cấp, Thân nhân, Tài sản, Quyết định...)
    Ctrl->>DB: Truy vấn nhật ký AuditLog đăng nhập của tài khoản nhân viên
    DB-->>Ctrl: Trả về toàn bộ hồ sơ chi tiết và nhật ký bảo mật
    Ctrl-->>UI: Phản hồi trọn bộ dữ liệu hồ sơ 15 mục
    UI->>UI: Hiển thị sidebar 15 mục điều hướng (chuyển đổi tức thì trên giao diện)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở hồ sơ chi tiết của một nhân sự.
- **Xử lý nghiệp vụ:** Hệ thống tải đầy đủ thông tin từ 15 nhóm dữ liệu chuyên sâu bao gồm cả mục #15 Tài khoản & Bảo mật.
- **Kết thúc:** Hồ sơ 360° hiển thị trọn vẹn phục vụ tra cứu và điều chỉnh.

---

### 10.3. Sơ đồ Tuần tự cho UC-CORE-01-03: Cập nhật thông tin định danh cá nhân (Admin sửa trực tiếp)
> **Mục tiêu ca sử dụng:** Điều chỉnh thông tin định danh (CCCD, email, điện thoại, địa chỉ thường trú/tạm trú, số tài khoản ngân hàng, tệp đính kèm `attachedFiles`) trực tiếp trên hồ sơ nhân sự.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Chỉnh sửa" trên từng mục tại `EmployeeDetail`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 360
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Nhân sự

    User->>UI: Chọn mục thông tin định danh cần sửa và nhấn "Chỉnh sửa"
    UI->>UI: Đổ dữ liệu hiện tại của nhân viên vào biểu mẫu chỉnh sửa
    User->>UI: Hiệu chỉnh CCCD, Email, SĐT, STK ngân hàng hoặc đính kèm tệp và nhấn Lưu
    UI->>Ctrl: Gửi thông tin cập nhật hồ sơ
    Ctrl->>DB: Kiểm tra CCCD và Email không trùng với nhân sự khác trong hệ thống
    DB-->>Ctrl: Kết quả kiểm tra duy nhất
    alt Dữ liệu hợp lệ và không trùng CCCD / Email
        Ctrl->>DB: Cập nhật bản ghi Employee (kèm attachedFiles) & ghi Audit Log
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Báo cập nhật thông tin định danh thành công
        UI->>UI: Làm mới giao diện chi tiết hồ sơ
    else Trùng CCCD hoặc Email đã tồn tại
        Ctrl-->>UI: Báo lỗi trùng số CCCD hoặc Email
        UI->>UI: Giữ nguyên màn hình và hiển thị hướng dẫn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chỉnh sửa thông tin định danh trực tiếp trên hồ sơ chi tiết.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực tính duy nhất của số CCCD và Email rồi lưu thẳng vào bảng `Employee`.
- **Kết thúc:** Thông tin hồ sơ và tệp đính kèm được cập nhật tức thì.

---

### 10.4. Sơ đồ Tuần tự cho UC-CORE-01-04: Quản lý Thông tin Gia đình & Người thân
> **Mục tiêu ca sử dụng:** Ghi nhận thông tin thân nhân (Bố, Mẹ, Vợ/Chồng, Con, liên hệ khẩn cấp `isEmergencyContact`) trong bảng `Relative` phục vụ quản trị nhân sự (bảng lương LLA hiện không áp dụng giảm trừ thuế TNCN).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Thêm người thân" trong hồ sơ nhân sự.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 360
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Người thân (Relative)

    User->>UI: Mở mục Người thân và nhấn "+ Thêm người thân"
    UI->>UI: Hiển thị form nhập liệu thông tin người thân
    User->>UI: Nhập Họ tên, Mối quan hệ, SĐT, Nghề nghiệp, cờ Liên hệ khẩn cấp và nhấn Lưu
    UI->>Ctrl: Chuyển tiếp thông tin người thân
    Ctrl->>Ctrl: Kiểm tra Họ tên và Mối quan hệ đầy đủ
    alt Dữ liệu hợp lệ
        Ctrl->>DB: Lưu bản ghi Relative gắn với Employee & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu bản ghi thành công
        Ctrl-->>UI: Phản hồi thêm người thân thành công
        UI->>UI: Cập nhật danh sách thân nhân trên hồ sơ
    else Thiếu thông tin bắt buộc
        Ctrl-->>UI: Trả về thông báo lỗi thiếu họ tên hoặc mối quan hệ
        UI->>UI: Cảnh báo lỗi trên biểu mẫu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thêm thông tin người thân vào hồ sơ nhân viên.
- **Xử lý nghiệp vụ:** Lưu trữ thông tin gia đình và đầu mối liên hệ khẩn cấp trong bảng `Relative`.
- **Kết thúc:** Danh sách thân nhân cập nhật trực tiếp trên hồ sơ.

---

### 10.5. Sơ đồ Tuần tự cho UC-CORE-01-05: Quản lý Bằng cấp và Chứng chỉ chuyên môn
> **Mục tiêu ca sử dụng:** Thêm hoặc xóa trực tiếp thông tin bằng cấp (`Degree`) và chứng chỉ (`Certificate`) trong hồ sơ nhân sự mà không qua quy trình phê duyệt trung gian.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Thêm mới hoặc xóa Bằng cấp / Chứng chỉ tại `EmployeeDetail`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 360
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Bằng cấp & Chứng chỉ

    User->>UI: Chọn Thêm mới hoặc Xóa Bằng cấp / Chứng chỉ trên hồ sơ
    UI->>Ctrl: Gửi yêu cầu lưu mới hoặc xóa bản ghi Degree / Certificate
    Ctrl->>Ctrl: Kiểm tra quyền HR/Admin và thông tin trường, bằng cấp hợp lệ
    alt Thao tác hợp lệ
        Ctrl->>DB: Lưu mới hoặc xóa bản ghi Degree / Certificate trực tiếp trong CSDL & ghi Audit Log
        DB-->>Ctrl: Xác nhận hoàn tất cập nhật
        Ctrl-->>UI: Phản hồi cập nhật danh mục bằng cấp / chứng chỉ thành công
        UI->>UI: Làm mới danh sách hiển thị trên mục Học vấn
    else Thiếu thông tin bắt buộc hoặc không đủ quyền
        Ctrl-->>UI: Trả về thông báo lỗi dữ liệu
        UI->>UI: Hiển thị cảnh báo trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thêm mới hoặc xóa bằng cấp/chứng chỉ trên hồ sơ nhân sự.
- **Xử lý nghiệp vụ:** Thao tác cập nhật trực tiếp vào CSDL và ghi nhật ký kiểm toán (không cần bước phê duyệt hay gửi email).
- **Kết thúc:** Thông tin học vấn chuyên môn được lưu trữ đầy đủ.

---

### 10.6. Sơ đồ Tuần tự cho UC-CORE-01-06: Cập nhật Trạng thái làm việc & Khóa/Mở khóa Tài khoản
> **Mục tiêu ca sử dụng:** Chuyển đổi trạng thái công tác của nhân sự (`ACTIVE`, `UNPAID_LEAVE`, `MATERNITY_LEAVE`, `SUSPENDED`, `RESIGNED`) và khóa/mở khóa tài khoản đăng nhập tại mục #15 mà vẫn bảo toàn 100% lịch sử.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Đổi trạng thái làm việc hoặc bấm Khóa/Mở khóa tài khoản ở mục #15.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hồ sơ Nhân sự 360
    participant Ctrl as Bộ điều khiển Nhân sự Core
    participant DB as CSDL Nhân sự & Tài khoản

    User->>UI: Chọn đổi Trạng thái công tác hoặc nhấn Khóa / Mở khóa tài khoản ở mục #15
    UI->>UI: Hiển thị hộp thoại xác nhận thay đổi trạng thái
    User->>UI: Xác nhận thực hiện hành động
    UI->>Ctrl: Gửi yêu cầu cập nhật Employee.status hoặc Account.isActive
    Ctrl->>DB: Kiểm tra sự tồn tại của hồ sơ / tài khoản và quyền thao tác
    DB-->>Ctrl: Trả về dữ liệu hiện tại
    alt Đủ điều kiện cập nhật
        Ctrl->>DB: Lưu trạng thái công tác mới (UNPAID_LEAVE / MATERNITY_LEAVE / SUSPENDED / RESIGNED) hoặc đảo isActive & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu trạng thái mới
        Ctrl-->>UI: Thông báo cập nhật thành công
        UI->>UI: Cập nhật huy hiệu trạng thái công tác / tài khoản
    else Lỗi quyền hạn hoặc bản ghi không tồn tại
        Ctrl-->>UI: Trả về thông báo lỗi thao tác
        UI->>UI: Giữ nguyên trạng thái cũ
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chuyển trạng thái làm việc hoặc khóa/mở tài khoản nhân sự.
- **Xử lý nghiệp vụ:** Hỗ trợ đầy đủ các trạng thái nhân sự đặc thù (nghỉ không lương, thai sản, tạm đình chỉ, thôi việc) và đóng/mở quyền đăng nhập.
- **Kết thúc:** Trạng thái hồ sơ và quyền truy cập cập nhật tức thì.

---

### 10.7. Sơ đồ Tuần tự cho UC-CORE-01-07: Nhập hàng loạt hồ sơ nhân sự từ tệp Excel
> **Mục tiêu ca sử dụng:** Cho phép Quản trị viên / Nhân sự nhập hàng loạt hồ sơ nhân viên từ tệp Excel chuẩn hóa, kiểm tra trùng lặp mã nhân viên/email/CCCD và đối chiếu danh mục phòng ban, vị trí chức danh trước khi lưu.  
> **Tác nhân tương tác:** Quản trị viên / Nhân sự (Admin / HR). | **Sự kiện kích hoạt:** Chọn tệp Excel nhân sự và nhấn "Nhập dữ liệu".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên / Nhân sự
    participant UI as Giao diện Danh sách Nhân sự
    participant Ctrl as Bộ điều khiển Hồ sơ Nhân sự
    participant DB as CSDL Nhân sự & Tổ chức

    User->>UI: Chọn tệp Excel danh sách nhân sự và nhấn "Nhập hàng loạt"
    UI->>Ctrl: Gửi danh sách dòng dữ liệu hồ sơ nhân sự cần nhập
    Ctrl->>DB: Đối chiếu mã Phòng ban, Vị trí chức danh & quét trùng Mã NV / Email / CCCD
    DB-->>Ctrl: Trả về danh mục hợp lệ và các khóa đã tồn tại
    alt Dữ liệu hợp lệ và không trùng lặp định danh
        Ctrl->>DB: Lưu hàng loạt hồ sơ nhân sự mới & ghi Nhật ký kiểm toán
        DB-->>Ctrl: Xác nhận số lượng hồ sơ đã khởi tạo thành công
        Ctrl-->>UI: Phản hồi kết quả nhập hàng loạt (số bản ghi thành công)
        UI->>UI: Đóng hộp thoại và làm mới danh sách nhân sự
    else Có dòng thiếu thông tin bắt buộc, sai mã phòng ban hoặc trùng định danh
        Ctrl-->>UI: Trả về báo cáo chi tiết từng dòng dữ liệu không hợp lệ
        UI->>UI: Hiển thị danh sách dòng lỗi để người dùng hiệu chỉnh lại tệp Excel
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên / Nhân sự tải lên tệp Excel danh sách nhân viên.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực cấu trúc dữ liệu, đối chiếu phòng ban/chức danh và chống trùng lặp mã nhân viên, email, CCCD trước khi lưu hàng loạt.
- **Kết thúc:** Danh sách nhân sự mới được cập nhật đồng bộ kèm báo cáo chi tiết nếu có dòng lỗi.

---


## 11. SƠ ĐỒ TUẦN TỰ PHÂN HỆ CORE-02
---

### 11.1. Sơ đồ Tuần tự cho UC-CORE-02-01: Xem danh mục văn bản quyết định
> **Mục tiêu ca sử dụng:** Tra cứu toàn bộ các văn bản quyết định nhân sự đã ban hành (`DRAFT`, `PENDING`, `APPROVED`, `CANCELLED`) kèm bộ lọc theo loại quyết định và trạng thái.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập mục Quyết định Nhân sự.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quyết định Nhân sự
    participant Ctrl as Bộ điều khiển Quyết định
    participant DB as CSDL Quyết định Nhân sự

    User->>UI: Truy cập danh mục Quyết định Nhân sự và chọn bộ lọc (Loại / Trạng thái / Từ khóa)
    UI->>Ctrl: Gửi yêu cầu nạp danh sách văn bản quyết định
    Ctrl->>DB: Truy vấn bảng Decision kèm thông tin Nhân viên, Phòng ban & Vị trí liên quan
    DB-->>Ctrl: Trả về tập dữ liệu quyết định
    Ctrl-->>UI: Phản hồi danh sách quyết định kèm số hiệu (QĐ-YYYY/NNN/LLA)
    UI->>UI: Hiển thị bảng văn bản quyết định với huy hiệu trạng thái trực quan
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên truy cập danh mục Quyết định Nhân sự.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất các văn bản quyết định kèm số hiệu, nhân sự liên quan và trạng thái duyệt.
- **Kết thúc:** Danh mục quyết định hiển thị rõ ràng hỗ trợ tra cứu và xử lý.

---

### 11.2. Sơ đồ Tuần tự cho UC-CORE-02-02: Khởi tạo dự thảo Quyết định (7 loại trên UI / 8 enum Backend)
> **Mục tiêu ca sử dụng:** Mọi biến động lương, phụ cấp, chức danh, khen thưởng, kỷ luật hoặc điều chuyển phòng ban phải lập qua Quyết định (7 loại trên giao diện; Backend hỗ trợ 8 giá trị enum gồm cả `RECRUITMENT`), tự sinh số hiệu `QĐ-YYYY/NNN/LLA` ngay khi tạo, kiểm tra định biên phòng ban đích đối với `TRANSFER`/`PROMOTION`/`DEMOTION` và kiểm tra báo trước Điều 35 đối với `TERMINATION`/`DISCIPLINE`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "+ Tạo quyết định mới".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quyết định Nhân sự
    participant Ctrl as Bộ điều khiển Quyết định
    participant DB as CSDL Quyết định & Định biên

    User->>UI: Mở biểu mẫu tạo Quyết định (chọn loại & trạng thái lưu DRAFT hoặc PENDING)
    UI->>UI: Hiển thị các trường tương ứng (Lương mới, Phòng ban/Chức danh mới, Ngày hiệu lực, Lý do)
    User->>UI: Nhập thông tin và nhấn Lưu Quyết định
    UI->>Ctrl: Gửi gói dữ liệu dự thảo Quyết định
    Ctrl->>DB: Kiểm tra hồ sơ nhân viên & loại quyết định
    opt Loại TRANSFER / PROMOTION / DEMOTION có đổi phòng ban đích
        Ctrl->>DB: Kiểm tra chỉ tiêu định biên (quota) phòng ban tiếp nhận
        DB-->>Ctrl: Trả về số nhân sự hiện có và định biên tối đa
    end
    opt Loại TERMINATION / DISCIPLINE
        Ctrl->>Ctrl: Kiểm tra điều kiện thời hạn báo trước theo Điều 35 BLLĐ
    end
    alt Dữ liệu hợp lệ, không vượt định biên và đạt điều kiện báo trước
        Ctrl->>DB: Tự sinh số hiệu QĐ-YYYY/NNN/LLA & lưu Decision (DRAFT hoặc PENDING)
        DB-->>Ctrl: Xác nhận lưu bản ghi thành công
        Ctrl-->>UI: Phản hồi tạo quyết định thành công kèm số hiệu văn bản
        UI->>UI: Thông báo thành công và hiển thị trong danh sách
    else Phòng ban tiếp nhận hết định biên hoặc vi phạm quy tắc nghiệp vụ
        Ctrl-->>UI: Trả về thông báo lỗi nghiệp vụ chi tiết
        UI->>UI: Cảnh báo lỗi trên giao diện để người dùng điều chỉnh
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên khởi tạo dự thảo quyết định thay vì sửa trực tiếp lương hay phòng ban trên hồ sơ.
- **Xử lý nghiệp vụ:** Hệ thống tự động sinh số hiệu `QĐ-YYYY/NNN/LLA` ngay khi lưu `DRAFT`/`PENDING`, kiểm tra định biên phòng ban đích (`TRANSFER`, `PROMOTION`, `DEMOTION`) và báo trước Điều 35 (`TERMINATION`, `DISCIPLINE`).
- **Kết thúc:** Dự thảo quyết định được lưu kèm số hiệu văn bản duy nhất.

---

### 11.3. Sơ đồ Tuần tự cho UC-CORE-02-03 & 02-04 & 02-05: Phê duyệt / Thu hồi Quyết định (`CANCELLED`) & Đồng bộ Hồ sơ - Phụ lục - Offboarding
> **Mục tiêu ca sử dụng:** Thực thi giao dịch nguyên tử khi duyệt quyết định (`APPROVED`: cập nhật Lương/Phòng ban/Chức danh, ghi Lịch sử công tác, tự động sinh Phụ lục HĐLĐ hoặc ghi `resignationDate` và khởi tạo 13 đầu việc Offboarding nếu `TERMINATION` / `DISCIPLINE Sa thải`), hoặc Thu hồi (`CANCELLED`) để hoàn tác nguyên trạng khi chưa hoàn tất thôi việc.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "Phê duyệt" hoặc "Thu hồi quyết định".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quyết định Nhân sự
    participant Ctrl as Bộ điều khiển Quyết định
    participant DB as CSDL Nhân sự, HĐ & Offboarding

    User->>UI: Chọn quyết định và nhấn Phê duyệt hoặc Thu hồi (Revoke)
    UI->>Ctrl: Gửi yêu cầu xử lý quyết định
    Ctrl->>DB: Truy xuất chi tiết quyết định và hồ sơ nhân viên
    DB-->>Ctrl: Trả về trạng thái quyết định và thông số gốc
    alt Thực hiện Phê duyệt quyết định (DRAFT / PENDING -> APPROVED)
        Ctrl->>DB: Bắt đầu giao dịch nguyên tử (Atomic Transaction)
        Ctrl->>DB: Chuyển trạng thái -> APPROVED
        Ctrl->>DB: Cập nhật Lương, Phòng ban hoặc Chức danh mới vào Hồ sơ nhân viên
        Ctrl->>DB: Ghi nhận biến động vào Lịch sử công tác (EmploymentHistory)
        opt Quyết định làm thay đổi lương hoặc chức danh/đơn vị
            Ctrl->>DB: Tự động sinh Phụ lục Hợp đồng lao động (ContractAppendix)
        end
        opt Quyết định TERMINATION hoặc DISCIPLINE (Sa thải)
            Ctrl->>DB: Ghi nhận resignationDate & tự động tạo 13 đầu việc Offboarding
        end
        DB-->>Ctrl: Xác nhận hoàn tất toàn bộ giao dịch
        Ctrl-->>UI: Phản hồi phê duyệt và đồng bộ thành công
        UI->>UI: Cập nhật trạng thái Đã duyệt
    else Thực hiện Thu hồi quyết định (APPROVED -> CANCELLED)
        Ctrl->>DB: Kiểm tra nhân sự chưa hoàn tất chốt Offboarding
        Ctrl->>DB: Khôi phục Lương, Hợp đồng, Phòng ban, Chức danh cũ & gỡ Lịch sử / Phụ lục phát sinh
        Ctrl->>DB: Chuyển trạng thái quyết định sang CANCELLED kèm lý do
        DB-->>Ctrl: Xác nhận hoàn tác nguyên trạng thành công
        Ctrl-->>UI: Phản hồi thu hồi thành công
        UI->>UI: Cập nhật trạng thái Đã thu hồi (CANCELLED) trên màn hình
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thực hiện phê duyệt hoặc thu hồi một quyết định nhân sự.
- **Xử lý nghiệp vụ:** Khi phê duyệt, hệ thống chạy giao dịch nguyên tử đồng bộ hồ sơ nhân viên, lịch sử công tác, phụ lục hợp đồng và tự động khởi tạo 13 tác vụ Offboarding (nếu chấm dứt/sa thải). Khi thu hồi (`CANCELLED`), hệ thống kiểm tra chưa chốt Offboarding rồi hoàn tác nguyên trạng trước đó.
- **Kết thúc:** Dữ liệu hồ sơ và hợp đồng luôn nhất quán tuyệt đối.

---


## 12. SƠ ĐỒ TUẦN TỰ PHÂN HỆ CORE-03
---

### 12.1. Sơ đồ Tuần tự cho UC-CORE-03-01: Xem danh sách hợp đồng (Có kiểm soát Anti-IDOR)
> **Mục tiêu ca sử dụng:** Theo dõi danh sách hợp đồng lao động với cơ chế bảo mật chống xem trộm (Anti-IDOR), chỉ cho phép nhân viên xem hợp đồng của chính mình nếu truy cập cá nhân.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập phân hệ Hợp đồng lao động.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hợp đồng Lao động
    participant Ctrl as Bộ điều khiển Hợp đồng
    participant DB as CSDL Hợp đồng và Phụ lục

    User->>UI: Yêu cầu xem danh sách hoặc chi tiết hợp đồng
    UI->>Ctrl: Gửi yêu cầu nạp dữ liệu kèm bộ lọc
    Ctrl->>Ctrl: Kiểm tra phạm vi quyền sở hữu dữ liệu (Anti-IDOR)
    alt Có quyền quản trị hoặc đúng chủ sở hữu hợp đồng
        Ctrl->>DB: Truy vấn danh sách hợp đồng và thông tin nhân sự liên quan
        DB-->>Ctrl: Trả về tập dữ liệu hợp đồng
        Ctrl-->>UI: Phản hồi danh sách hợp đồng
        UI->>UI: Hiển thị bảng hợp đồng trên màn hình
    else Vi phạm quyền truy cập dữ liệu người khác
        Ctrl-->>UI: Từ chối truy xuất dữ liệu trái phép
        UI->>UI: Hiển thị thông báo không có quyền xem hợp đồng này
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng truy cập danh sách hoặc chi tiết hợp đồng.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực quyền truy cập theo cơ chế Anti-IDOR trước khi truy vấn dữ liệu.
- **Kết thúc:** Chỉ các hợp đồng hợp lệ với quyền hạn mới được trả về giao diện.

---

### 12.2. Sơ đồ Tuần tự cho UC-CORE-03-02: Ký mới / Gia hạn / Đánh giá kết quả Thử việc (Tuân thủ BLLĐ 2019)
> **Mục tiêu ca sử dụng:** Thiết lập hợp đồng mới, tái ký hoặc đánh giá thử việc (`PASSED`/`FAILED`), kiểm soát giới hạn thực tập `<= 93` ngày, thử việc `<= 60` ngày (hoặc `30` ngày), Điều 20 BLLĐ (`<= 2` lần HĐ xác định thời hạn liên tiếp), tự đóng hợp đồng `ACTIVE` cũ sang `EXPIRED` khi hợp đồng mới hiệu lực ngay, và kiểm tra thu hồi tài sản trước khi chốt thử việc `FAILED`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Tạo hợp đồng mới", "Gia hạn" hoặc "Đánh giá thử việc".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hợp đồng Lao động
    participant Ctrl as Bộ điều khiển Hợp đồng
    participant DB as CSDL Hợp đồng, Tài sản & Nhân sự

    User->>UI: Nhập thông tin ký mới / gia hạn hợp đồng (hoặc chọn Đánh giá Thử việc PASSED/FAILED)
    UI->>Ctrl: Gửi thông tin xử lý hợp đồng
    Ctrl->>DB: Truy xuất lịch sử hợp đồng cũ & số lượng tài sản đang giữ của nhân viên
    DB-->>Ctrl: Trả về danh sách hợp đồng và tình trạng tài sản
    Ctrl->>Ctrl: Kiểm tra quy tắc BLLĐ (Thực tập <= 93 ngày, Thử việc <= 60/30 ngày, Điều 20 BLLĐ <= 2 lần XĐTH)
    alt Thao tác ký mới / gia hạn hợp lệ
        opt Có hợp đồng ACTIVE cũ và ngày bắt đầu HĐ mới <= hiện tại
            Ctrl->>DB: Tự động chuyển HĐ ACTIVE cũ -> EXPIRED
        end
        Ctrl->>DB: Lưu hợp đồng mới (ACTIVE) & cập nhật trạng thái hợp đồng nhân sự
        DB-->>Ctrl: Xác nhận lưu hợp đồng thành công
        Ctrl-->>UI: Phản hồi ký kết hợp đồng thành công
    else Thao tác đánh giá Thử việc FAILED (không nợ tài sản)
        Ctrl->>DB: Chuyển HĐ -> TERMINATED, chuyển Employee -> RESIGNED & khóa Tài khoản
        Ctrl-->>UI: Phản hồi chốt kết quả không đạt thử việc
    else Vi phạm quy tắc BLLĐ hoặc còn giữ tài sản khi đánh giá FAILED
        Ctrl-->>UI: Trả về cảnh báo vi phạm luật định hoặc còn tài sản chưa thu hồi
        UI->>UI: Yêu cầu điều chỉnh loại hợp đồng, ngày hoặc thu hồi tài sản
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên tạo hợp đồng mới, gia hạn hoặc đánh giá thử việc.
- **Xử lý nghiệp vụ:** Bộ điều khiển kiểm tra trần ngày thực tập (`<= 93`), trần ngày thử việc (`<= 60` hoặc `30`), Điều 20 BLLĐ và kiểm tra sạch nợ tài sản khi kết thúc thử việc `FAILED`.
- **Kết thúc:** Hợp đồng và trạng thái nhân sự luôn tuân thủ luật lao động.

---

### 12.3. Sơ đồ Tuần tự cho UC-CORE-03-03 & 03-04: Quản lý Phụ lục & Cảnh báo Hợp đồng sắp hết hạn (30 ngày)
> **Mục tiêu ca sử dụng:** Theo dõi phụ lục hợp đồng gắn liền hợp đồng gốc và tự động rà soát cảnh báo các hợp đồng sắp hết hạn trong vòng 30 ngày.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Xem chi tiết hợp đồng hoặc mở danh sách cảnh báo hết hạn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hợp đồng Lao động
    participant Ctrl as Bộ điều khiển Hợp đồng
    participant DB as CSDL Hợp đồng và Phụ lục

    User->>UI: Mở tab Phụ lục hoặc bộ lọc Hợp đồng sắp hết hạn (<= 30 ngày)
    UI->>Ctrl: Yêu cầu nạp dữ liệu phụ lục và danh sách cảnh báo hết hạn
    Ctrl->>DB: Truy vấn phụ lục theo hợp đồng gốc và quét ngày hết hạn trong 30 ngày tới
    DB-->>Ctrl: Trả về danh sách phụ lục và hợp đồng sắp đáo hạn
    alt Có hợp đồng sắp hết hạn trong vòng 30 ngày
        Ctrl-->>UI: Phản hồi danh sách kèm nhãn cảnh báo màu cần tái ký/thanh lý
        UI->>UI: Hiển thị phụ lục và danh sách hợp đồng cần xử lý gấp
    else Không có hợp đồng sắp hết hạn
        Ctrl-->>UI: Phản hồi danh sách phụ lục và trạng thái an toàn
        UI->>UI: Hiển thị phụ lục và thông báo chưa có hợp đồng sắp đáo hạn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên kiểm tra phụ lục hoặc theo dõi hạn hợp đồng.
- **Xử lý nghiệp vụ:** Hệ thống quét mốc thời gian 30 ngày trước ngày hết hạn hợp đồng để cảnh báo chủ động.
- **Kết thúc:** Hiển thị đầy đủ danh sách phụ lục và cảnh báo đáo hạn.

---

### 12.4. Sơ đồ Tuần tự cho UC-CORE-03-05: Thanh lý / Chấm dứt hoặc Xóa hợp đồng lao động
> **Mục tiêu ca sử dụng:** Chấm dứt hiệu lực hợp đồng bằng cách cập nhật `TERMINATED` (bảo toàn lịch sử phiếu lương cũ), đồng thời chỉ cho phép xóa bản ghi nhập nhầm chưa phát sinh bảng lương khi không ở trạng thái `ACTIVE`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Chấm dứt hợp đồng" hoặc "Xóa hợp đồng".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Hợp đồng Lao động
    participant Ctrl as Bộ điều khiển Hợp đồng
    participant DB as CSDL Hợp đồng và Bảng lương

    User->>UI: Chọn hợp đồng và nhấn Chấm dứt (TERMINATED) hoặc Xóa bản ghi nhập nhầm
    UI->>UI: Yêu cầu xác nhận thao tác
    User->>UI: Xác nhận thực hiện
    UI->>Ctrl: Gửi yêu cầu chấm dứt hoặc xóa hợp đồng
    Ctrl->>DB: Kiểm tra trạng thái hợp đồng & phiếu lương liên quan
    DB-->>Ctrl: Trả về trạng thái hợp đồng và dữ liệu tham chiếu lương
    alt Chấm dứt hợp đồng đang ACTIVE
        Ctrl->>DB: Chuyển trạng thái -> TERMINATED (giữ nguyên bản ghi phục vụ đối soát lương)
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Thông báo chấm dứt hợp đồng thành công
    else Xóa hợp đồng không ACTIVE & chưa phát sinh phiếu lương
        Ctrl->>DB: Xóa bản ghi hợp đồng khỏi CSDL & ghi Audit Log
        Ctrl-->>UI: Thông báo xóa hợp đồng thành công
    else Đã chấm dứt trước đó hoặc đang có phiếu lương ràng buộc
        Ctrl-->>UI: Từ chối thao tác và giải thích lý do bảo toàn dữ liệu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn thanh lý hợp đồng đang có hiệu lực hoặc xóa bản ghi tạo nhầm.
- **Xử lý nghiệp vụ:** Thao tác chấm dứt chuyển sang `TERMINATED` để giữ nguyên dữ liệu lịch sử tính lương; xóa chỉ áp dụng cho bản ghi chưa phát sinh bảng lương và không đang hiệu lực.
- **Kết thúc:** Hợp đồng được thanh lý hoặc dọn dẹp an toàn.

---

## 13. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ATT-01
---

### 13.1. Sơ đồ Tuần tự cho UC-ATT-01-01: Xem ma trận bảng công toàn công ty theo tháng
> **Mục tiêu ca sử dụng:** Theo dõi tình hình đi làm thực tế của toàn bộ nhân viên theo tháng bằng ma trận ký hiệu (`X`, `V`, `P`, `L`, `T`, `S`) hoặc danh sách từng ngày.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Chấm công Tổng hợp.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng Chấm công Tổng hợp
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Dữ liệu Điểm danh

    User->>UI: Chọn Tháng/Năm và chế độ xem (Tổng hợp tháng / Theo ngày)
    UI->>Ctrl: Gửi yêu cầu tải dữ liệu chấm công toàn công ty
    Ctrl->>DB: Truy vấn bảng Attendance theo tháng cùng Ca làm việc & Lịch nghỉ Lễ
    DB-->>Ctrl: Trả về tập bản ghi công từng ngày
    Ctrl->>Ctrl: Quy đổi ký hiệu ma trận (X / V / P / L / T / S) & tổng hợp số công tháng
    Ctrl-->>UI: Phản hồi bảng ma trận công và thống kê chi tiết
    UI->>UI: Hiển thị ma trận bảng công trực quan theo từng ngày trong tháng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn kỳ tháng trên màn hình Chấm công.
- **Xử lý nghiệp vụ:** Hệ thống tổng hợp trạng thái điểm danh từng ngày sang ký hiệu ma trận chuẩn (`X`, `V`, `P`, `L`, `T`, `S`).
- **Kết thúc:** Ma trận bảng công toàn công ty hiển thị minh bạch.

---

### 13.2. Sơ đồ Tuần tự cho UC-ATT-01-02: Lọc bảng công theo phòng ban và Trạng thái
> **Mục tiêu ca sử dụng:** Lọc bảng công theo Phòng ban phụ trách, Từ khóa nhân viên hoặc Trạng thái đi muộn/vắng mặt/nghỉ phép.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn Phòng ban, Trạng thái hoặc nhập Từ khóa tìm kiếm.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng Chấm công Tổng hợp

    User->>UI: Chọn bộ lọc Phòng ban, Trạng thái công hoặc nhập Tên / Mã nhân viên
    UI->>UI: Lọc tức thì trên dữ liệu chấm công đã nạp của kỳ đang xem
    alt Có bản ghi phù hợp
        UI->>UI: Cập nhật bảng chấm công và tổng số công theo tập lọc
    else Không có dữ liệu khớp
        UI->>UI: Hiển thị thông báo không tìm thấy bản ghi phù hợp
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng chọn tiêu chí lọc trên màn hình Chấm công.
- **Xử lý nghiệp vụ:** Giao diện lọc chính xác theo phòng ban, từ khóa nhân sự và trạng thái chuyên cần.
- **Kết thúc:** Kết quả lọc hiển thị ngay trên ma trận hoặc bảng ngày.

---

### 13.3. Sơ đồ Tuần tự cho UC-ATT-01-03: Đồng bộ tháng, Import máy chấm công & Hiệu chỉnh công tay
> **Mục tiêu ca sử dụng:** Quy đổi log quẹt thẻ từ file máy chấm công (`.xlsx/.xls/.csv` theo múi giờ UTC+7, hỗ trợ ca đêm), đồng bộ công toàn tháng và cho phép HR hiệu chỉnh trực tiếp từng ô công tay (kiểm tra khóa kỳ lương & ghi Audit Log).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Import máy chấm công", "Đồng bộ tháng" hoặc nhấp ô công để sửa tay.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng Chấm công Tổng hợp
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Chấm công, Ca & Kỳ lương

    User->>UI: Thực hiện Import log (.xlsx/.xls/.csv), Đồng bộ tháng hoặc Chỉnh ô công tay
    UI->>Ctrl: Gửi yêu cầu xử lý dữ liệu chấm công tháng chọn
    Ctrl->>DB: Kiểm tra trạng thái khóa sổ kỳ lương tháng đó
    DB-->>Ctrl: Trả về trạng thái kỳ lương
    alt Kỳ lương chưa bị khóa (chưa LOCKED)
        alt Import máy chấm công
            Ctrl->>Ctrl: Chuẩn hóa giờ quẹt theo múi giờ UTC+7 & ghép ca (hỗ trợ ca đêm)
            Ctrl->>DB: Bỏ qua ngày RESIGNED / HOLIDAY / ON_LEAVE cả ngày & cập nhật ngày công thực tế
        else Đồng bộ tháng
            Ctrl->>DB: Tổng hợp công chuẩn, đơn nghỉ phép đã duyệt & ngày nghỉ Lễ trong tháng
        else Chỉnh sửa ô công tay
            Ctrl->>DB: Cập nhật checkIn/checkOut, workingDay, status & ghi Audit Log chi tiết
        end
        DB-->>Ctrl: Xác nhận lưu dữ liệu chấm công thành công
        Ctrl-->>UI: Thông báo cập nhật thành công và làm mới ma trận công
    else Kỳ lương đã khóa sổ (LOCKED)
        Ctrl-->>UI: CHẶN THAO TÁC: Kỳ lương đã khóa không thể thay đổi chấm công
        UI->>UI: Hiển thị cảnh báo cần mở khóa kỳ lương trước
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên import dữ liệu máy chấm công, đồng bộ tháng hoặc chỉnh sửa công trực tiếp.
- **Xử lý nghiệp vụ:** Mọi thao tác thay đổi công đều kiểm tra kỳ lương chưa khóa (`LOCKED`); quá trình import chuẩn hóa múi giờ UTC+7, hỗ trợ ca đêm và không ghi đè ngày nghỉ Lễ, ngày nghỉ phép cả ngày hay nhân sự đã nghỉ việc.
- **Kết thúc:** Bảng chấm công cập nhật chính xác kèm vết kiểm toán.

---

### 13.4. Sơ đồ Tuần tự cho UC-ATT-01-04: Tự động ghi nhận công Nghỉ Lễ theo Điều 112 BLLĐ
> **Mục tiêu ca sử dụng:** Tự động ghi nhận `1.0` công hưởng nguyên lương (`HOLIDAY`) cho ngày nghỉ Lễ đã khai báo khi chạy quét công ngày hoặc đồng bộ tháng, đồng thời bảo vệ khỏi ghi đè khi import log chấm công.  
> **Tác nhân tương tác:** Quản trị viên (Admin) / Hệ thống. | **Sự kiện kích hoạt:** Chạy Đồng bộ tháng, Quét công ngày hoặc Import máy chấm công.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Hệ thống
    participant UI as Bảng Chấm công Tổng hợp
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Chấm công & Lịch Lễ

    User->>UI: Kích hoạt Đồng bộ tháng / Quét công ngày (hoặc Import log)
    UI->>Ctrl: Gửi yêu cầu quét và tính công theo ngày
    Ctrl->>DB: Truy vấn danh mục Holiday trong tháng & danh sách nhân sự (loại trừ RESIGNED)
    DB-->>Ctrl: Trả về danh sách ngày nghỉ Lễ hiệu lực
    loop Với từng ngày làm việc của nhân sự đang làm việc
        alt Trùng ngày nghỉ Lễ (Holiday)
            Ctrl->>DB: Ghi nhận status = HOLIDAY, workingDay = 1.0 (và bỏ qua ghi đè khi import log)
        else Ngày bình thường
            Ctrl->>DB: Tính công theo log quẹt thẻ / ca làm việc / đơn nghỉ phép
        end
    end
    Ctrl-->>UI: Phản hồi kết quả cập nhật công ngày Lễ (1.0 công)
    UI->>UI: Hiển thị ký hiệu Nghỉ Lễ (L) trên ma trận bảng công
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Chạy quét công ngày hoặc đồng bộ công tháng.
- **Xử lý nghiệp vụ:** Đối chiếu từng ngày với bảng `Holiday` để ghi nhận `1.0` công hưởng nguyên lương (trừ nhân sự đã `RESIGNED`) và giữ nguyên khi import log.
- **Kết thúc:** Quyền lợi ngày Lễ theo Điều 112 BLLĐ được tự động bảo đảm.

---

### 13.5. Sơ đồ Tuần tự cho UC-ATT-01-05: Xuất dữ liệu bảng chấm công sang file CSV
> **Mục tiêu ca sử dụng:** Kết xuất trực tiếp dữ liệu bảng công chi tiết ngày (`Bang_Cong_Ngay_*.csv`) hoặc tổng hợp công tháng (`Tong_Hop_Cong_Thang_*.csv`) ngay trên giao diện client.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "Xuất CSV" trên màn hình Chấm công.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Bảng Chấm công Tổng hợp

    User->>UI: Chọn tab Theo ngày / Tổng hợp tháng và nhấn "Xuất CSV"
    UI->>UI: Kiểm tra tập dữ liệu chấm công đang hiển thị có bản ghi không
    alt Có dữ liệu để xuất
        UI->>UI: Đóng gói dữ liệu bảng sang định dạng CSV kèm mã UTF-8 tiếng Việt
        UI->>UI: Tải xuống tệp Bang_Cong_Ngay_*.csv hoặc Tong_Hop_Cong_Thang_*.csv
    else Bảng dữ liệu đang trống
        UI->>UI: Hiển thị thông báo không có dữ liệu chấm công để xuất
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên nhấn nút Xuất CSV trên bảng chấm công.
- **Xử lý nghiệp vụ:** Trình duyệt tạo trực tiếp tệp CSV từ dữ liệu đang lọc và kích hoạt tải xuống.
- **Kết thúc:** Tệp CSV chấm công sẵn sàng phục vụ đối soát và lưu trữ.


## 14. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ATT-02
---

### 14.1. Sơ đồ Tuần tự cho UC-ATT-02-01: Xem danh sách đơn giải trình chấm công
> **Mục tiêu ca sử dụng:** Quản lý/HR xem tập trung các đơn giải trình quên chấm công, xin phép đi muộn hoặc về sớm của nhân viên kèm bộ lọc trạng thái.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Giải trình Chấm công.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Điều chỉnh Công
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Đơn Giải trình

    User->>UI: Truy cập màn hình Danh sách Đơn Giải trình Chấm công
    UI->>Ctrl: Yêu cầu tải danh sách đơn giải trình kèm bộ lọc (Trạng thái / Phân loại)
    Ctrl->>DB: Truy vấn bảng AttendanceAdjustment liên kết Nhân viên & Phòng ban
    DB-->>Ctrl: Trả về danh sách đơn giải trình (Quên chấm / Đi muộn / Về sớm)
    Ctrl-->>UI: Phản hồi danh sách đơn chờ duyệt và lịch sử xử lý
    UI->>UI: Hiển thị bảng đơn giải trình với số lượt miễn phạt đã dùng trong tháng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR mở màn hình duyệt giải trình chấm công.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy vấn toàn bộ đơn giải trình kèm thông tin nhân sự và loại đơn.
- **Kết thúc:** Danh sách đơn giải trình hiển thị đầy đủ sẵn sàng xét duyệt.

---

### 14.2. Sơ đồ Tuần tự cho UC-ATT-02-02: Phê duyệt đơn giải trình & Tự động cập nhật công
> **Mục tiêu ca sử dụng:** Chấp thuận đơn giải trình (kiểm tra chặn tự duyệt và kỳ lương chưa khóa), đối soát hạn mức xin phép đi muộn/về sớm (`MAX_LATE_PERMISSION_PER_MONTH = 3` lần/tháng) và tự động cập nhật lại ngày công trong `Attendance`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Phê duyệt" trên đơn giải trình `PENDING`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Điều chỉnh Công
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Giải trình, Công & Kỳ lương

    User->>UI: Chọn đơn giải trình PENDING và nhấn "Phê duyệt"
    UI->>Ctrl: Gửi lệnh phê duyệt đơn giải trình
    Ctrl->>DB: Kiểm tra kỳ lương tháng đó chưa KHÓA & không tự duyệt đơn của chính mình
    DB-->>Ctrl: Trả về kết quả kiểm tra điều kiện
    alt Kỳ lương chưa khóa và hợp lệ quyền duyệt
        Ctrl->>DB: Đếm lại số lượt đi muộn/về sớm đã dùng trong tháng (so với ngưỡng 3 lần/tháng)
        Ctrl->>DB: Cập nhật trạng thái đơn -> APPROVED & tính bù ngày công/trạng thái vào Attendance
        Ctrl->>DB: Ghi Audit Log phê duyệt giải trình
        DB-->>Ctrl: Xác nhận hoàn tất cập nhật
        Ctrl-->>UI: Phản hồi phê duyệt và bù công thành công
        UI->>UI: Cập nhật trạng thái Đã duyệt trên bảng đơn
    else Kỳ lương đã khóa hoặc vi phạm tự duyệt
        Ctrl-->>UI: Từ chối duyệt và báo rõ lý do vi phạm
        UI->>UI: Hiển thị cảnh báo trên màn hình
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR bấm Phê duyệt đơn giải trình chấm công.
- **Xử lý nghiệp vụ:** Hệ thống chặn tự duyệt và chặn nếu kỳ lương đã khóa, đếm lại số lượt miễn phạt trong tháng (so với trần 3 lần) rồi tự động cập nhật bản ghi `Attendance`.
- **Kết thúc:** Đơn chuyển sang `APPROVED` và ngày công được bù chính xác.

---

### 14.3. Sơ đồ Tuần tự cho UC-ATT-02-03: Từ chối đơn giải trình kèm lý do
> **Mục tiêu ca sử dụng:** Không chấp thuận đơn giải trình (`REJECTED`) khi chưa hợp lệ, giữ nguyên trạng thái bảng công gốc và chặn xử lý nếu kỳ lương đã khóa.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Từ chối" trên đơn giải trình `PENDING`.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Điều chỉnh Công
    participant Ctrl as Bộ điều khiển Chấm công
    participant DB as CSDL Giải trình & Kỳ lương

    User->>UI: Chọn đơn giải trình PENDING, nhấn "Từ chối" và nhập lý do
    UI->>Ctrl: Gửi yêu cầu từ chối đơn giải trình
    Ctrl->>DB: Kiểm tra kỳ lương tháng phát sinh đơn đã KHÓA chưa
    DB-->>Ctrl: Trả về trạng thái khóa sổ kỳ lương
    alt Kỳ lương chưa bị khóa
        Ctrl->>DB: Cập nhật AttendanceAdjustment -> REJECTED kèm lý do (giữ nguyên Attendance)
        Ctrl->>DB: Ghi Audit Log từ chối giải trình
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Thông báo từ chối đơn thành công
        UI->>UI: Đổi huy hiệu trạng thái đơn sang Từ chối (REJECTED)
    else Kỳ lương đã khóa sổ (LOCKED)
        Ctrl-->>UI: Báo lỗi kỳ lương đã khóa, không thể thay đổi trạng thái đơn
        UI->>UI: Giữ nguyên trạng thái đơn và hiển thị cảnh báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR bấm Từ chối đơn giải trình và nhập lý do.
- **Xử lý nghiệp vụ:** Hệ thống kiểm tra kỳ lương chưa khóa, cập nhật đơn sang `REJECTED` mà không làm thay đổi dữ liệu chấm công hiện tại.
- **Kết thúc:** Đơn giải trình bị từ chối và lưu vết lý do.

---


## 15. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ATT-03 (QUẢN LÝ CA LÀM VIỆC)
---

### 15.1. Sơ đồ Tuần tự cho UC-ATT-03-01: Xem danh mục ca làm việc
> **Mục tiêu ca sử dụng:** Quản trị các ca làm việc đang áp dụng trong doanh nghiệp (Ca hành chính 08:00 - 17:30, Ca sáng, Ca chiều).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập phân hệ Quản lý Ca làm việc.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Ca làm việc
    participant Ctrl as Bộ điều khiển Ca làm việc
    participant DB as CSDL Ca làm việc

    User->>UI: Truy cập danh mục ca làm việc
    UI->>Ctrl: Yêu cầu lấy danh sách ca làm việc và tham số ân hạn toàn cục
    Ctrl->>DB: Truy vấn danh mục ca (Tên ca, Giờ bắt đầu, Giờ kết thúc, Nghỉ giữa ca, Trạng thái)
    DB-->>Ctrl: Trả về danh sách ca làm việc hiện hành
    Ctrl-->>UI: Hiển thị danh mục ca và cấu hình ân hạn đi muộn
    UI->>UI: Hiển thị bảng danh mục ca với đầy đủ thông số cấu hình
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng mở màn hình quản lý ca làm việc.
- **Xử lý nghiệp vụ:** Lớp Điều khiển truy vấn cơ sở dữ liệu để lấy danh sách các ca làm việc đã cấu hình trong hệ thống.
- **Kết thúc:** Danh mục ca được hiển thị chi tiết với tên ca, giờ bắt đầu/kết thúc, thời gian nghỉ giữa ca và trạng thái hoạt động.

---

### 15.2. Sơ đồ Tuần tự cho UC-ATT-03-02: Thiết lập khung giờ ca & Nghỉ giữa ca
> **Mục tiêu ca sử dụng:** Thêm mới hoặc điều chỉnh khung giờ làm việc và thời gian nghỉ giữa ca theo quy chế công ty (hỗ trợ cả ca đêm qua ngày).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "+ Thêm ca làm việc" hoặc Sửa ca.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Ca làm việc
    participant Ctrl as Bộ điều khiển Ca làm việc
    participant DB as CSDL Ca làm việc

    User->>UI: Nhập Tên ca, Giờ bắt đầu, Giờ kết thúc (hỗ trợ ca đêm), Giờ nghỉ giữa ca & Hệ số công
    UI->>Ctrl: Gửi yêu cầu lưu thông tin cấu hình ca làm việc
    Ctrl->>DB: Kiểm tra tên ca và các trường bắt buộc đầy đủ
    alt Thông tin hợp lệ và không trùng tên ca
        Ctrl->>DB: Lưu bản ghi ca làm việc mới hoặc cập nhật ca hiện tại & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu ca làm việc thành công
        Ctrl-->>UI: Phản hồi thông báo lưu ca làm việc thành công
        UI->>UI: Cập nhật danh sách ca làm việc trên bảng hiển thị
    else Thiếu thông tin bắt buộc hoặc trùng tên ca
        Ctrl-->>UI: Cảnh báo lỗi thông tin ca làm việc
        UI->>UI: Giữ lại biểu mẫu và thông báo lỗi chi tiết
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở biểu mẫu thêm/sửa ca và điền các thông số giờ làm việc, giờ nghỉ giữa ca.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực tên ca duy nhất và trường bắt buộc (hỗ trợ ca đêm qua ngày không bó buộc giờ ra > giờ vào).
- **Kết thúc:** Bản ghi ca làm việc được lưu vào CSDL và bảng danh sách được làm mới.

---

### 15.3. Sơ đồ Tuần tự cho UC-ATT-03-03: Cấu hình thời gian ân hạn đi muộn toàn cục (Grace Period)
> **Mục tiêu ca sử dụng:** Tham số số phút ân hạn đi muộn toàn cục (`LATE_GRACE_PERIOD_MINUTES`, mặc định **5 phút**) được cấu hình tại trang **Tham số Nghiệp vụ Động** (`/internal/system/parameters`), còn màn hình Ca làm việc hiển thị giá trị này ở chế độ chỉ đọc kèm liên kết điều hướng.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Xem giá trị ân hạn trên Ca làm việc và cập nhật tại Tham số Nghiệp vụ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Ca làm việc / Tham số
    participant Ctrl as Bộ điều khiển Cấu hình
    participant DB as CSDL Tham số Hệ thống

    User->>UI: Xem mức ân hạn hiện tại (mặc định 5 phút) trên Ca làm việc & mở Tham số Nghiệp vụ
    User->>UI: Nhập giá trị LATE_GRACE_PERIOD_MINUTES mới và nhấn Lưu cấu hình
    UI->>Ctrl: Gửi yêu cầu cập nhật tham số ân hạn toàn cục
    Ctrl->>Ctrl: Kiểm tra giá trị số phút hợp lệ (>= 0)
    alt Tham số hợp lệ
        Ctrl->>DB: Cập nhật cấu hình LATE_GRACE_PERIOD_MINUTES trong SystemSetting & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu cấu hình thành công
        Ctrl-->>UI: Thông báo đã áp dụng thời gian ân hạn toàn cục mới
        UI->>UI: Hiển thị mốc thời gian ân hạn mới trên giao diện
    else Giá trị không hợp lệ
        Ctrl-->>UI: Cảnh báo giá trị ân hạn không hợp lệ
        UI->>UI: Báo lỗi và giữ nguyên giá trị cũ
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên điều chỉnh số phút ân hạn đi muộn tại Tham số Nghiệp vụ (liên kết trực tiếp từ màn hình Ca làm việc).
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực và lưu vào bảng `SystemSetting` (giá trị mặc định là 5 phút).
- **Kết thúc:** Thông số ân hạn được áp dụng cho động cơ tính công khi đồng bộ và import chấm công.

---

### 15.4. Sơ đồ Tuần tự cho UC-ATT-03-04: Kích hoạt / Tạm dừng & Xóa ca làm việc
> **Mục tiêu ca sử dụng:** Chuyển đổi trạng thái hoạt động (`isActive`) hoặc xóa ca làm việc không còn sử dụng.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Gạt công tắc trạng thái hoặc nhấn Xóa ca làm việc.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Ca làm việc
    participant Ctrl as Bộ điều khiển Ca làm việc
    participant DB as CSDL Ca làm việc

    User->>UI: Nhấn chuyển đổi trạng thái isActive hoặc nhấn Xóa ca làm việc
    UI->>Ctrl: Gửi yêu cầu cập nhật trạng thái hoặc xóa ca
    Ctrl->>DB: Kiểm tra sự tồn tại của ca làm việc trong CSDL
    DB-->>Ctrl: Trả về thông tin ca làm việc
    alt Tìm thấy ca làm việc hợp lệ
        alt Bật / Tắt trạng thái
            Ctrl->>DB: Cập nhật Shift.isActive (Active <-> Inactive) & ghi Audit Log
        else Xóa ca làm việc
            Ctrl->>DB: Xóa bản ghi Shift khỏi CSDL & ghi Audit Log
        end
        DB-->>Ctrl: Xác nhận thực thi thành công
        Ctrl-->>UI: Thông báo cập nhật / xóa ca thành công
        UI->>UI: Làm mới danh sách ca làm việc
    else Không tìm thấy ca làm việc
        Ctrl-->>UI: Báo lỗi không tìm thấy dữ liệu ca làm việc
        UI->>UI: Giữ nguyên danh sách và hiển thị thông báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên nhấn thay đổi trạng thái hoạt động của ca.
- **Xử lý nghiệp vụ:** Bộ điều khiển cập nhật trực tiếp cờ trạng thái của ca làm việc trong CSDL.
- **Kết thúc:** Trạng thái ca được cập nhật và giao diện đổi màu hiển thị tương ứng.

---


## 16. SƠ ĐỒ TUẦN TỰ PHÂN HỆ LEA-01
---

### 16.1. Sơ đồ Tuần tự cho UC-LEA-01-01: Xem danh sách đơn xin nghỉ phép
> **Mục tiêu ca sử dụng:** Quản lý tập trung toàn bộ đơn xin nghỉ phép của nhân viên trong công ty kèm trạng thái, loại phép và chi tiết quỹ phép.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập màn hình Quản lý Nghỉ phép.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Đơn Nghỉ phép & Quỹ phép

    User->>UI: Truy cập màn hình Quản lý Nghỉ phép & chọn bộ lọc (Trạng thái / Loại phép / Nhân sự)
    UI->>Ctrl: Yêu cầu tải danh sách đơn xin nghỉ phép toàn công ty
    Ctrl->>DB: Truy vấn LeaveRequest liên kết Employee, LeaveTypeConfig & LeaveBalance
    DB-->>Ctrl: Trả về danh sách đơn nghỉ phép
    Ctrl-->>UI: Phản hồi danh sách đơn kèm bộ lọc trạng thái (PENDING / APPROVED / REJECTED)
    UI->>UI: Hiển thị bảng đơn xin nghỉ phép kèm chi tiết người bàn giao & nguồn chi trả
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR truy cập màn hình Quản lý Nghỉ phép.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy vấn toàn bộ đơn xin nghỉ kèm thông tin nhân sự, loại phép và số dư phép hiện hành.
- **Kết thúc:** Bảng quản lý đơn nghỉ phép hiển thị đầy đủ sẵn sàng xét duyệt.

---

### 16.2. Sơ đồ Tuần tự cho UC-LEA-01-02: Danh mục Loại nghỉ phép (Tự sinh mã), Chính sách SOP-91 & Lịch nghỉ Lễ
> **Mục tiêu ca sử dụng:** Cấu hình Loại nghỉ phép (tự động sinh mã `LP01, LP02...`), xem Chính sách Nghỉ phép quy chuẩn (`LeavePolicies` SOP-91) và Thêm/Xóa Lịch nghỉ Lễ, Tết (có kiểm tra khóa sổ kỳ lương, không hỗ trợ sửa trực tiếp ngày Lễ).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập Loại nghỉ phép, Chính sách SOP-91 hoặc Lịch nghỉ lễ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Cấu hình Nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Loại phép, Ngày lễ & Kỳ lương

    User->>UI: Chọn thao tác (Loại nghỉ phép / Chính sách SOP-91 / Thêm-Xóa Ngày Lễ)
    UI->>Ctrl: Gửi yêu cầu thực hiện cấu hình
    alt Tạo / Sửa Loại nghỉ phép
        opt Tạo mới loại phép
            Ctrl->>DB: Truy vấn mã lớn nhất & tự động sinh mã LP01, LP02...
        end
        Ctrl->>DB: Lưu / Cập nhật LeaveTypeConfig & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu thành công
    else Thêm hoặc Xóa Lịch nghỉ Lễ (Điều 112 BLLĐ)
        Ctrl->>DB: Kiểm tra kỳ lương tháng đó chưa KHÓA (LOCKED) & ngày Lễ không trùng
        alt Kỳ lương chưa khóa & hợp lệ
            Ctrl->>DB: Lưu mới hoặc Xóa Holiday & ghi Audit Log
        else Kỳ lương đã khóa hoặc trùng ngày Lễ
            Ctrl-->>UI: Báo lỗi không thể thay đổi lịch Lễ
        end
    else Xem Chính sách Nghỉ phép SOP-91
        Ctrl->>DB: Nạp tham số phép năm & danh mục loại phép hiện hành
        Ctrl-->>UI: Hiển thị bảng chính sách SOP-91 trực quan
    end
    UI->>UI: Làm mới danh sách Loại phép / Lịch nghỉ lễ
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên cấu hình danh mục loại phép, xem chính sách SOP-91 hoặc thêm/xóa ngày nghỉ lễ.
- **Xử lý nghiệp vụ:** Khi tạo loại phép, hệ thống tự sinh mã `LP01, LP02...`; khi thêm/xóa ngày nghỉ Lễ, hệ thống bắt buộc kiểm tra kỳ lương tháng đó chưa bị khóa (`LOCKED`).
- **Kết thúc:** Danh mục dùng chung được cập nhật đồng bộ sang chấm công, nghỉ phép và tính lương.

---

### 16.3. Sơ đồ Tuần tự cho UC-LEA-01-03: Phê duyệt đơn nghỉ phép & Đồng bộ Bảng công
> **Mục tiêu ca sử dụng:** Phê duyệt đơn xin nghỉ phép sau khi kiểm tra khóa sổ kỳ lương, chặn tự duyệt, trừ quỹ phép chính thức và đồng bộ trạng thái nghỉ phép lên Bảng chấm công.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "Phê duyệt" trên đơn xin nghỉ phép.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Phép & Bảng công

    User->>UI: Chọn đơn nghỉ phép và nhấn Phê duyệt
    UI->>Ctrl: Gửi lệnh phê duyệt đơn nghỉ phép
    Ctrl->>DB: Kiểm tra trạng thái khóa sổ kỳ lương của tháng nghỉ phép
    DB-->>Ctrl: Trả về trạng thái khóa sổ kỳ lương
    Ctrl->>Ctrl: Kiểm tra chống tự duyệt (người duyệt khác người nộp đơn)
    alt Kỳ lương chưa khóa và hợp lệ quyền duyệt
        Ctrl->>DB: Chuyển trạng thái đơn thành Đã duyệt (APPROVED)
        Ctrl->>DB: Khấu trừ quỹ phép năm chính thức (nếu là phép năm)
        Ctrl->>DB: Đồng bộ trạng thái Nghỉ phép (ON_LEAVE) vào Bảng chấm công
        DB-->>Ctrl: Xác nhận hoàn tất đồng bộ
        Ctrl-->>UI: Phản hồi phê duyệt và đồng bộ công thành công
        UI->>UI: Cập nhật trạng thái Đã duyệt lên màn hình
    else Kỳ lương đã khóa hoặc vi phạm tự duyệt
        Ctrl-->>UI: Trả về thông báo từ chối (Kỳ lương đã khóa hoặc Không thể tự duyệt)
        UI->>UI: Hiển thị cảnh báo lý do không thể phê duyệt
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thực hiện phê duyệt đơn nghỉ phép đang chờ xử lý.
- **Xử lý nghiệp vụ:** Hệ thống kiểm tra trạng thái khóa sổ kỳ lương, chặn tự duyệt, khấu trừ quỹ phép và ghi nhận trạng thái `ON_LEAVE` sang Bảng chấm công.
- **Kết thúc:** Đơn nghỉ phép được duyệt và dữ liệu công/phép khớp nhau tức thì.

---

### 16.4. Sơ đồ Tuần tự cho UC-LEA-01-04: Từ chối hoặc Thu hồi đơn nghỉ phép (Hoàn phép & Rollback công)
> **Mục tiêu ca sử dụng:** Từ chối đơn đang chờ duyệt hoặc thu hồi đơn đã duyệt (hoàn trả số ngày phép đã trừ và hoàn tác bản ghi chấm công `ON_LEAVE`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Từ chối" hoặc "Thu hồi" đơn nghỉ phép.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Phép & Bảng công

    User->>UI: Nhấn Từ chối (nếu PENDING) hoặc Thu hồi (nếu APPROVED) kèm lý do
    UI->>Ctrl: Gửi yêu cầu từ chối hoặc thu hồi đơn nghỉ phép
    Ctrl->>DB: Kiểm tra khóa sổ kỳ lương và trạng thái hiện tại của đơn
    DB-->>Ctrl: Trả về trạng thái đơn và tình trạng kỳ lương
    alt Kỳ lương chưa khóa
        alt Đơn đang Chờ duyệt (PENDING -> REJECTED)
            Ctrl->>DB: Cập nhật trạng thái Từ chối và giải phóng ngày phép tạm giữ (Soft-lock)
        else Thu hồi đơn Đã duyệt (APPROVED -> REJECTED)
            Ctrl->>DB: Cập nhật trạng thái Từ chối và hoàn trả số ngày phép đã khấu trừ
            Ctrl->>DB: Hoàn tác (Rollback) các bản ghi Nghỉ phép (ON_LEAVE) trên Bảng công
        end
        DB-->>Ctrl: Xác nhận hoàn tất cập nhật
        Ctrl-->>UI: Thông báo xử lý đơn và hoàn phép thành công
        UI->>UI: Cập nhật trạng thái đơn trên giao diện
    else Kỳ lương đã khóa sổ
        Ctrl-->>UI: Cảnh báo kỳ lương đã khóa, không thể thay đổi trạng thái đơn
        UI->>UI: Giữ nguyên trạng thái đơn và hiển thị thông báo
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên từ chối đơn chờ duyệt hoặc thu hồi đơn đã duyệt trước đó.
- **Xử lý nghiệp vụ:** Nếu kỳ lương chưa khóa, hệ thống hoàn trả quỹ phép (giải phóng Soft-lock hoặc hoàn phép đã trừ) và hoàn tác bản ghi công `ON_LEAVE`.
- **Kết thúc:** Quỹ phép và bảng chấm công trở về trạng thái chính xác.

---

### 16.5. Sơ đồ Tuần tự cho UC-LEA-01-05: Theo dõi lịch nghỉ của toàn bộ phòng ban
> **Mục tiêu ca sử dụng:** Xem tổng hợp các nhân sự đang hoặc sắp nghỉ phép (`APPROVED` và `PENDING`) theo phòng ban/thời gian để chủ động điều phối nhân lực.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Xem lịch nghỉ tập trung trên phân hệ Nghỉ phép.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Đơn Nghỉ phép & Phòng ban

    User->>UI: Mở chế độ xem Lịch nghỉ phòng ban / Lọc theo Phòng ban & Khoảng thời gian
    UI->>Ctrl: Yêu cầu nạp lịch vắng mặt của nhân sự thuộc phòng ban
    Ctrl->>DB: Truy vấn các đơn nghỉ phép APPROVED & PENDING theo phòng ban
    DB-->>Ctrl: Trả về danh sách ngày nghỉ và người thay thế bàn giao
    Ctrl-->>UI: Phản hồi lịch nghỉ tổng hợp của phòng ban
    UI->>UI: Hiển thị lịch nghỉ vắng mặt để Quản lý bố trí người trực
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý lọc lịch nghỉ theo phòng ban hoặc thời gian.
- **Xử lý nghiệp vụ:** Truy vấn tất cả đơn `APPROVED` và `PENDING` để dự báo tình hình thiếu hụt nhân lực.
- **Kết thúc:** Lịch nghỉ phòng ban hiển thị trực quan phục vụ phân công công việc.

---


## 17. SƠ ĐỒ TUẦN TỰ PHÂN HỆ LEA-02
---

### 17.1. Sơ đồ Tuần tự cho UC-LEA-02-01: Xem danh sách đăng ký làm thêm giờ
> **Mục tiêu ca sử dụng:** Quản lý toàn bộ đề xuất làm thêm giờ (`OTRequest`) kèm nhãn đối soát log quẹt thẻ ra thực tế từ máy chấm công.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Quản lý Làm thêm giờ (OT).

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý OT
    participant Ctrl as Bộ điều khiển Làm thêm giờ
    participant DB as CSDL Đăng ký OT & Chấm công

    User->>UI: Truy cập màn hình Quản lý OT & chọn bộ lọc (Trạng thái / Tháng / Nhân viên)
    UI->>Ctrl: Gửi yêu cầu lấy danh sách đơn OT kèm đối soát giờ ra thực tế
    Ctrl->>DB: Truy vấn OTRequest và bản ghi Check-out tương ứng trong ngày OT
    DB-->>Ctrl: Trả về danh sách đơn OT & kết quả đối soát máy chấm công
    Ctrl-->>UI: Phản hồi danh sách đơn OT kèm nhãn đối soát (QUALIFIED / UNDER_HOURS / ZERO_OT / NO_CHECKOUT)
    UI->>UI: Hiển thị bảng đề xuất làm thêm giờ trên màn hình
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR mở danh sách đơn OT.
- **Xử lý nghiệp vụ:** Hệ thống gắn sẵn kết quả đối chiếu giờ quẹt thẻ ra thực tế lên từng đơn OT chờ duyệt.
- **Kết thúc:** Bảng quản lý OT hiển thị minh bạch số giờ đăng ký và log thực tế.

---

### 17.2. Sơ đồ Tuần tự cho UC-LEA-02-02: Đối soát Log chấm công & Phê duyệt OT (Kiểm tra 3 trần Điều 107 BLLĐ)
> **Mục tiêu ca sử dụng:** Đối soát giờ ra thực tế trên máy chấm công với giờ OT đăng ký, kiểm tra chặn tự duyệt, khóa kỳ lương và kiểm tra lại **3 trần Điều 107 BLLĐ** (`4h/ngày`, `40h/tháng`, `200h/năm`) đối với số giờ thực duyệt `actualHours` (hệ số 150%/200%/300% tính khi chạy Bảng lương).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Phê duyệt" trên đơn đăng ký làm thêm giờ OT.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý OT
    participant Ctrl as Bộ điều khiển Làm thêm giờ
    participant DB as CSDL OT, Kỳ lương & Log Chấm công

    User->>UI: Chọn đơn OT, xem đối soát log và nhập giờ thực duyệt (actualHours)
    UI->>Ctrl: Gửi yêu cầu phê duyệt OT
    Ctrl->>DB: Kiểm tra khóa sổ kỳ lương, chặn tự duyệt & truy xuất log Check-out trong ngày
    DB-->>Ctrl: Trả về trạng thái đối soát & tổng giờ OT đã duyệt (ngày / tháng / năm)
    Ctrl->>Ctrl: Kiểm tra actualHours không vượt 3 trần BLLĐ (4h/ngày, 40h/tháng, 200h/năm)
    alt Kỳ lương chưa khóa, không tự duyệt & đạt cả 3 trần OT
        Ctrl->>DB: Cập nhật OTRequest -> APPROVED, lưu actualHours & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu quyết định duyệt OT
        Ctrl-->>UI: Phản hồi phê duyệt OT thành công (sẵn sàng nhân 150%/200%/300% khi tính lương)
        UI->>UI: Cập nhật trạng thái Đã duyệt và giờ OT thực tế lên bảng
    else Kỳ lương đã khóa, tự duyệt hoặc vượt trần Điều 107 BLLĐ
        Ctrl-->>UI: Trả về lý do từ chối phê duyệt
        UI->>UI: Hiển thị cảnh báo trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên kiểm tra và phê duyệt đơn đăng ký làm thêm giờ.
- **Xử lý nghiệp vụ:** Bộ điều khiển đối chiếu giờ đăng ký với log máy chấm công thực tế, áp dụng hệ số lương Điều 98 BLLĐ và kiểm tra khóa sổ kỳ lương.
- **Kết thúc:** Đơn OT được duyệt kèm số giờ và hệ số chuẩn xác để chuyển sang kỳ lương.

---

### 17.3. Sơ đồ Tuần tự cho UC-LEA-02-03: Từ chối đơn làm thêm giờ OT
> **Mục tiêu ca sử dụng:** Từ chối đề xuất làm thêm giờ kèm lý do khi không phù hợp nhu cầu công việc hoặc sai lệch log chấm công.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn nút "Từ chối" trên đơn đăng ký OT.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý OT
    participant Ctrl as Bộ điều khiển Làm thêm giờ
    participant DB as CSDL Đăng ký Tăng ca

    User->>UI: Chọn đơn OT, nhập lý do từ chối và xác nhận
    UI->>Ctrl: Gửi yêu cầu từ chối đơn đăng ký OT
    Ctrl->>DB: Kiểm tra khóa sổ kỳ lương và trạng thái đơn
    DB-->>Ctrl: Trả về trạng thái đơn hiện tại
    alt Kỳ lương chưa khóa và đơn hợp lệ để từ chối
        Ctrl->>DB: Cập nhật trạng thái Từ chối (REJECTED) kèm lý do
        DB-->>Ctrl: Xác nhận lưu trạng thái từ chối
        Ctrl-->>UI: Phản hồi từ chối đơn OT thành công
        UI->>UI: Cập nhật huy hiệu Đã từ chối trên bảng danh sách
    else Kỳ lương đã khóa sổ
        Ctrl-->>UI: Cảnh báo kỳ lương đã khóa, không thể thay đổi đơn OT
        UI->>UI: Hiển thị thông báo lỗi trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn từ chối đơn OT và nhập lý do.
- **Xử lý nghiệp vụ:** Hệ thống kiểm tra khóa sổ kỳ lương trước khi chuyển trạng thái đơn sang `REJECTED`.
- **Kết thúc:** Đơn OT bị từ chối và không được tính vào bảng lương.

---


## 18. SƠ ĐỒ TUẦN TỰ PHÂN HỆ KPI-01
---

### 18.1. Sơ đồ Tuần tự cho UC-KPI-01-01: Xem danh sách đánh giá theo chu kỳ
> **Mục tiêu ca sử dụng:** Theo dõi tiến độ chấm điểm hiệu suất (`PerformanceReview`) của toàn thể nhân sự theo từng chu kỳ (`ReviewCycle`: Quý, Tháng, Năm).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Đánh giá Hiệu suất.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Đánh giá KPI
    participant Ctrl as Bộ điều khiển Đánh giá Hiệu suất
    participant DB as CSDL Chu kỳ & Phiếu Đánh giá

    User->>UI: Chọn Chu kỳ đánh giá hiệu suất (ReviewCycle)
    UI->>Ctrl: Yêu cầu nạp danh sách phiếu đánh giá nhân sự thuộc chu kỳ
    Ctrl->>DB: Truy vấn PerformanceReview kèm Nhân viên, autoKpiScore, Điểm năng lực & finalGrade
    DB-->>Ctrl: Trả về danh sách hồ sơ đánh giá
    Ctrl-->>UI: Phản hồi bảng kết quả đánh giá theo chu kỳ
    UI->>UI: Hiển thị tiến độ chấm điểm, xếp loại A/B/C/D & trạng thái từng nhân viên
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý/HR chọn chu kỳ đánh giá cần theo dõi.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất danh sách phiếu đánh giá cùng điểm KPI tự động và xếp hạng cuối kỳ.
- **Kết thúc:** Bảng theo dõi đánh giá hiệu suất hiển thị trực quan.

---

### 18.2. Sơ đồ Tuần tự cho UC-KPI-01-02: Xem điểm tự đánh giá của nhân viên
> **Mục tiêu ca sử dụng:** Tham khảo kết quả tự nhận xét (`selfComment`) và điểm KPI tự động (`autoKpiScore`) của nhân viên trước khi chấm điểm chính thức.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở chi tiết phiếu đánh giá `SELF_REVIEWED` của nhân viên.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Đánh giá KPI
    participant Ctrl as Bộ điều khiển Đánh giá Hiệu suất
    participant DB as CSDL Tiêu chí & Đánh giá KPI

    User->>UI: Nhấp xem chi tiết phiếu đánh giá của nhân viên
    UI->>Ctrl: Yêu cầu tải kết quả KPI từng tiêu chí và nội dung tự nhận xét
    Ctrl->>DB: Truy vấn danh sách KPI mục tiêu (Target, Achieved, Weight) & PerformanceReview.selfComment
    DB-->>Ctrl: Trả về chi tiết sản lượng đạt được và điểm autoKpiScore
    Ctrl-->>UI: Phản hồi bảng đối chiếu mục tiêu và tự nhận xét của nhân viên
    UI->>UI: Hiển thị chi tiết kết quả tự đánh giá để Quản lý làm căn cứ chấm điểm
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý mở chi tiết phiếu đánh giá của nhân viên.
- **Xử lý nghiệp vụ:** Hiển thị điểm KPI tự động, từng chỉ tiêu đã đạt và lời tự nhận xét từ cổng ESS.
- **Kết thúc:** Quản lý nắm rõ năng lực hoàn thành công việc của nhân viên.

---

### 18.3. Sơ đồ Tuần tự cho UC-KPI-01-03: Quản lý chấm điểm & Hoàn tất đánh giá (`COMPLETED`)
> **Mục tiêu ca sử dụng:** Cấp quản lý/HR nhập điểm năng lực (`competencyScore` 30%) và nhận xét, kết hợp điểm KPI tự động (`autoKpiScore` 70%), kiểm tra `Anti-Self-Review` & `endDate` chu kỳ, tự xếp hạng A/B/C/D và chuyển thẳng trạng thái sang `COMPLETED`.  
> **Tác nhân tương tác:** Quản trị viên (Admin) / Quản lý. | **Sự kiện kích hoạt:** Nhập điểm năng lực và nhấn "Lưu / Chốt đánh giá".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Quản lý
    participant UI as Giao diện Đánh giá KPI
    participant Ctrl as Bộ điều khiển Đánh giá Hiệu suất
    participant DB as CSDL Đánh giá Hiệu suất

    User->>UI: Nhập điểm năng lực thái độ (competencyScore), nhận xét và nhấn Lưu chấm điểm
    UI->>Ctrl: Gửi kết quả chấm điểm đánh giá chính thức
    Ctrl->>DB: Kiểm tra quy tắc chống tự đánh giá (Anti-Self-Review) & hạn kết thúc chu kỳ (endDate)
    DB-->>Ctrl: Trả về thông tin chu kỳ và người được đánh giá
    alt Hợp lệ quyền chấm điểm và đúng chu kỳ
        Ctrl->>Ctrl: Tính Tổng điểm = autoKpiScore * kpiWeight(70%) + competencyScore * competencyWeight(30%)
        Ctrl->>Ctrl: Xếp loại A/B/C/D (>=90 / >=75 / >=60 / <60)
        Ctrl->>DB: Lưu điểm, xếp hạng, đặt status = COMPLETED & ghi Audit Log
        DB-->>Ctrl: Xác nhận hoàn tất đánh giá
        Ctrl-->>UI: Phản hồi kết quả chấm điểm & xếp loại thành công
        UI->>UI: Hiển thị trạng thái COMPLETED và huy hiệu xếp hạng
    else Vi phạm tự chấm điểm cho chính mình hoặc chưa hợp lệ
        Ctrl-->>UI: Từ chối chấm điểm kèm lý do vi phạm
        UI->>UI: Hiển thị thông báo lỗi trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý nhập điểm năng lực và nhận xét cuối kỳ cho nhân viên.
- **Xử lý nghiệp vụ:** Bộ điều khiển chặn tự đánh giá, tính tổng điểm theo tỷ trọng `70% KPI + 30% Năng lực`, xếp hạng A/B/C/D và chuyển thẳng sang trạng thái `COMPLETED`.
- **Kết thúc:** Kết quả đánh giá được chốt hoàn tất ngay lập tức.

---

### 18.4. Sơ đồ Tuần tự cho UC-KPI-01-04: Xếp loại hiệu suất A/B/C/D theo ngưỡng điểm
> **Mục tiêu ca sử dụng:** Tự động xếp loại hiệu suất nhân viên theo 4 ngưỡng điểm chuẩn (`>= 90` Loại A, `>= 75` Loại B, `>= 60` Loại C, `< 60` Loại D) và hiển thị tỷ lệ phân bổ tham khảo trên giao diện.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Hệ thống tổng hợp điểm khi lưu đánh giá cuối kỳ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Đánh giá KPI
    participant Ctrl as Bộ điều khiển Đánh giá Hiệu suất
    participant DB as CSDL Đánh giá KPI

    User->>UI: Hoàn tất chấm điểm KPI & năng lực cho nhân viên
    UI->>Ctrl: Gửi yêu cầu tổng hợp điểm và xếp loại hiệu suất
    Ctrl->>Ctrl: Tính tổng điểm cuối kỳ (70% KPI + 30% Năng lực)
    alt Tổng điểm >= 90
        Ctrl->>Ctrl: Gán xếp loại A (Xuất sắc)
    else Tổng điểm >= 75
        Ctrl->>Ctrl: Gán xếp loại B (Khá)
    else Tổng điểm >= 60
        Ctrl->>Ctrl: Gán xếp loại C (Đạt)
    else Tổng điểm < 60
        Ctrl->>Ctrl: Gán xếp loại D (Cần cải thiện)
    end
    Ctrl->>DB: Lưu điểm tổng kết và hạng xếp loại (A/B/C/D) vào PerformanceReview
    DB-->>Ctrl: Xác nhận lưu kết quả xếp loại
    Ctrl-->>UI: Phản hồi điểm tổng và huy hiệu xếp loại A/B/C/D
    UI->>UI: Hiển thị xếp loại hiệu suất kèm nhãn tham khảo trên bảng đánh giá
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên hoàn tất chấm điểm hiệu suất kỳ đánh giá.
- **Xử lý nghiệp vụ:** Bộ điều khiển tự động xếp loại A/B/C/D theo 4 ngưỡng điểm cố định.
- **Kết thúc:** Kết quả xếp loại được lưu trữ minh bạch làm căn cứ chi thưởng KPI.

---

### 18.5. Sơ đồ Tuần tự cho UC-KPI-01-05: Đồng bộ kết quả KPI đã hoàn tất (`COMPLETED`) sang Bảng lương
> **Mục tiêu ca sử dụng:** Tự động ánh xạ xếp hạng A/B/C/D của các phiếu đánh giá đã ở trạng thái `COMPLETED` sang mức thưởng KPI cấu hình (`KPI_BONUS_GRADE_A/B/C/D`) để cộng vào Cột G Bảng lương tháng.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Đóng/đối soát chu kỳ KPI và chạy tính Bảng lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Đánh giá KPI / Lương
    participant Ctrl as Bộ điều khiển KPI & Lương
    participant DB as CSDL Đánh giá KPI & Tham số

    User->>UI: Kiểm tra các phiếu đánh giá trong chu kỳ và đối soát thưởng KPI sang Bảng lương
    UI->>Ctrl: Yêu cầu ánh xạ kết quả đánh giá sang mức thưởng KPI
    Ctrl->>DB: Truy vấn PerformanceReview đã đạt trạng thái COMPLETED và tham số KPI_BONUS_GRADE_A/B/C/D
    DB-->>Ctrl: Trả về xếp loại A/B/C/D và bảng định mức thưởng KPI
    alt Có PerformanceReview đạt trạng thái COMPLETED
        Ctrl->>Ctrl: Ánh xạ finalGrade (A/B/C/D) sang số tiền thưởng KPI tương ứng
        Ctrl-->>UI: Hiển thị mức thưởng KPI dự kiến đổ vào Cột G Bảng lương
    else Chưa hoàn tất chấm điểm (chưa COMPLETED)
        Ctrl-->>UI: Ghi nhận thưởng KPI = 0 cho tới khi hoàn tất đánh giá
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** HR/Kế toán đối soát kết quả đánh giá cuối kỳ trước hoặc trong khi tính lương.
- **Xử lý nghiệp vụ:** Chỉ các phiếu đánh giá đã đạt `COMPLETED` mới được ánh xạ từ `finalGrade` sang mức tiền thưởng cấu hình trong Tham số Nghiệp vụ.
- **Kết thúc:** Dữ liệu thưởng KPI đồng bộ chính xác sang Bảng lương tháng.

---


## 19. SƠ ĐỒ TUẦN TỰ PHÂN HỆ KPI-02 (QUẢN LÝ MẪU TIÊU CHÍ KPI)
---

### 19.1. Sơ đồ Tuần tự cho UC-KPI-02-01: Xem thư viện mẫu tiêu chí theo phòng ban
> **Mục tiêu ca sử dụng:** Quản lý kho biểu mẫu KPI được thiết lập sẵn cho từng bộ phận (Kỹ thuật, Kinh doanh, Nhân sự, Vận hành).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập phân hệ Mẫu KPI.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Mẫu KPI
    participant Ctrl as Bộ điều khiển Mẫu KPI
    participant DB as CSDL Mẫu KPI

    User->>UI: Truy cập danh mục thư viện mẫu KPI
    UI->>Ctrl: Yêu cầu tải danh sách mẫu KPI theo phòng ban và trang hiện tại
    Ctrl->>DB: Truy vấn bảng mẫu KPI (Tên mẫu, Phòng ban, Số lượng tiêu chí, Tổng trọng số, Ngày cập nhật)
    DB-->>Ctrl: Trả về danh sách mẫu tiêu chí kèm chi tiết trọng số
    Ctrl-->>UI: Hiển thị danh mục mẫu KPI phân theo thẻ hoặc bảng danh sách
    UI->>UI: Trình bày danh sách mẫu KPI với thông tin tổng quan rõ ràng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng mở màn hình Mẫu KPI trong phân hệ Đánh giá hiệu suất.
- **Xử lý nghiệp vụ:** Lớp Điều khiển truy vấn cơ sở dữ liệu để lấy danh sách các bộ mẫu KPI đã cấu hình theo phòng ban.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu phòng ban chưa có bộ mẫu nào, giao diện hiển thị trạng thái trống và gợi ý tạo mẫu mới.
- **Kết thúc:** Danh sách các bộ mẫu tiêu chí được kết xuất đầy đủ lên giao diện.

---

### 19.2. Sơ đồ Tuần tự cho UC-KPI-02-02: Tạo bộ mẫu tiêu chí & Ràng buộc tổng trọng số 100%
> **Mục tiêu ca sử dụng:** Thiết lập bộ khung KPI chuẩn cho một vị trí/phòng ban với yêu cầu nghiệp vụ bắt buộc tổng trọng số các tiêu chí phải đạt đúng 100%.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Tạo mẫu mới" và điền các tiêu chí.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Mẫu KPI
    participant Ctrl as Bộ điều khiển Mẫu KPI
    participant DB as CSDL Mẫu KPI

    User->>UI: Nhập Tên mẫu, Chọn phòng ban, Thêm các chỉ tiêu và nhập % Trọng số
    UI->>Ctrl: Gửi dữ liệu bộ mẫu KPI để tạo mới
    Ctrl->>Ctrl: Tính tổng tỷ lệ trọng số = SUM(Weight_i)
    alt Tổng trọng số = 100%
        Ctrl->>DB: Kiểm tra trùng tên mẫu trong cùng phòng ban
        DB-->>Ctrl: Xác nhận tên mẫu hợp lệ
        Ctrl->>DB: Lưu bản ghi Mẫu KPI và các tiêu chí chi tiết
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Thông báo tạo bộ mẫu KPI thành công
        UI->>UI: Đóng hộp thoại và làm mới danh sách mẫu KPI
    else Tổng trọng số khác 100% (ví dụ: 90% hoặc 110%)
        Ctrl-->>UI: Cảnh báo lỗi: Tổng trọng số các tiêu chí phải đạt chính xác 100%
        UI->>UI: Đánh dấu đỏ trường trọng số và yêu cầu điều chỉnh lại
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhập các tiêu chí, đơn vị đo và trọng số phần trăm cho từng tiêu chí.
- **Xử lý nghiệp vụ:** Bộ điều khiển tính tổng trọng số và kiểm tra điều kiện tiên quyết: tổng các trọng số phải bằng 100%.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu tổng trọng số lớn hơn hoặc nhỏ hơn 100%, hệ thống lập tức từ chối lưu và cảnh báo để người dùng cân đối lại.
- **Kết thúc:** Bộ mẫu hợp lệ được lưu vào CSDL và sẵn sàng để giao cho nhân viên.

---

### 19.3. Sơ đồ Tuần tự cho UC-KPI-02-03: Chỉnh sửa cơ cấu trọng số & tiêu chí
> **Mục tiêu ca sử dụng:** Cập nhật lại chỉ tiêu hoặc điều chỉnh tỷ trọng giữa các đầu việc cho phù hợp với định hướng mới của doanh nghiệp.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn biểu tượng "Sửa" trên thẻ mẫu KPI.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Mẫu KPI
    participant Ctrl as Bộ điều khiển Mẫu KPI
    participant DB as CSDL Mẫu KPI

    User->>UI: Chọn Mẫu KPI cần chỉnh sửa và điều chỉnh tiêu chí/trọng số
    UI->>Ctrl: Gửi yêu cầu cập nhật bộ mẫu
    Ctrl->>Ctrl: Kiểm tra hợp lệ dữ liệu và điều kiện tổng trọng số = 100%
    alt Dữ liệu hợp lệ và tổng trọng số = 100%
        Ctrl->>DB: Cập nhật thông tin mẫu và danh sách tiêu chí con
        DB-->>Ctrl: Xác nhận hoàn tất cập nhật
        Ctrl-->>UI: Thông báo cập nhật bộ mẫu KPI thành công
        UI->>UI: Hiển thị dữ liệu mới trên giao diện
    else Dữ liệu vi phạm hoặc tổng trọng số khác 100%
        Ctrl-->>UI: Báo lỗi điều chỉnh trọng số không cân bằng
        UI->>UI: Giữ nguyên biểu mẫu và hiển thị thông báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng mở chế độ chỉnh sửa của bộ mẫu hiện hữu.
- **Xử lý nghiệp vụ:** Lớp Điều khiển kiểm tra lại tổng trọng số sau khi chỉnh sửa có duy trì đúng 100% hay không.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu mất cân bằng trọng số, giao diện hiển thị cảnh báo số phần trăm chênh lệch để người dùng hoàn thiện.
- **Kết thúc:** Dữ liệu mới của bộ mẫu được ghi đè an toàn vào cơ sở dữ liệu.

---

### 19.4. Sơ đồ Tuần tự cho UC-KPI-02-04: Xóa mẫu tiêu chí & Phân trang danh sách (10 mẫu/trang trên client)
> **Mục tiêu ca sử dụng:** Loại bỏ mẫu KPI không còn sử dụng khỏi CSDL và phân trang danh sách phía trình duyệt (`10 mẫu/trang`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn icon Thùng rác để Xóa hoặc nhấn nút Chuyển trang.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Mẫu KPI
    participant Ctrl as Bộ điều khiển Mẫu KPI
    participant DB as CSDL Mẫu KPI

    User->>UI: Nhấn Xóa mẫu KPI (hoặc chọn Trang kế tiếp)
    alt Thao tác Chuyển trang trên giao diện
        UI->>UI: Cắt lát danh sách đang nạp trên trình duyệt (10 mẫu/trang)
        UI->>UI: Hiển thị danh sách mẫu của trang N
    else Thao tác Xóa mẫu
        UI->>UI: Hiển thị hộp thoại xác nhận xóa mẫu
        User->>UI: Xác nhận xóa
        UI->>Ctrl: Gửi yêu cầu xóa mẫu KPI
        Ctrl->>DB: Kiểm tra quyền HR/Admin & xóa trực tiếp bản ghi mẫu KPI khỏi CSDL
        alt Xóa thành công
            DB-->>Ctrl: Xác nhận đã xóa thành công
            Ctrl-->>UI: Thông báo xóa mẫu thành công và tính toán lại phân trang
            UI->>UI: Làm mới bảng danh sách mẫu
        else Không tìm thấy mẫu hoặc thiếu thẩm quyền
            Ctrl-->>UI: Báo lỗi không thể xóa mẫu
            UI->>UI: Hiển thị thông báo lỗi trên giao diện
        end
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng thực hiện xóa mẫu hoặc điều hướng phân trang (10 mẫu/trang).
- **Xử lý nghiệp vụ:** Phân trang được thực hiện trực tiếp trên client; thao tác xóa kiểm tra thẩm quyền rồi xóa trực tiếp bản ghi `KPITemplate` trong CSDL.
- **Kết thúc:** Dữ liệu được xóa an toàn hoặc chuyển trang mượt mà.

---


## 20. SƠ ĐỒ TUẦN TỰ PHÂN HỆ KPI-03 (GIAO MỤC TIÊU KPI)
---

### 20.1. Sơ đồ Tuần tự cho UC-KPI-03-01: Xem danh sách KPI đã giao theo chu kỳ
> **Mục tiêu ca sử dụng:** Theo dõi tình hình giao chỉ tiêu công việc cho từng cán bộ nhân viên trong từng chu kỳ đánh giá (Tháng, Quý, Năm).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập màn hình Giao KPI.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Giao KPI
    participant Ctrl as Bộ điều khiển Giao KPI
    participant DB as CSDL Giao KPI

    User->>UI: Truy cập màn hình Giao KPI và chọn Chu kỳ đánh giá
    UI->>Ctrl: Gửi yêu cầu lấy danh sách chỉ tiêu đã giao theo chu kỳ
    Ctrl->>DB: Truy vấn danh sách KPI (Mã NV, Họ tên, Phòng ban, Chỉ tiêu giao, Kết quả thực tế, Trọng số, Trạng thái)
    DB-->>Ctrl: Trả về danh sách phân bổ KPI
    Ctrl-->>UI: Hiển thị bảng tổng hợp giao KPI kèm số liệu thống kê
    UI->>UI: Trình bày danh sách nhân sự và tiến độ giao chỉ tiêu
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Trưởng bộ phận truy cập màn hình Giao KPI và lựa chọn chu kỳ làm việc.
- **Xử lý nghiệp vụ:** Lớp Điều khiển truy vấn toàn bộ danh sách KPI đã được phân bổ cho nhân viên trong chu kỳ đó.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu chu kỳ chưa có nhân viên nào được giao, hệ thống hiển thị thông báo chưa có dữ liệu và kích hoạt nút giao nhanh.
- **Kết thúc:** Bảng phân bổ KPI hiển thị đầy đủ thông tin chi tiết từng nhân sự.

---

### 20.2. Sơ đồ Tuần tự cho UC-KPI-03-02: Giao mục tiêu hàng loạt theo Phòng ban / Chức danh / Nhân sự
> **Mục tiêu ca sử dụng:** Giao bộ tiêu chí từ mẫu chuẩn (hoặc giao lẻ) cho hàng loạt nhân sự theo Phòng ban (`DEPARTMENT`), Chức danh (`POSITION`) hoặc danh sách nhân sự chọn; cho phép giao bổ sung chừng nào phiếu đánh giá chưa hoàn tất (`COMPLETED`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Giao KPI mới" và chọn phạm vi giao + Mẫu KPI.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Giao KPI
    participant Ctrl as Bộ điều khiển Giao KPI
    participant DB as CSDL Giao KPI & Đánh giá

    User->>UI: Chọn phạm vi (Phòng ban / Chức danh / Nhân sự cụ thể), Chọn Mẫu KPI & Chu kỳ
    UI->>Ctrl: Yêu cầu phân bổ bộ tiêu chí từ mẫu cho nhóm nhân sự đã chọn
    Ctrl->>DB: Kiểm tra PerformanceReview của các nhân sự trong chu kỳ có đang ở trạng thái COMPLETED
    DB-->>Ctrl: Trả về trạng thái phiếu đánh giá chu kỳ
    alt Chưa chốt hoàn tất đánh giá (Chưa COMPLETED)
        Ctrl->>DB: Lấy chi tiết các tiêu chí từ Mẫu KPI đã chọn
        DB-->>Ctrl: Trả về danh sách tiêu chí, hướng đo, đơn vị tính & trọng số
        Ctrl->>DB: Tạo mới / bổ sung các bản ghi KPI & khởi tạo PerformanceReview (nếu chưa có)
        DB-->>Ctrl: Xác nhận khởi tạo thành công
        Ctrl-->>UI: Thông báo giao KPI thành công cho danh sách nhân sự
        UI->>UI: Đóng biểu mẫu và cập nhật các dòng KPI mới lên bảng
    else Có nhân sự đã chốt đánh giá COMPLETED trong chu kỳ
        Ctrl-->>UI: Cảnh báo từ chối giao thêm vì kỳ đánh giá của nhân sự đã chốt COMPLETED
        UI->>UI: Hướng dẫn kiểm tra lại danh sách nhân sự đã chốt
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản lý chọn phạm vi nhân viên cần giao và áp dụng mẫu chuẩn hoặc tiêu chí lẻ.
- **Xử lý nghiệp vụ:** Hệ thống hỗ trợ giao hàng loạt theo Phòng ban, Chức danh hoặc danh sách nhân sự và chỉ chặn nếu nhân sự đã chốt kỳ đánh giá (`COMPLETED`).
- **Kết thúc:** Toàn bộ tiêu chí được phân bổ đồng bộ theo chu kỳ.

---

### 20.3. Sơ đồ Tuần tự cho UC-KPI-03-03: Thiết lập Target & Phân quyền bảo vệ Weight theo Role
> **Mục tiêu ca sử dụng:** Tùy biến chỉ tiêu phù hợp (`Target >= 0`, hỗ trợ tiêu chí `LOWER_IS_BETTER` có `target = 0`) và bảo vệ trọng số bằng phân quyền vai trò (chặn `EMPLOYEE` tự chỉnh Target/Weight).  
> **Tác nhân tương tác:** Quản trị viên (Admin) / Quản lý. | **Sự kiện kích hoạt:** Điều chỉnh chỉ tiêu Target hoặc Trọng số rồi nhấn Lưu.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Quản lý
    participant UI as Giao diện Giao KPI
    participant Ctrl as Bộ điều khiển Giao KPI
    participant DB as CSDL Giao KPI

    User->>UI: Nhập chỉ tiêu công việc (Target >= 0), hướng đo và Trọng số rồi nhấn Lưu
    UI->>Ctrl: Gửi yêu cầu cập nhật Target & Weight
    Ctrl->>Ctrl: Kiểm tra vai trò (chặn tài khoản EMPLOYEE tự sửa Target/Weight) & Target >= 0
    alt Hợp lệ quyền hạn và Target >= 0
        Ctrl->>DB: Lưu giá trị Target, Weight & tính lại tiến độ theo hướng đo
        DB-->>Ctrl: Xác nhận cập nhật an toàn
        Ctrl-->>UI: Thông báo lưu chỉ tiêu và cập nhật tiến độ thành công
        UI->>UI: Cập nhật bảng chỉ tiêu trên giao diện
    else Thiếu quyền hạn (EMPLOYEE) hoặc Target < 0
        Ctrl-->>UI: Cảnh báo từ chối thao tác hoặc giá trị Target âm không hợp lệ
        UI->>UI: Đánh dấu ô nhập liệu và hiển thị thông báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Trưởng bộ phận hoặc Admin điều chỉnh số liệu Target cụ thể cho nhân viên.
- **Xử lý nghiệp vụ:** Hệ thống cho phép `Target >= 0` (đáp ứng cả chỉ tiêu cần bằng 0 như lỗi/đi muộn) và kiểm tra vai trò để ngăn nhân viên tự ý sửa Target hoặc Weight.
- **Kết thúc:** Chỉ tiêu Target được lưu bảo mật và đồng bộ tiến độ.

---

### 20.4. Sơ đồ Tuần tự cho UC-KPI-03-04: Lọc & Phân trang bảng giao KPI (10 bản ghi/trang)
> **Mục tiêu ca sử dụng:** Tìm kiếm nhanh nhân sự theo tên/mã, lọc theo phòng ban và phân trang phía client (`10 bản ghi/trang`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhập từ khóa tìm kiếm hoặc bấm chọn trang phân trang.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Giao KPI

    User->>UI: Nhập từ khóa (Tên / Mã NV), chọn Bộ lọc phòng ban hoặc chọn trang
    UI->>UI: Lọc trên tập dữ liệu đã tải và cắt trang (PageSize = 10 bản ghi/trang)
    alt Có kết quả phù hợp
        UI->>UI: Hiển thị tối đa 10 bản ghi của trang hiện tại & thanh điều hướng trang
    else Không có bản ghi khớp bộ lọc
        UI->>UI: Hiển thị trạng thái không tìm thấy kết quả phù hợp
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhập thông tin tìm kiếm, chọn phòng ban hoặc chọn trang dữ liệu.
- **Xử lý nghiệp vụ:** Giao diện thực hiện lọc và phân trang client-side đúng 10 dòng mỗi trang.
- **Kết thúc:** Bảng dữ liệu hiển thị kết quả lọc chính xác theo trang.

---


## 21. SƠ ĐỒ TUẦN TỰ PHÂN HỆ PAY-01
---

### 21.1. Sơ đồ Tuần tự cho UC-PAY-01-01: Xem bảng lương tổng hợp nhân viên (17 cột UI LLA)
> **Mục tiêu ca sử dụng:** Theo dõi chi tiết thu nhập, các khoản khấu trừ tách riêng 3 quỹ bảo hiểm + Công đoàn và số tiền thực lĩnh của toàn công ty theo từng kỳ lương.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập màn hình Bảng lương tổng hợp.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Kỳ lương & Phiếu lương

    User->>UI: Chọn kỳ lương Tháng/Năm cần xem
    UI->>Ctrl: Gửi yêu cầu nạp dữ liệu bảng lương của kỳ chọn
    Ctrl->>DB: Truy vấn PayrollPeriod kèm danh sách Payslip, Nhân viên & trạng thái giữ lương
    DB-->>Ctrl: Trả về dữ liệu bảng lương và giải mã cấu trúc LLA_META
    Ctrl-->>UI: Phản hồi danh sách 17 cột UI (A–R) & tổng hợp quỹ lương kỳ
    UI->>UI: Hiển thị bảng lương chuẩn LLA với huy hiệu Tách chặng / Tạm giữ chi trả
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên chọn kỳ lương cần kiểm tra.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy vấn bảng lương và giải mã thông tin tách chặng, 3 quỹ bảo hiểm và công đoàn.
- **Kết thúc:** Bảng lương 17 cột UI hiển thị trực quan trên màn hình.

---

### 21.2. Sơ đồ Tuần tự cho UC-PAY-01-02: Chạy tính toán lương tự động Gross-to-Net (Chuẩn LLA 17 cột UI / 24 cột Excel)
> **Mục tiêu ca sử dụng:** Tính bảng lương cho toàn bộ nhân sự có hợp đồng hiệu lực trong kỳ (kể cả nhân sự nghỉ việc trong tháng / thanh toán phép dư), áp dụng công chuẩn động, tách chặng hợp đồng, phụ cấp mặc định `500.000đ` khi công > 0, thưởng KPI (Cột G), phạt Cột O chỉ ghi nhận không trừ Net, **3 quỹ bảo hiểm tách riêng (BHXH 8% + BHYT 1.5% trần 46,8 triệu; BHTN 1% trần 106,2 triệu theo NĐ 293/2025/NĐ-CP; độ trễ 3 tháng, mốc ngày 15, nghỉ >= 14 ngày)**, **Quỹ Công đoàn 100.000đ** và **không áp dụng thuế TNCN (`taxDeduction = 0`)**.  
> **Tác nhân tương tác:** Quản trị viên / Kế toán tiền lương (Admin / HR / Accountant). | **Sự kiện kích hoạt:** Nhấn "Tính lương kỳ này".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Công, Hợp đồng, OT & KPI

    User->>UI: Chọn Tháng/Năm và nhấn "Chạy tính lương"
    UI->>Ctrl: Gửi yêu cầu khởi tạo/tính toán bảng lương kỳ chọn
    Ctrl->>DB: Kiểm tra trạng thái khóa sổ kỳ lương & đọc bộ tham số động LLA
    DB-->>Ctrl: Trả về trạng thái kỳ lương & cấu hình tham số
    alt Kỳ lương chưa khóa sổ (DRAFT hoặc chưa tồn tại)
        Ctrl->>DB: Lấy công chuẩn động, chấm công, OT, KPI COMPLETED, quyết định & hợp đồng
        DB-->>Ctrl: Trả về dữ liệu đầu vào (gồm cả nhân sự nghỉ việc trong tháng)
        Ctrl->>Ctrl: Tách chặng thu nhập (Thực tập 800k/1.5tr -> Thử việc 85% -> Chính thức 100%)
        Ctrl->>Ctrl: Tính Phụ cấp mặc định 500k (0 công = 0đ), KPI Cột G, OT (150/200/300%) & Cột O chỉ ghi nhận
        Ctrl->>Ctrl: Kiểm tra mốc trễ 3 tháng, ngày 15 & nghỉ >= 14 ngày -> Trích riêng BHXH 8%, BHYT 1.5%, BHTN 1% & Công đoàn 100k
        Ctrl->>Ctrl: Tính Thực lĩnh Net = Gross - (BHXH + BHYT + BHTN) - Công đoàn - Tạm ứng (taxDeduction = 0)
        Ctrl->>DB: Lưu Phiếu lương (giữ cờ chỉnh tay) & gắn Tạm giữ nếu thiếu hồ sơ > 7 ngày lịch
        DB-->>Ctrl: Xác nhận lưu bảng lương thành công
        Ctrl-->>UI: Phản hồi kết quả tính lương 17 cột UI
        UI->>UI: Hiển thị bảng lương tổng hợp chi tiết
    else Kỳ lương đã khóa sổ (LOCKED)
        Ctrl-->>UI: Từ chối tính lại do kỳ lương đã bị khóa sổ
        UI->>UI: Hiển thị cảnh báo cần mở khóa sổ trước khi tính lại
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên kích hoạt chạy tính lương cho kỳ Tháng/Năm chưa khóa.
- **Xử lý nghiệp vụ:** Động cơ tính lương chạy công thức LLA đầy đủ (tách chặng, phụ cấp 500k khi công > 0, KPI Cột G, Cột O chỉ ghi nhận, 3 quỹ bảo hiểm tách riêng kèm trễ 3 tháng/ngày 15/nghỉ 14 ngày, Công đoàn 100k, không khấu trừ thuế TNCN).
- **Kết thúc:** Dữ liệu bảng lương được lưu ở trạng thái nháp (`DRAFT`) để kiểm tra trước khi khóa sổ.

---

### 21.3. Sơ đồ Tuần tự cho UC-PAY-01-03: Khóa / Mở khóa sổ kỳ lương (Strict Lockout Rule)
> **Mục tiêu ca sử dụng:** Chuyển đổi trạng thái kỳ lương (`DRAFT <-> LOCKED`) để đóng băng dữ liệu công/phép/OT/lương hoặc mở khóa khi cần điều chỉnh.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Khóa sổ kỳ lương" hoặc "Mở khóa sổ".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Kỳ lương

    User->>UI: Nhấn thao tác Khóa sổ hoặc Mở khóa sổ kỳ lương
    UI->>UI: Hiển thị hộp thoại xác nhận thay đổi trạng thái kỳ lương
    User->>UI: Xác nhận thực hiện
    UI->>Ctrl: Gửi yêu cầu chuyển đổi trạng thái kỳ lương (DRAFT <-> LOCKED)
    Ctrl->>DB: Kiểm tra sự tồn tại và trạng thái hiện tại của kỳ lương
    DB-->>Ctrl: Trả về trạng thái kỳ lương
    alt Chuyển sang Khóa sổ (LOCKED)
        Ctrl->>DB: Đặt cờ LOCKED (Chặn sửa công, phép, OT và chạy lại lương)
    else Mở khóa sổ (DRAFT)
        Ctrl->>DB: Đặt lại cờ DRAFT (Cho phép điều chỉnh và tính lại lương)
    end
    DB-->>Ctrl: Xác nhận cập nhật trạng thái thành công
    Ctrl-->>UI: Phản hồi trạng thái kỳ lương mới
    UI->>UI: Cập nhật huy hiệu Khóa / Mở khóa trên giao diện
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên yêu cầu khóa hoặc mở khóa sổ kỳ lương.
- **Xử lý nghiệp vụ:** Khi ở trạng thái `LOCKED`, toàn bộ nghiệp vụ chấm công, nghỉ phép, OT và tính lại lương trong tháng đó đều bị chặn tuyệt đối.
- **Kết thúc:** Trạng thái kỳ lương được cập nhật và hiển thị rõ ràng.

---

### 21.4. Sơ đồ Tuần tự cho UC-PAY-01-04: Tạm giữ / Mở khóa chi trả lương (Chậm hồ sơ > 7 ngày lịch)
> **Mục tiêu ca sử dụng:** Tự động tạm giữ chi trả lương đối với nhân viên mới quá **7 ngày lịch** chưa nộp đủ hồ sơ bắt buộc, và hỗ trợ mở khóa chi trả khi đã bổ sung đủ hoặc có phê duyệt BOD Override (khi kỳ lương chưa `LOCKED`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chạy tính lương (tự động giữ) hoặc nhấn "Mở khóa giữ lương".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương / Hội nhập
    participant Ctrl as Động cơ Tính lương & Hội nhập
    participant DB as CSDL Kỳ lương & Hồ sơ

    User->>UI: Kiểm tra phiếu lương bị gắn cờ Tạm giữ chi trả & chọn Mở khóa / Giữ lương
    UI->>Ctrl: Gửi yêu cầu kiểm tra điều kiện giữ/mở khóa chi trả lương
    Ctrl->>DB: Kiểm tra kỳ lương chưa KHÓA (DRAFT), tình trạng nộp hồ sơ hoặc BOD Override
    DB-->>Ctrl: Trả về trạng thái kỳ lương & kết quả đối soát hồ sơ
    alt Kỳ lương chưa LOCKED và (Đã đủ hồ sơ hoặc có BOD Override)
        Ctrl->>DB: Gỡ cờ Tạm giữ chi trả lương trên phiếu lương & ghi Audit Log
        DB-->>Ctrl: Xác nhận mở khóa chi trả thành công
        Ctrl-->>UI: Phản hồi đã mở khóa lệnh chi trả lương
        UI->>UI: Cập nhật trạng thái Sẵn sàng chi trả trên bảng lương
    else Chưa đủ hồ sơ quá 7 ngày lịch hoặc kỳ lương đã LOCKED
        Ctrl-->>UI: Duy trì trạng thái Tạm giữ hoặc báo lỗi kỳ lương đã khóa
        UI->>UI: Hiển thị cảnh báo yêu cầu bổ sung hồ sơ / BOD Override
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Hệ thống gắn cờ tạm giữ lương khi phát hiện nhân sự mới quá 7 ngày lịch chưa hoàn tất hồ sơ bắt buộc.
- **Xử lý nghiệp vụ:** Lệnh chi trả chỉ được mở khóa khi hồ sơ hoàn tất hoặc có phê duyệt ngoại lệ BOD Override và kỳ lương chưa khóa.
- **Kết thúc:** Trạng thái giữ/chi trả lương được kiểm soát chặt chẽ.

---

### 21.5. Sơ đồ Tuần tự cho UC-PAY-01-05: Xem chi tiết & Điều chỉnh tay phiếu lương điện tử (17 cột LLA)
> **Mục tiêu ca sử dụng:** Mở phiếu lương chi tiết của từng nhân viên (gồm phân rã chặng công, tách riêng BHXH 8% / BHYT 1.5% / BHTN 1%, Công đoàn 100k, Cột O chỉ ghi nhận, không thuế TNCN) để đối soát, điều chỉnh tay khi còn `DRAFT` hoặc in ấn.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấp vào dòng nhân viên trên bảng lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Phiếu lương

    User->>UI: Nhấp chọn dòng nhân viên để xem chi tiết phiếu lương
    UI->>Ctrl: Yêu cầu tải chi tiết phiếu lương & giải mã LLA_META
    Ctrl->>DB: Truy vấn Payslip kèm chi tiết tách chặng (splitSegments), 3 quỹ BH, Công đoàn & Cột O
    DB-->>Ctrl: Trả về dữ liệu phiếu lương chi tiết
    Ctrl-->>UI: Hiển thị hộp thoại Phiếu lương chuẩn LLA
    opt Kỳ lương còn DRAFT & Admin điều chỉnh tay (phụ cấp, ứng lương, Cột O...)
        User->>UI: Nhập khoản điều chỉnh tay & bấm Lưu
        UI->>Ctrl: Gửi cập nhật điều chỉnh tay phiếu lương
        Ctrl->>DB: Lưu giá trị chỉnh tay, tính lại Thực lĩnh Net & ghi Audit Log
        Ctrl-->>UI: Làm mới số liệu phiếu lương
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Kế toán/HR mở chi tiết phiếu lương của một nhân viên.
- **Xử lý nghiệp vụ:** Hệ thống bóc tách đầy đủ chặng lương, 3 quỹ bảo hiểm, quỹ công đoàn và cho phép chỉnh tay nếu kỳ lương chưa khóa.
- **Kết thúc:** Phiếu lương chi tiết được đối soát hoặc hiệu chỉnh chính xác.

---

### 21.6. Sơ đồ Tuần tự cho UC-PAY-01-06: Xuất Bảng lương Excel LLA 24 cột (`.xlsx`)
> **Mục tiêu ca sử dụng:** Kết xuất toàn bộ bảng lương tháng chuẩn Công ty LLA ra tệp Excel 24 cột (`BANG_LUONG_LLA_THANG_*.xlsx`) bao gồm thu nhập, tách 3 quỹ bảo hiểm, công đoàn, thực lĩnh Net và thông tin tài khoản ngân hàng của toàn bộ nhân sự trong kỳ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "Xuất Excel (.xlsx)" trên trang Bảng lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Bảng lương Tổng hợp

    User->>UI: Chọn kỳ lương và nhấn "Xuất Excel (.xlsx)"
    UI->>UI: Kiểm tra bảng lương kỳ đang xem có dữ liệu phiếu lương không
    alt Có dữ liệu bảng lương
        UI->>UI: Ánh xạ toàn bộ dòng phiếu lương sang cấu trúc 24 cột chuẩn Công ty LLA
        UI->>UI: Tạo tệp bảng tính .xlsx trực tiếp trên trình duyệt (BANG_LUONG_LLA_THANG_*.xlsx)
        UI->>UI: Kích hoạt tải tệp Excel về máy tính
    else Chưa có dữ liệu bảng lương
        UI->>UI: Thông báo cần chạy tính lương trước khi xuất tệp Excel
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Kế toán/HR bấm Xuất Excel bảng lương.
- **Xử lý nghiệp vụ:** Giao diện ánh xạ toàn bộ các dòng phiếu lương trong kỳ sang bảng Excel LLA đủ 24 cột và kết xuất tệp `.xlsx` tải xuống.
- **Kết thúc:** Tệp `BANG_LUONG_LLA_THANG_*.xlsx` sẵn sàng phục vụ lưu trữ và chuyển khoản chi trả.

---

### 21.7. Sơ đồ Tuần tự cho UC-PAY-01-07: Kiểm tra chéo dữ liệu trước khi khóa sổ kỳ lương
> **Mục tiêu ca sử dụng:** Quét tự động toàn bộ các điểm bất thường trước khi khóa sổ kỳ lương (đơn nghỉ phép/giải trình công/OT còn chờ duyệt, nhân sự thiếu tài khoản ngân hàng, nhân sự đang bị tạm giữ lương hoặc chưa tính phiếu lương) giúp Kế toán / HR xử lý dứt điểm trước khi đóng băng kỳ lương.  
> **Tác nhân tương tác:** Quản trị viên / Kế toán tiền lương (Admin / HR / Accountant). | **Sự kiện kích hoạt:** Nhấn "Kiểm tra trước khóa sổ" trên màn hình Bảng lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên / Kế toán
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Lương, Công, Phép & OT

    User->>UI: Chọn kỳ lương và nhấn "Kiểm tra trước khóa sổ"
    UI->>Ctrl: Gửi yêu cầu quét kiểm tra chéo dữ liệu kỳ lương
    Ctrl->>DB: Quét đơn nghỉ phép, giải trình công, đăng ký OT còn chờ duyệt trong kỳ
    Ctrl->>DB: Kiểm tra nhân sự thiếu số tài khoản ngân hàng, thiếu hợp đồng hoặc đang bị tạm giữ lương
    DB-->>Ctrl: Trả về danh sách các hạng mục cảnh báo và số lượng phát hiện
    Ctrl-->>UI: Phản hồi bảng kết quả kiểm tra chéo trước khóa sổ
    alt Không còn hạng mục cảnh báo tồn đọng
        UI->>UI: Hiển thị trạng thái Sẵn sàng khóa sổ kỳ lương
    else Còn đơn chờ duyệt hoặc thiếu thông tin chi trả
        UI->>UI: Liệt kê chi tiết từng nhóm cảnh báo để HR / Kế toán rà soát xử lý trước khi khóa
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Kế toán tiền lương / HR thực hiện bước kiểm tra chéo trước khi khóa sổ kỳ lương.
- **Xử lý nghiệp vụ:** Hệ thống quét chéo liên phân hệ (Chấm công, Nghỉ phép, OT, Hồ sơ ngân hàng, Tạm giữ lương) để phát hiện toàn bộ dữ liệu treo.
- **Kết thúc:** Đảm bảo kỳ lương chỉ khóa sổ khi số liệu đã sạch và đầy đủ.

---

### 21.8. Sơ đồ Tuần tự cho UC-PAY-01-08: Xuất bảng chuyển khoản ngân hàng & Biểu mẫu BHXH D02-LT
> **Mục tiêu ca sử dụng:** Kết xuất các biểu mẫu tài chính và bảo hiểm bổ sung cho kỳ lương gồm: (1) Danh sách chuyển khoản ngân hàng (tự động loại trừ các nhân sự đang bị tạm giữ chi trả lương); và (2) Danh sách báo tăng/giảm/điều chỉnh bảo hiểm xã hội theo mẫu D02-LT.  
> **Tác nhân tương tác:** Quản trị viên / Kế toán tiền lương (Admin / HR / Accountant). | **Sự kiện kích hoạt:** Chọn xuất "Bảng chuyển khoản ngân hàng" hoặc "Biểu mẫu BHXH D02-LT".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên / Kế toán
    participant UI as Giao diện Bảng lương Tổng hợp
    participant Ctrl as Động cơ Tính lương & Bảo hiểm
    participant DB as CSDL Kỳ lương, Hợp đồng & Nhân sự

    User->>UI: Chọn kỳ lương và nhấn xuất "Chuyển khoản ngân hàng" hoặc "BHXH D02-LT"
    UI->>Ctrl: Yêu cầu tổng hợp dữ liệu biểu mẫu tài chính / bảo hiểm mở rộng của kỳ
    Ctrl->>DB: Truy vấn phiếu lương, thông tin ngân hàng, cờ tạm giữ lương và biến động hợp đồng trong kỳ
    DB-->>Ctrl: Trả về dữ liệu phiếu lương và biến động đóng bảo hiểm
    alt Xuất Bảng chuyển khoản ngân hàng
        Ctrl->>Ctrl: Lọc bỏ các phiếu lương đang tạm giữ chi trả & tổng hợp STK, Ngân hàng, Thực lĩnh Net
        Ctrl-->>UI: Phản hồi dữ liệu danh sách chuyển khoản ngân hàng
        UI->>UI: Tạo và tải tệp Excel danh sách chuyển khoản ngân hàng
    else Xuất Biểu mẫu BHXH D02-LT
        Ctrl->>Ctrl: Tổng hợp danh sách nhân sự tăng mới, giảm nghỉ việc và điều chỉnh mức lương đóng BHXH
        Ctrl-->>UI: Phản hồi dữ liệu báo cáo biến động BHXH D02-LT
        UI->>UI: Tạo và tải tệp Excel biểu mẫu D02-LT nộp cơ quan Bảo hiểm xã hội
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Kế toán / C&B yêu cầu xuất tệp chuyển khoản ngân hàng hoặc báo cáo biến động bảo hiểm xã hội D02-LT của kỳ lương.
- **Xử lý nghiệp vụ:** Hệ thống loại trừ nhân sự đang tạm giữ lương khỏi danh sách chi trả ngân hàng và tự động phân loại tăng/giảm/điều chỉnh mức đóng BHXH.
- **Kết thúc:** Tệp Excel phục vụ chi trả lương và nộp cơ quan BHXH được tải về chính xác.

---


## 22. SƠ ĐỒ TUẦN TỰ PHÂN HỆ AST-01
---

### 22.1. Sơ đồ Tuần tự cho UC-AST-01-01: Xem lịch sử cấp phát tài sản theo nhân viên
> **Mục tiêu ca sử dụng:** Theo dõi các thiết bị mà mỗi nhân viên đang trực tiếp nắm giữ (`ACTIVE`) và lịch sử thu hồi / bồi thường (`RETURNED`, `DAMAGED`, `LOST`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Cấp phát & Thu hồi Tài sản.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Tài sản
    participant Ctrl as Bộ điều khiển Tài sản IT
    participant DB as CSDL Thiết bị và Biên bản

    User->>UI: Truy cập danh sách Cấp phát Tài sản & lọc theo nhân viên hoặc trạng thái
    UI->>Ctrl: Gửi yêu cầu lấy danh sách phân bổ tài sản
    Ctrl->>DB: Truy vấn AssetAssignment liên kết Asset, AssetModel & Employee
    DB-->>Ctrl: Trả về danh sách thiết bị đang giữ & lịch sử thu hồi
    Ctrl-->>UI: Phản hồi danh sách cấp phát kèm thông số Security Wipe / Bồi thường
    UI->>UI: Hiển thị bảng cấp phát theo nhân viên trực quan
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT hoặc HR mở danh sách cấp phát tài sản.
- **Xử lý nghiệp vụ:** Hệ thống truy xuất toàn bộ bản ghi bàn giao và thu hồi tài sản theo từng nhân viên.
- **Kết thúc:** Bảng cấp phát hiển thị rõ ai đang giữ thiết bị nào.

---

### 22.2. Sơ đồ Tuần tự cho UC-AST-01-02: Cấp phát tài sản theo Combo Preset & Lập Biên bản BM-01
> **Mục tiêu ca sử dụng:** Cấp phát trang thiết bị làm việc cho nhân viên theo 3 gói Combo Preset (`FULL_WORKSTATION`, `BASIC_SINGLE_MONITOR`, `MONITORS_ONLY`), tách riêng Arm và Bàn phím/Chuột (hỗ trợ 1 hoặc 2 màn hình), khóa nguyên tử chống cấp phát trùng (`AVAILABLE -> ASSIGNED`) và xuất biên bản BM-01.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Cấp phát thiết bị".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Tài sản
    participant Ctrl as Bộ điều khiển Tài sản IT
    participant DB as CSDL Thiết bị và Biên bản

    User->>UI: Nhấn "+ Cấp phát thiết bị", chọn Nhân viên & gói Combo Preset (FULL / BASIC / MONITORS_ONLY)
    UI->>Ctrl: Yêu cầu nạp danh sách thiết bị đang Sẵn sàng (AVAILABLE) theo từng chủng loại
    Ctrl->>DB: Truy vấn danh sách thiết bị trạng thái AVAILABLE theo từng nhóm
    DB-->>Ctrl: Trả về danh sách Case, Màn hình (1-2 chiếc), Arm, Bàn phím/Chuột khả dụng
    Ctrl-->>UI: Hiển thị danh sách thiết bị sẵn sàng theo gói Combo Preset
    User->>UI: Chọn các thiết bị tương ứng, ngày bàn giao & nhấn Xác nhận cấp phát
    UI->>Ctrl: Gửi danh sách tài sản cần cấp phát cho nhân viên
    Ctrl->>DB: Giao dịch nguyên tử: Kiểm tra và khóa các thiết bị đang AVAILABLE -> ASSIGNED
    alt Tất cả thiết bị đều đang AVAILABLE (Không bị trùng)
        Ctrl->>DB: Tạo các bản ghi AssetAssignment (ACTIVE) & ghi Audit Log
        DB-->>Ctrl: Xác nhận cấp phát thành công
        Ctrl-->>UI: Phản hồi hoàn tất cấp phát kèm dữ liệu in Biên bản BM-01 (BBBG-LLA)
        UI->>UI: Cập nhật bảng cấp phát và mở tùy chọn in Biên bản BM-01
    else Có thiết bị vừa được cấp phát bởi phiên khác (không còn AVAILABLE)
        Ctrl-->>UI: Hoàn tác giao dịch & báo lỗi xung đột thiết bị đã có người giữ
        UI->>UI: Yêu cầu chọn thiết bị AVAILABLE khác
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT chọn gói combo cấp phát và từng thiết bị sẵn sàng trong kho.
- **Xử lý nghiệp vụ:** Giao dịch cập nhật nguyên tử đảm bảo 1 thiết bị không bao giờ bị cấp phát đồng thời cho 2 người, sau đó sinh biên bản bàn giao mẫu BM-01.
- **Kết thúc:** Nhân viên nhận thiết bị hợp lệ và biên bản BM-01 sẵn sàng in lưu.

---

### 22.3. Sơ đồ Tuần tự cho UC-AST-01-03: Thu hồi Thiết bị lẻ hoặc Hàng loạt (Batch Return & BM-02)
> **Mục tiêu ca sử dụng:** Thu hồi 1 hoặc nhiều thiết bị cùng lúc khi nhân sự nghỉ việc hoặc đổi thiết bị, cập nhật trạng thái thiết bị về kho và lập Biên bản Thu hồi BM-02.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn 1 hoặc nhiều bản ghi cấp phát `ACTIVE` và nhấn "Thu hồi".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Tài sản
    participant Ctrl as Bộ điều khiển Tài sản IT
    participant DB as CSDL Thiết bị và Biên bản

    User->>UI: Chọn 1 hoặc nhiều thiết bị đang giữ (ACTIVE) và nhấn "Thu hồi"
    UI->>UI: Hiển thị hộp thoại nhập tình trạng sau thu hồi, Security Wipe & ghi chú
    User->>UI: Xác nhận thu hồi thiết bị
    UI->>Ctrl: Gửi yêu cầu thu hồi đơn lẻ hoặc thu hồi hàng loạt (Batch Return)
    Ctrl->>DB: Kiểm tra các AssetAssignment đều đang ở trạng thái ACTIVE
    alt Hợp lệ trạng thái ACTIVE
        Ctrl->>DB: Cập nhật AssetAssignment -> RETURNED (hoặc DAMAGED/LOST), cập nhật Asset về AVAILABLE / MAINTENANCE / LOST
        Ctrl->>DB: Ghi Audit Log thu hồi & giải phóng điều kiện nợ tài sản
        DB-->>Ctrl: Xác nhận thu hồi hoàn tất
        Ctrl-->>UI: Phản hồi thu hồi thành công & mở Biên bản Thu hồi BM-02
        UI->>UI: Làm mới danh sách thiết bị đang cấp phát
    else Bản ghi đã được thu hồi trước đó
        Ctrl-->>UI: Báo lỗi bản ghi không còn ở trạng thái đang cấp phát
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT chọn thu hồi một hoặc hàng loạt thiết bị từ nhân viên.
- **Xử lý nghiệp vụ:** Cập nhật đồng bộ tình trạng bàn giao và trạng thái thiết bị trong kho, đồng thời hỗ trợ xuất biên bản BM-02.
- **Kết thúc:** Tài sản được nhập lại kho và gỡ công nợ bàn giao.

---

### 22.4. Sơ đồ Tuần tự cho UC-AST-01-04: Xử lý Bồi thường thiệt hại tài sản (Điều 129 BLLĐ)
> **Mục tiêu ca sử dụng:** Ghi nhận mức bồi thường tài chính (`compensationAmount`) và chuyển trạng thái thiết bị (`nextAssetStatus`: `AVAILABLE` / `DAMAGED` / `LOST`) khi thu hồi thiết bị bị hư hỏng hoặc mất mát.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn tình trạng Hư hỏng / Mất mát và nhập số tiền bồi thường khi thu hồi.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quản lý Tài sản
    participant Ctrl as Bộ điều khiển Tài sản IT
    participant DB as CSDL Thiết bị và Biên bản

    User->>UI: Khi thu hồi, chọn tình trạng Hư hỏng (DAMAGED) / Mất (LOST), nhập Tiền bồi thường & nextAssetStatus
    UI->>Ctrl: Gửi dữ liệu thu hồi kèm mức bồi thường theo Điều 129 BLLĐ
    Ctrl->>Ctrl: Kiểm tra số tiền bồi thường hợp lệ (>= 0) & trạng thái đích hợp lệ
    alt Hợp lệ
        Ctrl->>DB: Lưu compensationAmount vào AssetAssignment (DAMAGED/LOST) & cập nhật Asset (DAMAGED/LOST)
        Ctrl->>DB: Ghi Audit Log trách nhiệm vật chất & cập nhật dữ liệu quyết toán
        DB-->>Ctrl: Xác nhận lưu thành công
        Ctrl-->>UI: Phản hồi ghi nhận bồi thường thiệt hại tài sản thành công
        UI->>UI: Hiển thị số tiền bồi thường trên lịch sử cấp phát & quyết toán
    else Số tiền bồi thường âm hoặc không hợp lệ
        Ctrl-->>UI: Báo lỗi mức bồi thường không hợp lệ
        UI->>UI: Yêu cầu nhập lại số tiền hợp lệ
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT ghi nhận thiết bị hư hỏng hoặc mất khi làm thủ tục thu hồi.
- **Xử lý nghiệp vụ:** Hệ thống lưu khoản bồi thường vật chất gắn với biên bản thu hồi và chuyển trạng thái tài sản tương ứng để phục vụ quyết toán Điều 129 BLLĐ.
- **Kết thúc:** Công nợ bồi thường được ghi nhận minh bạch.

---

### 22.5. Sơ đồ Tuần tự cho UC-AST-01-05: Xác nhận Xóa an toàn dữ liệu công vụ (Security Wipe)
> **Mục tiêu ca sử dụng:** Ghi nhận cờ xác nhận xóa sạch dữ liệu công vụ (`securityWiped` + ghi chú xóa dữ liệu) trên biên bản thu hồi tài sản `BM-02`, không xóa bản ghi thiết bị khỏi hệ thống.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Tích chọn "Đã xóa sạch dữ liệu (Security Wipe)" khi thu hồi thiết bị.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Thu hồi Tài sản
    participant Ctrl as Bộ điều khiển Tài sản IT
    participant DB as CSDL Thiết bị và Biên bản

    User->>UI: Tích chọn xác nhận Security Wipe và nhập ghi chú xóa dữ liệu (dataWipeNotes)
    UI->>Ctrl: Gửi thông tin xác nhận xóa dữ liệu cùng lệnh thu hồi thiết bị (BM-02)
    Ctrl->>DB: Kiểm tra thiết bị đang được cấp phát cho nhân viên
    DB-->>Ctrl: Trả về thông tin thiết bị và người giữ
    alt Xác nhận xóa dữ liệu hợp lệ
        Ctrl->>DB: Cập nhật cờ Đã xóa dữ liệu (securityWiped = true) và ghi chú trên biên bản
        Ctrl->>DB: Đưa thiết bị về kho ở trạng thái Sẵn sàng cấp phát
        DB-->>Ctrl: Xác nhận hoàn tất lưu biên bản thu hồi
        Ctrl-->>UI: Phản hồi thu hồi và xác nhận Security Wipe thành công
        UI->>UI: Hiển thị huy hiệu Đã xóa an toàn dữ liệu trên lịch sử thiết bị
    else Thiếu thông tin thu hồi hợp lệ
        Ctrl-->>UI: Báo lỗi dữ liệu thu hồi không hợp lệ
        UI->>UI: Yêu cầu kiểm tra lại thông tin biên bản
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thực hiện thu hồi thiết bị và xác nhận đã xóa sạch dữ liệu công vụ.
- **Xử lý nghiệp vụ:** Hệ thống gắn cờ `securityWiped` và lưu ghi chú xử lý dữ liệu kèm biên bản `BM-02`, đồng thời đưa thiết bị về kho sẵn sàng cấp phát (không xóa cứng tài sản).
- **Kết thúc:** Tài sản được thu hồi an toàn và tuân thủ bảo mật dữ liệu.

---


## 23. SƠ ĐỒ TUẦN TỰ PHÂN HỆ AST-02 (KHO THIẾT BỊ & DANH MỤC SKU)
---

### 23.1. Sơ đồ Tuần tự cho UC-AST-02-01: Xem danh mục kho thiết bị & Tình trạng sử dụng
> **Mục tiêu ca sử dụng:** Theo dõi toàn bộ số lượng trang thiết bị hiện có trong kho công ty (ẩn các máy đã xóa mềm `isDeleted = true`), liên kết danh mục SKU (`AssetModel`) và tình trạng cấp phát.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Truy cập phân hệ Kho Thiết bị.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Kho thiết bị
    participant Ctrl as Bộ điều khiển Kho thiết bị
    participant DB as CSDL Kho thiết bị & SKU

    User->>UI: Truy cập danh mục kho thiết bị
    UI->>Ctrl: Gửi yêu cầu lấy danh sách thiết bị, danh mục SKU (AssetModel) và hiện trạng
    Ctrl->>DB: Truy vấn bảng Asset (chưa xóa mềm isDeleted=false) kèm AssetModel & người giữ
    DB-->>Ctrl: Trả về danh sách trang thiết bị trong kho
    Ctrl-->>UI: Hiển thị bảng kho tài sản cùng bộ lọc tình trạng (AVAILABLE / ASSIGNED / MAINTENANCE / DAMAGED / LOST)
    UI->>UI: Trình bày chi tiết danh mục thiết bị định danh theo Mã tài sản (code)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT truy cập giao diện Kho thiết bị.
- **Xử lý nghiệp vụ:** Lớp Điều khiển truy vấn thiết bị chưa xóa mềm kèm danh mục chuẩn SKU (`AssetModel`) và người đang nắm giữ.
- **Kết thúc:** Bảng danh mục thiết bị hiển thị rõ ràng từng tài sản theo Mã tài sản và trạng thái thực tế.

---

### 23.2. Sơ đồ Tuần tự cho UC-AST-02-02: Nhập mới / Nhập hàng loạt thiết bị theo Mã tài sản & SKU
> **Mục tiêu ca sử dụng:** Nhập kho đơn lẻ hoặc theo lô (`quantity`) từ danh mục chuẩn SKU (`AssetModel`), hoặc nhập hàng loạt từ Excel (`Bulk Import`), kiểm soát tính duy nhất của Mã tài sản (`code`).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Thêm tài sản" hoặc "Import Excel Tài sản".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Kho thiết bị
    participant Ctrl as Bộ điều khiển Kho thiết bị
    participant DB as CSDL Kho thiết bị & SKU

    User->>UI: Chọn Thêm tài sản (chọn SKU / nhập Mã tài sản, Số lượng lô) hoặc chọn Import Excel
    UI->>Ctrl: Gửi thông tin nhập kho thiết bị mới / danh sách dòng Excel
    Ctrl->>DB: Kiểm tra Mã tài sản (code) có bị trùng lặp trong hệ thống không
    DB-->>Ctrl: Kết quả kiểm tra tính duy nhất của Mã tài sản
    alt Mã tài sản (code) hợp lệ và chưa từng tồn tại
        Ctrl->>DB: Tạo 1 hoặc nhiều bản ghi Asset (theo số lượng lô) ở trạng thái AVAILABLE & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu thiết bị thành công
        Ctrl-->>UI: Thông báo nhập kho thiết bị mới thành công
        UI->>UI: Đóng hộp thoại và cập nhật thiết bị mới lên bảng kho
    else Mã tài sản (code) đã tồn tại trong CSDL
        Ctrl-->>UI: Cảnh báo Mã tài sản bị trùng lặp với thiết bị đã có
        UI->>UI: Đánh dấu lỗi trùng Mã và yêu cầu điều chỉnh
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ IT nhập mới thiết bị theo SKU/lô hoặc tải lên tệp Excel nhập kho hàng loạt.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực tính duy nhất của Mã tài sản (`code`) trước khi sinh các bản ghi `Asset` ở trạng thái `AVAILABLE`.
- **Kết thúc:** Thiết bị mới được nhập kho sẵn sàng cấp phát.

---

### 23.3. Sơ đồ Tuần tự cho UC-AST-02-03: Quy trình Bảo dưỡng thiết bị 2 bước (Đưa đi bảo dưỡng & Hoàn tất nhập kho)
> **Mục tiêu ca sử dụng:** Bước 1: Chuyển thiết bị sang `MAINTENANCE` (nếu đang cấp phát thì tự động đóng phiên cấp phát sang `DAMAGED`). Bước 2: Nghiệm thu hoàn tất bảo dưỡng ghi nhận chi phí sửa chữa (`maintenanceCost`) và đưa thiết bị về `AVAILABLE`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chuyển trạng thái Bảo dưỡng hoặc nhấn "Hoàn tất bảo dưỡng".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Kho thiết bị
    participant Ctrl as Bộ điều khiển Kho thiết bị
    participant DB as CSDL Kho thiết bị

    User->>UI: Chọn thao tác (Bước 1: Đưa đi bảo dưỡng MAINTENANCE / Bước 2: Hoàn tất bảo dưỡng)
    alt Bước 1: Chuyển thiết bị đi bảo dưỡng (MAINTENANCE)
        UI->>Ctrl: Gửi yêu cầu đưa thiết bị vào trạng thái MAINTENANCE kèm ghi chú
        Ctrl->>DB: Đặt Asset -> MAINTENANCE; nếu đang cấp phát ACTIVE thì tự động đóng AssetAssignment -> DAMAGED
        DB-->>Ctrl: Xác nhận cập nhật trạng thái bảo dưỡng
        Ctrl-->>UI: Phản hồi thiết bị đã chuyển sang Đang bảo dưỡng
    else Bước 2: Nghiệm thu hoàn tất bảo dưỡng
        User->>UI: Nhập chi phí bảo dưỡng (maintenanceCost) & ghi chú kỹ thuật
        UI->>Ctrl: Gửi lệnh hoàn tất bảo dưỡng
        Ctrl->>DB: Lưu maintenanceCost, cập nhật Asset về AVAILABLE & ghi Audit Log
        DB-->>Ctrl: Xác nhận hoàn tất bảo dưỡng
        Ctrl-->>UI: Phản hồi thiết bị đã trở lại kho Sẵn sàng (AVAILABLE)
    end
    UI->>UI: Làm mới trạng thái thiết bị trên bảng kho
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ kỹ thuật IT thực hiện đưa máy đi sửa hoặc nghiệm thu sau sửa chữa.
- **Xử lý nghiệp vụ:** Hỗ trợ quy trình 2 bước rõ ràng: chuyển `MAINTENANCE` (tự đóng phiên cấp phát nếu đang cho mượn) và nghiệm thu nhập lại `AVAILABLE` kèm chi phí bảo dưỡng.
- **Kết thúc:** Trạng thái và chi phí bảo dưỡng thiết bị được lưu vết đầy đủ.

---

### 23.4. Sơ đồ Tuần tự cho UC-AST-02-04: Xóa mềm / Thanh lý thiết bị khỏi kho (`isDeleted` + `DISPOSED`)
> **Mục tiêu ca sử dụng:** Thanh lý/xóa mềm thiết bị đã hết khấu hao hoặc hư hỏng nặng (`isDeleted = true`, `status = 'DISPOSED'`), chỉ chặn khi thiết bị vẫn còn lượt cấp phát đang `ACTIVE`.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn thiết bị và nhấn "Xóa / Thanh lý tài sản".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Kho thiết bị
    participant Ctrl as Bộ điều khiển Kho thiết bị
    participant DB as CSDL Kho thiết bị

    User->>UI: Nhấn "Xóa / Thanh lý tài sản" và xác nhận trong hộp thoại
    UI->>Ctrl: Gửi lệnh xóa mềm / thanh lý tài sản
    Ctrl->>DB: Kiểm tra thiết bị có còn AssetAssignment ở trạng thái ACTIVE không
    DB-->>Ctrl: Trả về trạng thái bàn giao của thiết bị
    alt Không còn lượt cấp phát ACTIVE
        Ctrl->>DB: Xóa mềm thiết bị (đặt isDeleted = true và status = DISPOSED) & ghi Audit Log
        DB-->>Ctrl: Xác nhận hoàn tất xóa mềm
        Ctrl-->>UI: Thông báo thanh lý thiết bị thành công
        UI->>UI: Ẩn thiết bị khỏi danh sách kho vận hành
    else Vẫn còn bản ghi cấp phát đang ACTIVE
        Ctrl-->>UI: Từ chối thanh lý: Yêu cầu thu hồi tài sản từ nhân viên trước
        UI->>UI: Hiển thị thông báo yêu cầu thu hồi thiết bị trước
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Cán bộ quản lý thực hiện thanh lý/xóa mềm thiết bị cũ hỏng.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực không còn phiên cấp phát `ACTIVE`, sau đó đặt `isDeleted = true` và `status = 'DISPOSED'` để bảo toàn dữ liệu lịch sử.
- **Kết thúc:** Tài sản được loại khỏi danh sách sẵn sàng cấp phát.

---


## 24. SƠ ĐỒ TUẦN TỰ PHÂN HỆ OFFB-01
---

### 24.1. Sơ đồ Tuần tự cho UC-OFFB-01-01: Khởi tạo hồ sơ thôi việc (Sinh 13 đầu việc 4 nhóm)
> **Mục tiêu ca sử dụng:** Tiếp nhận yêu cầu thôi việc, ấn định ngày nghỉ việc dự kiến (`resignationDate`) và tự động sinh bộ 13 đầu việc bàn giao chia theo 4 nhóm (`Công việc`, `IT`, `Hành chính`, `Nhân sự`); các tính toán chi tiết Điều 35 và tiền phép dư `estimatedLeavePay` được thực hiện khi mở hồ sơ chi tiết.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhấn "+ Khởi tạo hồ sơ thôi việc".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quy trình Thôi việc
    participant Ctrl as Bộ điều khiển Thôi việc
    participant DB as CSDL Thôi việc & Checklist

    User->>UI: Chọn nhân viên, ngày nghỉ việc dự kiến, lý do nghỉ và nhấn Xác nhận
    UI->>Ctrl: Gửi yêu cầu khởi tạo hồ sơ thôi việc
    Ctrl->>DB: Kiểm tra nhân viên chưa ở trạng thái RESIGNED & chưa có hồ sơ thôi việc đang mở
    DB-->>Ctrl: Trả về trạng thái nhân viên
    alt Nhân sự đang làm việc và chưa có hồ sơ thôi việc
        Ctrl->>DB: Cập nhật resignationDate, resignationReason & tự động sinh 13 đầu việc 4 nhóm (Công việc, IT, Hành chính, Nhân sự)
        Ctrl->>DB: Ghi Audit Log khởi tạo Offboarding
        DB-->>Ctrl: Xác nhận khởi tạo hồ sơ và 13 đầu việc thành công
        Ctrl-->>UI: Phản hồi tạo hồ sơ thành công (tự tính báo trước & phép dư khi mở Chi tiết)
        UI->>UI: Hiển thị danh sách 13 đầu việc bàn giao 4 nhóm
    else Nhân viên đã nghỉ việc (RESIGNED) hoặc ngày không hợp lệ
        Ctrl-->>UI: Từ chối khởi tạo và báo lỗi chi tiết
        UI->>UI: Hiển thị thông báo lỗi trên màn hình
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên khởi tạo hồ sơ thôi việc cho nhân sự.
- **Xử lý nghiệp vụ:** Bộ điều khiển ghi nhận ngày làm việc cuối cùng và tự động sinh bộ 13 hạng mục bàn giao chuẩn 4 nhóm (còn số liệu Điều 35 và tiền phép dư tính khi mở màn hình Chi tiết).
- **Kết thúc:** Hồ sơ thôi việc sẵn sàng theo dõi tiến độ bàn giao.

---

### 24.2. Sơ đồ Tuần tự cho UC-OFFB-01-02: Chốt chặn bàn giao Tài sản & Tùy chọn `allowIncomplete` Checklist
> **Mục tiêu ca sử dụng:** Kiểm soát bàn giao 13 đầu việc của 4 nhóm và đặt **chốt chặn cứng thu hồi 100% tài sản** (`activeAssets = 0`), đồng thời hỗ trợ tùy chọn `allowIncomplete` khi HR có lý do xác nhận bỏ qua đầu việc checklist còn thiếu.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Đánh dấu hoàn thành checklist hoặc nhấn "Hoàn tất thôi việc".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quy trình Thôi việc
    participant Ctrl as Bộ điều khiển Thôi việc
    participant DB as CSDL Checklist & Tài sản

    User->>UI: Cập nhật tiến độ 13 đầu việc và nhấn "Hoàn tất thủ tục thôi việc (Finalize)"
    UI->>Ctrl: Gửi yêu cầu kiểm tra chốt chặn bàn giao (kèm cờ allowIncomplete nếu chọn)
    Ctrl->>DB: Quét danh sách tài sản nhân viên đang giữ (ACTIVE) & kiểm tra trạng thái 13 đầu việc
    DB-->>Ctrl: Trả về số tài sản chưa thu hồi (activeAssets) và số đầu việc chưa xong
    alt Còn tài sản chưa thu hồi (activeAssets > 0)
        Ctrl-->>UI: CHẶN CỨNG: Tuyệt đối không cho chốt nghỉ khi còn tài sản chưa trả
        UI->>UI: Hiển thị cảnh báo yêu cầu thu hồi thiết bị tại Kho tài sản trước
    else Hết nợ tài sản nhưng còn checklist chưa xong (chưa bật allowIncomplete)
        Ctrl-->>UI: Nhắc xác nhận còn đầu việc chưa xong (cho phép xác nhận ngoại lệ allowIncomplete)
        UI->>UI: Hiển thị hộp thoại cảnh báo xác nhận
    else Đã trả sạch tài sản và hoàn tất checklist (hoặc xác nhận allowIncomplete = true)
        Ctrl-->>UI: Xác nhận đủ điều kiện chuyển sang bước chốt & khóa tài khoản
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên bấm Hoàn tất thủ tục thôi việc.
- **Xử lý nghiệp vụ:** Tài sản chưa thu hồi (`activeAssets > 0`) luôn bị chặn cứng; các đầu việc checklist có thể xác nhận hoàn tất hoặc bỏ qua có chủ đích qua cờ `allowIncomplete`.
- **Kết thúc:** Bảo đảm 100% không thất thoát tài sản doanh nghiệp.

---

### 24.3. Sơ đồ Tuần tự cho UC-OFFB-01-03: Khóa an ninh tài khoản (Finalize, Cutoff thủ công & Cron 18:00 UTC+7)
> **Mục tiêu ca sử dụng:** Vô hiệu hóa tài khoản đăng nhập (`isActive = false`), chấm dứt hợp đồng (`TERMINATED`) và chuyển `Employee -> RESIGNED` ngay khi nhấn Finalize, hoặc tự động quét qua **Cron 18:00 hàng ngày UTC+7** / **nút kích hoạt Cutoff thủ công** cho các nhân sự đã đến ngày nghỉ việc `resignationDate`.  
> **Tác nhân tương tác:** Quản trị viên (Admin) / Hệ thống Cron 18H. | **Sự kiện kích hoạt:** Nhấn "Finalize", bấm "Khóa an ninh hàng loạt" hoặc Cron chạy lúc 18:00 (UTC+7).

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Cron 18:00 UTC+7
    participant UI as Giao diện Thôi việc / Lịch tự động
    participant Ctrl as Bộ điều khiển Thôi việc (OffboardingCutoffJob)
    participant DB as CSDL Nhân sự, HĐ & Tài khoản

    User->>UI: Nhấn "Hoàn tất thôi việc (Finalize)", bấm Cutoff thủ công hoặc Cron 18:00 UTC+7 tự kích hoạt
    UI->>Ctrl: Gửi lệnh chốt thôi việc hoặc chạy quét cutoff (runDailySecurityCutoff)
    Ctrl->>DB: Kiểm tra cờ AUTO_LOCK_RESIGNED_ACCOUNTS, activeAssets = 0 & hạn resignationDate <= hôm nay
    DB-->>Ctrl: Trả về danh sách nhân sự đủ điều kiện khóa an ninh
    alt Đủ điều kiện chốt / đến hạn nghỉ việc
        Ctrl->>DB: Giao dịch nguyên tử chốt thôi việc
        Ctrl->>DB: Chuyển trạng thái nhân viên thành Đã nghỉ việc (RESIGNED)
        Ctrl->>DB: Chấm dứt các hợp đồng lao động đang hiệu lực (TERMINATED)
        opt Tham số AUTO_LOCK_RESIGNED_ACCOUNTS = true
            Ctrl->>DB: Khóa tài khoản đăng nhập ngay lập tức (Account.isActive = false)
        end
        Ctrl->>DB: Ghi Audit Log (thủ công hoặc SYSTEM_18H_CRON)
        DB-->>Ctrl: Xác nhận hoàn tất giao dịch
        Ctrl-->>UI: Thông báo hoàn tất thôi việc & vô hiệu hóa tài khoản thành công
    else Còn tài sản chưa thu hồi (activeAssets > 0)
        Ctrl-->>UI: Bỏ qua / Chặn khóa & cảnh báo còn tài sản chưa hoàn trả
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** HR chốt hoàn tất thôi việc, kích hoạt quét thủ công hoặc hệ thống Cron chạy định kỳ vào 18:00 UTC+7 mỗi ngày.
- **Xử lý nghiệp vụ:** Chỉ xử lý khi nhân sự không còn nợ tài sản, chuyển trạng thái `RESIGNED`, đóng hợp đồng `TERMINATED` và đặt `Account.isActive = false` nếu bật tự động khóa.
- **Kết thúc:** Quyền truy cập của nhân sự nghỉ việc được thu hồi tự động và đúng hạn.

---

### 24.4. Sơ đồ Tuần tự cho UC-OFFB-01-04: Quyết toán Thôi việc theo Điều 35 & Điều 48 BLLĐ
> **Mục tiêu ca sử dụng:** Tính toán quyết toán thôi việc dựa trên ngày phép năm còn dư chưa nghỉ hết và kiểm tra nghĩa vụ báo trước theo Điều 35, Điều 48 BLLĐ.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Xem hoặc cập nhật bảng quyết toán trên hồ sơ thôi việc.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Quy trình Thôi việc
    participant Ctrl as Bộ điều khiển Thôi việc
    participant DB as CSDL Thôi việc, Phép & Lương

    User->>UI: Mở tab Quyết toán thôi việc của nhân sự
    UI->>Ctrl: Yêu cầu tính toán các khoản quyết toán thôi việc
    Ctrl->>DB: Truy xuất lương cơ bản, số ngày phép năm còn dư và dữ liệu báo trước Điều 35
    DB-->>Ctrl: Trả về thông số lương, phép dư và số ngày báo trước
    alt Đủ dữ liệu lương và hợp đồng hợp lệ
        Ctrl->>Ctrl: Tính tiền phép năm chưa nghỉ hết (estimatedLeavePay)
        opt Nếu vi phạm nghĩa vụ báo trước Điều 35 BLLĐ
            Ctrl->>Ctrl: Ghi nhận cảnh báo/khấu trừ nghĩa vụ báo trước theo Điều 35
        end
        Ctrl-->>UI: Phản hồi bảng chi tiết quyết toán thôi việc theo Điều 48 BLLĐ
        UI->>UI: Hiển thị số tiền thanh toán phép dư và ghi chú quyết toán
    else Thiếu thông tin hợp đồng hoặc ngày phép không khả dụng
        Ctrl-->>UI: Trả về thông báo thiếu căn cứ tính quyết toán
        UI->>UI: Hiển thị hướng dẫn kiểm tra lại hợp đồng / quỹ phép
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên mở thông tin quyết toán của hồ sơ thôi việc.
- **Xử lý nghiệp vụ:** Bộ điều khiển tính toán khoản thanh toán ngày phép năm chưa sử dụng và đối chiếu thời gian báo trước theo Điều 35, Điều 48 BLLĐ.
- **Kết thúc:** Cung cấp số liệu quyết toán minh bạch cho bộ phận kế toán chi trả.

---


## 25. SƠ ĐỒ TUẦN TỰ PHÂN HỆ SYS-01
---

### 25.1. Sơ đồ Tuần tự cho UC-SYS-01-01: Xem Dashboard Tổng quan & Báo cáo Phân tích 7 Tab (HR Analytics & DSS)
> **Mục tiêu ca sử dụng:** Cung cấp màn hình Tổng quan điều hành (`Dashboard`) và Trung tâm Báo cáo Phân tích (`ReportsDashboard`) gồm **7 tab** (Định biên, Quỹ lương & Chi phí, Nhân khẩu & Cơ cấu, Tài sản, Tuyển dụng & Quyết định, Chuyên cần & Nghỉ phép, KPI) cùng chức năng xuất tệp **Excel 8 sheet** chuẩn DSS.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở Tổng quan hoặc Trung tâm Báo cáo DSS.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Dashboard & Báo cáo DSS
    participant Ctrl as Bộ điều khiển Báo cáo & Tổng quan
    participant DB as CSDL Toàn hệ thống

    User->>UI: Truy cập màn hình Tổng quan điều hành hoặc Báo cáo Phân tích 7 Tab
    UI->>Ctrl: Gửi yêu cầu tổng hợp số liệu điều hành & báo cáo DSS (kèm tháng lọc nếu có)
    Ctrl->>DB: Truy vấn đa phân hệ (Phòng ban, Quỹ lương 3 quỹ BH/Công đoàn, Nhân khẩu, Tài sản, Tuyển dụng, Công, KPI)
    DB-->>Ctrl: Trả về dữ liệu thô đa chiều từ các phân hệ
    Ctrl->>Ctrl: Tính toán KPI điều hành, xu hướng quỹ lương 6 kỳ & phễu tuyển dụng
    Ctrl-->>UI: Phản hồi gói dữ liệu tổng quan và 7 Tab báo cáo chuyên sâu
    UI->>UI: Hiển thị biểu đồ & thẻ chỉ số trên 7 Tab (hỗ trợ Xuất Excel 8 sheet)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên truy cập Dashboard hoặc Báo cáo Tổng hợp DSS.
- **Xử lý nghiệp vụ:** Hệ thống tổng hợp số liệu liên thông từ toàn bộ các phân hệ, trình bày qua 7 tab và cho phép kết xuất báo cáo Excel 8 sheet.
- **Kết thúc:** Ban lãnh đạo nắm bắt toàn diện chỉ số vận hành nhân sự.

---

### 25.2. Sơ đồ Tuần tự cho UC-SYS-01-02: Điều chỉnh Tham số Nghiệp vụ Động (`SystemParameters`)
> **Mục tiêu ca sử dụng:** Quản trị viên cấu hình toàn bộ tham số định lượng thuộc **5 nhóm nghiệp vụ** (Lương & Bảo hiểm 3 quỹ + Công đoàn, Chấm công & OT, Hợp đồng & Nghỉ phép, Tuyển dụng & Thực tập, KPI) dưới 2 chế độ Lưới/Bảng, theo dõi biến đổi chưa lưu (`dirty state`), popup xác nhận đối chiếu `Giá trị cũ -> Giá trị mới` khi đổi tham số nhạy cảm, hoặc khôi phục mặc định pháp luật.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chỉnh sửa tham số và bấm "Lưu cấu hình" hoặc "Mặc định pháp luật".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tham số Nghiệp vụ
    participant Ctrl as Bộ điều khiển Quản trị Hệ thống
    participant DB as CSDL Tham số (SystemSetting)

    User->>UI: Lọc theo 5 nhóm, chỉnh sửa giá trị tham số (giao diện Lưới hoặc Bảng)
    UI->>UI: Đánh dấu trạng thái Đã chỉnh sửa (Dirty tracking) & hiện thanh hành động nổi
    User->>UI: Nhấn "Lưu cấu hình" (hoặc "Mặc định pháp luật")
    opt Có sửa đổi tham số thuộc nhóm Lương / Bảo hiểm nhạy cảm hoặc Reset mặc định
        UI->>UI: Hiển thị popup tóm tắt đối chiếu "Giá trị cũ -> Giá trị mới" để xác nhận lại
        User->>UI: Xác nhận lưu các thay đổi
    end
    UI->>Ctrl: Gửi danh sách tham số thay đổi (lưu hàng loạt hoặc khôi phục mặc định)
    Ctrl->>Ctrl: Kiểm tra tính hợp lệ kiểu số học & phạm vi từng tham số
    alt Dữ liệu tham số hợp lệ
        Ctrl->>DB: Cập nhật các bản ghi SystemSetting & ghi Audit Log chi tiết cũ/mới
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Báo lưu cấu hình thành công
        UI->>UI: Tắt trạng thái Dirty và áp dụng tham số mới cho toàn hệ thống
    else Giá trị tham số sai định dạng hoặc âm không hợp lệ
        Ctrl-->>UI: Báo lỗi ràng buộc tham số
        UI->>UI: Hiển thị cảnh báo trên ô nhập liệu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên điều chỉnh tham số nghiệp vụ trong 5 nhóm cấu hình.
- **Xử lý nghiệp vụ:** Giao diện theo dõi trạng thái đã sửa, bắt buộc đối chiếu giá trị cũ/mới đối với tham số lương/bảo hiểm nhạy cảm trước khi lưu hàng loạt.
- **Kết thúc:** Tham số mới có hiệu lực ngay với các phân hệ Lương, Bảo hiểm, Chấm công và KPI.

---

### 25.3. Sơ đồ Tuần tự cho UC-SYS-01-03: Tra cứu, Ghi nhận & Xuất Nhật ký Kiểm toán (`AuditLogs`)
> **Mục tiêu ca sử dụng:** Giám sát mọi thao tác nhạy cảm trên hệ thống qua **9 Tab phân hệ** (tách riêng Chấm công và Nghỉ phép), **4 nhóm thao tác**, lọc theo khoảng ngày (giữ nguyên bộ lọc khi đổi tab), hỗ trợ ghi log client phát sinh và xuất tệp Excel an toàn (`<= 2.000` dòng kèm bảo vệ chống công thức Excel).  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Nhật ký Kiểm toán Hệ thống.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Nhật ký Kiểm toán
    participant Ctrl as Bộ điều khiển Quản trị Hệ thống
    participant DB as CSDL AuditLog

    User->>UI: Chọn 1 trong 9 Tab phân hệ, Nhóm thao tác (4 nút), Khoảng ngày hoặc Từ khóa
    UI->>Ctrl: Gửi truy vấn lịch sử kiểm toán
    Ctrl->>DB: Truy vấn bảng AuditLog theo phân hệ, hành động & người thực hiện
    DB-->>Ctrl: Trả về tập nhật ký tiếng Việt chuẩn hóa kèm chi tiết JSON
    Ctrl-->>UI: Hiển thị bảng Nhật ký Kiểm toán (giữ bộ lọc khi chuyển Tab)
    opt Bấm Xuất Excel nhật ký
        UI->>UI: Giới hạn tối đa 2.000 dòng & vô hiệu hóa ký tự công thức (=,+,-,@) trước khi xuất .xlsx
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên lọc và tra cứu nhật ký kiểm toán trên 9 tab phân hệ.
- **Xử lý nghiệp vụ:** Hệ thống phân nhóm 9 phân hệ (tách Chấm công và Nghỉ phép), giữ bộ lọc liên tục giữa các tab và hỗ trợ xuất Excel có bảo vệ chống công thức (tối đa 2.000 dòng).
- **Kết thúc:** Mọi thao tác hệ thống được kiểm toán minh bạch và an toàn.

---

### 25.4. Sơ đồ Tuần tự cho UC-SYS-01-04: Quét Radar cảnh báo tuân thủ pháp luật lao động 2026
> **Mục tiêu ca sử dụng:** Quét tự động các rủi ro pháp lý nhân sự trên toàn công ty (hợp đồng sắp hết hạn trong 30 ngày, hợp đồng xác định thời hạn tái ký vượt giới hạn Điều 20 BLLĐ, thời gian thử việc vượt luật, nhân sự chạm ngưỡng giờ làm thêm Điều 107 BLLĐ, hồ sơ hội nhập quá hạn 7 ngày, tài sản chưa thu hồi của nhân sự nghỉ việc) và hiển thị cảnh báo trực quan trên Bảng điều khiển.  
> **Tác nhân tương tác:** Quản trị viên / Quản lý nhân sự (Admin / HR / Manager). | **Sự kiện kích hoạt:** Mở Bảng điều khiển điều hành hoặc nhấn làm mới Radar tuân thủ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên / Quản lý
    participant UI as Giao diện Bảng điều khiển
    participant Ctrl as Bộ điều khiển Tuân thủ Pháp luật
    participant DB as CSDL Hợp đồng, OT, Hội nhập & Tài sản

    User->>UI: Truy cập Bảng điều khiển tổng quan hoặc nhấn làm mới Radar tuân thủ
    UI->>Ctrl: Gửi yêu cầu quét tổng hợp các chỉ số tuân thủ pháp luật lao động
    Ctrl->>DB: Truy vấn hợp đồng sắp hết hạn, số lần tái ký, lũy kế giờ OT năm, hồ sơ hội nhập & tài sản nhân sự nghỉ việc
    DB-->>Ctrl: Trả về tập dữ liệu vi phạm / cận ngưỡng từ các phân hệ
    Ctrl->>Ctrl: Phân loại mức độ rủi ro (Khẩn cấp / Cảnh báo / An toàn) và tính điểm tuân thủ tổng thể
    Ctrl-->>UI: Phản hồi gói dữ liệu Radar cảnh báo tuân thủ pháp luật
    UI->>UI: Hiển thị thẻ cảnh báo phân mức và liên kết đi thẳng tới hồ sơ cần xử lý
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhà quản trị mở Bảng điều khiển tổng quan để theo dõi tình trạng tuân thủ pháp luật lao động.
- **Xử lý nghiệp vụ:** Hệ thống quét chéo dữ liệu hợp đồng, làm thêm giờ, hội nhập và tài sản để phân nhóm mức độ rủi ro.
- **Kết thúc:** Các điểm cảnh báo pháp lý được hiển thị sớm giúp doanh nghiệp xử lý kịp thời.

---

### 25.5. Sơ đồ Tuần tự cho UC-SYS-01-05: Cấp liên kết truy cập tệp bảo mật có thời hạn
> **Mục tiêu ca sử dụng:** Bảo vệ tuyệt đối các tệp đính kèm nhạy cảm (CV ứng viên, bản quét hợp đồng, phụ lục, bằng cấp, chứng chỉ) bằng cơ chế cấp liên kết có chữ ký số và thời hạn ngắn thay vì mở đường dẫn công khai trực tiếp.  
> **Tác nhân tương tác:** Quản trị viên / Nhân viên (người dùng đã xác thực). | **Sự kiện kích hoạt:** Nhấn "Xem trước" hoặc "Tải xuống" một tệp đính kèm trong hệ thống.

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng đã xác thực
    participant UI as Giao diện Hệ thống HRM
    participant Ctrl as Bộ điều khiển Quản lý Tệp Bảo mật
    participant DB as Kho Lưu trữ & CSDL Phân quyền

    User->>UI: Nhấn "Xem tệp" hoặc "Tải xuống" tài liệu (CV, Hợp đồng, Bằng cấp...)
    UI->>Ctrl: Gửi yêu cầu cấp liên kết truy cập bảo mật kèm đường dẫn tài liệu
    Ctrl->>DB: Kiểm tra phiên đăng nhập, vai trò và quyền sở hữu đối với tài liệu yêu cầu
    DB-->>Ctrl: Trả về kết quả xác thực quyền truy cập tệp
    alt Có quyền truy cập tệp hợp lệ
        Ctrl->>Ctrl: Tạo liên kết có chữ ký bảo mật và thời hạn ngắn
        Ctrl-->>UI: Phản hồi liên kết truy cập tệp bảo mật có thời hạn
        UI->>UI: Mở xem trước hoặc tải xuống tài liệu an toàn
    else Không có quyền truy cập hoặc tệp không tồn tại
        Ctrl-->>UI: Từ chối cấp liên kết và báo lỗi không đủ quyền truy cập
        UI->>UI: Hiển thị thông báo từ chối truy cập tài liệu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nhấn xem hoặc tải một tệp đính kèm trong hồ sơ.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực quyền truy cập của tài khoản rồi mới sinh liên kết có chữ ký số và thời hạn sử dụng ngắn.
- **Kết thúc:** Tài liệu nhạy cảm được truy cập an toàn, ngăn chặn chia sẻ trái phép đường dẫn tĩnh.

---


## 26. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ESS-01 (CHẤM CÔNG, GIẢI TRÌNH & LÀM THÊM GIỜ CÁ NHÂN)
---

### 26.1. Sơ đồ Tuần tự cho UC-ESS-01-01: Đồng bộ dữ liệu Chấm công từ Máy vân tay / Khuôn mặt (Chặn tự điểm danh online)
> **Mục tiêu ca sử dụng:** Hiển thị dữ liệu chấm công đồng bộ từ thiết bị phần cứng (chỉ đọc) trên cổng ESS và chặn mọi thao tác tự điểm danh online từ tài khoản Nhân viên.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Mở màn hình Chấm công cá nhân hoặc phát sinh yêu cầu tự điểm danh trực tuyến.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Chấm công
    participant Ctrl as Bộ điều khiển Chấm công ESS
    participant DB as CSDL Chấm công

    User->>UI: Truy cập màn hình Chấm công cá nhân
    UI->>Ctrl: Yêu cầu tải dữ liệu công đồng bộ từ máy chấm công
    Ctrl->>DB: Truy vấn bản ghi chấm công được đồng bộ từ thiết bị vân tay / khuôn mặt
    DB-->>Ctrl: Trả về dữ liệu giờ vào/ra và trạng thái công
    Ctrl-->>UI: Phản hồi dữ liệu chấm công ở chế độ Chỉ đọc (Read-only)
    UI->>UI: Hiển thị bảng công thực tế (không có nút tự Check-in/Check-out)
    opt Nếu phát sinh yêu cầu tự điểm danh online trái phép
        Ctrl-->>UI: Từ chối quyền tự điểm danh đối với tài khoản Nhân viên
        UI->>UI: Thông báo chỉ ghi nhận công qua máy chấm công hoặc Đơn giải trình
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên truy cập phân hệ Chấm công cá nhân trên cổng ESS.
- **Xử lý nghiệp vụ:** Dữ liệu chấm công được đồng bộ một chiều từ thiết bị vật lý; hệ thống chặn tuyệt đối thao tác tự bấm giờ online từ tài khoản nhân viên.
- **Kết thúc:** Nhân viên chỉ xem được dữ liệu công thực tế và lập đơn giải trình nếu có sai sót.

---

### 26.2. Sơ đồ Tuần tự cho UC-ESS-01-02: Tra cứu Log vân tay & Lịch sử ngày công cá nhân
> **Mục tiêu ca sử dụng:** Tự kiểm tra lịch sử quẹt vân tay, giờ In/Out và số ngày công tích lũy theo từng tháng.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Chọn Tháng/Năm trên màn hình Chấm công cá nhân.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Chấm công
    participant Ctrl as Bộ điều khiển Chấm công ESS
    participant DB as CSDL Chấm công

    User->>UI: Chọn chu kỳ Tháng/Năm cần tra cứu lịch sử chấm công
    UI->>Ctrl: Gửi yêu cầu lấy log chấm công cá nhân (Mã NV từ phiên đăng nhập, Tháng, Năm)
    Ctrl->>DB: Truy vấn dữ liệu chấm công và log máy quét của nhân viên
    DB-->>Ctrl: Trả về danh sách chi tiết các ngày làm việc (Giờ vào, Giờ ra, Phút trễ, Phút sớm, Trạng thái)
    Ctrl->>Ctrl: Tổng hợp số công chuẩn, số giờ làm thêm và số lần đi muộn
    Ctrl-->>UI: Trả về bảng nhật ký công kèm tóm tắt thống kê tháng
    UI->>UI: Trình bày lịch sử chấm công chi tiết theo dạng lịch và bảng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên lựa chọn tháng cần tra cứu lịch sử chấm công.
- **Xử lý nghiệp vụ:** Hệ thống thực thi cơ chế Anti-IDOR, chỉ truy vấn dữ liệu thuộc sở hữu của tài khoản đang đăng nhập.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu tháng được chọn chưa có dữ liệu chấm công, hiển thị thông báo chu kỳ chưa phát sinh công.
- **Kết thúc:** Bảng lịch sử ngày công và log vân tay hiển thị minh bạch.

---

### 26.3. Sơ đồ Tuần tự cho UC-ESS-01-03: Lập Đơn xin xác nhận chấm công & In biên bản A4
> **Mục tiêu ca sử dụng:** Lập văn bản giải trình khi quên quẹt vân tay hoặc chưa làm dấu vân tay để trình Trưởng bộ phận ký xác nhận và nộp về phòng HCNS.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn "Làm đơn giải trình quên chấm công" và chọn "In biên bản A4".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Chấm công
    participant Ctrl as Bộ điều khiển Chấm công ESS
    participant DB as CSDL Đơn Từ Chấm Công

    User->>UI: Chọn Ngày giải trình, Phân loại (FORGOT_CHECKIN / CHECKOUT / BOTH) và nhập Lý do
    UI->>Ctrl: Gửi đơn xin xác nhận chấm công lên hệ thống
    Ctrl->>DB: Kiểm tra trạng thái khóa sổ kỳ lương của ngày giải trình
    DB-->>Ctrl: Trả về trạng thái kỳ lương
    alt Kỳ lương chưa khóa và dữ liệu hợp lệ
        Ctrl->>DB: Lưu đơn giải trình ở trạng thái PENDING
        DB-->>Ctrl: Xác nhận lưu đơn thành công kèm Mã đơn
        Ctrl-->>UI: Thông báo nộp đơn thành công và tạo liên kết xuất file in
        UI->>UI: Hiển thị tùy chọn "In biên bản giải trình A4"
        User->>UI: Nhấn "In biên bản A4"
        UI->>Ctrl: Yêu cầu kết xuất biểu mẫu A4 chuẩn theo quy định LLA
        Ctrl->>Ctrl: Điền thông tin nhân viên, lý do và vị trí ký xác nhận vào mẫu chuẩn A4
        Ctrl-->>UI: Trả về bản in xem trước (A4 Preview)
        UI->>UI: Hiển thị hộp thoại in tài liệu / lưu PDF
    else Kỳ lương đã khóa sổ hoặc thiếu thông tin ngày/giờ
        Ctrl-->>UI: Từ chối tiếp nhận đơn do kỳ lương đã khóa hoặc thiếu dữ liệu
        UI->>UI: Hiển thị thông báo lỗi tương ứng trên giao diện
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên lập đơn giải trình bổ sung ngày công do quên chấm công.
- **Xử lý nghiệp vụ:** Đơn được lưu vào hệ thống đồng thời tạo file in A4 theo mẫu chuẩn quy định của công ty.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu ngày giải trình đã được chốt kỳ lương, hệ thống chặn gửi đơn và thông báo kỳ đã đóng.
- **Kết thúc:** Biên bản A4 sẵn sàng để in ra giấy trình ký hoặc lưu trữ điện tử.

---

### 26.4. Sơ đồ Tuần tự cho UC-ESS-01-04: Lập Đơn xin phép đi muộn / về sớm (Hạn mức 3 lần/tháng miễn phạt)
> **Mục tiêu ca sử dụng:** Xin phép đến muộn (`LATE_PERMISSION`) hoặc về sớm (`EARLY_LEAVE_PERMISSION`) theo Sổ tay nhân sự LLA; hiển thị banner cảnh báo đỏ trực tiếp trên biểu mẫu nếu đã chạm ngưỡng `MAX_LATE_PERMISSION_PER_MONTH = 3` lần/tháng.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn "Xin phép Đi muộn / Về sớm" và gửi đơn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Chấm công
    participant Ctrl as Bộ điều khiển Chấm công ESS
    participant DB as CSDL Đơn Từ Chấm Công

    User->>UI: Mở biểu mẫu Xin phép Đi muộn (LATE_PERMISSION) hoặc Về sớm (EARLY_LEAVE_PERMISSION)
    UI->>Ctrl: Kiểm tra số lượt xin phép đã dùng trong tháng hiện tại (so với MAX_LATE_PERMISSION_PER_MONTH = 3)
    Ctrl->>DB: Đếm số đơn xin phép đi muộn / về sớm đã nộp trong tháng của nhân viên
    DB-->>Ctrl: Trả về số lượt N đã dùng trong tháng
    Ctrl-->>UI: Phản hồi số lượt N đã dùng và hạn mức miễn phạt trong tháng
    opt N >= 3 (Đã chạm/vượt hạn mức miễn phạt)
        UI->>UI: Hiển thị banner cảnh báo đỏ trực tiếp ngay trên biểu mẫu
    end
    User->>UI: Chọn ngày, khoảng giờ xin phép, nhập lý do và nhấn Gửi đơn
    UI->>Ctrl: Gửi đơn xin phép đi muộn / về sớm
    Ctrl->>DB: Kiểm tra kỳ lương tháng chưa KHÓA & lưu AttendanceAdjustment (PENDING)
    DB-->>Ctrl: Xác nhận lưu đơn thành công
    Ctrl-->>UI: Thông báo gửi đơn thành công và cập nhật số lượt miễn phạt còn lại
    UI->>UI: Hiển thị đơn mới trên bảng theo dõi cá nhân
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở biểu mẫu xin phép đến muộn hoặc về sớm.
- **Xử lý nghiệp vụ:** Giao diện tự động đối chiếu số lần đã dùng trong tháng với trần `MAX_LATE_PERMISSION_PER_MONTH` (mặc định 3 lần) và hiện banner đỏ trực tiếp nếu đã đạt ngưỡng, không cần popup xác nhận phụ.
- **Kết thúc:** Đơn được ghi nhận vào hàng đợi phê duyệt của Quản lý.

---

### 26.5. Sơ đồ Tuần tự cho UC-ESS-01-05: Đăng ký & Tự hủy Làm thêm giờ OT (Tuân thủ 3 trần Điều 107 BLLĐ)
> **Mục tiêu ca sử dụng:** Đăng ký làm thêm giờ kiểm soát chặt **3 trần Điều 107 BLLĐ** (`<= 4h/ngày`, `<= 40h/tháng`, `<= 200h/năm`), cảnh báo sớm khi đạt **80% trần tháng (`32h`)**, kiểm tra không trùng đơn nghỉ phép `PENDING`/`APPROVED`, kỳ lương chưa khóa và hỗ trợ tự hủy đơn `PENDING`.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn "Đăng ký làm thêm (OT)" hoặc nhấn "Hủy đơn" trên đơn OT còn chờ duyệt.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Chấm công
    participant Ctrl as Bộ điều khiển Chấm công ESS
    participant DB as CSDL OT, Phép & Kỳ lương

    User->>UI: Nhấn "Đăng ký làm thêm (OT)" (hoặc chọn "Hủy đơn" trên đơn OT PENDING)
    alt Đăng ký OT mới
        User->>UI: Nhập Ngày làm thêm, Số giờ OT & Lý do công việc
        opt Tổng giờ OT tháng chạm ngưỡng cảnh báo >= 80% (32h/40h)
            UI->>UI: Hiển thị cảnh báo sắp đạt giới hạn OT tháng
        end
        UI->>Ctrl: Gửi đơn đăng ký OT
        Ctrl->>DB: Kiểm tra kỳ lương chưa KHÓA, không trùng đơn nghỉ phép PENDING/APPROVED & đủ 3 trần (4h/40h/200h)
        DB-->>Ctrl: Trả về kết quả kiểm tra ràng buộc & giờ OT tích lũy
        alt Hợp lệ mọi quy tắc và chưa vượt 3 trần Điều 107 BLLĐ
            Ctrl->>DB: Lưu OTRequest ở trạng thái PENDING
            DB-->>Ctrl: Xác nhận lưu thành công
            Ctrl-->>UI: Thông báo đăng ký OT thành công
        else Vượt trần giờ OT, trùng đơn phép PENDING/APPROVED hoặc kỳ lương đã khóa
            Ctrl-->>UI: Trả về thông báo lỗi vi phạm trần Điều 107 BLLĐ hoặc xung đột lịch
        end
    else Tự hủy đơn OT đang PENDING
        UI->>Ctrl: Gửi yêu cầu hủy đơn OT còn ở trạng thái PENDING
        Ctrl->>DB: Xác thực chính chủ đang PENDING -> Xóa bản ghi đơn OT khỏi CSDL
        Ctrl-->>UI: Thông báo đã hủy đơn OT thành công
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên đăng ký OT mới hoặc tự hủy đơn OT đang chờ duyệt.
- **Xử lý nghiệp vụ:** Hệ thống cảnh báo ngưỡng 80% tháng (32h), kiểm tra khóa kỳ lương, chặn trùng với đơn nghỉ phép `PENDING` lẫn `APPROVED`, kiểm tra đủ 3 trần Điều 107 BLLĐ và cho phép tự hủy khi còn `PENDING`.
- **Kết thúc:** Đơn OT hợp lệ chuyển vào hàng đợi duyệt hoặc được gỡ bỏ an toàn.

---


## 27. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ESS-02 (NGHỈ PHÉP CÁ NHÂN)
---

### 27.1. Sơ đồ Tuần tự cho UC-ESS-02-01: Tra cứu quỹ phép năm & Ngày phép thâm niên
> **Mục tiêu ca sử dụng:** Nắm rõ số ngày nghỉ phép năm được hưởng theo luật, số ngày đã sử dụng và số dư phép năm khả dụng.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Truy cập màn hình Nghỉ phép cá nhân.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép ESS
    participant DB as CSDL Quỹ Phép Cá Nhân

    User->>UI: Truy cập phân hệ Nghỉ phép cá nhân
    UI->>Ctrl: Yêu cầu thông tin quỹ phép (Mã NV từ token đăng nhập)
    Ctrl->>DB: Truy vấn quỹ phép năm (Phép chuẩn + Thâm niên + Phép tồn carryForwardDays - carryForwardUsed theo quy tắc ngày 15)
    DB-->>Ctrl: Trả về số ngày phép tổng, phép tồn khả dụng, số ngày đã dùng & Soft-lock
    Ctrl->>Ctrl: Tính toán số dư khả dụng = Tổng quỹ (gồm phép chuyển còn hạn) - (Đã nghỉ + Đang tạm giữ)
    Ctrl-->>UI: Trả về thông số quỹ phép chi tiết
    UI->>UI: Hiển thị các thẻ chỉ số: Tổng quỹ, Đã dùng, Tạm giữ và Số dư khả dụng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở trang Quản lý nghỉ phép trên cổng ESS.
- **Xử lý nghiệp vụ:** Hệ thống tính toán chính xác số dư phép năm khả dụng dựa trên số ngày phép chuẩn, thâm niên và các đơn đang chờ duyệt.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu nhân viên chưa đủ 12 tháng làm việc, hệ thống tính tỷ lệ phép theo số tháng thực tế.
- **Kết thúc:** Giao diện hiển thị trực quan các thẻ quỹ phép để nhân viên chủ động kế hoạch nghỉ ngơi.

---

### 27.2. Sơ đồ Tuần tự cho UC-ESS-02-02: Nộp đơn xin nghỉ phép (Kiểm tra khóa sổ, trùng lịch, bàn giao & Điều 115)
> **Mục tiêu ca sử dụng:** Gửi yêu cầu xin nghỉ làm việc sau khi loại trừ ngày Lễ, Chủ Nhật & Thứ 7 nghỉ (`SATURDAY_WORK_MODE = ALTERNATING`), kiểm tra khóa sổ kỳ lương, trùng lịch nghỉ, người bàn giao / duyệt BGĐ khi vượt ngưỡng động `LEAVE_APPROVAL_THRESHOLD` và trần Điều 115 BLLĐ.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn "+ Tạo đơn xin nghỉ" và điền thông tin.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép ESS
    participant DB as CSDL Phép, Lễ & Tham số

    User->>UI: Chọn Loại nghỉ, Thời gian, Ca nghỉ, Người bàn giao & Lý do
    UI->>Ctrl: Gửi yêu cầu tạo đơn xin nghỉ phép
    Ctrl->>DB: Đọc tham số LEAVE_APPROVAL_THRESHOLD, SATURDAY_WORK_MODE (ALTERNATING), ngày Lễ & kiểm tra khóa sổ / trùng lịch
    DB-->>Ctrl: Trả về kết quả kiểm tra & số ngày nghỉ thực tế
    Ctrl->>Ctrl: Kiểm tra trần Điều 115 (maxDaysPerOccasion) và điều kiện bàn giao (> LEAVE_APPROVAL_THRESHOLD)
    Ctrl->>DB: Kiểm tra số dư phép khả dụng
    DB-->>Ctrl: Trả về số dư khả dụng
    alt Hợp lệ mọi ràng buộc và đủ số dư phép
        Ctrl->>DB: Tạo đơn nghỉ phép (PENDING) và Soft-lock số ngày phép tương ứng
        opt Tổng ngày nghỉ vượt ngưỡng LEAVE_APPROVAL_THRESHOLD
            Ctrl->>DB: Đánh dấu yêu cầu luồng phê duyệt cấp Ban Giám đốc (BOD)
        end
        DB-->>Ctrl: Xác nhận lưu đơn và khóa tạm số dư thành công
        Ctrl-->>UI: Thông báo nộp đơn xin nghỉ phép thành công
        UI->>UI: Đóng biểu mẫu và hiển thị đơn mới vào bảng theo dõi
    else Vi phạm khóa sổ, trùng lịch, thiếu bàn giao hoặc vượt quỹ phép
        Ctrl-->>UI: Trả về thông báo lỗi nghiệp vụ chi tiết
        UI->>UI: Hiển thị lỗi trên giao diện để nhân viên xử lý
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên điền thông tin đơn xin nghỉ phép trên cổng ESS.
- **Xử lý nghiệp vụ:** Bộ điều khiển loại trừ Chủ Nhật, Thứ 7 nghỉ luân phiên `ALTERNATING` và ngày Lễ, kiểm tra khóa sổ kỳ lương, chống trùng lịch, người bàn giao khi vượt `LEAVE_APPROVAL_THRESHOLD`, trần Điều 115 BLLĐ và số dư phép khả dụng.
- **Kết thúc:** Đơn hợp lệ được lưu ở trạng thái chờ duyệt kèm Soft-lock số ngày phép.

---

### 27.3. Sơ đồ Tuần tự cho UC-ESS-02-03: Ràng buộc tồn quỹ phép & Đăng ký Nghỉ không lương (UNPAID)
> **Mục tiêu ca sử dụng:** Chặn nộp đơn nghỉ có lương khi vượt tồn quỹ phép khả dụng và hỗ trợ nhân viên chủ động chọn loại Nghỉ không lương (`UNPAID`).  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Gửi đơn vượt quỹ phép hoặc chọn loại Nghỉ không lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép ESS
    participant DB as CSDL Quỹ Phép Cá Nhân

    User->>UI: Chọn loại nghỉ có lương vượt quá số dư khả dụng và nhấn Gửi
    UI->>Ctrl: Kiểm tra số dư quỹ phép tương ứng
    Ctrl->>DB: Truy vấn số dư phép khả dụng hiện tại
    DB-->>Ctrl: Trả về số dư không đủ
    Ctrl-->>UI: Trả về thông báo lỗi vượt tồn quỹ phép (Không tự động chuyển loại)
    UI->>UI: Hiển thị thông báo lỗi và hướng dẫn chọn Nghỉ không lương (UNPAID)
    opt Nhân viên chủ động chọn lại loại Nghỉ không lương (UNPAID)
        User->>UI: Đổi loại nghỉ sang Nghỉ không lương (UNPAID) và gửi lại
        UI->>Ctrl: Gửi đơn nghỉ không lương
        Ctrl->>DB: Lưu đơn UNPAID ở trạng thái PENDING (không trừ quỹ phép năm)
        DB-->>Ctrl: Xác nhận lưu đơn thành công
        Ctrl-->>UI: Thông báo nộp đơn nghỉ không lương thành công
        UI->>UI: Cập nhật danh sách đơn nghỉ phép
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên nộp đơn nghỉ có lương khi quỹ phép không đủ.
- **Xử lý ngoại lệ / Rẽ nhánh:** Hệ thống trả về lỗi chặn vượt quỹ phép; nhân viên chủ động đổi sang loại Nghỉ không lương (`UNPAID`) để hệ thống lưu đơn không khấu trừ quỹ phép.
- **Kết thúc:** Tách bạch rõ ràng giữa nghỉ có lương và nghỉ không lương phục vụ tính công.

---

### 27.4. Sơ đồ Tuần tự cho UC-ESS-02-04: Theo dõi tiến trình & Tự hủy đơn PENDING (Xóa đơn + Giải phóng Soft-lock)
> **Mục tiêu ca sử dụng:** Cho phép nhân viên theo dõi trạng thái duyệt và tự hủy đơn khi còn ở trạng thái `PENDING` bằng cách xóa hẳn bản ghi đơn khỏi CSDL và giải phóng Soft-lock.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn nút "Hủy đơn" trên dòng đơn đang ở trạng thái Chờ duyệt.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép ESS
    participant DB as CSDL Quỹ Phép Cá Nhân

    User->>UI: Nhấn nút "Hủy đơn" trên đơn xin nghỉ đang ở trạng thái PENDING
    UI->>UI: Hiển thị hộp thoại xác nhận hủy đơn
    User->>UI: Xác nhận hủy đơn
    UI->>Ctrl: Gửi yêu cầu hủy đơn xin nghỉ phép
    Ctrl->>DB: Kiểm tra trạng thái hiện tại của đơn và quyền sở hữu
    DB-->>Ctrl: Trả về trạng thái đơn
    alt Đơn vẫn đang ở trạng thái PENDING
        Ctrl->>DB: Giải phóng số ngày phép đang tạm giữ (Release Soft-lock)
        Ctrl->>DB: Xóa bản ghi đơn xin nghỉ phép khỏi CSDL (Hard-delete)
        DB-->>Ctrl: Xác nhận xóa đơn và hoàn trả số dư thành công
        Ctrl-->>UI: Thông báo đã hủy đơn và hoàn trả quỹ phép khả dụng
        UI->>UI: Loại bỏ đơn khỏi danh sách và làm mới số dư phép
    else Đơn đã được duyệt hoặc từ chối trước đó
        Ctrl-->>UI: Cảnh báo chỉ được hủy đơn đang ở trạng thái Chờ duyệt (PENDING)
        UI->>UI: Yêu cầu liên hệ Quản trị viên để thu hồi đơn đã duyệt
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên chọn hủy đơn xin nghỉ phép chưa được xử lý.
- **Xử lý nghiệp vụ:** Khi đơn còn ở trạng thái `PENDING`, hệ thống giải phóng Soft-lock và xóa hẳn bản ghi đơn khỏi CSDL.
- **Kết thúc:** Số dư ngày phép khả dụng được hoàn trả tức thì.

---


## 28. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ESS-03 (PHIẾU LƯƠNG ĐIỆN TỬ)
---

### 28.1. Sơ đồ Tuần tự cho UC-ESS-03-01: Xem danh sách phiếu lương các tháng
> **Mục tiêu ca sử dụng:** Người lao động tra cứu lịch sử phiếu lương hàng tháng của chính bản thân trên cổng ESS.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Truy cập màn hình Phiếu lương điện tử (`Payslip`).

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương
    participant Ctrl as Bộ điều khiển ESS Anti-IDOR
    participant DB as CSDL Phiếu lương Cá nhân

    User->>UI: Truy cập màn hình Phiếu lương điện tử
    UI->>Ctrl: Gửi yêu cầu tải danh sách phiếu lương cá nhân (EmployeeId từ phiên đăng nhập)
    Ctrl->>DB: Truy vấn bảng Payslip kèm PayrollPeriod thuộc về chính nhân viên này
    DB-->>Ctrl: Trả về danh sách phiếu lương qua các kỳ (giải mã LLA_META)
    Ctrl-->>UI: Phản hồi danh sách các kỳ lương của cá nhân
    UI->>UI: Hiển thị danh sách tháng lương & mở chi tiết kỳ mới nhất
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở phân hệ Phiếu lương điện tử trên cổng ESS.
- **Xử lý nghiệp vụ:** Bộ điều khiển truy xuất danh sách phiếu lương của đúng chủ tài khoản theo thứ tự kỳ gần nhất.
- **Kết thúc:** Danh sách phiếu lương hiển thị rõ ràng giúp chọn xem từng tháng.

---

### 28.2. Sơ đồ Tuần tự cho UC-ESS-03-02: Xác thực quyền riêng tư Anti-IDOR
> **Mục tiêu ca sử dụng:** Bảo vệ tuyệt đối tính bí mật tiền lương trong doanh nghiệp, kiểm tra chủ sở hữu tại lớp điều khiển để đảm bảo mỗi nhân viên chỉ nhìn thấy duy nhất phiếu lương của chính mình.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Gửi yêu cầu xem phiếu lương cá nhân.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương
    participant Ctrl as Bộ điều khiển ESS Anti-IDOR
    participant DB as CSDL Phiếu lương Cá nhân

    User->>UI: Chọn xem chi tiết một phiếu lương theo mã nhân viên
    UI->>Ctrl: Gửi yêu cầu truy xuất phiếu lương kèm mã nhân viên từ phiên đăng nhập
    Ctrl->>Ctrl: Kiểm tra đối chiếu Anti-IDOR (vai trò EMPLOYEE chỉ được khớp đúng EmployeeId của mình)
    alt Đúng chủ sở hữu phiếu lương (Chính nhân viên đang đăng nhập)
        Ctrl->>DB: Truy vấn chi tiết phiếu lương bảo mật của cá nhân
        DB-->>Ctrl: Trả về dữ liệu thu nhập và khấu trừ
        Ctrl-->>UI: Trả về chi tiết phiếu lương cá nhân
        UI->>UI: Hiển thị đầy đủ phiếu lương cá nhân
    else Cố tình truy cập phiếu lương của nhân viên khác (Vi phạm Anti-IDOR)
        Ctrl-->>UI: Từ chối truy cập trái phép dữ liệu lương người khác
        UI->>UI: Hiển thị cảnh báo không có quyền xem phiếu lương này
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Yêu cầu truy cập dữ liệu phiếu lương được gửi từ giao diện ESS.
- **Xử lý nghiệp vụ:** Lớp điều khiển kiểm tra chéo danh tính phiên làm việc trước khi truy xuất dữ liệu.
- **Kết thúc:** Dữ liệu thu nhập cá nhân được bảo mật tuyệt đối khỏi việc xem chéo.

---

### 28.3. Sơ đồ Tuần tự cho UC-ESS-03-03: Xem chi tiết thu nhập, Ngày công & Phân rã chặng lương
> **Mục tiêu ca sử dụng:** Minh bạch cơ cấu thu nhập: Ngày công chuẩn/thực tế, Lương theo ngày công (kèm bảng phân rã chặng `splitSegments` nếu đổi hợp đồng giữa tháng), Phụ cấp mặc định `500.000đ`, Công tác phí, Thưởng KPI, Lương OT (150%/200%/300%) và Tổng thu nhập Gross.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Chọn kỳ lương trên màn hình Phiếu lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương
    participant Ctrl as Bộ điều khiển ESS Anti-IDOR
    participant DB as CSDL Phiếu lương Cá nhân

    User->>UI: Mở chi tiết phiếu lương của kỳ Tháng/Năm đã chọn
    UI->>Ctrl: Yêu cầu giải mã chi tiết thu nhập và phân rã chặng công
    Ctrl->>DB: Đọc chi tiết Payslip & LLA_META (splitSegments, phụ cấp, KPI, quyết định thưởng, OT)
    DB-->>Ctrl: Trả về cấu trúc các khoản thu nhập
    Ctrl-->>UI: Phản hồi đầy đủ Ngày công, Bảng phân rã chặng, Phụ cấp, Thưởng KPI, OT & Gross
    UI->>UI: Hiển thị chi tiết từng dòng thu nhập cấu thành Tổng lương Gross
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở xem chi tiết một phiếu lương tháng.
- **Xử lý nghiệp vụ:** Hiển thị đầy đủ ngày công chuẩn/thực tế, phân rã từng chặng hợp đồng (nếu có), phụ cấp, thưởng KPI và lương OT.
- **Kết thúc:** Người lao động đối soát minh bạch toàn bộ phần thu nhập Gross.

---

### 28.4. Sơ đồ Tuần tự cho UC-ESS-03-04: Xem chi tiết Khấu trừ 3 quỹ Bảo hiểm, Công đoàn & Cột O
> **Mục tiêu ca sử dụng:** Nhân viên nắm rõ 3 quỹ bảo hiểm tách riêng (`BHXH 8%`, `BHYT 1.5%` trần 46,8 triệu; `BHTN 1%` trần 106,2 triệu theo NĐ 293/2025/NĐ-CP; kèm giải thích trễ 3 tháng / ngày 15 / nghỉ >= 14 ngày), **Quỹ Công đoàn 100.000đ**, Tạm ứng và **Ghi chú Cột O** (chỉ ghi nhận tham chiếu số lần đi muộn > 3, không trừ vào Thực lĩnh Net).  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Xem mục Khấu trừ & Ghi chú kỷ luật trên Phiếu lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương
    participant Ctrl as Bộ điều khiển ESS Anti-IDOR
    participant DB as CSDL Phiếu lương Cá nhân

    User->>UI: Xem mục "Các khoản trích nộp & Khấu trừ" trên Phiếu lương
    UI->>Ctrl: Yêu cầu hiển thị chi tiết từng quỹ bảo hiểm, Công đoàn và Cột O
    Ctrl->>DB: Truy xuất thông số tách 3 quỹ BHXH (8%), BHYT (1.5%), BHTN (1%), Công đoàn & Cột O từ LLA_META
    DB-->>Ctrl: Trả về số tiền từng quỹ, trạng thái miễn đóng (nếu có) & ghi chú Cột O
    Ctrl-->>UI: Phản hồi chi tiết từng dòng khấu trừ (không có thuế TNCN)
    UI->>UI: Hiển thị tách bạch BHXH, BHYT, BHTN, Công đoàn 100k, Tạm ứng & Ghi chú Cột O (không trừ Net)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên kiểm tra phần trích nộp và khấu trừ trên phiếu lương.
- **Xử lý nghiệp vụ:** Bóc tách riêng biệt BHXH 8%, BHYT 1.5%, BHTN 1%, Quỹ Công đoàn 100.000đ và ghi chú rõ Cột O chỉ ghi nhận không trừ vào lương Net (bảng lương LLA không khấu trừ thuế TNCN).
- **Kết thúc:** Người lao động nắm rõ mọi khoản trích nộp đúng quy chế LLA.

---

### 28.5. Sơ đồ Tuần tự cho UC-ESS-03-05: In Phiếu lương A4, Ẩn/Hiện số tiền & Gửi thắc mắc lương
> **Mục tiêu ca sử dụng:** Hỗ trợ bảo mật thông tin lương khi xem tại văn phòng bằng nút **Ẩn/Hiện số tiền**, xuất bản in **Phiếu lương chuẩn A4** và gửi email **Thắc mắc lương** trực tiếp tới bộ phận C&B (`cb@lla.vn`).  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn nút "Ẩn/Hiện số tiền", "In Phiếu lương A4" hoặc "Thắc mắc lương".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương

    User->>UI: Chọn thao tác tiện ích trên giao diện Phiếu lương
    alt Bấm nút Ẩn / Hiện số tiền (Con mắt)
        UI->>UI: Đảo trạng thái che/hiện toàn bộ giá trị tiền tệ thành ký tự bảo mật
    else Bấm nút In Phiếu lương (A4)
        UI->>UI: Chuyển bố cục chuẩn in A4 và mở hộp thoại In / Lưu PDF của trình duyệt
    else Bấm nút Gửi thắc mắc lương
        UI->>UI: Mở trình gửi thư (mailto tới cb@lla.vn) điền sẵn mã nhân viên & kỳ lương cần đối soát
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên sử dụng các công cụ hỗ trợ trên màn hình Phiếu lương điện tử.
- **Xử lý nghiệp vụ:** Thực hiện tức thì trên giao diện client để bảo vệ quyền riêng tư màn hình, in ấn chuẩn A4 hoặc gửi phản hồi tới C&B (`cb@lla.vn`).
- **Kết thúc:** Thao tác in, che số tiền hoặc gửi thắc mắc hoàn tất thuận tiện.

---

### 28.6. Sơ đồ Tuần tự cho UC-ESS-03-06: Xem số tiền thực nhận (Net Salary) & Thông tin chuyển khoản
> **Mục tiêu ca sử dụng:** Xác nhận số tiền Thực lĩnh (`Net Salary = Gross - BHXH - BHYT - BHTN - Công đoàn - Tạm ứng`), trạng thái kỳ lương (`DRAFT` / `LOCKED` / Tạm giữ chi trả) và tài khoản ngân hàng nhận lương.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Xem thẻ Thực lĩnh Net trên Phiếu lương.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Phiếu lương
    participant Ctrl as Bộ điều khiển ESS Anti-IDOR
    participant DB as CSDL Phiếu lương & Nhân sự

    User->>UI: Xem mục tổng kết "Thực lĩnh chuyển khoản (Net)" trên Phiếu lương
    UI->>Ctrl: Yêu cầu lấy thông số Thực lĩnh, Tài khoản ngân hàng & Trạng thái kỳ lương
    Ctrl->>DB: Truy xuất Net Salary, số tài khoản/ngân hàng của nhân viên & cờ Tạm giữ chi trả (nếu có)
    DB-->>Ctrl: Trả về dữ liệu tổng kết thanh toán
    Ctrl-->>UI: Phản hồi Số tiền thực lĩnh Net, Tài khoản đích & Huy hiệu trạng thái (DRAFT/LOCKED/Tạm giữ)
    UI->>UI: Hiển thị số tiền thực nhận chuyển về tài khoản ngân hàng
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên xem kết quả cuối cùng của phiếu lương tháng.
- **Xử lý nghiệp vụ:** Hiển thị số tiền Thực lĩnh Net sau mọi khoản trừ hợp lệ, tài khoản ngân hàng thụ hưởng và cảnh báo nếu kỳ chưa khóa sổ hoặc đang tạm giữ chi trả.
- **Kết thúc:** Người lao động xác nhận chính xác số tiền nhận thực tế.

---


## 29. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ESS-04 (MỤC TIÊU & TỰ ĐÁNH GIÁ KPI)
---

### 29.1. Sơ đồ Tuần tự cho UC-ESS-04-01: Xem danh mục mục tiêu KPI được giao theo chu kỳ
> **Mục tiêu ca sử dụng:** Người lao động nắm rõ các chỉ tiêu công việc và tỷ lệ trọng số chịu trách nhiệm trong kỳ.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Truy cập phân hệ Mục tiêu & Đánh giá KPI.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS KPI
    participant Ctrl as Bộ điều khiển KPI ESS
    participant DB as CSDL KPI Cá Nhân

    User->>UI: Truy cập phân hệ Đánh giá KPI cá nhân và chọn Chu kỳ
    UI->>Ctrl: Gửi yêu cầu lấy danh sách tiêu chí KPI của nhân viên theo chu kỳ
    Ctrl->>DB: Truy vấn bảng phân bổ KPI (Mã NV từ phiên đăng nhập, Tiêu chí, Chỉ tiêu, Trọng số, Thực tế, Điểm)
    DB-->>Ctrl: Trả về danh sách tiêu chí KPI của nhân viên
    Ctrl->>Ctrl: Tính tổng tỷ lệ hoàn thành tạm tính
    Ctrl-->>UI: Hiển thị bảng mục tiêu KPI kèm thanh tiến độ hoàn thành
    UI->>UI: Trình bày chi tiết từng chỉ tiêu: Target, Trọng số %, Đơn vị tính và Kết quả
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở trang KPI trên cổng cá nhân và chọn chu kỳ đánh giá (Tháng/Quý).
- **Xử lý nghiệp vụ:** Lớp Điều khiển truy vấn cơ sở dữ liệu để lấy các chỉ tiêu do Quản lý giao cho nhân viên đó.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu chu kỳ chưa được giao KPI, hiển thị thông báo "Chưa có mục tiêu nào được phân bổ trong chu kỳ này".
- **Kết thúc:** Danh mục tiêu chí được hiển thị rõ ràng cùng tỷ trọng tương ứng.

---

### 29.2. Sơ đồ Tuần tự cho UC-ESS-04-02: Cập nhật kết quả thực tế đạt được (Achieved)
> **Mục tiêu ca sử dụng:** Ghi nhận sản lượng hoặc tiến độ thực tế hoàn thành định kỳ.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhập giá trị vào cột Thực tế (Achieved) và bấm "Cập nhật tiến độ".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS KPI
    participant Ctrl as Bộ điều khiển KPI ESS
    participant DB as CSDL KPI Cá Nhân

    User->>UI: Nhập kết quả thực tế (Achieved) và ghi chú minh chứng công việc
    UI->>Ctrl: Gửi số liệu cập nhật tiến độ
    Ctrl->>Ctrl: Kiểm tra định dạng số liệu (Achieved >= 0)
    alt Số liệu hợp lệ
        Ctrl->>DB: Lưu giá trị thực tế đạt được vào hồ sơ KPI cá nhân
        DB-->>Ctrl: Xác nhận lưu kết quả thành công
        Ctrl-->>UI: Thông báo cập nhật tiến độ công việc thành công
        UI->>UI: Cập nhật thanh tiến độ và hiển thị kết quả mới
    else Số liệu không hợp lệ (Số âm hoặc sai kiểu dữ liệu)
        Ctrl-->>UI: Báo lỗi số liệu kết quả thực tế không hợp lệ
        UI->>UI: Đánh dấu đỏ ô nhập liệu và yêu cầu điều chỉnh
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên nhập số lượng đầu việc thực tế hoàn thành cùng liên kết/ghi chú minh chứng.
- **Xử lý nghiệp vụ:** Bộ điều khiển xác thực tính hợp lệ của dữ liệu số học trước khi cập nhật.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu nhập số âm hoặc định dạng không hợp lệ, hệ thống từ chối cập nhật và cảnh báo ngay.
- **Kết thúc:** Dữ liệu hoàn thành thực tế được ghi nhận vào cơ sở dữ liệu.

---

### 29.3. Sơ đồ Tuần tự cho UC-ESS-04-03: Tính điểm tự động 3 hướng đo & Gửi Tự đánh giá (`SELF_REVIEWED`)
> **Mục tiêu ca sử dụng:** Tính tiến độ từng tiêu chí theo **3 hướng đo** (`HIGHER_IS_BETTER`, `LOWER_IS_BETTER` hỗ trợ `target = 0`, `BOOLEAN`; giới hạn trần 120%) qua `calculateKpiProgress()`, sau đó nhân viên bấm Gửi tự đánh giá kèm nhận xét cá nhân (`selfComment`) để chuyển phiếu sang `SELF_REVIEWED`.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Cập nhật `Achieved` và nhấn "Gửi Tự đánh giá".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS KPI
    participant Ctrl as Bộ điều khiển KPI ESS
    participant DB as CSDL KPI & Đánh giá

    User->>UI: Cập nhật sản lượng Achieved, nhập nhận xét tự đánh giá và nhấn "Gửi Tự đánh giá"
    UI->>Ctrl: Gửi yêu cầu tổng hợp điểm KPI & nộp tự đánh giá chu kỳ
    Ctrl->>DB: Lấy danh sách tiêu chí KPI của nhân viên (Target, Achieved, Weight, Hướng đo)
    DB-->>Ctrl: Trả về tập dữ liệu các chỉ tiêu
    Ctrl->>Ctrl: Tính tiến độ từng tiêu chí theo 3 hướng đo (HIGHER / LOWER hỗ trợ target=0 / BOOLEAN, trần 120%)
    Ctrl->>Ctrl: Tổng hợp autoKpiScore có trọng số (thang 100)
    Ctrl->>DB: Lưu autoKpiScore, selfComment & chuyển PerformanceReview -> SELF_REVIEWED
    DB-->>Ctrl: Xác nhận đồng bộ dữ liệu thành công
    Ctrl-->>UI: Phản hồi điểm KPI tự tính & trạng thái SELF_REVIEWED
    UI->>UI: Hiển thị trạng thái Đã gửi tự đánh giá (chờ Quản lý chấm điểm)
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên cập nhật kết quả thực tế và bấm Gửi tự đánh giá cuối kỳ.
- **Xử lý nghiệp vụ:** Hệ thống xử lý cả 3 hướng đo mục tiêu (kể cả tiêu chí nghịch có `target = 0`), chặn trần 120%, rồi chuyển phiếu đánh giá sang `SELF_REVIEWED`.
- **Kết thúc:** Phiếu tự đánh giá sẵn sàng trên màn hình chấm điểm của Quản lý trực tiếp.

---

### 29.4. Sơ đồ Tuần tự cho UC-ESS-04-04: Khóa cứng Target & Trọng số chống gian lận
> **Mục tiêu ca sử dụng:** Bảo toàn tính liêm chính dữ liệu đánh giá hiệu suất, ngăn chặn nhân viên tự ý thay đổi chỉ tiêu và tỷ lệ phân bổ.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Mở giao diện Đánh giá KPI hoặc gửi yêu cầu can thiệp Target/Weight.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS KPI
    participant Ctrl as Bộ điều khiển KPI ESS
    participant DB as CSDL KPI Cá Nhân

    User->>UI: Thao tác nhấp chuột vào ô Target (Chỉ tiêu) hoặc Weight (Trọng số)
    UI->>UI: Kiểm tra quyền hạn vai trò người dùng (Vai trò: Nhân viên)
    alt Giao diện người dùng
        UI->>UI: Vô hiệu hóa (Disable / Read-only) các ô Target và Weight, hiển thị biểu tượng khóa
    end
    opt Cố ý gửi yêu cầu can thiệp qua giao diện lập trình (API Request)
        User->>UI: Gửi yêu cầu can thiệp trường Target hoặc Weight
        UI->>Ctrl: Chuyển tiếp yêu cầu cập nhật Target hoặc Weight
        Ctrl->>Ctrl: Kiểm tra cờ phân quyền chống can thiệp (Data Tampering Guard)
        Ctrl-->>UI: Từ chối yêu cầu (403 Forbidden: Không có quyền sửa chỉ tiêu và trọng số)
        UI->>UI: Cảnh báo vi phạm bảo mật dữ liệu đánh giá hiệu suất
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên tương tác trên bảng tiêu chí KPI cá nhân.
- **Xử lý nghiệp vụ:** Giao diện đặt thuộc tính chỉ đọc (Read-only) cho cột Chỉ tiêu (Target) và Trọng số (Weight).
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu phát hiện yêu cầu sửa đổi trái phép ở tầng điều khiển (bypass giao diện), hệ thống kích hoạt cơ chế bảo vệ, từ chối và ghi log cảnh báo.
- **Kết thúc:** Chỉ tiêu Target và Trọng số Weight được bảo vệ nguyên vẹn 100%.

---


## 30. SƠ ĐỒ TUẦN TỰ PHÂN HỆ ESS-05 (HỒ SƠ CÁ NHÂN & BẢO MẬT)
---

### 30.1. Sơ đồ Tuần tự cho UC-ESS-05-01: Xem chi tiết lý lịch 10 Tab thông tin (`Profile`)
> **Mục tiêu ca sử dụng:** Người lao động tra cứu hồ sơ 360° của chính mình gồm **10 Tab thông tin** (bổ sung Tab #10 Tài khoản & Bảo mật) với cơ chế bảo vệ danh tính Anti-IDOR.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Truy cập phân hệ Hồ sơ cá nhân.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Hồ sơ cá nhân
    participant Ctrl as Bộ điều khiển Hồ sơ ESS
    participant DB as CSDL Hồ sơ & Nhật ký Bảo mật

    User->>UI: Truy cập màn hình Hồ sơ cá nhân
    UI->>Ctrl: Gửi yêu cầu lấy hồ sơ 360 độ (Mã NV từ phiên xác thực)
    Ctrl->>DB: Truy vấn dữ liệu từ 10 phân khu hồ sơ (Chung, Công việc, Hợp đồng, Ngân hàng/BH, Người thân, Học vấn, Tài sản, Quyết định, Tài liệu & #10 Tài khoản/Bảo mật)
    DB-->>Ctrl: Trả về toàn bộ gói dữ liệu hồ sơ cá nhân & lịch sử đăng nhập
    Ctrl-->>UI: Phản hồi cấu trúc hồ sơ phân theo 10 Tab thông tin
    UI->>UI: Trình bày trực quan hồ sơ 360 độ gồm 10 Tab
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở trang Hồ sơ cá nhân trên cổng ESS.
- **Xử lý nghiệp vụ:** Lớp Điều khiển xác thực danh tính và tổng hợp đủ 10 phân khu hồ sơ bao gồm cả mục Tài khoản & Bảo mật.
- **Kết thúc:** 10 tab dữ liệu hiển thị trọn vẹn và an toàn.

---

### 30.2. Sơ đồ Tuần tự cho UC-ESS-05-02: Cập nhật thông tin liên hệ (Lưu ngay) vs Đề xuất sửa thông tin nhạy cảm (`ProfileChangeRequest`)
> **Mục tiêu ca sử dụng:** Phân tách 2 tầng cập nhật hồ sơ: thông tin liên hệ/chỗ ở hiện tại được lưu trực tiếp, còn **22+ trường nhạy cảm** (Số tài khoản/Tên ngân hàng, CCCD, Mã số thuế, Địa chỉ thường trú, Họ tên, Ngày sinh...) phải tạo yêu cầu `ProfileChangeRequest` chờ HR duyệt.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Nhấn "Chỉnh sửa" hoặc "Gửi đề xuất thay đổi thông tin nhạy cảm".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Hồ sơ cá nhân
    participant Ctrl as Bộ điều khiển Hồ sơ ESS
    participant DB as CSDL Hồ sơ & Yêu cầu Thay đổi

    User->>UI: Cập nhật thông tin liên hệ (SĐT, Email cá nhân, Chỗ ở hiện tại) hoặc 22+ trường nhạy cảm (STK ngân hàng, CCCD, Thường trú...)
    UI->>Ctrl: Gửi dữ liệu thay đổi kèm lý do (nếu là nhóm nhạy cảm)
    Ctrl->>Ctrl: Phân loại nhóm trường thông tin gửi lên
    alt Nhóm thông tin liên hệ được phép tự sửa ngay
        Ctrl->>DB: Cập nhật trực tiếp vào bảng Employee & ghi Audit Log
        DB-->>Ctrl: Xác nhận cập nhật thành công
        Ctrl-->>UI: Thông báo đã lưu thay đổi trực tiếp trên hồ sơ
    else Nhóm 22+ trường nhạy cảm (bankAccount, bankName, cccd, taxCode, permanentAddress, fullName...)
        Ctrl->>DB: Tạo yêu cầu ProfileChangeRequest ở trạng thái PENDING (giữ nguyên dữ liệu gốc)
        DB-->>Ctrl: Xác nhận tạo yêu cầu thành công
        Ctrl-->>UI: Thông báo đã gửi yêu cầu thay đổi chờ Bộ phận Nhân sự phê duyệt
    end
    UI->>UI: Làm mới trạng thái hồ sơ trên giao diện
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên điều chỉnh thông tin cá nhân trên trang Hồ sơ ESS.
- **Xử lý nghiệp vụ:** Hệ thống tách 2 tầng xử lý: lưu trực tiếp các trường liên hệ/tạm trú; còn mọi thông tin tài chính/định danh nhạy cảm đều tạo phiếu chờ HR duyệt để chống tự ý thay đổi trái phép.
- **Kết thúc:** Hồ sơ cá nhân được cập nhật hoặc đưa vào quy trình kiểm duyệt an toàn.

---

### 30.3. Sơ đồ Tuần tự cho UC-ESS-05-03: Khai báo Thông tin Người thân & Liên hệ khẩn cấp (`Relative`)
> **Mục tiêu ca sử dụng:** Nhân viên tự khai báo thông tin người thân (`Relative`) và liên hệ khẩn cấp (`isEmergencyContact`) trong hồ sơ cá nhân (bảng lương LLA hiện không áp dụng giảm trừ gia cảnh thuế TNCN).  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Vào Tab "Gia đình & Người thân" và nhấn "+ Thêm người thân".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Hồ sơ cá nhân
    participant Ctrl as Bộ điều khiển Hồ sơ ESS
    participant DB as CSDL Hồ sơ & Thân nhân

    User->>UI: Nhập thông tin người thân (Họ tên, Quan hệ, SĐT, Ngày sinh, cờ Liên hệ khẩn cấp)
    UI->>Ctrl: Gửi thông tin khai báo người thân
    Ctrl->>Ctrl: Kiểm tra tính đầy đủ của Họ tên và Mối quan hệ
    alt Dữ liệu hợp lệ
        Ctrl->>DB: Lưu bản ghi Relative gắn với Employee hiện tại & ghi Audit Log
        DB-->>Ctrl: Xác nhận lưu bản ghi thành công
        Ctrl-->>UI: Thông báo thêm thông tin người thân thành công
        UI->>UI: Bổ sung dòng người thân vào danh sách trên hồ sơ
    else Thiếu Họ tên hoặc Mối quan hệ bắt buộc
        Ctrl-->>UI: Cảnh báo thiếu thông tin bắt buộc
        UI->>UI: Hiển thị thông báo yêu cầu bổ sung
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên khai báo thông tin người thân và đầu mối liên hệ khẩn cấp.
- **Xử lý nghiệp vụ:** Lớp Điều khiển xác thực thông tin bắt buộc và lưu bản ghi `Relative` gắn với nhân viên.
- **Kết thúc:** Thông tin gia đình và liên hệ khẩn cấp cập nhật tức thì trên hồ sơ.

---

### 30.4. Sơ đồ Tuần tự cho UC-ESS-05-04: Tải lên & Quản lý file scan Bằng cấp, Chứng chỉ
> **Mục tiêu ca sử dụng:** Lưu trữ và cập nhật các văn bằng tốt nghiệp, chứng chỉ nghề nghiệp mới hoàn thành.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Vào Tab "Học vấn & Bằng cấp", tải tệp scan văn bằng lên hệ thống.

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Hồ sơ cá nhân
    participant Ctrl as Bộ điều khiển Hồ sơ ESS
    participant DB as CSDL Hồ sơ Nhân viên

    User->>UI: Chọn tệp scan bằng cấp/chứng chỉ (PDF/JPG/PNG) và nhập Tên bằng, Đơn vị cấp
    UI->>Ctrl: Tải tệp lên hệ thống và gửi thông tin văn bằng
    Ctrl->>Ctrl: Kiểm tra định dạng tệp và dung lượng (< 10MB, định dạng an toàn)
    alt Tệp hợp lệ
        Ctrl->>Ctrl: Lưu tệp vào kho lưu trữ tài liệu bảo mật
        Ctrl->>DB: Lưu đường dẫn tệp và thông tin chứng chỉ vào CSDL
        DB-->>Ctrl: Xác nhận lưu trữ thành công
        Ctrl-->>UI: Thông báo tải lên văn bằng thành công
        UI->>UI: Hiển thị chứng chỉ mới trong danh mục kèm nút xem trước phóng to (Preview)
    else Tệp không hợp lệ (Vượt 10MB hoặc sai định dạng)
        Ctrl-->>UI: Cảnh báo tệp không hợp lệ hoặc dung lượng vượt quá giới hạn
        UI->>UI: Hiển thị thông báo yêu cầu chọn lại tệp tài liệu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên đính kèm file scan văn bằng hoặc chứng chỉ nghề nghiệp mới.
- **Xử lý nghiệp vụ:** Hệ thống quét kiểm tra định dạng và dung lượng tệp trước khi lưu trữ.
- **Xử lý ngoại lệ / Rẽ nhánh:** Nếu phát hiện tệp có dung lượng quá lớn hoặc sai định dạng, hệ thống chặn tải lên.
- **Kết thúc:** Bằng cấp được lưu trữ an toàn, hỗ trợ xem trước trực tiếp trên giao diện hồ sơ.

---


## 31. SƠ ĐỒ TUẦN TỰ PHÂN HỆ CAN-01 (CỔNG ỨNG VIÊN & MAGIC LINK)
---

### 31.1. Sơ đồ Tuần tự cho UC-CAN-01-01: Xem việc làm và Nộp CV trực tuyến (Không cần OTP)
> **Mục tiêu ca sử dụng:** Ứng viên xem các tin tuyển dụng đang mở công khai trên Trang Tuyển dụng và nộp hồ sơ trực tuyến ngay không cần tài khoản hay OTP.  
> **Tác nhân tương tác:** Ứng viên. | **Sự kiện kích hoạt:** Truy cập Trang Tuyển dụng công khai và nhấn "Nộp CV".

```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên
    participant UI as Trang Tuyển dụng Công khai
    participant Ctrl as Bộ điều khiển Cổng Ứng viên
    participant DB as CSDL Tin và Hồ sơ Ứng viên

    User->>UI: Tìm kiếm, lọc tin tuyển dụng theo phòng ban/cấp bậc/hình thức
    UI->>Ctrl: Yêu cầu lấy danh sách tin Đang tuyển (PUBLISHED)
    Ctrl->>DB: Truy vấn JobPosting trạng thái PUBLISHED
    DB-->>Ctrl: Trả về danh sách việc làm đang mở
    Ctrl-->>UI: Hiển thị danh sách việc làm công khai
    User->>UI: Nhấn "Nộp CV", nhập Họ tên, Email, SĐT, tải tệp CV lên và bấm Gửi
    UI->>Ctrl: Gửi dữ liệu nộp hồ sơ ứng tuyển
    Ctrl->>DB: Kiểm tra tin còn PUBLISHED, còn chỉ tiêu tuyển (open slots) & Email chưa nộp vào vị trí này
    DB-->>Ctrl: Trả về kết quả kiểm tra điều kiện nộp hồ sơ
    alt Hợp lệ, còn chỉ tiêu & Chưa từng nộp
        Ctrl->>DB: Lưu tệp CV, tạo Candidate (trạng thái APPLIED) & sinh mã tra cứu (LLA-XXXXXXXX)
        DB-->>Ctrl: Xác nhận lưu hồ sơ thành công
        Ctrl-->>UI: Trả về Mã tra cứu hồ sơ (LLA-XXXXXXXX, dự phòng client LLA-APP-...)
        UI->>UI: Thông báo nộp CV thành công kèm Mã tra cứu
    else Đã nộp trước đó, tin đã đóng hoặc hết chỉ tiêu
        Ctrl-->>UI: Trả về thông báo lỗi trùng hồ sơ / tin đã đóng / đủ chỉ tiêu
        UI->>UI: Hiển thị cảnh báo lỗi
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Ứng viên duyệt việc làm và bấm Nộp CV.
- **Xử lý nghiệp vụ:** Kiểm tra tin đang `PUBLISHED` & còn chỉ tiêu mở, lưu file CV tải lên, chống trùng `Email + Vị trí`, cấp mã tra cứu `LLA-XXXXXXXX` không cần OTP.
- **Kết thúc:** Hồ sơ được ghi nhận ở trạng thái `APPLIED`.

---

### 31.2. Sơ đồ Tuần tự cho UC-CAN-01-02: Đăng ký tài khoản Ứng viên & Xác thực OTP Email
> **Mục tiêu ca sử dụng:** Ứng viên đăng ký tài khoản riêng trên Cổng Ứng viên với mã OTP 6 số (hiệu lực 5 phút) gửi qua Email.  
> **Tác nhân tương tác:** Ứng viên. | **Sự kiện kích hoạt:** Chọn "Đăng ký tài khoản" trên Cổng Ứng viên.

```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên
    participant UI as Cổng Đăng ký Ứng viên
    participant Ctrl as Bộ điều khiển Tài khoản Ứng viên
    participant DB as CSDL CandidateUser và OTP
    participant Mail as Dịch vụ Email

    User->>UI: Nhập Email đăng ký và nhấn "Gửi mã OTP"
    UI->>Ctrl: Yêu cầu phát hành mã OTP xác thực email
    Ctrl->>DB: Kiểm tra Email chưa tồn tại tài khoản & không vi phạm thời gian chờ gửi lại 60 giây (Cooldown)
    Ctrl->>DB: Sinh OTP 6 số (hạn 5 phút / 300 giây) lưu vào bảng OTP
    Ctrl->>Mail: Gửi email chứa mã OTP 6 số đến ứng viên
    Mail-->>Ctrl: Xác nhận đã gửi email chứa mã OTP
    Ctrl-->>UI: Thông báo đã gửi mã OTP qua Email (bắt đầu đếm ngược 60s chống spam)
    UI->>UI: Hiển thị thông báo kiểm tra email và nhập OTP
    User->>UI: Nhập mã OTP 6 số và Mật khẩu mới để hoàn tất đăng ký
    UI->>Ctrl: Gửi thông tin xác thực OTP & đăng ký
    Ctrl->>DB: Kiểm tra mã OTP khớp và còn trong hạn 5 phút
    DB-->>Ctrl: Trả về kết quả xác thực OTP
    alt OTP hợp lệ và còn hạn
        Ctrl->>DB: Tạo tài khoản ứng viên & khởi tạo phiên đăng nhập (tự động đối soát hồ sơ đã nộp theo Email)
        DB-->>Ctrl: Xác nhận tạo tài khoản thành công
        Ctrl-->>UI: Trả về kết quả đăng ký & đăng nhập thành công
        UI->>UI: Chuyển vào trang theo dõi hồ sơ ứng tuyển cá nhân
    else OTP sai, hết hạn hoặc gửi lại quá nhanh (< 60 giây)
        Ctrl-->>UI: Báo lỗi mã OTP không hợp lệ / hết hạn / chờ hết 60 giây
        UI->>UI: Yêu cầu nhập lại hoặc chờ gửi mã mới
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Ứng viên yêu cầu mã OTP khi đăng ký tài khoản.
- **Xử lý nghiệp vụ:** Áp dụng thời gian chờ gửi lại 60 giây chống spam, sinh OTP 6 số hiệu lực 5 phút và tạo tài khoản `CandidateUser` (các hồ sơ đã nộp sẽ tự động khớp động theo Email khi mở danh sách hồ sơ của tôi).
- **Kết thúc:** Tài khoản ứng viên được kích hoạt an toàn.

---

### 31.3. Sơ đồ Tuần tự cho UC-CAN-01-03: Tra cứu tiến độ & Phản hồi Lịch phỏng vấn (Magic Link 1-chạm)
> **Mục tiêu ca sử dụng:** Ứng viên tra cứu tiến độ (Email + Mã hồ sơ/SĐT) hoặc mở Magic Link 24h trong email mời phỏng vấn để Xác nhận (`CONFIRM`) / Xin dời lịch (`RESCHEDULE`) / Từ chối (`DECLINE`).  
> **Tác nhân tương tác:** Ứng viên. | **Sự kiện kích hoạt:** Tra cứu hồ sơ hoặc mở Magic Link phỏng vấn.

```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên
    participant UI as Giao diện Magic Link / Tra cứu
    participant Ctrl as Bộ điều khiển Cổng Ứng viên
    participant DB as CSDL Lịch Phỏng vấn

    User->>UI: Mở Magic Link từ Email (hoặc nhập Email + SĐT/Mã hồ sơ để tra cứu)
    UI->>Ctrl: Gửi yêu cầu kiểm tra Magic Link ở chế độ Chỉ đọc (xem chi tiết lịch PV)
    Ctrl->>DB: Kiểm tra chữ ký token & thời hạn 24h của InterviewRound
    DB-->>Ctrl: Trả về thông tin lịch phỏng vấn
    alt Token hợp lệ và còn hạn 24h
        Ctrl-->>UI: Hiển thị chi tiết lịch PV & 3 nút phản hồi 1-chạm (chưa ghi thay đổi CSDL)
        User->>UI: Chọn CONFIRM / RESCHEDULE (kèm giờ đề xuất) / DECLINE và nhấn Gửi
        UI->>Ctrl: Gửi phản hồi 1-chạm của ứng viên
        Ctrl->>DB: Cập nhật CONFIRM hoặc đặt InterviewRound -> DECLINED (cho cả RESCHEDULE / DECLINE kèm tiền tố ghi chú)
        DB-->>Ctrl: Xác nhận lưu phản hồi thành công
        Ctrl-->>UI: Thông báo ghi nhận phản hồi thành công
        UI->>UI: Hiển thị xác nhận đã gửi phản hồi cho HR
    else Token sai hoặc đã quá hạn 24h
        Ctrl-->>UI: Trả về thông báo liên kết đã hết hạn
        UI->>UI: Hiển thị thông báo hết hạn liên kết
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Ứng viên bấm Magic Link hoặc tra cứu hồ sơ.
- **Xử lý nghiệp vụ:** Bước mở trang chỉ đọc để xác thực chữ ký và hạn 24h (an toàn trước trình quét liên kết tự động của email); khi ứng viên chủ động gửi phản hồi, hệ thống mới cập nhật `CONFIRM` hoặc chuyển `InterviewRound` sang `DECLINED` kèm tiền tố lý do cho cả dời lịch và từ chối.
- **Kết thúc:** Trạng thái phản hồi lịch phỏng vấn đồng bộ về cho Admin.

---

### 31.4. Sơ đồ Tuần tự cho UC-CAN-01-04 & 01-05: Phản hồi Offer qua Magic Link & Khai báo Pre-Onboarding
> **Mục tiêu ca sử dụng:** Ứng viên mở Magic Link Offer để Từ chối (`REJECT`) hoặc Đồng ý (`ACCEPT`) kèm khai báo luôn hồ sơ Pre-Onboarding (CCCD 12 số, ngân hàng, liên hệ khẩn cấp) trong cùng Transaction.  
> **Tác nhân tương tác:** Ứng viên. | **Sự kiện kích hoạt:** Nhấn Magic Link trong Email Thư mời nhận việc.

```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên
    participant UI as Giao diện Magic Link Offer
    participant Ctrl as Bộ điều khiển Offer và Hội nhập
    participant DB as CSDL Offer và PreOnboarding

    User->>UI: Mở Magic Link trong Email Thư mời nhận việc (Offer)
    UI->>Ctrl: Yêu cầu xác thực token Magic Link Offer
    Ctrl->>DB: Kiểm tra Offer còn PENDING & chưa quá hạn OFFER_EXPIRY_DAYS
    DB-->>Ctrl: Trả về thông tin Offer
    alt Offer hợp lệ và còn hạn
        Ctrl-->>UI: Hiển thị chi tiết Offer (Lương, Chức danh, Ngày nhận việc)
        alt Chọn Từ chối (REJECT)
            User->>UI: Nhập lý do và bấm Từ chối Offer
            UI->>Ctrl: Gửi yêu cầu từ chối Offer
            Ctrl->>DB: Cập nhật JobOffer -> REJECTED và Candidate -> REJECTED
            DB-->>Ctrl: Xác nhận cập nhật thành công
            Ctrl-->>UI: Thông báo đã ghi nhận từ chối Offer
        else Chọn Đồng ý (ACCEPT) & Khai báo Pre-Onboarding
            User->>UI: Chọn Đồng ý -> Nhập CCCD (12 số), Ngày sinh, Địa chỉ, STK ngân hàng, Liên hệ khẩn cấp
            UI->>Ctrl: Gửi lệnh ACCEPT kèm hồ sơ Pre-Onboarding
            Ctrl->>Ctrl: Kiểm tra định dạng CCCD 12 số, STK ngân hàng, ngày sinh
            alt Dữ liệu Pre-Onboarding hợp lệ
                Ctrl->>DB: Transaction: Cập nhật JobOffer -> ACCEPTED & lưu PreOnboardingProfile
                DB-->>Ctrl: Xác nhận hoàn tất giao dịch
                Ctrl-->>UI: Thông báo nhận việc & hoàn tất Pre-Onboarding thành công
            else Sai định dạng CCCD / thiếu thông tin
                Ctrl-->>UI: Báo lỗi định dạng trên biểu mẫu Pre-Onboarding
            end
        end
    else Offer đã hết hạn hoặc đã phản hồi trước đó
        Ctrl-->>UI: Trả về thông báo Offer không còn hiệu lực
    end
    UI->>UI: Hiển thị kết quả xử lý trên màn hình
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Ứng viên mở Magic Link trong email Offer.
- **Xử lý nghiệp vụ:** Khi `ACCEPT`, hệ thống bắt buộc khai báo hồ sơ Pre-Onboarding (CCCD 12 số, ngân hàng, liên hệ khẩn cấp) và lưu nguyên tử trong Transaction; khi `REJECT`, đóng cả Offer và hồ sơ ứng viên.
- **Xử lý ngoại lệ / Rẽ nhánh:** Quá hạn `OFFER_EXPIRY_DAYS` hoặc lỗi định dạng CCCD sẽ bị chặn lại.
- **Kết thúc:** Dữ liệu sẵn sàng để Admin duyệt tiếp nhận chính thức tại Pre-Onboarding Hub.

---


## 32. SƠ ĐỒ TUẦN TỰ QUY TRÌNH NGHIỆP VỤ LIÊN HOÀN (CROSS-ACTOR END-TO-END)
---

### 32.1. Quy trình Liên hoàn: Tuyển dụng -> Phỏng vấn Magic Link -> Offer & Pre-Onboarding -> Nhân viên mới
> **Mục tiêu ca sử dụng:** Mô tả luồng tương tác xuyên suốt từ lúc Quản trị viên đăng tin tuyển dụng, Ứng viên nộp CV và phản hồi Magic Link (Phỏng vấn & Offer + Pre-Onboarding), đến khi Quản trị viên duyệt 1-chạm chuyển đổi thành Nhân viên chính thức.  
> **Tác nhân tương tác:** Quản trị viên (Admin), Ứng viên. | **Sự kiện kích hoạt:** Tạo yêu cầu tuyển dụng và xuất bản tin.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản trị viên (Admin)
    actor Cand as Ứng viên
    participant UI as Giao diện Tuyển dụng & Cổng Ứng viên
    participant Ctrl as Bộ điều khiển Tuyển dụng & Hội nhập
    participant DB as CSDL Tuyển dụng & Nhân sự
    participant Mail as Dịch vụ Email

    Admin->>UI: Tạo & xuất bản tin tuyển dụng (PUBLISHED)
    UI->>Ctrl: Kiểm tra định biên phòng ban và mở tin công khai
    Ctrl->>DB: Lưu JobPosting (PUBLISHED)
    Cand->>UI: Xem tin công khai và nộp CV trực tuyến (không cần OTP)
    UI->>Ctrl: Kiểm tra còn chỉ tiêu mở & trùng Email + Vị trí
    Ctrl->>DB: Lưu Candidate (APPLIED) và sinh mã tra cứu LLA-XXXXXXXX
    Admin->>UI: Kéo thả ATS sang Lên lịch phỏng vấn & gửi lời mời
    Ctrl->>DB: Tạo InterviewRound kèm Magic Link 24h
    Ctrl->>Mail: Gửi email mời phỏng vấn chứa Magic Link
    Cand->>UI: Mở Magic Link 1-chạm phản hồi (CONFIRM / RESCHEDULE / DECLINE)
    Admin->>UI: Chấm điểm phỏng vấn (thang 1–10) hoặc đánh dấu Vắng mặt (CANCELLED [NO_SHOW])
    alt Đạt phỏng vấn & Gửi Thư mời Offer (>= 85% BLLĐ)
        Ctrl->>Mail: Gửi email Thư mời nhận việc kèm Magic Link Offer
        Cand->>UI: Mở Magic Link Offer
        alt Ứng viên Đồng ý (ACCEPT) & Khai báo Pre-Onboarding (CCCD 12 số, STK)
            Ctrl->>DB: Lưu JobOffer (ACCEPTED) và PreOnboardingProfile
            Admin->>UI: Nhấn "Accept & Onboard" tại Pre-Onboarding Hub
            Ctrl->>DB: Giao dịch tạo Employee, Account, Contract, Lịch sử & đóng tin nếu đủ quota (Checklist sinh khi mở OnboardingMgmt)
            Ctrl-->>UI: Hoàn tất chuyển đổi Ứng viên thành Nhân viên mới
        else Ứng viên Từ chối (REJECT) hoặc Offer quá hạn
            Ctrl->>DB: Cập nhật JobOffer -> REJECTED và đóng hồ sơ ứng viên
            Ctrl-->>UI: Thông báo kết thúc quy trình Offer
        end
    else Không đạt phỏng vấn / Vắng mặt không lý do
        Ctrl->>DB: Chuyển trạng thái Candidate -> REJECTED
        Ctrl-->>UI: Đóng hồ sơ ứng viên ở vòng phỏng vấn
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên xuất bản tin tuyển dụng sau khi kiểm tra định biên.
- **Xử lý nghiệp vụ:** Ứng viên nộp CV và tương tác qua Magic Link cho cả vòng Phỏng vấn lẫn Thư mời nhận việc kèm khai báo Pre-Onboarding; Quản trị viên chốt duyệt 1-chạm để sinh toàn bộ hồ sơ nhân sự.
- **Kết thúc:** Ứng viên chính thức trở thành Nhân viên trong hệ thống.

---

### 32.2. Quy trình Liên hoàn: Xin nghỉ phép -> Phê duyệt / Thu hồi -> Đồng bộ Bảng công & Quỹ phép
> **Mục tiêu ca sử dụng:** Mô tả luồng phối hợp giữa Nhân viên và Quản trị viên trong chu trình xin nghỉ phép, kiểm tra khóa sổ, Soft-lock quỹ phép, phê duyệt đồng bộ bảng công và thu hồi hoàn phép.  
> **Tác nhân tương tác:** Nhân viên, Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhân viên tạo đơn xin nghỉ phép trên cổng ESS.

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Nhân viên
    actor Admin as Quản trị viên (Admin)
    participant UI as Cổng ESS & Quản lý Phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Phép, Lễ & Bảng công

    Emp->>UI: Nộp đơn xin nghỉ phép (nhập người bàn giao nếu > 2 ngày)
    UI->>Ctrl: Kiểm tra khóa sổ kỳ lương, trùng lịch, ngày Lễ & quỹ phép khả dụng
    Ctrl->>DB: Lưu LeaveRequest (PENDING) và tạm giữ số ngày phép (Soft-lock)
    Admin->>UI: Xem đơn chờ duyệt và nhấn Phê duyệt (hoặc Từ chối)
    Ctrl->>DB: Kiểm tra khóa sổ kỳ lương & chặn tự duyệt
    alt Phê duyệt đơn hợp lệ
        Ctrl->>DB: Chuyển trạng thái APPROVED, trừ quỹ phép & ghi công ON_LEAVE
    else Từ chối hoặc Thu hồi đơn đã duyệt (khi kỳ lương chưa khóa)
        Ctrl->>DB: Chuyển REJECTED, hoàn trả quỹ phép & hoàn tác công ON_LEAVE
    end
    Ctrl-->>UI: Đồng bộ trạng thái đơn, quỹ phép và bảng công cho cả hai bên
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên nộp đơn xin nghỉ phép trên cổng ESS.
- **Xử lý nghiệp vụ:** Hệ thống tạm giữ quỹ phép ngay khi nộp đơn và chỉ trừ chính thức kèm đồng bộ bảng công `ON_LEAVE` khi Quản trị viên phê duyệt; nếu thu hồi trước khi khóa sổ, hệ thống hoàn tác cả phép lẫn công.
- **Kết thúc:** Quỹ phép và Bảng chấm công luôn đồng bộ giữa Nhân viên và Quản trị viên.

---

### 32.3. Quy trình Liên hoàn: Đăng ký OT -> Đối soát Log chấm công -> Phê duyệt
> **Mục tiêu ca sử dụng:** Mô tả quy trình liên hoàn từ lúc Nhân viên đăng ký làm thêm giờ tuân thủ 3 trần Điều 107 BLLĐ đến lúc Quản trị viên đối soát log máy chấm công thực tế và phê duyệt hệ số Điều 98 BLLĐ.  
> **Tác nhân tương tác:** Nhân viên, Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhân viên gửi đơn đăng ký OT.

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Nhân viên
    actor Admin as Quản trị viên (Admin)
    participant UI as Cổng ESS & Quản lý OT
    participant Ctrl as Bộ điều khiển Làm thêm giờ
    participant DB as CSDL OT & Log Chấm công

    Emp->>UI: Đăng ký làm thêm giờ (Ngày, Số giờ, Lý do)
    UI->>Ctrl: Kiểm tra khóa sổ, trùng ngày nghỉ phép & 3 trần (4h/ngày, 40h/tháng, 200h/năm)
    alt Thỏa mãn 3 trần Điều 107 BLLĐ và không xung đột lịch/khóa sổ
        Ctrl->>DB: Lưu đơn OT ở trạng thái PENDING
        Admin->>UI: Mở danh sách đơn OT và đối soát log Check-out máy chấm công
        Ctrl->>DB: Truy xuất bản ghi chấm công trong ngày làm thêm
        DB-->>Ctrl: Phân loại kết quả (QUALIFIED / UNDER_HOURS / ZERO_OT / NO_CHECKOUT)
        Admin->>UI: Xác nhận Phê duyệt hoặc Từ chối đơn OT
        alt Quản trị viên Phê duyệt (Kỳ lương chưa khóa)
            Ctrl->>DB: Cập nhật APPROVED kèm số giờ thực tế & hệ số 150%/200%/300%
        else Quản trị viên Từ chối (hoặc thiếu log hợp lệ)
            Ctrl->>DB: Cập nhật REJECTED kèm lý do từ chối
        end
        Ctrl-->>UI: Thông báo kết quả duyệt OT lên cổng ESS của Nhân viên
    else Vượt trần giờ OT hoặc kỳ lương đã khóa / trùng ngày nghỉ phép
        Ctrl-->>UI: Chặn đăng ký OT và trả về thông báo lỗi chi tiết cho Nhân viên
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên nộp kế hoạch làm thêm giờ qua cổng ESS.
- **Xử lý nghiệp vụ:** Hệ thống kiểm soát 3 trần Điều 107 BLLĐ khi đăng ký, sau đó đối soát giờ ra thực tế từ máy chấm công để Quản trị viên chốt giờ OT hợp lệ theo Điều 98 BLLĐ.
- **Kết thúc:** Giờ OT được xác thực chính xác để đưa vào kỳ tính lương.

---

### 32.4. Quy trình Liên hoàn: Chu kỳ Đánh giá KPI (Giao mẫu -> Tự chấm -> Xếp loại & Đổ thưởng)
> **Mục tiêu ca sử dụng:** Mô tả luồng phối hợp khép kín một chu kỳ đánh giá KPI từ khi Quản trị viên giao chỉ tiêu từ mẫu chuẩn, Nhân viên tự chấm kết quả thực tế, đến khi Quản trị viên chấm điểm, xếp loại A/B/C/D và chốt kỳ đánh giá.  
> **Tác nhân tương tác:** Quản trị viên (Admin), Nhân viên. | **Sự kiện kích hoạt:** Khởi tạo và giao mục tiêu KPI chu kỳ mới.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản trị viên (Admin)
    actor Emp as Nhân viên
    participant UI as Giao diện KPI & Cổng ESS KPI
    participant Ctrl as Bộ điều khiển KPI
    participant DB as CSDL Mẫu & Đánh giá KPI

    Admin->>UI: Chọn mẫu chuẩn phòng ban và giao mục tiêu KPI cho nhân viên
    Ctrl->>Ctrl: Kiểm tra tổng trọng số mẫu KPI = 100% và chưa giao trùng chu kỳ
    alt Mẫu hợp lệ (100%) và chưa giao trùng
        Ctrl->>DB: Tạo phân bổ KPI kèm khóa cứng Target và Weight
        Emp->>UI: Truy cập cổng ESS, nhập kết quả thực tế đạt được (Achieved)
        opt Nếu cố tình sửa Target hoặc Weight
            Ctrl-->>UI: Từ chối thao tác (Chỉ đọc - Chống gian lận dữ liệu)
        end
        Ctrl->>Ctrl: Tính điểm tự đánh giá theo trọng số
        Ctrl->>DB: Lưu điểm tự đánh giá của Nhân viên
        Admin->>UI: Xem điểm tự chấm, nhập điểm đánh giá chính thức và nhận xét
        Ctrl->>Ctrl: Tính tổng điểm và xếp loại theo ngưỡng (>=90 A, >=75 B, >=60 C, <60 D)
        Admin->>UI: Chốt duyệt kỳ đánh giá KPI
        Ctrl->>DB: Khóa kết quả đánh giá chu kỳ phục vụ xét thưởng
        Ctrl-->>UI: Hiển thị kết quả xếp loại chính thức cho Nhân viên
    else Tổng trọng số khác 100% hoặc nhân viên đã có KPI chu kỳ này
        Ctrl-->>UI: Báo lỗi ràng buộc mẫu KPI hoặc trùng chu kỳ giao
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên giao bộ mục tiêu KPI chuẩn hóa cho nhân viên.
- **Xử lý nghiệp vụ:** Nhân viên cập nhật kết quả thực tế nhưng bị khóa cứng Target/Weight; Quản trị viên chấm điểm chính thức, xếp loại theo 4 ngưỡng và chốt chu kỳ.
- **Kết thúc:** Kết quả đánh giá hiệu suất được lưu trữ minh bạch cho cả hai tác nhân.

---

### 32.5. Quy trình Liên hoàn: Tính lương LLA (17 cột UI / 24 cột Excel) -> Khóa sổ -> Phiếu lương ESS
> **Mục tiêu ca sử dụng:** Mô tả luồng liên hoàn từ lúc Quản trị viên chạy tính lương chuẩn LLA (tách chặng hợp đồng, phụ cấp 500k, KPI Cột G, Cột O chỉ ghi nhận không trừ Net, **3 quỹ BHXH 8% / BHYT 1.5% / BHTN 1% kèm trễ 3 tháng**, **Công đoàn 100k**, **không thuế TNCN**) và khóa sổ kỳ lương, đến lúc Nhân viên tra cứu phiếu lương điện tử bảo mật Anti-IDOR trên cổng ESS.  
> **Tác nhân tương tác:** Quản trị viên (Admin), Nhân viên. | **Sự kiện kích hoạt:** Chạy tính lương kỳ tháng mới.

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Quản trị viên (Admin)
    actor Emp as Nhân viên
    participant UI as Bảng lương & Cổng ESS Phiếu lương
    participant Ctrl as Động cơ Tính lương Gross-Net
    participant DB as CSDL Lương, Công, OT & KPI

    Admin->>UI: Chọn Tháng/Năm và chạy tính toán bảng lương LLA (17 cột UI)
    Ctrl->>DB: Kiểm tra trạng thái khóa sổ kỳ lương
    alt Kỳ lương chưa khóa (DRAFT / mới)
        Ctrl->>DB: Tổng hợp công chuẩn động, tách chặng hợp đồng, phụ cấp 500k, KPI Cột G, OT & Cột O chỉ ghi nhận
        Ctrl->>Ctrl: Áp dụng 3 quỹ BHXH/BHYT/BHTN (trễ 3 tháng, ngày 15, >= 14 ngày), Công đoàn 100k (taxDeduction = 0)
        opt Nếu nhân sự mới thiếu hồ sơ > 7 ngày lịch và chưa có BOD Override
            Ctrl->>Ctrl: Gắn cờ Tạm giữ chi trả lương trên phiếu lương
        end
        Ctrl->>DB: Lưu bảng lương kỳ (DRAFT)
        Admin->>UI: Đối soát số liệu (hỗ trợ Xuất Excel 24 cột) và nhấn Khóa sổ kỳ lương (LOCKED)
        Ctrl->>DB: Đóng băng kỳ lương và các dữ liệu công/phép/OT liên quan
    else Kỳ lương đã khóa (LOCKED)
        Ctrl-->>UI: Từ chối tính lại cho tới khi mở khóa sổ
    end
    Emp->>UI: Mở mục Phiếu lương điện tử trên cổng ESS (Ẩn/Hiện số tiền, In A4, Thắc mắc C&B)
    UI->>Ctrl: Yêu cầu xem chi tiết phiếu lương tháng
    Ctrl->>Ctrl: Xác thực quyền sở hữu Anti-IDOR
    alt Đúng chủ sở hữu phiếu lương
        Ctrl->>DB: Truy xuất chi tiết thu nhập, 3 quỹ BHXH/BHYT/BHTN, Công đoàn, Cột O & Thực nhận (Net)
        Ctrl-->>UI: Hiển thị phiếu lương điện tử chi tiết cho Nhân viên
    else Truy cập trái phép phiếu lương người khác
        Ctrl-->>UI: Từ chối trả dữ liệu (Vi phạm bảo mật Anti-IDOR)
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên tổng hợp và tính toán bảng lương chuẩn LLA cho toàn công ty.
- **Xử lý nghiệp vụ:** Sau khi khóa sổ (`LOCKED`), dữ liệu được đóng băng an toàn; Nhân viên truy cập phiếu lương cá nhân qua lớp kiểm soát Anti-IDOR, đối soát đầy đủ 3 quỹ bảo hiểm, Công đoàn 100k và ghi chú Cột O.
- **Kết thúc:** Phiếu lương minh bạch đến từng khoản thu nhập và trích nộp thực tế.

---


## 33. SƠ ĐỒ TUẦN TỰ CÁC CHỨC NĂNG BỔ SUNG ĐỒNG BỘ MÃ NGUỒN
---

### 33.1. Sơ đồ Tuần tự: Đăng nhập theo Cổng (`ADMIN` / `EMPLOYEE`), Kiểm tra khóa & Đổi mật khẩu lần đầu
> **Mục tiêu ca sử dụng:** Xác thực tài khoản nội bộ đúng với cổng đăng nhập (`ADMIN` hoặc `EMPLOYEE`), kiểm tra cờ khóa tài khoản (`isActive`) và bắt buộc điều hướng đổi mật khẩu lần đầu nếu bật `mustChangePassword`.  
> **Tác nhân tương tác:** Quản trị viên (Admin), Nhân viên. | **Sự kiện kích hoạt:** Nhập tên đăng nhập/email và mật khẩu tại màn hình Đăng nhập cổng tương ứng.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Nhân viên
    participant UI as Giao diện Đăng nhập
    participant Ctrl as Bộ điều khiển Xác thực
    participant DB as CSDL Tài khoản & Nhân sự

    User->>UI: Nhập tài khoản, mật khẩu tại Cổng (ADMIN hoặc EMPLOYEE) và nhấn Đăng nhập
    UI->>Ctrl: Gửi thông tin xác thực kèm loại cổng truy cập (portal)
    Ctrl->>DB: Tìm kiếm tài khoản, đối chiếu mật khẩu băm, vai trò khớp Cổng & trạng thái isActive
    DB-->>Ctrl: Trả về thông tin tài khoản, isActive và cờ mustChangePassword
    alt Thông tin đúng, khớp cổng (portal) và tài khoản đang hoạt động (isActive = true)
        Ctrl->>Ctrl: Khởi tạo phiên làm việc theo vai trò & ghi Audit Log đăng nhập
        alt Lần đầu đăng nhập (mustChangePassword = true)
            Ctrl-->>UI: Phản hồi yêu cầu đổi mật khẩu lần đầu
            UI->>UI: Chuyển hướng sang trang Đổi mật khẩu lần đầu bắt buộc
        else Đã đổi mật khẩu trước đó
            Ctrl-->>UI: Phản hồi đăng nhập thành công kèm vai trò cổng truy cập
            UI->>UI: Điều hướng vào cổng Quản trị hoặc Cổng ESS
        end
    else Sai mật khẩu, sai cổng đăng nhập hoặc tài khoản đã bị khóa (isActive = false)
        Ctrl-->>UI: Từ chối đăng nhập và trả về thông báo lỗi tương ứng
        UI->>UI: Hiển thị cảnh báo sai thông tin, sai cổng hoặc tài khoản đã bị khóa
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng nội bộ đăng nhập tại cổng Admin hoặc cổng Nhân viên ESS.
- **Xử lý nghiệp vụ:** Hệ thống kiểm tra khớp vai trò với cổng truy cập (`ADMIN` vs `EMPLOYEE`), kiểm tra `isActive` và bắt buộc chuyển sang đổi mật khẩu lần đầu nếu `mustChangePassword = true`.
- **Kết thúc:** Điều hướng đúng cổng làm việc an toàn.

---

### 33.2. Sơ đồ Tuần tự: Đổi mật khẩu lần đầu & Đổi mật khẩu cá nhân
> **Mục tiêu ca sử dụng:** Phân tách 2 luồng: (1) Đổi mật khẩu bắt buộc lần đầu (cấm giữ mật khẩu mặc định `'123456'`, tắt `mustChangePassword` và cấp lại phiên mới); (2) Chủ động đổi mật khẩu từ menu Avatar sau khi xác thực mật khẩu cũ.  
> **Tác nhân tương tác:** Quản trị viên (Admin), Nhân viên. | **Sự kiện kích hoạt:** Bị chuyển hướng đổi mật khẩu lần đầu hoặc mở chức năng Đổi mật khẩu.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin) / Nhân viên
    participant UI as Giao diện Đổi mật khẩu
    participant Ctrl as Bộ điều khiển Tài khoản
    participant DB as CSDL Tài khoản

    User->>UI: Nhập Mật khẩu mới (>= 6 ký tự) & Mật khẩu cũ (nếu đổi từ menu Avatar)
    UI->>Ctrl: Gửi yêu cầu đổi mật khẩu (lần đầu hoặc đổi chủ động)
    Ctrl->>DB: Truy vấn mật khẩu hiện tại và cờ mustChangePassword của tài khoản
    DB-->>Ctrl: Trả về thông tin tài khoản hiện hành
    alt Đổi mật khẩu lần đầu hợp lệ (Mật khẩu mới != '123456' & >= 6 ký tự)
        Ctrl->>DB: Băm mật khẩu mới, đặt mustChangePassword = false & cấp lại phiên đăng nhập mới
        Ctrl-->>UI: Thông báo kích hoạt tài khoản thành công & vào Portal
    else Đổi mật khẩu chủ động hợp lệ (Khớp mật khẩu cũ & mật khẩu mới >= 6 ký tự)
        Ctrl->>DB: Lưu mật khẩu mới đã mã hóa vào CSDL & ghi Audit Log
        Ctrl-->>UI: Thông báo đổi mật khẩu thành công
    else Sai mật khẩu cũ, trùng '123456' hoặc xác nhận không khớp
        Ctrl-->>UI: Trả về thông báo lỗi xác thực mật khẩu
        UI->>UI: Yêu cầu kiểm tra và nhập lại mật khẩu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Người dùng đổi mật khẩu bắt buộc lần đầu hoặc chủ động đổi mật khẩu từ menu cá nhân.
- **Xử lý nghiệp vụ:** Luồng lần đầu cấm sử dụng lại `'123456'`, tắt cờ `mustChangePassword` và làm mới phiên đăng nhập; luồng chủ động đối chiếu mật khẩu cũ trước khi ghi đè.
- **Kết thúc:** Mật khẩu mới được mã hóa lưu trữ an toàn.

---

### 33.3. Sơ đồ Tuần tự: Nhập hàng loạt Phòng ban & Vị trí từ file Excel (Bulk Import)
> **Mục tiêu ca sử dụng:** Cho phép Quản trị viên nhập hàng loạt dữ liệu Phòng ban hoặc Vị trí chức danh từ tệp Excel mẫu để khởi tạo nhanh cơ cấu tổ chức.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Chọn tệp Excel và nhấn "Nhập dữ liệu (Import)".

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Tổ chức / Chức danh
    participant Ctrl as Bộ điều khiển Nhập dữ liệu
    participant DB as CSDL Phòng ban & Vị trí

    User->>UI: Chọn tệp Excel danh sách Phòng ban hoặc Vị trí và nhấn Nhập dữ liệu
    UI->>Ctrl: Gửi dữ liệu tệp Excel lên hệ thống
    Ctrl->>Ctrl: Đọc các dòng dữ liệu và kiểm tra định dạng, trường bắt buộc
    Ctrl->>DB: Kiểm tra trùng mã phòng ban / vị trí trong CSDL
    DB-->>Ctrl: Trả về danh sách mã đã tồn tại
    alt Dữ liệu hợp lệ và không xung đột
        Ctrl->>DB: Lưu hàng loạt bản ghi Phòng ban / Vị trí mới vào CSDL
        DB-->>Ctrl: Xác nhận số lượng bản ghi đã thêm thành công
        Ctrl-->>UI: Phản hồi kết quả nhập liệu (số dòng thành công)
        UI->>UI: Làm mới bảng danh sách tổ chức
    else Có dòng dữ liệu lỗi định dạng hoặc trùng mã
        Ctrl-->>UI: Trả về báo cáo chi tiết các dòng lỗi cần chỉnh sửa
        UI->>UI: Hiển thị thông báo lỗi nhập liệu trên màn hình
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên tải lên tệp Excel chứa danh sách phòng ban hoặc vị trí chức danh.
- **Xử lý nghiệp vụ:** Hệ thống phân tích từng dòng, kiểm tra trùng mã và tính hợp lệ trước khi lưu hàng loạt.
- **Kết thúc:** Danh mục tổ chức được cập nhật nhanh chóng hoặc báo cáo chính xác các dòng lỗi.

---

### 33.4. Sơ đồ Tuần tự: Cấu hình Loại nghỉ phép (Tự động sinh mã LP01 & Chỉnh sửa)
> **Mục tiêu ca sử dụng:** Quản trị danh mục các loại nghỉ phép của công ty với cơ chế tự động sinh mã định danh tăng dần (`LP01`, `LP02`...) và cập nhật chính sách từng loại.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Mở màn hình Cấu hình Loại nghỉ phép và nhấn Thêm mới hoặc Sửa.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Cấu hình Loại nghỉ phép
    participant Ctrl as Bộ điều khiển Nghỉ phép
    participant DB as CSDL Loại nghỉ phép

    User->>UI: Nhập Tên loại nghỉ, Số ngày tối đa/lần, Có hưởng lương và nhấn Lưu
    UI->>Ctrl: Gửi yêu cầu tạo mới hoặc cập nhật Loại nghỉ phép
    alt Tạo mới Loại nghỉ phép
        Ctrl->>DB: Truy vấn mã loại phép lớn nhất hiện có
        DB-->>Ctrl: Trả về mã cuối cùng (ví dụ: LP05)
        Ctrl->>Ctrl: Tự động sinh mã tiếp theo (LP06)
        Ctrl->>DB: Lưu Loại nghỉ phép mới vào CSDL
    else Chỉnh sửa Loại nghỉ phép hiện có
        Ctrl->>DB: Cập nhật thông số chính sách của Loại nghỉ phép theo mã
    end
    DB-->>Ctrl: Xác nhận lưu thành công
    Ctrl-->>UI: Phản hồi cập nhật danh mục Loại nghỉ phép thành công
    UI->>UI: Hiển thị loại nghỉ phép mới/cập nhật lên bảng danh sách
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thêm mới hoặc chỉnh sửa thông số một loại nghỉ phép.
- **Xử lý nghiệp vụ:** Khi tạo mới, hệ thống tự động sinh mã tuần tự chuẩn hóa (`LP01`, `LP02`...) thay vì để người dùng nhập tay dễ trùng lặp.
- **Kết thúc:** Danh mục loại nghỉ phép được đồng bộ với cổng đăng ký nghỉ phép của nhân viên.

---

### 33.5. Sơ đồ Tuần tự: Khai báo & Xóa Lịch nghỉ Lễ, Tết (Điều 112 BLLĐ)
> **Mục tiêu ca sử dụng:** Thêm mới hoặc xóa các ngày nghỉ Lễ, Tết hưởng nguyên lương (có kiểm tra kỳ lương chưa khóa `LOCKED`, không hỗ trợ sửa trực tiếp) để hệ thống loại trừ khi tính phép năm, ghi `1.0` công `HOLIDAY` khi chạy quét công ngày / đồng bộ tháng, và áp dụng hệ số OT 300%.  
> **Tác nhân tương tác:** Quản trị viên (Admin). | **Sự kiện kích hoạt:** Thêm mới hoặc Xóa ngày nghỉ Lễ, Tết trên màn hình Lịch nghỉ lễ.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên (Admin)
    participant UI as Giao diện Lịch nghỉ Lễ, Tết
    participant Ctrl as Bộ điều khiển Nghỉ lễ
    participant DB as CSDL Ngày nghỉ Lễ & Kỳ lương

    User->>UI: Nhập Tên ngày lễ, Ngày áp dụng (Thêm mới) hoặc nhấn Xóa ngày lễ
    UI->>Ctrl: Gửi yêu cầu thêm mới hoặc xóa bản ghi ngày nghỉ lễ
    Ctrl->>DB: Kiểm tra kỳ lương tháng đó chưa KHÓA (LOCKED) & kiểm tra trùng ngày lễ
    DB-->>Ctrl: Trả về kết quả kiểm tra kỳ lương và ngày lễ
    alt Kỳ lương chưa khóa và dữ liệu ngày lễ hợp lệ
        Ctrl->>DB: Lưu mới hoặc Xóa bản ghi Holiday & ghi Audit Log (công 1.0 Lễ áp dụng khi chạy Quét công / Đồng bộ tháng)
        DB-->>Ctrl: Xác nhận cập nhật lịch nghỉ lễ thành công
        Ctrl-->>UI: Phản hồi cập nhật Lịch nghỉ lễ thành công
        UI->>UI: Làm mới bảng Lịch nghỉ Lễ, Tết theo năm
    else Kỳ lương đã khóa sổ hoặc trùng ngày lễ
        Ctrl-->>UI: Báo lỗi trùng ngày nghỉ lễ hoặc kỳ lương đã khóa
        UI->>UI: Hiển thị cảnh báo lỗi trên biểu mẫu
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên thêm mới hoặc xóa ngày nghỉ Lễ, Tết hàng năm.
- **Xử lý nghiệp vụ:** Hệ thống kiểm tra khóa sổ kỳ lương và chống trùng ngày; khi chạy quét công ngày hoặc đồng bộ tháng, bảng công tự ghi nhận `1.0` công Lễ cho nhân sự đang làm việc, đồng thời loại trừ khi tính phép và áp dụng hệ số OT 300%.
- **Kết thúc:** Lịch nghỉ Lễ, Tết được áp dụng đồng bộ trên toàn hệ thống.

---

### 33.6. Sơ đồ Tuần tự: Gửi & Duyệt Yêu cầu thay đổi thông tin hồ sơ (ProfileChangeRequest)
> **Mục tiêu ca sử dụng:** Nhân viên gửi yêu cầu thay đổi các thông tin định danh/hồ sơ nhạy cảm cần kiểm duyệt, và Quản trị viên xem xét Phê duyệt (tự động cập nhật hồ sơ) hoặc Từ chối kèm lý do.  
> **Tác nhân tương tác:** Nhân viên, Quản trị viên (Admin). | **Sự kiện kích hoạt:** Nhân viên gửi yêu cầu cập nhật hồ sơ hoặc Quản trị viên nhấn Duyệt/Từ chối yêu cầu.

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Nhân viên
    actor Admin as Quản trị viên (Admin)
    participant UI as Cổng ESS & Quản lý Yêu cầu Hồ sơ
    participant Ctrl as Bộ điều khiển Hồ sơ Nhân sự
    participant DB as CSDL ProfileChangeRequest & Hồ sơ

    Emp->>UI: Nhập thông tin hồ sơ cần điều chỉnh và lý do thay đổi
    UI->>Ctrl: Gửi yêu cầu thay đổi thông tin hồ sơ (ProfileChangeRequest)
    Ctrl->>DB: Lưu yêu cầu ở trạng thái Chờ duyệt (PENDING)
    Admin->>UI: Mở danh sách yêu cầu thay đổi hồ sơ và đối chiếu thông tin cũ/mới
    Admin->>UI: Nhấn Phê duyệt hoặc Từ chối (kèm ghi chú)
    UI->>Ctrl: Gửi quyết định xử lý yêu cầu thay đổi hồ sơ
    alt Quản trị viên Phê duyệt
        Ctrl->>DB: Cập nhật trạng thái yêu cầu thành Đã duyệt (APPROVED)
        Ctrl->>DB: Ghi đè thông tin mới vào Hồ sơ nhân sự chính thức
        DB-->>Ctrl: Xác nhận cập nhật hồ sơ thành công
    else Quản trị viên Từ chối
        Ctrl->>DB: Cập nhật trạng thái yêu cầu thành Từ chối (REJECTED) kèm lý do
        DB-->>Ctrl: Xác nhận lưu trạng thái từ chối
    end
    Ctrl-->>UI: Phản hồi kết quả xử lý yêu cầu đến cả Quản trị viên và Nhân viên
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên đề xuất thay đổi thông tin hồ sơ cần kiểm soát chặt chẽ.
- **Xử lý nghiệp vụ:** Yêu cầu được lưu chờ duyệt; chỉ khi Quản trị viên phê duyệt thì dữ liệu mới được ghi vào hồ sơ chính thức.
- **Kết thúc:** Đảm bảo tính chính xác và kiểm soát thay đổi dữ liệu nhân sự.

---

### 33.7. Sơ đồ Tuần tự: Xem Tổng quan cá nhân trên Cổng Nhân viên (ESS Dashboard)
> **Mục tiêu ca sử dụng:** Tổng hợp nhanh toàn bộ thông tin cá nhân quan trọng ngay khi Nhân viên đăng nhập vào Cổng tự phục vụ: thống kê ngày công tháng hiện tại, số ngày phép năm còn lại, phiếu lương gần nhất, danh sách tài sản công ty đang giao giữ, trạng thái các đơn từ gần đây và sổ tay quy định chấm công.  
> **Tác nhân tương tác:** Nhân viên. | **Sự kiện kích hoạt:** Đăng nhập vào Cổng Nhân viên tự phục vụ hoặc chọn mục "Tổng quan".

```mermaid
sequenceDiagram
    autonumber
    actor User as Nhân viên
    participant UI as Cổng ESS Tổng quan Cá nhân
    participant Ctrl as Bộ điều khiển Cổng Nhân viên
    participant DB as CSDL Công, Phép, Lương, Tài sản & Đơn từ

    User->>UI: Truy cập trang Tổng quan cá nhân sau khi đăng nhập
    UI->>Ctrl: Yêu cầu nạp gói dữ liệu tổng quan theo mã nhân viên từ phiên đăng nhập
    Ctrl->>DB: Truy vấn số ngày công tháng hiện tại, tồn quỹ phép năm và phiếu lương kỳ gần nhất
    Ctrl->>DB: Truy vấn danh sách tài sản đang nắm giữ và các đơn giải trình / nghỉ phép / OT gần đây
    DB-->>Ctrl: Trả về đầy đủ dữ liệu cá nhân của nhân viên
    Ctrl-->>UI: Phản hồi gói chỉ số tổng quan cá nhân & quy định chấm công hiện hành
    UI->>UI: Hiển thị các thẻ thống kê, danh sách tài sản, trạng thái đơn từ & lối tắt thao tác nhanh
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Nhân viên mở trang chủ Cổng Nhân viên tự phục vụ.
- **Xử lý nghiệp vụ:** Bộ điều khiển tổng hợp song song dữ liệu chấm công, phép năm, lương gần nhất, tài sản và đơn từ của đúng chủ tài khoản.
- **Kết thúc:** Nhân viên nắm bắt toàn cảnh trạng thái làm việc và truy cập nhanh các chức năng tự phục vụ.

---

### 33.8. Sơ đồ Tuần tự: Hệ thống tự động đóng Lịch phỏng vấn & Thư mời Offer quá hạn
> **Mục tiêu ca sử dụng:** Tiến trình định kỳ (chạy mỗi 15 phút) tự động rà soát các lịch phỏng vấn quá hạn xác nhận 24 giờ và các thư mời nhận việc quá hạn phản hồi để chuyển trạng thái hết hạn/đóng hồ sơ, giúp phễu tuyển dụng luôn phản ánh đúng thực tế mà không cần nhân sự kiểm tra thủ công.  
> **Tác nhân tương tác:** Hệ thống tự động (`<<system>>`). | **Sự kiện kích hoạt:** Bộ lập lịch định kỳ kích hoạt sau mỗi chu kỳ 15 phút.

```mermaid
sequenceDiagram
    autonumber
    actor Sys as <<system>> Hệ thống tự động
    participant Ctrl as Bộ lập lịch Tuyển dụng tự động
    participant DB as CSDL Phỏng vấn, Offer & Ứng viên

    Sys->>Ctrl: Kích hoạt chu kỳ quét lịch phỏng vấn & thư mời quá hạn (mỗi 15 phút)
    Ctrl->>DB: Truy vấn các lịch phỏng vấn chờ xác nhận đã quá hạn 24 giờ
    DB-->>Ctrl: Trả về danh sách lịch phỏng vấn quá hạn
    opt Có lịch phỏng vấn quá hạn xác nhận
        Ctrl->>DB: Chuyển trạng thái lịch phỏng vấn sang Hủy do quá hạn & ghi Nhật ký kiểm toán
    end
    Ctrl->>DB: Truy vấn các thư mời nhận việc (Offer) đang chờ phản hồi đã quá ngày hết hạn
    DB-->>Ctrl: Trả về danh sách thư mời quá hạn
    opt Có thư mời nhận việc quá hạn phản hồi
        Ctrl->>DB: Chuyển trạng thái Thư mời & Hồ sơ ứng viên tương ứng sang Từ chối/Hết hạn & ghi Nhật ký
    end
    DB-->>Ctrl: Xác nhận hoàn tất chu kỳ cập nhật tự động
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Tác nhân hệ thống tự động kích hoạt chu kỳ kiểm tra định kỳ mỗi 15 phút.
- **Xử lý nghiệp vụ:** Hệ thống quét các lịch phỏng vấn quá hạn 24 giờ và thư mời Offer quá hạn phản hồi để tự động đóng trạng thái và lưu vết kiểm toán.
- **Kết thúc:** Dữ liệu phễu tuyển dụng được giữ sạch và đồng bộ tự động.

---

### 33.9. Sơ đồ Tuần tự: Từ chối, Xóa Quyết định nháp & Áp dụng quyết định theo ngày hiệu lực
> **Mục tiêu ca sử dụng:** Hoàn thiện vòng đời văn bản quyết định nhân sự: cho phép Từ chối đơn chờ duyệt kèm lý do, Xóa quyết định ở trạng thái nháp/đã hủy, và tự động áp dụng các quyết định đã duyệt có ngày hiệu lực tương lai khi đến ngày áp dụng.  
> **Tác nhân tương tác:** Quản trị viên / Nhân sự và Hệ thống tự động. | **Sự kiện kích hoạt:** Nhấn "Từ chối" / "Xóa" trên quyết định hoặc đến ngày hiệu lực của quyết định đã phê duyệt.

```mermaid
sequenceDiagram
    autonumber
    actor User as Quản trị viên / Hệ thống tự động
    participant UI as Giao diện Quyết định Nhân sự
    participant Ctrl as Bộ điều khiển Quyết định Nhân sự
    participant DB as CSDL Quyết định, Hồ sơ & Hợp đồng

    User->>UI: Chọn Từ chối đơn chờ duyệt, Xóa bản nháp/đã hủy hoặc kích hoạt áp dụng quyết định đến ngày hiệu lực
    UI->>Ctrl: Gửi yêu cầu xử lý trạng thái quyết định nhân sự
    Ctrl->>DB: Truy vấn trạng thái hiện tại và ngày hiệu lực của quyết định
    DB-->>Ctrl: Trả về thông tin văn bản quyết định
    alt Từ chối quyết định đang chờ duyệt
        Ctrl->>DB: Cập nhật trạng thái Quyết định sang Từ chối kèm lý do & ghi Nhật ký
        Ctrl-->>UI: Thông báo từ chối quyết định thành công
    else Xóa quyết định ở trạng thái Nháp hoặc Đã hủy
        Ctrl->>DB: Xóa bản ghi quyết định chưa phát sinh hiệu lực & ghi Nhật ký
        Ctrl-->>UI: Thông báo xóa quyết định thành công
    else Quyết định đã phê duyệt đến ngày hiệu lực
        Ctrl->>DB: Giao dịch nguyên tử cập nhật Lương / Phòng ban / Chức danh & tạo Phụ lục hợp đồng
        Ctrl-->>UI: Xác nhận áp dụng quyết định vào hồ sơ nhân sự chính thức
    else Trạng thái quyết định không hợp lệ cho thao tác yêu cầu
        Ctrl-->>UI: Từ chối thao tác và thông báo quy tắc bảo vệ quyết định đã ban hành
    end
```

**Mô tả các bước tương tác trong biểu đồ tuần tự:**
- **Khởi đầu:** Quản trị viên xử lý quyết định chưa ban hành hoặc hệ thống áp dụng quyết định đến ngày hiệu lực.
- **Xử lý nghiệp vụ:** Hệ thống chỉ cho xóa bản nháp/đã hủy, cho phép từ chối đơn chờ duyệt kèm lý do, và tự động áp dụng biến động hồ sơ/phụ lục đúng ngày hiệu lực.
- **Kết thúc:** Vòng đời quyết định nhân sự được kiểm soát khép kín và toàn vẹn dữ liệu.
