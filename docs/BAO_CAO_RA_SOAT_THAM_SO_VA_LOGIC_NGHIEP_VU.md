# BÁO CÁO RÀ SOÁT TOÀN DIỆN CẤU HÌNH THAM SỐ, CA LÀM VIỆC & LOGIC NGHIỆP VỤ HỆ THỐNG

**Phạm vi rà soát:**
1. Toàn bộ **58/58 tham số động** trong bảng `SystemSetting` ([`setting.routes.ts`](../hrm-backend/src/routes/system/setting.routes.ts)) + **4 key legacy**.
2. Toàn bộ **các bảng cấu hình nghiệp vụ ngoài `SystemSetting`**: Ca làm việc (`Shift`), Loại nghỉ phép & Chính sách thâm niên (`LeaveTypeConfig`, `LeavePolicy`), Ngày lễ (`Holiday`), Phân quyền (`Role` / `Permission` / `RolePermission`), Định biên & Dải lương (`Department`, `Position`), Mẫu KPI (`KPITemplate`) và các bảng dự phòng (`Allowance`, `TaxBracket`).

---

## PHẦN 1: TỔNG HỢP PHÁT HIỆN RỦI RO & BẤT NHẤT TOÀN HỆ THỐNG

Khi Admin/HR thay đổi cấu hình, hệ thống **không tự chạy tác vụ sửa ngược dữ liệu quá khứ**. Tuy nhiên qua rà soát sâu toàn bộ mã nguồn Backend & Frontend, đã phát hiện **9 rủi ro kỹ thuật và khoảng trống cấu hình quan trọng** cần nắm rõ:

1. **Ca làm việc (`Shift`) dùng chung 1 ca cho toàn công ty — sửa ca phụ không có tác dụng:** Bảng `Employee` **không có `shiftId`**. Toàn bộ check-in/check-out/import đều gọi `getDefaultActiveShift()` ([`attendance.routes.ts`](../hrm-backend/src/routes/attendance/attendance.routes.ts#L14-L25)), luôn chỉ chọn **1 ca `isActive = true` ưu tiên tên chứa `"hành chính"`** (hoặc `startTime === '08:00'`, hoặc ca sớm nhất). Do đó chỉnh *Ca Kỹ thuật (07:30)* hay *Ca R&D (08:30)* hiện không ảnh hưởng tới bất kỳ nhân viên nào.
2. **Ca làm việc (`Shift`) và `SystemSetting` bị tách rời, dễ xung đột khi đổi giờ làm:**
   - Đổi `Shift.startTime` nhưng `MORNING_LATE_CUTOFF_TIME` (`09:00`) không tự dịch theo.
   - Đổi `Shift.endTime` nhưng module OT đọc `STANDARD_SHIFT_END_TIME` (`17:30`) chứ không đọc `Shift.endTime`.
   - Đổi `Shift.workHours` nhưng hàm tính công `PRO_RATA` đọc `STANDARD_WORK_HOURS_PER_DAY` (`8.0`) từ `SystemSetting`, không đọc `Shift.workHours`.
   - Khi duyệt đơn giải trình/xác nhận công, code gán giờ mặc định cứng `07:55` / `17:35` chứ không đọc `Shift`.
3. **Bẫy toán tử `||` khiến đặt giá trị `0` tự rơi về mặc định:** Nhiều route viết `Number(val) || default` (trong JS `0 || default === default`), làm cho việc set `0` trên UI thực chất vẫn chạy bằng giá trị mặc định cũ.
4. **Quỹ phép năm (`LeaveBalance`) chỉ tự TĂNG, không tự GIẢM:** Nếu giảm `ANNUAL_LEAVE_BASE` hoặc tăng `MIN_OFFICIAL_MONTHS_FOR_LEAVE` giữa năm, nhân viên cũ đã có bản ghi `LeaveBalance` không bị trừ xuống, gây lệch với nhân viên mới.
5. **Chính sách thâm niên `LeavePolicy` & `LeaveTypeConfig.defaultDays` không được hàm tính phép đọc:** Tính quỹ phép thực tế chỉ đọc `ANNUAL_LEAVE_BASE` và `SENIORITY_LEAVE_STEP` trong `SystemSetting`.
6. **Xếp hạng KPI lệch giữa màn hình KPI và Bảng lương:** Danh sách KPI (`GET /api/kpi/reviews`) tính lại hạng `A/B/C/D` *live* theo ngưỡng mới, còn bảng lương (`POST /api/payroll/generate`) lại ưu tiên đọc `finalGrade` đã lưu cứng trong DB lúc duyệt đánh giá.
7. **Ma trận Phân quyền (`RolePermission`) chưa được gắn ở các API Backend:** `auth.middleware.ts` có hàm `requirePermission`, nhưng toàn bộ các file route hiện chỉ dùng `requireRole(...)` theo tên Role; bật/tắt checkbox quyền trong RBAC matrix không thực sự chặn API ở Backend.
8. **Hàm khởi tạo hợp đồng khi Hire bỏ qua tham số động:** `buildInitialContractEndDate` ([`recruitment.helper.ts`](../hrm-backend/src/utils/recruitment.helper.ts#L101-L115)) hardcode `60` ngày thử việc và `90` ngày thực tập thay vì đọc `SystemSetting`.
9. **Tham số/Bảng tồn tại nhưng chưa nối logic:** `WFH_ALERT_THRESHOLD`, 4 key giờ ca legacy (`WORK_START_TIME`, `WORK_END_TIME`, `LUNCH_START_TIME`, `LUNCH_END_TIME`), dải lương `Position.minSalary`/`maxSalary` (chỉ tham chiếu), và 2 bảng `Allowance`, `TaxBracket` trong `schema.prisma`.

---

## PHẦN 2: RÀ SOÁT CÁC CẤU HÌNH NGOÀI `SystemSetting` (CA LÀM VIỆC, PHÉP, LỄ, RBAC, CƠ CẤU)

### 2.1. Cấu hình Ca làm việc (`Shift` — `/api/attendance/shifts`)
Quản lý tại [`attendance.routes.ts`](../hrm-backend/src/routes/attendance/attendance.routes.ts#L14-L25) và [L661-L791](file:///d:/HRM-DATN/hrm-backend/src/routes/attendance/attendance.routes.ts#L661-L791). Mặc định DB seed 3 ca: *Ca Hành chính Văn phòng* (`08:00–17:30`, nghỉ `12:00–13:30`), *Ca Kỹ thuật & Vận hành Sáng* (`07:30–16:30`), *Ca Linh hoạt R&D* (`08:30–18:00`).

#### Giả sử đổi giờ làm của Ca đang áp dụng (VD: `08:00–17:30` $\rightarrow$ `08:30–18:00`, hoặc sửa `breakTime`, hoặc tắt `isActive`):
1. **Dữ liệu chấm công các ngày trước:** Không bị sửa ngược (`workingDay` và `status` đã lưu vào `Attendance`).
2. **Check-in mới ([L485-L505](file:///d:/HRM-DATN/hrm-backend/src/routes/attendance/attendance.routes.ts#L485-L505)):** Đọc ngay `Shift.startTime` + `LATE_GRACE_PERIOD_MINUTES` để kết luận `NORMAL` hay `LATE`.
3. **Check-out & Import Excel máy chấm công mới ([L202-L316](file:///d:/HRM-DATN/hrm-backend/src/routes/attendance/attendance.routes.ts#L202-L316), [L1526-L1711](file:///d:/HRM-DATN/hrm-backend/src/routes/attendance/attendance.routes.ts#L1526-L1711)):**
   - Cửa sổ tính công bị cắt cứng trong `[Shift.startTime, Shift.endTime]` (ví dụ đổi `endTime` thành `18:00` thì ai ra lúc `17:30` bị đánh dấu **Về sớm `EARLY_LEAVE`** và bị chia lại công theo tỷ lệ!).
   - Phần giao thoa với `Shift.breakTime` bị trừ khỏi `netHours`. Nếu nhập `breakTime` rỗng/sai định dạng (không có dấu `-`), hệ thống tự quay về `12:00–13:30` (trừ khi `breakTime === null`).
   - Nếu `endTime <= startTime` (VD `22:00 – 06:00`), hệ thống tự nhận diện **Ca qua đêm (`isOvernight = true`)** và bỏ qua cổng chặn kỷ luật sáng `MORNING_LATE_CUTOFF_TIME`.
4. **4 Xung đột nguy hiểm khi đổi giờ `Shift` mà quên đổi `SystemSetting`:**
   - **Xung đột với `MORNING_LATE_CUTOFF_TIME` (`09:00`):** Giả sử bạn dời ca chính thức sang `09:00 – 18:30` trong bảng `Shift` mà quên dời `MORNING_LATE_CUTOFF_TIME` (vẫn là `09:00`). Nhân viên đến lúc `09:02` (vẫn trong 5 phút ân hạn của ca `09:00`!) sẽ bị `checkIn > 09:00` $\rightarrow$ **bị hủy toàn bộ công buổi sáng dù không đi muộn quá 1 tiếng**!
   - **Xung đột với `STANDARD_SHIFT_END_TIME` (`17:30`):** Module OT ([`ot.routes.ts`](../hrm-backend/src/routes/attendance/ot.routes.ts#L51)) đọc mốc bắt đầu OT từ `STANDARD_SHIFT_END_TIME`, không đọc `Shift.endTime`. Nếu dời giờ tan ca sang `18:00` mà quên đổi `STANDARD_SHIFT_END_TIME`, thời gian từ `17:30–18:00` có thể bị hiểu nhầm là OT.
   - **Xung đột với `STANDARD_WORK_HOURS_PER_DAY` (`8.0`):** `Shift.workHours` chỉ lưu để hiển thị; tính công `PRO_RATA` chia cho `STANDARD_WORK_HOURS_PER_DAY`. Nếu đổi ca thành làm `7` giờ/ngày mà quên đổi `STANDARD_WORK_HOURS_PER_DAY`, người làm đủ 7h vẫn có thể bị tính thiếu công (`7 / 8 = 0.88`).
   - **Xung đột khi duyệt Đơn xác nhận công ([L980-L981](file:///d:/HRM-DATN/hrm-backend/src/routes/attendance/attendance.routes.ts#L980-L981)):** Nếu nhân viên quên check-in/out và gửi đơn xác nhận, khi HR duyệt đơn hệ thống tự điền `07:55` và `17:35` cứng, không lấy theo `Shift`.
5. **Nếu tắt `isActive = false` hoặc đổi tên ca chính:** Hệ thống tự nhảy sang ca `isActive = true` kế tiếp có `startTime === '08:00'` hoặc ca sớm nhất (VD nhảy sang *Ca Kỹ thuật 07:30*). Nếu xóa sạch hoặc tắt hết mọi ca, code fallback về `08:00–17:30` (`breakTime 12:00–13:30`), và mở trang Ca làm việc (`GET /shifts`) sẽ tự seed lại 3 ca mặc định nếu bảng rỗng.

---

### 2.2. Cấu hình Loại nghỉ phép (`LeaveTypeConfig`) & Chính sách Thâm niên (`LeavePolicy`)
Quản lý tại [`leave-config.routes.ts`](../hrm-backend/src/routes/attendance/leave-config.routes.ts):
- **Sửa / Tạm dừng `LeaveTypeConfig`:**
  - 8 loại mặc định (`ANNUAL`, `MARRIAGE`, `CHILD_MARRIAGE`, `BEREAVEMENT`, `SICK`, `MATERNITY`, `UNPAID`, `COMP_OFF`) bị khóa không cho xóa.
  - Chuyển `status` sang Tạm dừng chỉ chặn **đơn mới nộp**, không ảnh hưởng đơn đã nộp/đã duyệt.
  - Sửa `deductAnnualLeave`, `paid`, `maxDaysPerOccasion`, `requiresAttachment`: chỉ áp dụng khi nộp đơn mới; đơn cũ đã chốt `leaveType = 'PAID' | 'UNPAID'` giữ nguyên.
  - `LeaveTypeConfig.defaultDays` **không dùng để cấp quỹ phép năm** (quỹ phép năm lấy từ `ANNUAL_LEAVE_BASE`).
- **Sửa / Thêm / Xóa `LeavePolicy` (Chính sách thâm niên 5/10/15/20 năm):**
  - **Không ảnh hưởng tới phép thực tế:** Hàm `calculateDynamicLeaveQuota` trong [`leave.routes.ts`](../hrm-backend/src/routes/attendance/leave.routes.ts#L17-L44) hoàn toàn không truy vấn bảng `LeavePolicy`, mà tính bằng `Math.floor(yearsOfService / SENIORITY_LEAVE_STEP)`.

---

### 2.3. Cấu hình Ngày lễ (`Holiday` — `/api/holidays`)
Quản lý tại [`holiday.routes.ts`](../hrm-backend/src/routes/attendance/holiday.routes.ts):
- **Khóa kỳ lương:** Cấm tuyệt đối thêm/xóa ngày lễ rơi vào tháng đã `LOCKED`.
- **Với kỳ chưa khóa:**
  - Các dòng `Attendance` đã tạo trước đó không tự đổi thành `HOLIDAY`.
  - Đơn nghỉ phép nộp mới tự động loại trừ ngày lễ ra khỏi số ngày trừ phép; đơn nghỉ phép đã duyệt trước đó không tự hoàn phép.
  - Khi bấm **Tính lương lại** kỳ chưa `LOCKED`, các đơn OT rơi vào ngày lễ mới khai báo tự động chuyển sang nhân hệ số `OT_RATE_HOLIDAY` (`300%`).

---

### 2.4. Cấu hình Phân quyền (`Role`, `Permission`, `RolePermission` — `/api/settings/roles`)
Quản lý tại [`setting.routes.ts`](../hrm-backend/src/routes/system/setting.routes.ts#L875-L1229) và [`auth.middleware.ts`](../hrm-backend/src/middlewares/auth.middleware.ts#L74-L105):
- **Cơ chế thực tế ở Backend:** Toàn bộ API route hiện chỉ sử dụng `requireRole(...)` (kiểm tra theo chuỗi tên Role như `ADMIN`, `HR_MANAGER`, `MANAGER`, `EMPLOYEE`, `ACCOUNTANT`, `CB_SPECIALIST`, `RECRUITER`, `IT_SUPPORT`...), **không có route nào gọi `requirePermission(...)`**.
- **Hệ quả:**
  - Bật/tắt 17 quyền chi tiết (`EMP_VIEW`, `PAY_CALC`, `PAY_LOCK`, `ATT_ADJUST`, ...) trên bảng ma trận phân quyền chỉ cập nhật bảng `RolePermission` (và token đăng nhập), **không thay đổi quyền thực thi API ở Backend**.
  - Nếu tạo Role tùy chỉnh tên mới hoàn toàn (VD: `TEST_ROLE`) rồi tick full quyền, khi gọi API vẫn có thể bị `403` vì tên Role không nằm trong danh sách `requireRole` của route.

---

### 2.5. Cấu hình Tổ chức (`Department`, `Position`), Mẫu KPI (`KPITemplate`) & Bảng Dự phòng
- **`Department.quota` & `status` ([`department.routes.ts`](../hrm-backend/src/routes/hr/department.routes.ts#L330-L378)):** Không cho phép hạ `quota` thấp hơn số nhân viên đang làm việc hiện tại; chặn tuyển/thêm mới khi đạt định biên. Đổi `status = INACTIVE` không làm mất phòng ban của nhân viên đang trực thuộc.
- **`Position.minSalary` / `maxSalary` ([`position.routes.ts`](../hrm-backend/src/routes/hr/position.routes.ts#L341-L348)):** Chỉ kiểm tra `minSalary <= maxSalary` khi lưu Position; **không chặn** mức lương hợp đồng hay mức lương Offer ở các route tuyển dụng/hợp đồng.
- **`KPITemplate` ([`kpi.routes.ts`](../hrm-backend/src/routes/payroll-kpi/kpi.routes.ts#L600-L687)):** Chỉ dùng làm mẫu sao chép tiêu chí lúc giao KPI. Sửa hoặc xóa `KPITemplate` không ảnh hưởng tới các bản ghi `KPI` đã giao cho nhân viên.
- **Bảng `Allowance` và `TaxBracket` ([`schema.prisma`](../hrm-backend/prisma/schema.prisma#L579-L592)):** Hiện chưa được route nào sử dụng (lương phụ thuộc `DEFAULT_FIXED_ALLOWANCE` và `taxDeduction = 0`).

---

## PHẦN 3: BẢNG RÀ SOÁT ĐẦY ĐỦ 58/58 THAM SỐ `SystemSetting` (+ 4 KEY LEGACY)

> **Quy ước cột "Hiệu lực giá trị `0`":**
> - **Có:** Đặt `0` hoạt động đúng theo nghĩa số `0`.
> - **Không (Bẫy `||` / `> 0`):** Đặt `0` bị code tự chuyển về giá trị mặc định.

### 3.1. Nhóm Tiền lương, Bảo hiểm & Công đoàn (`PAYROLL` — 13/13 tham số)

| # | Key | Mặc định | Cơ chế tác động | Ảnh hưởng khi thay đổi đột ngột | Hiệu lực `0` |
|---:|---|---:|---|---|---|
| 1 | `BHXH_RATE` | `8 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi % trích BHXH (không sửa kỳ đã khóa và phiếu `isManualAdjusted`). | **Có** |
| 2 | `BHYT_RATE` | `1.5 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi % trích BHYT khi tính lại lương. | **Có** |
| 3 | `BHTN_RATE` | `1 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi % trích BHTN khi tính lại lương. | **Có** |
| 4 | `MAX_INSURANCE_SALARY` | `46.800.000` | Tính lại kỳ lương chưa `LOCKED` | Đổi mức trần lương đóng BHXH & BHYT. | **Không** (`> 0 ? val : 46.8M`) |
| 5 | `MAX_BHTN_SALARY` | `99.200.000` | Tính lại kỳ lương chưa `LOCKED` | Đổi mức trần lương đóng BHTN. | **Không** (`> 0 ? val : 99.2M`) |
| 6 | `OFFICIAL_INSURANCE_DELAY_MONTHS` | `3 Tháng` | Tính lại kỳ lương chưa `LOCKED` | Đổi từ `3` $\rightarrow$ `0`: mọi nhân sự chính thức đạt mốc ngày 15 bị trích BHXH ngay khi tính lại lương. | **Có** |
| 7 | `BHXH_UNPAID_ABSENT_EXEMPT_DAYS` | `14 Ngày` | Tính lại kỳ lương chưa `LOCKED` | Đổi ngưỡng ngày nghỉ không lương để miễn đóng BHXH trong tháng. | **Không** (`\|\| 14`, `Math.max(1)`) |
| 8 | `STANDARD_WORKING_DAYS` | `26 Ngày` | Tính lại kỳ lương chưa `LOCKED` | Đổi mẫu số chia đơn giá công & giờ OT. *(Lưu ý: màn hình ước tính quyết toán ở `offboarding.routes.ts` ưu tiên lịch thực tế của tháng, có thể lệch với `26` nếu sửa số này).* | **Không** (`\|\| 26`, `Math.max(1)`) |
| 9 | `DEFAULT_FIXED_ALLOWANCE` | `500.000 đ` | Tính lại kỳ lương chưa `LOCKED` + Gợi ý form HĐ mới | Đổi phụ cấp mặc định cho HĐ có `allowance = 0` khi tính lại lương (Thực tập T2+, Thử việc, Chính thức). | **Không** (`\|\| 500000`) |
| 10 | `INTERN_MONTH1_STIPEND` | `800.000 đ` | Tính lại kỳ lương chưa `LOCKED` + Gợi ý form HĐ mới | Đổi trợ cấp cơ bản cho Thực tập sinh tháng 1 khi tính lại lương. | **Không** (`\|\| 800000`) |
| 11 | `INTERN_MONTH2_3_STIPEND` | `1.500.000 đ` | Tính lại kỳ lương chưa `LOCKED` + Gợi ý form HĐ mới | Đổi trợ cấp cơ bản cho Thực tập sinh từ tháng 2 trở đi khi tính lại lương. | **Không** (`\|\| 1500000`) |
| 12 | `LATE_PENALTY_AMOUNT` | `50.000 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi đơn giá cột phạt đi muộn vượt hạn mức (Cột O — chỉ ghi nhận, không trừ vào `netSalary`). | **Có** |
| 13 | `UNION_FEE_RATE` | `100.000 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi mức trừ Quỹ Công đoàn (Cột P) cho nhân sự đã ký HĐ chính thức. | **Có** |

### 3.2. Nhóm Chấm công, Thứ 7 & OT (`ATTENDANCE` — 18/18 tham số + 4 legacy keys)

| # | Key | Mặc định | Cơ chế tác động | Ảnh hưởng khi thay đổi đột ngột | Hiệu lực `0` |
|---:|---|---:|---|---|---|
| 14 | `SATURDAY_WORK_MODE` | `ALTERNATING` | Chấm công mới + Nghỉ phép mới + Lịch tháng tính lương | Không sửa công đã chấm cũ. Đổi từ `ALTERNATING` $\rightarrow$ `NONE`/`ALL` làm đổi số ngày công khi nộp đơn nghỉ phép mới và mẫu đếm miễn BHXH 14 ngày. | Chuỗi enum |
| 15 | `SATURDAY_WORK_MULTIPLIER` | `2` | Chấm công mới + Lịch tháng | Đổi hệ số nhân công cho Thứ 7 đi làm từ lúc đổi trở đi. Nếu đặt `0`, Thứ 7 đi làm tính `0` công và đơn nghỉ phép bỏ qua Thứ 7. | **Có** (cần cẩn thận) |
| 16 | `SATURDAY_ANCHOR_DATE` | `2026-11-07` | Chấm công mới + Nghỉ phép mới + Lịch tháng | Đổi ngày mốc giữa tháng làm đảo pha Thứ 7 đi làm / Thứ 7 nghỉ của các ngày sắp tới. | Định dạng `YYYY-MM-DD` |
| 17 | `OT_RATE_NORMAL` | `150 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi hệ số tiền OT ngày thường khi chạy lại bảng lương. | **Không** (`\|\| 150`) |
| 18 | `OT_RATE_WEEKEND` | `200 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi hệ số tiền OT Thứ 7 / Chủ nhật khi chạy lại bảng lương. | **Không** (`\|\| 200`) |
| 19 | `OT_RATE_HOLIDAY` | `300 %` | Tính lại kỳ lương chưa `LOCKED` | Đổi hệ số tiền OT ngày Lễ/Tết khi chạy lại bảng lương. | **Không** (`\|\| 300`) |
| 20 | `MAX_OT_HOURS_DAY` | `4 Giờ` | Chặn lúc nộp/duyệt OT mới | Không hủy đơn OT đã duyệt; chặn đơn mới vượt trần ngày. | **Không** (`\|\| 4`) |
| 21 | `MAX_OT_HOURS_MONTH` | `40 Giờ` | Chặn lúc nộp/duyệt OT mới | Hạ thấp hơn giờ đã duyệt tháng này $\rightarrow$ khóa nộp thêm đơn OT mới trong tháng. | **Không** (`\|\| 40`) |
| 22 | `MAX_OT_HOURS_YEAR` | `200 Giờ` | Chặn lúc nộp/duyệt OT mới | Hạ thấp hơn giờ đã duyệt năm nay $\rightarrow$ khóa nộp thêm đơn OT mới trong năm. | **Không** (`\|\| 200`) |
| 23 | `LATE_GRACE_PERIOD_MINUTES` | `5 Phút` | Check-in/out/import mới | Không đổi log cũ; áp dụng cho lượt quẹt thẻ mới. | **Có** |
| 24 | `MORNING_LATE_CUTOFF_TIME` | `09:00` | Check-out/import mới | Đến sau giờ này bị hủy công sáng (`morningForfeited`). Cần đồng bộ với `Shift.startTime`. | Định dạng `HH:mm` |
| 25 | `ATTENDANCE_WORK_CALCULATION_MODE` | `PRO_RATA` | Check-out/import mới | Đổi giữa tháng từ `PRO_RATA` sang `STEP_BASED` làm nửa đầu tháng tính tỷ lệ lẻ, nửa cuối tháng tính bậc thang `1.0 / 0.5 / 0`. | Chuỗi enum |
| 26 | `STANDARD_WORK_HOURS_PER_DAY` | `8.0 Giờ` | Check-out/import mới | Mẫu số chia tỷ lệ `PRO_RATA` (`netHours / standardHours`). API chặn không cho lưu `<= 0`. | Bị chặn `<= 0` |
| 27 | `MAX_LATE_PERMISSION_PER_MONTH` | `3 Lần` | Live khi nộp/duyệt đơn muộn + Tính lại bảng lương | Đổi ngưỡng đếm `overQuotaLateCount` khi tính lại bảng lương. Lưu ý: ở `payroll.routes.ts` nhận `0`, nhưng lúc duyệt đơn (`attendance.routes.ts` L942) lại dùng `\|\| 3`! | **Bán phần** (Payroll có, Duyệt đơn không) |
| 28 | `MIN_HOURS_FULL_DAY` | `7.5 Giờ` | Check-out/import mới (`STEP_BASED`) | Ngưỡng tối thiểu đạt `1.0` công ở chế độ `STEP_BASED`. | **Có** (không nên đặt `0`) |
| 29 | `MIN_HOURS_HALF_DAY` | `3.5 Giờ` | Check-out/import mới | Ngưỡng tối thiểu đạt `0.5` công (`STEP_BASED`) và ngưỡng sàn nhận công (`PRO_RATA` / `morningForfeited`). | **Có** |
| 30 | `WFH_ALERT_THRESHOLD` | `30 %` | **Chưa kết nối logic** | Hiện chỉ lưu DB và hiển thị UI, chưa có route/Dashboard đọc. | Không tác dụng |
| 31 | `STANDARD_SHIFT_END_TIME` | `17:30` | Tính/đối soát OT từ quẹt thẻ | Không đổi đơn OT đã duyệt; đổi mốc bắt đầu tính OT ở `ot.routes.ts` (độc lập với `Shift.endTime`). | Định dạng `HH:mm` |
| *L1–L4* | `WORK_START_TIME`, `WORK_END_TIME`, `LUNCH_START_TIME`, `LUNCH_END_TIME` | *(Legacy)* | **Chấm công không đọc** | Đổi 4 key này không làm thay đổi giờ vào/ra/nghỉ trưa; chấm công đọc từ bảng `Shift`. | Không tác dụng |

### 3.3. Nhóm Hợp đồng, Phép năm & Bảo mật (`HR` — 15/15 tham số)

| # | Key | Mặc định | Cơ chế tác động | Ảnh hưởng khi thay đổi đột ngột | Hiệu lực `0` |
|---:|---|---:|---|---|---|
| 32 | `CONTRACT_EXPIRY_WARN_DAYS` | `30 Ngày` | Live trên danh sách HĐ & Dashboard | Bật/tắt cờ `isExpiringSoon` ngay khi tải trang. | Ở `contracts.routes.ts`: **Không** (`\|\| 30`); Dashboard: **Có** |
| 33 | `PROBATION_PERIOD_DAYS` | `60 Ngày` | Chặn lúc tạo HĐ `PROBATION` mới (ĐH/CĐ) | Không ảnh hưởng người đang thử việc. Lưu ý hàm hire từ Offer (`recruitment.helper.ts`) đang hardcode `60` chưa đọc key này. | **Không** (`\|\| 60`) |
| 34 | `PROBATION_PERIOD_COLLEGE` | `30 Ngày` | Chặn lúc tạo HĐ `PROBATION` mới (TC/SC) | Không ảnh hưởng người đang thử việc. | **Không** (`\|\| 30`) |
| 35 | `MAX_INTERNSHIP_DAYS` | `93 Ngày` | Chặn lúc tạo HĐ `INTERNSHIP` mới | Không ảnh hưởng thực tập sinh đang chạy. | **Không** (`\|\| 93`) |
| 36 | `MAX_DEFINITE_CONTRACTS` | `2 Lần` | Chặn lúc tạo HĐ `OFFICIAL_1Y` mới | Hạ xuống `1`: ai đã có ≥ 1 HĐ `OFFICIAL_1Y` bị buộc ký `INDEFINITE` ở lần tiếp theo. | **Không** (`\|\| 2`) |
| 37 | `ANNUAL_LEAVE_BASE` | `12 Ngày` | Tạo `LeaveBalance` mới / nâng khi nộp đơn | **Bất nhất:** Giảm số này không tự giảm `LeaveBalance.totalDays` của người đã có bản ghi; tăng lên thì chỉ nâng khi họ nộp đơn mới (`POST /leave`). | **Không** (`\|\| 12`) |
| 38 | `SENIORITY_LEAVE_STEP` | `5 Năm` | Tạo `LeaveBalance` mới / nâng khi nộp đơn | Cộng thêm 1 ngày phép mỗi N năm thâm niên; chịu cùng cơ chế bất nhất của `LeaveBalance`. | **Không** (`\|\| 5`) |
| 39 | `LEAVE_APPROVAL_THRESHOLD` | `2 Ngày` | Chặn lúc nộp đơn nghỉ mới | Đơn đã nộp trước đó không đổi luồng duyệt; đơn mới `> N` ngày bắt buộc có người bàn giao & trình TGĐ. | **Không** (`\|\| 2`) |
| 40 | `LEAVE_CALC_BASE_DATE` | `JOIN_DATE` | Tạo `LeaveBalance` mới / tính thâm niên | Chuyển `JOIN_DATE` $\leftrightarrow$ `OFFICIAL_DATE` giữa năm dễ làm lệch người đã tạo `LeaveBalance` và người chưa tạo. | Chuỗi enum |
| 41 | `LEAVE_MONTH_CUTOFF_DAY` | `15` | Tạo `LeaveBalance` mới (nhân sự vào trong năm) | Đổi mốc ngày cắt tháng đầu tiên khi vào làm. | **Không** (`\|\| 15`) |
| 42 | `MAX_CARRY_FORWARD_DAYS` | `5 Ngày` | Live trên Dashboard & kết chuyển tồn | Đổi số ngày phép tồn tối đa được bảo lưu sang năm mới. | **Không** (`\|\| 5`) |
| 43 | `CARRY_FORWARD_EXPIRY_DATE` | `03-31` | Live trên Dashboard & đối soát phép tồn | Đổi hạn chót sử dụng phép tồn năm cũ (`MM-DD`). | Định dạng `MM-DD` |
| 44 | `MIN_OFFICIAL_MONTHS_FOR_LEAVE` | `0 Tháng` | Chặn lúc xem/nộp đơn nghỉ phép mới | Tăng từ `0` $\rightarrow$ `3`: nhân sự chưa đủ 3 tháng chính thức bị chặn nộp đơn trừ phép năm mới; đơn đã duyệt trước đó giữ nguyên. | **Có** |
| 45 | `LEAVE_ACCRUAL_MODE` | `FULL_ACCUMULATED` | Tạo `LeaveBalance` mới | Áp dụng khi `MIN_OFFICIAL_MONTHS_FOR_LEAVE > 0` để tính đủ năm hay chỉ các tháng còn lại. | Chuỗi enum |
| 46 | `AUTO_LOCK_RESIGNED_ACCOUNTS` | `true` | Chạy lúc thôi việc & Cron `18:00` | Đổi sang `false` không tự mở lại tài khoản đã khóa trước đó; chỉ ngừng tự khóa tài khoản khi thôi việc về sau. | Boolean `true/false` |

### 3.4. Nhóm Tuyển dụng & Hội nhập (`RECRUITMENT` — 5/5 tham số)

| # | Key | Mặc định | Cơ chế tác động | Ảnh hưởng khi thay đổi đột ngột | Hiệu lực `0` |
|---:|---|---:|---|---|---|
| 47 | `PROBATION_SALARY_PERCENT` | `85 %` | Validate lúc gửi Offer + Tính lại bảng lương chưa `LOCKED` | Gửi Offer cho phép `>= N%`; tính lại bảng lương áp % mới cho HĐ `PROBATION`. | Gửi Offer: **Có**; Tính lương: **Không** (`\|\| 85`) |
| 48 | `INTERN_DURATION_MONTHS` | `3 Tháng` | Gợi ý form HĐ FE + Tính lại lương + Cảnh báo Dashboard | Hạ xuống `1`: thực tập sinh từ tháng 2 bị gắn nhãn `Quá 1T` (`INTERN_OVERDUE`) trên Dashboard & bảng lương. | **Không** (`\|\| 3`) |
| 49 | `PROBATION_DURATION_MONTHS` | `2 Tháng` | Chỉ gợi ý `endDate` trên form ký HĐ ở Frontend | Không ảnh hưởng người đang thử việc hay validate Backend (vẫn bị FE kẹp trần 60 ngày). | **Không** (`n > 0 ? n : 2`) |
| 50 | `OFFER_EXPIRY_DAYS` | `3 Ngày` | Khi gửi Offer mới / mở lại Pre-onboarding | Không đổi `expiresAt` của các Offer đang `PENDING`. | **Không** (`< 1` ép về `3`) |
| 51 | `ONBOARDING_CHECKLIST_DEADLINE` | `7 Ngày` | **Live** trên màn hình Onboarding & Bảng lương | Giảm số này có thể làm nhân viên `ONBOARDING` bị bật khóa chi trả `isPaymentLocked` ngay lập tức trên danh sách bảng lương. | **Không** (`\|\| 7`) |

### 3.5. Nhóm Hiệu suất & KPI (`PERFORMANCE` — 7/7 tham số)

| # | Key | Mặc định | Cơ chế tác động | Ảnh hưởng khi thay đổi đột ngột | Hiệu lực `0` |
|---:|---|---:|---|---|---|
| 52 | `KPI_RATING_A_MIN` | `90 Điểm` | Chấm điểm mới (`PUT`) + Hiển thị live (`GET`) | **Bất nhất:** Màn hình danh sách KPI đổi hạng theo ngưỡng mới, nhưng bảng lương ưu tiên lấy `finalGrade` đã lưu cứng trong DB lúc chấm! Chưa validate `A > B > C`. | **Không** (`\|\| 90`) |
| 53 | `KPI_RATING_B_MIN` | `75 Điểm` | Chấm điểm mới (`PUT`) + Hiển thị live (`GET`) | Như trên. | **Không** (`\|\| 75`) |
| 54 | `KPI_RATING_C_MIN` | `60 Điểm` | Chấm điểm mới (`PUT`) + Hiển thị live (`GET`) | Như trên. | **Không** (`\|\| 60`) |
| 55 | `KPI_BONUS_GRADE_A` | `1.000.000 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi tiền thưởng KPI Hạng A trên bảng lương chưa khóa khi tính lại. | **Có** |
| 56 | `KPI_BONUS_GRADE_B` | `500.000 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi tiền thưởng KPI Hạng B khi tính lại lương. | **Có** |
| 57 | `KPI_BONUS_GRADE_C` | `0 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi tiền thưởng KPI Hạng C khi tính lại lương. | **Có** |
| 58 | `KPI_BONUS_GRADE_D` | `0 đ` | Tính lại kỳ lương chưa `LOCKED` | Đổi tiền thưởng KPI Hạng D khi tính lại lương. | **Có** |

---

## PHẦN 4: KHUYẾN NGHỊ VẬN HÀNH & KHẮC PHỤC KỸ THUẬT

1. **Checklist an toàn cho Admin/HR trước khi sửa cấu hình:**
   - **Đổi giờ làm việc:** Phải sửa đúng bản ghi **Ca Hành chính Văn phòng** (ca `isActive = true` có chữ `"hành chính"`) trong trang Ca làm việc, **đồng thời** kiểm tra chỉnh khớp 3 tham số `MORNING_LATE_CUTOFF_TIME`, `STANDARD_SHIFT_END_TIME`, và `STANDARD_WORK_HOURS_PER_DAY` trong Tham số nghiệp vụ.
   - **Không đặt `0` cho các tham số hạn mức/trần** (`PROBATION_PERIOD_*`, `MAX_INTERNSHIP_DAYS`, `MAX_OT_HOURS_*`, `MAX_CARRY_FORWARD_DAYS`, `STANDARD_WORKING_DAYS`, `MAX_INSURANCE_SALARY`…) vì đang bị fallback `||`.
   - **Đổi tham số Lương / BHXH / KPI / Phép năm:** Chỉ thực hiện vào đầu tháng hoặc đầu năm mới trước khi chốt bảng công/lương.
2. **Các hạng mục đề xuất nâng cấp code (nếu cần hoàn thiện triệt để):**
   - Gắn `shiftId` vào `Employee` (hoặc `Department`) nếu sau này công ty áp dụng nhiều ca song song cho các bộ phận khác nhau; đồng bộ `STANDARD_SHIFT_END_TIME` và `STANDARD_WORK_HOURS_PER_DAY` với `Shift`.
   - Thay toàn bộ `Number(val) || default` bằng helper parse số giữ nguyên giá trị `0` hợp lệ, và thêm validate thứ tự `KPI_RATING_A_MIN > B_MIN > C_MIN`, `MIN_HOURS_FULL_DAY > MIN_HOURS_HALF_DAY`.
   - Gắn `requirePermission` vào các route quan trọng để Ma trận Phân quyền RBAC có hiệu lực thực thi thật ở Backend.
   - Đồng bộ `buildInitialContractEndDate` theo `PROBATION_PERIOD_DAYS` / `MAX_INTERNSHIP_DAYS`, và quyết định rõ cơ chế đồng bộ lại `LeaveBalance` / `PerformanceReview.finalGrade` khi Admin đổi chính sách giữa kỳ.
