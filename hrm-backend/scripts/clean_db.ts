import { prisma } from '../src/db';
import bcrypt from 'bcryptjs';

async function cleanDatabase() {
  console.log('====================================================');
  console.log('🧹 [CLEAN DATABASE] Bắt đầu dọn sạch dữ liệu thử nghiệm...');
  console.log('====================================================');

  try {
    // 1. Xóa nhật ký kiểm toán & dữ liệu lương
    console.log('1. Xóa lịch sử kiểm toán & bảng lương...');
    await prisma.auditLog.deleteMany();
    await prisma.payslipDetail.deleteMany();
    await prisma.payslip.deleteMany();
    await prisma.payrollPeriod.deleteMany();

    // 2. Xóa dữ liệu đánh giá KPI & hiệu suất
    console.log('2. Xóa dữ liệu đánh giá KPI & hiệu suất...');
    await prisma.performanceReview.deleteMany();
    await prisma.kPI.deleteMany();
    await prisma.reviewCycle.deleteMany();
    await prisma.kPITemplate.deleteMany();

    // 3. Xóa dữ liệu Chấm công, Nghỉ phép, OT
    console.log('3. Xóa dữ liệu Chấm công, Nghỉ phép, OT...');
    await prisma.attendanceAdjustment.deleteMany();
    await prisma.attendance.deleteMany();
    await prisma.leaveRequest.deleteMany();
    await prisma.leaveBalance.deleteMany();
    await prisma.oTRequest.deleteMany();

    // 4. Xóa dữ liệu Tài sản, Hợp đồng & Quyết định
    console.log('4. Xóa dữ liệu Tài sản, Hợp đồng & Quyết định...');
    await prisma.assetAssignment.deleteMany();
    await prisma.asset.deleteMany();
    await prisma.contractAppendix.deleteMany();
    await prisma.contract.deleteMany();
    await prisma.decision.deleteMany();
    await prisma.employmentHistory.deleteMany();
    await prisma.profileChangeRequest.deleteMany();

    // 5. Xóa dữ liệu Hội nhập & Tuyển dụng
    console.log('5. Xóa dữ liệu Hội nhập & Tuyển dụng...');
    await prisma.onboardingTask.deleteMany();
    await prisma.candidateFeedback.deleteMany();
    await prisma.interviewRound.deleteMany();
    await prisma.preOnboardingProfile.deleteMany();
    await prisma.jobOffer.deleteMany();
    await prisma.candidate.deleteMany();
    await prisma.candidateVerificationOtp.deleteMany();
    await prisma.candidateUser.deleteMany();
    await prisma.jobPosting.deleteMany();

    // 6. Xóa các tài khoản người dùng phụ (GIỮ DUY NHẤT TÀI KHOẢN ADMIN)
    console.log('6. Xóa các tài khoản người dùng phụ (GIỮ DUY NHẤT ADMIN)...');
    await prisma.account.updateMany({
      where: { username: 'admin' },
      data: { employeeId: null },
    });
    await prisma.account.deleteMany({
      where: { username: { not: 'admin' } },
    });

    // 7. Xóa dữ liệu con của nhân sự, gỡ khóa ngoại tự tham chiếu và xóa Nhân sự / Vị trí / Phòng ban
    console.log('7. Xóa hồ sơ nhân sự, chức danh và phòng ban...');
    await prisma.relative.deleteMany();
    await prisma.degree.deleteMany();
    await prisma.certificate.deleteMany();
    await prisma.employee.updateMany({ data: { managerId: null } });
    await prisma.employee.deleteMany();
    await prisma.position.deleteMany();
    await prisma.department.updateMany({ data: { parentId: null, managerId: null } });
    await prisma.department.deleteMany();

    // 8. Đảm bảo Role & tài khoản admin luôn tồn tại
    console.log('8. Kiểm tra và bảo toàn tài khoản Quản trị tối cao (admin)...');
    const roles = [
      { name: 'ADMIN', description: 'Quản trị viên tối cao hệ thống' },
      { name: 'HR_MANAGER', description: 'Trưởng phòng / Quản lý Nhân sự' },
      { name: 'DEPT_MANAGER', description: 'Trưởng bộ phận / Quản lý phòng ban' },
      { name: 'ACCOUNTANT', description: 'Kế toán viên / Kế toán tiền lương' },
      { name: 'EMPLOYEE', description: 'Nhân viên công ty' },
    ];
    for (const r of roles) {
      await prisma.role.upsert({
        where: { name: r.name },
        update: { description: r.description },
        create: r,
      });
    }

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    if (!adminRole) throw new Error('Không tìm thấy Role ADMIN');

    const adminPasswordHash = await bcrypt.hash('123456', 10);
    await prisma.account.upsert({
      where: { username: 'admin' },
      update: {
        roleId: adminRole.id,
        isActive: true,
        employeeId: null,
      },
      create: {
        username: 'admin',
        password: adminPasswordHash,
        roleId: adminRole.id,
        isActive: true,
        mustChangePassword: false,
      },
    });

    console.log('====================================================');
    console.log('✅ DỌN SẠCH CƠ SỞ DỮ LIỆU THÀNH CÔNG RỰC RỠ!');
    console.log('📊 Thống kê hiện tại:');
    console.log('   - Phòng ban: 0');
    console.log('   - Vị trí: 0');
    console.log('   - Nhân viên: 0');
    console.log('   - Tài khoản: 1 (admin / 123456)');
    console.log('====================================================');
  } catch (error: any) {
    console.error('⚠️ Lỗi khi dọn dẹp Database:', error.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

cleanDatabase();
