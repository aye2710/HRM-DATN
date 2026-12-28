import { prisma } from '../src/db';
import bcrypt from 'bcryptjs';

// Danh mục tham số hệ thống động chuẩn đồng bộ 100% với setting.routes.ts (giữ 3 tháng chờ BHXH, trần BHTN 2026 = 106.2M)
const DEFAULT_SETTINGS = [
  { category: 'PAYROLL', key: 'BHXH_RATE', name: 'Tỷ lệ trích Bảo hiểm xã hội (BHXH) NLĐ đóng', value: '8', dataType: 'PERCENT', unit: '%', description: 'Tỷ lệ đóng BHXH bắt buộc của người lao động (8% trên mức lương đóng BHXH, trần 20× lương cơ sở).' },
  { category: 'PAYROLL', key: 'BHYT_RATE', name: 'Tỷ lệ trích Bảo hiểm y tế (BHYT) NLĐ đóng', value: '1.5', dataType: 'PERCENT', unit: '%', description: 'Tỷ lệ đóng BHYT bắt buộc của người lao động (1.5% trên mức lương đóng BHXH, trần 20× lương cơ sở).' },
  { category: 'PAYROLL', key: 'BHTN_RATE', name: 'Tỷ lệ trích Bảo hiểm thất nghiệp (BHTN) NLĐ đóng', value: '1', dataType: 'PERCENT', unit: '%', description: 'Tỷ lệ đóng BHTN của người lao động (1% trên mức lương đóng BHTN, trần 20× lương tối thiểu vùng).' },
  { category: 'PAYROLL', key: 'MAX_INSURANCE_SALARY', name: 'Mức trần lương đóng BHXH & BHYT (20× Lương cơ sở)', value: '46800000', dataType: 'NUMBER', unit: 'VNĐ', description: 'Tương đương 20 lần mức lương cơ sở (2.340.000 VNĐ x 20).' },
  { category: 'PAYROLL', key: 'MAX_BHTN_SALARY', name: 'Mức trần lương đóng BHTN (20× Lương tối thiểu vùng I 2026)', value: '106200000', dataType: 'NUMBER', unit: 'VNĐ', description: 'Tương đương 20 lần mức lương tối thiểu vùng I năm 2026 (5.310.000 VNĐ x 20 theo NĐ 293/2025/NĐ-CP).' },
  { category: 'PAYROLL', key: 'OFFICIAL_INSURANCE_DELAY_MONTHS', name: 'Số tháng chính thức trước khi đóng BHXH', value: '3', dataType: 'NUMBER', unit: 'Tháng', description: 'Số tháng làm việc chính thức trước khi bắt đầu trích đóng BHXH, BHYT, BHTN theo quy chế công ty.' },
  { category: 'PAYROLL', key: 'UNION_FEE_RATE', name: 'Mức đóng Quỹ Công đoàn sau khi ký hợp đồng chính thức', value: '100000', dataType: 'NUMBER', unit: 'VNĐ / tháng', description: 'Mức trích nộp Quỹ Công đoàn hàng tháng trên bảng lương (cột P), áp dụng sau khi nhân viên đã ký hợp đồng chính thức.' },
  { category: 'PAYROLL', key: 'STANDARD_WORKING_DAYS', name: 'Số ngày công chuẩn tham chiếu', value: '26', dataType: 'NUMBER', unit: 'ngày / tháng', description: 'Số ngày công chuẩn hàng tháng.' },
  { category: 'ATTENDANCE', key: 'STANDARD_SHIFT_END_TIME', name: 'Giờ tan ca hành chính chuẩn (mốc tính OT)', value: '17:30', dataType: 'TEXT', unit: 'HH:mm', description: 'Mốc kết thúc ca hành chính để đối soát giờ làm thêm OT.' },
  { category: 'ATTENDANCE', key: 'LATE_GRACE_PERIOD_MINUTES', name: 'Thời gian ân hạn đi muộn', value: '5', dataType: 'NUMBER', unit: 'Phút', description: 'Số phút nhân viên được phép đến trễ tối đa không bị tính đi muộn.' },
  { category: 'ATTENDANCE', key: 'OT_RATE_NORMAL', name: 'Hệ số lương làm thêm giờ ngày thường', value: '150', dataType: 'PERCENT', unit: '%', description: 'Tối thiểu 150% tiền lương theo giờ ngày làm việc bình thường.' },
  { category: 'ATTENDANCE', key: 'OT_RATE_WEEKEND', name: 'Hệ số lương làm thêm giờ ngày nghỉ hàng tuần', value: '200', dataType: 'PERCENT', unit: '%', description: 'Tối thiểu 200% tiền lương theo giờ vào ngày nghỉ hàng tuần.' },
  { category: 'ATTENDANCE', key: 'OT_RATE_HOLIDAY', name: 'Hệ số lương làm thêm giờ ngày lễ, Tết', value: '300', dataType: 'PERCENT', unit: '%', description: 'Tối thiểu 300% tiền lương theo giờ vào ngày nghỉ lễ, Tết.' },
  { category: 'HR', key: 'ANNUAL_LEAVE_BASE', name: 'Số ngày phép năm cơ bản cho nhân viên', value: '12', dataType: 'NUMBER', unit: 'Ngày', description: 'Số ngày nghỉ phép năm hưởng nguyên lương theo Điều 113 BLLĐ 2019.' },
  { category: 'HR', key: 'PROBATION_PERIOD_DAYS', name: 'Thời gian thử việc tối đa cho vị trí chuyên môn', value: '60', dataType: 'NUMBER', unit: 'Ngày', description: 'Tối đa 60 ngày theo Điều 25 BLLĐ 2019.' }
];

async function initCloudDb() {
  console.log('====================================================');
  console.log('🚀 [PROD DB INITIALIZER] Khởi tạo Cơ sở Dữ liệu Thực tế...');
  console.log('====================================================');

  try {
    // 1. Khởi tạo 2 Vai trò nội bộ cố định (ADMIN, EMPLOYEE)
    const roles = [
      { name: 'ADMIN', description: 'Quản trị viên toàn quyền hệ thống' },
      { name: 'EMPLOYEE', description: 'Nhân viên công ty (Cổng ESS)' },
    ];

    for (const r of roles) {
      await prisma.role.upsert({
        where: { name: r.name },
        update: { description: r.description },
        create: r,
      });
    }
    console.log('  ✓ Đã đồng bộ 2 Vai trò nội bộ chuẩn (ADMIN, EMPLOYEE).');

    // 2. Tạo DUY NHẤT 01 Tài khoản Quản trị Admin mặc định
    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    if (!adminRole) throw new Error('Không tìm thấy Role ADMIN');

    const adminAccount = await prisma.account.findUnique({ where: { username: 'admin' } });
    if (!adminAccount) {
      const envPass = String(process.env.ADMIN_INIT_PASSWORD || '').trim();
      const rawAdminPass = envPass.length >= 6 ? envPass : '123456';
      const mustForceChange = process.env.NODE_ENV === 'production' && !envPass;
      const adminPasswordHash = await bcrypt.hash(rawAdminPass, 10);
      await prisma.account.create({
        data: {
          username: 'admin',
          password: adminPasswordHash,
          roleId: adminRole.id,
          isActive: true,
          mustChangePassword: mustForceChange,
        },
      });
      console.log(`  ✓ Đã khởi tạo Tài khoản Quản trị: admin (${mustForceChange ? 'bắt buộc đổi mật khẩu lần đầu' : 'sẵn sàng'})`);
    } else {
      console.log('  ✓ Tài khoản Quản trị admin đã tồn tại. Giữ nguyên an toàn.');
    }

    // 3. Khởi tạo các Tham số Hệ thống động (SystemSetting)
    await prisma.systemSetting.deleteMany({ where: { key: { in: ['INSURANCE_RATE', 'WFH_ALERT_THRESHOLD'] } } });
    for (const s of DEFAULT_SETTINGS) {
      await prisma.systemSetting.upsert({
        where: { key: s.key },
        update: {},
        create: {
          category: s.category,
          key: s.key,
          name: s.name,
          value: s.value,
          dataType: s.dataType,
          unit: s.unit,
          description: s.description,
        },
      });
    }
    console.log('  ✓ Đã đồng bộ các Tham số Hệ thống mặc định (SystemSetting).');

    console.log('====================================================');
    console.log('🎉 [PROD DB INITIALIZER] CSDL SẠCH ĐÃ SẴN SÀNG HOÀN TOÀN!');
    console.log('👉 Không có dữ liệu ảo: Phòng ban = 0, Nhân viên = 0');
    console.log('👉 Đăng nhập: admin / 123456 để bắt đầu nhập dữ liệu thật');
    console.log('====================================================');
  } catch (error: any) {
    console.error('⚠️ [PROD DB INITIALIZER ERROR]:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

initCloudDb();
