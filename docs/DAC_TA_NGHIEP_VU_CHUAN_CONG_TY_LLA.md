# TÀI LIỆU ĐẶC TẢ NGHIỆP VỤ & QUY TẮC CHUẨN DOANH NGHIỆP (CÔNG TY TNHH LLA)

**Đơn vị áp dụng:** Công ty TNHH TM Dịch vụ và Công nghệ LLA  
**Hệ thống:** LLA Enterprise HRM  
**Mục đích:** Chuẩn hóa bài toán, khảo sát quy trình thực tế và đặc tả bộ **Quy tắc Nghiệp vụ Bắt buộc (Business Rules)** may đo theo quy chế vận hành của Công ty LLA kết hợp Bộ luật Lao động 2019 — làm căn cứ thống nhất khi thiết kế, kiểm thử và phản biện kỹ thuật/nghiệp vụ.

---

## PHẦN 1: ĐẶT VẤN ĐỀ, PHẠM VI BÀI TOÁN & GIỚI HẠN HỆ THỐNG

### 1.1. Đặt vấn đề & Bối cảnh Bài toán Thực tế
Trong thực tế triển khai phần mềm quản trị nhân sự tại **Công ty TNHH TM Dịch vụ và Công nghệ LLA**, các giải pháp HRM đóng gói sẵn trên thị trường thường xây dựng theo mô hình dùng chung đại trà với công thức cứng (làm đủ tất cả Thứ 7 hoặc nghỉ hẳn T7, không tách chặng lương giữa tháng, quy trình thôi việc tách rời quản lý tài sản CNTT, mẫu bảng lương cố định theo chuẩn chung). Khi áp vào quy chế vận hành thực tế của Công ty LLA, phần mềm đóng gói bộc lộ nhiều điểm không tương thích:
1. **Đặc thù lịch làm việc & công chuẩn của LLA:** Công ty áp dụng **Thứ 7 làm việc cách tuần nhưng nhân hệ số `x2` công**, giữ mẫu số **`26` công chuẩn/tháng**, kèm cổng chặn kỷ luật đi muộn sau **`09:00`** (hủy công sáng), hạn mức **`3` lần xin đi muộn/tháng**, và ghi nhận phạt đi muộn ở **cột O nhưng không trừ vào Thực lĩnh Net** theo Điều 127 BLLĐ 2019.
2. **Đặc thù lộ trình đãi ngộ & tách chặng giữa tháng:** Nhân sự đi qua chuỗi *Thực tập T1 (800k, 0 phụ cấp) $\rightarrow$ Thực tập T2–3 (1.5M + 500k phụ cấp) $\rightarrow$ Thử việc (85% + 500k phụ cấp) $\rightarrow$ Chính thức (100%, chờ đóng BHXH & Công đoàn 100k)*, đồng thời phát sinh tách nhiều đoạn lương trên cùng 1 phiếu nếu chuyển giai đoạn hoặc tăng lương giữa tháng.
3. **Đặc thù kiểm soát rủi ro tài sản & hồ sơ cứng:** Khối CNTT cấp phát thiết bị theo combo chuẩn (`BBBG-LLA`), bắt buộc khóa chi trả lương nếu nhân sự mới quá hạn `7` ngày chưa nộp đủ hồ sơ gốc, và chặn tuyệt đối việc chốt thôi việc nếu chưa thu hồi 100% tài sản (`BM-02`) + khóa tài khoản tự động lúc `18:00`.

Vì vậy, bài toán đặt ra là **xây dựng hệ thống LLA Enterprise HRM theo hướng "May đo chuyên sâu" (Tailor-made HRM)** bám sát 100% quy chế nội bộ của Công ty LLA kết hợp Bộ luật Lao động 2019, thay cho việc ép quy trình công ty đi theo khuôn mẫu cứng của phần mềm đại trà.

### 1.2. Phân tích Bất cập & Giới hạn Phạm vi của Hướng Tiếp cận "May đo"
Bên cạnh ưu điểm giải quyết triệt để và chính xác bài toán vận hành tại Công ty LLA, cần nhìn nhận thẳng thắn **bất cập và giới hạn phạm vi (Scope & Limitations)** của hướng thiết kế hiện tại:
1. **Tính phụ thuộc vào quy chế đặc thù của một doanh nghiệp (Company-Specific Rules):**
   - Các thuật toán cốt lõi trong **Tính lương** (`payroll.routes.ts`, `hrCompensation.ts`) và **Chấm công** (`attendance.routes.ts`) đang cài đặt cấu trúc phù hợp với khối văn phòng/CNTT tại LLA (1 ca hành chính chính, cơ cấu cột lương chuẩn LLA, ẩn Thuế TNCN tháng `taxDeduction = 0`, cột phạt không trừ Net, lộ trình thực tập/thử việc cố định theo các chặng `INTERN_M1`, `INTERN_M2_3`, `PROBATION`).
   - Hệ quả là **hệ thống chưa đáp ứng trực tiếp (out-of-the-box) cho các công ty có mô hình vận hành khác biệt**, chẳng hạn: nhà máy sản xuất chia 3 ca xoay liên tục/tính lương theo sản phẩm, doanh nghiệp tính và khấu trừ Thuế TNCN lũy tiến trực tiếp trên bảng lương hàng tháng, hoặc doanh nghiệp có cơ cấu phụ cấp/hoa hồng/công thức lương hoàn toàn khác.
2. **Chưa hỗ trợ kiến trúc Đa doanh nghiệp (Multi-Tenant) & Tự dựng Công thức (No-Code Formula Engine):**
   - Hệ thống mới chỉ tách được phần **giá trị ngưỡng/tỷ lệ** ra `58` tham số động (`SystemSetting`), còn **cấu trúc công thức tính lương và luồng chuyển trạng thái** vẫn gắn với quy trình của Công ty LLA (Single-Tenant).
   - Muốn triển khai cho nhiều công ty khác nhau cùng lúc, cần nâng cấp thêm tầng **Dynamic Formula Builder** (cho phép mỗi công ty tự khai báo công thức cột lương) và phân tách dữ liệu theo `CompanyId / TenantId`.

### 1.3. Ranh giới giữa Phần Linh hoạt (Cấu hình được) và Phần May đo LLA
Để làm rõ mức độ tùy biến của hệ thống hiện tại, kiến trúc nghiệp vụ được phân tách thành 2 lớp:
- **Lớp đã Tham số hóa / Tùy biến được (`Configurable`):**
  - `58` tham số động trong `SystemSetting` (tỷ lệ BHXH/BHYT/BHTN, trần lương BH, số tháng chờ đóng BH, mức công đoàn, công chuẩn, mức trợ cấp thực tập/phụ cấp, % lương thử việc, chế độ Thứ 7 `ALTERNATING/ALL/NONE`, `PRO_RATA` vs `STEP_BASED`, ngưỡng đi muộn, trần OT, phép năm, ngưỡng & thưởng KPI…).
  - Danh mục **Ca làm việc (`Shift`)**, **Loại nghỉ phép (`LeaveTypeConfig`)**, **Ngày lễ (`Holiday`)**, **Nhóm quyền (`Role` / `Permission`)**.
  - Các tham số này giúp LLA (hoặc một công ty có mô hình tương đồng khối văn phòng/CNTT) điều chỉnh chính sách mà không cần sửa code.
- **Lớp May đo Đặc thù LLA (`Tailor-made Core`):**
  - Chuỗi giai đoạn `Thực tập T1 -> T2-3 -> Thử việc -> Chính thức`, cấu trúc phiếu lương LLA (`LLA_META`: bỏ TNCN tháng, tách cột phạt O khỏi `netSalary`), lịch Thứ 7 nhân hệ số, quy trình combo thiết bị `BBBG-LLA` / thu hồi `BM-02`, và chế tài khóa chi trả Onboarding / khóa tài khoản `18:00`.

### 1.4. Mục tiêu của Bài toán
- **Số hóa khép kín và chuẩn xác 100% quy chế Công ty LLA:** Tuyển dụng (ATS) $\rightarrow$ Offer & Pre-Onboarding $\rightarrow$ Onboarding & Tài sản (`BBBG-LLA`) $\rightarrow$ Hợp đồng & Quyết định $\rightarrow$ Chấm công/Phép/OT $\rightarrow$ KPI $\rightarrow$ Tính lương Split-Period $\rightarrow$ Offboarding (`BM-02` & Khóa `18:00`).
- **Tách bạch tham số chính sách & lưu vết kiểm toán:** Cho phép điều chỉnh các con số chính sách qua `SystemSetting` và ghi nhận toàn bộ lịch sử thay đổi/phê duyệt vào `AuditLog`.
- **Xác định rõ nền tảng để mở rộng:** Hoàn thiện chuẩn mực nghiệp vụ trên một doanh nghiệp điển hình (LLA) trước khi trừu tượng hóa thành nền tảng SaaS đa doanh nghiệp ở giai đoạn phát triển tiếp theo.

---

## PHẦN 2: KHẢO SÁT NGHIỆP VỤ & QUY TRÌNH ĐẶC THÙ TẠI CÔNG TY LLA

### 2.1. Các bên tham gia (Stakeholders & RBAC)
- **Ban Giám đốc (TGĐ / BOD):** Phê duyệt định biên phòng ban, duyệt đơn nghỉ phép dài ngày (`> 2` ngày), duyệt quyết định nhân sự cấp cao, phê duyệt mở khóa ngoại lệ chi trả lương (`BOD Override`), phê duyệt & khóa sổ kỳ lương (`LOCKED`).
- **Phòng Nhân sự (HR Manager / HR Staff / Tuyển dụng / C&B):** Quản lý chiến dịch tuyển dụng, gửi Offer, theo dõi Pre-Onboarding/Onboarding, lập hợp đồng lao động, quyết định nhân sự, kiểm tra chấm công và điều phối quy trình thôi việc.
- **Quản lý trực tiếp (Trưởng phòng / Department Head):** Duyệt bước 1 cho đơn xin nghỉ phép, đơn OT, đơn giải trình chấm công và chấm điểm KPI cho nhân sự thuộc phòng ban.
- **Kế toán tiền lương (Accountant):** Chạy bảng lương tháng, rà soát các khoản tạm ứng/phạt/công đoàn/bảo hiểm, xuất phiếu lương và trình khóa sổ.
- **Bộ phận CNTT (IT Support):** Cấp phát & thu hồi tài sản thiết bị theo combo chuẩn, hỗ trợ thu hồi quyền truy cập hệ thống khi nhân sự nghỉ việc.
- **Nhân viên (Employee — ESS) & Ứng viên (Candidate):** Tra cứu bảng công, quỹ phép, phiếu lương, gửi đơn từ trực tuyến; ứng viên ứng tuyển, phản hồi Offer và tự khai hồ sơ Pre-Onboarding.

### 2.2. Luồng Nghiệp vụ Tổng thể (End-to-End Lifecycle)
```mermaid
flowchart TD
    A["1. Tuyển dụng ATS\n(Khống chế định biên & chỉ tiêu)"] --> B["2. Phát hành Offer\n(Hạn 3 ngày, Lương thử việc >= 85%)"]
    B --> C["3. Pre-Onboarding\n(Ứng viên tự khai CCCD 12 số, Bank, MST)"]
    C --> D["4. Tiếp nhận & Onboarding\n(Checklist 7 ngày + Cấp phát tài sản BBBG-LLA)"]
    D --> E["5. Hợp đồng & Hồ sơ\n(Thực tập -> Thử việc -> Chính thức -> KXDTH)"]
    E --> F["6. Vận hành hàng ngày\n(Chấm công, Nghỉ phép, OT, Quyết định nhân sự)"]
    F --> G["7. Đánh giá KPI & Tính lương\n(Tách chặng giữa tháng, Bảo hiểm, Thưởng KPI, Khóa sổ)"]
    G --> H["8. Offboarding & Bảo mật\n(Thu hồi tài sản BM-02, Quyết toán phép, Khóa TK 18:00)"]
```

---

## PHẦN 3: ĐẶC TẢ BỘ QUY TẮC NGHIỆP VỤ BẮT BUỘC (LLA STANDARD RULES)

Phần này quy định chính thức **những quy tắc bắt buộc đang được áp dụng tại Công ty LLA**, kèm theo **Căn cứ áp dụng** và **Cơ sở phản biện** để trả lời khi có câu hỏi đối chiếu với mô hình bên ngoài.

### 3.1. Nhóm Quy tắc Tuyển dụng, Định biên & Hội nhập

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-REC-01** | **Khống chế cứng Định biên & Chỉ tiêu:** Không cho phép tiếp nhận/tạo nhân viên vượt quá định biên phòng ban (`Department.quota`) hoặc vượt chỉ tiêu tuyển (`JobPosting.amount`). Khi tuyển đủ chỉ tiêu, tin tuyển dụng tự động chuyển `CLOSED`. | [`employee.routes.ts`](../hrm-backend/src/routes/hr/employee.routes.ts#L148-L157), [`recruitment.helper.ts`](../hrm-backend/src/utils/recruitment.helper.ts#L18-L65) | Tránh tình trạng HR tuyển vượt ngân sách nhân sự đã được BOD phê duyệt đầu năm. |
| **BR-REC-02** | **Thời hạn Offer & Sàn lương thử việc:** Thư mời nhận việc mặc định hết hạn sau `3` ngày làm việc (`OFFER_EXPIRY_DAYS`), quá hạn hệ thống tự chuyển `REJECTED`. Tỷ lệ lương thử việc bắt buộc nằm trong khoảng `85% – 100%` (`PROBATION_SALARY_PERCENT`). | Điều 26 BLLĐ 2019; [`offer.routes.ts`](../hrm-backend/src/routes/recruitment/offer.routes.ts#L23-L152) | Tuân thủ sàn 85% theo luật lao động Việt Nam; không để Offer treo vô thời hạn làm giam chỉ tiêu tuyển dụng. |
| **BR-ONB-01** | **Chế tài nộp hồ sơ gốc Onboarding (`7` ngày):** Nhân sự mới (`ONBOARDING`) có `7` ngày (`ONBOARDING_CHECKLIST_DEADLINE`) từ ngày nhận việc để hoàn tất hồ sơ giấy tờ (CCCD, bằng cấp, khám sức khỏe). Quá hạn mà chưa xong, hệ thống tự động đánh dấu **Tạm khóa chi trả lương (`isPaymentLocked`)** trên bảng lương; chỉ mở khóa khi hoàn tất hoặc có phê duyệt ngoại lệ của BGĐ (`BOD Override` ghi vết `AuditLog`). | [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L475-L530), [`onboarding.routes.ts`](../hrm-backend/src/routes/hr/onboarding.routes.ts#L16-L160) | Thực tế doanh nghiệp thường gặp trường hợp nhân viên nhận lương xong nghỉ ngang mà chưa nộp hồ sơ pháp lý/MST/CCCD, gây rủi ro quyết toán thuế & BHXH. |

---

### 3.2. Nhóm Quy tắc Hợp đồng, Lộ trình Nhân sự & Quyết định

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-CTR-01** | **Lộ trình 3 giai đoạn đãi ngộ chuẩn LLA:**<br>1) **Thực tập (`INTERNSHIP`, chuẩn 3 tháng, tối đa 93 ngày):** Tháng 1 hưởng trợ cấp `800.000 đ` (tính theo công, **0 phụ cấp**); Từ Tháng 2 trở đi hưởng `1.500.000 đ` (tính theo công) **+ `500.000 đ` phụ cấp cố định**. Không đóng BHXH, không đóng Công đoàn.<br>2) **Thử việc (`PROBATION`, chuẩn 2 tháng):** Hưởng `85%` lương hợp đồng + `500.000 đ` phụ cấp cố định. Không đóng BHXH, không đóng Công đoàn.<br>3) **Chính thức (`OFFICIAL_1Y` / `INDEFINITE`):** Hưởng `100%` lương hợp đồng + phụ cấp, trích đóng BHXH (theo quy chế chờ BH) và Quỹ Công đoàn (`100.000 đ`). | Quy chế tài chính – nhân sự LLA; [`hrCompensation.ts`](../hrm-backend/src/utils/hrCompensation.ts#L163-L277) | Phản ánh đúng thực tế đào tạo thực tập sinh tại công ty CNTT: tháng đầu chủ yếu làm quen quy trình nên trợ cấp thấp hơn và chưa có phụ cấp xăng xe/ăn trưa như tháng 2–3. |
| **BR-CTR-02** | **Giới hạn thời hạn Thử việc & Số lần ký HĐ xác định thời hạn:**<br>- Thử việc tối đa `60` ngày với trình độ Cao đẳng/Đại học trở lên (`PROBATION_PERIOD_DAYS`); tối đa `30` ngày với Trung cấp/Sơ cấp/CNKT (`PROBATION_PERIOD_COLLEGE`).<br>- Hợp đồng xác định thời hạn (`OFFICIAL_1Y`) chỉ được ký tối đa `2` lần (`MAX_DEFINITE_CONTRACTS`); lần thứ 3 bắt buộc phải ký Không xác định thời hạn (`INDEFINITE`). | Điều 20 & Điều 27 BLLĐ 2019; [`contracts.routes.ts`](../hrm-backend/src/routes/hr/contracts.routes.ts#L173-L219) | Bắt buộc theo Bộ luật Lao động 2019, tránh tình trạng công ty ký hợp đồng 1 năm liên tục nhiều lần sai luật. |
| **BR-CTR-03** | **Đánh giá KHÔNG ĐẠT thử việc / thực tập:** Không tạo hợp đồng chấm dứt rác; hệ thống tự đóng hợp đồng đang chạy sang `TERMINATED`, chặn nếu còn tài sản chưa thu hồi (`BM-02`), chuyển nhân sự sang `RESIGNED` và khóa tài khoản đăng nhập. | Điều 27 BLLĐ 2019; [`contracts.routes.ts`](../hrm-backend/src/routes/hr/contracts.routes.ts#L82-L145) | Giữ lịch sử hợp đồng sạch, đồng thời bảo toàn nguyên tắc thu hồi tài sản trước khi kết thúc quan hệ lao động. |
| **BR-DEC-01** | **Quyết định nhân sự áp dụng theo Ngày hiệu lực:** Các quyết định (`SALARY_ADJUSTMENT`, `PROMOTION`, `DEMOTION`, `TRANSFER`, `RECRUITMENT`, `DISCIPLINE`) sau khi `APPROVED` chỉ cập nhật vào hồ sơ `Employee` và `Contract.baseSalary` khi `effectiveDate <= ngày hiện tại` (được quét tự động mỗi 15 phút qua `applyDueDecisions`). | [`decision.routes.ts`](../hrm-backend/src/routes/administrative/decision.routes.ts#L47-L156), [`index.ts`](../hrm-backend/src/index.ts#L63-L89) | Cho phép BGĐ ký duyệt quyết định trước (VD ký ngày 20 nhưng hiệu lực từ mùng 01 tháng sau) mà không làm biến động sai lương của tháng hiện tại. |

---

### 3.3. Nhóm Quy tắc Chấm công, Lịch Thứ 7 & Kỷ luật Đi muộn

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-ATT-01** | **Thứ 7 làm cách tuần nhân hệ số x2 & Công chuẩn 26 ngày:** Thứ 2–Thứ 6 tính `1.0` công/ngày; Thứ 7 áp dụng chế độ `ALTERNATING` (cách tuần so với mốc `2026-11-07`) — Thứ 7 đi làm được tính **hệ số `2.0` công** (`SATURDAY_WORK_MULTIPLIER = 2`), Thứ 7 tuần nghỉ tính `0` công. Mẫu số tính lương chuẩn là **`26` ngày/tháng** (`STANDARD_WORKING_DAYS`). | Quy chế làm việc đặc thù LLA; [`setting.routes.ts`](../hrm-backend/src/routes/system/setting.routes.ts#L780-L814) | **Tại sao T7 cách tuần lại x2 và công chuẩn là 26?** Một tháng có ~22 ngày T2–T6 + 2 ngày T7 đi làm. Nếu T7 chỉ tính 1 công thì tổng tháng chỉ có 24 công, còn nếu làm cả 4 T7 mới được 26 công. LLA cho nghỉ cách tuần để cân bằng cuộc sống nhưng vẫn nhân `x2` cho 2 ngày T7 đi làm (`22 + 2×2 = 26`), giúp nhân sự đi làm đầy đủ luôn đạt đủ **26/26 công chuẩn = 100% lương**. |
| **BR-ATT-02** | **Ân hạn 5 phút & Cổng chặn 09:00:** Ca hành chính mặc định `08:00 – 17:30` (nghỉ trưa `12:00 – 13:30`). Check-in sau `08:05` (`LATE_GRACE_PERIOD_MINUTES = 5`) đánh dấu `LATE`. Check-in sau `09:00` (`MORNING_LATE_CUTOFF_TIME`, không có phép sáng) bị **hủy toàn bộ công buổi sáng** (chỉ bắt đầu tính giờ công từ `13:30`). | [`attendance.routes.ts`](../hrm-backend/src/routes/attendance/attendance.routes.ts#L249-L316) | Chặn tình trạng nhân sự đi muộn 2–3 tiếng nhưng chiều vẫn ngồi bù giờ hoặc xin đi muộn nhẹ để hưởng đủ 1.0 công. |
| **BR-ATT-03** | **Tính công tỷ lệ (`PRO_RATA`) khi thiếu giờ:** Số công đạt được mặc định chia tỷ lệ `netHours / 8.0` (chế độ `PRO_RATA`), có thể cấu hình chuyển sang bậc thang `STEP_BASED` (`>= 7.5h` = `1.0`, `>= 3.5h` = `0.5`). Nếu có đơn giải trình/xin phép đi muộn được duyệt (trong hạn mức), bảo toàn `1.0` công. | [`attendance.routes.ts`](../hrm-backend/src/routes/attendance/attendance.routes.ts#L326-L380) | Công bằng hơn cách cắt cứng nửa công: nhân viên về sớm 1 tiếng (làm 7h) vẫn được ghi nhận `0.88` công thay vì rớt xuống `0.5` công. |
| **BR-ATT-04** | **Hạn mức đi muộn 3 lần/tháng & Cột phạt O KHÔNG trừ vào Thực lĩnh Net:** Mỗi tháng nhân viên được miễn phạt tối đa `3` lần đi muộn (`MAX_LATE_PERMISSION_PER_MONTH`). Vượt quá `3` lần, mỗi lần ghi nhận `50.000 đ` (`LATE_PENALTY_AMOUNT`) vào **Cột O trên bảng lương** để theo dõi/đối soát, **không trừ trực tiếp vào `netSalary`**. | Điều 102 & 127 BLLĐ 2019 + Quy chế bảng lương LLA; [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L174-L178), [L1030-L1034](file:///d:/HRM-DATN/hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1030-L1034) | **Trả lời khi bị hỏi vặn "Tại sao có cột Phạt đi muộn mà Thực lĩnh không trừ?":** Bộ luật Lao động 2019 (Điều 127) nghiêm cấm phạt tiền, cắt lương thay cho hình thức xử lý kỷ luật lao động. Do đó, LLA minh bạch số lần vi phạm ở cột O để trừ điểm thi đua/KPI hoặc quỹ nội bộ riêng, đảm bảo phiếu lương chính thức hợp pháp 100%. |

---

### 3.4. Nhóm Quy tắc Nghỉ phép năm & Làm thêm giờ (OT)

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-LEV-01** | **Tính phép năm theo mốc ngày 15 & Thâm niên:** Phép chuẩn `12` ngày/năm (`ANNUAL_LEAVE_BASE`), cứ đủ `5` năm cộng `+1` ngày (`SENIORITY_LEAVE_STEP`). Nhân sự vào làm từ ngày `01–15` của tháng (`LEAVE_MONTH_CUTOFF_DAY = 15`) được tính trọn tháng phép đó; vào sau ngày 15 chưa tính tháng đầu. | Điều 113, 114 BLLĐ 2019 & SOP LLA; [`leave.routes.ts`](../hrm-backend/src/routes/attendance/leave.routes.ts#L17-L99) | Chuẩn hóa cách làm tròn tháng đầu tiên minh bạch, tránh tranh cãi khi nhân sự vào làm ngày 25 hay ngày 05 trong tháng. |
| **BR-LEV-02** | **Bảo lưu phép tồn & Phân cấp duyệt:** Cuối năm được chuyển tối đa `5` ngày phép tồn (`MAX_CARRY_FORWARD_DAYS`) sang năm mới, hết hạn sau ngày `31/03` (`CARRY_FORWARD_EXPIRY_DATE`). Đơn nghỉ `> 2` ngày (`LEAVE_APPROVAL_THRESHOLD`) bắt buộc ghi rõ **Người nhận bàn giao** và phải qua cấp **BGĐ/TGĐ** duyệt sau Trưởng phòng. | SOP LLA; [`leave.routes.ts`](../hrm-backend/src/routes/attendance/leave.routes.ts#L553-L568) | Ngăn nhân sự dồn phép quá nhiều sang cuối năm hoặc nghỉ dài ngày mà không bàn giao công việc cho người thay thế. |
| **BR-LEV-03** | **Khóa thao tác khi Kỳ lương đã LOCKED & Soft-lock số dư:** Khi nộp đơn nghỉ phép năm, số ngày được tạm giữ (`usedDays`) ngay khi ở trạng thái `PENDING` để chống nộp trùng vượt số dư. Mọi đơn thuộc tháng có kỳ lương `LOCKED` đều bị chặn nộp/duyệt/thu hồi/hủy. | [`leave.routes.ts`](../hrm-backend/src/routes/attendance/leave.routes.ts#L487-L605) | Bảo toàn tính toàn vẹn giữa bảng công và bảng lương đã quyết toán; tránh tình trạng nộp nhiều đơn `PENDING` cùng lúc để lách số dư phép. |
| **BR-OT-01** | **Trần giờ OT & Mốc bắt đầu OT:** Chỉ ghi nhận OT sau giờ tan ca `17:30` (`STANDARD_SHIFT_END_TIME`). Khống chế cứng 3 tầng trần: tối đa `4h/ngày`, `40h/tháng`, `200h/năm`. Hệ số lương OT: ngày thường `150%`, cuối tuần `200%`, ngày lễ `300%`. | Điều 98 & Điều 107 BLLĐ 2019; [`ot.routes.ts`](../hrm-backend/src/routes/attendance/ot.routes.ts#L841-L910) | Đảm bảo doanh nghiệp không vi phạm trần làm thêm giờ luật định gây rủi ro khi thanh tra lao động. |

---

### 3.5. Nhóm Quy tắc Tiền lương, Bảo hiểm & Quyết toán

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-PAY-01** | **Tách chặng lương giữa tháng (Split-Period):** Khi tính lương tháng, hệ thống duyệt từng ngày chấm công của nhân viên để đối chiếu với hợp đồng và phụ lục hiệu lực tại ngày đó. Nếu có sự chuyển giai đoạn (Thực tập T1 $\rightarrow$ T2, Thử việc $\rightarrow$ Chính thức, Phụ lục tăng lương), phiếu lương tự tách thành nhiều đoạn (`splitSegments`), tính riêng công & đơn giá từng đoạn rồi cộng lại. | [`hrCompensation.ts`](../hrm-backend/src/utils/hrCompensation.ts#L309-L564) | Giải quyết triệt để bài toán thực tế rất phổ biến: nhân viên hết thử việc vào ngày 15 của tháng — nửa đầu tháng tính 85%, nửa sau tính 100% trên cùng 1 phiếu lương, không phải tách 2 nhân sự hay sửa tay. |
| **BR-PAY-02** | **Điều kiện đóng BHXH & Trần bảo hiểm 2 tầng:**<br>- Chỉ trích BHXH với hợp đồng Chính thức bắt đầu từ ngày `<= 15` của tháng (quy tắc ngày 15 BHXH VN) và đã qua thời gian chờ chính thức (`OFFICIAL_INSURANCE_DELAY_MONTHS = 3` tháng theo thiết lập mặc định của LLA; cấu hình về `0` nếu đóng ngay từ tháng ký HĐ chính thức).<br>- Nghỉ không lương trong tháng `>= 14` ngày (`BHXH_UNPAID_ABSENT_EXEMPT_DAYS`) $\rightarrow$ tháng đó miễn trích BHXH/BHYT/BHTN.<br>- Áp dụng **2 mức trần riêng**: BHXH (`8%`) + BHYT (`1.5%`) trần `46.800.000 đ` (`20 × 2.340.000 đ`); BHTN (`1%`) trần `99.200.000 đ` (`20 × 4.960.000 đ`). | Luật BHXH, BHYT, Việc làm & Quy chế LLA; [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L218-L284), [L1148-L1190](file:///d:/HRM-DATN/hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1148-L1190) | Tách đúng 2 trần theo quy định hiện hành (vì lương cơ sở khác lương tối thiểu vùng I — nhiều hệ thống gộp chung 1 trần là sai luật!). Quy tắc 14 ngày không lương cũng là điểm bám sát Luật BHXH thực tế. |
| **BR-PAY-03** | **Quỹ Công đoàn & Thuế TNCN theo mẫu LLA:**<br>- **Quỹ Công đoàn (`100.000 đ/tháng`):** Chỉ trừ khi nhân sự đã ký HĐ chính thức và có phát sinh ngày công làm việc trong tháng.<br>- **Thuế TNCN (`taxDeduction = 0`):** Mã nguồn có sẵn hàm biểu thuế lũy tiến 7 bậc (`calculatePIT`), nhưng trên bảng lương tháng thực tế của LLA theo mẫu kế toán công ty thì **không khấu trừ cột Thuế TNCN hàng tháng (`taxDeduction = 0`)**. | [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L174-L175), [L289-L306](file:///d:/HRM-DATN/hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L289-L306), [L1232-L1236](file:///d:/HRM-DATN/hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1232-L1236) | **Trả lời khi bị hỏi vặn về Thuế TNCN:** Công ty LLA quy mô SME, nhân sự được trả lương theo thỏa thuận thực tế và kế toán tách phần quyết toán thuế TNCN theo tờ khai thuế cuối năm (hoặc mặt bằng lương net dưới ngưỡng chịu thuế sau giảm trừ), nên mẫu bảng lương vận hành của LLA chủ động ẩn cột TNCN (`= 0`) theo đúng mẫu Excel thực tế của doanh nghiệp. |
| **BR-PAY-04** | **Bảo vệ dòng chỉnh tay & Khóa sổ kỳ lương (`LOCKED`):** Khi chạy lại bảng lương ở trạng thái `DRAFT`/`CALCULATED`, các phiếu lương Kế toán đã chỉnh tay (`isManualAdjusted = true`) được giữ nguyên số liệu đã nhập. Khi kỳ lương chuyển `LOCKED`, cấm tuyệt đối tính lại lương hay sửa công/đơn từ của tháng đó. | [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L854-L858), [L1206-L1215](file:///d:/HRM-DATN/hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1206-L1215) | Đảm bảo số liệu đã chi ngân hàng không bao giờ bị biến động bởi các thay đổi cấu hình về sau. |

---

### 3.6. Nhóm Quy tắc KPI, Thôi việc & An ninh Hệ thống

| Mã Rule | Quy định bắt buộc tại Công ty LLA | Căn cứ & Triển khai | Cơ sở phản biện khi bị hỏi vặn |
|---|---|---|---|
| **BR-KPI-01** | **Đánh giá 2 thành phần & Thưởng tự động vào lương:** Điểm tổng hợp KPI = `(Điểm KPI × Trọng số KPI%) + (Điểm Năng lực × Trọng số Năng lực%)` (mặc định `70/30`), giới hạn `0–100`. Xếp hạng theo ngưỡng `A >= 90`, `B >= 75`, `C >= 60`, `D < 60`; tự động cộng tiền thưởng tương ứng (`A: 1.000.000đ`, `B: 500.000đ`, `C/D: 0đ`) vào cột thưởng bảng lương. | [`kpi.routes.ts`](../hrm-backend/src/routes/payroll-kpi/kpi.routes.ts#L355-L388), [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1068-L1083) | Gắn kết trực tiếp hiệu suất với thu nhập hàng tháng, tự động hóa hoàn toàn khâu tổng hợp thưởng từ phòng chuyên môn sang kế toán. |
| **BR-OFF-01** | **Chốt chặn cứng Thôi việc & Quyết toán phép tồn:** Không cho phép hoàn tất thôi việc (`RESIGNED`) nếu nhân sự còn bất kỳ tài sản `ACTIVE` nào chưa thu hồi (`BM-02`) hoặc chưa hoàn tất checklist bàn giao. Trong kỳ lương tháng nghỉ việc, hệ thống tự động tính trả tiền những ngày phép năm còn dư chưa nghỉ (`leaveSettlementPay`). | Điều 48 & 113 BLLĐ 2019; [`employee.routes.ts`](../hrm-backend/src/routes/hr/employee.routes.ts#L1025-L1030), [`offboarding.routes.ts`](../hrm-backend/src/routes/hr/offboarding.routes.ts#L445-L490), [`payroll.routes.ts`](../hrm-backend/src/routes/payroll-kpi/payroll.routes.ts#L1120-L1140) | Triệt tiêu tình trạng mất máy tính/tài sản công ty khi nhân viên nghỉ việc mà HR đã lỡ đóng hồ sơ. |
| **BR-SEC-01** | **Khóa tài khoản tự động & Cron an ninh 18:00:** Khi nhân sự chuyển sang `RESIGNED` (và bật `AUTO_LOCK_RESIGNED_ACCOUNTS`), tài khoản đăng nhập bị khóa ngay. Ngoài ra, hệ thống chạy lịch tự động mỗi 15 phút, kích hoạt quét vào lúc **18:00 (UTC+7)** hàng ngày để khóa toàn bộ tài khoản của nhân sự có trạng thái `RESIGNED` nhưng vẫn còn phiên hoạt động. | [`index.ts`](../hrm-backend/src/index.ts#L73-L87), [`offboarding.routes.ts`](../hrm-backend/src/routes/hr/offboarding.routes.ts#L484-L490) | Đảm bảo người nghỉ việc có thể truy cập làm việc tới hết giờ hành chính ngày cuối cùng (`18:00`), sau đó hệ thống tự thu hồi quyền truy cập dữ liệu mật ngay lập tức. |

---

## PHẦN 4: BỘ CÂU HỎI PHẢN BIỆN THƯỜNG GẶP & CÂU TRẢ LỜI CHUẨN

| Câu hỏi phản biện có thể gặp | Trả lời chuẩn theo Thiết kế & Quy chế Công ty LLA |
|---|---|
| **0. "Hệ thống này đang làm theo kiểu may đo cho 1 công ty (LLA), vậy đem sang công ty khác thì phần lương/chấm công có dùng được không?"** | **Thừa nhận đúng phạm vi & làm rõ giá trị:** Đây là đồ án giải quyết bài toán thực tế tại **Công ty TNHH LLA** nên các quy tắc cốt lõi về cơ cấu bảng lương và chấm công được **may đo bám sát 100% quy chế LLA** (vì phần mềm đóng gói đại trà không xử lý được lịch T7 cách tuần x2, tách chặng lương giữa tháng, cột phạt không trừ Net, hay chốt chặn tài sản BM-02). Nếu áp dụng cho công ty khác có mô hình **tương đồng (khối văn phòng/CNTT)**, hệ thống **dùng lại được ngay** phần lớn nhờ `58` tham số động (`SystemSetting`) + bảng `Shift` + `LeaveTypeConfig`. Còn với công ty có mô hình **khác hẳn** (sản xuất 3 ca xoay, lương sản phẩm, khấu trừ TNCN theo tháng, đa công ty), đó là **giới hạn phạm vi hiện tại** và là hướng mở rộng lên **Multi-Tenant + Dynamic Payroll Formula Engine** ở giai đoạn sau. |
| **1. "Tại sao Thứ 7 làm cách tuần lại nhân hệ số 2 công, và công chuẩn vẫn là 26?"** | Theo chế độ làm việc của Công ty LLA, nhân viên làm 22 ngày T2–T6 và đi làm 2 ngày T7 (cách tuần). Để đảm bảo công chuẩn quy đổi ngang bằng với lịch 26 ngày công hành chính truyền thống mà vẫn cho nhân viên nghỉ 2 ngày T7/tháng, mỗi ngày T7 đi làm được tính `2.0` công (`22 + 2×2 = 26`). Nếu nghỉ không phép vào T7 phải đi làm, nhân viên bị mất `2.0` công tương ứng. |
| **2. "Tại sao đi muộn vượt 3 lần có phạt 50.000đ nhưng Thực lĩnh (Net) trên bảng lương lại không trừ?"** | Theo Điều 127 BLLĐ 2019, doanh nghiệp không được phạt tiền, cắt lương người lao động thay cho xử lý kỷ luật. Vì vậy trên bảng lương chính thức của LLA, khoản `50.000đ/lần` vượt hạn mức được tính và hiển thị ở **cột O** để làm căn cứ theo dõi thi đua/đóng quỹ nội bộ, tuyệt đối không trừ thẳng vào `netSalary`. |
| **3. "Tại sao trong hệ thống không khấu trừ Thuế TNCN hàng tháng?"** | Mã nguồn vẫn tích hợp sẵn hàm tính biểu thuế lũy tiến 7 bậc (`calculatePIT`), nhưng cấu hình vận hành thực tế của Công ty LLA hiện giữ cột thuế TNCN `= 0` theo đúng mẫu bảng lương Excel của phòng Kế toán LLA (quyết toán riêng theo năm / thu nhập sau giảm trừ chưa tới ngưỡng khấu trừ tại nguồn). |
| **4. "Tại sao đã ký hợp đồng chính thức rồi mà vẫn chờ 3 tháng mới đóng BHXH?"** | Đây là tham số động `OFFICIAL_INSURANCE_DELAY_MONTHS` (mặc định đang cấu hình `3` theo lộ trình chính sách giữ chân nhân sự của doanh nghiệp mẫu; khi áp dụng theo quy chuẩn đóng BHXH ngay từ ngày ký HĐ chính thức chỉ cần chỉnh tham số này về `0` trên giao diện Tham số nghiệp vụ mà không cần sửa code). |
| **5. "Nếu nhân viên đổi hợp đồng hoặc tăng lương vào ngày 15 giữa tháng thì tính lương kiểu gì?"** | Hệ thống không lấy cứng mức lương cuối tháng áp cho cả tháng, mà dùng thuật toán **Split-Period (`computeMonthlySplitCompensation`)**: quét từng ngày chấm công trong tháng để ghép đúng loại hợp đồng, giai đoạn (Thực tập T1/T2, Thử việc, Chính thức) và phụ lục lương hiệu lực tại ngày đó, tính riêng tiền lương từng chặng rồi cộng tổng trên cùng một phiếu lương. |
| **6. "Thay đổi tham số thử việc hay công chuẩn giữa chừng có làm hỏng dữ liệu cũ không?"** | Không. Các tham số hạn mức (thử việc, thực tập, OT, Offer) chỉ kiểm tra khi tạo mới; các kỳ lương đã `LOCKED` được bảo vệ bất biến; dữ liệu chấm công cũ đã lưu cứng số công vào DB. Tuy nhiên cần lưu ý các tham số bảo lưu số dư (như Quỹ phép năm hoặc Ngưỡng KPI) chỉ nên điều chỉnh vào đầu chu kỳ mới (chi tiết rủi ro kỹ thuật xem tại [`BAO_CAO_RA_SOAT_THAM_SO_VA_LOGIC_NGHIEP_VU.md`](./BAO_CAO_RA_SOAT_THAM_SO_VA_LOGIC_NGHIEP_VU.md)). |
