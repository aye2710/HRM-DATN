# BỘ HỒ SƠ THIẾT KẾ BIỂU ĐỒ LỚP TOÀN DIỆN (CLASS DIAGRAM) HỆ THỐNG HRM
## MÔ HÌNH HÓA CẤU TRÚC HƯỚNG ĐỐI TƯỢNG (OBJECT-ORIENTED ARCHITECTURE SPECIFICATION)

> **Dự án ĐATN:** Hệ Thống Quản Trị Nguồn Nhân Lực Doanh Nghiệp (Enterprise HRM SaaS)  
> **Sinh viên thực hiện:** Lê Hữu Trúc | **Lớp:** 66PM1 | **Khoa:** CNTT - ĐHXDHN  
> **Kiến trúc ứng dụng:** Layered Architecture (Controller -> Service -> Domain Model -> Repository/ORM)  
> **Quy chuẩn thiết kế biểu đồ lớp UML 2.5:**  
> 1. **Quy ước ký hiệu phạm vi truy cập (Visibility):**  
>    - `-` : Private (Riêng tư - Áp dụng cho toàn bộ thuộc tính trạng thái).  
>    - `+` : Public (Công khai - Áp dụng cho các phương thức nghiệp vụ, truy vấn và tính toán).  
>    - `#` : Protected (Được bảo vệ - Áp dụng cho các thuộc tính/phương thức lớp cơ sở kế thừa).  
> 2. **Ký hiệu mối quan hệ hướng đối tượng chuẩn mực:**  
>    - `Kế thừa (Generalization): <|--` (Lớp con kế thừa thuộc tính và phương thức từ lớp cha `BaseEntity`).  
>    - `Cấu thành (Composition): *--` (Quan hệ sở hữu vòng đời chặt chẽ, khi đối tượng cha bị hủy thì đối tượng con bị xóa theo).  
>    - `Thu nạp (Aggregation): o--` (Quan hệ tập hợp, vòng đời đối tượng con độc lập với đối tượng cha).  
>    - `Hiệp hội (Association): -->` (Quan hệ tham chiếu và tương tác giữa 2 thực thể).  
>    - `Phụ thuộc (Dependency): ..>` (Lớp này sử dụng dịch vụ hoặc tham số của lớp kia).  
> 3. **Cấu trúc tài liệu:**  
>    - **Phần 1:** Tổng quan Kiến trúc Hướng đối tượng & Phân loại các nhóm lớp.  
>    - **Phần 2:** Đặc tả Chi tiết Thuộc tính & Phương thức của từng Lớp Nghiệp vụ.  
>    - **Phần 3:** Sơ đồ Class Diagram Hoàn chỉnh Toàn hệ thống (Master Class Diagram).  
>    - **Phần 4:** Sơ đồ Class Diagram Phân rã theo từng Phân hệ chuyên sâu.

---

# PHẦN 1: TỔNG QUAN KIẾN TRÚC HƯỚNG ĐỐI TƯỢNG & PHÂN LOẠI CÁC LỚP

Hệ thống HRM được thiết kế theo nguyên lý **Domain-Driven Design (DDD)** kết hợp mô hình phân tầng **Layered Architecture**, bao gồm 3 nhóm lớp cốt lõi:

1. **Lớp Thực thể Miền (Domain Entity Classes):**  
   Đại diện cho các đối tượng thực tế trong doanh nghiệp (Nhân viên, Phòng ban, Hợp đồng, Phiếu lương...). Phần lớn thực thể chính sử dụng định danh `id: UUID` (trừ `RolePermission` dùng khóa tổng hợp `(roleId, permissionId)`), một số bảng có `createdAt`/`updatedAt` và riêng `Asset` có cờ xóa mềm `isDeleted` (trong mô hình hóa UML dùng lớp trừu tượng khái niệm `BaseEntity` để gom nhóm thuộc tính định danh).

2. **Lớp Dịch vụ Nghiệp vụ (Domain Service Classes):**  
   Chịu trách nhiệm thực thi các luồng nghiệp vụ phức tạp (tổ chức dạng Express Route Handlers & Domain Helpers): `PayrollEngine` (tính lương chuẩn LLA: tách chặng hợp đồng, **không tính Thuế TNCN (`taxDeduction = 0`)**, tách 3 quỹ BHXH `8%`/BHYT `1.5%` trần `46,8M` & **BHTN `1%` trần `106,2M` theo NĐ 293/2025/NĐ-CP** kèm quy tắc trễ `3` tháng chính thức, Quỹ Công đoàn `100.000đ`, Phụ cấp cố định `500.000đ`, Cột O phạt đi muộn chỉ ghi nhận thống kê không trừ Net, thưởng KPI theo hạng, kiểm tra chéo `Pre-lock Check`, xuất chuyển khoản ngân hàng & biểu mẫu BHXH `D02-LT`), `AttendanceService` (import file máy chấm công `.xlsx/.csv` chuẩn UTC+7, đối soát đi muộn/về sớm hạn mức `3 lần/tháng` & công chuẩn động Thứ 7 cách tuần `x2`), `RecruitmentService` (phễu ATS 7 trạng thái `CandidateStatus`, OTP 60s cooldown kèm đếm sai `failedAttempts`, Magic Link `GET` chỉ đọc / `POST` cập nhật, tiến trình `RecruitmentAutoExpireJob` tự đóng PV/Offer quá hạn mỗi 15 phút), `ContractService` (cảnh báo 30 ngày hết hạn, thử việc 30/60 ngày, đánh giá thử việc `PASSED`/`FAILED`), `ComplianceRadarService` (quét Radar tuân thủ pháp luật lao động 2026), `OffboardingCutoffJob` (cron 18:00 UTC+7 khóa tài khoản đến hạn thôi việc).

3. **Lớp Tiện ích & Hỗ trợ (Infrastructure & Utility Classes):**  
   Các thành phần dùng chung đảm bảo tính toàn vẹn hệ thống: `AuditLogger` (`createAuditLog` ghi vết bất biến theo 9 phân hệ), `MailerService` (Nodemailer gửi OTP đăng ký ứng viên 5 phút, Magic Link phỏng vấn 24h & Offer `OFFER_EXPIRY_DAYS = 3 ngày`, email tài khoản nhân viên mới), `FileSigningService` (cấp liên kết Signed URL có chữ ký số & thời hạn ngắn cho CV, hợp đồng, bằng cấp), `SecurityGuard` (xác thực 3 ngữ cảnh JWT: `INTERNAL` kiểm tra portal `ADMIN`/`EMPLOYEE` + `isActive` + `tokenVersion` + 17 `Permission`, `CANDIDATE`, và `MAGIC_RESPONSE`; chống IDOR).

---

# PHẦN 2: ĐẶC TẢ CHI TIẾT THUỘC TÍNH & PHƯƠNG THỨC TỪNG LỚP NGHIỆP VỤ

---

## 2.1. Lớp Cơ sở Trừu tượng Khái niệm: `BaseEntity`
> Lớp khái niệm mô hình hóa thuộc tính định danh `id` và thời gian ghi vết (`createdAt`, `updatedAt` có trên các bảng chính; riêng `Asset` có thêm `isDeleted`; `RolePermission` dùng khóa kép không có `id`).

```mermaid
classDiagram
    class BaseEntity {
        <<Abstract>>
        #String id
        #DateTime createdAt
        #DateTime updatedAt
        +getId() String
        +getCreatedAt() DateTime
        +getUpdatedAt() DateTime
    }
```

---

## 2.2. Nhóm Lớp Cơ cấu Tổ chức: `Department` & `Position`

| Tên lớp | Trách nhiệm nghiệp vụ | Thuộc tính chính (Attributes) | Phương thức nghiệp vụ (Operations) |
| :--- | :--- | :--- | :--- |
| **`Department`** | Quản lý cây phân cấp tổ chức và định biên nhân sự | `- String code`<br>`- String name`<br>`- Int quota`<br>`- String status`<br>`- String parentId`<br>`- String managerId`<br>`- String managerName` | `+ validateQuota(): Boolean`<br>`+ calculateFillRate(): Float`<br>`+ checkHierarchyLoop(newParentId): Boolean`<br>`+ toggleStatus(): Void`<br>`+ getSubDepartments(): List~Department~` |
| **`Position`** | Quản lý chức danh và khung dải lương | `- String code`<br>`- String title`<br>`- String level`<br>`- Int minSalary`<br>`- Int maxSalary`<br>`- String status`<br>`- String description`<br>`- String departmentId` | `+ validateSalaryRange(): Boolean`<br>`+ isSalaryInRange(salary): Boolean`<br>`+ updateSalaryRange(min, max): Void` |

---

## 2.3. Nhóm Lớp Thực thể Trung tâm: `Employee` (Hồ sơ 360°)
> Lớp thực thể lớn nhất hệ thống, hội tụ toàn bộ các luồng giao dịch nhân sự, lý lịch, thân nhân và quan hệ công tác (quỹ lương lấy theo `Contract`, không lưu cột lương trực tiếp trên `Employee`).

```mermaid
classDiagram
    class Employee {
        -String code
        -String fullName
        -String cccd
        -DateTime cccdIssueDate
        -String email
        -String phone
        -String gender
        -DateTime dateOfBirth
        -String departmentId
        -String positionId
        -String managerId
        -String employmentType
        -String managementRole
        -String workLocation
        -DateTime joinDate
        -DateTime probationStartDate
        -DateTime probationEndDate
        -DateTime officialJoinDate
        -DateTime resignationDate
        -String resignationReason
        -EmployeeStatus status
        -String bankAccount
        -String bankName
        -String taxCode
        -String socialInsurance
        -String healthInsurance
        +calculateSeniorityMonths() Int
        +calculateAnnualLeaveEntitlement() Float
        +isProbationPeriod() Boolean
        +validateProfileCompleteness() Boolean
        +applyDecision(decision) Void
        +initiateOffboarding(reason, lastWorkingDate) Void
    }

    class ProfileChangeRequest {
        -String requestType
        -String proposedData
        -String note
        -String attachmentUrl
        -ChangeRequestStatus status
        -String reviewedBy
        -DateTime reviewedAt
        -String rejectReason
        -String employeeId
        +approveAndApply() Void
        +reject(reason) Void
    }

    class EmploymentHistory {
        -String departmentId
        -String positionId
        -Decimal salary
        -DateTime effectiveDate
        -String changeReason
        -String employeeId
        +recordMilestone() Void
    }

    class Relative {
        -String fullName
        -String relation
        -DateTime dateOfBirth
        -String cccd
        -Boolean isDependent
        -String employeeId
    }

    class Degree {
        -String degreeName
        -String major
        -String institution
        -Int gradYear
        -String classification
        -String fileUrl
        -String employeeId
    }

    class Certificate {
        -String name
        -String issuedBy
        -DateTime issueDate
        -DateTime expiryDate
        -String fileUrl
        -String employeeId
    }

    Employee "1" *-- "0..*" ProfileChangeRequest : submits
    Employee "1" *-- "0..*" EmploymentHistory : career_steps
    Employee "1" *-- "0..*" Relative : has_relatives
    Employee "1" *-- "0..*" Degree : holds_degrees
    Employee "1" *-- "0..*" Certificate : holds_certificates
```

---

## 2.4. Nhóm Lớp Hợp đồng & Quyết định: `Contract`, `ContractAppendix`, `Decision`

```mermaid
classDiagram
    class Contract {
        -String contractNumber
        -ContractType contractType
        -DateTime startDate
        -DateTime endDate
        -Decimal baseSalary
        -Decimal allowance
        -Decimal insuranceSalary
        -String paymentMethod
        -String workLocation
        -String signBy
        -DateTime signDate
        -String appendixNote
        -String fileUrl
        -ContractStatus status
        -String employeeId
        +isExpiringIn30Days() Boolean
        +validateProbationDuration() Boolean
        +validateConsecutiveFixedTerm() Boolean
        +evaluateProbation(result) Void
        +signContract() Void
        +renewContract(newType, newEndDate) Contract
        +terminateContract(liquidateDate) Void
        +addAppendix(appendix) Void
    }

    class ContractAppendix {
        -String appendixNumber
        -String title
        -String changeType
        -DateTime effectiveDate
        -Decimal oldSalary
        -Decimal newSalary
        -String content
        -String fileUrl
        -String decisionId
        -String contractId
        +validateEffectiveDate() Boolean
        +applyTerms() Void
    }

    class Decision {
        -String decisionNumber
        -DecisionType type
        -String title
        -String reason
        -DateTime signDate
        -DateTime effectiveDate
        -String employeeId
        -String oldDepartmentId
        -String newDepartmentId
        -String oldPositionId
        -String newPositionId
        -Decimal oldSalary
        -Decimal newSalary
        -Decimal rewardAmount
        -String disciplineForm
        -String disciplineDuration
        -String revokeReason
        -DateTime revokedAt
        -DateTime appliedAt
        -DecisionStatus status
        +approveDecision() Void
        +rejectDecision(reason) Void
        +cancelDecision(reason) Void
        +applyOnEffectiveDate() Void
        +executeImpacts() Void
    }

    Contract "1" *-- "0..*" ContractAppendix : contains
    Employee "1" o-- "0..*" Contract : signs
    Employee "1" o-- "0..*" Decision : subject_of
```

---

## 2.5. Nhóm Lớp Tuyển dụng ATS & Hội nhập: `JobPosting`, `Candidate`, `CandidateUser`, `CandidateVerificationOtp`, `InterviewRound`, `CandidateFeedback`, `JobOffer`, `PreOnboardingProfile`, `OnboardingTask`

```mermaid
classDiagram
    class JobPosting {
        -String title
        -Int amount
        -DateTime publishDate
        -DateTime deadline
        -String status
        -String departmentId
        -String positionId
        +checkQuotaAvailability() Boolean
        +publish() Void
        +autoCloseIfFilled() Void
    }

    class Candidate {
        -String name
        -String email
        -String phone
        -String cvUrl
        -CandidateStatus status
        -String jobPostingId
        +getTrackingCode() String
        +validateTransition(newStage) Boolean
        +moveToNextStage(newStage) Void
        +reject(reason) Void
    }

    class CandidateUser {
        -String email
        -String password
        -String name
        -String phone
        -Boolean isVerified
        +verifyPassword(pwd) Boolean
    }

    class CandidateVerificationOtp {
        -String email
        -String otp
        -DateTime expiresAt
        -Int failedAttempts
        +isExpired() Boolean
        +canResendAfterCooldown60s() Boolean
    }

    class InterviewRound {
        -String roundName
        -DateTime scheduledAt
        -String location
        -String interviewerId
        -String status
        -String candidateResponse
        -DateTime respondedAt
        -DateTime expiresAt
        -String candidateId
        +confirmOrDecline(action) Void
        +markNoShow(action) Void
        +autoExpireIfOverdue() Void
    }

    class CandidateFeedback {
        -Int score
        -String comments
        -String interviewRoundId
        +submitScore(score, comments) Void
    }

    class JobOffer {
        -Decimal baseSalary
        -Int probationRate
        -DateTime startDate
        -String contractType
        -String notes
        -String declineReason
        -DateTime respondedAt
        -DateTime expiresAt
        -OfferStatus status
        -String candidateId
        +validateProbationSalaryRate() Boolean
        +sendMagicLink() Void
        +acceptOffer(cccd, joinDate) Employee
        +declineOffer(reason) Void
        +isExpired() Boolean
    }

    class PreOnboardingProfile {
        -String cccd
        -String gender
        -DateTime dateOfBirth
        -String address
        -String bankName
        -String bankAccount
        -String emergencyContactName
        -String emergencyContactPhone
        -Boolean dataConsent
        -DateTime dataConsentAt
        -DateTime submittedAt
        -String candidateId
        +submitProfile() Void
    }

    class OnboardingTask {
        -String taskName
        -String category
        -Boolean isCompleted
        -String employeeId
        +toggleComplete() Void
        +bodOverrideUnlock(reason) Void
    }

    JobPosting "1" o-- "0..*" Candidate : receives
    Candidate "1" *-- "0..*" InterviewRound : schedules
    InterviewRound "1" *-- "0..*" CandidateFeedback : scored_by
    Candidate "1" *-- "0..1" JobOffer : receives
    Candidate "1" *-- "0..1" PreOnboardingProfile : declares
    Employee "1" *-- "0..*" OnboardingTask : assigned_to
    CandidateUser ..> CandidateVerificationOtp : verifies_otp
```

---

## 2.6. Nhóm Lớp Chấm công, Nghỉ phép & OT: `Attendance`, `AttendanceAdjustment`, `Shift`, `Holiday`, `LeaveTypeConfig`, `LeavePolicy`, `LeaveRequest`, `LeaveBalance`, `OTRequest`

```mermaid
classDiagram
    class Attendance {
        -Date date
        -DateTime checkIn
        -DateTime checkOut
        -Decimal workingDay
        -AttendanceStatus status
        -String employeeId
        +importMachineLogs(rows) Void
        +manualAdjust(workingDay, status) Void
        +calculateWorkUnits(shift) Decimal
        +applyHolidayCredit() Void
    }

    class AttendanceAdjustment {
        -Date date
        -String type
        -String reason
        -String oldTime
        -String newTime
        -RequestStatus status
        -String employeeId
        +submitExplanation() Void
        +approveOrReject(status) Void
    }

    class Shift {
        -String name
        -String startTime
        -String endTime
        -Int breakTime
        -Float workHours
        -Boolean isActive
        +calculateStandardMinutes() Int
    }

    class Holiday {
        -String name
        -Date date
        +isPayrollLocked(date) Boolean
    }

    class LeaveTypeConfig {
        -String code
        -String name
        -Int defaultDays
        -Int maxDaysPerOccasion
        -Boolean paid
        -String paidBy
        -Boolean deductAnnualLeave
        -Boolean carryForward
        -String status
        +generateNextCode() String
    }

    class LeavePolicy {
        -String name
        -String type
        -Int seniority
        -Int extraDays
        -Int maxDays
        +computeSeniorityBonus(years) Int
    }

    class LeaveRequest {
        -LeaveType leaveType
        -String leaveTypeId
        -String startSession
        -String endSession
        -DateTime startDate
        -DateTime endDate
        -Decimal deductedDays
        -Decimal deductedCarryDays
        -Boolean snapshotDeductAnnual
        -String snapshotPaidBy
        -RequestStatus status
        -String approverId
        -String employeeId
        +validateAgainstBalance(currentBalance) Boolean
        +checkOverlapAndPayrollLock() Boolean
        +approve() Void
        +revokeApproved() Void
    }

    class OTRequest {
        -Date date
        -Float requestHours
        -Float actualHours
        -String reason
        -RequestStatus status
        -String employeeId
        +validateAllCaps(daily, monthly, yearly) Boolean
        +reconcileCheckoutLog() String
        +approve(actualHours) Void
    }

    class LeaveBalance {
        -Int year
        -Decimal totalDays
        -Decimal usedDays
        -Decimal carryForwardDays
        -Decimal carryForwardUsed
        -String employeeId
        +deductDays(days) Boolean
        +revertDays(days) Void
        +calculateRemaining() Decimal
    }

    Employee "1" o-- "0..*" Attendance : records
    Employee "1" o-- "0..*" AttendanceAdjustment : explains
    Employee "1" o-- "0..*" LeaveRequest : submits
    LeaveTypeConfig "1" o-- "0..*" LeaveRequest : classifies
    Employee "1" *-- "1..*" LeaveBalance : holds
    Employee "1" o-- "0..*" OTRequest : requests
```

---

## 2.7. Nhóm Lớp Tiền lương LLA: `PayrollPeriod`, `Payslip`, `PayslipDetail`, `Allowance`, `TaxBracket`

```mermaid
classDiagram
    class PayrollPeriod {
        -String monthYear
        -Int standardWorkingDays
        -PayrollStatus status
        +openOrRecalculatePeriod() Void
        +preLockCheck() Object
        +toggleLockPeriod() Void
        +exportLlaExcel24Cols() File
        +exportBankAndD02LT() File
    }

    class Payslip {
        -Decimal actualWorkingDays
        -Decimal baseSalary
        -Decimal grossSalary
        -Decimal insuranceDeduction
        -Decimal taxDeduction
        -Decimal leaveClawback
        -Decimal netSalary
        -String employeeId
        -String payrollPeriodId
        +computeMonthlySplitCompensation() Void
        +computeInsurance3Funds(delayMonths, absentDays) Decimal
        +computeUnionFee(hasOfficialContract) Decimal
        +logColumnOLatePenalty() Decimal
        +computeCompanyPayoutAndNet() Decimal
        +applyPaymentHoldIfOverdue() Void
    }

    class PayslipDetail {
        -String description
        -Decimal amount
        -String type
        -String payslipId
        +parseLlaMetaJson() Object
        +isPaymentLocked() Boolean
    }

    class Allowance {
        <<Reserved>>
        -String name
        -Decimal amount
        -Boolean isTaxable
    }

    class TaxBracket {
        <<Reserved>>
        -Int tier
        -Decimal minIncome
        -Decimal maxIncome
        -Float taxRate
    }

    PayrollPeriod "1" *-- "0..*" Payslip : includes
    Payslip "1" *-- "1..*" PayslipDetail : stores_lla_meta_and_holds
    Employee "1" o-- "0..*" Payslip : receives
```

---

## 2.8. Nhóm Lớp Quản lý Tài sản Thiết bị IT: `Asset` & `AssetAssignment`

```mermaid
classDiagram
    class Asset {
        -String code
        -String name
        -AssetCategory category
        -String serialNumber
        -DateTime purchaseDate
        -Decimal price
        -String supplier
        -String condition
        -String location
        -String notes
        -Boolean isDeleted
        -AssetStatus status
        +claimAvailableAtomically() Boolean
        +startMaintenance() Void
        +completeMaintenance(cost) Void
        +softDeleteDispose() Void
    }

    class AssetAssignment {
        -String handoverDocCode
        -DateTime assignedDate
        -DateTime returnedDate
        -String conditionOnAssign
        -String conditionOnReturn
        -Decimal compensationAmount
        -String compensationReason
        -String notes
        -String itemsJson
        -String handoverPerson
        -String handoverPersonRole
        -Boolean securityWiped
        -String dataWipeNotes
        -AssignmentStatus status
        -String assetId
        -String employeeId
        +assignWorkstationCombo(preset) AssetAssignment
        +batchReturn(compensationAmount, securityWiped) Void
        +confirmSecurityWipe(notes) Void
    }

    Asset "1" *-- "0..*" AssetAssignment : tracked_by
    Employee "1" o-- "0..*" AssetAssignment : responsible_for
```

---

## 2.9. Nhóm Lớp Đánh giá Hiệu suất KPI: `ReviewCycle`, `KPITemplate`, `KPI`, `PerformanceReview`

```mermaid
classDiagram
    class ReviewCycle {
        -String name
        -DateTime startDate
        -DateTime endDate
        -String status
        +isWithinReviewWindow() Boolean
    }

    class KPITemplate {
        -String name
        -String department
        -String positionId
        -String criteria
        -Decimal weight
        -String items
        -String status
        +assignToEmployees(empIds, cycleId) List~KPI~
    }

    class KPI {
        -String category
        -String description
        -String direction
        -Decimal maxScoreCap
        -Decimal minScoreFloor
        -Decimal target
        -Decimal achieved
        -String unit
        -Decimal weight
        -String period
        -String evidenceUrl
        -String status
        -String employeeId
        -String reviewCycleId
        +calculateKpiProgress() Decimal
    }

    class PerformanceReview {
        -Decimal score
        -Decimal kpiScore
        -Decimal competencyScore
        -Decimal kpiWeight
        -Decimal competencyWeight
        -Decimal selfScore
        -String selfComments
        -String comments
        -String finalGrade
        -String status
        -String employeeId
        -String reviewCycleId
        +submitSelfReview(selfScore, selfComments) Void
        +scoreAndComplete(competencyScore, comments) Void
        +gradeByThreshold(aMin, bMin, cMin) String
    }

    ReviewCycle "1" o-- "0..*" KPI : scopes
    ReviewCycle "1" *-- "0..*" PerformanceReview : evaluates
    Employee "1" o-- "0..*" KPI : assigned
    Employee "1" o-- "0..*" PerformanceReview : evaluated
```

---

## 2.10. Nhóm Lớp Hệ thống & Kiểm toán: `Account`, `Role`, `RolePermission`, `Permission`, `AuditLog`, `SystemSetting`

```mermaid
classDiagram
    class Account {
        -String username
        -String password
        -Boolean isActive
        -Boolean mustChangePassword
        -Int tokenVersion
        -String employeeId
        -String roleId
        +verifyBcryptPassword(pwd) Boolean
        +incrementTokenVersion() Void
        +lockOnResignationCutoff() Void
    }

    class Role {
        -String name
        -String description
    }

    class RolePermission {
        -String roleId
        -String permissionId
    }

    class Permission {
        -String action
        -String description
    }

    class AuditLog {
        -String action
        -String tableName
        -String recordId
        -String details
        -String accountId
        +createAuditLog() Void
    }

    class SystemSetting {
        -String category
        -String key
        -String name
        -String value
        -String dataType
        -String unit
        -String description
        +bulkUpdateValidated(updates) Void
        +resetLegalDefaults() Void
    }

    Role "1" o-- "0..*" Account : assigned_to
    Role "1" *-- "0..*" RolePermission : grants
    Permission "1" *-- "0..*" RolePermission : mapped_by
    Employee "1" *-- "0..1" Account : owns
```

---

# PHẦN 3: SƠ ĐỒ CLASS DIAGRAM HOÀN CHỈNH TOÀN HỆ THỐNG (MASTER CLASS DIAGRAM)

Biểu đồ dưới đây tích hợp đầy đủ cấu trúc các lớp thực thể miền, mối quan hệ kế thừa `BaseEntity` và mạng lưới quan hệ đa cấp trong hệ thống HRM:

```mermaid
classDiagram
    %% Abstract Base Entity
    class BaseEntity {
        <<Abstract>>
        #String id
        #DateTime createdAt
        #DateTime updatedAt
        +getId() String
    }

    %% Core Organization & Employee
    class Department {
        -String code
        -String name
        -Int quota
        +validateQuota() Boolean
        +calculateFillRate() Float
    }

    class Position {
        -String code
        -String title
        -Int minSalary
        -Int maxSalary
        +isSalaryInRange(val) Boolean
    }

    class Employee {
        -String code
        -String fullName
        -String cccd
        -DateTime joinDate
        -EmployeeStatus status
        +calculateTenure() Int
        +applyDecision() Void
        +initiateOffboarding() Void
    }

    class Account {
        -String username
        -String password
        -Boolean isActive
        -Boolean mustChangePassword
        -Int tokenVersion
        +verifyPassword(pwd) Boolean
    }

    class Role {
        -String name
        -String description
    }

    class RolePermission {
        -String roleId
        -String permissionId
    }

    class Permission {
        -String action
        -String description
    }

    class AuditLog {
        -String action
        -String tableName
        -String recordId
        -String details
        -String accountId
    }

    class SystemSetting {
        -String category
        -String key
        -String value
    }

    %% Core HR 360 Companion Entities
    class ProfileChangeRequest {
        -String requestType
        -ChangeRequestStatus status
        +approveAndApply() Void
    }

    class EmploymentHistory {
        -Decimal salary
        -DateTime effectiveDate
        -String changeReason
    }

    class Relative {
        -String fullName
        -String relation
        -Boolean isDependent
    }

    class Degree {
        -String degreeName
        -String major
        -Int gradYear
    }

    class Certificate {
        -String name
        -String issuedBy
        -DateTime expiryDate
    }

    %% Recruitment & Onboarding
    class JobPosting {
        -String title
        -Int amount
        +checkQuota() Boolean
    }

    class Candidate {
        -String name
        -String email
        -CandidateStatus status
        +validateTransition(stage) Boolean
    }

    class CandidateUser {
        -String email
        -String name
        -Boolean isVerified
    }

    class CandidateVerificationOtp {
        -String email
        -String otp
        -DateTime expiresAt
        -Int failedAttempts
    }

    class InterviewRound {
        -String roundName
        -DateTime scheduledAt
        -String status
    }

    class CandidateFeedback {
        -Int score
        -String comments
    }

    class JobOffer {
        -Decimal baseSalary
        -Int probationRate
        -OfferStatus status
        +validateProbationRate() Boolean
    }

    class PreOnboardingProfile {
        -String cccd
        -String bankAccount
        -Boolean dataConsent
        -DateTime submittedAt
    }

    class OnboardingTask {
        -String taskName
        -String category
        -Boolean isCompleted
        +toggleComplete() Void
    }

    %% Contracts & Decisions
    class Contract {
        -String contractNumber
        -ContractType contractType
        -Decimal baseSalary
        +isExpiringIn30Days() Boolean
    }

    class ContractAppendix {
        -String appendixNumber
        -Decimal newSalary
    }

    class Decision {
        -String decisionNumber
        -DecisionType type
        -DateTime appliedAt
        +approveDecision() Void
    }

    %% Time & Attendance
    class Attendance {
        -Date date
        -DateTime checkIn
        -DateTime checkOut
        -Decimal workingDay
        +calculateWorkUnits() Decimal
    }

    class AttendanceAdjustment {
        -Date date
        -String type
        -RequestStatus status
    }

    class Shift {
        -String name
        -String startTime
        -String endTime
        -Int breakTime
    }

    class Holiday {
        -String name
        -Date date
    }

    class LeaveTypeConfig {
        -String code
        -String name
        -Boolean deductAnnualLeave
    }

    class LeavePolicy {
        -String name
        -Int seniority
        -Int extraDays
    }

    class LeaveRequest {
        -LeaveType leaveType
        -DateTime startDate
        -DateTime endDate
        -Decimal deductedDays
        +approve() Void
    }

    class LeaveBalance {
        -Int year
        -Decimal totalDays
        -Decimal usedDays
        -Decimal carryForwardDays
        +deductDays(d) Boolean
    }

    class OTRequest {
        -Date date
        -Float requestHours
        -Float actualHours
        +approve() Void
    }

    %% Payroll & Performance
    class PayrollPeriod {
        -String monthYear
        -Int standardWorkingDays
        -PayrollStatus status
        +preLockCheck() Object
        +toggleLockPeriod() Void
    }

    class Payslip {
        -Decimal grossSalary
        -Decimal insuranceDeduction
        -Decimal taxDeduction
        -Decimal netSalary
        +computeMonthlySplitCompensation() Void
    }

    class PayslipDetail {
        -String description
        -Decimal amount
        -String type
    }

    class Allowance {
        <<Reserved>>
        -String name
        -Decimal amount
        -Boolean isTaxable
    }

    class TaxBracket {
        <<Reserved>>
        -Int tier
        -Decimal minIncome
        -Float taxRate
    }

    class ReviewCycle {
        -String name
        -DateTime startDate
        -DateTime endDate
    }

    class KPITemplate {
        -String name
        -Decimal weight
    }

    class KPI {
        -String description
        -String direction
        -Decimal target
        -Decimal achieved
    }

    class PerformanceReview {
        -Decimal score
        -String finalGrade
        +gradeByThreshold() String
    }

    %% Asset
    class Asset {
        -String code
        -AssetStatus status
        -Boolean isDeleted
        +claimAvailableAtomically() Boolean
    }

    class AssetAssignment {
        -String handoverDocCode
        -DateTime assignedDate
        -Decimal compensationAmount
        -Boolean securityWiped
        +confirmSecurityWipe() Void
    }

    %% Inheritance (Conceptual Entities with Timestamps)
    BaseEntity <|-- Department
    BaseEntity <|-- Position
    BaseEntity <|-- Employee
    BaseEntity <|-- Account
    BaseEntity <|-- JobPosting
    BaseEntity <|-- Candidate
    BaseEntity <|-- Contract
    BaseEntity <|-- Decision
    BaseEntity <|-- Attendance
    BaseEntity <|-- LeaveRequest
    BaseEntity <|-- PayrollPeriod
    BaseEntity <|-- Asset

    %% Relationships (All 45 FK relations)
    Department "1" o-- "0..*" Department : parent/children
    Department "1" o-- "0..*" Position : has
    Department "1" o-- "0..*" Employee : employs
    Position "1" o-- "0..*" Employee : assigned
    Position "1" o-- "0..*" KPITemplate : templates
    Employee "1" o-- "0..*" Employee : manager/subordinates
    Employee "1" *-- "0..1" Account : authenticates
    Role "1" o-- "0..*" Account : assigned_role
    Role "1" *-- "0..*" RolePermission : grants
    Permission "1" *-- "0..*" RolePermission : mapped_by

    Employee "1" *-- "0..*" ProfileChangeRequest : submits
    Employee "1" *-- "0..*" EmploymentHistory : career_steps
    Department "1" o-- "0..*" EmploymentHistory : history_dept
    Position "1" o-- "0..*" EmploymentHistory : history_pos
    Employee "1" *-- "0..*" Relative : has_relatives
    Employee "1" *-- "0..*" Degree : holds_degrees
    Employee "1" *-- "0..*" Certificate : holds_certs

    Employee "1" *-- "0..*" Contract : signs
    Contract "1" *-- "0..*" ContractAppendix : contains
    Employee "1" o-- "0..*" Decision : subject_of
    Department "1" o-- "0..*" Decision : dest_dept
    Position "1" o-- "0..*" Decision : dest_pos

    Department "1" o-- "0..*" JobPosting : recruits
    Position "1" o-- "0..*" JobPosting : job_position
    JobPosting "1" o-- "0..*" Candidate : receives
    Candidate "1" *-- "0..*" InterviewRound : schedules
    InterviewRound "1" *-- "0..*" CandidateFeedback : evaluated
    Candidate "1" *-- "0..1" JobOffer : receives
    Candidate "1" *-- "0..1" PreOnboardingProfile : submits
    Employee "1" *-- "0..*" OnboardingTask : completes

    Employee "1" o-- "0..*" Attendance : logs
    Employee "1" o-- "0..*" AttendanceAdjustment : explains
    Employee "1" o-- "0..*" LeaveRequest : requests
    LeaveTypeConfig "1" o-- "0..*" LeaveRequest : classifies
    Employee "1" *-- "1..*" LeaveBalance : holds
    Employee "1" o-- "0..*" OTRequest : overtime

    PayrollPeriod "1" *-- "0..*" Payslip : includes
    Employee "1" o-- "0..*" Payslip : receives
    Payslip "1" *-- "1..*" PayslipDetail : breakdowns

    ReviewCycle "1" o-- "0..*" KPI : scopes
    ReviewCycle "1" *-- "0..*" PerformanceReview : evaluates
    Employee "1" o-- "0..*" KPI : assigned
    Employee "1" o-- "0..*" PerformanceReview : evaluated
    Asset "1" *-- "0..*" AssetAssignment : assigned_via
    Employee "1" o-- "0..*" AssetAssignment : responsible
```

---

# PHẦN 4: SƠ ĐỒ CLASS DIAGRAM KIẾN TRÚC PHÂN TẦNG (ROUTE CONTROLLER - DOMAIN HELPER - MODEL)

Biểu đồ thể hiện cách các phân hệ định tuyến API (Express Route Controllers) và các hàm trợ giúp nghiệp vụ (`hrCompensation`, `hrAnalytics`, `recruitment.helper`, `audit`, `date`) điều phối dữ liệu với Prisma Models:

```mermaid
classDiagram
    class EmployeeRouteController {
        +getEmployees(req, res)
        +getEmployeeById(req, res)
        +createEmployee(req, res)
        +bulkImportEmployees(req, res)
        +updateEmployeeWithChangeRequests(req, res)
        +manageAccountAndResetPassword(req, res)
    }

    class OffboardingCutoffJob {
        +initiateOffboarding(empId, req)
        +quickReturnAsset(assignmentId)
        +finalizeOffboarding(empId, allowIncomplete)
        +runDailySecurityCutoff(source)
    }

    class RecruitmentAutoExpireJob {
        +autoExpireInterviews24h()
        +autoExpireOffers()
    }

    class PayrollRouteController {
        +calculatePayrollPeriod(req, res)
        +preLockCheck(req, res)
        +togglePeriodLock(req, res)
        +adjustPayslipLla(req, res)
        +exportBankAndD02LT(req, res)
        +getEmployeePayslips(req, res)
    }

    class PayrollCompensationEngine {
        +computeMonthlySplitCompensation(emp, period)
        +computeStageCompensation(stage)
        +computeInsurance3Funds(delayMonths, absentDays)
        +calculateMonthlyStandardDays(year, month)
        +extractLlaPayslipData(payslip)
    }

    class AttendanceService {
        +importMachineAttendanceLogs(rows, tzUtc7)
        +syncMonthAttendance(month)
        +runDailySweep(date)
        +manualAttendanceRecord(payload)
    }

    class ComplianceRadarService {
        +scanComplianceRadar2026()
        +checkExpiringContracts30d()
        +checkOvertimeCaps107()
        +checkUnreturnedAssets()
    }

    class FileSigningService {
        +signFileUrl(filePath, reqUser)
        +verifySignedToken(token)
    }

    class SecurityGuard {
        +authenticateToken(req, res, next)
        +authenticateCandidateToken(req, res, next)
        +requireRole(roles)
        +requirePermission(perm)
        +enforcePortalLogin(portal, role)
        +preventIdorAccess(reqUser, targetEmpId)
    }

    class AuditLogger {
        +createAuditLog(action, tableName, recordId, oldVal, newVal, details, accountId)
    }

    EmployeeRouteController ..> SecurityGuard : enforces
    EmployeeRouteController ..> AuditLogger : logs
    EmployeeRouteController ..> FileSigningService : signs_attachments
    OffboardingCutoffJob ..> SecurityGuard : locks_resigned_18h
    OffboardingCutoffJob ..> AuditLogger : logs
    RecruitmentAutoExpireJob ..> AuditLogger : logs
    ComplianceRadarService ..> SecurityGuard : protects

    PayrollRouteController ..> PayrollCompensationEngine : calls
    PayrollCompensationEngine ..> AttendanceService : reads_work_units
    PayrollRouteController ..> SecurityGuard : validates_anti_idor
    PayrollRouteController ..> AuditLogger : logs
```

---

# KẾT LUẬN

Hồ sơ **Class Diagram (Biểu đồ Lớp)** trên đã được đồng bộ 100% với mã nguồn hiện hành của hệ thống HRM:
1. **Đầy đủ 3 góc nhìn:** Thực thể miền dữ liệu (đủ **46/46 Prisma models** và **45 quan hệ khóa ngoại**), Kiến trúc điều phối phân tầng (`Route Controllers` & `Domain Helpers`) và Bảo mật/Kiểm toán/Tự động hóa (`SecurityGuard`, `AuditLogger`, `FileSigningService`, `ComplianceRadarService`, `OffboardingCutoffJob`, `RecruitmentAutoExpireJob`).
2. **Đúng nghiệp vụ LLA hiện hành:** Loại bỏ Thuế TNCN (`taxDeduction = 0`), tách 3 quỹ BHXH `8%` / BHYT `1.5%` (trần `46,8M`) / **BHTN `1%` (trần `106,2M` theo NĐ 293/2025/NĐ-CP)** kèm quy tắc trễ 3 tháng, Quỹ Công đoàn `100.000đ`, Phụ cấp cố định `500.000đ`, Cột O phạt đi muộn chỉ ghi nhận không trừ Net, kiểm tra chéo `Pre-lock Check`, xuất chuyển khoản ngân hàng & BHXH `D02-LT`, thưởng KPI theo hạng và cron khóa tài khoản thôi việc lúc 18:00 (UTC+7).
3. **Liên kết nhất quán:** Khớp 100% tên trường/kiểu dữ liệu/quan hệ với `schema.prisma`, Bộ Use Case và Bộ Sơ đồ ERD/Activity/Sequence.
