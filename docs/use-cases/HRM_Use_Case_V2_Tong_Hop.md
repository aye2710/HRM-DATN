# BỘ SƠ ĐỒ USE CASE & DANH MỤC MÃ HÓA HỆ THỐNG HRM (PHIÊN BẢN CHUẨN HÓA V2)

> **Dự án:** Hệ Thống Quản Trị Nguồn Nhân Lực Doanh Nghiệp (LLA Enterprise HRM)  
> **Phương pháp:** Reverse Engineering từ mã nguồn thực tế (`hrm-backend/`, `hrm-frontend/`, `prisma/schema.prisma`) theo chuẩn **UML 2.5** & **Mermaid `flowchart LR`**.  
> **Phạm vi phiên bản này (Giai đoạn 2):** Chỉ mô hình hóa các chức năng **đang có trên giao diện Frontend (FE)** (loại bỏ các API chỉ có ở Backend hoặc tính năng giả lập/no-op và tập hợp riêng ở **Phần 4: Ghi chú kỹ thuật**).  
> **Mô hình 5 Actor (theo 3 cổng UI + Hệ thống nền):**
> 1. `👤 Khách vãng lai` *(Chưa đăng nhập — truy cập `/`, `/candidate/respond`)*
> 2. `👤 Ứng viên` *(JWT `CANDIDATE` — kế thừa Khách vãng lai, đăng nhập `/candidate/login`)*
> 3. `👤 Nhân viên` *(JWT `INTERNAL` role `EMPLOYEE` — cổng ESS `/employee/*`)*
> 4. `👤 Quản trị viên nội bộ` *(JWT `INTERNAL` các role ≠ `EMPLOYEE`/`CANDIDATE` — cổng `/internal/*`; quyền chi tiết từng role Backend ghi tại Phần 3)*
> 5. `⚙️ Hệ thống tự động (Cronjob & Email)` *(Bộ lập lịch nền 15 phút trong `src/index.ts` & Dịch vụ gửi email `src/utils/mailer.ts`)*

---

## PHẦN 1: SƠ ĐỒ USE CASE TỔNG QUÁT TOÀN HỆ THỐNG (OVERVIEW)

> Sơ đồ tổng quát gom **12 phân hệ lớn** (không vẽ `«include»`/`«extend»`, chỉ thể hiện tương tác `Actor --- UC` và quan hệ kế thừa giữa `Ứng viên` và `Khách vãng lai`).

```mermaid
flowchart LR
    GUEST["👤 Khách vãng lai"]:::actor
    CAND["👤 Ứng viên"]:::actor
    EMP["👤 Nhân viên"]:::actor
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph HRM["Hệ thống Quản trị Nguồn nhân lực LLA HRM"]
        direction TB
        M01(["M01: Xác thực, Tài khoản & Đổi mật khẩu"]):::uc
        M02(["M02: Cổng Tuyển dụng & Ứng viên"]):::uc
        M03(["M03: Quản lý Cơ cấu Tổ chức"]):::uc
        M04(["M04: Quản lý Tuyển dụng (ATS, Phỏng vấn, Offer)"]):::uc
        M05(["M05: Quản lý Hội nhập (Onboarding)"]):::uc
        M06(["M06: Hồ sơ Nhân sự 360° & Tự phục vụ Hồ sơ ESS"]):::uc
        M07(["M07: Quyết định Nhân sự & Hợp đồng Lao động"]):::uc
        M08(["M08: Chấm công, Ca làm việc & Giải trình"]):::uc
        M09(["M09: Nghỉ phép, Ngày lễ & Làm thêm giờ (OT)"]):::uc
        M10(["M10: Đánh giá Hiệu suất (KPI)"]):::uc
        M11(["M11: Tiền lương LLA & Phiếu lương Điện tử"]):::uc
        M12(["M12: Tài sản, Thôi việc & Quản trị Hệ thống"]):::uc
    end

    CAND -. "kế thừa" .-> GUEST

    GUEST --- M02
    CAND --- M02
    CAND --- M01

    EMP --- M01
    EMP --- M06
    EMP --- M08
    EMP --- M09
    EMP --- M10
    EMP --- M11
    EMP --- M12

    ADMIN --- M01
    ADMIN --- M03
    ADMIN --- M04
    ADMIN --- M05
    ADMIN --- M06
    ADMIN --- M07
    ADMIN --- M08
    ADMIN --- M09
    ADMIN --- M10
    ADMIN --- M11
    ADMIN --- M12

    M02 --- SYS
    M04 --- SYS
    M05 --- SYS
    M07 --- SYS
    M12 --- SYS

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

## PHẦN 2: SƠ ĐỒ USE CASE CHI TIẾT THEO PHÂN HỆ (17 SƠ ĐỒ CON)

---

### 2.1. UC-M01: Xác thực, Tài khoản & Bảo mật Cá nhân

```mermaid
flowchart LR
    GUEST["👤 Khách vãng lai"]:::actor
    CAND["👤 Ứng viên"]:::actor
    EMP["👤 Nhân viên"]:::actor
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M01["Phân hệ M01: Xác thực, Tài khoản & Đổi mật khẩu"]
        direction TB
        UC01_1(["UC-01.1: Đăng nhập Cổng Quản trị"]):::uc
        UC01_2(["UC-01.2: Đăng nhập Cổng Nhân sự ESS"]):::uc
        UC01_3(["UC-01.3: Đổi mật khẩu bắt buộc lần đầu"]):::uc
        UC01_4(["UC-01.4: Xem thông tin tài khoản hiện tại"]):::uc
        UC01_5(["UC-01.5: Đổi mật khẩu cá nhân"]):::uc
        UC01_6(["UC-01.6: Đăng xuất hệ thống nội bộ"]):::uc
        UC01_7(["UC-01.7: Đăng ký tài khoản ứng viên bằng OTP"]):::uc
        UC01_8(["UC-01.8: Gửi mã xác thực OTP qua email"]):::uc
        UC01_9(["UC-01.9: Đăng nhập Cổng Ứng viên"]):::uc
        UC01_10(["UC-01.10: Kiểm tra quyền truy cập tệp đính kèm"]):::uc
    end

    ADMIN --- UC01_1
    EMP --- UC01_2
    UC01_3 -. "«extend»" .-> UC01_2
    ADMIN --- UC01_4
    EMP --- UC01_4
    ADMIN --- UC01_5
    EMP --- UC01_5
    ADMIN --- UC01_6
    EMP --- UC01_6

    GUEST --- UC01_7
    UC01_7 -. "«include»" .-> UC01_8
    UC01_8 --- SYS
    CAND --- UC01_9
    CAND --- UC01_10
    EMP --- UC01_10
    ADMIN --- UC01_10

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.2. UC-M02: Cổng Tuyển dụng Công khai & Cổng Ứng viên

```mermaid
flowchart LR
    GUEST["👤 Khách vãng lai"]:::actor
    CAND["👤 Ứng viên"]:::actor

    subgraph M02["Phân hệ M02: Cổng Tuyển dụng & Ứng viên"]
        direction TB
        UC02_1(["UC-02.1: Tìm kiếm & lọc tin tuyển dụng"]):::uc
        UC02_2(["UC-02.2: Xem chi tiết việc làm & chia sẻ liên kết"]):::uc
        UC02_3(["UC-02.3: Nộp hồ sơ ứng tuyển trực tuyến"]):::uc
        UC02_4(["UC-02.4: Tải lên tệp CV cá nhân"]):::uc
        UC02_5(["UC-02.5: Tra cứu tiến độ hồ sơ theo mã"]):::uc
        UC02_6(["UC-02.6: Phản hồi lịch phỏng vấn qua Magic Link"]):::uc
        UC02_7(["UC-02.7: Phản hồi Offer qua Magic Link"]):::uc
        UC02_8(["UC-02.8: Khai báo hồ sơ Pre-Onboarding"]):::uc
        UC02_9(["UC-02.9: Xem danh sách đơn ứng tuyển của tôi"]):::uc
        UC02_10(["UC-02.10: Xem lại tệp CV đã nộp"]):::uc
        UC02_11(["UC-02.11: Phản hồi lịch phỏng vấn trên cổng"]):::uc
        UC02_12(["UC-02.12: Chấp nhận hoặc từ chối Offer trên cổng"]):::uc
    end

    CAND -. "kế thừa" .-> GUEST

    GUEST --- UC02_1
    GUEST --- UC02_2
    GUEST --- UC02_3
    UC02_4 -. "«extend»" .-> UC02_3
    GUEST --- UC02_5
    GUEST --- UC02_6
    GUEST --- UC02_7
    UC02_8 -. "«extend»" .-> UC02_7

    CAND --- UC02_9
    UC02_10 -. "«extend»" .-> UC02_9
    CAND --- UC02_11
    CAND --- UC02_12
    UC02_8 -. "«extend»" .-> UC02_12

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.3. UC-M03: Quản lý Cơ cấu Tổ chức

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor

    subgraph M03["Phân hệ M03: Quản lý Cơ cấu Tổ chức"]
        direction TB
        UC03_1(["UC-03.1: Tra cứu & lọc danh sách phòng ban"]):::uc
        UC03_2(["UC-03.2: Thêm mới phòng ban & định biên"]):::uc
        UC03_3(["UC-03.3: Nhập hàng loạt phòng ban từ Excel"]):::uc
        UC03_4(["UC-03.4: Cập nhật thông tin phòng ban"]):::uc
        UC03_5(["UC-03.5: Khóa hoặc mở khóa phòng ban"]):::uc
        UC03_6(["UC-03.6: Xóa phòng ban đơn lẻ hoặc hàng loạt"]):::uc
        UC03_7(["UC-03.7: Tra cứu & lọc vị trí chức danh"]):::uc
        UC03_8(["UC-03.8: Thêm mới vị trí & khung lương"]):::uc
        UC03_9(["UC-03.9: Nhập hàng loạt vị trí từ Excel"]):::uc
        UC03_10(["UC-03.10: Cập nhật, khóa hoặc xóa vị trí"]):::uc
        UC03_11(["UC-03.11: Xuất danh mục tổ chức ra Excel"]):::uc
        UC03_12(["UC-03.12: Xem & đóng mở sơ đồ cây tổ chức"]):::uc
    end

    ADMIN --- UC03_1
    ADMIN --- UC03_2
    ADMIN --- UC03_3
    ADMIN --- UC03_4
    ADMIN --- UC03_5
    ADMIN --- UC03_6
    ADMIN --- UC03_7
    ADMIN --- UC03_8
    ADMIN --- UC03_9
    ADMIN --- UC03_10
    UC03_11 -. "«extend»" .-> UC03_1
    UC03_11 -. "«extend»" .-> UC03_7
    ADMIN --- UC03_12

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.4. UC-M04A: Tuyển dụng (Phần A) — Yêu cầu Tuyển dụng & Phễu ATS

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M04A["Phân hệ M04A: Yêu cầu Tuyển dụng & Phễu ATS"]
        direction TB
        UC04_1(["UC-04.1: Tra cứu & lọc yêu cầu tuyển dụng"]):::uc
        UC04_2(["UC-04.2: Tạo yêu cầu tuyển dụng"]):::uc
        UC04_3(["UC-04.3: Kiểm tra định biên phòng ban"]):::uc
        UC04_4(["UC-04.4: Cập nhật, xuất bản hoặc đóng tin tuyển dụng"]):::uc
        UC04_5(["UC-04.5: Xóa yêu cầu tuyển dụng"]):::uc
        UC04_6(["UC-04.6: Xem phễu ứng viên ATS (Kanban / Bảng)"]):::uc
        UC04_7(["UC-04.7: Thêm ứng viên thủ công"]):::uc
        UC04_8(["UC-04.8: Chuyển giai đoạn hoặc từ chối ứng viên"]):::uc
        UC04_9(["UC-04.9: Cấp hồ sơ nhân viên, hợp đồng & tài khoản"]):::uc
        UC04_10(["UC-04.10: Xuất danh sách ứng viên ra CSV"]):::uc
    end

    ADMIN --- UC04_1
    ADMIN --- UC04_2
    UC04_2 -. "«include»" .-> UC04_3
    ADMIN --- UC04_4
    UC04_4 -. "«include»" .-> UC04_3
    ADMIN --- UC04_5

    ADMIN --- UC04_6
    ADMIN --- UC04_7
    ADMIN --- UC04_8
    UC04_9 -. "«extend»" .-> UC04_8
    UC04_9 --- SYS
    UC04_10 -. "«extend»" .-> UC04_6

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.5. UC-M04B: Tuyển dụng (Phần B) — Lịch Phỏng vấn & Thư mời Offer

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M04B["Phân hệ M04B: Lịch Phỏng vấn & Thư mời Offer"]
        direction TB
        UC04_11(["UC-04.11: Tra cứu & lọc lịch phỏng vấn"]):::uc
        UC04_12(["UC-04.12: Tạo hoặc đổi lịch phỏng vấn"]):::uc
        UC04_13(["UC-04.13: Gửi email thư mời kèm Magic Link"]):::uc
        UC04_14(["UC-04.14: Đánh dấu ứng viên vắng mặt"]):::uc
        UC04_15(["UC-04.15: Nhập điểm & nhận xét phỏng vấn"]):::uc
        UC04_16(["UC-04.16: Xóa lịch phỏng vấn"]):::uc
        UC04_17(["UC-04.17: Tra cứu & lọc thư mời Offer"]):::uc
        UC04_18(["UC-04.18: Soạn thảo & gửi thư mời Offer"]):::uc
        UC04_19(["UC-04.19: Hủy thư mời Offer thủ công"]):::uc
        UC04_20(["UC-04.20: Tự động hủy phỏng vấn & Offer quá hạn"]):::uc
    end

    ADMIN --- UC04_11
    ADMIN --- UC04_12
    UC04_12 -. "«include»" .-> UC04_13
    UC04_13 --- SYS
    ADMIN --- UC04_14
    ADMIN --- UC04_15
    ADMIN --- UC04_16

    ADMIN --- UC04_17
    ADMIN --- UC04_18
    UC04_18 -. "«include»" .-> UC04_13
    ADMIN --- UC04_19
    SYS --- UC04_20

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.6. UC-M05: Quản lý Hội nhập Nhân sự mới (Onboarding)

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M05["Phân hệ M05: Hội nhập Nhân sự mới (Onboarding)"]
        direction TB
        UC05_1(["UC-05.1: Xem danh sách ứng viên chờ tiếp nhận"]):::uc
        UC05_2(["UC-05.2: Xem hồ sơ Pre-Onboarding đã kê khai"]):::uc
        UC05_3(["UC-05.3: Yêu cầu chỉnh sửa hồ sơ Pre-Onboarding"]):::uc
        UC05_4(["UC-05.4: Hủy Offer tại bước tiếp nhận"]):::uc
        UC05_5(["UC-05.5: Phê duyệt tiếp nhận & tạo nhân sự mới"]):::uc
        UC05_6(["UC-05.6: Kiểm tra chỉ tiêu & định biên phòng ban"]):::uc
        UC05_7(["UC-05.7: Gửi email chào mừng & tài khoản ESS"]):::uc
        UC05_8(["UC-05.8: Theo dõi & cập nhật Checklist 12 đầu việc"]):::uc
        UC05_9(["UC-05.9: Hoàn tất hội nhập & chuyển trạng thái NV"]):::uc
    end

    ADMIN --- UC05_1
    ADMIN --- UC05_2
    ADMIN --- UC05_3
    ADMIN --- UC05_4
    ADMIN --- UC05_5
    UC05_5 -. "«include»" .-> UC05_6
    UC05_5 -. "«include»" .-> UC05_7
    UC05_7 --- SYS
    ADMIN --- UC05_8
    ADMIN --- UC05_9

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.7. UC-M06A: Quản lý Hồ sơ Nhân sự 360° & Tài khoản ESS (Cổng Quản trị)

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor

    subgraph M06A["Phân hệ M06A: Hồ sơ Nhân sự 360° & Tài khoản ESS"]
        direction TB
        UC06_1(["UC-06.1: Tra cứu, lọc & sắp xếp nhân sự"]):::uc
        UC06_2(["UC-06.2: Thêm mới nhân sự thủ công"]):::uc
        UC06_3(["UC-06.3: Nhập hàng loạt nhân sự từ Excel"]):::uc
        UC06_4(["UC-06.4: Xuất danh sách nhân sự ra Excel"]):::uc
        UC06_5(["UC-06.5: Xóa nhân sự đơn lẻ hoặc hàng loạt"]):::uc
        UC06_6(["UC-06.6: Xem hồ sơ 360° & ẩn hiện lương"]):::uc
        UC06_7(["UC-06.7: Cập nhật thông tin hồ sơ nhân sự"]):::uc
        UC06_8(["UC-06.8: Quản lý thân nhân, bằng cấp & chứng chỉ"]):::uc
        UC06_9(["UC-06.9: Quản lý tệp hồ sơ đính kèm"]):::uc
        UC06_10(["UC-06.10: Cấp mới tài khoản Cổng ESS"]):::uc
        UC06_11(["UC-06.11: Khóa hoặc mở khóa tài khoản ESS"]):::uc
        UC06_12(["UC-06.12: Đặt lại mật khẩu & xem nhật ký tài khoản"]):::uc
        UC06_21(["UC-06.21: Duyệt hoặc từ chối yêu cầu sửa hồ sơ"]):::uc
    end

    ADMIN --- UC06_1
    ADMIN --- UC06_2
    ADMIN --- UC06_3
    UC06_4 -. "«extend»" .-> UC06_1
    ADMIN --- UC06_5
    ADMIN --- UC06_6
    ADMIN --- UC06_7
    ADMIN --- UC06_8
    ADMIN --- UC06_9
    ADMIN --- UC06_10
    ADMIN --- UC06_11
    ADMIN --- UC06_12
    ADMIN --- UC06_21

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.8. UC-M06B: Tự phục vụ Hồ sơ Cá nhân (Cổng Nhân viên ESS)

```mermaid
flowchart LR
    EMP["👤 Nhân viên"]:::actor

    subgraph M06B["Phân hệ M06B: Tự phục vụ Hồ sơ Cá nhân (ESS)"]
        direction TB
        UC06_13(["UC-06.13: Xem hồ sơ cá nhân 10 Tab & tiến độ"]):::uc
        UC06_14(["UC-06.14: Cập nhật trực tiếp thông tin cho phép"]):::uc
        UC06_15(["UC-06.15: Gửi yêu cầu thay đổi thông tin nhạy cảm"]):::uc
        UC06_16(["UC-06.16: Theo dõi trạng thái yêu cầu sửa hồ sơ"]):::uc
        UC06_17(["UC-06.17: Quản lý người thân & người phụ thuộc"]):::uc
        UC06_18(["UC-06.18: Quản lý bằng cấp, chứng chỉ & bản scan"]):::uc
        UC06_19(["UC-06.19: Quản lý tệp đính kèm cá nhân"]):::uc
        UC06_20(["UC-06.20: Xem hợp đồng, quyết định & tài sản"]):::uc
    end

    EMP --- UC06_13
    EMP --- UC06_14
    EMP --- UC06_15
    UC06_16 -. "«extend»" .-> UC06_13
    EMP --- UC06_17
    EMP --- UC06_18
    EMP --- UC06_19
    EMP --- UC06_20

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.9. UC-M07A: Quản lý Quyết định Nhân sự

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M07A["Phân hệ M07A: Quản lý Quyết định Nhân sự"]
        direction TB
        UC07_1(["UC-07.1: Tra cứu & lọc quyết định nhân sự"]):::uc
        UC07_2(["UC-07.2: Soạn thảo quyết định & xem trước A4"]):::uc
        UC07_3(["UC-07.3: Chỉnh sửa dự thảo quyết định"]):::uc
        UC07_4(["UC-07.4: Tải lên & xem tệp scan quyết định"]):::uc
        UC07_5(["UC-07.5: Phê duyệt quyết định nhân sự"]):::uc
        UC07_6(["UC-07.6: Kiểm tra định biên & khóa sổ lương"]):::uc
        UC07_7(["UC-07.7: Từ chối quyết định chờ duyệt"]):::uc
        UC07_8(["UC-07.8: Thu hồi quyết định đang chờ duyệt"]):::uc
        UC07_9(["UC-07.9: Xóa quyết định nháp hoặc đã hủy"]):::uc
        UC07_10(["UC-07.10: Tự động áp dụng quyết định đến hạn"]):::uc
    end

    ADMIN --- UC07_1
    ADMIN --- UC07_2
    ADMIN --- UC07_3
    UC07_4 -. "«extend»" .-> UC07_2
    UC07_4 -. "«extend»" .-> UC07_1
    ADMIN --- UC07_5
    UC07_5 -. "«include»" .-> UC07_6
    ADMIN --- UC07_7
    ADMIN --- UC07_8
    ADMIN --- UC07_9
    SYS --- UC07_10

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.10. UC-M07B: Quản lý Hợp đồng Lao động, Phụ lục & Thử việc

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor

    subgraph M07B["Phân hệ M07B: Hợp đồng Lao động & Đánh giá Thử việc"]
        direction TB
        UC07_11(["UC-07.11: Tra cứu, lọc & cảnh báo HĐ sắp hết hạn"]):::uc
        UC07_12(["UC-07.12: Ký mới hoặc gia hạn hợp đồng"]):::uc
        UC07_13(["UC-07.13: Kiểm tra ràng buộc BLLĐ 2019"]):::uc
        UC07_14(["UC-07.14: Nhập hàng loạt hợp đồng từ Excel"]):::uc
        UC07_15(["UC-07.15: Xuất danh sách hợp đồng ra CSV"]):::uc
        UC07_16(["UC-07.16: Xem lịch sử hợp đồng & phụ lục"]):::uc
        UC07_17(["UC-07.17: Đánh giá kết thúc thử việc / thực tập"]):::uc
        UC07_18(["UC-07.18: Tải lên, xem & xóa bản scan hợp đồng"]):::uc
    end

    ADMIN --- UC07_11
    ADMIN --- UC07_12
    UC07_12 -. "«include»" .-> UC07_13
    ADMIN --- UC07_14
    UC07_15 -. "«extend»" .-> UC07_11
    ADMIN --- UC07_16
    ADMIN --- UC07_17
    UC07_18 -. "«extend»" .-> UC07_16

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.11. UC-M08: Quản lý Ca làm việc, Chấm công & Giải trình (Admin + ESS)

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    EMP["👤 Nhân viên"]:::actor

    subgraph M08["Phân hệ M08: Ca làm việc, Chấm công & Giải trình"]
        direction TB
        UC08_1(["UC-08.1: Quản lý danh mục ca làm việc"]):::uc
        UC08_2(["UC-08.2: Xem bảng công ma trận, ngày & tháng"]):::uc
        UC08_3(["UC-08.3: Nhập dữ liệu máy chấm công Excel/CSV"]):::uc
        UC08_4(["UC-08.4: Điều chỉnh ngày công thủ công"]):::uc
        UC08_5(["UC-08.5: Quét chấm công bù ngày trống"]):::uc
        UC08_6(["UC-08.6: Xuất báo cáo chấm công ra CSV"]):::uc
        UC08_7(["UC-08.7: Kiểm tra khóa sổ kỳ lương"]):::uc
        UC08_8(["UC-08.8: Xem & tạo đơn giải trình hộ nhân viên"]):::uc
        UC08_9(["UC-08.9: Phê duyệt hoặc từ chối đơn giải trình"]):::uc
        UC08_10(["UC-08.10: Xem bảng công cá nhân (Bảng / Lịch)"]):::uc
        UC08_11(["UC-08.11: Lập 3 loại đơn giải trình công"]):::uc
        UC08_12(["UC-08.12: Xem trước biên bản giải trình A4"]):::uc
    end

    ADMIN --- UC08_1
    ADMIN --- UC08_2
    ADMIN --- UC08_3
    ADMIN --- UC08_4
    ADMIN --- UC08_5
    UC08_6 -. "«extend»" .-> UC08_2
    UC08_3 -. "«include»" .-> UC08_7
    UC08_4 -. "«include»" .-> UC08_7
    ADMIN --- UC08_8
    ADMIN --- UC08_9
    UC08_9 -. "«include»" .-> UC08_7

    EMP --- UC08_10
    EMP --- UC08_11
    UC08_11 -. "«include»" .-> UC08_7
    UC08_12 -. "«extend»" .-> UC08_11
    UC08_12 -. "«extend»" .-> UC08_8

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.12. UC-M09: Quản lý Nghỉ phép, Ngày lễ & Làm thêm giờ OT (Admin + ESS)

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    EMP["👤 Nhân viên"]:::actor

    subgraph M09["Phân hệ M09: Nghỉ phép, Ngày lễ & Làm thêm giờ OT"]
        direction TB
        UC09_1(["UC-09.1: Quản lý loại nghỉ phép"]):::uc
        UC09_2(["UC-09.2: Quản lý chính sách phép thâm niên"]):::uc
        UC09_3(["UC-09.3: Thêm mới hoặc xóa ngày nghỉ lễ"]):::uc
        UC09_4(["UC-09.4: Xem & tạo đơn nghỉ phép hộ nhân viên"]):::uc
        UC09_5(["UC-09.5: Phê duyệt, từ chối hoặc thu hồi phép"]):::uc
        UC09_6(["UC-09.6: Tra cứu quỹ phép & gửi đơn nghỉ phép"]):::uc
        UC09_7(["UC-09.7: Kiểm tra quỹ phép, trùng lịch & khóa sổ"]):::uc
        UC09_8(["UC-09.8: Xem, tạo & xóa đơn làm thêm giờ (OT)"]):::uc
        UC09_9(["UC-09.9: Đối soát công & duyệt/từ chối OT"]):::uc
        UC09_10(["UC-09.10: Xuất báo cáo OT ra CSV"]):::uc
        UC09_11(["UC-09.11: Đăng ký làm thêm giờ OT cá nhân"]):::uc
        UC09_12(["UC-09.12: Kiểm tra 3 trần OT Điều 107 BLLĐ"]):::uc
        UC09_13(["UC-09.13: Tự hủy đơn OT đang chờ duyệt"]):::uc
        UC09_14(["UC-09.14: Hủy đơn nghỉ phép đang chờ duyệt"]):::uc
    end

    ADMIN --- UC09_1
    ADMIN --- UC09_2
    ADMIN --- UC09_3
    ADMIN --- UC09_4
    ADMIN --- UC09_5
    ADMIN --- UC09_14
    EMP --- UC09_6
    UC09_6 -. "«include»" .-> UC09_7
    UC09_4 -. "«include»" .-> UC09_7
    EMP --- UC09_14

    ADMIN --- UC09_8
    ADMIN --- UC09_9
    UC09_10 -. "«extend»" .-> UC09_8
    EMP --- UC09_11
    UC09_11 -. "«include»" .-> UC09_12
    UC09_9 -. "«include»" .-> UC09_12
    EMP --- UC09_13

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.13. UC-M10: Quản lý Đánh giá Hiệu suất (KPI)

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    EMP["👤 Nhân viên"]:::actor

    subgraph M10["Phân hệ M10: Đánh giá Hiệu suất (KPI)"]
        direction TB
        UC10_1(["UC-10.1: Quản lý mẫu tiêu chí KPI"]):::uc
        UC10_2(["UC-10.2: Kiểm tra tổng trọng số 100%"]):::uc
        UC10_3(["UC-10.3: Xem & lọc danh sách KPI đã giao"]):::uc
        UC10_4(["UC-10.4: Giao KPI theo mẫu chuẩn hoặc thủ công"]):::uc
        UC10_5(["UC-10.5: Cập nhật, sửa hoặc xóa mục tiêu KPI"]):::uc
        UC10_6(["UC-10.6: Xem danh sách đánh giá hiệu suất"]):::uc
        UC10_7(["UC-10.7: Chấm điểm năng lực & chốt xếp loại KPI"]):::uc
        UC10_8(["UC-10.8: Xuất báo cáo kết quả KPI ra CSV"]):::uc
        UC10_9(["UC-10.9: Xem mục tiêu KPI cá nhân"]):::uc
        UC10_10(["UC-10.10: Cập nhật kết quả đạt & minh chứng"]):::uc
        UC10_11(["UC-10.11: Gửi tự đánh giá KPI cuối kỳ"]):::uc
    end

    ADMIN --- UC10_1
    UC10_1 -. "«include»" .-> UC10_2
    ADMIN --- UC10_3
    ADMIN --- UC10_4
    ADMIN --- UC10_5
    ADMIN --- UC10_6
    ADMIN --- UC10_7
    UC10_8 -. "«extend»" .-> UC10_6

    EMP --- UC10_9
    EMP --- UC10_10
    EMP --- UC10_11

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.14. UC-M11: Quản lý Tiền lương LLA & Phiếu lương Điện tử

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    EMP["👤 Nhân viên"]:::actor

    subgraph M11["Phân hệ M11: Tiền lương LLA & Phiếu lương Điện tử"]
        direction TB
        UC11_1(["UC-11.1: Quản lý kỳ lương (Tạo / Xóa nháp)"]):::uc
        UC11_2(["UC-11.2: Xem bảng lương LLA & ẩn hiện số liệu"]):::uc
        UC11_3(["UC-11.3: Chạy tính toán bảng lương LLA tự động"]):::uc
        UC11_4(["UC-11.4: Chỉnh sửa thủ công dòng lương LLA"]):::uc
        UC11_5(["UC-11.5: Kiểm tra đối soát 5 điểm trước khóa sổ"]):::uc
        UC11_6(["UC-11.6: Khóa sổ hoặc mở khóa sổ kỳ lương"]):::uc
        UC11_7(["UC-11.7: Xem & in phiếu lương A4 (Quản trị)"]):::uc
        UC11_8(["UC-11.8: Xuất Excel bảng lương LLA 24 cột"]):::uc
        UC11_9(["UC-11.9: Xuất Excel chuyển khoản & BHXH D02-LT"]):::uc
        UC11_10(["UC-11.10: Xem danh sách & chi tiết phiếu lương ESS"]):::uc
        UC11_11(["UC-11.11: In phiếu lương cá nhân A4"]):::uc
        UC11_12(["UC-11.12: Mở mẫu gửi thắc mắc lương qua email"]):::uc
        UC11_13(["UC-11.13: Tạm khóa hoặc mở khóa chi trả lương"]):::uc
    end

    ADMIN --- UC11_1
    ADMIN --- UC11_2
    ADMIN --- UC11_3
    ADMIN --- UC11_4
    UC11_13 -. "«extend»" .-> UC11_2
    UC11_6 -. "«include»" .-> UC11_5
    ADMIN --- UC11_6
    ADMIN --- UC11_7
    UC11_8 -. "«extend»" .-> UC11_2
    UC11_9 -. "«extend»" .-> UC11_2

    EMP --- UC11_10
    UC11_11 -. "«extend»" .-> UC11_10
    UC11_12 -. "«extend»" .-> UC11_10

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.15. UC-M12A: Quản lý Kho Tài sản SKU/Serial, Bàn giao & Thu hồi

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor

    subgraph M12A["Phân hệ M12A: Quản lý Tài sản & Thiết bị"]
        direction TB
        UC12_1(["UC-12.1: Xem kho thiết bị theo SKU & từng serial"]):::uc
        UC12_2(["UC-12.2: Nhập mới thiết bị đơn lẻ hoặc theo lô"]):::uc
        UC12_3(["UC-12.3: Nhập hàng loạt thiết bị từ Excel"]):::uc
        UC12_4(["UC-12.4: Chỉnh sửa thông tin thiết bị"]):::uc
        UC12_5(["UC-12.5: Chuyển bảo trì & hoàn tất bảo trì"]):::uc
        UC12_6(["UC-12.6: Thanh lý / xóa mềm thiết bị"]):::uc
        UC12_7(["UC-12.7: Xuất danh mục thiết bị ra Excel"]):::uc
        UC12_8(["UC-12.8: Xem lịch sử cấp phát & thu hồi tài sản"]):::uc
        UC12_9(["UC-12.9: Cấp phát tài sản theo gói cấu hình"]):::uc
        UC12_10(["UC-12.10: Thu hồi tài sản hàng loạt"]):::uc
    end

    ADMIN --- UC12_1
    ADMIN --- UC12_2
    ADMIN --- UC12_3
    ADMIN --- UC12_4
    ADMIN --- UC12_5
    ADMIN --- UC12_6
    UC12_7 -. "«extend»" .-> UC12_1
    ADMIN --- UC12_8
    ADMIN --- UC12_9
    ADMIN --- UC12_10

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.16. UC-M12B: Quản lý Thôi việc, Bàn giao, Quyết toán & Khóa an ninh 18:00

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    SYS["⚙️ Hệ thống tự động (Cronjob & Email)"]:::actor

    subgraph M12B["Phân hệ M12B: Thôi việc, Bàn giao & Khóa an ninh"]
        direction TB
        UC12_11(["UC-12.11: Khởi tạo hồ sơ thôi việc (13 đầu việc)"]):::uc
        UC12_12(["UC-12.12: Theo dõi & cập nhật Checklist bàn giao"]):::uc
        UC12_13(["UC-12.13: Thu hồi nhanh thiết bị thôi việc"]):::uc
        UC12_14(["UC-12.14: Xem & in biên bản bàn giao BM-02 A4"]):::uc
        UC12_15(["UC-12.15: Xem tính toán quyết toán phép tồn"]):::uc
        UC12_16(["UC-12.16: Hoàn tất thủ tục thôi việc"]):::uc
        UC12_17(["UC-12.17: Quét khóa tài khoản thôi việc thủ công"]):::uc
        UC12_18(["UC-12.18: Xem sổ lịch sử nhân sự đã thôi việc"]):::uc
        UC12_19(["UC-12.19: Tự động khóa tài khoản thôi việc lúc 18:00"]):::uc
    end

    ADMIN --- UC12_11
    ADMIN --- UC12_12
    UC12_13 -. "«extend»" .-> UC12_12
    UC12_14 -. "«extend»" .-> UC12_12
    UC12_14 -. "«extend»" .-> UC12_18
    UC12_15 -. "«extend»" .-> UC12_12
    ADMIN --- UC12_16
    ADMIN --- UC12_17
    ADMIN --- UC12_18
    SYS --- UC12_19

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

### 2.17. UC-M12C: Dashboard Điều hành, Radar Tuân thủ, Báo cáo & Quản trị Hệ thống

```mermaid
flowchart LR
    ADMIN["👤 Quản trị viên nội bộ"]:::actor
    EMP["👤 Nhân viên"]:::actor

    subgraph M12C["Phân hệ M12C: Dashboard, Báo cáo & Hệ thống"]
        direction TB
        UC12_20(["UC-12.20: Xem Dashboard điều hành & biểu đồ"]):::uc
        UC12_21(["UC-12.21: Xem Radar tuân thủ pháp luật 2026"]):::uc
        UC12_22(["UC-12.22: Xem Dashboard cá nhân ESS & tài sản"]):::uc
        UC12_23(["UC-12.23: Xem báo cáo tổng hợp 7 phân hệ"]):::uc
        UC12_24(["UC-12.24: Xuất báo cáo tổng hợp Excel 8 sheet"]):::uc
        UC12_25(["UC-12.25: Tra cứu & cập nhật 58 tham số động"]):::uc
        UC12_26(["UC-12.26: Khôi phục tham số về mặc định"]):::uc
        UC12_27(["UC-12.27: Tra cứu, lọc & xem chi tiết Audit Log"]):::uc
        UC12_28(["UC-12.28: Ghi nhận kiểm toán thủ công"]):::uc
        UC12_29(["UC-12.29: Xuất nhật ký kiểm toán ra Excel"]):::uc
    end

    ADMIN --- UC12_20
    UC12_21 -. "«extend»" .-> UC12_20
    EMP --- UC12_22
    ADMIN --- UC12_23
    UC12_24 -. "«extend»" .-> UC12_23
    ADMIN --- UC12_25
    UC12_26 -. "«extend»" .-> UC12_25
    ADMIN --- UC12_27
    ADMIN --- UC12_28
    UC12_29 -. "«extend»" .-> UC12_27

    classDef actor fill:#e3f2fd,stroke:#1565c0,stroke-width:2px,color:#0d47a1,font-weight:bold
    classDef uc fill:#fff8e1,stroke:#f57f17,stroke-width:1.5px,color:#333333
```

---

## PHẦN 3: BẢNG DANH MỤC MÃ HÓA USE CASE (KHUNG ĐỐI CHIẾU GIAI ĐOẠN 3)

> **Quy ước:** Cột `Quyền Backend thực tế` ghi chính xác `requireRole(...)` đang chạy dưới server (để làm rõ các vai trò con nằm bên trong Actor `Quản trị viên nội bộ`).

### 3.1. M01 — Xác thực, Tài khoản & Đổi mật khẩu (10 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-01.1` | Đăng nhập Cổng Quản trị | M01 | Quản trị viên nội bộ | — | Public + rate-limit (20/5p); `portal=ADMIN`, chặn `EMPLOYEE`/`CANDIDATE` | `PortalSelection.jsx`, `auth.routes.ts` |
| `UC-01.2` | Đăng nhập Cổng Nhân sự ESS | M01 | Nhân viên | — | Public + rate-limit (20/5p); `portal=EMPLOYEE`, yêu cầu `role=EMPLOYEE` & có `employeeId` | `EmployeeLogin.jsx`, `auth.routes.ts` |
| `UC-01.3` | Đổi mật khẩu bắt buộc lần đầu | M01 | Nhân viên | — | `authenticateToken`; bắt buộc `mustChangePassword=true`, cấm `'123456'` | `EmployeeLogin.jsx`, `AppLayout.jsx`, `auth.routes.ts` |
| `UC-01.4` | Xem thông tin tài khoản hiện tại | M01 | Quản trị viên nội bộ / Nhân viên | — | `authenticateToken` | `AppLayout.jsx`, `auth.routes.ts` |
| `UC-01.5` | Đổi mật khẩu cá nhân | M01 | Quản trị viên nội bộ / Nhân viên | — | `authenticateToken`; tăng `tokenVersion` & cấp JWT mới | `AppLayout.jsx`, `Profile.jsx`, `auth.routes.ts` |
| `UC-01.6` | Đăng xuất hệ thống nội bộ | M01 | Quản trị viên nội bộ / Nhân viên | — | Xóa `localStorage` phía client | `AppLayout.jsx` |
| `UC-01.7` | Đăng ký tài khoản ứng viên bằng OTP | M01 | Khách vãng lai | Hệ thống tự động | Public; OTP 6 số (5 phút, sai 5 lần khóa 429) | `CandidateAuthPage.jsx`, `CandidateAuthModal.jsx`, `candidate-auth.routes.ts` |
| `UC-01.8` | Gửi mã xác thực OTP qua email | M01 | Khách vãng lai | Hệ thống tự động | Public; cooldown 60s/email | `CandidateAuthPage.jsx`, `candidate-auth.routes.ts`, `mailer.ts` |
| `UC-01.9` | Đăng nhập Cổng Ứng viên | M01 | Ứng viên | — | Public; trả JWT `CANDIDATE` (7 ngày) | `CandidateAuthPage.jsx`, `CandidateAuthModal.jsx`, `candidate-auth.routes.ts` |
| `UC-01.10` | Kiểm tra quyền truy cập tệp đính kèm | M01 | Ứng viên / Nhân viên / Quản trị viên nội bộ | — | `authenticateUploadAccess` (JWT `FILE_ACCESS` 5p / `INTERNAL` / `CANDIDATE` CV riêng) | `api.js` (`authFileUrl`), `files.routes.ts`, `index.ts` |

### 3.2. M02 — Cổng Tuyển dụng & Ứng viên (12 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-02.1` | Tìm kiếm & lọc tin tuyển dụng | M02 | Khách vãng lai / Ứng viên | — | Public (`status=PUBLISHED`, trong hạn đăng/nộp) | `LandingPage.jsx`, `job-posting.routes.ts` |
| `UC-02.2` | Xem chi tiết việc làm & chia sẻ liên kết | M02 | Khách vãng lai / Ứng viên | — | Public (`/#job-{id}`) | `JobDetailModal.jsx`, `LandingPage.jsx` |
| `UC-02.3` | Nộp hồ sơ ứng tuyển trực tuyến | M02 | Khách vãng lai / Ứng viên | — | Public; không cần OTP, yêu cầu đồng ý NĐ 13 | `LandingPage.jsx`, `candidate.routes.ts` |
| `UC-02.4` | Tải lên tệp CV cá nhân | M02 | Khách vãng lai / Ứng viên | — | Public + rate-limit (10/5p); PDF/DOC/DOCX ≤ 5MB, kiểm magic-byte | `LandingPage.jsx`, `candidate.routes.ts` |
| `UC-02.5` | Tra cứu tiến độ hồ sơ theo mã | M02 | Khách vãng lai / Ứng viên | — | Public (Email + mã `LLA-...` hoặc SĐT) | `LandingPage.jsx`, `candidate.routes.ts` |
| `UC-02.6` | Phản hồi lịch phỏng vấn qua Magic Link | M02 | Khách vãng lai | — | Public (JWT `MAGIC_RESPONSE`; GET chỉ đọc, POST: CONFIRM/RESCHEDULE/DECLINE) | `CandidateMagicResponse.jsx`, `candidate-auth.routes.ts` |
| `UC-02.7` | Phản hồi Offer qua Magic Link | M02 | Khách vãng lai | — | Public (JWT `MAGIC_RESPONSE`; GET chỉ đọc, POST: ACCEPT/REJECT) | `CandidateMagicResponse.jsx`, `candidate-auth.routes.ts` |
| `UC-02.8` | Khai báo hồ sơ Pre-Onboarding | M02 | Khách vãng lai / Ứng viên | — | Public (Magic Link) hoặc `authenticateCandidateToken`; CCCD 12 số, bank, khẩn cấp | `PreOnboardingModal.jsx`, `CandidateMagicResponse.jsx`, `candidate-auth.routes.ts` |
| `UC-02.9` | Xem danh sách đơn ứng tuyển của tôi | M02 | Ứng viên | — | `authenticateCandidateToken` (lọc theo email JWT; tự quét hết hạn PV/Offer) | `CandidateApplicationsModal.jsx`, `candidate-auth.routes.ts` |
| `UC-02.10` | Xem lại tệp CV đã nộp | M02 | Ứng viên | — | `authenticateCandidateToken` + `authenticateUploadAccess` (chỉ CV của chính mình) | `CandidateApplicationsModal.jsx`, `files.routes.ts` |
| `UC-02.11` | Phản hồi lịch phỏng vấn trên cổng | M02 | Ứng viên | — | `authenticateCandidateToken` + kiểm tra sở hữu email | `CandidateApplicationsModal.jsx`, `candidate-auth.routes.ts` |
| `UC-02.12` | Chấp nhận hoặc từ chối Offer trên cổng | M02 | Ứng viên | — | `authenticateCandidateToken` + kiểm tra sở hữu email & còn chỉ tiêu | `CandidateApplicationsModal.jsx`, `PreOnboardingModal.jsx`, `candidate-auth.routes.ts` |

### 3.3. M03 — Quản lý Cơ cấu Tổ chức (12 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-03.1` | Tra cứu & lọc danh sách phòng ban | M03 | Quản trị viên nội bộ | — | `authenticateToken` *(FE chặn `EMPLOYEE`)* | `Departments.jsx`, `department.routes.ts` |
| `UC-03.2` | Thêm mới phòng ban & định biên | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Departments.jsx`, `department.routes.ts` |
| `UC-03.3` | Nhập hàng loạt phòng ban từ Excel | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Departments.jsx`, `UniversalImportModal.jsx`, `department.routes.ts` |
| `UC-03.4` | Cập nhật thông tin phòng ban | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (chặn vòng lặp cha-con & hạ `quota < activeEmp`) | `Departments.jsx`, `department.routes.ts` |
| `UC-03.5` | Khóa hoặc mở khóa phòng ban | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Departments.jsx`, `department.routes.ts` |
| `UC-03.6` | Xóa phòng ban đơn lẻ hoặc hàng loạt | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (5 chốt chặn quan hệ) | `Departments.jsx`, `department.routes.ts` |
| `UC-03.7` | Tra cứu & lọc vị trí chức danh | M03 | Quản trị viên nội bộ | — | `authenticateToken` *(FE chặn `EMPLOYEE`)* | `Positions.jsx`, `position.routes.ts` |
| `UC-03.8` | Thêm mới vị trí & khung lương | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Positions.jsx`, `position.routes.ts` |
| `UC-03.9` | Nhập hàng loạt vị trí từ Excel | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Positions.jsx`, `UniversalImportModal.jsx`, `position.routes.ts` |
| `UC-03.10` | Cập nhật, khóa hoặc xóa vị trí | M03 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (xóa có 5 chốt chặn quan hệ) | `Positions.jsx`, `position.routes.ts` |
| `UC-03.11` | Xuất danh mục tổ chức ra Excel | M03 | Quản trị viên nội bộ | — | Client-side export từ dữ liệu đang hiển thị / đã chọn | `Departments.jsx`, `Positions.jsx` |
| `UC-03.12` | Xem & đóng mở sơ đồ cây tổ chức | M03 | Quản trị viên nội bộ | — | `authenticateToken` *(FE chặn `EMPLOYEE`)* | `OrgChart.jsx`, `department.routes.ts` |

### 3.4. M04A & M04B — Quản lý Tuyển dụng, Phỏng vấn & Offer (20 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-04.1` | Tra cứu & lọc yêu cầu tuyển dụng | M04A | Quản trị viên nội bộ | — | `authenticateToken` *(FE chặn `EMPLOYEE`)* | `Requisitions.jsx`, `job-posting.routes.ts` |
| `UC-04.2` | Tạo yêu cầu tuyển dụng | M04A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` | `Requisitions.jsx`, `job-posting.routes.ts` |
| `UC-04.3` | Kiểm tra định biên phòng ban | M04A | Quản trị viên nội bộ | — | `currentEmployees + amount <= dept.quota` | `job-posting.routes.ts` |
| `UC-04.4` | Cập nhật, xuất bản hoặc đóng tin tuyển dụng | M04A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` | `Requisitions.jsx`, `job-posting.routes.ts` |
| `UC-04.5` | Xóa yêu cầu tuyển dụng | M04A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` *(chặn `RECRUITER`)* | `Requisitions.jsx`, `job-posting.routes.ts` |
| `UC-04.6` | Xem phễu ứng viên ATS (Kanban / Bảng) | M04A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` | `RecruitmentATS.jsx`, `candidate.routes.ts` |
| `UC-04.7` | Thêm ứng viên thủ công | M04A | Quản trị viên nội bộ | — | Gọi `POST /api/candidates` (public endpoint) | `RecruitmentATS.jsx`, `candidate.routes.ts` |
| `UC-04.8` | Chuyển giai đoạn hoặc từ chối ứng viên | M04A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` (`validTransitions`) | `RecruitmentATS.jsx`, `candidate.routes.ts` |
| `UC-04.9` | Cấp hồ sơ nhân viên, hợp đồng & tài khoản | M04A | Quản trị viên nội bộ | Hệ thống tự động | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` (khi chuyển `HIRED`, gửi email chào mừng) | `RecruitmentATS.jsx`, `candidate.routes.ts`, `mailer.ts` |
| `UC-04.10` | Xuất danh sách ứng viên ra CSV | M04A | Quản trị viên nội bộ | — | Client-side export | `RecruitmentATS.jsx` |
| `UC-04.11` | Tra cứu & lọc lịch phỏng vấn | M04B | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER`, `INTERVIEWER`, `LINE_MANAGER` | `Interviews.jsx`, `interview.routes.ts` |
| `UC-04.12` | Tạo hoặc đổi lịch phỏng vấn | M04B | Quản trị viên nội bộ | Hệ thống tự động | Nhóm 6 role phỏng vấn; chặn trùng lịch ±5p | `Interviews.jsx`, `interview.routes.ts` |
| `UC-04.13` | Gửi email thư mời kèm Magic Link | M04B | Hệ thống tự động | Quản trị viên nội bộ | Kích hoạt tự động khi tạo/đổi PV (24h) hoặc gửi Offer | `interview.routes.ts`, `offer.routes.ts`, `mailer.ts` |
| `UC-04.14` | Đánh dấu ứng viên vắng mặt | M04B | Quản trị viên nội bộ | — | Nhóm 6 role phỏng vấn (`REJECT` hoặc mở đổi lịch) | `Interviews.jsx`, `interview.routes.ts` |
| `UC-04.15` | Nhập điểm & nhận xét phỏng vấn | M04B | Quản trị viên nội bộ | — | Nhóm 6 role phỏng vấn (điểm nguyên 1–10) | `Interviews.jsx`, `interview.routes.ts` |
| `UC-04.16` | Xóa lịch phỏng vấn | M04B | Quản trị viên nội bộ | — | Nhóm 6 role phỏng vấn (xóa cứng lịch + feedback) | `Interviews.jsx`, `interview.routes.ts` |
| `UC-04.17` | Tra cứu & lọc thư mời Offer | M04B | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` | `Offers.jsx`, `offer.routes.ts` |
| `UC-04.18` | Soạn thảo & gửi thư mời Offer | M04B | Quản trị viên nội bộ | Hệ thống tự động | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` (`probationRate` ≥ tham số) | `Offers.jsx`, `offer.routes.ts` |
| `UC-04.19` | Hủy thư mời Offer thủ công | M04B | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` | `Offers.jsx`, `offer.routes.ts` |
| `UC-04.20` | Tự động hủy phỏng vấn & Offer quá hạn | M04B | Hệ thống tự động | — | Cron 15 phút (`index.ts`) + chạy khi GET danh sách | `index.ts`, `interview.routes.ts`, `offer.routes.ts` |

### 3.5. M05 — Quản lý Hội nhập Nhân sự mới (9 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-05.1` | Xem danh sách ứng viên chờ tiếp nhận | M05 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF`, `IT_SUPPORT` | `PreOnboardingHub.jsx`, `onboarding.routes.ts` |
| `UC-05.2` | Xem hồ sơ Pre-Onboarding đã kê khai | M05 | Quản trị viên nội bộ | — | Nhóm 5 role Onboarding | `PreOnboardingHub.jsx`, `onboarding.routes.ts` |
| `UC-05.3` | Yêu cầu chỉnh sửa hồ sơ Pre-Onboarding | M05 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` *(không gửi email)* | `PreOnboardingHub.jsx`, `onboarding.routes.ts` |
| `UC-05.4` | Hủy Offer tại bước tiếp nhận | M05 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` *(chặn `HR_STAFF`/`IT_SUPPORT`)* | `PreOnboardingHub.jsx`, `offer.routes.ts` |
| `UC-05.5` | Phê duyệt tiếp nhận & tạo nhân sự mới | M05 | Quản trị viên nội bộ | Hệ thống tự động | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `RECRUITER` *(hiện modal sao chép MK)* | `PreOnboardingHub.jsx`, `offer.routes.ts` |
| `UC-05.6` | Kiểm tra chỉ tiêu & định biên phòng ban | M05 | Quản trị viên nội bộ | — | `assertJobHasOpenSlots` & `activeCount < dept.quota` | `offer.routes.ts`, `recruitment.helper.ts` |
| `UC-05.7` | Gửi email chào mừng & tài khoản ESS | M05 | Hệ thống tự động | Quản trị viên nội bộ | Tự động gửi sau khi `POST /offers/accept` thành công | `offer.routes.ts`, `mailer.ts` |
| `UC-05.8` | Theo dõi & cập nhật Checklist 12 đầu việc | M05 | Quản trị viên nội bộ | — | Nhóm 5 role Onboarding (4 nhóm × 3 việc) | `OnboardingMgmt.jsx`, `onboarding.routes.ts` |
| `UC-05.9` | Hoàn tất hội nhập & chuyển trạng thái NV | M05 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` | `OnboardingMgmt.jsx`, `onboarding.routes.ts` |

### 3.6. M06A & M06B — Hồ sơ Nhân sự 360° & Tự phục vụ ESS (20 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-06.1` | Tra cứu, lọc & sắp xếp nhân sự | M06A | Quản trị viên nội bộ | — | `authenticateToken` *(lọc theo `EMPLOYEE` ở BE, FE chặn `EMPLOYEE`)* | `EmployeeList.jsx`, `employee.routes.ts` |
| `UC-06.2` | Thêm mới nhân sự thủ công | M06A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF`, `CB_SPECIALIST` | `EmployeeList.jsx`, `employee.routes.ts` |
| `UC-06.3` | Nhập hàng loạt nhân sự từ Excel | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (`hrOnly`) | `EmployeeList.jsx`, `UniversalImportModal.jsx`, `employee.routes.ts` |
| `UC-06.4` | Xuất danh sách nhân sự ra Excel | M06A | Quản trị viên nội bộ | — | Client-side export | `EmployeeList.jsx` |
| `UC-06.5` | Xóa nhân sự đơn lẻ hoặc hàng loạt | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (chỉ khi 0 phát sinh HĐ/Công/Phép/OT/Lương/TS) | `EmployeeList.jsx`, `employee.routes.ts` |
| `UC-06.6` | Xem hồ sơ 360° & ẩn hiện lương | M06A | Quản trị viên nội bộ | — | `authenticateToken` *(14 mục lưu DB; mục Đào tạo tạm chưa lưu)* | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.7` | Cập nhật thông tin hồ sơ nhân sự | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (`canManageOrSelf`) | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.8` | Quản lý thân nhân, bằng cấp & chứng chỉ | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (`canManageOrSelf`) | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.9` | Quản lý tệp hồ sơ đính kèm | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (base64 ≤ 10MB) | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.10` | Cấp mới tài khoản Cổng ESS | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.11` | Khóa hoặc mở khóa tài khoản ESS | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.12` | Đặt lại mật khẩu & xem nhật ký tài khoản | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (sinh MK `LLA@xxxxxx`, tăng `tokenVersion`) | `EmployeeDetail.jsx`, `employee.routes.ts` |
| `UC-06.13` | Xem hồ sơ cá nhân 10 Tab & tiến độ | M06B | Nhân viên | — | `authenticateToken` (lấy `/me` & `:id` cá nhân) | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.14` | Cập nhật trực tiếp thông tin cho phép | M06B | Nhân viên | — | `canManageOrSelf` (các trường tầng xanh lưu ngay) | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.15` | Gửi yêu cầu thay đổi thông tin nhạy cảm | M06B | Nhân viên | — | `canManageOrSelf` (22 trường tạo `ProfileChangeRequest`) | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.16` | Theo dõi trạng thái yêu cầu sửa hồ sơ | M06B | Nhân viên | — | `canManageOrSelf` | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.17` | Quản lý người thân & người phụ thuộc | M06B | Nhân viên | — | `canManageOrSelf` (đủ 9 trường, thuế/CCCD/minh chứng) | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.18` | Quản lý bằng cấp, chứng chỉ & bản scan | M06B | Nhân viên | — | `canManageOrSelf` | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.19` | Quản lý tệp đính kèm cá nhân | M06B | Nhân viên | — | `canManageOrSelf` | `Profile.jsx`, `employee.routes.ts` |
| `UC-06.20` | Xem hợp đồng, quyết định & tài sản | M06B | Nhân viên | — | `authenticateToken` + Anti-IDOR | `Profile.jsx`, `contracts.routes.ts`, `decision.routes.ts`, `asset.routes.ts` |
| `UC-06.21` | Duyệt hoặc từ chối yêu cầu sửa hồ sơ | M06A | Quản trị viên nội bộ | — | Nhóm 5 role HR (`GET /pending`, `PUT .../approve`, `PUT .../reject`) | `EmployeeList.jsx`, `employee.routes.ts` |

### 3.7. M07A & M07B — Quyết định Nhân sự & Hợp đồng Lao động (18 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-07.1` | Tra cứu & lọc quyết định nhân sự | M07A | Quản trị viên nội bộ | — | `authenticateToken` (8 loại trên bộ lọc; kích hoạt `applyDueDecisions`) | `Decisions.jsx`, `decision.routes.ts` |
| `UC-07.2` | Soạn thảo quyết định & xem trước A4 | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (7 loại tạo mới) | `DecisionCreate.jsx`, `decision.routes.ts` |
| `UC-07.3` | Chỉnh sửa dự thảo quyết định | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (chỉ `DRAFT`) | `DecisionCreate.jsx`, `decision.routes.ts` |
| `UC-07.4` | Tải lên & xem tệp scan quyết định | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (≤ 10MB) | `DecisionCreate.jsx`, `DecisionDetail.jsx`, `Decisions.jsx`, `decision.routes.ts` |
| `UC-07.5` | Phê duyệt quyết định nhân sự | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (sinh `ContractAppendix`/Offboarding) | `Decisions.jsx`, `DecisionDetail.jsx`, `decision.routes.ts` |
| `UC-07.6` | Kiểm tra định biên & khóa sổ lương | M07A | Quản trị viên nội bộ | — | Tự động trong `PUT /decisions/:id/approve` | `decision.routes.ts` |
| `UC-07.7` | Từ chối quyết định chờ duyệt | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `Decisions.jsx`, `DecisionDetail.jsx`, `decision.routes.ts` |
| `UC-07.8` | Thu hồi quyết định đang chờ duyệt | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (`PENDING → CANCELLED` thôi) | `Decisions.jsx`, `DecisionDetail.jsx`, `decision.routes.ts` |
| `UC-07.9` | Xóa quyết định nháp hoặc đã hủy | M07A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (`DRAFT`/`CANCELLED`) | `Decisions.jsx`, `DecisionDetail.jsx`, `decision.routes.ts` |
| `UC-07.10` | Tự động áp dụng quyết định đến hạn | M07A | Hệ thống tự động | — | Cron 15 phút (`index.ts`) + khi GET danh sách | `index.ts`, `decision.routes.ts` |
| `UC-07.11` | Tra cứu, lọc & cảnh báo HĐ sắp hết hạn | M07B | Quản trị viên nội bộ | — | `authenticateToken` (lọc `EMPLOYEE` ở BE; cảnh báo ≤ 30 ngày) | `Contracts.jsx`, `contracts.routes.ts` |
| `UC-07.12` | Ký mới hoặc gia hạn hợp đồng | M07B | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `CB_SPECIALIST`, `HR_STAFF` | `ContractDetail.jsx`, `EmployeeDetail.jsx`, `contracts.routes.ts` |
| `UC-07.13` | Kiểm tra ràng buộc BLLĐ 2019 | M07B | Quản trị viên nội bộ | — | Max 2 HĐ xác định hạn (Đ20), thử việc 60/30 ngày (Đ25), thực tập 93 ngày | `contracts.routes.ts` |
| `UC-07.14` | Nhập hàng loạt hợp đồng từ Excel | M07B | Quản trị viên nội bộ | — | Nhóm 5 role C&B/HR (`cbOnly`) | `Contracts.jsx`, `UniversalImportModal.jsx`, `contracts.routes.ts` |
| `UC-07.15` | Xuất danh sách hợp đồng ra CSV | M07B | Quản trị viên nội bộ | — | Client-side export | `Contracts.jsx` |
| `UC-07.16` | Xem lịch sử hợp đồng & phụ lục | M07B | Quản trị viên nội bộ | — | `authenticateToken` | `ContractDetail.jsx`, `contracts.routes.ts` |
| `UC-07.17` | Đánh giá kết thúc thử việc / thực tập | M07B | Quản trị viên nội bộ | — | Nhóm 5 role C&B/HR (`PASSED` ký HĐ chính thức / `FAILED` thôi việc) | `ContractDetail.jsx`, `Contracts.jsx`, `contracts.routes.ts` |
| `UC-07.18` | Tải lên, xem & xóa bản scan hợp đồng | M07B | Quản trị viên nội bộ | — | Nhóm 5 role C&B/HR (PDF/ảnh ≤ 15MB, kiểm khóa sổ lương) | `ContractDetail.jsx`, `contracts.routes.ts` |

### 3.8. M08 — Ca làm việc, Chấm công & Giải trình (12 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-08.1` | Quản lý danh mục ca làm việc | M08 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` | `Shifts.jsx`, `attendance.routes.ts` |
| `UC-08.2` | Xem bảng công ma trận, ngày & tháng | M08 | Quản trị viên nội bộ | — | `authenticateToken` (tự động `sync-month` khi tháng trống) | `Attendance.jsx`, `attendance.routes.ts` |
| `UC-08.3` | Nhập dữ liệu máy chấm công Excel/CSV | M08 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `DEPARTMENT_HEAD`, `MANAGER` *(chặn `HR_STAFF`)* | `Attendance.jsx`, `attendance.routes.ts` |
| `UC-08.4` | Điều chỉnh ngày công thủ công | M08 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` (chặn HR tự sửa công mình) | `Attendance.jsx`, `attendance.routes.ts` |
| `UC-08.5` | Quét chấm công bù ngày trống | M08 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` | `Attendance.jsx`, `attendance.routes.ts` |
| `UC-08.6` | Xuất báo cáo chấm công ra CSV | M08 | Quản trị viên nội bộ | — | Client-side export | `Attendance.jsx` |
| `UC-08.7` | Kiểm tra khóa sổ kỳ lương | M08 | Quản trị viên nội bộ / Nhân viên | — | Tự động trong các API ghi công/giải trình | `attendance.routes.ts` |
| `UC-08.8` | Xem & tạo đơn giải trình hộ nhân viên | M08 | Quản trị viên nội bộ | — | `authenticateToken` | `Adjustments.jsx`, `attendance.routes.ts` |
| `UC-08.9` | Phê duyệt hoặc từ chối đơn giải trình | M08 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `DEPARTMENT_HEAD`, `MANAGER` (chặn tự duyệt) | `Adjustments.jsx`, `attendance.routes.ts` |
| `UC-08.10` | Xem bảng công cá nhân (Bảng / Lịch) | M08 | Nhân viên | — | `authenticateToken` + Anti-IDOR | `employee/Attendance.jsx`, `attendance.routes.ts` |
| `UC-08.11` | Lập 3 loại đơn giải trình công | M08 | Nhân viên | — | `authenticateToken` (Xác nhận công / Xin đi muộn / Xin về sớm) | `AttendanceExplanations.jsx`, `attendance.routes.ts` |
| `UC-08.12` | Xem trước biên bản giải trình A4 | M08 | Nhân viên / Quản trị viên nội bộ | — | Component xem trước trên màn hình *(chưa có nút in)* | `AttendanceShared.jsx`, `AttendanceExplanations.jsx`, `Adjustments.jsx` |

### 3.9. M09 — Nghỉ phép, Ngày lễ & Làm thêm giờ OT (13 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-09.1` | Quản lý loại nghỉ phép | M09 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` (bảo vệ 8 mã gốc) | `LeaveTypes.jsx`, `leave-config.routes.ts` |
| `UC-09.2` | Quản lý chính sách phép thâm niên | M09 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` | `LeavePolicies.jsx`, `leave-config.routes.ts` |
| `UC-09.3` | Thêm mới hoặc xóa ngày nghỉ lễ | M09 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` (xóa rollback `HOLIDAY`) | `Holidays.jsx`, `holiday.routes.ts` |
| `UC-09.4` | Xem & tạo đơn nghỉ phép hộ nhân viên | M09 | Quản trị viên nội bộ | — | `authenticateToken` | `LeaveMgmt.jsx`, `leave.routes.ts` |
| `UC-09.5` | Phê duyệt, từ chối hoặc thu hồi phép | M09 | Quản trị viên nội bộ | — | `managerOrHr`; phép `[Cấp duyệt: BGĐ` chỉ `ADMIN`/`SUPER_ADMIN` | `LeaveMgmt.jsx`, `leave.routes.ts` |
| `UC-09.6` | Tra cứu quỹ phép & gửi đơn nghỉ phép | M09 | Nhân viên | — | `authenticateToken` + Anti-IDOR (cảnh báo < 48h) | `employee/Leave.jsx`, `leave.routes.ts` |
| `UC-09.7` | Kiểm tra quỹ phép, trùng lịch & khóa sổ | M09 | Nhân viên / Quản trị viên nội bộ | — | Tự động trong `POST /api/leaves` (soft-lock `carryForward` trước 31/03) | `leave.routes.ts` |
| `UC-09.8` | Xem, tạo & xóa đơn làm thêm giờ (OT) | M09 | Quản trị viên nội bộ | — | Xem/Tạo: `authenticateToken`; Xóa `PENDING`: `hrOnly` hoặc chính chủ | `OTMgmt.jsx`, `ot.routes.ts` |
| `UC-09.9` | Đối soát công & duyệt/từ chối OT | M09 | Quản trị viên nội bộ | — | `managerOrHr` (chặn tự duyệt, đối soát `checkOut`/giờ ở lại) | `OTMgmt.jsx`, `ot.routes.ts` |
| `UC-09.10` | Xuất báo cáo OT ra CSV | M09 | Quản trị viên nội bộ | — | Client-side export | `OTMgmt.jsx` |
| `UC-09.11` | Đăng ký làm thêm giờ OT cá nhân | M09 | Nhân viên | — | `authenticateToken` (Anti-IDOR, cảnh báo 80% trần) | `EmployeeOT.jsx`, `ot.routes.ts` |
| `UC-09.12` | Kiểm tra 3 trần OT Điều 107 BLLĐ | M09 | Nhân viên / Quản trị viên nội bộ | — | 4h/ngày, 40h/tháng, 200h/năm | `ot.routes.ts` |
| `UC-09.13` | Tự hủy đơn OT đang chờ duyệt | M09 | Nhân viên | — | `authenticateToken` + chủ sở hữu (`PENDING` & chưa khóa lương) | `EmployeeOT.jsx`, `ot.routes.ts` |
| `UC-09.14` | Hủy đơn nghỉ phép đang chờ duyệt | M09 | Nhân viên / Quản trị viên nội bộ | — | `hrOnly` hoặc chính chủ (`PENDING`, hoàn phép tạm giữ) | `employee/Leave.jsx`, `LeaveMgmt.jsx`, `leave.routes.ts` |

### 3.10. M10 — Đánh giá Hiệu suất KPI (11 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-10.1` | Quản lý mẫu tiêu chí KPI | M10 | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` | `KPITemplates.jsx`, `kpi.routes.ts` |
| `UC-10.2` | Kiểm tra tổng trọng số 100% | M10 | Quản trị viên nội bộ | — | `sum(weight) == 100` (±0.5%), mỗi tiêu chí `(0, 100]` | `KPITemplates.jsx`, `kpi.routes.ts` |
| `UC-10.3` | Xem & lọc danh sách KPI đã giao | M10 | Quản trị viên nội bộ | — | `authenticateToken` | `KPIAssignments.jsx`, `kpi.routes.ts` |
| `UC-10.4` | Giao KPI theo mẫu chuẩn hoặc thủ công | M10 | Quản trị viên nội bộ | — | `managerOrHr` (phòng ban/vị trí/cá nhân, tự tạo chu kỳ nếu thiếu) | `KPIAssignments.jsx`, `kpi.routes.ts` |
| `UC-10.5` | Cập nhật, sửa hoặc xóa mục tiêu KPI | M10 | Quản trị viên nội bộ | — | Sửa: `authenticateToken`; Xóa: `managerOrHr` (chặn khi đã `COMPLETED`) | `KPIAssignments.jsx`, `kpi.routes.ts` |
| `UC-10.6` | Xem danh sách đánh giá hiệu suất | M10 | Quản trị viên nội bộ | — | `authenticateToken` | `Performance.jsx`, `kpi.routes.ts` |
| `UC-10.7` | Chấm điểm năng lực & chốt xếp loại KPI | M10 | Quản trị viên nội bộ | — | `managerOrHr` (chặn tự chấm mình & quá hạn chu kỳ; ngưỡng A/B/C/D động) | `Performance.jsx`, `kpi.routes.ts` |
| `UC-10.8` | Xuất báo cáo kết quả KPI ra CSV | M10 | Quản trị viên nội bộ | — | Client-side export | `Performance.jsx` |
| `UC-10.9` | Xem mục tiêu KPI cá nhân | M10 | Nhân viên | — | `authenticateToken` + Anti-IDOR | `employee/KPI.jsx`, `kpi.routes.ts` |
| `UC-10.10` | Cập nhật kết quả đạt & minh chứng | M10 | Nhân viên | — | `authenticateToken` + Anti-IDOR (khóa `target`/`weight`/`description`) | `employee/KPI.jsx`, `kpi.routes.ts` |
| `UC-10.11` | Gửi tự đánh giá KPI cuối kỳ | M10 | Nhân viên | — | `authenticateToken` + Anti-IDOR (trước `endDate`, chuyển `SELF_EVALUATED`) | `employee/KPI.jsx`, `kpi.routes.ts` |

### 3.11. M11 — Tiền lương LLA & Phiếu lương Điện tử (12 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-11.1` | Quản lý kỳ lương (Tạo / Xóa nháp) | M11 | Quản trị viên nội bộ | — | Tạo: `hrOrAccountant`; Xóa `DRAFT`: `hrManagerOnly` *(chặn `ACCOUNTANT`)* | `PayrollPeriods.jsx`, `payroll.routes.ts` |
| `UC-11.2` | Xem bảng lương LLA & ẩn hiện số liệu | M11 | Quản trị viên nội bộ | — | `authenticateToken` (18 thẻ `<th>`, gộp BHXH/BHYT/BHTN kèm tooltip) | `Payroll.jsx`, `payroll.routes.ts` |
| `UC-11.3` | Chạy tính toán bảng lương LLA tự động | M11 | Quản trị viên nội bộ | — | `hrOrAccountant` (tách chặng, BHXH/BHYT 46.8M, BHTN 106.2M, không PIT, thưởng KPI) | `Payroll.jsx`, `PayrollPeriods.jsx`, `payroll.routes.ts`, `hrCompensation.ts` |
| `UC-11.4` | Chỉnh sửa thủ công dòng lương LLA | M11 | Quản trị viên nội bộ | — | `hrOrAccountant` (cờ `isManualAdjusted` được giữ khi tính lại) | `Payroll.jsx`, `PayslipDetail.jsx`, `payroll.routes.ts` |
| `UC-11.5` | Kiểm tra đối soát 5 điểm trước khóa sổ | M11 | Quản trị viên nội bộ | — | `hrOrAccountant` (`GET /payroll/period/pre-lock-check`) | `Payroll.jsx`, `payroll.routes.ts` |
| `UC-11.6` | Khóa sổ hoặc mở khóa sổ kỳ lương | M11 | Quản trị viên nội bộ | — | Khóa: `hrManagerOnly`; **Mở khóa: chỉ `ADMIN`/`SUPER_ADMIN`** | `Payroll.jsx`, `PayrollPeriods.jsx`, `payroll.routes.ts` |
| `UC-11.7` | Xem & in phiếu lương A4 (Quản trị) | M11 | Quản trị viên nội bộ | — | `authenticateToken` + `window.print()` | `PayslipDetail.jsx`, `payroll.routes.ts` |
| `UC-11.8` | Xuất Excel bảng lương LLA 24 cột | M11 | Quản trị viên nội bộ | — | Client-side export (gộp dòng khi tách chặng) | `Payroll.jsx` |
| `UC-11.9` | Xuất Excel chuyển khoản & BHXH D02-LT | M11 | Quản trị viên nội bộ | — | `hrOrAccountant` (`GET /payroll/period/export-extras`) | `Payroll.jsx`, `payroll.routes.ts` |
| `UC-11.10` | Xem danh sách & chi tiết phiếu lương ESS | M11 | Nhân viên | — | `authenticateToken` + Anti-IDOR (tách 3 quỹ BH, ẩn/hiện số tiền) | `employee/Payslip.jsx`, `payroll.routes.ts` |
| `UC-11.11` | In phiếu lương cá nhân A4 | M11 | Nhân viên | — | Client-side `window.print()` | `employee/Payslip.jsx` |
| `UC-11.12` | Mở mẫu gửi thắc mắc lương qua email | M11 | Nhân viên | — | Client-side copy & mở `mailto:cb@lla.vn` *(chưa có API lưu ticket)* | `employee/Payslip.jsx` |
| `UC-11.13` | Tạm khóa hoặc mở khóa chi trả lương | M11 | Quản trị viên nội bộ | — | `hrOrAccountant` (`POST /payroll/payslip/:id/toggle-payment-hold`) | `Payroll.jsx`, `payroll.routes.ts` |

### 3.12. M12A, M12B & M12C — Tài sản, Thôi việc & Quản trị Hệ thống (29 UC)

| Mã UC | Tên UC | Module | Actor chính | Actor phụ | Quyền Backend thực tế (`requireRole`) | File code chính (FE & BE) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-12.1` | Xem kho thiết bị theo SKU & từng serial | M12A | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF`, `IT_SUPPORT` | `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.2` | Nhập mới thiết bị đơn lẻ hoặc theo lô | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` (1–100 cái/lần) | `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.3` | Nhập hàng loạt thiết bị từ Excel | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` (1–500 cái/dòng) | `AssetInventory.jsx`, `UniversalImportModal.jsx`, `asset.routes.ts` |
| `UC-12.4` | Chỉnh sửa thông tin thiết bị | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` | `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.5` | Chuyển bảo trì & hoàn tất bảo trì | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` (2 bước) | `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.6` | Thanh lý / xóa mềm thiết bị | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` (đơn lẻ hoặc hàng loạt) | `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.7` | Xuất danh mục thiết bị ra Excel | M12A | Quản trị viên nội bộ | — | Client-side export | `AssetInventory.jsx` |
| `UC-12.8` | Xem lịch sử cấp phát & thu hồi tài sản | M12A | Quản trị viên nội bộ | — | Nhóm 5 role xem tất cả (role khác bị lọc theo chính mình) | `AssetAssignments.jsx`, `asset.routes.ts` |
| `UC-12.9` | Cấp phát tài sản theo gói cấu hình | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` (3 gói preset) | `AssetAssignments.jsx`, `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.10` | Thu hồi tài sản hàng loạt | M12A | Quản trị viên nội bộ | — | Nhóm 5 role `itOrHrOnly` | `AssetAssignments.jsx`, `AssetInventory.jsx`, `asset.routes.ts` |
| `UC-12.11` | Khởi tạo hồ sơ thôi việc (13 đầu việc) | M12B | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `HR_STAFF` | `OffboardingInitiate.jsx`, `OffboardingModals.jsx`, `offboarding.routes.ts` |
| `UC-12.12` | Theo dõi & cập nhật Checklist bàn giao | M12B | Quản trị viên nội bộ | — | Xem: `hrOnly`; Tick việc: `hrOrIt` (`IT_SUPPORT` chỉ `OFFBOARDING_IT`) | `OffboardingChecklist.jsx`, `OffboardingModals.jsx`, `offboarding.routes.ts` |
| `UC-12.13` | Thu hồi nhanh thiết bị thôi việc | M12B | Quản trị viên nội bộ | — | `hrOrIt` | `OffboardingModals.jsx`, `offboarding.routes.ts` |
| `UC-12.14` | Xem & in biên bản bàn giao BM-02 A4 | M12B | Quản trị viên nội bộ | — | Client-side `window.print()` | `OffboardingModals.jsx`, `OffboardingChecklist.jsx`, `OffboardingHistory.jsx` |
| `UC-12.15` | Xem tính toán quyết toán phép tồn | M12B | Quản trị viên nội bộ | — | `hrOnly` (công thức `STANDARD_WORKING_DAYS` + Đ35) | `OffboardingModals.jsx`, `offboarding.routes.ts`, `leave.routes.ts` |
| `UC-12.16` | Hoàn tất thủ tục thôi việc | M12B | Quản trị viên nội bộ | — | `hrOnly` (chặn còn TS; hỗ trợ `allowIncomplete`; khóa TK nếu bật cờ) | `OffboardingChecklist.jsx`, `OffboardingModals.jsx`, `offboarding.routes.ts` |
| `UC-12.17` | Quét khóa tài khoản thôi việc thủ công | M12B | Quản trị viên nội bộ | — | `hrOnly` (`POST /offboarding/trigger-daily-cutoff`) | `OffboardingChecklist.jsx`, `offboarding.routes.ts` |
| `UC-12.18` | Xem sổ lịch sử nhân sự đã thôi việc | M12B | Quản trị viên nội bộ | — | `hrOnly` | `OffboardingHistory.jsx`, `offboarding.routes.ts` |
| `UC-12.19` | Tự động khóa tài khoản thôi việc lúc 18:00 | M12B | Hệ thống tự động | — | Cron 15 phút khi giờ VN ≥ 18:00 | `index.ts`, `offboarding.routes.ts` |
| `UC-12.20` | Xem Dashboard điều hành & biểu đồ | M12C | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER`, `DEPARTMENT_HEAD`, `MANAGER`, `ACCOUNTANT` | `internal/Dashboard.jsx`, `dashboard.routes.ts` |
| `UC-12.21` | Xem Radar tuân thủ pháp luật 2026 | M12C | Quản trị viên nội bộ | — | Nhóm 6 role `managementOnly` (6 luật, điểm 0–100) | `internal/Dashboard.jsx`, `dashboard.routes.ts` |
| `UC-12.22` | Xem Dashboard cá nhân ESS & tài sản | M12C | Nhân viên | — | Tổng hợp 7 API cá nhân có Anti-IDOR | `employee/Dashboard.jsx` |
| `UC-12.23` | Xem báo cáo tổng hợp 7 phân hệ | M12C | Quản trị viên nội bộ | — | Nhóm 6 role `managementOnly` | `ReportsDashboard.jsx`, `report.routes.ts` |
| `UC-12.24` | Xuất báo cáo tổng hợp Excel 8 sheet | M12C | Quản trị viên nội bộ | — | Client-side export | `ReportsDashboard.jsx` |
| `UC-12.25` | Tra cứu & cập nhật 58 tham số động | M12C | Quản trị viên nội bộ | — | Đọc: `authenticateToken`; Ghi: chỉ `ADMIN`, `SUPER_ADMIN` | `SystemParameters.jsx`, `setting.routes.ts` |
| `UC-12.26` | Khôi phục tham số về mặc định | M12C | Quản trị viên nội bộ | — | Chỉ `ADMIN`, `SUPER_ADMIN` | `SystemParameters.jsx`, `setting.routes.ts` |
| `UC-12.27` | Tra cứu, lọc & xem chi tiết Audit Log | M12C | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (9 tab phân hệ) | `AuditLogs.jsx`, `setting.routes.ts` |
| `UC-12.28` | Ghi nhận kiểm toán thủ công | M12C | Quản trị viên nội bộ | — | `ADMIN`, `SUPER_ADMIN`, `HR_MANAGER` (4 mã whitelist) | `AuditLogs.jsx`, `setting.routes.ts` |
| `UC-12.29` | Xuất nhật ký kiểm toán ra Excel | M12C | Quản trị viên nội bộ | — | Client-side export (tối đa 2.000 dòng) | `AuditLogs.jsx` |

*(Tổng cộng trên bộ sơ đồ V2: **181 Use Case** đã có trên Frontend, khớp 100% giữa sơ đồ và bảng danh mục.)*

---

## PHẦN 4: GHI CHÚ KỸ THUẬT — CÁC API CHƯA GẮN UI FE, ĐÃ DỌN BỎ & LUỒNG MOCK/NO-OP

### 4.1. API Backend còn lại chưa có UI FE *(Nhóm 2 tạm giữ chưa làm & API phục vụ test script)*

| STT | Phân hệ | Endpoint / Chức năng | Ghi chú |
| :-: | :--- | :--- | :--- |
| 1 | Hệ thống (RBAC) | CRUD Vai trò & Ma trận quyền hạn (`GET /permissions`, `GET/POST/PUT/DELETE /roles`, `PUT /roles/:id/permissions`) + `requirePermission()` | Chưa làm UI (Nhóm 2) |
| 2 | Hội nhập | `GET /api/onboarding/compliance-overview` & `POST /api/onboarding/bod-override` | Chưa làm UI (Nhóm 2) |
| 3 | KPI | Quản lý Chu kỳ đánh giá (`GET/POST /api/kpi/cycles`) | Chưa làm UI (Nhóm 2) |
| 4 | Tài sản | Trả tài sản đơn lẻ kèm Bồi thường & Security Wipe (`POST /api/assets/assignments/:id/return`) | Chưa làm UI (Nhóm 2) |
| 5 | Chấm công / Xác thực / Dashboard | `POST /api/attendance/check-in|check-out`, `GET /api/auth/me`, `GET /api/dashboard/stats`, `GET /api/employees/history` | Giữ lại để tương thích `scripts/test_*.ts`, `auth.middleware.ts` & Swagger |

*(Đã **dọn bỏ an toàn** các endpoint/hàm thừa không có tham chiếu: `DELETE /api/contracts/:id`, `POST /api/employees/:id/terminate`, `POST /api/employees/:id/transfer`, `POST /api/employees/cron/auto-lock-resigned`, `GET /api/employees/me`, `GET /api/candidate-auth/me`, `POST /api/kpi/seed-sample-reviews`, `calculatePIT()`, `resetOTSampleData()`, `DELETE /api/candidates/:id`, `PATCH /api/interviews/:id/status`, `GET /api/assets/stats`, `GET /api/assets/products`, `PUT /api/assets/products/:productCode`.)*

### 4.2. Thành phần giao diện giả lập (Mock) / Chưa gắn hành động (No-op)

| STT | Màn hình | Chi tiết |
| :-: | :--- | :--- |
| 1 | `LandingPage.jsx` | Modal *Kho ứng viên tiềm năng (Talent Pool)* chỉ chạy `setTimeout` + toast, không gọi API. |
| 2 | `EmployeeDetail.jsx` | Mục 7 *Đào tạo* chỉ lưu `useState([])` ở bộ nhớ tạm, không lưu DB. |
| 3 | `internal/attendance/Attendance.jsx` | Nút *"Đồng bộ máy chấm công T{month}"* là no-op (`onClick={() => {}}`). |
| 4 | `DecisionDetail.jsx`, `AttendanceExplanations.jsx` | Chưa có nút gọi `window.print()` dù có giao diện/CSS bản in A4. |
| 5 | `AssetInventory.jsx`, `AssetAssignments.jsx` | Chưa có giao diện in biên bản BM-01 / BM-02, ô bồi thường hay checkbox xóa an toàn dữ liệu (BM-02 chỉ có trong luồng Thôi việc). |
| 6 | `internal/leave/LeaveMgmt.jsx` | Không có màn hình *Lịch nghỉ toàn phòng ban* (calendar view); chỉ có bảng lọc phòng ban. |
