# TỔNG HỢP BUG & KẾ HOẠCH FIX BUG TOÀN HỆ THỐNG (THAM SỐ + LOGIC NGHIỆP VỤ)

**Phạm vi tổng hợp:**
1. **Phần Tham số & Cấu hình (`BUG-PARAM-*`):** Toàn bộ phát hiện từ [`BAO_CAO_RA_SOAT_THAM_SO_VA_LOGIC_NGHIEP_VU.md`](./BAO_CAO_RA_SOAT_THAM_SO_VA_LOGIC_NGHIEP_VU.md) (58 tham số `SystemSetting` + 4 key legacy + cấu hình `Shift`, `LeavePolicy`, `RolePermission`, `KPITemplate`...).
2. **Phần Logic Nghiệp vụ Toàn hệ thống (`BUG-SYS-*`):** Toàn bộ lỗi logic, sai lệch trạng thái, vượt quy trình, race condition và sai số tính toán trên 36 file mã nguồn `hrm-backend/src/` + `prisma/schema.prisma`.

**Cách sử dụng tài liệu:** Đánh dấu `[x]` vào từng mục khi hoàn thành fix và kiểm thử xong.

---

## PHẦN 1: BẢNG TỔNG HỢP TOÀN BỘ BUG ĐÃ PHÁT HIỆN

### A. Nhóm Tham số & Cấu hình (`SystemSetting` & Bảng cấu hình — 11 mục)

| Trạng thái | Mã Bug | Mức độ | Mô tả vấn đề & Tác động | Vị trí mã nguồn |
|---|---|---|---|---|
| [x] | `BUG-PARAM-01` | **HIGH** | **Bẫy toán tử `||` không nhận giá trị `0`:** Nhiều route dùng `Number(val) \|\| default` hoặc `> 0 ? val : default`, khiến Admin nhập `0` trên UI nhưng backend vẫn chạy mặc định (`MAX_INSURANCE_SALARY`, `MAX_BHTN_SALARY`, `BHXH_UNPAID_ABSENT_EXEMPT_DAYS`, `STANDARD_WORKING_DAYS`, `DEFAULT_FIXED_ALLOWANCE`, `INTERN_MONTH1_STIPEND`, `INTERN_MONTH2_3_STIPEND`, `OT_RATE_*`, `MAX_OT_HOURS_*`, `MAX_LATE_PERMISSION_PER_MONTH` ở duyệt đơn, `CONTRACT_EXPIRY_WARN_DAYS` ở contracts, `PROBATION_PERIOD_*`, `MAX_INTERNSHIP_DAYS`, `MAX_DEFINITE_CONTRACTS`, `ANNUAL_LEAVE_BASE`, `SENIORITY_LEAVE_STEP`, `LEAVE_APPROVAL_THRESHOLD`, `LEAVE_MONTH_CUTOFF_DAY`, `MAX_CARRY_FORWARD_DAYS`, `PROBATION_SALARY_PERCENT` ở payroll, `INTERN_DURATION_MONTHS`, `PROBATION_DURATION_MONTHS`, `OFFER_EXPIRY_DAYS`, `ONBOARDING_CHECKLIST_DEADLINE`, `KPI_RATING_*_MIN`). *(Đã thêm `parseSettingNumber`, validate `> 0` cho các key bắt buộc dương ở `PUT /api/settings/bulk`, và thay `||` tại các route cốt lõi `leave`, `attendance`, `contracts`, `offer`, `candidate`.)* | `setting.routes.ts`, `leave.routes.ts:22-28`, `attendance.routes.ts:942`, `kpi.routes.ts:368-370`, `hrCompensation.ts:209-226`, `payroll.routes.ts:245-246`, `contracts.routes.ts`, `ot.routes.ts` |
| [x] | `BUG-PARAM-02` | **HIGH** | **Ca làm việc (`Shift`) dùng chung 1 ca toàn công ty:** Giữ mô hình **1 ca hành chính chung** theo quyết định, đã thêm thông báo rõ trên UI [Shifts.jsx](../hrm-frontend/src/pages/internal/attendance/Shifts.jsx) rằng các ca phụ chỉ lưu tham khảo. | `attendance.routes.ts:14-25`, `Shifts.jsx` |
| [x] | `BUG-PARAM-03` | **HIGH** | **4 điểm tách rời giữa `Shift` và `SystemSetting`:** Đã tự đồng bộ `STANDARD_SHIFT_END_TIME` & `STANDARD_WORK_HOURS_PER_DAY` khi sửa ca hành chính; sửa duyệt đơn xác nhận công đọc từ `activeShift.startTime`/`endTime` thay vì cứng `07:55`/`17:35`; sửa `ot.routes.ts` nhận đúng phút `:00`. | `attendance.routes.ts`, `ot.routes.ts:114` |
| [ ] | `BUG-PARAM-04` | **HIGH** | **Quỹ phép năm (`LeaveBalance`) chỉ tự tăng, không tự giảm:** Hạ `ANNUAL_LEAVE_BASE` hoặc tăng `MIN_OFFICIAL_MONTHS_FOR_LEAVE` / đổi `LEAVE_CALC_BASE_DATE` giữa năm làm lệch quỹ phép giữa người cũ và người mới. | `leave.routes.ts:17-99` |
| [ ] | `BUG-PARAM-05` | **HIGH** | **Xếp hạng KPI lệch giữa màn hình KPI và Bảng lương + thiếu validate ngưỡng:** `GET /api/kpi/reviews` tính hạng *live* theo `KPI_RATING_*_MIN`, còn `POST /api/payroll/generate` ưu tiên `finalGrade` lưu cứng; chưa validate `KPI_RATING_A_MIN > B_MIN > C_MIN` và `MIN_HOURS_FULL_DAY > MIN_HOURS_HALF_DAY`. | `kpi.routes.ts:368-376`, `payroll.routes.ts:1069-1078`, `setting.routes.ts` |
| [ ] | `BUG-PARAM-06` | **HIGH** | **Ma trận Phân quyền (`RolePermission`) chưa gắn vào API Backend:** `requirePermission` chỉ mới định nghĩa ở middleware; toàn bộ route chỉ check `requireRole(...)` theo tên Role, khiến bật/tắt 17 checkbox quyền trên UI không đổi quyền gọi API thật. | `auth.middleware.ts:90-105`, toàn bộ `src/routes/**/*.ts` |
| [x] | `BUG-PARAM-07` | **MEDIUM** | **Hàm khởi tạo hợp đồng khi Hire bỏ qua tham số động:** Đã truyền động `PROBATION_PERIOD_DAYS` và `MAX_INTERNSHIP_DAYS` từ `SystemSetting` vào `buildInitialContractEndDate` ở `candidate.routes.ts` và `offer.routes.ts`. | `recruitment.helper.ts:101-115`, `candidate.routes.ts`, `offer.routes.ts` |
| [ ] | `BUG-PARAM-08` | **MEDIUM** | **`INTERN_DURATION_MONTHS` đọc *live* không snapshot theo hợp đồng & `PROBATION_DURATION_MONTHS` không được BE dùng:** Hạ `INTERN_DURATION_MONTHS` làm thực tập sinh cũ nhảy nhãn `INTERN_OVERDUE` ngay lập tức; `PROBATION_DURATION_MONTHS` chỉ gợi ý FE, tách rời với `PROBATION_PERIOD_DAYS`. | `payroll.routes.ts:870`, `dashboard.routes.ts:294`, `hrCompensation.ts:185`, `ContractDetail.jsx:109-110` |
| [ ] | `BUG-PARAM-09` | **LOW** | **`LeavePolicy` (thâm niên) và `LeaveTypeConfig.defaultDays` không được hàm tính phép đọc:** Bảng cấu hình tồn tại trên UI nhưng thực tế tính theo `ANNUAL_LEAVE_BASE` + `SENIORITY_LEAVE_STEP`. | `leave.routes.ts:17-44`, `leave-config.routes.ts` |
| [ ] | `BUG-PARAM-10` | **LOW** | **Tham số/bảng tồn tại chưa nối logic:** `WFH_ALERT_THRESHOLD` (`30%`), 4 key giờ ca legacy (`WORK_START_TIME`, `WORK_END_TIME`, `LUNCH_START_TIME`, `LUNCH_END_TIME`), `Position.minSalary`/`maxSalary` (không chặn HĐ/Offer), `Allowance`, `TaxBracket`. | `setting.routes.ts`, `schema.prisma:579-592`, `position.routes.ts:341-348` |
| [x] | `BUG-PARAM-11` | **LOW** | **Sai lệch công chuẩn quyết toán:** Đã thống nhất `offboarding.routes.ts` chia theo `STANDARD_WORKING_DAYS` (`26`) và sửa đúng thứ tự 3 tham số `calculateDynamicLeaveQuota`. | `offboarding.routes.ts:226-240`, `payroll.routes.ts:1138` |

---

### B. Nhóm Logic Nghiệp vụ Toàn hệ thống (Ngoài `SystemSetting` — 55+ bug xác minh trực tiếp)

#### B1. Tiền lương, Bảo hiểm, KPI & Báo cáo (`Payroll, KPI, Reports, Dashboard`)

| Trạng thái | Mã Bug | Mức độ | Mô tả vấn đề & Hậu quả | Vị trí mã nguồn |
|---|---|---|---|---|
| [x] | `BUG-SYS-PAY-01` | **CRITICAL** | **Xóa sạch phiếu lương người nghỉ việc tháng sau:** Chạy `POST /api/payroll/generate` cho tháng `N` vào đầu tháng `N+1` sau khi nhân viên nghỉ việc ở tháng `N+1` sẽ lọc mất họ (`resignationDate <= endDate`) và xóa luôn phiếu lương DRAFT tháng `N`. *(Đã sửa thành `resignationDate: { gte: startDate }`.)* | `payroll.routes.ts` |
| [x] | `BUG-SYS-PAY-02` | **CRITICAL** | **Thưởng KPI chu kỳ Quý/Năm bị trả lặp lại MỖI THÁNG:** *(Đã kiểm tra `kpiReviewId`/`kpiReviewCycleId` trong `LLA_META` các kỳ khác để chỉ trả thưởng 1 lần/chu kỳ & đổi `orderBy: { createdAt: 'desc' }`.)* | `payroll.routes.ts` |
| [x] | `BUG-SYS-PAY-03` | **CRITICAL** | **Gia hạn hợp đồng chính thức sau ngày 15 bị mất sạch BHXH (`0 đ`):** *(Đã sửa kiểm tra quy tắc ngày 15 trên HĐ chính thức đầu tiên trong chuỗi.)* | `hrCompensation.ts` |
| [x] | `BUG-SYS-PAY-04` | **CRITICAL** | **Sửa `Contract.baseSalary` trực tiếp bị Bảng lương bỏ qua vĩnh viễn nếu từng có `ContractAppendix`:** *(Đã lọc `changeType === 'SALARY_ADJUSTMENT'` trong `resolveSalaryFromAppendices` & để `newSalary: null` cho `POSITION_CHANGE` ở `employee`/`decision`.)* | `hrCompensation.ts`, `decision.routes.ts`, `employee.routes.ts` |
| [ ] | `BUG-SYS-PAY-05` | **HIGH** | **`leaveSettlementPay` sai 3 điểm & lệch với màn hình Offboarding:** (1) `PENDING` `TERMINATION` đã kích hoạt trả tiền phép tồn; (2) trả đủ 12 ngày cả năm không chia tỷ lệ tháng nghỉ; (3) trả luôn phép tồn đã hết hạn sau `31/03`; (4) Offboarding truyền thiếu tham số thứ 3 vào `calculateDynamicLeaveQuota` và chia sai mẫu số. | `payroll.routes.ts:1120-1140`, `offboarding.routes.ts:226-246` |
| [x] | `BUG-SYS-PAY-06` | **HIGH** | **Chỉnh tay phiếu lương (`lla-adjust`) rồi chạy lại lương làm hỏng nhất quán `LLA_META`:** *(Đã đồng bộ `appliedMonthSalary`, xóa `splitSegments` cũ khi sửa tay, và giữ nguyên metadata trên phiếu `isManualAdjusted`.)* | `payroll.routes.ts` |
| [x] | `BUG-SYS-PAY-07` | **HIGH** | **OT Thứ 7 đi làm tính nhầm 200%:** *(Đã dùng `monthSchedule.workingSaturdays` để T7 đi làm tính hệ số thường 150%.)* | `payroll.routes.ts` |
| [x] | `BUG-SYS-PAY-08` | **HIGH** | **`toggle-lock` & `DELETE /periods/:id` race với `generate` và cho phép mở khóa/xóa kỳ lịch sử:** *(Đã chặn theo `generatingPeriods`, cấm lock kỳ 0 phiếu lương, và chỉ `ADMIN`/`SUPER_ADMIN` được mở khóa `LOCKED`.)* | `payroll.routes.ts` |
| [x] | `BUG-SYS-PAY-09` | **MEDIUM** | **Phân bổ `splitSegments` sai & `standardWorkingDays` bị ghi đè:** *(Đã phân bổ phụ cấp theo tỷ lệ chặng, chuyển phần dư khấu trừ sang đoạn sau, và giữ nguyên `standardWorkingDays` của kỳ `LOCKED`.)* | `payroll.routes.ts` |
| [ ] | `BUG-SYS-KPI-01` | **HIGH** | **Không enforce tổng trọng số KPI = 100% & cho phép chuyển KPI vào kỳ đã `COMPLETED`:** Có thể giao 20% hoặc 300% trọng số; `PUT /kpi/:id` không check trạng thái chu kỳ đích; không chặn giao KPI vào chu kỳ đã đóng. | `kpi.routes.ts:799-883, 929-1193` |
| [ ] | `BUG-SYS-KPI-02` | **HIGH** | **`KPI.status` không bao giờ là `COMPLETED` & `GET /employee/:id` trộn các chu kỳ:** Báo cáo `kpiCompletionRate` luôn `0%`; xem KPI nhân viên bị cộng dồn trọng số nhiều kỳ (`200%+`); nhân viên `0` KPI được chấm mặc định `80đ` (Hạng B + thưởng `500k`). | `kpi.routes.ts:150-207, 323-389`, `report.routes.ts:560-600` |
| [ ] | `BUG-SYS-RPT-01` | **HIGH** | **Sai lệch số liệu Dashboard & Report:** (1) `expiringLeaveDays` luôn = `0` suốt tháng 3; (2) mở `/api/contracts` làm biến mất cảnh báo quá hạn trên Dashboard; (3) `report` đếm gộp task `OFFBOARDING_*` vào onboarding; (4) `totalOtHours` trả `0` khi `actualHours = 0`; (5) Dashboard cộng đúp 2 HĐ `ACTIVE`, chia sai `YEAR`, sai `activeEmployees \|\| totalEmployees`. | `dashboard.routes.ts:69-96, 195-282, 446-536`, `report.routes.ts:48-139, 370-621`, `hrAnalytics.ts:119-146` |

#### B2. Chấm công, Nghỉ phép, OT & Ngày lễ (`Attendance, Leave, OT, Holiday`)

| Trạng thái | Mã Bug | Mức độ | Mô tả vấn đề & Hậu quả | Vị trí mã nguồn |
|---|---|---|---|---|
| [x] | `BUG-SYS-ATT-01` | **CRITICAL** | **`POST /api/attendance/manual` lệch +7 giờ trên server UTC (Render) & nhiều lỗi gán công:** *(Đã dùng `parseVnDateTime()`, validate `checkOut > checkIn`, mặc định `ABSENT = 0`, giữ giờ ở `ON_LEAVE_HALF`, chặn `RESIGNED`.)* | `attendance.routes.ts` |
| [x] | `BUG-SYS-ATT-02` | **CRITICAL** | **`POST /api/attendance/import-logs` cộng dồn công, bỏ qua T7 nửa ngày & xóa đơn giải trình:** *(Đã check trước `Holiday`, `AttendanceAdjustment` APPROVED, `LeaveRequest` APPROVED cả/nửa ngày, `skipMorningCutoff`, chặn ngày tương lai & không +24h khi không phải ca đêm.)* | `attendance.routes.ts` |
| [ ] | `BUG-SYS-ATT-03` | **CRITICAL** | **Thiếu Unique DB & Race Condition ở Chấm công, Phép, OT:** `Attendance` thiếu `@@unique([employeeId, date])` (tạo 2 dòng = nhân đôi lương ngày), `LeaveBalance` thiếu `@@unique([employeeId, year])`, `Holiday.date` thiếu `@unique`; check trùng phép, trừ/hoàn `usedDays`, và trần OT `4h/40h/200h` chạy ngoài transaction. | `schema.prisma:411-463`, `leave.routes.ts:495-604, 713-721`, `ot.routes.ts:850-1065`, `holiday.routes.ts:47-56` |
| [ ] | `BUG-SYS-LEV-01` | **CRITICAL** | **Sửa `Holiday` hoặc `LeaveTypeConfig` giữa chừng làm rò rỉ / hoàn lố `LeaveBalance.usedDays`:** `LeaveRequest` không snapshot `deductedDays`, `deductAnnualLeave`, `paidBy`. Sửa ngày lễ hoặc loại phép trong lúc đơn `PENDING`/`APPROVED` khiến khi từ chối/hủy/thu hồi sẽ hoàn sai số ngày phép hoặc bỏ sót công cần trừ. | `leave.routes.ts:506-605, 700-755, 871-891`, `schema.prisma:476-493`, `holiday.routes.ts`, `leave-config.routes.ts` |
| [x] | `BUG-SYS-LEV-02` | **CRITICAL** | **Thu hồi 1 đơn nửa ngày xóa sạch bản ghi công của đơn nửa ngày còn lại:** *(Đã kiểm tra các đơn `APPROVED` khác cùng ngày trước khi xóa/reset `Attendance`.)* | `leave.routes.ts` |
| [x] | `BUG-SYS-OT-01` | **CRITICAL** | **Duyệt OT (`PUT /api/ot/:id/status`) không chặn OT tương lai / không check-out / `actualHours > requestHours`:** *(Đã chặn `PENDING_TIME`, `NO_CHECKOUT`, `ZERO_OT`, `actualHours > requestHours` và trùng phép cả ngày.)* | `ot.routes.ts` |
| [ ] | `BUG-SYS-OT-02` | **HIGH** | **Bug phút `:00` (`endM \|\| 30`), đếm đúp OT cùng ngày & race `DELETE /api/ot/:id`:** Đặt `STANDARD_SHIFT_END_TIME = "17:00"` bị ép thành `"17:30"` mất 0.5h OT; 2 đơn OT cùng ngày đếm trùng 1 khoảng `stayHours`; `DELETE /api/ot/:id` xóa được đơn đã `APPROVED` khi race; nộp OT trước rồi nộp phép sau nhận cả 2 tiền trong cùng 1 ngày. | `ot.routes.ts:115, 100-206, 824-834, 1091-1111`, `leave.routes.ts:426-646` |
| [ ] | `BUG-SYS-ATT-04` | **HIGH** | **Check-in/out vượt kỳ `LOCKED` & ghi đè ngày lễ:** `handleCheckIn`/`handleCheckOut` không gọi `isPayrollPeriodLocked`; check-in ngày lễ ghi đè `HOLIDAY`; 2 đơn nửa ngày không lương bị `findFirst` hiểu nhầm thành nửa ngày phép. | `attendance.routes.ts:435-658` |
| [ ] | `BUG-SYS-ATT-05` | **HIGH** | **Lỗi duyệt đơn giải trình (`PUT /adjustments/:id/status`):** Ngày Chủ nhật/T7 nghỉ bị ép `1.0` công (`adjDayMult \|\| 1.0`); đơn về sớm/nghỉ không lương bị nâng thành `1.0` công; query `'đi muộn'` phân biệt hoa thường nên `"Đi muộn"` vượt hạn mức 3 lần; vượt hạn mức vẫn được cấp `1.0` công và bỏ sót lưu `checkIn`. | `attendance.routes.ts:858-879, 962-963, 983-1068` |
| [ ] | `BUG-SYS-ATT-06` | **HIGH** | **Phân quyền phạm vi & duyệt vượt cấp:** `MANAGER` duyệt/xem/thu hồi được đơn của **phòng ban khác** và tự duyệt đơn phép `> 2` ngày (vượt mặt BGĐ); `MANAGER` được `import-logs` toàn công ty; `HR_STAFF` tự sửa công chính mình qua `/manual`; `EMPLOYEE` có `employeeId = null` xem được OT cả công ty. | `attendance.routes.ts:41, 86, 794, 827, 909, 1089, 1505`, `leave.routes.ts:327-683`, `ot.routes.ts:628-1085` |
| [ ] | `BUG-SYS-ATT-07` | **HIGH** | **Xóa `Holiday`, `LeaveTypeConfig`, `carryForward`, `daily-sweep` & `sync-month`:** Xóa ngày lễ không xóa `Attendance` `HOLIDAY` đã sinh; `PUT /leave-config/types/:id` cho đổi mã `ANNUAL` và tạo cặp `paid: false, paidBy: 'COMPANY'`; `leave.routes.ts` bỏ qua `carryForwardDays/Used`; `daily-sweep` & `sync-month` tạo công cho ngày tương lai và trước `joinDate`. | `holiday.routes.ts:73-101`, `leave-config.routes.ts:190-305`, `leave.routes.ts:592-603`, `attendance.routes.ts:1226-1482` |
| [ ] | `BUG-SYS-DATE-01` | **MEDIUM** | **Edge cases về Ngày & Múi giờ + Validate nhỏ:** `parseCalendarDateToUtc` với chuỗi ISO UTC nửa đêm VN bị lùi 1 ngày; `toVnMiddayDate` lệch ngày trên server `< UTC-5`; `POST/PUT /shifts` không validate định dạng `HH:mm` và `workHours > 0`; `GET /ot/employee/:id` cộng cả đơn `REJECTED`. | `date.ts:30-85`, `attendance.routes.ts:703-767`, `ot.routes.ts:738-743`, `leave.routes.ts:194-213, 473-551` |

#### B3. Nhân sự, Hợp đồng, Onboarding, Offboarding & Quyết định (`HR Core & Lifecycle`)

| Trạng thái | Mã Bug | Mức độ | Mô tả vấn đề & Hậu quả | Vị trí mã nguồn |
|---|---|---|---|---|
| [x] | `BUG-SYS-EMP-01` | **CRITICAL** | **Sửa trực tiếp `Employee.status` trên `PUT /api/employees/:id`:** *(Đã chặn đổi trực tiếp sang/từ `RESIGNED` trên `PUT /:id`.)* | `employee.routes.ts` |
| [x] | `BUG-SYS-CON-01` | **CRITICAL** | **Tạo được 2+ hợp đồng `ACTIVE` cùng lúc & nâng trạng thái trước `startDate`:** *(Đã chỉ nâng `Employee.status` khi `contractStart <= now` và tự đóng HĐ `ACTIVE` khác khi kích hoạt lại qua `PATCH /:id`.)* | `contracts.routes.ts` |
| [x] | `BUG-SYS-CON-02` | **CRITICAL** | **`PATCH /api/contracts/:id` & `DELETE /api/contracts/:id` sửa/xóa dữ liệu kỳ `LOCKED`:** *(Đã chặn sửa/xóa khi chạm kỳ `LOCKED`, check `payslipCount` trên mọi trạng thái, validate âm/NaN.)* | `contracts.routes.ts` |
| [x] | `BUG-SYS-ONB-01` | **CRITICAL** | **`POST /api/onboarding/bod-override` sửa kỳ `LOCKED` & vô hiệu hóa VĨNH VIỄN khóa chi trả tương lai:** *(Đã bỏ qua kỳ `LOCKED`, xóa `PAYMENT_HOLD` cũ, và ưu tiên `holdDetail` trước `bodOverride` khi không còn `ONBOARDING`.)* | `onboarding.routes.ts`, `payroll.routes.ts` |
| [x] | `BUG-SYS-OFF-01` | **CRITICAL** | **`IT_SUPPORT` có toàn quyền Onboarding/Offboarding (`allowIncomplete: true`):** *(Đã loại `IT_SUPPORT` khỏi `onboarding/complete`, `request-revision`, `offboarding/initiate`, `offboarding/finalize`, và giới hạn chỉ toggle `OFFBOARDING_IT`.)* | `onboarding.routes.ts`, `offboarding.routes.ts` |
| [x] | `BUG-SYS-OFF-02` | **CRITICAL** | **`POST /api/offboarding/finalize` có race condition, làm ngược ngày HĐ & bị `applyDueDecisions()` hồi sinh:** *(Đã check `BM-02`/checklist trong `$transaction`, guard nguyên tử `status: { not: 'RESIGNED' }`, chặn `endDate < startDate`, tự hủy `Decision` chưa áp dụng, và bỏ qua `RESIGNED` trong `applyDueDecisions`.)* | `offboarding.routes.ts`, `decision.routes.ts` |
| [ ] | `BUG-SYS-DEC-01` | **HIGH** | **Các lỗi logic `Decision`:** Không check `LOCKED` payroll period; `applyDueDecisions()` vượt `Department.quota` và ghi đè lương hợp đồng mới hơn; `PUT /:id/revoke` xóa trắng `resignationDate` ngay cả khi còn đơn sa thải/thôi việc khác; `PUT /:id` nhận `newSalary` âm/`NaN` & không chặn `RESIGNED`; `PUT /:id/approve` không atomic. | `decision.routes.ts:7-32, 47-156, 233-824, 917-941` |
| [ ] | `BUG-SYS-EMP-02` | **HIGH** | **Lỗi cập nhật `Employee`, `Department`, `Position`:** `PUT /employees/:id` & `bulk-import` vượt `quota` và gán vào phòng/chức vụ `INACTIVE`; `managerId` cho phép tự quản lý/tạo vòng lặp/gán người `RESIGNED`; `parseOptDate` biến ngày lỗi thành `null`; `transfer` bỏ qua `newSalary` âm thầm khi thiếu HĐ `ACTIVE` và không cập nhật `insuranceSalary`; `terminate` cho phép chạy 2 lần; `contracts` `FAILED` chấm dứt được cả HĐ `INDEFINITE`; `PUT /departments` tắt `INACTIVE` phòng ban đang có người/tin tuyển dụng; đổi `Position.departmentId` làm lệch phòng ban; `ONB/OFF task/toggle` cho phép tiêm chéo category làm khóa lương người đang làm; không có API hủy Offboarding. | `employee.routes.ts`, `contracts.routes.ts:82-145`, `department.routes.ts`, `position.routes.ts`, `onboarding.routes.ts`, `offboarding.routes.ts` |
| [ ] | `BUG-SYS-EMP-03` | **MEDIUM** | **Auto-expire HĐ trong `GET`, `DELETE /employees` thiếu 5 FK, ESS Relatives, `DELETE dept/pos`:** `GET /contracts` chốt `EXPIRED` từ `07:00` sáng VN ngày hết hạn; `DELETE /employees/:id` crash 500 vì thiếu check `LeaveBalance/Decision/KPI/Review/Adjustment`; nhân viên tự thêm người phụ thuộc thuế không qua HR duyệt; `DELETE dept/pos` sót `oldDepartmentId`/`oldPositionId`. | `contracts.routes.ts:17-27`, `employee.routes.ts:480-566, 734-829, 959-998, 1280-1367`, `department.routes.ts:452-462`, `position.routes.ts:422-450` |

#### B4. Tuyển dụng, Tài sản & Bảo mật/Cron (`Recruitment, Assets, Auth, Cron`)

| Trạng thái | Mã Bug | Mức độ | Mô tả vấn đề & Hậu quả | Vị trí mã nguồn |
|---|---|---|---|---|
| [x] | `BUG-SYS-REC-01` | **CRITICAL** | **Ứng viên đã `HIRED` vẫn từ chối được Offer, lật `Candidate.status` về `REJECTED`:** *(Đã chặn `offer.status === 'ACCEPTED'` và `candidate.status === 'HIRED'`.)* | `candidate-auth.routes.ts` |
| [x] | `BUG-SYS-REC-02` | **CRITICAL** | **`PUT /api/candidates/:id` re-provision trùng Employee/Contract/Account & `offers/accept` vượt quy trình:** *(Đã chặn chạy lại khi đã `HIRED`, bắt buộc Offer `ACCEPTED` + CCCD 12 số + định biên + `baseSalary > 0`.)* | `candidate.routes.ts`, `offer.routes.ts` |
| [x] | `BUG-SYS-ASS-01` | **CRITICAL** | **Trả tài sản `DAMAGED` / Trả Combo ghi đè thiết bị đang gán cho người khác:** *(Đã chặn trả lại `DAMAGED`/`LOST` & chỉ thu hồi thiết bị con còn `ACTIVE` đúng nhân viên đó.)* | `asset.routes.ts`, `offboarding.routes.ts` |
| [x] | `BUG-SYS-ASS-02` | **CRITICAL** | **Combo mồ côi (`assetId: null, status: ACTIVE`) khóa chết `BM-02` Offboarding:** *(Đã tự đóng phiếu Combo cha khi trả lẻ đủ thiết bị con.)* | `asset.routes.ts` |
| [x] | `BUG-SYS-ASS-03` | **HIGH** | **`batch-return` đóng non Combo & nhân bội tiền đền bù; `DELETE /assets/:id` xóa đồ đang gán:** *(Đã đổi sang `every()`, chỉ ghi `compensationAmount` 1 lần, chặn xóa mềm khi `status === 'ASSIGNED'`.)* | `asset.routes.ts` |
| [ ] | `BUG-SYS-REC-03` | **HIGH** | **Các lỗi Tuyển dụng khác:** Race condition slot cuối (`assertJobHasOpenSlots` không lock row & bỏ qua `JobPosting.status`); từ chối trên Kanban/No-show không hủy `JobOffer`; chuyển `jobPostingId` trên ứng viên `HIRED`; `PUT /job-postings/:id` chặn đóng (`CLOSED`) tin khi phòng vượt định biên, hạ `amount = hiredCount` vẫn giữ `PUBLISHED`, viết sai chữ hoa/thường `status`; `interview` cho `INTERVIEWER` quyền xóa/sửa rộng và chuyển trạng thái tự do. | `recruitment.helper.ts:18-43`, `candidate.routes.ts:454-464`, `interview.routes.ts:11, 191-469`, `job-posting.routes.ts:226-340`, `candidate-auth.routes.ts:329-352, 523-559, 818-881` |
| [ ] | `BUG-SYS-AUTH-01` | **HIGH** | **Lỗ hổng Auth & Cron `18:00`:** `mustChangePassword` không bị chặn ở API & đổi/reset mật khẩu không thu hồi JWT cũ; nhân viên `RESIGNED` vẫn login nếu `isActive = true`; cron `18:00` gán `lastCutoffRunDate` trước khi chạy nên lỗi DB 1 lần là mất cả ngày; thiếu cron tự hết hạn Offer/Interview; sai lệch múi giờ UTC `00:00Z` (`07:00 VN`) khi chốt nghỉ việc. | `auth.middleware.ts:39-68`, `auth.routes.ts:27-59, 112-274`, `index.ts:59-90`, `offboarding.routes.ts:64-107`, `candidate-auth.routes.ts:123-144` |

---

## PHẦN 2: KẾ HOẠCH FIX BUG CHI TIẾT (5 PHASE)

### Phase 1: P0 — Vá khẩn cấp các lỗi sai tiền lương, bảo hiểm, quyền hạn & phá vỡ dữ liệu (Ưu tiên cao nhất)
*Mục tiêu: Đảm bảo tính lương/BHXH đúng, ngăn thao tác sai làm hỏng kỳ đã khóa, đóng các lỗ hổng phân quyền & tài sản nguy hiểm.*

- [ ] **1.1. Sửa tính lương & BHXH (`payroll.routes.ts`, `hrCompensation.ts`):**
  - Đổi điều kiện lọc nhân sự nghỉ việc ở `POST /generate` thành `resignationDate: { gte: startDate }` (không chặn `lte: endDate`) để không xóa phiếu lương tháng `N` của người nghỉ tháng `N+1`.
  - Theo dõi chu kỳ đã trả thưởng KPI (hoặc kiểm tra chỉ trả thưởng 1 lần theo `reviewCycleId`/`PerformanceReview.id` chưa chi ở các kỳ trước, kể cả kỳ `LOCKED`) và đổi `orderBy: { createdAt: 'desc' }`.
  - Sửa `computeMonthlySplitCompensation` kiểm tra quy tắc ngày 15 trên **hợp đồng chính thức đầu tiên trong chuỗi liên tục** (không kiểm tra trên hợp đồng gia hạn cuối cùng).
  - Trong `resolveSalaryFromAppendices`, chỉ lấy phụ lục có `changeType === 'SALARY_ADJUSTMENT'` (hoặc cho `PATCH /contracts/:id` cập nhật/đồng bộ khi chưa có phụ lục tăng lương mới hơn; `transfer` chỉ lưu `newSalary` vào phụ lục khi thực sự đổi lương).
  - Sửa `PUT /payslip/:id/lla-adjust` và đoạn `preserveManual` trong `POST /generate` để đồng bộ `appliedMonthSalary`, xóa/cập nhật `splitSegments` hợp lệ, và không ghi đè metadata mâu thuẫn lên phiếu chỉnh tay; sửa OT T7 đi làm về đúng hệ số thường `150%`.
- [ ] **1.2. Chặn sửa/xóa chui & bảo vệ kỳ `LOCKED` (`employee`, `contracts`, `onboarding`, `offboarding`, `payroll`):**
  - Chặn `PUT /api/employees/:id` sửa trực tiếp `status` sang `RESIGNED` hoặc hồi phục từ `RESIGNED` (bắt buộc qua quy trình Offboarding/Terminate); chặn tạo 2 hợp đồng `ACTIVE` cùng lúc (chỉ để 1 `ACTIVE`, HĐ tương lai dùng `PENDING`/`UPCOMING` hoặc cập nhật khi đến `startDate`); không nâng `Employee.status` trước `startDate`.
  - Chặn `PATCH /api/contracts/:id` và `DELETE /api/contracts/:id` khi hợp đồng chạm kỳ lương `LOCKED`; `DELETE` kiểm tra `payslipCount` trên mọi trạng thái (không chỉ `ACTIVE`); áp dụng validate BLLĐ 2019 cho cả `PATCH` và `bulk-import`.
  - Loại bỏ `IT_SUPPORT` khỏi quyền chốt `onboarding/complete`, `request-revision`, `offboarding/initiate`, `offboarding/finalize` (chỉ giữ quyền thao tác task IT & thu hồi/cấp phát tài sản).
  - Sửa `POST /api/onboarding/bod-override`: chỉ tác động kỳ chưa `LOCKED`, xóa `PAYMENT_HOLD` cũ thay vì để song song, và gắn `AuditLog` / cờ override theo **từng kỳ hoặc thời hạn Onboarding** để không vô hiệu hóa vĩnh viễn khóa thủ công về sau.
  - Sửa `POST /api/offboarding/finalize`: đưa kiểm tra tài sản & checklist vào trong `$transaction`, thêm điều kiện cập nhật nguyên tử `status: { not: 'RESIGNED' }`, không set `endDate < startDate` cho HĐ tương lai, và tự động hủy/đóng các `Decision` `PENDING`/`APPROVED` (`appliedAt: null`) khi nhân sự thôi việc.
- [ ] **1.3. Vá múi giờ & tính công chấm công (`attendance.routes.ts`):**
  - Sửa `POST /api/attendance/manual` dùng `parseVnDateTime()` thay `new Date()`, mặc định `ABSENT` = `0` công, validate `checkOut > checkIn`, không xóa giờ quẹt thẻ ở `ON_LEAVE_HALF`, chặn sửa cho `RESIGNED`.
  - Sửa `POST /api/attendance/import-logs`: không cộng dồn công nửa ngày khi re-import lại file cũ, xử lý đúng T7 nghỉ nửa ngày (`dayMult = 2`), không ghi đè nghỉ không lương cả ngày, kiểm tra `skipMorningCutoff` với nghỉ sáng, và không xóa kết quả đơn giải trình đã duyệt (`AttendanceAdjustment`).
- [ ] **1.4. Vá Tuyển dụng & Tài sản (`candidate-auth`, `candidate`, `offer`, `asset`):**
  - Chặn `POST /candidate-auth/offers/:id/reject` khi `offer.status === 'ACCEPTED'` hoặc `candidate.status === 'HIRED'`.
  - Sửa `PUT /api/candidates/:id`: chặn hoàn toàn chạy lại luồng tuyển dụng khi `candidate.status === 'HIRED'`, ép kiểm tra Offer `ACCEPTED` + CCCD 12 số + định biên; siết `POST /api/offers/accept` kiểm tra đúng stage `OFFERING`, Offer `ACCEPTED` chưa hết hạn, lương `> 0`, và định biên phòng ban.
  - Sửa `asset.routes.ts`: chặn trả lại phiếu `DAMAGED`, xác nhận từng thiết bị con trong Combo còn đang gán đúng cho `assignment.employeeId` trước khi chuyển trạng thái về `AVAILABLE`; tự động đóng phiếu Combo cha (`assetId: null`) khi tất cả thiết bị con đã trả/hủy; sửa `batch-return` dùng `every()` và chỉ ghi `compensationAmount` 1 lần (không nhân bội).

---

### Phase 2: P1 — Chuẩn hóa toàn bộ Tham số động (`SystemSetting`) & Cấu hình liên quan
*Mục tiêu: Khắc phục triệt để 11 mục của Phần A để Admin đổi tham số trên UI không gặp bẫy ngầm.*

- [ ] **2.1. Loại bỏ toàn bộ bẫy `|| 0` và chuẩn hóa helper đọc/validate tham số:**
  - Tạo helper dùng chung `parseSettingNumber(val, defaultVal, { min?: number })` phân biệt rõ `undefined / null / '' / NaN` với số `0` hợp lệ; thay thế toàn bộ `Number(val) || default` ở `leave.routes.ts`, `attendance.routes.ts`, `kpi.routes.ts`, `hrCompensation.ts`, `payroll.routes.ts`, `ot.routes.ts`, `contracts.routes.ts`.
  - Ở `PUT /api/settings` (`setting.routes.ts`): bổ sung validate thứ tự `KPI_RATING_A_MIN > KPI_RATING_B_MIN > KPI_RATING_C_MIN`, `MIN_HOURS_FULL_DAY > MIN_HOURS_HALF_DAY`, chặn giá trị `<= 0` cho các tham số bắt buộc dương (`STANDARD_WORKING_DAYS`, `MAX_INSURANCE_SALARY`, `MAX_BHTN_SALARY`, `STANDARD_WORK_HOURS_PER_DAY`, `OFFER_EXPIRY_DAYS`...).
- [ ] **2.2. Đồng bộ `Shift`, `SystemSetting` & `buildInitialContractEndDate` (Theo mô hình 1 ca hành chính & 1 role `ADMIN`):**
  - Giữ mô hình **1 ca hành chính chung toàn công ty**: khi sửa Ca hành chính, tự đồng bộ sang `STANDARD_SHIFT_END_TIME`, `STANDARD_WORK_HOURS_PER_DAY` (và cảnh báo/gợi ý khớp `MORNING_LATE_CUTOFF_TIME`); trên UI `Shifts.jsx` hiển thị lưu ý các ca phụ hiện chưa áp dụng.
  - Sửa duyệt đơn xác nhận công (`07:55`/`17:35`) đọc từ `activeShift.startTime` / `activeShift.endTime`.
  - Sửa `ot.routes.ts` đọc `endM` đúng khi phút là `:00` (bỏ `endM || 30`) và ưu tiên đọc giờ tan ca từ `Shift.endTime`.
  - Sửa `buildInitialContractEndDate` (`recruitment.helper.ts`) đọc `PROBATION_PERIOD_DAYS` và `MAX_INTERNSHIP_DAYS` từ `SystemSetting`.
  - Đồng bộ ngưỡng/hạng KPI: thống nhất `GET /api/kpi/reviews` và `POST /api/payroll/generate`, sửa lỗi `0 KPI` tự nhận 80đ, và bắt buộc tổng trọng số KPI = `100%`.
  - Phân quyền (`BUG-PARAM-06`): Giữ nguyên hành vi toàn quyền của role `ADMIN` (do Cổng Admin hiện chỉ vận hành với 1 role `ADMIN` và chưa có UI ma trận phân quyền), ghi nhận `RolePermission` là lớp dự phòng Backend.
- [ ] **2.3. Đồng bộ Quỹ phép năm, Thực tập/Thử việc, `LeavePolicy` & Công chuẩn quyết toán (`BUG-PARAM-04, 08, 09, 11`):**
  - `LeaveBalance` (`BUG-PARAM-04`): Khi đổi `ANNUAL_LEAVE_BASE`, `SENIORITY_LEAVE_STEP`, `MIN_OFFICIAL_MONTHS_FOR_LEAVE`, hoặc `LEAVE_CALC_BASE_DATE`, bổ sung API/tác vụ đồng bộ lại `LeaveBalance.totalDays` năm hiện tại (tăng hoặc giảm tương ứng, kẹp tối thiểu `>= usedDays` đã dùng).
  - `INTERN_DURATION_MONTHS` & `PROBATION_DURATION_MONTHS` (`BUG-PARAM-08`): Snapshot thời hạn thực tập lúc tạo hợp đồng `INTERNSHIP` để đổi tham số giữa chừng không làm thực tập sinh cũ nhảy nhãn `INTERN_OVERDUE`; đồng bộ/cảnh báo khi `PROBATION_DURATION_MONTHS` lệch `PROBATION_PERIOD_DAYS`.
  - `LeavePolicy` & `LeaveTypeConfig.defaultDays` (`BUG-PARAM-09`): Nối bảng `LeavePolicy` vào `calculateDynamicLeaveQuota()` hoặc đánh dấu/ẩn trên UI nếu chỉ dùng `SENIORITY_LEAVE_STEP`.
  - Công chuẩn quyết toán (`BUG-PARAM-11`): Thống nhất `offboarding.routes.ts` chia theo `STANDARD_WORKING_DAYS` (`26`) khớp với `payroll.routes.ts`.
- [ ] **2.4. Xử lý các tham số/bảng tồn tại nhưng chưa nối logic (`BUG-PARAM-10`):**
  - Nối `WFH_ALERT_THRESHOLD` vào cảnh báo trên Dashboard/Leave (hoặc ẩn nếu chưa dùng).
  - Ẩn/dọn 4 key giờ ca legacy (`WORK_START_TIME`, `WORK_END_TIME`, `LUNCH_START_TIME`, `LUNCH_END_TIME`) để Admin không chỉnh nhầm thay cho `Shift`.
  - Thêm cảnh báo mềm khi Offer/HĐ nằm ngoài dải `Position.minSalary`–`maxSalary`; ghi chú rõ `Allowance` và `TaxBracket` là bảng dự phòng chưa kích hoạt.

---

### Phase 3: P1 — Toàn vẹn Nghỉ phép, OT, Ngày lễ, Quyết định & Phân quyền phạm vi
*Mục tiêu: Ngăn dữ liệu lệch dần khi Admin/HR/Quản lý sửa đổi hoặc thu hồi dữ liệu vận hành hàng ngày.*

- [ ] **3.1. Nghỉ phép, Ngày lễ & Loại phép (`leave`, `holiday`, `leave-config`):**
  - Thêm trường snapshot trên `LeaveRequest` (`deductedDays`, `deductAnnualLeave`, `paidBy`) để từ chối/hủy/thu hồi luôn hoàn trả đúng số ngày đã trừ, không bị lệch khi sửa `Holiday` hoặc `LeaveTypeConfig`.
  - Sửa thu hồi 1 đơn phép nửa ngày: kiểm tra xem cùng ngày còn đơn `APPROVED` khác hoặc giờ quẹt thẻ thực tế hay không trước khi xóa/reset `Attendance`.
  - Tích hợp `carryForwardDays` / `carryForwardUsed` vào quy trình nộp/hủy/thu hồi phép năm (`leave.routes.ts`); sửa `leaveSettlementPay` theo đúng tỷ lệ tháng làm việc thực tế + kiểm tra hạn `CARRY_FORWARD_EXPIRY_DATE` + đồng nhất công thức giữa `payroll` và `offboarding`.
  - Chặn đổi mã hệ thống (`ANNUAL`...) trên `LeaveTypeConfig`, validate `paid` khớp `paidBy`, xử lý dọn `Attendance` `HOLIDAY` khi `DELETE /api/holidays/:id` ở kỳ chưa `LOCKED`.
- [ ] **3.2. OT & Giải trình & Phân quyền phạm vi (`ot`, `attendance`, `leave`):**
  - `PUT /api/ot/:id/status`: chặn duyệt OT ngày tương lai / không có check-out / `ZERO_OT` (hoặc yêu cầu xác nhận hợp lệ có lý do) và chặn `actualHours > requestHours`; tính `stayHours` trừ đi các đơn OT đã duyệt cùng ngày; dùng `deleteMany({ where: { id, status: 'PENDING' } })` cho `DELETE /api/ot/:id`; chặn trùng ngày giữa `LeaveRequest` và `OTRequest` từ cả 2 chiều.
  - Sửa `PUT /adjustments/:id/status`: không ép `adjDayMult = 1.0` vào Chủ nhật/T7 nghỉ; không nâng đơn về sớm/nghỉ không lương thành `1.0` công; tìm `'đi muộn'` không phân biệt hoa thường (`mode: 'insensitive'`); đơn đi muộn vượt hạn mức không tự bảo toàn công khi trễ sau `09:00`.
  - Ràng buộc phạm vi phòng ban/quản lý cho `MANAGER` / `DEPARTMENT_HEAD` khi xem/duyệt/thu hồi đơn phép, OT, giải trình; chặn `MANAGER` tự duyệt đơn phép `> 2` ngày; chuyển `POST /import-logs` về `hrOnly`; chặn `HR_STAFF` tự sửa công chính mình ở `/manual`; sửa lỗi `employeeId === null` ở `GET /api/ot`.
- [ ] **3.3. Quyết định nhân sự (`decision.routes.ts`):**
  - Kiểm tra `isPayrollPeriodLocked` theo `effectiveDate` cho `REWARD`, `SALARY_ADJUSTMENT`, `TERMINATION`.
  - Trong `applyDueDecisions()`: bỏ qua nhân sự đã `RESIGNED`, kiểm tra lại `Department.quota`, và không ghi đè hợp đồng mới ký có ngày hiệu lực mới hơn ngày duyệt quyết định.
  - Sửa `PUT /:id/revoke` không xóa `resignationDate` nếu còn quyết định thôi việc/sa thải khác đang hiệu lực; validate `newSalary > 0` ở `PUT /:id`; atomic guard ở `PUT /:id/approve`.

---

### Phase 4: P2 — Ràng buộc DB, Chống Race Condition, HR Core & Auth/Cron
*Mục tiêu: Đảm bảo an toàn khi nhiều người thao tác đồng thời và ổn định khi deploy trên server UTC.*

- [ ] **4.1. Ràng buộc Schema Prisma & Chống Race Condition:**
  - Bổ sung `@@unique([employeeId, date])` trên `Attendance`, `@@unique([employeeId, year])` trên `LeaveBalance`, `@unique` trên `Holiday.date`, unique `(employeeId, taskName, category)` trên `OnboardingTask` (kèm script kiểm tra dọn bản ghi trùng trước khi push schema).
  - Bọc `POST /employees`, `POST /transfer`, `POST /terminate`, `PUT /departments`, `POST /leave`, `POST /ot`, `assertJobHasOpenSlots` vào `$transaction` với atomic update hoặc lock hàng (`SELECT ... FOR UPDATE`).
- [ ] **4.2. HR Core & Tuyển dụng (`employee`, `department`, `position`, `job-posting`, `interview`):**
  - Sửa `parseOptDate` trả HTTP 400 nếu chuỗi ngày sai định dạng; thêm check vòng lặp `managerId`; chặn gán nhân viên/tin tuyển dụng vào Phòng ban/Chức vụ `INACTIVE` và đồng bộ kiểm tra khi tắt `INACTIVE` hoặc đổi `Position.departmentId`.
  - Sửa `DELETE /employees/:id` kiểm tra đủ 5 FK còn thiếu (`LeaveBalance`, `Decision`, `PerformanceReview`, `KPI`, `AttendanceAdjustment`); sửa `DELETE /departments` & `DELETE /positions` kiểm tra `oldDepartmentId` / `oldPositionId`.
  - Chuyển `contracts` auto-expire sang hết ngày VN (`23:59:59+07:00`); bỏ `POST /contracts` `FAILED` áp dụng nhầm lên HĐ chính thức.
  - Cho phép đóng `CLOSED` tin tuyển dụng kể cả khi phòng ban đang vượt định biên; tự đóng tin khi `amount` hạ xuống bằng `hiredCount`; hủy `JobOffer` khi đánh rớt ứng viên ở Kanban/No-show; siết quyền `INTERVIEWER` ở `interview.routes.ts`.
- [ ] **4.3. Auth & Cron (`auth.middleware.ts`, `auth.routes.ts`, `index.ts`):**
  - Enforce `mustChangePassword` ở `authenticateToken` (chỉ cho phép gọi API đổi mật khẩu lần đầu và `/auth/me`); thêm `tokenVersion` hoặc `passwordChangedAt` để vô hiệu hóa JWT cũ ngay khi đổi/reset mật khẩu; chặn đăng nhập/gọi API khi `employee.status === 'RESIGNED'`.
  - Sửa cron `18:00` (`index.ts`): chỉ cập nhật `lastCutoffRunDate` **sau khi** `runDailySecurityCutoff()` chạy thành công, thêm cơ chế quét bù nếu lỡ chốt nghỉ việc sau `18:00`, bổ sung `checkAndExpireOffers()` và `checkAndExpireInterviews()` vào cron, và chuẩn hóa mốc giờ cutoff theo `+07:00`.

---

### Phase 5: P2 — Đồng bộ Báo cáo, Dashboard & Kiểm thử Hồi quy
*Mục tiêu: Khớp số liệu báo cáo 100% với vận hành thực tế và xác minh toàn bộ sau khi sửa.*

- [ ] **5.1. Sửa sai lệch số liệu `dashboard.routes.ts` & `report.routes.ts`:**
  - `dashboard.routes.ts`: select thêm `carryForwardDays`, `carryForwardUsed` và lọc `status !== 'RESIGNED'` cho `expiringLeaveDays`; giữ cảnh báo quá hạn trên Dashboard khi HĐ chưa có HĐ thay thế; deduplicate `ACTIVE` contracts theo `employeeId`; sửa fallback `YEAR` và `activeEmployees || totalEmployees`; lọc `asset: { isDeleted: false }` cho cảnh báo tài sản nghỉ việc; thống nhất múi giờ trong `hrAnalytics.ts`.
  - `report.routes.ts`: lọc `category` loại bỏ `OFFBOARDING_*` khỏi `totalOnboardingTasks`; sửa `totalOtHours` dùng `actualHrs > 0 ? actualHrs : requestHours` khớp bảng lương; cập nhật `KPI.status = 'COMPLETED'` khi hoàn tất đánh giá để `kpiCompletionRate` tính đúng; lọc `topPerformers` không trùng nhân viên và loại `RESIGNED`; lọc `departments` `ACTIVE` và sửa `funnelStats`.
- [ ] **5.2. Kiểm thử & Nghiệm thu sau fix:**
  - Chạy `npx tsc --noEmit` và `npm run build` cho `hrm-backend` (và `hrm-frontend` nếu có chỉnh FE).
  - Kiểm thử tích hợp các luồng trọng yếu: Sửa tham số `0`, Đổi giờ ca, Nghỉ phép + Holiday + Thu hồi, Import chấm công + Manual UTC, Split-period + Gia hạn HĐ ngày 15 + KPI Quý + Nghỉ việc tháng sau, `BOD Override` + `BM-02` Combo, và Tuyển dụng `HIRED`.
