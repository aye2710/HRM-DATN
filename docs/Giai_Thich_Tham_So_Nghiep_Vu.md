# HƯỚNG DẪN & GIẢI THÍCH CHI TIẾT CẤU HÌNH THAM SỐ NGHIỆP VỤ (SYSTEM PARAMETERS)

Tài liệu này tổng hợp và giải thích chi tiết từng tham số trong trang **Hệ thống ➔ Tham số nghiệp vụ** (`/internal/system/parameters`), được nạp động từ cơ sở dữ liệu (`SystemSetting` trong [setting.routes.ts](../hrm-backend/src/routes/system/setting.routes.ts)).

---

## 1. Lương, Bảo hiểm & Công đoàn (`PAYROLL`)

### 1A. Bảo hiểm bắt buộc & Quỹ công đoàn

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `BHXH_RATE` | Tỷ lệ trích BHXH NLĐ đóng | `8 %` | Tỷ lệ Bảo hiểm xã hội trích từ lương người lao động, tính trên `min(Lương đóng BH, MAX_INSURANCE_SALARY)`. |
| `BHYT_RATE` | Tỷ lệ trích BHYT NLĐ đóng | `1.5 %` | Tỷ lệ Bảo hiểm y tế trích từ lương người lao động, tính trên `min(Lương đóng BH, MAX_INSURANCE_SALARY)`. |
| `BHTN_RATE` | Tỷ lệ trích BHTN NLĐ đóng | `1 %` | Tỷ lệ Bảo hiểm thất nghiệp trích từ lương người lao động, tính trên `min(Lương đóng BH, MAX_BHTN_SALARY)`. |
| `MAX_INSURANCE_SALARY` | Mức trần lương đóng BHXH & BHYT | `46.800.000 VNĐ` | Trần lương tính BHXH & BHYT (`20 × Lương cơ sở 2.340.000 VNĐ`). Lương đóng BH cao hơn mức này vẫn chỉ trích đóng tối đa trên `46.800.000 đ`. |
| `MAX_BHTN_SALARY` | Mức trần lương đóng BHTN | `99.200.000 VNĐ` | Trần lương tính BHTN (`20 × Lương tối thiểu vùng I 4.960.000 VNĐ`). Chỉ áp dụng riêng cho quỹ BHTN `1%`. |
| `OFFICIAL_INSURANCE_DELAY_MONTHS` | Số tháng chính thức trước khi đóng BHXH | `3 Tháng` | Số tháng làm việc chính thức trước khi bắt đầu trích đóng 3 quỹ BHXH/BHYT/BHTN (đặt `0` nếu đóng ngay khi ký HĐ chính thức; thực tập và thử việc chưa đóng). |
| `BHXH_UNPAID_ABSENT_EXEMPT_DAYS` | Số ngày nghỉ không lương miễn đóng BHXH | `14 Ngày` | Theo Luật BHXH: nếu trong tháng nhân sự nghỉ không hưởng lương từ `14` ngày trở lên thì tháng đó không trích đóng BHXH, BHYT, BHTN. |
| `UNION_FEE_RATE` | Mức đóng Quỹ Công đoàn | `100.000 VNĐ/tháng` | Khoản trích Quỹ Công đoàn trên bảng lương (cột P). Tự động áp dụng từ khi nhân sự ký hợp đồng chính thức; thực tập và thử việc không trừ. |

### 1B. Ngày công chuẩn, Phụ cấp & Khấu trừ

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `STANDARD_WORKING_DAYS` | Số ngày công chuẩn | `26 Ngày` | Mẫu số cố định dùng để chia đơn giá 1 ngày công (`Lương áp dụng tháng / 26 × Số công thực tế`) và tính đơn giá giờ OT (`Lương áp dụng tháng / 26 / 8`). |
| `DEFAULT_FIXED_ALLOWANCE` | Phụ cấp Điện thoại + Xăng xe + Ăn trưa mặc định | `500.000 VNĐ/tháng` | Mức phụ cấp cố định hàng tháng cộng cho nhân sự Thực tập tháng 2+, Thử việc và Chính thức (khi có ngày công làm việc trong tháng). |
| `INTERN_MONTH1_STIPEND` | Trợ cấp thực tập tháng đầu tiên | `800.000 VNĐ/tháng` | Trợ cấp cơ bản cho Thực tập sinh tháng thứ 1 (chia theo ngày công thực tế / `26`, chưa hưởng phụ cấp cố định `500.000 đ`). |
| `INTERN_MONTH2_3_STIPEND` | Trợ cấp thực tập từ tháng thứ 2 trở đi | `1.500.000 VNĐ/tháng` | Trợ cấp cơ bản cho Thực tập sinh từ tháng thứ 2 đến hết tháng thứ 3 (chia theo ngày công thực tế / `26`, cộng thêm phụ cấp cố định `500.000 đ`). |
| `LATE_PENALTY_AMOUNT` | Mức phạt tiền mỗi lần đi muộn vượt hạn mức | `50.000 VNĐ/lần` | Đơn giá ghi nhận phạt đi muộn cho mỗi lần trễ không phép hoặc vượt quá `MAX_LATE_PERMISSION_PER_MONTH` (ghi nhận theo dõi ở cột O bảng lương, không trừ vào Thực lĩnh Net). |

---

## 2. Ca làm việc, Chấm công & Hệ số Tăng ca (`ATTENDANCE`)

### 2A. Khung giờ ca làm việc & Thời gian chuẩn

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `STANDARD_WORK_HOURS_PER_DAY` | Số giờ làm việc tiêu chuẩn 1 ngày công | `8.0 Giờ` | Số giờ làm việc chuẩn của 1 ngày công hoàn chỉnh (dùng làm mẫu số khi tính công tỷ lệ `PRO_RATA`). |
| `STANDARD_SHIFT_END_TIME` | Giờ tan ca làm việc tiêu chuẩn | `17:30` | Mốc kết thúc ca chuẩn; thời gian làm thêm giờ (OT) chỉ bắt đầu tính sau mốc này. |

*(Lưu ý: Nếu database có thêm các tham số giờ ca từ bản khởi tạo cũ như `WORK_START_TIME` `08:00`, `WORK_END_TIME` `17:30`, `LUNCH_START_TIME` `12:00`, `LUNCH_END_TIME` `13:30`, hệ thống tự gom vào nhóm Khung giờ ca làm việc & Nghỉ trưa).*

### 2B. Quy tắc đi muộn, về sớm & Tính công

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `LATE_GRACE_PERIOD_MINUTES` | Thời gian ân hạn vào ca | `5 Phút` | Số phút đầu giờ được phép đến sau giờ vào ca mà chưa bị đánh dấu đi muộn. |
| `MORNING_LATE_CUTOFF_TIME` | Mốc giờ giới hạn đi muộn buổi sáng | `09:00` | Nếu check-in sau mốc giờ này (mà không có đơn xin phép/giải trình hợp lệ) thì bị hủy nửa công buổi sáng. |
| `MAX_LATE_PERMISSION_PER_MONTH` | Hạn mức xin phép đi muộn miễn phạt/tháng | `3 Lần/tháng` | Số lần xin phép đi muộn (dưới 1 tiếng) tối đa trong tháng được giữ đủ `1.0` công và miễn phạt. |
| `ATTENDANCE_WORK_CALCULATION_MODE` | Chế độ tính công khi về sớm / thiếu giờ | `PRO_RATA` | `PRO_RATA`: chia tỷ lệ giờ làm thực tế / `8.0` (VD làm 7h = 0.88 công). `STEP_BASED`: tính bậc thang dựa theo 2 mốc bên dưới. |
| `MIN_HOURS_FULL_DAY` | Số giờ tối thiểu để tính đủ 1.0 công | `7.5 Giờ` | Áp dụng khi bật `STEP_BASED`: làm từ `7.5` giờ trở lên được tính đủ `1.0` công. |
| `MIN_HOURS_HALF_DAY` | Số giờ tối thiểu để tính 0.5 công | `3.5 Giờ` | Áp dụng khi bật `STEP_BASED`: làm từ `3.5` đến dưới `7.5` giờ tính `0.5` công; dưới `3.5` giờ tính `0` công. |

### 2C. Lịch làm việc ngày Thứ 7

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `SATURDAY_WORK_MODE` | Chế độ làm việc ngày Thứ 7 | `ALTERNATING` | `ALTERNATING`: làm cách tuần; `ALL`: làm mọi Thứ 7; `NONE`: nghỉ toàn bộ Thứ 7. |
| `SATURDAY_ANCHOR_DATE` | Ngày Thứ 7 mốc chu kỳ cách tuần | `2026-11-07` | Ngày Thứ 7 gốc để xác định tuần đi làm / tuần nghỉ (các Thứ 7 cách ngày này chẵn tuần là Thứ 7 làm việc). |
| `SATURDAY_WORK_MULTIPLIER` | Hệ số nhân ngày công Thứ 7 đi làm | `2 Hệ số` | Hệ số nhân công cho ngày Thứ 7 đi làm theo lịch cách tuần (mặc định tính `2` công/ngày). |

### 2D. Làm thêm giờ (OT) & Cảnh báo WFH

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `OT_RATE_NORMAL` | Hệ số lương OT ngày thường | `150 %` | Hệ số trả lương làm thêm giờ ngày làm việc bình thường (`1.5×` lương giờ). |
| `OT_RATE_WEEKEND` | Hệ số lương OT ngày nghỉ hàng tuần | `200 %` | Hệ số trả lương OT vào Thứ 7 nghỉ hoặc Chủ nhật (`2.0×` lương giờ). |
| `OT_RATE_HOLIDAY` | Hệ số lương OT ngày Lễ, Tết | `300 %` | Hệ số trả lương OT vào ngày Lễ, Tết có hưởng lương (`3.0×` lương giờ). |
| `MAX_OT_HOURS_DAY` | Giới hạn giờ OT tối đa trong ngày | `4 Giờ/ngày` | Trần số giờ tăng ca tối đa được phép đăng ký/duyệt trong 1 ngày. |
| `MAX_OT_HOURS_MONTH` | Giới hạn giờ OT tối đa trong tháng | `40 Giờ/tháng` | Trần tổng số giờ tăng ca tối đa trong 1 tháng. |
| `MAX_OT_HOURS_YEAR` | Giới hạn giờ OT tối đa trong năm | `200 Giờ/năm` | Trần tổng số giờ tăng ca tối đa trong 1 năm theo BLLĐ 2019. |
| `WFH_ALERT_THRESHOLD` | Ngưỡng cảnh báo tỷ lệ WFH phòng ban | `30 %` | Khi tỷ lệ nhân sự làm việc từ xa (WFH) của một phòng ban vượt ngưỡng này, Dashboard sẽ hiển thị cảnh báo. |

---

## 3. Hợp đồng, Phép năm & Bảo mật (`HR`)

### 3A. Hợp đồng lao động, Thử việc & Bảo mật

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `CONTRACT_EXPIRY_WARN_DAYS` | Thời gian phát cảnh báo trước hạn HĐLĐ | `30 Ngày` | Số ngày trước khi hợp đồng hết hạn để hệ thống bật cảnh báo tái ký cho HR và Trưởng phòng. |
| `PROBATION_PERIOD_DAYS` | Thời gian thử việc tiêu chuẩn đại học/chuyên môn | `60 Ngày` | Thời hạn thử việc tối đa (Điều 27 BLLĐ 2019) đối với chức danh từ Cao đẳng/Đại học trở lên. |
| `PROBATION_PERIOD_COLLEGE` | Thời gian thử việc trung cấp/công nhân kỹ thuật | `30 Ngày` | Thời hạn thử việc tối đa đối với chức danh trình độ Trung cấp/Sơ cấp. |
| `MAX_INTERNSHIP_DAYS` | Thời gian tối đa của Hợp đồng Thực tập | `93 Ngày` | Số ngày tối đa khi lập Hợp đồng Thực tập (~3 tháng). |
| `MAX_DEFINITE_CONTRACTS` | Số lần tối đa được ký HĐLĐ xác định thời hạn | `2 Lần ký` | Theo Điều 20 BLLĐ 2019: tối đa 2 lần ký xác định thời hạn, lần tiếp theo bắt buộc ký Không xác định thời hạn (`INDEFINITE`). |
| `AUTO_LOCK_RESIGNED_ACCOUNTS` | Tự động vô hiệu hóa tài khoản khi Thôi việc | `true` (BẬT) | Tự động khóa tài khoản đăng nhập hệ thống của nhân sự khi quyết định/thủ tục thôi việc có hiệu lực. |

### 3B. Chính sách Nghỉ phép năm & Cộng phép

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `ANNUAL_LEAVE_BASE` | Số ngày nghỉ phép năm tiêu chuẩn | `12 Ngày/năm` | Số ngày phép năm cơ bản cho nhân sự làm đủ 12 tháng (Điều 113 BLLĐ 2019). |
| `SENIORITY_LEAVE_STEP` | Số năm thâm niên cộng thêm 01 ngày phép | `5 Năm` | Cứ đủ `5` năm làm việc tại công ty, nhân sự được cộng thêm `+1` ngày phép/năm (Điều 114 BLLĐ 2019). |
| `LEAVE_APPROVAL_THRESHOLD` | Ngưỡng ngày nghỉ phép cần TGĐ duyệt | `2 Ngày` | Đơn xin nghỉ từ số ngày này trở lên phải qua cấp Tổng Giám đốc phê duyệt sau khi Trưởng phòng thông qua. |
| `LEAVE_CALC_BASE_DATE` | Mốc ngày bắt đầu tính Quỹ phép năm | `JOIN_DATE` | `JOIN_DATE`: tính từ ngày vào làm trên hồ sơ gốc; `OFFICIAL_DATE`: chỉ tính từ ngày ký HĐLĐ chính thức. |
| `LEAVE_MONTH_CUTOFF_DAY` | Mốc ngày cắt tính trọn tháng phép | `15` | Vào làm từ ngày 01–15 của tháng thì tháng đó được tính `+1` ngày phép; vào sau ngày 15 thì chưa tính tháng đó. |
| `MAX_CARRY_FORWARD_DAYS` | Số ngày phép tồn tối đa chuyển sang năm sau | `5 Ngày` | Số ngày phép dư cuối năm tối đa được bảo lưu sang năm mới; phần vượt quá sẽ hết hạn. |
| `CARRY_FORWARD_EXPIRY_DATE` | Hạn chót sử dụng phép tồn năm cũ | `03-31` | Phép năm cũ chuyển sang chỉ dùng đến hết ngày `31/03`; sau ngày này số dư phép tồn cũ tự động về `0`. |
| `MIN_OFFICIAL_MONTHS_FOR_LEAVE` | Số tháng chính thức tối thiểu kích hoạt phép năm | `0 Tháng` | Số tháng chính thức tối thiểu để mở quỹ phép (`0` = tính ngay từ ngày vào làm). |
| `LEAVE_ACCRUAL_MODE` | Cách tính phép khi đủ thời gian thử thách | `FULL_ACCUMULATED` | `FULL_ACCUMULATED`: cộng đủ số tháng từ ngày vào làm; `PRORATED_REMAINING`: chỉ tính các tháng còn lại trong năm. |

---

## 4. Tuyển dụng & Đãi ngộ (`RECRUITMENT`)

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `PROBATION_SALARY_PERCENT` | Tỷ lệ lương trong thời gian thử việc | `85 %` | Tỷ lệ hưởng lương trong giai đoạn thử việc so với mức lương chính thức trên hợp đồng (Điều 26 BLLĐ 2019). |
| `INTERN_DURATION_MONTHS` | Thời gian thực tập tiêu chuẩn | `3 Tháng` | Thời gian thực tập chuẩn trước khi đánh giá chuyển sang giai đoạn Thử việc. |
| `PROBATION_DURATION_MONTHS` | Thời gian thử việc tiêu chuẩn | `2 Tháng` | Thời gian thử việc tiêu chuẩn trước khi đánh giá ký hợp đồng Chính thức. |
| `OFFER_EXPIRY_DAYS` | Thời hạn phản hồi Thư mời nhận việc (Offer) | `3 Ngày làm việc` | Số ngày tối đa ứng viên có quyền xác nhận đồng ý hoặc từ chối Offer Letter qua link phản hồi. |
| `ONBOARDING_CHECKLIST_DEADLINE` | Thời hạn hoàn tất nộp hồ sơ hội nhập | `7 Ngày làm việc` | Số ngày để nhân sự mới hoàn thiện nộp CCCD, bằng cấp, giấy khám sức khỏe và các đầu việc Onboarding. |

---

## 5. Hiệu suất & KPI (`PERFORMANCE`)

### 5A. Ngưỡng điểm xếp hạng KPI (A / B / C)

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `KPI_RATING_A_MIN` | Điểm tối thiểu xếp loại Xuất sắc (Hạng A) | `90 Điểm/100` | Nhân sự có điểm tổng kết KPI từ `90` trở lên được xếp **Hạng A**. |
| `KPI_RATING_B_MIN` | Điểm tối thiểu xếp loại Tốt (Hạng B) | `75 Điểm/100` | Nhân sự có điểm tổng kết KPI từ `75` đến dưới `90` được xếp **Hạng B**. |
| `KPI_RATING_C_MIN` | Điểm tối thiểu xếp loại Đạt (Hạng C) | `60 Điểm/100` | Nhân sự có điểm từ `60` đến dưới `75` xếp **Hạng C**; dưới `60` điểm xếp **Hạng D (Không đạt)**. |

### 5B. Mức thưởng hiệu suất theo xếp hạng

| Mã tham số (Key) | Tên hiển thị | Mặc định | Ý nghĩa & Cách hệ thống áp dụng |
|---|---|---:|---|
| `KPI_BONUS_GRADE_A` | Tiền thưởng KPI Hạng A | `1.000.000 VNĐ` | Tiền thưởng hiệu suất tự động cộng vào bảng lương cho nhân sự đạt Hạng A trong kỳ đánh giá. |
| `KPI_BONUS_GRADE_B` | Tiền thưởng KPI Hạng B | `500.000 VNĐ` | Tiền thưởng hiệu suất tự động cộng vào bảng lương cho nhân sự đạt Hạng B. |
| `KPI_BONUS_GRADE_C` | Tiền thưởng KPI Hạng C | `0 VNĐ` | Mức thưởng hiệu suất cho nhân sự đạt Hạng C. |
| `KPI_BONUS_GRADE_D` | Tiền thưởng KPI Hạng D | `0 VNĐ` | Mức thưởng hiệu suất cho nhân sự xếp loại Hạng D. |
