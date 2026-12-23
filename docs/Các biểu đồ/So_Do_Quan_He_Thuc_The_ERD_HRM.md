# BỘ HỒ SƠ THIẾT KẾ CƠ SỞ DỮ LIỆU TOÀN DIỆN (ENTITY RELATIONSHIP DIAGRAM - ERD)
## ĐẶC TẢ CHI TIẾT 46 BẢNG THỰC THỂ, TOÀN BỘ CÁC TRƯỜNG DỮ LIỆU, MỐI QUAN HỆ VÀ BIỂU ĐỒ HOÀN CHỈNH

> **Dự án ĐATN:** Hệ Thống Quản Trị Nguồn Nhân Lực Doanh Nghiệp (Enterprise HRM SaaS)  
> **Sinh viên thực hiện:** Lê Hữu Trúc | **Lớp:** 66PM1 | **Khoa:** CNTT - ĐHXDHN  
> **Hệ quản trị CSDL:** PostgreSQL 15+ | **Công cụ mô hình hóa / ORM:** Prisma ORM  
> **Cấu trúc tài liệu thiết kế CSDL:**  
> 1. **Phần 1: Tổng quan Kiến trúc & Danh mục 46 Bảng CSDL:** Phân bổ theo 10 miền dữ liệu nghiệp vụ (Auth & Security, Core HR, Time & Attendance, Leave, Overtime, Payroll, Recruitment, Performance, Asset Management, System Parameters).  
> 2. **Phần 2: Từ điển Dữ liệu Chi tiết (Data Dictionary):** Liệt kê đầy đủ 100% các cột/trường của từng bảng (Kiểu dữ liệu, Khóa, Ràng buộc, Ý nghĩa nghiệp vụ).  
> 3. **Phần 3: Danh mục Chi tiết Các Mối Quan Hệ (Relationships):** Bản số (1-1, 1-N), Khóa ngoại (`FK -> PK`), Quy tắc toàn vẹn tham chiếu (`On Delete`).  
> 4. **Phần 4: Sơ đồ ERD Hoàn chỉnh Toàn hệ thống (Master Mermaid ERD):** Biểu đồ tổng thể và các biểu đồ thành phần từng phân hệ.

---

# PHẦN 1: TỔNG QUAN KIẾN TRÚC & PHÂN CỤM 46 THỰC THỂ CSDL

Toàn bộ cơ sở dữ liệu được tổ chức theo mô hình **Lấy Nhân viên làm Trung tâm (Employee-Centric Relational Model)**, bao gồm **46 bảng** phân bố theo **10 phân cụm miền nghiệp vụ** trong `schema.prisma`:

| STT | Tên bảng (Model) | Tên nghiệp vụ tiếng Việt | Khóa chính (PK) | Mục đích lưu trữ & Ý nghĩa nghiệp vụ |
| :-: | :--- | :--- | :---: | :--- |
| **01** | `Account` | Tài khoản người dùng | `id (UUID)` | Lưu trữ tài khoản đăng nhập, mật khẩu mã hóa bcrypt, trạng thái kích hoạt và cờ bắt buộc đổi mật khẩu lần đầu (`mustChangePassword`). |
| **02** | `Role` | Vai trò người dùng | `id (UUID)` | Định nghĩa các nhóm vai trò trong hệ thống (SUPER_ADMIN, HR_MANAGER, EMPLOYEE...). |
| **03** | `Permission` | Quyền hạn chức năng | `id (UUID)` | Danh mục các quyền thao tác chi tiết (VIEW_PAYROLL, EDIT_EMPLOYEE, APPROVE_LEAVE...). |
| **04** | `RolePermission` | Phân quyền Vai trò | `id (UUID)` | Bảng trung gian gán các quyền hạn cụ thể cho từng vai trò. |
| **05** | `AuditLog` | Nhật ký kiểm toán | `id (UUID)` | Ghi vết toàn bộ hành vi thêm/sửa/xóa và các thao tác bảo mật nhạy cảm. |
| **06** | `Department` | Phòng ban đơn vị | `id (UUID)` | Cơ cấu tổ chức hình cây, quản lý phòng ban cha-con và chỉ tiêu định biên nhân sự. |
| **07** | `Position` | Vị trí chức danh | `id (UUID)` | Danh mục chức danh công việc, cấp bậc và khung dải lương tối thiểu - tối đa. |
| **08** | `Employee` | Hồ sơ Nhân viên 360° | `id (UUID)` | Bảng thực thể trung tâm lưu trữ toàn bộ thông tin định danh, lý lịch và trạng thái nhân sự. |
| **09** | `ProfileChangeRequest` | Yêu cầu đổi thông tin | `id (UUID)` | Quản lý các đề nghị cập nhật CCCD, tài khoản ngân hàng do nhân viên gửi lên chờ HR duyệt. |
| **10** | `Decision` | Quyết định nhân sự | `id (UUID)` | Văn bản quyết định chính thức (`8` loại theo `DecisionType`: Điều chỉnh lương, Bổ nhiệm, Miễn nhiệm, Điều chuyển, Khen thưởng, Kỷ luật, Chấm dứt HĐ, Tuyển dụng). |
| **11** | `Relative` | Thân nhân & Người phụ thuộc | `id (UUID)` | Thông tin gia đình và danh sách người phụ thuộc lưu trữ nhân khẩu học (động cơ lương LLA hiện đặt thuế TNCN = `0`). |
| **12** | `Degree` | Học vấn & Bằng cấp | `id (UUID)` | Lịch sử đào tạo học vấn, trình độ chuyên môn (Cử nhân, Kỹ sư, Thạc sĩ...). |
| **13** | `Certificate` | Chứng chỉ chuyên môn | `id (UUID)` | Chứng chỉ hành nghề, ngoại ngữ, tin học nghiệp vụ. |
| **14** | `OnboardingTask` | Nhiệm vụ hội nhập & Bàn giao | `id (UUID)` | Checklist nhận việc 4 nhóm (`EQUIPMENT`, `ACCOUNT`, `CONTRACT`, `TRAINING`) và 4 nhóm bàn giao thôi việc (`OFFBOARDING_WORK`, `OFFBOARDING_IT`, `OFFBOARDING_ADMIN`, `OFFBOARDING_HR`). |
| **15** | `EmploymentHistory` | Quá trình công tác | `id (UUID)` | Lịch sử điều chuyển phòng ban, bổ nhiệm chức danh qua các thời kỳ. |
| **16** | `Contract` | Hợp đồng lao động | `id (UUID)` | Hợp đồng thử việc, xác định thời hạn và không xác định thời hạn theo luật lao động. |
| **17** | `ContractAppendix` | Phụ lục hợp đồng | `id (UUID)` | Văn bản sửa đổi, bổ sung điều khoản lương, chức danh của hợp đồng gốc. |
| **18** | `Shift` | Ca làm việc | `id (UUID)` | Cấu hình khung giờ bắt đầu, kết thúc, thời gian nghỉ giữa ca và giờ chuẩn. |
| **19** | `Holiday` | Ngày nghỉ Lễ Tết | `id (UUID)` | Danh mục ngày nghỉ Lễ Quốc gia hưởng nguyên 100% lương theo Điều 112 BLLĐ 2019. |
| **20** | `Attendance` | Bảng chấm công chi tiết | `id (UUID)` | Bản ghi quẹt thẻ/điểm danh vào ra hàng ngày, tính giờ đi muộn, về sớm và số công chuẩn. |
| **21** | `AttendanceAdjustment` | Giải trình chấm công | `id (UUID)` | Đơn xin bù công, giải trình quên quẹt thẻ hoặc công tác ngoài hiện trường. |
| **22** | `LeaveBalance` | Quỹ phép năm | `id (UUID)` | Quản lý số ngày phép được hưởng theo thâm niên (Điều 113-114), số ngày đã dùng và còn lại. |
| **23** | `LeaveRequest` | Đơn xin nghỉ phép | `id (UUID)` | Đơn xin nghỉ phép năm, phép ốm, thai sản, việc riêng kèm trạng thái phê duyệt. |
| **24** | `LeaveTypeConfig` | Cấu hình loại phép | `id (UUID)` | Định nghĩa các loại nghỉ phép (hưởng lương, không hưởng lương, BHXH chi trả). |
| **25** | `LeavePolicy` | Chính sách nghỉ phép | `id (UUID)` | Quy định công thức tích lũy phép theo thâm niên công tác. |
| **26** | `OTRequest` | Đăng ký làm thêm giờ | `id (UUID)` | Đơn xin làm thêm giờ OT (`requestHours`, `actualHours`), kiểm tra trần 4h/ngày, 40h/tháng, 200h/năm (hệ số 150%/200%/300% tính ở bảng lương). |
| **27** | `PayrollPeriod` | Kỳ bảng lương | `id (UUID)` | Kỳ tính lương theo tháng (`monthYear`), số ngày công chuẩn động và trạng thái (`DRAFT`/`LOCKED`). |
| **28** | `Payslip` | Phiếu lương nhân viên | `id (UUID)` | Phiếu lương LLA: lương theo ngày công, phụ cấp, 3 quỹ bảo hiểm (BHXH/BHYT/BHTN), công đoàn (`100k`), `taxDeduction = 0` (không PIT) và Net thực nhận. |
| **29** | `PayslipDetail` | Chi tiết mục lương & LLA Meta | `id (UUID)` | Bóc tách chi tiết khoản mục, lưu dữ liệu 16 cột LLA (`LLA_META`) và cờ khóa chi trả (`PAYMENT_HOLD` / `PAYMENT_UNLOCKED`). |
| **30** | `Allowance` | Danh mục phụ cấp (Schema dự phòng) | `id (UUID)` | Mô hình danh mục phụ cấp trong schema (động cơ LLA hiện lấy phụ cấp cố định từ `DEFAULT_FIXED_ALLOWANCE`). |
| **31** | `TaxBracket` | Biểu thuế TNCN (Schema dự phòng) | `id (UUID)` | Bảng bậc thuế lưu trữ trong schema (động cơ lương LLA hiện đặt `taxDeduction = 0`). |
| **32** | `JobPosting` | Chiến dịch tuyển dụng | `id (UUID)` | Tin tuyển dụng công khai, chỉ tiêu tuyển, mô tả công việc và hạn nhận hồ sơ. |
| **33** | `Candidate` | Hồ sơ ứng viên ATS | `id (UUID)` | Hồ sơ ứng viên nộp CV, quản lý tiến trình qua 7 bước trên phễu Kanban. |
| **34** | `CandidateUser` | Tài khoản ứng viên | `id (UUID)` | Tài khoản đăng nhập cổng tuyển dụng công khai dành cho ứng viên. |
| **35** | `CandidateVerificationOtp` | Mã xác thực OTP | `id (UUID)` | Mã OTP 6 số gửi qua Email để xác thực danh tính nộp hồ sơ và tra cứu kết quả 2 lớp. |
| **36** | `PreOnboardingProfile` | Hồ sơ tự kê khai | `id (UUID)` | Dữ liệu sơ yếu lý lịch, CCCD, số tài khoản do ứng viên tự nhập trực tuyến trước ngày đi làm. |
| **37** | `InterviewRound` | Vòng phỏng vấn | `id (UUID)` | Lịch phỏng vấn chi tiết: Thời gian, phòng họp, Hội đồng phỏng vấn và trạng thái. |
| **38** | `CandidateFeedback` | Phiếu chấm điểm | `id (UUID)` | Đánh giá độc lập của người phỏng vấn: điểm số nguyên thang `1-10` (`BR-REC-03-03`) và nhận xét chi tiết. |
| **39** | `JobOffer` | Thư mời nhận việc | `id (UUID)` | Thư mời Offer chuẩn Điều 26 BLLĐ (Lương thử việc theo tham số `PROBATION_SALARY_PERCENT`, mặc định 85%) kèm thời hạn `OFFER_EXPIRY_DAYS` (mặc định 3 ngày). |
| **40** | `ReviewCycle` | Chu kỳ đánh giá KPI | `id (UUID)` | Đợt đánh giá hiệu suất định kỳ theo Quý hoặc Năm. |
| **41** | `KPI` | Mục tiêu KPI cá nhân | `id (UUID)` | Mục tiêu cụ thể, chỉ số đo lường (KPI), chiều đánh giá (`HIGHER_IS_BETTER`/`LOWER_IS_BETTER`/`BOOLEAN`) và tỷ trọng. |
| **42** | `PerformanceReview` | Phiếu đánh giá KPI | `id (UUID)` | Tổng hợp điểm tự chấm, điểm KPI (`70%`) + Năng lực (`30%`) và xếp loại theo ngưỡng điểm cố định `A/B/C/D` (`90/75/60`). |
| **43** | `KPITemplate` | Mẫu tiêu chí KPI | `id (UUID)` | Khung tiêu chí và trọng số KPI mẫu theo từng phòng ban và chức danh. |
| **44** | `Asset` | Danh mục tài sản thiết bị | `id (UUID)` | Quản lý thiết bị PC, Laptop, màn hình, Arm, phím chuột: mã tài sản, số seri, nguyên giá, tình trạng, cờ xóa mềm `isDeleted`. |
| **45** | `AssetAssignment` | Biên bản cấp phát/thu hồi | `id (UUID)` | Lưu vết bàn giao BM-01, thu hồi BM-02, cấp phát trọn bộ Workstation (`itemsJson`), xử lý bồi thường Điều 129 và lau sạch dữ liệu. |
| **46** | `SystemSetting` | Tham số hệ thống động | `id (UUID)` | Cấu hình tham số nghiệp vụ toàn cục: tỷ lệ BHXH/BHYT/BHTN + trần + trễ 3 tháng, Quỹ Công đoàn, Phụ cấp cố định, Thứ 7 cách tuần, OT, Phép, Tuyển dụng, KPI và khóa tài khoản thôi việc 18h. |

---

# PHẦN 2: TỪ ĐIỂN DỮ LIỆU CHI TIẾT (DATA DICTIONARY - LIỆT KÊ ĐỦ CÁC TRƯỜNG TỪNG BẢNG)

## 2.1. Bảng `Account`: Tài khoản người dùng
> **Mô tả chức năng:** Lưu trữ tài khoản đăng nhập, mật khẩu mã hóa bcrypt, trạng thái kích hoạt, cờ bắt buộc đổi mật khẩu lần đầu và bộ đếm phiên bản token (`tokenVersion`) giúp thu hồi phiên cũ tức thì.  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `username` | `String` | Có | ⭐ UNIQUE | Tên đăng nhập duy nhất |
| 3 | `password` | `String` | Có | Thuộc tính thường | Mật khẩu đã băm bằng `bcryptjs` |
| 4 | `employeeId` | `String` | Cho phép Null | ⭐ UNIQUE | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 5 | `roleId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Vai trò (`Role.id`) |
| 6 | `isActive` | `Boolean` | Có | Mặc định: `true` | Cờ trạng thái kích hoạt / khóa tài khoản |
| 7 | `mustChangePassword` | `Boolean` | Có | Mặc định: `false` | Cờ bắt buộc đổi mật khẩu mặc định ở lần đăng nhập đầu tiên |
| 8 | `tokenVersion` | `Int` | Có | Mặc định: `0` | Phiên bản JWT; tự động tăng khi đổi mật khẩu hoặc khóa tài khoản để vô hiệu hóa phiên cũ |

---

## 2.2. Bảng `Role`: Vai trò người dùng
> **Mô tả chức năng:** Định nghĩa các nhóm vai trò trong hệ thống (SUPER_ADMIN, HR_MANAGER, EMPLOYEE...).  
> **Tổng số cột/trường:** 3 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | ⭐ UNIQUE | Dữ liệu thông tin name của bản ghi |
| 3 | `description` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |

---

## 2.3. Bảng `Permission`: Quyền hạn chức năng
> **Mô tả chức năng:** Danh mục các quyền thao tác chi tiết (VIEW_PAYROLL, EDIT_EMPLOYEE, APPROVE_LEAVE...).  
> **Tổng số cột/trường:** 3 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `action` | `String` | Có | ⭐ UNIQUE | Dữ liệu thông tin action của bản ghi |
| 3 | `description` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |

---

## 2.4. Bảng `RolePermission`: Phân quyền Vai trò
> **Mô tả chức năng:** Bảng trung gian gán các quyền hạn cụ thể cho từng vai trò (`@@id([roleId, permissionId])`).  
> **Tổng số cột/trường:** 2 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `roleId` | `String` | Có | 🔑 PRIMARY KEY (Composite) | 🔗 FOREIGN KEY | Khóa chính kép & Khóa ngoại tham chiếu `Role.id` |
| 2 | `permissionId` | `String` | Có | 🔑 PRIMARY KEY (Composite) | 🔗 FOREIGN KEY | Khóa chính kép & Khóa ngoại tham chiếu `Permission.id` |

---

## 2.5. Bảng `AuditLog`: Nhật ký kiểm toán
> **Mô tả chức năng:** Ghi vết toàn bộ hành vi thêm/sửa/xóa và các thao tác bảo mật nhạy cảm.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `action` | `String` | Có | Thuộc tính thường | Mã hành động kiểm toán (`LOGIN_SUCCESS`, `UPDATE_SETTINGS`, ...) |
| 3 | `tableName` | `String` | Có | Thuộc tính thường | Tên phân hệ / bảng đối tượng tác động |
| 4 | `recordId` | `String` | Có | Thuộc tính thường | Mã định danh đối tượng hoặc chuỗi hệ thống (`ALL`, `SYSTEM`, ...) |
| 5 | `accountId` | `String` | Có | Thuộc tính thường | Mã tài khoản thực hiện hoặc nguồn hệ thống (`SYSTEM`, `PUBLIC_PORTAL`, `SYSTEM_18H_CRON`) |
| 6 | `details` | `String` | Cho phép Null | Thuộc tính thường | Nội dung chi tiết thao tác bằng tiếng Việt |
| 7 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.6. Bảng `Department`: Phòng ban đơn vị
> **Mô tả chức năng:** Cơ cấu tổ chức hình cây, quản lý phòng ban cha-con và chỉ tiêu định biên nhân sự.  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `code` | `String` | Có | ⭐ UNIQUE | Mã nghiệp vụ duy nhất (Mã nhân viên, mã phòng, mã chức danh...) |
| 3 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 4 | `parentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tự tham chiếu phòng ban cha (`Department.id`) |
| 5 | `managerId` | `String` | Cho phép Null | Thuộc tính thường | Tham chiếu logic mã trưởng bộ phận (`Employee.id`, không ràng buộc FK cứng) |
| 6 | `managerName` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin managerName của bản ghi |
| 7 | `quota` | `Int` | Có | Mặc định: `15` | Định biên nhân sự tối đa được phê duyệt cho đơn vị |
| 8 | `status` | `String` | Có | Mặc định: `"ACTIVE"` | Trạng thái hoạt động / phê duyệt của bản ghi |

---

## 2.7. Bảng `Position`: Vị trí chức danh
> **Mô tả chức năng:** Danh mục chức danh công việc, cấp bậc và khung dải lương tối thiểu - tối đa.  
> **Tổng số cột/trường:** 9 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `code` | `String` | Cho phép Null | ⭐ UNIQUE | Mã nghiệp vụ duy nhất (Mã nhân viên, mã phòng, mã chức danh...) |
| 3 | `title` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin title của bản ghi |
| 4 | `description` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 5 | `level` | `String` | Có | Mặc định: `"Staff"` | Dữ liệu thông tin level của bản ghi |
| 6 | `minSalary` | `Int` | Có | Mặc định: `0` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 7 | `maxSalary` | `Int` | Có | Mặc định: `0` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 8 | `status` | `String` | Có | Mặc định: `"ACTIVE"` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 9 | `departmentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Phòng ban (Department.id) |

---

## 2.8. Bảng `Employee`: Hồ sơ Nhân viên 360°
> **Mô tả chức năng:** Bảng thực thể trung tâm lưu trữ toàn bộ thông tin định danh, lý lịch và trạng thái nhân sự.  
> **Tổng số cột/trường:** 51 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `code` | `String` | Có | ⭐ UNIQUE | Mã nghiệp vụ duy nhất (Mã nhân viên, mã phòng, mã chức danh...) |
| 3 | `fullName` | `String` | Có | Thuộc tính thường | Họ và tên đầy đủ |
| 4 | `cccd` | `String` | Cho phép Null | ⭐ UNIQUE | Số Căn cước công dân / Mã định danh cá nhân |
| 5 | `cccdIssueDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 6 | `cccdIssuePlace` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin cccdIssuePlace của bản ghi |
| 7 | `cccdExpiryDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 8 | `birthPlace` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin birthPlace của bản ghi |
| 9 | `hometown` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin hometown của bản ghi |
| 10 | `ethnicity` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin ethnicity của bản ghi |
| 11 | `religion` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin religion của bản ghi |
| 12 | `dataConsent` | `Boolean` | Có | Mặc định: `true` | Dữ liệu thông tin dataConsent của bản ghi |
| 13 | `dataConsentDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 14 | `email` | `String` | Cho phép Null | ⭐ UNIQUE | Địa chỉ email công vụ / cá nhân |
| 15 | `personalEmail` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin personalEmail của bản ghi |
| 16 | `phone` | `String` | Cho phép Null | Thuộc tính thường | Số điện thoại liên hệ |
| 17 | `gender` | `String` | Cho phép Null | Thuộc tính thường | Giới tính (Nam, Nữ, Khác) |
| 18 | `dateOfBirth` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin dateOfBirth của bản ghi |
| 19 | `address` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin address của bản ghi |
| 20 | `permanentAddress` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin permanentAddress của bản ghi |
| 21 | `temporaryAddress` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin temporaryAddress của bản ghi |
| 22 | `currentAddress` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin currentAddress của bản ghi |
| 23 | `nationality` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin nationality của bản ghi |
| 24 | `maritalStatus` | `String` | Cho phép Null | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 25 | `taxCode` | `String` | Cho phép Null | Thuộc tính thường | Mã số thuế thu nhập cá nhân |
| 26 | `bankName` | `String` | Cho phép Null | Thuộc tính thường | Tên ngân hàng mở tài khoản |
| 27 | `bankBranch` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin bankBranch của bản ghi |
| 28 | `bankAccount` | `String` | Cho phép Null | Thuộc tính thường | Số tài khoản ngân hàng nhận lương |
| 29 | `bankAccountHolder` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin bankAccountHolder của bản ghi |
| 30 | `socialInsurance` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin socialInsurance của bản ghi |
| 31 | `healthInsurance` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin healthInsurance của bản ghi |
| 32 | `emergencyContactName` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactName của bản ghi |
| 33 | `emergencyContactPhone` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactPhone của bản ghi |
| 34 | `emergencyContactRelation` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactRelation của bản ghi |
| 35 | `emergencyContacts` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContacts của bản ghi |
| 36 | `highestEducation` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin highestEducation của bản ghi |
| 37 | `workExperience` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin workExperience của bản ghi |
| 38 | `attachedFiles` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin attachedFiles của bản ghi |
| 39 | `status` | `EmployeeStatus` | Có | Mặc định: `ACTIVE` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 40 | `managementRole` | `String` | Cho phép Null | Mặc định: `"STAFF"` | Dữ liệu thông tin managementRole của bản ghi |
| 41 | `managerId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến Quản lý trực tiếp (Employee.id) |
| 42 | `workLocation` | `String` | Cho phép Null | Mặc định: `"Trụ sở chính"` | Dữ liệu thông tin workLocation của bản ghi |
| 43 | `employmentType` | `String` | Cho phép Null | Mặc định: `"FULL_TIME"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 44 | `probationStartDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 45 | `probationEndDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 46 | `officialJoinDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 47 | `resignationDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 48 | `resignationReason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 49 | `joinDate` | `DateTime` | Có | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 50 | `departmentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Phòng ban (Department.id) |
| 51 | `positionId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Chức danh (Position.id) |

---

## 2.9. Bảng `ProfileChangeRequest`: Yêu cầu đổi thông tin
> **Mô tả chức năng:** Quản lý các đề nghị cập nhật CCCD, tài khoản ngân hàng do nhân viên gửi lên chờ HR duyệt.  
> **Tổng số cột/trường:** 12 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `requestType` | `String` | Có | Mặc định: `"PROFILE_UPDATE"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 4 | `proposedData` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin proposedData của bản ghi |
| 5 | `attachmentUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin attachmentUrl của bản ghi |
| 6 | `note` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 7 | `status` | `ChangeRequestStatus` | Có | Mặc định: `PENDING` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 8 | `rejectReason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 9 | `reviewedBy` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin reviewedBy của bản ghi |
| 10 | `reviewedAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 11 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 12 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.10. Bảng `Decision`: Quyết định nhân sự
> **Mô tả chức năng:** Văn bản quyết định chính thức (`8` loại theo `DecisionType`: Bổ nhiệm, Miễn nhiệm, Điều chuyển, Điều chỉnh lương, Khen thưởng, Kỷ luật, Chấm dứt HĐ, Tuyển dụng).  
> **Tổng số cột/trường:** 25 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `decisionNumber` | `String` | Có | ⭐ UNIQUE | Số quyết định (`QĐ-YYYY/NNN/LLA`) |
| 3 | `title` | `String` | Có | Thuộc tính thường | Tiêu đề quyết định |
| 4 | `type` | `DecisionType` | Có | Thuộc tính thường | Loại quyết định theo `Enum DecisionType` (8 giá trị) |
| 5 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 6 | `oldSalary` | `Decimal` | Cho phép Null | Thuộc tính thường | Mức lương cũ trước quyết định |
| 7 | `newSalary` | `Decimal` | Cho phép Null | Thuộc tính thường | Mức lương mới sau quyết định |
| 8 | `oldDepartmentId` | `String` | Cho phép Null | Thuộc tính thường | Snapshot mã phòng ban cũ (không ràng buộc FK cứng) |
| 9 | `newDepartmentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu phòng ban mới (`Department.id`) |
| 10 | `oldPositionId` | `String` | Cho phép Null | Thuộc tính thường | Snapshot mã chức danh cũ (không ràng buộc FK cứng) |
| 11 | `newPositionId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu chức danh mới (`Position.id`) |
| 12 | `reason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 13 | `effectiveDate` | `DateTime` | Có | Mặc định: `now()` | Thời gian ghi nhận mốc nghiệp vụ |
| 14 | `status` | `DecisionStatus` | Có | Mặc định: `PENDING` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 15 | `fileUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin fileUrl của bản ghi |
| 16 | `signBy` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin signBy của bản ghi |
| 17 | `signDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 18 | `rewardAmount` | `Decimal` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 19 | `disciplineForm` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin disciplineForm của bản ghi |
| 20 | `disciplineDuration` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin disciplineDuration của bản ghi |
| 21 | `revokeReason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 22 | `revokedAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời điểm thu hồi quyết định |
| 23 | `appliedAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời điểm quyết định được áp dụng thực tế vào hồ sơ (khi đến ngày hiệu lực) |
| 24 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 25 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.11. Bảng `Relative`: Thân nhân & Người phụ thuộc
> **Mô tả chức năng:** Thông tin gia đình và danh sách người phụ thuộc (lưu trữ hồ sơ nhân khẩu học; động cơ lương LLA hiện đặt thuế TNCN = `0`).  
> **Tổng số cột/trường:** 11 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `fullName` | `String` | Có | Thuộc tính thường | Họ và tên đầy đủ |
| 4 | `relation` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin relation của bản ghi |
| 5 | `dateOfBirth` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin dateOfBirth của bản ghi |
| 6 | `taxCode` | `String` | Cho phép Null | Thuộc tính thường | Mã số thuế thu nhập cá nhân |
| 7 | `isDependent` | `Boolean` | Có | Mặc định: `false` | Cờ trạng thái nhị phân (Đúng/Sai) |
| 8 | `cccd` | `String` | Cho phép Null | Thuộc tính thường | Số Căn cước công dân / Mã định danh cá nhân |
| 9 | `taxDeductionStart` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin taxDeductionStart của bản ghi |
| 10 | `taxDeductionEnd` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin taxDeductionEnd của bản ghi |
| 11 | `proofDocument` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin proofDocument của bản ghi |

---

## 2.12. Bảng `Degree`: Học vấn & Bằng cấp
> **Mô tả chức năng:** Lịch sử đào tạo học vấn, trình độ chuyên môn (Cử nhân, Kỹ sư, Thạc sĩ...).  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `degreeName` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin degreeName của bản ghi |
| 4 | `major` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin major của bản ghi |
| 5 | `institution` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin institution của bản ghi |
| 6 | `gradYear` | `Int` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin gradYear của bản ghi |
| 7 | `classification` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin classification của bản ghi |
| 8 | `fileUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin fileUrl của bản ghi |

---

## 2.13. Bảng `Certificate`: Chứng chỉ chuyên môn
> **Mô tả chức năng:** Chứng chỉ hành nghề, ngoại ngữ, tin học nghiệp vụ.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 4 | `issuedBy` | `String` | Có | Thuộc tính thường | Đơn vị / Tổ chức cấp chứng chỉ |
| 5 | `issueDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Ngày cấp chứng chỉ |
| 6 | `expiryDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Ngày hết hạn chứng chỉ |
| 7 | `fileUrl` | `String` | Cho phép Null | Thuộc tính thường | Đường dẫn / tệp chứng chỉ |

---

## 2.14. Bảng `OnboardingTask`: Nhiệm vụ hội nhập & Bàn giao
> **Mô tả chức năng:** Checklist nhận việc 4 nhóm (`EQUIPMENT`, `ACCOUNT`, `CONTRACT`, `TRAINING`) và 4 nhóm bàn giao thôi việc (`OFFBOARDING_WORK`, `OFFBOARDING_IT`, `OFFBOARDING_ADMIN`, `OFFBOARDING_HR`).  
> **Tổng số cột/trường:** 5 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `taskName` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin taskName của bản ghi |
| 4 | `category` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin category của bản ghi |
| 5 | `isCompleted` | `Boolean` | Có | Mặc định: `false` | Cờ trạng thái nhị phân (Đúng/Sai) |

---

## 2.15. Bảng `EmploymentHistory`: Quá trình công tác
> **Mô tả chức năng:** Lịch sử điều chuyển phòng ban, bổ nhiệm chức danh qua các thời kỳ.  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `departmentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Phòng ban (Department.id) |
| 4 | `positionId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Chức danh (Position.id) |
| 5 | `changeReason` | `String` | Có | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 6 | `effectiveDate` | `DateTime` | Có | Mặc định: `now()` | Thời gian ghi nhận mốc nghiệp vụ |
| 7 | `salary` | `Decimal` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 8 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.16. Bảng `Contract`: Hợp đồng lao động
> **Mô tả chức năng:** Hợp đồng thử việc, xác định thời hạn và không xác định thời hạn theo luật lao động.  
> **Tổng số cột/trường:** 17 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `contractNumber` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin contractNumber của bản ghi |
| 3 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 4 | `contractType` | `ContractType` | Có | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `ContractType` |
| 5 | `baseSalary` | `Decimal` | Có | Thuộc tính thường | Mức lương cơ bản thỏa thuận ghi trong hợp đồng (VNĐ) |
| 6 | `allowance` | `Decimal` | Cho phép Null | Mặc định: `0` | Dữ liệu thông tin allowance của bản ghi |
| 7 | `insuranceSalary` | `Decimal` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 8 | `paymentMethod` | `String` | Cho phép Null | Mặc định: `"BANK_TRANSFER"` | Dữ liệu thông tin paymentMethod của bản ghi |
| 9 | `startDate` | `DateTime` | Có | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 10 | `endDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 11 | `signBy` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin signBy của bản ghi |
| 12 | `signDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 13 | `workLocation` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin workLocation của bản ghi |
| 14 | `appendixNote` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 15 | `status` | `ContractStatus` | Có | Mặc định: `ACTIVE` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 16 | `fileUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin fileUrl của bản ghi |
| 17 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.17. Bảng `ContractAppendix`: Phụ lục hợp đồng
> **Mô tả chức năng:** Văn bản sửa đổi, bổ sung điều khoản lương, chức danh của hợp đồng gốc.  
> **Tổng số cột/trường:** 12 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `appendixNumber` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin appendixNumber của bản ghi |
| 3 | `contractId` | `String` | Có | 🔗 FOREIGN KEY | Dữ liệu thông tin contractId của bản ghi |
| 4 | `decisionId` | `String` | Cho phép Null | Thuộc tính thường | Tham chiếu logic mã quyết định liên quan (`Decision.id`, không ràng buộc FK cứng) |
| 5 | `title` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin title của bản ghi |
| 6 | `changeType` | `String` | Có | Mặc định: `"SALARY_ADJUSTMENT"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 7 | `oldSalary` | `Decimal` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 8 | `newSalary` | `Decimal` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 9 | `effectiveDate` | `DateTime` | Có | Mặc định: `now()` | Thời gian ghi nhận mốc nghiệp vụ |
| 10 | `content` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin content của bản ghi |
| 11 | `fileUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin fileUrl của bản ghi |
| 12 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.18. Bảng `Shift`: Ca làm việc
> **Mô tả chức năng:** Cấu hình khung giờ bắt đầu, kết thúc, thời gian nghỉ giữa ca và giờ chuẩn.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 3 | `startTime` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin startTime của bản ghi |
| 4 | `endTime` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin endTime của bản ghi |
| 5 | `breakTime` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin breakTime của bản ghi |
| 6 | `workHours` | `Decimal` | Có | Mặc định: `8` | Dữ liệu thông tin workHours của bản ghi |
| 7 | `isActive` | `Boolean` | Có | Mặc định: `true` | Cờ trạng thái nhị phân (Đúng/Sai) |

---

## 2.19. Bảng `Holiday`: Ngày nghỉ Lễ Tết
> **Mô tả chức năng:** Danh mục ngày nghỉ Lễ Quốc gia hưởng nguyên 100% lương theo Điều 112 BLLĐ 2019.  
> **Tổng số cột/trường:** 3 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `date` | `DateTime` | Có | Thuộc tính thường | Dữ liệu thông tin date của bản ghi |
| 3 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |

---

## 2.20. Bảng `Attendance`: Bảng chấm công chi tiết
> **Mô tả chức năng:** Bản ghi quẹt thẻ/điểm danh vào ra hàng ngày, tính giờ đi muộn, về sớm và số công chuẩn.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `date` | `DateTime` | Có | Thuộc tính thường | Dữ liệu thông tin date của bản ghi |
| 4 | `checkIn` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin checkIn của bản ghi |
| 5 | `checkOut` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin checkOut của bản ghi |
| 6 | `workingDay` | `Decimal` | Có | Mặc định: `0` | Dữ liệu thông tin workingDay của bản ghi |
| 7 | `status` | `AttendanceStatus` | Có | Mặc định: `NORMAL` | Trạng thái hoạt động / phê duyệt của bản ghi |

---

## 2.21. Bảng `AttendanceAdjustment`: Giải trình chấm công
> **Mô tả chức năng:** Đơn xin bù công, giải trình quên quẹt thẻ hoặc công tác ngoài hiện trường.  
> **Tổng số cột/trường:** 9 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `date` | `DateTime` | Có | Thuộc tính thường | Dữ liệu thông tin date của bản ghi |
| 4 | `type` | `String` | Có | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 5 | `oldTime` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin oldTime của bản ghi |
| 6 | `newTime` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin newTime của bản ghi |
| 7 | `reason` | `String` | Có | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 8 | `status` | `RequestStatus` | Có | Mặc định: `PENDING` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 9 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.22. Bảng `LeaveBalance`: Quỹ phép năm
> **Mô tả chức năng:** Quản lý số ngày phép được hưởng theo thâm niên (Điều 113-114), số ngày phép chuyển tiếp năm trước (`carryForwardDays`), số ngày đã dùng và còn lại.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 3 | `year` | `Int` | Có | Thuộc tính thường | Năm áp dụng quỹ phép |
| 4 | `totalDays` | `Decimal` | Có | Mặc định: `12` | Tổng số ngày phép được hưởng trong năm |
| 5 | `usedDays` | `Decimal` | Có | Mặc định: `0` | Số ngày phép năm đã sử dụng |
| 6 | `carryForwardDays` | `Decimal` | Có | Mặc định: `0` | Số ngày phép tồn từ năm trước được chuyển sang |
| 7 | `carryForwardUsed` | `Decimal` | Có | Mặc định: `0` | Số ngày phép chuyển tiếp đã sử dụng |

---

## 2.23. Bảng `LeaveRequest`: Đơn xin nghỉ phép
> **Mô tả chức năng:** Đơn xin nghỉ phép năm, phép ốm, chế độ, không lương kèm ca nghỉ, trạng thái phê duyệt và các trường snapshot số ngày trừ phép / đơn vị chi trả phục vụ hoàn tác chính xác khi thu hồi.  
> **Tổng số cột/trường:** 18 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 3 | `leaveType` | `LeaveType` | Có | Mặc định: `PAID` | Phân loại hưởng lương (`PAID`, `UNPAID`) |
| 4 | `leaveTypeId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến danh mục `LeaveTypeConfig.id` |
| 5 | `session` | `String` | Cho phép Null | Mặc định: `"ALL_DAY"` | Ca nghỉ (`ALL_DAY`, `MORNING`, `AFTERNOON`) |
| 6 | `startSession` | `String` | Cho phép Null | Mặc định: `"MORNING"` | Buổi bắt đầu nghỉ (`MORNING`, `AFTERNOON`) |
| 7 | `endSession` | `String` | Cho phép Null | Mặc định: `"AFTERNOON"` | Buổi kết thúc nghỉ (`MORNING`, `AFTERNOON`) |
| 8 | `startDate` | `DateTime` | Có | Thuộc tính thường | Ngày bắt đầu nghỉ phép |
| 9 | `endDate` | `DateTime` | Có | Thuộc tính thường | Ngày kết thúc nghỉ phép |
| 10 | `status` | `RequestStatus` | Có | Mặc định: `PENDING` | Trạng thái phê duyệt (`PENDING`, `APPROVED`, `REJECTED`) |
| 11 | `reason` | `String` | Cho phép Null | Thuộc tính thường | Lý do xin nghỉ phép |
| 12 | `approverId` | `String` | Cho phép Null | Thuộc tính thường | Mã định danh người phê duyệt (tham chiếu logic `Account.id`, không ràng buộc FK cứng) |
| 13 | `deductedDays` | `Decimal` | Cho phép Null | Thuộc tính thường | Số ngày đã trừ vào quỹ phép năm hiện hành khi phê duyệt (dùng để hoàn phép khi thu hồi) |
| 14 | `deductedCarryDays` | `Decimal` | Cho phép Null | Thuộc tính thường | Số ngày đã trừ vào quỹ phép tồn chuyển sang năm trước (FIFO trước 31/03) |
| 15 | `snapshotDeductAnnual` | `Boolean` | Cho phép Null | Thuộc tính thường | Lưu vết tại thời điểm duyệt xem loại nghỉ có trừ phép năm hay không |
| 16 | `snapshotPaidBy` | `String` | Cho phép Null | Thuộc tính thường | Lưu vết đơn vị chi trả (`COMPANY`, `SOCIAL_INSURANCE`, `UNPAID`) tại thời điểm duyệt |
| 17 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi |
| 18 | `updatedAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.24. Bảng `LeaveTypeConfig`: Cấu hình loại phép
> **Mô tả chức năng:** Định nghĩa các loại nghỉ phép (tự sinh mã `LP01...`, trừ quỹ phép năm hay không, đơn vị chi trả, giới hạn ngày/lần và yêu cầu minh chứng).  
> **Tổng số cột/trường:** 11 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Tên loại nghỉ phép |
| 3 | `code` | `String` | Có | ⭐ UNIQUE | Mã định danh tự sinh (`LP01`, `LP02`...) |
| 4 | `defaultDays` | `Int` | Có | Mặc định: `12` | Số ngày mặc định của loại phép |
| 5 | `paid` | `Boolean` | Có | Mặc định: `true` | Có được hưởng lương hay không |
| 6 | `carryForward` | `Boolean` | Có | Mặc định: `true` | Cho phép chuyển tồn sang năm sau hay không |
| 7 | `status` | `String` | Có | Mặc định: `"Hoạt động"` | Trạng thái áp dụng (`Hoạt động`, `Tạm dừng`) |
| 8 | `deductAnnualLeave` | `Boolean` | Có | Mặc định: `true` | Có trừ vào Quỹ phép năm (12 ngày) hay không |
| 9 | `paidBy` | `String` | Có | Mặc định: `"COMPANY"` | Đơn vị chi trả (`COMPANY`, `SOCIAL_INSURANCE`, `NONE`) |
| 10 | `maxDaysPerOccasion` | `Int` | Cho phép Null | Thuộc tính thường | Giới hạn ngày tối đa mỗi lần nghỉ (Điều 115 BLLĐ) |
| 11 | `requiresAttachment` | `Boolean` | Có | Mặc định: `false` | Bắt buộc đính kèm tệp minh chứng hay không |

---

## 2.25. Bảng `LeavePolicy`: Chính sách nghỉ phép
> **Mô tả chức năng:** Quy định công thức tích lũy phép theo thâm niên công tác.  
> **Tổng số cột/trường:** 6 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 3 | `type` | `String` | Có | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 4 | `seniority` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin seniority của bản ghi |
| 5 | `extraDays` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin extraDays của bản ghi |
| 6 | `maxDays` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin maxDays của bản ghi |

---

## 2.26. Bảng `OTRequest`: Đăng ký làm thêm giờ
> **Mô tả chức năng:** Đơn xin làm thêm giờ OT (`requestHours`, `actualHours`), kiểm tra 3 trần BLLĐ (4h/ngày, 40h/tháng, 200h/năm); hệ số 150%, 200%, 300% tính tự động khi chạy bảng lương.  
> **Tổng số cột/trường:** 7 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 3 | `date` | `DateTime` | Có | Thuộc tính thường | Dữ liệu thông tin date của bản ghi |
| 4 | `requestHours` | `Decimal` | Có | Thuộc tính thường | Dữ liệu thông tin requestHours của bản ghi |
| 5 | `actualHours` | `Decimal` | Có | Mặc định: `0` | Dữ liệu thông tin actualHours của bản ghi |
| 6 | `status` | `RequestStatus` | Có | Mặc định: `PENDING` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 7 | `reason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |

---

## 2.27. Bảng `PayrollPeriod`: Kỳ bảng lương
> **Mô tả chức năng:** Kỳ tính lương theo tháng, quản lý trạng thái tính nháp và khóa sổ vĩnh viễn (Locked).  
> **Tổng số cột/trường:** 4 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `monthYear` | `String` | Có | ⭐ UNIQUE | Dữ liệu thông tin monthYear của bản ghi |
| 3 | `standardWorkingDays` | `Int` | Có | Thuộc tính thường | Dữ liệu thông tin standardWorkingDays của bản ghi |
| 4 | `status` | `PayrollStatus` | Có | Mặc định: `DRAFT` | Trạng thái hoạt động / phê duyệt của bản ghi |

---

## 2.28. Bảng `Payslip`: Phiếu lương nhân viên
> **Mô tả chức năng:** Phiếu lương chuẩn LLA: lương theo ngày công, phụ cấp cố định, 3 quỹ bảo hiểm (BHXH 8%, BHYT 1.5%, BHTN 1%), Quỹ Công đoàn (100k), `taxDeduction = 0` (không trừ PIT) và Net thực nhận.  
> **Tổng số cột/trường:** 10 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 3 | `payrollPeriodId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến Kỳ lương (`PayrollPeriod.id`) |
| 4 | `actualWorkingDays` | `Decimal` | Có | Thuộc tính thường | Tổng số ngày công thực tế hưởng lương |
| 5 | `baseSalary` | `Decimal` | Có | Thuộc tính thường | Mức lương cơ bản thỏa thuận ghi trong hợp đồng (VNĐ) |
| 6 | `grossSalary` | `Decimal` | Có | Thuộc tính thường | Tổng thu nhập Gross trước khi khấu trừ bảo hiểm, tạm ứng & công đoàn |
| 7 | `insuranceDeduction` | `Decimal` | Có | Mặc định: `0` | Tổng khấu trừ 3 quỹ BHXH (8%), BHYT (1.5%), BHTN (1%) |
| 8 | `taxDeduction` | `Decimal` | Có | Mặc định: `0` | Thuế TNCN (động cơ LLA hiện đặt cố định bằng `0`) |
| 9 | `leaveClawback` | `Decimal` | Có | Mặc định: `0` | Khấu trừ / truy thu ngày nghỉ vượt quỹ phép |
| 10 | `netSalary` | `Decimal` | Có | Thuộc tính thường | Thu nhập thực nhận chuyển khoản (`companyPayout - advanceAmount - unionFee`) |

---

## 2.29. Bảng `PayslipDetail`: Chi tiết mục lương & LLA Meta
> **Mô tả chức năng:** Bóc tách chi tiết khoản mục, lưu dữ liệu JSON 16 cột LLA (`type = 'LLA_META'`) và trạng thái giữ lương (`PAYMENT_HOLD` / `PAYMENT_UNLOCKED`).  
> **Tổng số cột/trường:** 5 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `payslipId` | `String` | Có | 🔗 FOREIGN KEY | Dữ liệu thông tin payslipId của bản ghi |
| 3 | `type` | `String` | Có | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 4 | `amount` | `Decimal` | Có | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 5 | `description` | `String` | Có | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |

---

## 2.30. Bảng `Allowance`: Danh mục phụ cấp (Schema dự phòng)
> **Mô tả chức năng:** Bảng danh mục phụ cấp định nghĩa trong schema (động cơ LLA hiện sử dụng `DEFAULT_FIXED_ALLOWANCE` trong `SystemSetting`).  
> **Tổng số cột/trường:** 4 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 3 | `amount` | `Decimal` | Có | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 4 | `isTaxable` | `Boolean` | Có | Mặc định: `false` | Cờ trạng thái nhị phân (Đúng/Sai) |

---

## 2.31. Bảng `TaxBracket`: Biểu thuế TNCN (Schema dự phòng)
> **Mô tả chức năng:** Bảng biểu thuế lũy tiến trong schema (hiện không áp dụng do động cơ LLA đặt `taxDeduction = 0`).  
> **Tổng số cột/trường:** 5 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `tier` | `Int` | Có | Thuộc tính thường | Dữ liệu thông tin tier của bản ghi |
| 3 | `minIncome` | `Decimal` | Có | Thuộc tính thường | Dữ liệu thông tin minIncome của bản ghi |
| 4 | `maxIncome` | `Decimal` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin maxIncome của bản ghi |
| 5 | `taxRate` | `Decimal` | Có | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |

---

## 2.32. Bảng `JobPosting`: Chiến dịch tuyển dụng
> **Mô tả chức năng:** Tin tuyển dụng công khai, chỉ tiêu tuyển, mô tả công việc và hạn nhận hồ sơ.  
> **Tổng số cột/trường:** 18 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `title` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin title của bản ghi |
| 3 | `description` | `String` | Có | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 4 | `amount` | `Int` | Có | Mặc định: `1` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 5 | `publishDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 6 | `deadline` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin deadline của bản ghi |
| 7 | `status` | `String` | Có | Mặc định: `"DRAFT"` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 8 | `salaryRange` | `String` | Cho phép Null | Thuộc tính thường | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 9 | `jobType` | `String` | Có | Mặc định: `"Full-time"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 10 | `level` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin level của bản ghi |
| 11 | `location` | `String` | Cho phép Null | Mặc định: `"Hà Nội"` | Dữ liệu thông tin location của bản ghi |
| 12 | `workplaceType` | `String` | Cho phép Null | Mặc định: `"On-site"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 13 | `experienceLevel` | `String` | Cho phép Null | Mặc định: `"Không yêu cầu"` | Dữ liệu thông tin experienceLevel của bản ghi |
| 14 | `recruitmentReason` | `String` | Cho phép Null | Mặc định: `"EXPANSION"` | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 15 | `recruiterName` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin recruiterName của bản ghi |
| 16 | `targetStartDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 17 | `departmentId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Phòng ban (Department.id) |
| 18 | `positionId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Chức danh (Position.id) |

---

## 2.33. Bảng `Candidate`: Hồ sơ ứng viên ATS
> **Mô tả chức năng:** Hồ sơ ứng viên nộp CV, quản lý tiến trình qua 7 trạng thái `CandidateStatus`, ràng buộc duy nhất `@@unique([email, jobPostingId])` cùng các index `(email, jobPostingId, status)`.  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 3 | `email` | `String` | Có | Thuộc tính thường | Địa chỉ email công vụ / cá nhân |
| 4 | `phone` | `String` | Cho phép Null | Thuộc tính thường | Số điện thoại liên hệ |
| 5 | `cvUrl` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin cvUrl của bản ghi |
| 6 | `jobPostingId` | `String` | Có | 🔗 FOREIGN KEY | Dữ liệu thông tin jobPostingId của bản ghi |
| 7 | `status` | `CandidateStatus` | Có | Mặc định: `APPLIED` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 8 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |

---

## 2.34. Bảng `CandidateUser`: Tài khoản ứng viên
> **Mô tả chức năng:** Tài khoản đăng nhập cổng tuyển dụng công khai dành cho ứng viên.  
> **Tổng số cột/trường:** 8 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `email` | `String` | Có | ⭐ UNIQUE | Địa chỉ email công vụ / cá nhân |
| 3 | `password` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin password của bản ghi |
| 4 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 5 | `phone` | `String` | Cho phép Null | Thuộc tính thường | Số điện thoại liên hệ |
| 6 | `isVerified` | `Boolean` | Có | Mặc định: `true` | Cờ trạng thái nhị phân (Đúng/Sai) |
| 7 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 8 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.35. Bảng `CandidateVerificationOtp`: Mã xác thực OTP
> **Mô tả chức năng:** Mã OTP 6 số gửi qua Email để xác thực khi ứng viên đăng ký tài khoản trên Cổng Tuyển dụng (hạn 5 phút, chờ gửi lại 60 giây, đếm số lần nhập sai chống dò mã).  
> **Tổng số cột/trường:** 6 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `email` | `String` | Có | ⭐ UNIQUE | Địa chỉ email đăng ký tài khoản ứng viên |
| 3 | `otp` | `String` | Có | Thuộc tính thường | Mã OTP 6 chữ số xác thực email |
| 4 | `expiresAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm hết hạn mã OTP (sau 5 phút) |
| 5 | `failedAttempts` | `Int` | Có | Mặc định: `0` | Số lần nhập sai mã OTP liên tiếp (chống brute-force) |
| 6 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo mã OTP (kiểm tra cooldown 60 giây) |

---

## 2.36. Bảng `PreOnboardingProfile`: Hồ sơ tự kê khai
> **Mô tả chức năng:** Dữ liệu sơ yếu lý lịch, CCCD 12 số, số tài khoản ngân hàng và xác nhận đồng thuận xử lý dữ liệu cá nhân do ứng viên tự nhập trước ngày nhận việc.  
> **Tổng số cột/trường:** 19 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `candidateId` | `String` | Có | ⭐ UNIQUE | 🔗 FOREIGN KEY | Dữ liệu thông tin candidateId của bản ghi |
| 3 | `cccd` | `String` | Cho phép Null | Thuộc tính thường | Số Căn cước công dân / Mã định danh cá nhân |
| 4 | `gender` | `String` | Cho phép Null | Thuộc tính thường | Giới tính (Nam, Nữ, Khác) |
| 5 | `dateOfBirth` | `DateTime` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin dateOfBirth của bản ghi |
| 6 | `address` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin address của bản ghi |
| 7 | `nationality` | `String` | Cho phép Null | Mặc định: `"Việt Nam"` | Dữ liệu thông tin nationality của bản ghi |
| 8 | `maritalStatus` | `String` | Cho phép Null | Thuộc tính thường | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 9 | `taxCode` | `String` | Cho phép Null | Thuộc tính thường | Mã số thuế thu nhập cá nhân |
| 10 | `bankName` | `String` | Cho phép Null | Thuộc tính thường | Tên ngân hàng mở tài khoản |
| 11 | `bankAccount` | `String` | Cho phép Null | Thuộc tính thường | Số tài khoản ngân hàng nhận lương |
| 12 | `socialInsurance` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin socialInsurance của bản ghi |
| 13 | `healthInsurance` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin healthInsurance của bản ghi |
| 14 | `emergencyContactName` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactName của bản ghi |
| 15 | `emergencyContactPhone` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactPhone của bản ghi |
| 16 | `emergencyContactRelation` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin emergencyContactRelation của bản ghi |
| 17 | `dataConsent` | `Boolean` | Có | Mặc định: `true` | Xác nhận đồng thuận xử lý dữ liệu cá nhân (NĐ 13/2023/NĐ-CP) |
| 18 | `dataConsentAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời điểm ứng viên tích chọn đồng ý xử lý dữ liệu cá nhân |
| 19 | `submittedAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm ứng viên gửi hoàn tất hồ sơ tự kê khai |

---

## 2.37. Bảng `InterviewRound`: Vòng phỏng vấn
> **Mô tả chức năng:** Lịch phỏng vấn chi tiết: Thời gian, phòng họp, Hội đồng phỏng vấn và trạng thái.  
> **Tổng số cột/trường:** 11 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `candidateId` | `String` | Có | 🔗 FOREIGN KEY | Dữ liệu thông tin candidateId của bản ghi |
| 3 | `interviewerId` | `String` | Có | Thuộc tính thường | Tham chiếu logic mã nhân sự phỏng vấn (`Employee.id`, không ràng buộc FK cứng) |
| 4 | `roundName` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin roundName của bản ghi |
| 5 | `scheduledAt` | `DateTime` | Có | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 6 | `status` | `String` | Có | Mặc định: `"PENDING_CONFIRMATION"` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 7 | `location` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin location của bản ghi |
| 8 | `candidateResponse` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin candidateResponse của bản ghi |
| 9 | `respondedAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 10 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 11 | `expiresAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |

---

## 2.38. Bảng `CandidateFeedback`: Phiếu chấm điểm
> **Mô tả chức năng:** Đánh giá độc lập của người phỏng vấn: điểm số nguyên thang `1-10` (`BR-REC-03-03`) và nhận xét đánh giá chi tiết.  
> **Tổng số cột/trường:** 4 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `interviewRoundId` | `String` | Có | 🔗 FOREIGN KEY | Dữ liệu thông tin interviewRoundId của bản ghi |
| 3 | `score` | `Int` | Có | Thuộc tính thường | Dữ liệu thông tin score của bản ghi |
| 4 | `comments` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin comments của bản ghi |

---

## 2.39. Bảng `JobOffer`: Thư mời nhận việc
> **Mô tả chức năng:** Thư mời Offer chuẩn Điều 26 BLLĐ (Lương thử việc theo tham số `PROBATION_SALARY_PERCENT`, mặc định 85%) kèm thời hạn phản hồi cấu hình qua `OFFER_EXPIRY_DAYS` (mặc định 3 ngày).  
> **Tổng số cột/trường:** 12 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `candidateId` | `String` | Có | ⭐ UNIQUE | 🔗 FOREIGN KEY | Dữ liệu thông tin candidateId của bản ghi |
| 3 | `baseSalary` | `Decimal` | Có | Thuộc tính thường | Mức lương cơ bản thỏa thuận ghi trong hợp đồng (VNĐ) |
| 4 | `probationRate` | `Int` | Có | Mặc định: `85` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 5 | `startDate` | `DateTime` | Có | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 6 | `contractType` | `String` | Cho phép Null | Mặc định: `"PROBATION"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 7 | `notes` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 8 | `declineReason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 9 | `respondedAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 10 | `status` | `OfferStatus` | Có | Mặc định: `PENDING` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 11 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 12 | `expiresAt` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |

---

## 2.40. Bảng `ReviewCycle`: Chu kỳ đánh giá KPI
> **Mô tả chức năng:** Đợt đánh giá hiệu suất định kỳ theo Quý hoặc Năm.  
> **Tổng số cột/trường:** 6 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Tên chu kỳ đánh giá (ví dụ: Q1 2026) |
| 3 | `startDate` | `DateTime` | Có | Thuộc tính thường | Ngày bắt đầu chu kỳ |
| 4 | `endDate` | `DateTime` | Có | Thuộc tính thường | Ngày kết thúc chu kỳ |
| 5 | `status` | `String` | Có | Mặc định: `"ACTIVE"` | Trạng thái chu kỳ đánh giá |
| 6 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi |

---

## 2.41. Bảng `KPI`: Mục tiêu KPI cá nhân
> **Mô tả chức năng:** Mục tiêu cụ thể, chỉ số đo lường (KPI), trọng số, chiều đánh giá và minh chứng của từng nhân viên.  
> **Tổng số cột/trường:** 16 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 3 | `reviewCycleId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến chu kỳ đánh giá (`ReviewCycle.id`) |
| 4 | `description` | `String` | Có | Thuộc tính thường | Mô tả chỉ tiêu công việc |
| 5 | `target` | `Decimal` | Có | Thuộc tính thường | Chỉ tiêu mục tiêu cần đạt |
| 6 | `achieved` | `Decimal` | Có | Mặc định: `0` | Kết quả thực tế đạt được |
| 7 | `unit` | `String` | Cho phép Null | Mặc định: `"%"` | Đơn vị đo lường chỉ tiêu |
| 8 | `weight` | `Decimal` | Cho phép Null | Mặc định: `20` | Trọng số phần trăm của tiêu chí |
| 9 | `category` | `String` | Cho phép Null | Mặc định: `"OUTPUT"` | Phân loại nhóm tiêu chí KPI |
| 10 | `direction` | `String` | Cho phép Null | Mặc định: `"HIGHER_IS_BETTER"` | Chiều đánh giá (`HIGHER_IS_BETTER`, `LOWER_IS_BETTER`, `BOOLEAN`) |
| 11 | `maxScoreCap` | `Decimal` | Cho phép Null | Mặc định: `120` | Điểm trần tối đa cho phép |
| 12 | `minScoreFloor` | `Decimal` | Cho phép Null | Mặc định: `0` | Điểm sàn tối thiểu |
| 13 | `period` | `String` | Cho phép Null | Mặc định: `"Q3-2026"` | Kỳ áp dụng chỉ tiêu |
| 14 | `status` | `String` | Cho phép Null | Mặc định: `"IN_PROGRESS"` | Trạng thái thực hiện KPI |
| 15 | `evidenceUrl` | `String` | Cho phép Null | Thuộc tính thường | Đường dẫn tài liệu minh chứng |
| 16 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi |

---

## 2.42. Bảng `PerformanceReview`: Phiếu đánh giá KPI
> **Mô tả chức năng:** Tổng hợp điểm tự chấm, điểm quản lý và xếp loại A/B/C/D theo ngưỡng điểm (`>=90` A, `>=75` B, `>=60` C, `<60` D).  
> **Tổng số cột/trường:** 14 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4, mặc định `uuid()`) |
| 2 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (`Employee.id`) |
| 3 | `reviewCycleId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Chu kỳ (`ReviewCycle.id`) |
| 4 | `score` | `Decimal` | Có | Mặc định: `0` | Tổng điểm đánh giá cuối cùng |
| 5 | `kpiScore` | `Decimal` | Cho phép Null | Mặc định: `0` | Điểm phần mục tiêu KPI |
| 6 | `competencyScore` | `Decimal` | Cho phép Null | Mặc định: `0` | Điểm phần năng lực |
| 7 | `kpiWeight` | `Decimal` | Cho phép Null | Mặc định: `70` | Tỷ trọng điểm KPI (%) |
| 8 | `competencyWeight` | `Decimal` | Cho phép Null | Mặc định: `30` | Tỷ trọng điểm năng lực (%) |
| 9 | `selfScore` | `Decimal` | Cho phép Null | Mặc định: `0` | Điểm tự đánh giá của nhân viên |
| 10 | `selfComments` | `String (Text)` | Cho phép Null | Thuộc tính thường | Nhận xét tự đánh giá của nhân viên |
| 11 | `finalGrade` | `String` | Cho phép Null | Mặc định: `"B"` | Xếp loại cuối kỳ (`A`, `B`, `C`, `D`) |
| 12 | `comments` | `String (Text)` | Cho phép Null | Thuộc tính thường | Nhận xét đánh giá của quản lý |
| 13 | `status` | `String` | Cho phép Null | Mặc định: `"PENDING"` | Trạng thái phiếu (`PENDING`, `SELF_EVALUATED`, `COMPLETED`) |
| 14 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi |

---

## 2.43. Bảng `KPITemplate`: Mẫu tiêu chí KPI
> **Mô tả chức năng:** Khung tiêu chí và trọng số KPI mẫu theo từng phòng ban và chức danh.  
> **Tổng số cột/trường:** 9 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `name` | `String` | Có | Thuộc tính thường | Tên bộ mẫu tiêu chí KPI (ví dụ: Mẫu KPI Developer Q1) |
| 3 | `department` | `String` | Có | Thuộc tính thường | Phòng ban áp dụng bộ mẫu tiêu chí |
| 4 | `positionId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu vị trí chức danh (`Position.id`) |
| 5 | `criteria` | `Int` | Có | Mặc định: `1` | Số lượng tiêu chuẩn trong bộ mẫu |
| 6 | `weight` | `String` | Có | Mặc định: `"100%"` | Tổng tỷ lệ trọng số chuẩn hóa (Bắt buộc đạt 100%) |
| 7 | `status` | `String` | Có | Mặc định: `"Active"` | Trạng thái sử dụng (`Active` / `Inactive`) |
| 8 | `items` | `String (Text)` | Cho phép Null | Thuộc tính thường | JSON danh sách tiêu chí con `[{ title, category, target, unit, weight, direction, maxScoreCap, description }]` |
| 9 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi |

---

## 2.44. Bảng `Asset`: Danh mục tài sản thiết bị
> **Mô tả chức năng:** Quản lý thiết bị Laptop, màn hình, thẻ từ: Mã tài sản, số seri, nguyên giá, tình trạng.  
> **Tổng số cột/trường:** 15 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `code` | `String` | Có | ⭐ UNIQUE | Mã nghiệp vụ duy nhất (Mã nhân viên, mã phòng, mã chức danh...) |
| 3 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 4 | `category` | `AssetCategory` | Có | Mặc định: `LAPTOP` | Dữ liệu thông tin category của bản ghi |
| 5 | `serialNumber` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin serialNumber của bản ghi |
| 6 | `price` | `Decimal` | Có | Mặc định: `0` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 7 | `purchaseDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 8 | `supplier` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin supplier của bản ghi |
| 9 | `status` | `AssetStatus` | Có | Mặc định: `AVAILABLE` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 10 | `condition` | `String` | Cho phép Null | Mặc định: `"Mới 100%"` | Dữ liệu thông tin condition của bản ghi |
| 11 | `location` | `String` | Cho phép Null | Mặc định: `"Kho CNTT - Tầng 5"` | Dữ liệu thông tin location của bản ghi |
| 12 | `notes` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 13 | `isDeleted` | `Boolean` | Có | Mặc định: `false` | Cờ trạng thái nhị phân (Đúng/Sai) |
| 14 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 15 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.45. Bảng `AssetAssignment`: Biên bản cấp phát/thu hồi
> **Mô tả chức năng:** Lưu vết bàn giao BM-01 khi nhận việc và thu hồi BM-02 khi thôi việc, xử lý bồi thường Điều 129.  
> **Tổng số cột/trường:** 19 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `assetId` | `String` | Cho phép Null | 🔗 FOREIGN KEY | Dữ liệu thông tin assetId của bản ghi |
| 3 | `employeeId` | `String` | Có | 🔗 FOREIGN KEY | Khóa ngoại tham chiếu đến bảng Nhân viên (Employee.id) |
| 4 | `assignedDate` | `DateTime` | Có | Mặc định: `now()` | Thời gian ghi nhận mốc nghiệp vụ |
| 5 | `returnedDate` | `DateTime` | Cho phép Null | Thuộc tính thường | Thời gian ghi nhận mốc nghiệp vụ |
| 6 | `status` | `AssignmentStatus` | Có | Mặc định: `ACTIVE` | Trạng thái hoạt động / phê duyệt của bản ghi |
| 7 | `conditionOnAssign` | `String` | Cho phép Null | Mặc định: `"Hoạt động tốt, nguyên tem bảo hành"` | Dữ liệu thông tin conditionOnAssign của bản ghi |
| 8 | `conditionOnReturn` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin conditionOnReturn của bản ghi |
| 9 | `handoverDocCode` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin handoverDocCode của bản ghi |
| 10 | `compensationAmount` | `Decimal` | Cho phép Null | Mặc định: `0` | Giá trị số tiền / Tỷ lệ định lượng (VNĐ / %) |
| 11 | `compensationReason` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 12 | `securityWiped` | `Boolean` | Có | Mặc định: `true` | Dữ liệu thông tin securityWiped của bản ghi |
| 13 | `dataWipeNotes` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 14 | `notes` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 15 | `itemsJson` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin itemsJson của bản ghi |
| 16 | `handoverPerson` | `String` | Cho phép Null | Mặc định: `"Đỗ Thị Nguyệt"` | Dữ liệu thông tin handoverPerson của bản ghi |
| 17 | `handoverPersonRole` | `String` | Cho phép Null | Mặc định: `"Hành chính - Kế toán"` | Dữ liệu thông tin handoverPersonRole của bản ghi |
| 18 | `createdAt` | `DateTime` | Có | Mặc định: `now()` | Thời điểm khởi tạo bản ghi trong hệ thống |
| 19 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

## 2.46. Bảng `SystemSetting`: Tham số hệ thống động
> **Mô tả chức năng:** Cấu hình tham số nghiệp vụ toàn cục: tỷ lệ BHXH/BHYT/BHTN + trần + trễ 3 tháng, Công đoàn, Phụ cấp cố định, Thứ 7 cách tuần, OT, Phép, Tuyển dụng, KPI và khóa an ninh 18h (không còn tham số giảm trừ gia cảnh PIT).  
> **Tổng số cột/trường:** 9 trường dữ liệu.

| STT | Tên trường (Field) | Kiểu dữ liệu | Bắt buộc | Ràng buộc / Khóa | Ý nghĩa nghiệp vụ & Ràng buộc dữ liệu |
| :-: | :--- | :--- | :---: | :--- | :--- |
| 1 | `id` | `String` | Có | 🔑 PRIMARY KEY | Mặc định: `uuid()` | Khóa chính định danh duy nhất (UUIDv4) |
| 2 | `category` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin category của bản ghi |
| 3 | `key` | `String` | Có | ⭐ UNIQUE | Dữ liệu thông tin key của bản ghi |
| 4 | `name` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin name của bản ghi |
| 5 | `value` | `String` | Có | Thuộc tính thường | Dữ liệu thông tin value của bản ghi |
| 6 | `dataType` | `String` | Có | Mặc định: `"NUMBER"` | Trạng thái nghiệp vụ theo định dạng danh mục Enum `String` |
| 7 | `description` | `String` | Cho phép Null | Thuộc tính thường | Ghi chú, lý do hoặc diễn giải nghiệp vụ |
| 8 | `unit` | `String` | Cho phép Null | Thuộc tính thường | Dữ liệu thông tin unit của bản ghi |
| 9 | `updatedAt` | `DateTime` | Có | Thuộc tính thường | Thời điểm cập nhật bản ghi gần nhất |

---

# PHẦN 3: CHI TIẾT CÁC MỐI QUAN HỆ THỰC THỂ (RELATIONSHIPS & CARDINALITIES)

Dưới đây là danh mục toàn bộ các mối quan hệ ràng buộc khóa ngoại (Foreign Keys) giữa các bảng thực thể trong hệ thống, đảm bảo tính toàn vẹn tham chiếu tuyệt đối:

| STT | Bảng nguồn (N) | Cột Khóa ngoại (FK) | Bảng đích (1) | Khóa chính tham chiếu (PK) | Bản số quan hệ | Hành vi xóa (On Delete) | Ý nghĩa nghiệp vụ của mối quan hệ |
| :-: | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **01** | `Account` | `employeeId` | `Employee` | `id` | `1 : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `Account` phải trực thuộc một `Employee` xác thực. |
| **02** | `Account` | `roleId` | `Role` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `Account` phải trực thuộc một `Role` xác thực. |
| **03** | `RolePermission` | `roleId` | `Role` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `RolePermission` phải trực thuộc một `Role` xác thực. |
| **04** | `RolePermission` | `permissionId` | `Permission` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `RolePermission` phải trực thuộc một `Permission` xác thực. |
| **05** | `Department` | `parentId` | `Department` | `id` | `N : 1` | SET NULL / RESTRICT | Quan hệ phân cấp cây phòng ban cha-con (`DepartmentHierarchy`). |
| **06** | `Position` | `departmentId` | `Department` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `Position` thuộc về một `Department`. |
| **07** | `Employee` | `departmentId` | `Department` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Mỗi nhân viên thuộc về một Phòng ban cụ thể. |
| **08** | `Employee` | `positionId` | `Position` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Mỗi nhân viên được gán một Vị trí chức danh tương ứng với dải lương. |
| **09** | `Employee` | `managerId` | `Employee` | `id` | `N : 1` | SET NULL / RESTRICT | Quan hệ tự tham chiếu quản lý trực tiếp (`DirectManagement`). |
| **10** | `ProfileChangeRequest` | `employeeId` | `Employee` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Ràng buộc mỗi bản ghi `ProfileChangeRequest` thuộc một `Employee` (`onDelete: Cascade`). |
| **11** | `Decision` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Ràng buộc mỗi bản ghi `Decision` thuộc một `Employee`. |
| **12** | `Decision` | `newDepartmentId` | `Department` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phòng ban đích của Quyết định (`Department.id`). |
| **13** | `Decision` | `newPositionId` | `Position` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Chức danh đích của Quyết định (`Position.id`). |
| **14** | `Relative` | `employeeId` | `Employee` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Hồ sơ thân nhân gắn theo nhân viên (`onDelete: Cascade`). |
| **15** | `Degree` | `employeeId` | `Employee` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Bằng cấp gắn theo nhân viên (`onDelete: Cascade`). |
| **16** | `Certificate` | `employeeId` | `Employee` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Chứng chỉ gắn theo nhân viên (`onDelete: Cascade`). |
| **17** | `OnboardingTask` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Nhiệm vụ hội nhập / bàn giao gắn với nhân viên (`Employee.id`). |
| **18** | `EmploymentHistory` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Lịch sử công tác gắn với nhân viên. |
| **19** | `EmploymentHistory` | `departmentId` | `Department` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phòng ban trong lịch sử công tác. |
| **20** | `EmploymentHistory` | `positionId` | `Position` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Chức danh trong lịch sử công tác. |
| **21** | `Contract` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Hợp đồng lao động gắn với nhân viên. |
| **22** | `ContractAppendix` | `contractId` | `Contract` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Phụ lục hợp đồng gắn với hợp đồng gốc (`onDelete: Cascade`). |
| **23** | `Attendance` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Dữ liệu chấm công hàng ngày gắn với nhân viên. |
| **24** | `AttendanceAdjustment` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Giải trình công gắn với nhân viên. |
| **25** | `LeaveBalance` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Quỹ phép năm theo nhân viên. |
| **26** | `LeaveRequest` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Đơn nghỉ phép theo nhân viên. |
| **27** | `LeaveRequest` | `leaveTypeId` | `LeaveTypeConfig` | `id` | `N : 1` | SET NULL / RESTRICT | Phân loại chi tiết theo cấu hình loại phép (`leaveTypeId`). |
| **28** | `OTRequest` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Đơn đăng ký làm thêm giờ theo nhân viên. |
| **29** | `Payslip` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phiếu lương của nhân viên. |
| **30** | `Payslip` | `payrollPeriodId` | `PayrollPeriod` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phiếu lương thuộc kỳ bảng lương tháng cụ thể. |
| **31** | `PayslipDetail` | `payslipId` | `Payslip` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Chi tiết khoản mục / LLA_META gắn với phiếu lương. |
| **32** | `JobPosting` | `departmentId` | `Department` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Tin tuyển dụng thuộc phòng ban. |
| **33** | `JobPosting` | `positionId` | `Position` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Tin tuyển dụng cho chức danh. |
| **34** | `Candidate` | `jobPostingId` | `JobPosting` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Hồ sơ ứng viên nộp vào tin tuyển dụng. |
| **35** | `PreOnboardingProfile` | `candidateId` | `Candidate` | `id` | `1 : 1` | CASCADE (Xóa liên đới) | Hồ sơ tự kê khai gắn ứng viên (`onDelete: Cascade`). |
| **36** | `InterviewRound` | `candidateId` | `Candidate` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Vòng phỏng vấn của ứng viên. |
| **37** | `CandidateFeedback` | `interviewRoundId` | `InterviewRound` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phiếu chấm điểm gắn với vòng phỏng vấn. |
| **38** | `JobOffer` | `candidateId` | `Candidate` | `id` | `1 : 1` | RESTRICT (Ngăn chặn xóa) | Thư mời nhận việc gắn với ứng viên. |
| **39** | `KPI` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Mục tiêu KPI cá nhân của nhân viên. |
| **40** | `KPI` | `reviewCycleId` | `ReviewCycle` | `id` | `N : 1` | SET NULL / RESTRICT | Mục tiêu KPI gắn với chu kỳ đánh giá (`reviewCycleId`). |
| **41** | `KPITemplate` | `positionId` | `Position` | `id` | `N : 1` | SET NULL / RESTRICT | Bộ mẫu KPI gắn với chức danh (`positionId`). |
| **42** | `PerformanceReview` | `employeeId` | `Employee` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phiếu đánh giá của nhân viên. |
| **43** | `PerformanceReview` | `reviewCycleId` | `ReviewCycle` | `id` | `N : 1` | RESTRICT (Ngăn chặn xóa) | Phiếu đánh giá thuộc chu kỳ KPI. |
| **44** | `AssetAssignment` | `assetId` | `Asset` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Biên bản bàn giao/thu hồi theo tài sản (`onDelete: Cascade`). |
| **45** | `AssetAssignment` | `employeeId` | `Employee` | `id` | `N : 1` | CASCADE (Xóa liên đới) | Biên bản bàn giao/thu hồi theo nhân viên (`onDelete: Cascade`). |

---

# PHẦN 4: SƠ ĐỒ THỰC THỂ HOÀN CHỈNH (COMPLETE MASTER MERMAID ERD)

## 4.1. SƠ ĐỒ ERD TỔNG THỂ TOÀN HỆ THỐNG (MASTER SYSTEM ERD)
> Sơ đồ thể hiện toàn bộ 46 thực thể và cấu trúc liên kết mạng lưới lấy thực thể `Employee` làm trọng tâm điều phối.

```mermaid
erDiagram
    %% PHÂN CỤM 1: CƠ CẤU TỔ CHỨC VÀ NHÂN VIÊN HUB
    Department ||--o{ Department : "parent_of"
    Department ||--o{ Position : "has_positions"
    Department ||--o{ Employee : "employs"
    Position ||--o{ Employee : "assigned_to"
    Employee ||--o{ Employee : "manages"
    Employee ||--o| Account : "has_login"
    Role ||--o{ Account : "assigned_role"
    Role ||--o{ RolePermission : "has_permissions"
    Permission ||--o{ RolePermission : "granted_to"

    %% PHÂN CỤM 2: HỒ SƠ 360, THÂN NHÂN VÀ QUYẾT ĐỊNH
    Employee ||--o{ Relative : "has_dependents"
    Employee ||--o{ Degree : "holds_degrees"
    Employee ||--o{ Certificate : "holds_certs"
    Employee ||--o{ EmploymentHistory : "career_steps"
    Department ||--o{ EmploymentHistory : "history_dept"
    Position ||--o{ EmploymentHistory : "history_position"
    Employee ||--o{ ProfileChangeRequest : "requests_changes"
    Employee ||--o{ Decision : "subject_of_decision"
    Department ||--o{ Decision : "dest_dept"
    Position ||--o{ Decision : "dest_position"

    %% PHÂN CỤM 3: HỢP ĐỒNG LAO ĐỘNG
    Employee ||--o{ Contract : "signs_contract"
    Contract ||--o{ ContractAppendix : "has_appendices"

    %% PHÂN CỤM 4: TUYỂN DỤNG ATS VÀ ONBOARDING
    Department ||--o{ JobPosting : "recruits_for"
    Position ||--o{ JobPosting : "job_position"
    JobPosting ||--o{ Candidate : "applied_by"
    Candidate ||--o{ InterviewRound : "interviewed_in"
    InterviewRound ||--o{ CandidateFeedback : "feedback_scores"
    Candidate ||--o| JobOffer : "receives_offer"
    Candidate ||--o| PreOnboardingProfile : "submits_preonboarding"
    Employee ||--o{ OnboardingTask : "assigned_tasks"

    %% PHÂN CỤM 5: CHẤM CÔNG, NGHỈ PHÉP VÀ LÀM THÊM GIỜ OT
    Employee ||--o{ Attendance : "checkin_records"
    Employee ||--o{ AttendanceAdjustment : "adjustments"
    Employee ||--o{ LeaveBalance : "leave_balances"
    Employee ||--o{ LeaveRequest : "submits_leave"
    LeaveTypeConfig ||--o{ LeaveRequest : "request_type"
    Employee ||--o{ OTRequest : "submits_ot"
    Shift {
        string id PK
    }
    Holiday {
        string id PK
    }
    LeavePolicy {
        string id PK
    }

    %% PHÂN CỤM 6: ĐÁNH GIÁ HIỆU SUẤT KPI VÀ TIỀN LƯƠNG
    Position ||--o{ KPITemplate : "position_templates"
    ReviewCycle ||--o{ PerformanceReview : "cycle_reviews"
    ReviewCycle ||--o{ KPI : "cycle_kpis"
    Employee ||--o{ PerformanceReview : "reviewed_employee"
    Employee ||--o{ KPI : "personal_kpis"
    PayrollPeriod ||--o{ Payslip : "period_payslips"
    Employee ||--o{ Payslip : "receives_payslip"
    Payslip ||--o{ PayslipDetail : "breakdown_items"
    Allowance {
        string id PK
    }
    TaxBracket {
        string id PK
    }

    %% PHÂN CỤM 7: TÀI SẢN VÀ THIẾT BỊ IT
    Asset ||--o{ AssetAssignment : "assignment_logs"
    Employee ||--o{ AssetAssignment : "assigned_employee"

    %% PHÂN CỤM 8: BẢNG HỆ THỐNG ĐỘC LẬP (KHÔNG FK CỨNG)
    AuditLog {
        string id PK
    }
    SystemSetting {
        string id PK
    }
    CandidateUser {
        string id PK
    }
    CandidateVerificationOtp {
        string id PK
    }
```

---

## 4.2. SƠ ĐỒ ERD PHÂN CỤM: CƠ CẤU TỔ CHỨC, NHÂN SỰ VÀ BẢO MẬT PHÂN QUYỀN
```mermaid
erDiagram
    Department {
        string id PK
        string code UK
        string name
        int quota
        string parentId FK
        string managerId
    }
    Position {
        string id PK
        string code UK
        string title
        int minSalary
        int maxSalary
        string departmentId FK
    }
    Employee {
        string id PK
        string code UK
        string fullName
        string cccd UK
        string departmentId FK
        string positionId FK
        string managerId FK
        string status
    }
    Account {
        string id PK
        string username UK
        boolean isActive
        boolean mustChangePassword
        string employeeId FK,UK
        string roleId FK
    }
    Role {
        string id PK
        string name UK
    }
    Permission {
        string id PK
        string action UK
    }
    RolePermission {
        string roleId PK,FK
        string permissionId PK,FK
    }
    AuditLog {
        string id PK
        string action
        string tableName
        string recordId
        string accountId
    }
    Department ||--o{ Department : "parent/child"
    Department ||--o{ Position : "has"
    Department ||--o{ Employee : "belongs_to"
    Position ||--o{ Employee : "assigned"
    Employee ||--o{ Employee : "manager/subordinates"
    Employee ||--o| Account : "authenticates"
    Role ||--o{ Account : "assigned_to"
    Role ||--o{ RolePermission : "grants"
    Permission ||--o{ RolePermission : "defines"
```

---

## 4.2.1. SƠ ĐỒ ERD PHÂN CỤM: HỒ SƠ 360°, HỢP ĐỒNG LAO ĐỘNG & QUYẾT ĐỊNH NHÂN SỰ
```mermaid
erDiagram
    Employee {
        string id PK
        string code UK
        string fullName
        string status
    }
    Department {
        string id PK
        string code UK
        string name
    }
    Position {
        string id PK
        string code UK
        string title
    }
    Contract {
        string id PK
        string contractNumber UK
        string employeeId FK
        string contractType
        decimal baseSalary
        date startDate
        date endDate
        string status
    }
    ContractAppendix {
        string id PK
        string appendixNumber UK
        string contractId FK
        string changeType
        decimal newSalary
        date effectiveDate
    }
    Decision {
        string id PK
        string decisionNumber UK
        string employeeId FK
        string type
        string newDepartmentId FK
        string newPositionId FK
        decimal newSalary
        date effectiveDate
        datetime appliedAt
        string status
    }
    ProfileChangeRequest {
        string id PK
        string employeeId FK
        string requestType
        string status
        string reviewedBy
    }
    OnboardingTask {
        string id PK
        string employeeId FK
        string category
        string taskName
        boolean isCompleted
    }
    EmploymentHistory {
        string id PK
        string employeeId FK
        string departmentId FK
        string positionId FK
        decimal salary
        date effectiveDate
    }
    Relative {
        string id PK
        string employeeId FK
        string fullName
        string relation
        boolean isDependent
    }
    Degree {
        string id PK
        string employeeId FK
        string degreeName
        string major
        int gradYear
    }
    Certificate {
        string id PK
        string employeeId FK
        string name
        string issuedBy
        date expiryDate
    }
    Employee ||--o{ Contract : "signs"
    Contract ||--o{ ContractAppendix : "has_appendices"
    Employee ||--o{ Decision : "subject_of"
    Department ||--o{ Decision : "dest_dept"
    Position ||--o{ Decision : "dest_position"
    Employee ||--o{ ProfileChangeRequest : "requests"
    Employee ||--o{ OnboardingTask : "tasks"
    Employee ||--o{ EmploymentHistory : "career_steps"
    Department ||--o{ EmploymentHistory : "history_dept"
    Position ||--o{ EmploymentHistory : "history_position"
    Employee ||--o{ Relative : "relatives"
    Employee ||--o{ Degree : "degrees"
    Employee ||--o{ Certificate : "certificates"
```

---

## 4.3. SƠ ĐỒ ERD PHÂN CỤM: TUYỂN DỤNG ATS VÀ HỘI NHẬP ONBOARDING
```mermaid
erDiagram
    JobPosting {
        string id PK
        string title
        int amount
        string status
        string departmentId FK
        string positionId FK
    }
    Candidate {
        string id PK
        string name
        string email
        string jobPostingId FK
        string status
    }
    CandidateUser {
        string id PK
        string email UK
        string name
    }
    CandidateVerificationOtp {
        string id PK
        string email UK
        string otp
        datetime expiresAt
    }
    InterviewRound {
        string id PK
        string candidateId FK
        string roundName
        datetime scheduledAt
        string status
    }
    CandidateFeedback {
        string id PK
        string interviewRoundId FK
        int score
        string comments
    }
    JobOffer {
        string id PK
        string candidateId FK,UK
        decimal baseSalary
        int probationRate
        string status
    }
    PreOnboardingProfile {
        string id PK
        string candidateId FK,UK
        string cccd
        string bankAccount
        datetime submittedAt
    }
    JobPosting ||--o{ Candidate : "receives"
    Candidate ||--o{ InterviewRound : "has_rounds"
    InterviewRound ||--o{ CandidateFeedback : "scored_by"
    Candidate ||--o| JobOffer : "receives_offer"
    Candidate ||--o| PreOnboardingProfile : "pre_declares"
```

---

## 4.4. SƠ ĐỒ ERD PHÂN CỤM: CHẤM CÔNG, NGHỈ PHÉP VÀ LÀM THÊM GIỜ OT
```mermaid
erDiagram
    Employee {
        string id PK
        string code UK
        string fullName
    }
    Attendance {
        string id PK
        string employeeId FK
        date date
        datetime checkIn
        datetime checkOut
        decimal workingDay
        string status
    }
    AttendanceAdjustment {
        string id PK
        string employeeId FK
        date date
        string type
        string reason
        string status
    }
    Shift {
        string id PK
        string name
        string startTime
        string endTime
        decimal workHours
    }
    Holiday {
        string id PK
        datetime date
        string name
    }
    LeaveTypeConfig {
        string id PK
        string code UK
        string name
        boolean deductAnnualLeave
    }
    LeavePolicy {
        string id PK
        string name
        string type
    }
    LeaveBalance {
        string id PK
        string employeeId FK
        int year
        decimal totalDays
        decimal usedDays
        decimal carryForwardDays
        decimal carryForwardUsed
    }
    LeaveRequest {
        string id PK
        string employeeId FK
        string leaveTypeId FK
        datetime startDate
        datetime endDate
        string startSession
        string endSession
        string status
    }
    OTRequest {
        string id PK
        string employeeId FK
        datetime date
        decimal requestHours
        decimal actualHours
        string status
        string reason
    }
    Employee ||--o{ Attendance : "punches"
    Employee ||--o{ AttendanceAdjustment : "adjusts"
    Employee ||--o{ LeaveBalance : "holds_balance"
    Employee ||--o{ LeaveRequest : "applies_leave"
    LeaveTypeConfig ||--o{ LeaveRequest : "categorizes"
    Employee ||--o{ OTRequest : "registers_ot"
```

---

## 4.5. SƠ ĐỒ ERD PHÂN CỤM: TIỀN LƯƠNG LLA VÀ ĐÁNH GIÁ KPI
```mermaid
erDiagram
    Employee {
        string id PK
        string code UK
        string fullName
    }
    PayrollPeriod {
        string id PK
        string monthYear UK
        int standardWorkingDays
        string status
    }
    Payslip {
        string id PK
        string payrollPeriodId FK
        string employeeId FK
        decimal actualWorkingDays
        decimal grossSalary
        decimal insuranceDeduction
        decimal taxDeduction
        decimal netSalary
    }
    PayslipDetail {
        string id PK
        string payslipId FK
        string description
        decimal amount
        string type
    }
    ReviewCycle {
        string id PK
        string name
        datetime startDate
        datetime endDate
        string status
    }
    PerformanceReview {
        string id PK
        string reviewCycleId FK
        string employeeId FK
        decimal kpiScore
        decimal competencyScore
        decimal selfScore
        decimal score
        string finalGrade
        string status
    }
    KPITemplate {
        string id PK
        string name
        string department
        string positionId FK
        int criteria
        string weight
        string status
        string items
    }
    KPI {
        string id PK
        string description
        string category
        string direction
        decimal target
        decimal achieved
        string unit
        decimal weight
        string reviewCycleId FK
        string employeeId FK
    }
    Employee ||--o{ Payslip : "receives"
    PayrollPeriod ||--o{ Payslip : "contains"
    Payslip ||--o{ PayslipDetail : "breakdown"
    ReviewCycle ||--o{ PerformanceReview : "evaluates"
    ReviewCycle ||--o{ KPI : "assigns"
    Employee ||--o{ KPI : "assigned_to"
    Employee ||--o{ PerformanceReview : "reviewed"
```

---

## 4.6. SƠ ĐỒ ERD PHÂN CỤM: QUẢN LÝ TÀI SẢN VÀ THIẾT BỊ IT
```mermaid
erDiagram
    Asset {
        string id PK
        string code UK
        string name
        string category
        string serialNumber
        decimal price
        boolean isDeleted
        string status
    }
    AssetAssignment {
        string id PK
        string assetId FK
        string employeeId FK
        datetime assignedDate
        datetime returnedDate
        string handoverDocCode
        decimal compensationAmount
        string status
    }
    Asset ||--o{ AssetAssignment : "logged_in"
```

---

# KẾT LUẬN
Bộ hồ sơ CSDL trên phản ánh chính xác 100% Schema thực tế đang chạy trên PostgreSQL của dự án HRM, đảm bảo tính chuẩn tắc 3NF (Third Normal Form), toàn vẹn ràng buộc khóa ngoại và bảo mật thông tin nhân sự.