import express, { Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, requireRole } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';

const router = express.Router();

const adminOnly = requireRole('ADMIN', 'SUPER_ADMIN');
const hrOrAdmin = requireRole('ADMIN', 'SUPER_ADMIN', 'HR_MANAGER');

// ==========================================
// 1. SYSTEM SETTINGS (Cấu hình tham số)
// ==========================================

const DEFAULT_SETTINGS = [
  // ==========================================
  // 1. TIỀN LƯƠNG & THUẾ TNCN (PAYROLL)
  // ==========================================
  {
    category: 'PAYROLL',
    key: 'BHXH_RATE',
    name: 'Tỷ lệ trích Bảo hiểm xã hội (BHXH) NLĐ đóng',
    value: '8',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tỷ lệ đóng BHXH bắt buộc của người lao động (8% trên mức lương đóng BHXH, trần 20× lương cơ sở).'
  },
  {
    category: 'PAYROLL',
    key: 'BHYT_RATE',
    name: 'Tỷ lệ trích Bảo hiểm y tế (BHYT) NLĐ đóng',
    value: '1.5',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tỷ lệ đóng BHYT bắt buộc của người lao động (1.5% trên mức lương đóng BHXH, trần 20× lương cơ sở).'
  },
  {
    category: 'PAYROLL',
    key: 'BHTN_RATE',
    name: 'Tỷ lệ trích Bảo hiểm thất nghiệp (BHTN) NLĐ đóng',
    value: '1',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tỷ lệ đóng BHTN của người lao động (1% trên mức lương đóng BHTN, trần 20× lương tối thiểu vùng).'
  },
  {
    category: 'PAYROLL',
    key: 'MAX_INSURANCE_SALARY',
    name: 'Mức trần lương đóng BHXH & BHYT (20× Lương cơ sở)',
    value: '46800000',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Tương đương 20 lần mức lương cơ sở (2.340.000 VNĐ x 20) áp dụng cho BHXH 8% và BHYT 1.5%.'
  },
  {
    category: 'PAYROLL',
    key: 'MAX_BHTN_SALARY',
    name: 'Mức trần lương đóng BHTN (20× Lương tối thiểu vùng I 2026)',
    value: '106200000',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Tương đương 20 lần mức lương tối thiểu vùng I năm 2026 theo NĐ 293/2025/NĐ-CP (5.310.000 VNĐ x 20 = 106.200.000 VNĐ) áp dụng riêng cho BHTN 1%.'
  },
  {
    category: 'PAYROLL',
    key: 'OFFICIAL_INSURANCE_DELAY_MONTHS',
    name: 'Số tháng chính thức trước khi đóng BHXH',
    value: '3',
    dataType: 'NUMBER',
    unit: 'Tháng',
    description: 'Số tháng làm việc chính thức trước khi bắt đầu trích đóng BHXH, BHYT, BHTN (ví dụ: 3 = sau 3 tháng chính thức mới đóng; 0 = đóng ngay khi ký hợp đồng chính thức).'
  },
  {
    category: 'PAYROLL',
    key: 'BHXH_UNPAID_ABSENT_EXEMPT_DAYS',
    name: 'Số ngày nghỉ không lương miễn đóng BHXH trong tháng',
    value: '14',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Theo Luật BHXH: Nếu nhân sự nghỉ không hưởng lương từ mức ngày này trở lên trong tháng thì tháng đó không trích đóng BHXH, BHYT, BHTN.'
  },
  {
    category: 'PAYROLL',
    key: 'STANDARD_WORKING_DAYS',
    name: 'Số ngày công chuẩn tham chiếu (Tự động tính động theo lịch từng tháng)',
    value: '26',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Số ngày công tham chiếu mặc định khi không tính theo lịch tháng (Hệ thống tự động tính công chuẩn từng tháng = Số ngày T2-T6 + Số ngày Thứ 7 đi làm cách tuần x Hệ số Thứ 7).'
  },
  {
    category: 'PAYROLL',
    key: 'DEFAULT_FIXED_ALLOWANCE',
    name: 'Phụ cấp Điện thoại + Xăng xe + Phụ cấp ăn trưa mặc định',
    value: '500000',
    dataType: 'NUMBER',
    unit: 'VNĐ / tháng',
    description: 'Mức phụ cấp cố định (Điện thoại + Xăng xe + Ăn trưa) mặc định hàng tháng cho Thực tập tháng 2+, Thử việc và Chính thức theo quy chế Công ty LLA.'
  },
  {
    category: 'PAYROLL',
    key: 'INTERN_MONTH1_STIPEND',
    name: 'Trợ cấp thực tập tháng đầu tiên (đủ công chuẩn)',
    value: '800000',
    dataType: 'CURRENCY',
    unit: 'VNĐ / tháng',
    description: 'Mức trợ cấp cơ bản cho Thực tập sinh trong tháng thứ 1 (chia theo ngày công thực tế / công chuẩn, chưa áp dụng phụ cấp cố định).'
  },
  {
    category: 'PAYROLL',
    key: 'INTERN_MONTH2_3_STIPEND',
    name: 'Trợ cấp thực tập từ tháng thứ 2 trở đi (chưa gồm phụ cấp)',
    value: '1500000',
    dataType: 'CURRENCY',
    unit: 'VNĐ / tháng',
    description: 'Mức trợ cấp cơ bản cho Thực tập sinh từ tháng thứ 2 đến hết tháng thứ 3 (chia theo ngày công thực tế, cộng thêm phụ cấp cố định).'
  },
  {
    category: 'PAYROLL',
    key: 'LATE_PENALTY_AMOUNT',
    name: 'Mức phạt tiền mỗi lần đi muộn vượt hạn mức',
    value: '50000',
    dataType: 'NUMBER',
    unit: 'VNĐ / lần',
    description: 'Số tiền phạt trừ vào cột "Phạt đi muộn + phạt khác" cho mỗi lần đi muộn không phép hoặc vượt hạn mức.'
  },
  {
    category: 'PAYROLL',
    key: 'UNION_FEE_RATE',
    name: 'Mức đóng Quỹ Công đoàn sau khi ký hợp đồng chính thức',
    value: '100000',
    dataType: 'NUMBER',
    unit: 'VNĐ / tháng',
    description: 'Mức trích nộp Quỹ Công đoàn hàng tháng trên bảng lương (cột P - mặc định 100.000 VNĐ/tháng). Tự động áp dụng từ khi nhân viên đã ký hợp đồng chính thức; thực tập và thử việc chưa ký chính thức sẽ không trừ.'
  },

  // ==========================================
  // 2. CHẤM CÔNG & TĂNG CA (ATTENDANCE)
  // ==========================================
  {
    category: 'ATTENDANCE',
    key: 'SATURDAY_WORK_MODE',
    name: 'Chế độ làm việc ngày Thứ 7 (ALTERNATING: Cách tuần / ALL: Mọi T7 / NONE: Nghỉ T7)',
    value: 'ALTERNATING',
    dataType: 'STRING',
    unit: 'ALTERNATING | ALL | NONE',
    description: 'Cấu hình lịch làm việc ngày Thứ 7: ALTERNATING (Làm cách tuần), ALL (Làm tất cả Thứ 7), NONE (Nghỉ toàn bộ Thứ 7).'
  },
  {
    category: 'ATTENDANCE',
    key: 'SATURDAY_WORK_MULTIPLIER',
    name: 'Hệ số nhân ngày công Thứ 7 đi làm (x2 công)',
    value: '2',
    dataType: 'NUMBER',
    unit: 'Hệ số công',
    description: 'Hệ số nhân ngày công khi đi làm vào Thứ 7 lịch làm việc (VD: 2 = làm đủ ca Thứ 7 tính 2.0 công, làm nửa ngày tính 1.0 công).'
  },
  {
    category: 'ATTENDANCE',
    key: 'SATURDAY_ANCHOR_DATE',
    name: 'Ngày Thứ 7 mốc chu kỳ đi làm cách tuần (YYYY-MM-DD)',
    value: '2026-11-07',
    dataType: 'STRING',
    unit: 'YYYY-MM-DD',
    description: 'Ngày Thứ 7 đi làm dùng làm mốc chuẩn tính chu kỳ cách tuần (VD: 2026-11-07 đi làm -> 14/11 nghỉ -> 21/11 đi làm).'
  },
  {
    category: 'ATTENDANCE',
    key: 'OT_RATE_NORMAL',
    name: 'Hệ số lương làm thêm giờ ngày làm việc thường',
    value: '150',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tối thiểu 150% theo Điều 98 Bộ luật Lao động.'
  },
  {
    category: 'ATTENDANCE',
    key: 'OT_RATE_WEEKEND',
    name: 'Hệ số lương làm thêm giờ ngày nghỉ hàng tuần',
    value: '200',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tối thiểu 200% áp dụng vào ngày Thứ 7, Chủ nhật.'
  },
  {
    category: 'ATTENDANCE',
    key: 'OT_RATE_HOLIDAY',
    name: 'Hệ số lương làm thêm giờ ngày Lễ, Tết có hưởng lương',
    value: '300',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Tối thiểu 300% chưa kể tiền lương ngày lễ đối với người lao động hưởng lương ngày.'
  },
  {
    category: 'ATTENDANCE',
    key: 'MAX_OT_HOURS_DAY',
    name: 'Giới hạn số giờ làm thêm tối đa trong ngày',
    value: '4',
    dataType: 'NUMBER',
    unit: 'Giờ / ngày',
    description: 'Điều 107 Bộ luật Lao động 2019: Không quá 50% số giờ làm việc bình thường trong 01 ngày (mặc định 4 giờ/ngày).'
  },
  {
    category: 'ATTENDANCE',
    key: 'MAX_OT_HOURS_MONTH',
    name: 'Giới hạn số giờ làm thêm tối đa trong tháng',
    value: '40',
    dataType: 'NUMBER',
    unit: 'Giờ / tháng',
    description: 'Điều 107 Bộ luật Lao động 2019: Tổng số giờ làm thêm không quá 40 giờ trong 01 tháng.'
  },
  {
    category: 'ATTENDANCE',
    key: 'MAX_OT_HOURS_YEAR',
    name: 'Giới hạn số giờ làm thêm tối đa trong năm',
    value: '200',
    dataType: 'NUMBER',
    unit: 'Giờ / năm',
    description: 'Điều 107 Bộ luật Lao động 2019: Không quá 200 giờ trong 01 năm (trường hợp đặc biệt tối đa 300 giờ).'
  },
  {
    category: 'ATTENDANCE',
    key: 'LATE_GRACE_PERIOD_MINUTES',
    name: 'Thời gian ân hạn vào ca (Chưa tính đi muộn)',
    value: '5',
    dataType: 'NUMBER',
    unit: 'Phút',
    description: 'Số phút nhân viên được phép đến sau giờ bắt đầu ca mà vẫn được tính đúng giờ (Mặc định 5 phút).'
  },
  {
    category: 'ATTENDANCE',
    key: 'MORNING_LATE_CUTOFF_TIME',
    name: 'Mốc giờ giới hạn đi muộn buổi sáng (Quá mốc này hủy công sáng)',
    value: '09:00',
    dataType: 'STRING',
    unit: 'HH:mm',
    description: 'Cổng chặn kỷ luật: Đến sau mốc này (muộn quá 1 tiếng) bị hủy toàn bộ công buổi sáng (0 công sáng), chỉ bắt đầu tính giờ từ ca chiều.'
  },
  {
    category: 'ATTENDANCE',
    key: 'ATTENDANCE_WORK_CALCULATION_MODE',
    name: 'Chế độ tính công khi về sớm / thiếu giờ (PRO_RATA / STEP_BASED)',
    value: 'PRO_RATA',
    dataType: 'STRING',
    unit: 'PRO_RATA | STEP_BASED',
    description: 'PRO_RATA: Công tính theo tỷ lệ giờ làm thực tế / 8.0 giờ (ví dụ làm 7h = 0.88 công, 6h = 0.75 công); STEP_BASED: Tính bậc thang (≥7h = 1 công, ≥3.5h = 0.5 công).'
  },
  {
    category: 'ATTENDANCE',
    key: 'STANDARD_WORK_HOURS_PER_DAY',
    name: 'Số giờ làm việc tiêu chuẩn 1 ngày công hoàn chỉnh',
    value: '8.0',
    dataType: 'NUMBER',
    unit: 'Giờ',
    description: 'Số giờ làm việc chuẩn để chia tỷ lệ tính công trong chế độ PRO_RATA (netHours / standardHours).'
  },
  {
    category: 'ATTENDANCE',
    key: 'MAX_LATE_PERMISSION_PER_MONTH',
    name: 'Hạn mức xin phép đi muộn được miễn phạt trong tháng',
    value: '3',
    dataType: 'NUMBER',
    unit: 'Lần / tháng',
    description: 'Số lần tối đa nhân viên làm Đơn xin phép đi muộn (dưới 1 tiếng) được tính đủ 1.0 công và miễn phạt.'
  },
  {
    category: 'ATTENDANCE',
    key: 'MIN_HOURS_FULL_DAY',
    name: 'Số giờ làm việc tối thiểu để tính đủ 1.0 công',
    value: '7.5',
    dataType: 'NUMBER',
    unit: 'Giờ',
    description: 'Nếu thời gian làm việc thực tế đạt ngưỡng này thì được tính đủ 1 ngày công.'
  },
  {
    category: 'ATTENDANCE',
    key: 'MIN_HOURS_HALF_DAY',
    name: 'Số giờ làm việc tối thiểu để tính 0.5 công',
    value: '3.5',
    dataType: 'NUMBER',
    unit: 'Giờ',
    description: 'Nếu thời gian làm việc thực tế từ 3.5 giờ đến dưới 7.5 giờ thì được tính nửa ngày công.'
  },
  {
    category: 'ATTENDANCE',
    key: 'WFH_ALERT_THRESHOLD',
    name: 'Ngưỡng cảnh báo tỷ lệ làm việc từ xa (WFH) phòng ban',
    value: '30',
    dataType: 'PERCENT',
    unit: '% quân số',
    description: 'Hệ thống phát cảnh báo khi tỷ lệ nhân sự làm việc tại nhà của một phòng ban vượt ngưỡng này trong ngày.'
  },
  {
    category: 'ATTENDANCE',
    key: 'STANDARD_SHIFT_END_TIME',
    name: 'Giờ tan ca làm việc tiêu chuẩn (Mốc bắt đầu tính làm thêm giờ)',
    value: '17:30',
    dataType: 'STRING',
    unit: 'HH:mm',
    description: 'Mốc thời gian kết thúc ca làm việc chính thức. Thời gian làm thêm (OT) chỉ bắt đầu được ghi nhận sau mốc giờ này căn cứ theo quẹt thẻ ra.'
  },

  // ==========================================
  // 3. HỢP ĐỒNG & NHÂN SỰ (HR)
  // ==========================================
  {
    category: 'HR',
    key: 'CONTRACT_EXPIRY_WARN_DAYS',
    name: 'Thời gian phát cảnh báo trước hạn Hợp đồng lao động',
    value: '30',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Hệ thống tự động kích hoạt cảnh báo tái ký HĐLĐ cho HR và Trưởng phòng trước khi HĐ cũ hết hạn.'
  },
  {
    category: 'HR',
    key: 'PROBATION_PERIOD_DAYS',
    name: 'Thời gian thử việc tiêu chuẩn chức danh đại học/chuyên môn',
    value: '60',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Điều 27 Bộ luật Lao động 2019: Tối đa 60 ngày đối với công việc có chức danh nghề nghiệp cần trình độ từ cao đẳng trở lên.'
  },
  {
    category: 'HR',
    key: 'PROBATION_PERIOD_COLLEGE',
    name: 'Thời gian thử việc chức danh trung cấp/công nhân kỹ thuật',
    value: '30',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Điều 27 Bộ luật Lao động 2019: Tối đa 30 ngày đối với công việc có chức danh nghề nghiệp cần trình độ trung cấp.'
  },
  {
    category: 'HR',
    key: 'MAX_INTERNSHIP_DAYS',
    name: 'Thời gian tối đa của Hợp đồng Thực tập',
    value: '93',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Giới hạn số ngày tối đa khi lập Hợp đồng Thực tập (mặc định 93 ngày ≈ 3 tháng).'
  },
  {
    category: 'HR',
    key: 'MAX_DEFINITE_CONTRACTS',
    name: 'Số lần tối đa được ký HĐLĐ xác định thời hạn',
    value: '2',
    dataType: 'NUMBER',
    unit: 'Lần ký',
    description: 'Điều 20 Bộ luật Lao động 2019: Tối đa 2 lần ký xác định thời hạn, lần tiếp theo bắt buộc phải ký Không xác định thời hạn.'
  },
  {
    category: 'HR',
    key: 'ANNUAL_LEAVE_BASE',
    name: 'Số ngày nghỉ phép năm tiêu chuẩn',
    value: '12',
    dataType: 'NUMBER',
    unit: 'Ngày / năm',
    description: 'Điều 113 Bộ luật Lao động: Người lao động làm đủ 12 tháng được nghỉ 12 ngày phép nguyên lương.'
  },
  {
    category: 'HR',
    key: 'SENIORITY_LEAVE_STEP',
    name: 'Số năm thâm niên được cộng thêm 01 ngày phép',
    value: '5',
    dataType: 'NUMBER',
    unit: 'Năm',
    description: 'Điều 114 Bộ luật Lao động: Cứ đủ 05 năm làm việc thì số ngày nghỉ phép năm được tăng thêm tương ứng 01 ngày.'
  },
  {
    category: 'HR',
    key: 'LEAVE_APPROVAL_THRESHOLD',
    name: 'Ngưỡng ngày nghỉ phép phân cấp Tổng Giám Đốc phê duyệt',
    value: '2',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Đơn xin nghỉ từ mức ngày này trở lên bắt buộc phải qua cấp TGĐ/CEO duyệt sau khi Trưởng phòng đã thông qua.'
  },
  {
    category: 'HR',
    key: 'LEAVE_CALC_BASE_DATE',
    name: 'Mốc ngày bắt đầu tính Quỹ phép năm (SOP LLA & BLLĐ)',
    value: 'JOIN_DATE',
    dataType: 'TEXT',
    unit: 'Loại mốc',
    description: 'JOIN_DATE: Tính từ ngày bắt đầu vào làm trên hồ sơ gốc (kể cả thời gian thử việc theo Khoản 2 Điều 65 NĐ 145/2020 & SOP LLA). OFFICIAL_DATE: Chỉ tính từ ngày ký HĐLĐ chính thức.'
  },
  {
    category: 'HR',
    key: 'LEAVE_MONTH_CUTOFF_DAY',
    name: 'Mốc ngày cắt tính trọn tháng phép khi vào làm (SOP LLA)',
    value: '15',
    dataType: 'NUMBER',
    unit: 'Ngày trong tháng',
    description: 'Theo quy chế LLA: Nhân sự vào làm từ ngày 01 đến ngày 15 của tháng thì tháng đó được tính trọn (+1 ngày phép); vào sau ngày 15 thì tháng đó chưa tính.'
  },
  {
    category: 'HR',
    key: 'MAX_CARRY_FORWARD_DAYS',
    name: 'Số ngày phép tồn tối đa được chuyển sang năm sau (SOP LLA)',
    value: '5',
    dataType: 'NUMBER',
    unit: 'Ngày',
    description: 'Quy chế LLA: Hết năm, tối đa 5 ngày phép năm cũ chưa nghỉ được bảo lưu chuyển sang năm sau. Phần vượt quá 5 ngày sẽ tự động hết hạn.'
  },
  {
    category: 'HR',
    key: 'CARRY_FORWARD_EXPIRY_DATE',
    name: 'Hạn chót sử dụng ngày phép năm cũ chuyển tiếp',
    value: '03-31',
    dataType: 'TEXT',
    unit: 'Tháng-Ngày (MM-DD)',
    description: 'Phép năm cũ chuyển sang chỉ có giá trị sử dụng đến hết ngày này (Mặc định 31/03 hàng năm theo SOP LLA). Sau ngày này số dư phép tồn cũ sẽ tự động về 0.'
  },
  {
    category: 'HR',
    key: 'MIN_OFFICIAL_MONTHS_FOR_LEAVE',
    name: 'Số tháng làm việc chính thức tối thiểu để kích hoạt Quỹ phép năm',
    value: '0',
    dataType: 'NUMBER',
    unit: 'Tháng',
    description: 'Mặc định 0 theo BLLĐ 2019 & SOP LLA (tính ngay từ ngày vào làm). Có thể cấu hình thành 1-3 tháng nếu công ty áp dụng quy chế riêng.'
  },
  {
    category: 'HR',
    key: 'LEAVE_ACCRUAL_MODE',
    name: 'Cách tính ngày phép khi hoàn thành đủ thời gian thử thách',
    value: 'FULL_ACCUMULATED',
    dataType: 'TEXT',
    unit: 'Quy tắc',
    description: 'FULL_ACCUMULATED: Tính trọn vẹn số tháng làm việc từ ngày bắt đầu vào làm theo BLLĐ 2019. PRORATED_REMAINING: Chỉ tính các tháng còn lại trong năm.'
  },
  {
    category: 'HR',
    key: 'AUTO_LOCK_RESIGNED_ACCOUNTS',
    name: 'Tự động vô hiệu hóa tài khoản khi nhân sự Thôi việc',
    value: 'true',
    dataType: 'BOOLEAN',
    unit: '',
    description: 'Khóa tài khoản hệ thống ngay khi Quyết định Thôi việc có hiệu lực nhằm bảo mật dữ liệu doanh nghiệp.'
  },

  // ==========================================
  // 4. TUYỂN DỤNG & ĐÃI NGỘ (RECRUITMENT)
  // ==========================================
  {
    category: 'RECRUITMENT',
    key: 'PROBATION_SALARY_PERCENT',
    name: 'Tỷ lệ lương trong thời gian thử việc',
    value: '85',
    dataType: 'PERCENT',
    unit: '%',
    description: 'Điều 26 Bộ luật Lao động 2019: Tiền lương thử việc tối thiểu bằng 85% mức lương của công việc đó.'
  },
  {
    category: 'RECRUITMENT',
    key: 'INTERN_DURATION_MONTHS',
    name: 'Thời gian thực tập tiêu chuẩn',
    value: '3',
    dataType: 'NUMBER',
    unit: 'Tháng',
    description: 'Thời gian thực tập chuẩn trước khi đánh giá chuyển sang Thử việc (Tháng 1: 800k; Tháng 2-3: 1.5M + 500k phụ cấp).'
  },
  {
    category: 'RECRUITMENT',
    key: 'PROBATION_DURATION_MONTHS',
    name: 'Thời gian thử việc tiêu chuẩn',
    value: '2',
    dataType: 'NUMBER',
    unit: 'Tháng',
    description: 'Thời gian thử việc chuẩn (2 tháng) hưởng 85% lương hợp đồng + phụ cấp trước khi chuyển Chính thức 100% lương.'
  },
  {
    category: 'RECRUITMENT',
    key: 'OFFER_EXPIRY_DAYS',
    name: 'Thời hạn phản hồi Thư mời nhận việc (Offer Letter)',
    value: '3',
    dataType: 'NUMBER',
    unit: 'Ngày làm việc',
    description: 'Số ngày tối đa ứng viên có quyền xác nhận chấp thuận hoặc từ chối Thư mời nhận việc.'
  },
  {
    category: 'RECRUITMENT',
    key: 'ONBOARDING_CHECKLIST_DEADLINE',
    name: 'Thời hạn hoàn tất nộp hồ sơ hội nhập nhân sự mới',
    value: '7',
    dataType: 'NUMBER',
    unit: 'Ngày làm việc',
    description: 'Thời hạn tân tuyển phải hoàn thiện nộp đủ CCCD, văn bằng chứng chỉ, giấy khám sức khỏe và cam kết bảo mật.'
  },

  // ==========================================
  // 5. HIỆU SUẤT & KPI (PERFORMANCE)
  // ==========================================
  {
    category: 'PERFORMANCE',
    key: 'KPI_RATING_A_MIN',
    name: 'Điểm tối thiểu xếp loại Xuất sắc (Hạng A)',
    value: '90',
    dataType: 'NUMBER',
    unit: 'Điểm / 100',
    description: 'Ngưỡng điểm KPI để được bình xét danh hiệu nhân sự Xuất sắc và hưởng 100% - 120% thưởng hiệu quả.'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_RATING_B_MIN',
    name: 'Điểm tối thiểu xếp loại Tốt (Hạng B)',
    value: '75',
    dataType: 'NUMBER',
    unit: 'Điểm / 100',
    description: 'Ngưỡng điểm KPI để xếp loại nhân sự Hoàn thành tốt nhiệm vụ.'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_RATING_C_MIN',
    name: 'Điểm tối thiểu xếp loại Đạt (Hạng C)',
    value: '60',
    dataType: 'NUMBER',
    unit: 'Điểm / 100',
    description: 'Dưới mức điểm này nhân viên bị xếp loại Không đạt (Hạng D) và cần xây dựng kế hoạch cải thiện hiệu suất (PIP).'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_BONUS_GRADE_A',
    name: 'Tiền thưởng KPI Xếp loại Xuất sắc (Hạng A)',
    value: '1000000',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Mức tiền thưởng hiệu suất tự động cộng vào bảng lương cho nhân sự đạt KPI Xuất sắc (Hạng A).'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_BONUS_GRADE_B',
    name: 'Tiền thưởng KPI Xếp loại Tốt (Hạng B)',
    value: '500000',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Mức tiền thưởng hiệu suất tự động cộng vào bảng lương cho nhân sự đạt KPI Tốt (Hạng B).'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_BONUS_GRADE_C',
    name: 'Tiền thưởng KPI Xếp loại Đạt (Hạng C)',
    value: '0',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Mức tiền thưởng hiệu suất cho nhân sự xếp loại Cần cải thiện (Hạng C).'
  },
  {
    category: 'PERFORMANCE',
    key: 'KPI_BONUS_GRADE_D',
    name: 'Tiền thưởng KPI Xếp loại Không đạt (Hạng D)',
    value: '0',
    dataType: 'NUMBER',
    unit: 'VNĐ',
    description: 'Mức tiền thưởng hiệu suất cho nhân sự xếp loại Không đạt (Hạng D).'
  }
];

let seedInFlight: Promise<void> | null = null;
let didSeedSettings = false;

export const seedDefaultSettings = async (force = false) => {
  if (didSeedSettings && !force) return;
  if (seedInFlight) return seedInFlight;

  seedInFlight = (async () => {
    // Gỡ bỏ các tham số cũ không còn sử dụng (gộp bảo hiểm, giảm trừ Thuế TNCN & ngày chốt 25)
    await prisma.systemSetting.deleteMany({
      where: { key: { in: ['INSURANCE_RATE', 'PERSONAL_DEDUCTION', 'DEPENDENT_DEDUCTION', 'PAYROLL_CUTOFF_DAY'] } }
    });
    for (const s of DEFAULT_SETTINGS) {
      await prisma.systemSetting.upsert({
        where: { key: s.key },
        update: {},
        create: s
      });
      if (s.key === 'STANDARD_WORKING_DAYS') {
        await prisma.systemSetting.updateMany({
          where: { key: s.key, value: '22' },
          data: { value: '26', name: s.name, description: s.description }
        });
      }
      if (s.key === 'UNION_FEE_RATE') {
        await prisma.systemSetting.updateMany({
          where: {
            key: s.key,
            value: '0',
            description: 'Mức trích nộp Quỹ Công đoàn hàng tháng trên bảng lương (cột Quỹ Công đoàn).'
          },
          data: { value: '100000', name: s.name, description: s.description }
        });
      }
    }
    didSeedSettings = true;
  })().finally(() => {
    seedInFlight = null;
  });

  return seedInFlight;
};

const DEFAULT_SETTINGS_MAP = new Map(DEFAULT_SETTINGS.map(s => [s.key, s.value]));
const DEFAULT_SETTINGS_OBJ_MAP = new Map(DEFAULT_SETTINGS.map(s => [s.key, s]));

const attachDefaultValues = (rows: any[]) =>
  rows.map(r => ({
    ...r,
    defaultValue: DEFAULT_SETTINGS_MAP.has(r.key) ? DEFAULT_SETTINGS_MAP.get(r.key) : r.value
  }));

// GET /api/settings - Lấy toàn bộ tham số nghiệp vụ (Cần đăng nhập)
router.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    await seedDefaultSettings();
    const settings = await prisma.systemSetting.findMany({
      orderBy: [{ category: 'asc' }, { key: 'asc' }]
    });

    res.json(attachDefaultValues(settings));
  } catch (error: any) {
    console.error('Error fetching settings:', error);
    res.status(500).json({ error: 'Lỗi khi tải cấu hình tham số nghiệp vụ' });
  }
});

// POST /api/settings/reset - Khôi phục toàn bộ tham số về mặc định pháp luật
router.post('/reset', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    for (const s of DEFAULT_SETTINGS) {
      await prisma.systemSetting.upsert({
        where: { key: s.key },
        update: {
          value: s.value,
          name: s.name,
          category: s.category,
          dataType: s.dataType,
          unit: s.unit,
          description: s.description
        },
        create: s
      });
    }

    await createAuditLog({
      action: 'RESET_SETTINGS',
      tableName: 'SystemSetting',
      recordId: 'ALL',
      accountId: req.user?.accountId,
      details: 'Khôi phục toàn bộ tham số nghiệp vụ hệ thống về chuẩn mặc định của pháp luật.'
    });

    const settings = await prisma.systemSetting.findMany({
      orderBy: [{ category: 'asc' }, { key: 'asc' }]
    });

    return res.json({ message: 'Đã khôi phục toàn bộ tham số về giá trị chuẩn mặc định!', settings: attachDefaultValues(settings) });
  } catch (error: any) {
    console.error('Error resetting settings:', error);
    return res.status(500).json({ error: error.message });
  }
});

// PUT /api/settings/bulk - Cập nhật hàng loạt tham số nghiệp vụ (Super Admin / Admin Only)
router.put('/bulk', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { updates } = req.body;
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ error: 'Dữ liệu cập nhật không hợp lệ' });
    }

    const existingRows = await prisma.systemSetting.findMany();
    const existingMap = new Map(existingRows.map(r => [r.key, r]));

    const validatedUpdates: { key: string; value: string; oldValue: string }[] = [];
    for (const item of updates) {
      const key = String(item?.key || '').trim();
      if (!key || item.value === undefined || item.value === null) continue;
      const existing = existingMap.get(key);
      const defMeta = DEFAULT_SETTINGS_OBJ_MAP.get(key);
      if (!existing && !defMeta) {
        return res.status(400).json({ error: `Tham số "${key}" không tồn tại trong danh mục hệ thống.` });
      }
      const dataType = existing?.dataType || defMeta?.dataType || 'TEXT';
      const valStr = String(item.value).trim();

      if (dataType === 'NUMBER' || dataType === 'PERCENT' || dataType === 'CURRENCY') {
        const num = Number(valStr);
        if (valStr === '' || !Number.isFinite(num) || num < 0) {
          return res.status(400).json({ error: `Giá trị của tham số "${key}" phải là số hợp lệ (>= 0).` });
        }
        const maxPercent = key.startsWith('OT_RATE_') ? 1000 : 100;
        if (dataType === 'PERCENT' && num > maxPercent) {
          return res.status(400).json({ error: `Tỷ lệ phần trăm "${key}" không được vượt quá ${maxPercent}%.` });
        }
        if (key === 'STANDARD_WORK_HOURS_PER_DAY' && num <= 0) {
          return res.status(400).json({ error: 'Số giờ công chuẩn mỗi ngày phải lớn hơn 0.' });
        }
        const mustBePositiveKeys = new Set([
          'STANDARD_WORKING_DAYS',
          'MAX_INSURANCE_SALARY',
          'MAX_BHTN_SALARY',
          'OFFER_EXPIRY_DAYS',
          'BHXH_UNPAID_ABSENT_EXEMPT_DAYS',
          'LEAVE_MONTH_CUTOFF_DAY',
          'INTERN_DURATION_MONTHS',
          'PROBATION_DURATION_MONTHS',
          'PROBATION_PERIOD_DAYS',
          'PROBATION_PERIOD_COLLEGE',
          'MAX_INTERNSHIP_DAYS',
          'SENIORITY_LEAVE_STEP',
          'MAX_DEFINITE_CONTRACTS',
          'MAX_OT_HOURS_DAY',
          'MAX_OT_HOURS_MONTH',
          'MAX_OT_HOURS_YEAR',
          'ONBOARDING_CHECKLIST_DEADLINE'
        ]);
        if (mustBePositiveKeys.has(key) && num <= 0) {
          return res.status(400).json({ error: `Tham số "${key}" bắt buộc phải lớn hơn 0.` });
        }
      } else if (dataType === 'BOOLEAN') {
        if (valStr !== 'true' && valStr !== 'false') {
          return res.status(400).json({ error: `Tham số "${key}" chỉ nhận giá trị true hoặc false.` });
        }
      } else if (key === 'SATURDAY_ANCHOR_DATE' && !/^\d{4}-\d{2}-\d{2}$/.test(valStr)) {
        return res.status(400).json({ error: 'Ngày mốc Thứ 7 (SATURDAY_ANCHOR_DATE) phải có định dạng YYYY-MM-DD.' });
      } else if (key === 'CARRY_FORWARD_EXPIRY_DATE' && !/^\d{2}-\d{2}$/.test(valStr)) {
        return res.status(400).json({ error: 'Ngày hết hạn phép tồn (CARRY_FORWARD_EXPIRY_DATE) phải có định dạng MM-DD.' });
      } else if ((key === 'WORK_START_TIME' || key === 'WORK_END_TIME' || key === 'MORNING_LATE_CUTOFF_TIME' || key === 'STANDARD_SHIFT_END_TIME') && !/^\d{2}:\d{2}$/.test(valStr)) {
        return res.status(400).json({ error: `Giờ "${key}" phải có định dạng HH:mm.` });
      }

      validatedUpdates.push({ key, value: valStr, oldValue: existing?.value ?? '' });
    }

    // Kiểm tra ràng buộc chéo giữa các ngưỡng sau khi gộp với giá trị hiện tại trong DB
    const effectiveValMap = new Map<string, string>(existingRows.map(r => [r.key, r.value]));
    for (const u of validatedUpdates) {
      effectiveValMap.set(u.key, u.value);
    }
    const getEffNum = (k: string, def: number) => {
      const raw = effectiveValMap.get(k);
      if (raw === undefined || raw === null || raw === '') return def;
      const n = Number(raw);
      return Number.isFinite(n) ? n : def;
    };
    const kpiA = getEffNum('KPI_RATING_A_MIN', 90);
    const kpiB = getEffNum('KPI_RATING_B_MIN', 75);
    const kpiC = getEffNum('KPI_RATING_C_MIN', 60);
    if (!(kpiA > kpiB && kpiB > kpiC)) {
      return res.status(400).json({
        error: `Ngưỡng xếp hạng KPI phải tuân thủ thứ tự A > B > C (hiện tại: A=${kpiA}, B=${kpiB}, C=${kpiC}).`
      });
    }
    const minFull = getEffNum('MIN_HOURS_FULL_DAY', 7.5);
    const minHalf = getEffNum('MIN_HOURS_HALF_DAY', 3.5);
    if (!(minFull > minHalf)) {
      return res.status(400).json({
        error: `Số giờ tối thiểu đủ công (${minFull}h) phải lớn hơn số giờ tối thiểu nửa công (${minHalf}h).`
      });
    }

    const updatedItems = await prisma.$transaction(async (tx) => {
      const results = [];
      for (const u of validatedUpdates) {
        const defMeta = DEFAULT_SETTINGS_OBJ_MAP.get(u.key);
        const updated = await tx.systemSetting.upsert({
          where: { key: u.key },
          update: { value: u.value },
          create: {
            category: defMeta?.category || 'GENERAL',
            key: u.key,
            name: defMeta?.name || u.key,
            value: u.value,
            dataType: defMeta?.dataType || 'TEXT',
            unit: defMeta?.unit || '',
            description: defMeta?.description || ''
          }
        });
        results.push(updated);
      }
      return results;
    });

    const changeSummary = validatedUpdates
      .filter(u => u.oldValue !== u.value)
      .slice(0, 8)
      .map(u => `${u.key}: ${u.oldValue} -> ${u.value}`)
      .join('; ');

    await createAuditLog({
      action: 'UPDATE_SETTINGS',
      tableName: 'SystemSetting',
      recordId: 'BULK',
      accountId: req.user?.accountId,
      details: `Đã cập nhật ${updatedItems.length} tham số nghiệp vụ hệ thống.${changeSummary ? ` (${changeSummary})` : ''}`
    });

    res.json({ message: 'Lưu cấu hình tham số nghiệp vụ thành công', settings: attachDefaultValues(updatedItems) });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    res.status(500).json({ error: 'Lỗi khi lưu cấu hình tham số nghiệp vụ' });
  }
});

/**
 * Helper parse tham số số an toàn, KHÔNG bị bẫy `0 || default` của JavaScript.
 */
export const parseSettingNumber = (
  raw: any,
  defaultValue: number,
  opts?: { min?: number; max?: number }
): number => {
  if (raw === undefined || raw === null || raw === '') return defaultValue;
  const num = Number(raw);
  if (!Number.isFinite(num)) return defaultValue;
  let result = num;
  if (opts?.min !== undefined) result = Math.max(opts.min, result);
  if (opts?.max !== undefined) result = Math.min(opts.max, result);
  return result;
};

// Helper for other routes to get numerical or string parameter value
export const getSettingValue = async (key: string, defaultValue: number | string | boolean): Promise<any> => {
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key } });
    if (!setting) return defaultValue;
    if (setting.dataType === 'NUMBER' || setting.dataType === 'PERCENT' || setting.dataType === 'CURRENCY') {
      const num = Number(setting.value);
      return isNaN(num) ? defaultValue : num;
    }
    return setting.value;
  } catch (e) {
    return defaultValue;
  }
};

/**
 * Tính hệ số ngày công chuẩn của một ngày cụ thể theo cấu hình động Công ty LLA:
 * - Chủ nhật (dow = 0): 0 công (Nghỉ tuần)
 * - Thứ 2 -> Thứ 6 (dow = 1..5): 1.0 công
 * - Thứ 7 (dow = 6):
 *   + NONE: 0 công
 *   + ALL: satMultiplier (mặc định 2.0 công)
 *   + ALTERNATING (Cách tuần): So sánh khoảng cách tuần chẵn/lẻ với SATURDAY_ANCHOR_DATE (VD: 2026-11-07).
 *     Tuần chẵn (cùng pha với ngày mốc) => đi làm hưởng hệ số satMultiplier (x2 công). Tuần lẻ => nghỉ (0 công).
 */
export const getDayWorkMultiplier = async (
  date: Date,
  cachedParams?: { satMode?: string; satAnchor?: string; satMultiplier?: number }
): Promise<number> => {
  const dow = date.getDay();
  if (dow === 0) return 0; // Chủ nhật nghỉ
  if (dow >= 1 && dow <= 5) return 1.0; // Thứ 2 -> Thứ 6: 1.0 công

  // Thứ 7 (dow === 6)
  const satMode = String(
    cachedParams?.satMode ?? (await getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING'))
  ).toUpperCase().trim();
  const satMultiplier = Number(
    cachedParams?.satMultiplier ?? (await getSettingValue('SATURDAY_WORK_MULTIPLIER', 2))
  );
  const satAnchor = String(
    cachedParams?.satAnchor ?? (await getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07'))
  ).trim();

  if (satMode === 'NONE') return 0;
  if (satMode === 'ALL') return satMultiplier;

  // Mặc định ALTERNATING (Làm cách tuần)
  const parts = satAnchor.split('-').map(Number);
  const ay = parts[0] || 2026;
  const am = parts[1] || 11;
  const ad = parts[2] || 7;
  const anchorUtc = Date.UTC(ay, am - 1, ad);
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

  const diffDays = Math.round((targetUtc - anchorUtc) / (1000 * 60 * 60 * 24));
  const diffWeeks = Math.round(diffDays / 7);

  return Math.abs(diffWeeks) % 2 === 0 ? satMultiplier : 0;
};

/**
 * Tự động tính tổng số ngày công chuẩn định mức của một tháng bất kỳ (year, month 1..12)
 * Công thức: (Số ngày T2-T6 * 1.0) + (Số ngày Thứ 7 đi làm cách tuần * SATURDAY_WORK_MULTIPLIER)
 */
export const calculateMonthlyStandardDays = async (
  year: number,
  month: number
): Promise<{
  standardDays: number;
  weekdayCount: number;
  workingSaturdays: string[];
  offSaturdays: string[];
  satMode: string;
  satMultiplier: number;
  satAnchor: string;
}> => {
  await seedDefaultSettings();
  const satMode = String(await getSettingValue('SATURDAY_WORK_MODE', 'ALTERNATING')).toUpperCase().trim();
  const satMultiplier = Number(await getSettingValue('SATURDAY_WORK_MULTIPLIER', 2));
  const satAnchor = String(await getSettingValue('SATURDAY_ANCHOR_DATE', '2026-11-07')).trim();

  const daysInMonth = new Date(year, month, 0).getDate();
  let standardDays = 0;
  let weekdayCount = 0;
  const workingSaturdays: string[] = [];
  const offSaturdays: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(year, month - 1, d, 12, 0, 0);
    const dow = curDate.getDay();
    const mult = await getDayWorkMultiplier(curDate, { satMode, satAnchor, satMultiplier });
    standardDays += mult;

    if (dow >= 1 && dow <= 5) {
      weekdayCount++;
    } else if (dow === 6) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (mult > 0) {
        workingSaturdays.push(dateStr);
      } else {
        offSaturdays.push(dateStr);
      }
    }
  }

  return {
    standardDays: Number(standardDays.toFixed(1)),
    weekdayCount,
    workingSaturdays,
    offSaturdays,
    satMode,
    satMultiplier,
    satAnchor
  };
};

// ==========================================
// 2. RBAC & PERMISSIONS (Quản lý Quyền hạn)
// ==========================================

const DEFAULT_PERMISSIONS = [
  // Hồ sơ & Nhân sự
  { action: 'EMP_VIEW', description: 'Xem danh sách & hồ sơ nhân viên' },
  { action: 'EMP_EDIT', description: 'Thêm mới & Chỉnh sửa hồ sơ' },
  { action: 'EMP_DECISION', description: 'Ban hành Quyết định nhân sự' },
  { action: 'EMP_CONTRACT', description: 'Quản lý Hợp đồng lao động' },

  // Tiền lương & Đãi ngộ
  { action: 'PAY_VIEW', description: 'Xem bảng lương toàn công ty' },
  { action: 'PAY_CALC', description: 'Chạy động cơ tính lương tự động' },
  { action: 'PAY_LOCK', description: 'Khóa sổ / Mở khóa sổ kỳ lương' },
  { action: 'PAY_EXPORT', description: 'Xuất dữ liệu bảng lương (Excel/CSV)' },

  // Chấm công & Nghỉ phép
  { action: 'ATT_VIEW', description: 'Xem bảng công & lịch sử chấm công' },
  { action: 'ATT_ADJUST', description: 'Điều chỉnh công & Giải trình' },
  { action: 'LEAVE_APPROVE', description: 'Phê duyệt đơn xin nghỉ phép' },

  // Tuyển dụng & KPI
  { action: 'REC_MANAGE', description: 'Quản lý Tin tuyển dụng & Ứng viên' },
  { action: 'REC_OFFER', description: 'Gửi Thư mời nhận việc (Offer)' },
  { action: 'KPI_REVIEW', description: 'Đánh giá & Chấm điểm KPI' },

  // Quản trị & Bảo mật
  { action: 'SYS_AUDIT', description: 'Xem Nhật ký kiểm toán (Audit Trail)' },
  { action: 'SYS_RBAC', description: 'Cấu hình Phân quyền & Vai trò (RBAC)' },
  { action: 'SYS_NOTIF', description: 'Cấu hình Thông báo tự động' },
];

export const seedDefaultPermissionsAndRoles = async () => {
  // 1. Seed permissions
  for (const p of DEFAULT_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { action: p.action },
      update: { description: p.description },
      create: { action: p.action, description: p.description }
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permMap = new Map(allPerms.map(p => [p.action, p.id]));

  // 2. Seed standard roles
  const rolesToEnsure = [
    {
      name: 'ADMIN',
      description: 'Quản trị viên toàn quyền hệ thống (Super Administrator)',
      perms: DEFAULT_PERMISSIONS.map(p => p.action)
    },
    {
      name: 'HR_MANAGER',
      description: 'Quản lý Nhân sự, Tiền lương và Tuyển dụng',
      perms: [
        'EMP_VIEW', 'EMP_EDIT', 'EMP_DECISION', 'EMP_CONTRACT',
        'PAY_VIEW', 'PAY_CALC', 'PAY_EXPORT',
        'ATT_VIEW', 'ATT_ADJUST', 'LEAVE_APPROVE',
        'REC_MANAGE', 'REC_OFFER', 'KPI_REVIEW',
        'SYS_AUDIT'
      ]
    },
    {
      name: 'MANAGER',
      description: 'Trưởng phòng ban chuyên môn',
      perms: ['EMP_VIEW', 'ATT_VIEW', 'LEAVE_APPROVE', 'REC_MANAGE', 'KPI_REVIEW']
    },
    {
      name: 'EMPLOYEE',
      description: 'Nhân viên cổng tự phục vụ (Self-service)',
      perms: ['EMP_VIEW', 'ATT_VIEW']
    }
  ];

  for (const roleDef of rolesToEnsure) {
    let role = await prisma.role.findUnique({ where: { name: roleDef.name } });
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: roleDef.name,
          description: roleDef.description
        }
      });
    }

    // Check if role has permissions assigned
    const assignedCount = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (assignedCount === 0) {
      for (const action of roleDef.perms) {
        const permId = permMap.get(action);
        if (permId) {
          await prisma.rolePermission.upsert({
            where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
            update: {},
            create: { roleId: role.id, permissionId: permId }
          });
        }
      }
    }
  }
};

// GET /api/settings/permissions - Lấy danh mục quyền hạn
router.get('/permissions', authenticateToken, hrOrAdmin, async (req: Request, res: Response) => {
  try {
    await seedDefaultPermissionsAndRoles();
    const permissions = await prisma.permission.findMany({
      orderBy: { action: 'asc' }
    });
    res.json(permissions);
  } catch (error: any) {
    console.error('Error fetching permissions:', error);
    res.status(500).json({ error: 'Lỗi khi tải danh mục quyền hạn' });
  }
});

// GET /api/settings/roles - Lấy danh sách vai trò và quyền hạn
router.get('/roles', authenticateToken, hrOrAdmin, async (req: Request, res: Response) => {
  try {
    await seedDefaultPermissionsAndRoles();
    const roles = await prisma.role.findMany({
      include: {
        accounts: { select: { id: true } },
        permissions: {
          include: { permission: true }
        }
      },
      orderBy: { name: 'asc' }
    });

    const formatted = roles.map(r => ({
      id: r.id,
      name: r.name,
      description: r.description,
      usersCount: r.accounts.length,
      isSystem: ['ADMIN', 'SUPER_ADMIN', 'EMPLOYEE'].includes(r.name.toUpperCase()),
      permissions: r.permissions.map(p => p.permission.action)
    }));

    res.json(formatted);
  } catch (error: any) {
    console.error('Error fetching roles:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/settings/roles - Tạo vai trò mới (Admin Only)
router.post('/roles', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { name, description, cloneFromRoleId, permissions } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Tên vai trò không được để trống' });
    }

    const formattedName = name.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await prisma.role.findUnique({ where: { name: formattedName } });
    if (existing) {
      return res.status(400).json({ error: `Vai trò "${formattedName}" đã tồn tại` });
    }

    let permActionsToAssign: string[] = Array.isArray(permissions) ? permissions : [];

    // Clone from role if provided and perms not explicitly specified
    if (cloneFromRoleId && permActionsToAssign.length === 0) {
      const source = await prisma.role.findUnique({
        where: { id: cloneFromRoleId },
        include: { permissions: { include: { permission: true } } }
      });
      if (source) {
        permActionsToAssign = source.permissions.map(p => p.permission.action);
      }
    }

    const newRole = await prisma.role.create({
      data: {
        name: formattedName,
        description: description?.trim() || null
      }
    });

    if (permActionsToAssign.length > 0) {
      const dbPerms = await prisma.permission.findMany({
        where: { action: { in: permActionsToAssign } }
      });
      for (const p of dbPerms) {
        await prisma.rolePermission.create({
          data: { roleId: newRole.id, permissionId: p.id }
        });
      }
    }

    await createAuditLog({
      action: 'CREATE_ROLE',
      tableName: 'Role',
      recordId: newRole.id,
      accountId: req.user?.accountId,
      details: `Khởi tạo vai trò mới: ${formattedName} với ${permActionsToAssign.length} quyền.`
    });

    res.status(201).json({
      message: 'Khởi tạo vai trò thành công',
      role: {
        id: newRole.id,
        name: newRole.name,
        description: newRole.description,
        usersCount: 0,
        isSystem: false,
        permissions: permActionsToAssign
      }
    });
  } catch (error: any) {
    console.error('Error creating role:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/settings/roles/:id - Cập nhật thông tin vai trò (Admin Only)
router.put('/roles/:id', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { description } = req.body;

    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) {
      return res.status(404).json({ error: 'Không tìm thấy vai trò' });
    }

    const updated = await prisma.role.update({
      where: { id },
      data: {
        ...(description !== undefined && { description: description?.trim() || null })
      }
    });

    await createAuditLog({
      action: 'UPDATE_ROLE',
      tableName: 'Role',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Cập nhật thông tin vai trò: ${role.name}`
    });

    res.json({ message: 'Cập nhật vai trò thành công', role: updated });
  } catch (error: any) {
    console.error('Error updating role:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/settings/roles/:id/permissions - Cập nhật ma trận quyền hạn cho vai trò (Admin Only)
router.put('/roles/:id/permissions', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;
    const { permissions } = req.body; // Array of permission strings (actions)

    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Danh sách quyền không hợp lệ' });
    }

    const role = await prisma.role.findUnique({ where: { id } });
    if (!role) {
      return res.status(404).json({ error: 'Không tìm thấy vai trò' });
    }

    // Bảo vệ quyền Super Admin cốt lõi
    const upperRoleName = role.name.toUpperCase();
    if (upperRoleName === 'ADMIN' || upperRoleName === 'SUPER_ADMIN') {
      if (!permissions.includes('SYS_RBAC') || !permissions.includes('SYS_AUDIT')) {
        return res.status(400).json({ error: 'Không thể tước quyền Quản trị hệ thống của Quản trị viên!' });
      }
    }

    // Tra cứu danh sách ID quyền
    const dbPerms = await prisma.permission.findMany({
      where: { action: { in: permissions } }
    });

    // Thực hiện cập nhật trong Transaction
    await prisma.$transaction(async (tx) => {
      // Xóa toàn bộ liên kết quyền cũ
      await tx.rolePermission.deleteMany({
        where: { roleId: id }
      });

      // Tạo liên kết quyền mới
      for (const p of dbPerms) {
        await tx.rolePermission.create({
          data: {
            roleId: id,
            permissionId: p.id
          }
        });
      }
    });

    await createAuditLog({
      action: 'UPDATE_ROLE_PERMISSIONS',
      tableName: 'RolePermission',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Cập nhật quyền hạn vai trò [${role.name}]: cấp ${dbPerms.length} quyền.`
    });

    res.json({
      message: `Cập nhật phân quyền cho vai trò ${role.name} thành công`,
      permissions: dbPerms.map(p => p.action)
    });
  } catch (error: any) {
    console.error('Error updating role permissions:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/settings/roles/:id - Xóa vai trò (Admin Only)
router.delete('/roles/:id', authenticateToken, adminOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { id } = req.params;

    const role = await prisma.role.findUnique({
      where: { id },
      include: { accounts: true }
    });

    if (!role) {
      return res.status(404).json({ error: 'Không tìm thấy vai trò' });
    }

    if (['ADMIN', 'SUPER_ADMIN', 'EMPLOYEE'].includes(role.name.toUpperCase())) {
      return res.status(400).json({ error: 'Không thể xóa vai trò mặc định của hệ thống' });
    }

    if (role.accounts.length > 0) {
      return res.status(400).json({
        error: `Không thể xóa vai trò này vì đang có ${role.accounts.length} tài khoản sử dụng`
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.role.delete({ where: { id } });
    });

    await createAuditLog({
      action: 'DELETE_ROLE',
      tableName: 'Role',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Đã xóa vai trò tùy chỉnh: ${role.name}`
    });

    res.json({ message: `Đã xóa vai trò ${role.name} thành công` });
  } catch (error: any) {
    console.error('Error deleting role:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 3. AUDIT LOGS (Nhật ký Kiểm toán Hệ thống)
// ==========================================

const MODULE_TABLE_MAP: Record<string, string[]> = {
  SECURITY: ['Account', 'Role', 'RolePermission', 'SystemSetting', 'MANUAL_ENTRY'],
  HR: ['Employee', 'Contract', 'Department', 'Position', 'Decision'],
  ATTENDANCE: ['Attendance', 'AttendanceAdjustment', 'Shift', 'Holiday', 'OTRequest'],
  LEAVE: ['LeaveRequest', 'LeavePolicy', 'LeaveTypeConfig'],
  PAYROLL: ['PayrollPeriod', 'Payslip'],
  KPI: ['KPI', 'KPITemplate', 'PerformanceReview', 'ReviewCycle'],
  RECRUITMENT: ['JobPosting', 'Candidate', 'InterviewRound', 'JobOffer', 'PreOnboardingProfile'],
  ASSET: ['Asset', 'AssetAssignment']
};

// GET /api/settings/audit-logs - Tra cứu nhật ký kiểm toán (HR / Admin Only)
router.get('/audit-logs', authenticateToken, hrOrAdmin, async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 15));
    const search = (req.query.search as string || '').trim();
    const action = (req.query.action as string || '').trim();
    const actionGroup = (req.query.actionGroup as string || 'ALL').trim().toUpperCase();
    const tableFilter = (req.query.tableName as string || 'ALL').trim();
    const moduleKey = (req.query.module as string || 'ALL').trim().toUpperCase();
    const fromDate = (req.query.fromDate as string || '').trim();
    const toDate = (req.query.toDate as string || '').trim();

    const moduleWhere: any = {};
    if (moduleKey && moduleKey !== 'ALL' && MODULE_TABLE_MAP[moduleKey]) {
      moduleWhere.tableName = { in: MODULE_TABLE_MAP[moduleKey] };
    }

    const where: any = { ...moduleWhere };
    if (tableFilter && tableFilter !== 'ALL') {
      if (moduleKey && moduleKey !== 'ALL' && MODULE_TABLE_MAP[moduleKey]) {
        where.tableName = MODULE_TABLE_MAP[moduleKey].includes(tableFilter)
          ? tableFilter
          : { in: [] };
      } else {
        where.tableName = tableFilter;
      }
    }

    if (action && action !== 'ALL') {
      where.action = action;
    } else if (actionGroup && actionGroup !== 'ALL') {
      const groupKeywords: Record<string, string[]> = {
        CREATE: ['CREATE', 'ADD', 'IMPORT', 'ASSIGN', 'SEND', 'ACCEPT', 'SUBMIT', 'INITIATE'],
        UPDATE: ['UPDATE', 'EDIT', 'ADJUST', 'RESET', 'CHANGE', 'TRANSFER', 'MANUAL', 'SELF_REVIEW', 'MAINTENANCE'],
        APPROVE: ['APPROVE', 'FINALIZE', 'GENERATE', 'COMPLETE', 'OVERRIDE', 'SWEEP', 'LOCK_PAYROLL', 'UNLOCK_PAYROLL', 'LOCK_PAYSLIP', 'UNLOCK_PAYSLIP', 'UNLOCK_ACCOUNT'],
        DELETE: ['DELETE', 'REJECT', 'CANCEL', 'REMOVE', 'TERMINATE', 'FAILED', 'BLOCKED', 'REVOKE', 'NO_SHOW', 'RETURN', 'CUTOFF'],
        SECURITY: ['LOGIN', 'PASSWORD', 'ROLE', 'SETTINGS', 'LOCK_ACCOUNT', 'UNLOCK_ACCOUNT', 'CREATE_ACCOUNT']
      };
      const kws = groupKeywords[actionGroup];
      if (kws && kws.length > 0) {
        const kwConditions: any[] = kws.map(kw => ({ action: { contains: kw, mode: 'insensitive' } }));
        if (actionGroup === 'DELETE') {
          kwConditions.push({ action: 'LOCK_ACCOUNT' });
        }
        where.AND = [
          ...(where.AND || []),
          { OR: kwConditions }
        ];
      }
    }

    if (fromDate || toDate) {
      if (fromDate && !/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
        return res.status(400).json({ error: 'Định dạng fromDate không hợp lệ (YYYY-MM-DD)' });
      }
      if (toDate && !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
        return res.status(400).json({ error: 'Định dạng toDate không hợp lệ (YYYY-MM-DD)' });
      }
      where.createdAt = {};
      if (fromDate) where.createdAt.gte = new Date(`${fromDate}T00:00:00+07:00`);
      if (toDate) where.createdAt.lte = new Date(`${toDate}T23:59:59.999+07:00`);
    }
    if (search) {
      const matchingAccounts = await prisma.account.findMany({
        where: {
          OR: [
            { username: { contains: search, mode: 'insensitive' } },
            { employee: { fullName: { contains: search, mode: 'insensitive' } } }
          ]
        },
        select: { id: true }
      });
      const matchedAccIds = matchingAccounts.map(a => a.id);
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { action: { contains: search, mode: 'insensitive' } },
            { tableName: { contains: search, mode: 'insensitive' } },
            { details: { contains: search, mode: 'insensitive' } },
            { recordId: { contains: search, mode: 'insensitive' } },
            ...(matchedAccIds.length > 0 ? [{ accountId: { in: matchedAccIds } }] : [])
          ]
        }
      ];
    }

    const vnTodayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const startOfToday = new Date(`${vnTodayStr}T00:00:00+07:00`);

    const actionScopeWhere: any = { ...moduleWhere };
    if (tableFilter && tableFilter !== 'ALL') {
      if (moduleKey && moduleKey !== 'ALL' && MODULE_TABLE_MAP[moduleKey]) {
        actionScopeWhere.tableName = MODULE_TABLE_MAP[moduleKey].includes(tableFilter)
          ? tableFilter
          : { in: [] };
      } else {
        actionScopeWhere.tableName = tableFilter;
      }
    }

    const [
      total,
      logs,
      distinctActions,
      distinctTables,
      totalAll,
      todayCount,
      securityCount,
      hrCount,
      attendanceCount,
      leaveCount,
      payrollCount,
      kpiCount,
      recruitmentCount,
      assetCount
    ] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.auditLog.findMany({
        where: actionScopeWhere,
        distinct: ['action'],
        select: { action: true },
        orderBy: { action: 'asc' }
      }),
      prisma.auditLog.findMany({
        where: moduleWhere,
        distinct: ['tableName'],
        select: { tableName: true },
        orderBy: { tableName: 'asc' }
      }),
      prisma.auditLog.count(),
      prisma.auditLog.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.SECURITY } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.HR } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.ATTENDANCE } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.LEAVE } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.PAYROLL } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.KPI } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.RECRUITMENT } } }),
      prisma.auditLog.count({ where: { tableName: { in: MODULE_TABLE_MAP.ASSET } } })
    ]);

    // Enrich logs with account username & employee fullName
    const accountIds = Array.from(new Set(logs.map(l => l.accountId).filter(id => id && id !== 'SYSTEM')));
    const accounts = await prisma.account.findMany({
      where: { id: { in: accountIds } },
      select: {
        id: true,
        username: true,
        employee: { select: { fullName: true, code: true } }
      }
    });

    const accountMap = new Map(accounts.map(a => [
      a.id,
      a.employee?.fullName ? `${a.employee.fullName} (${a.username})` : a.username
    ]));

    const formattedLogs = logs.map(l => ({
      id: l.id,
      action: l.action,
      tableName: l.tableName,
      recordId: l.recordId,
      resource: `${l.tableName} [${l.recordId}]`,
      user: l.accountId === 'SYSTEM' ? 'SYSTEM' : (accountMap.get(l.accountId) || l.accountId),
      details: l.details || '',
      time: l.createdAt.toISOString().replace('T', ' ').slice(0, 19),
      createdAt: l.createdAt
    }));

    res.json({
      data: formattedLogs,
      actions: distinctActions.map(a => a.action),
      tables: distinctTables.map(t => t.tableName).filter(Boolean),
      summary: {
        totalAll,
        todayCount,
        securityCount,
        hrCount,
        attendanceCount,
        leaveCount,
        payrollCount,
        kpiCount,
        recruitmentCount,
        assetCount
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (error: any) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/settings/audit-logs - Ghi vết kiểm toán thủ công (Manual audit entry)
const ALLOWED_MANUAL_AUDIT_ACTIONS = new Set([
  'SECURITY_NOTE',
  'AUDIT_VERIFY',
  'DB_BACKUP',
  'ACCESS_OVERRIDE'
]);

router.post('/audit-logs', authenticateToken, hrOrAdmin, async (req: any, res: Response): Promise<any> => {
  try {
    const { action, resource, details } = req.body;
    if (!action || !resource) {
      return res.status(400).json({ error: 'Hành động và Đối tượng không được để trống' });
    }

    const cleanAction = String(action).trim().toUpperCase();
    if (!ALLOWED_MANUAL_AUDIT_ACTIONS.has(cleanAction)) {
      return res.status(400).json({ error: 'Loại hành động ghi vết thủ công không nằm trong danh sách cho phép.' });
    }

    const log = await createAuditLog({
      action: cleanAction,
      tableName: 'MANUAL_ENTRY',
      recordId: String(resource).trim(),
      accountId: req.user?.accountId,
      details: details || null
    });

    res.status(201).json({ message: 'Ghi nhật ký kiểm toán thành công', log });
  } catch (error: any) {
    console.error('Error logging audit entry:', error);
    res.status(500).json({ error: 'Lỗi khi ghi nhật ký kiểm toán' });
  }
});

export default router;
