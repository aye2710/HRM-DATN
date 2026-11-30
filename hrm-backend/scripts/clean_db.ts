import { prisma } from '../src/db';
import bcrypt from 'bcryptjs';

async function cleanDatabase() {
  console.log('====================================================');
  console.log('🧹 [CLEAN DATABASE] Bắt đầu dọn sạch dữ liệu thử nghiệm...');
  console.log('====================================================');

  try {
    // 1. Xóa các bảng dữ liệu phát sinh nghiệp vụ (tuân thủ thứ tự khóa ngoại FK)
    console.log('1. Xóa lịch sử kiểm toán & giao dịch...');
    await prisma.auditLog.deleteMany();
    await prisma.payslipDetail.deleteMany();
    await prisma.payslip.deleteMany();
    await prisma.payrollPeriod.deleteMany();

    console.log('2. Xóa dữ liệu đánh giá KPI & hiệu suất...');
    await prisma.performanceReview.deleteMany();
    await prisma.kPIAssignment.deleteMany();
    await prisma.kPI.deleteMany();
    await prisma.kPITemplate.deleteMany();

    console.log('3. Xóa dữ liệu Chấm công, Nghỉ phép, OT...');
    await prisma.attendanceExplanation.deleteMany();
    await prisma.attendance.deleteMany();
    await prisma.leaveRequest.deleteMany();
    await prisma.leaveBalance.deleteMany();
    await prisma.oTRequest.deleteMany();

    console.log('4. Xóa dữ liệu Tài sản & Quyết định...');
    await prisma.assetAssignment.deleteMany();
    await prisma.asset.deleteMany();
    await prisma.decision.deleteMany();
    await prisma.contract.deleteMany();

    console.log('5. Xóa dữ liệu Thôi việc, Onboarding & Tuyển dụng...');
    await prisma.offboardingTask.deleteMany();
    await prisma.offboardingRequest.deleteMany();
    await prisma.onboardingTask.deleteMany();
    await prisma.candidateInterview.deleteMany();
    await prisma.offer.deleteMany();
    await prisma.candidate.deleteMany();
    await prisma.jobPosting.deleteMany();

    console.log('6. Xóa các tài khoản người dùng phụ (GIỮ DUY NHẤT TÀI KHOẢN ADMIN)...');
    await prisma.account.deleteMany({
      where: {
        username: { not: 'admin' },
      },
    });

    console.log('7. Xóa hồ sơ nhân sự, chức danh và phòng ban...');
    await prisma.employeeRelative.deleteMany();
    await prisma.education.deleteMany();
    await prisma.degree.deleteMany();
    await prisma.certificate.deleteMany();
    await prisma.workExperience.deleteMany();
    await prisma.employeeAttachment.deleteMany();
    await prisma.employee.deleteMany();
    await prisma.position.deleteMany();
    await prisma.department.deleteMany();

    // 8. Đảm bảo Role ADMIN & tài khoản admin luôn tồn tại
    console.log('8. Kiểm tra và bảo toàn tài khoản Quản trị tối cao (admin)...');
    const adminRole = await prisma.role.upsert({
      where: { name: 'ADMIN' },
      update: {},
      create: { name: 'ADMIN', description: 'Quản trị viên tối cao hệ thống' },
    });

    await prisma.role.upsert({
      where: { name: 'EMPLOYEE' },
      update: {},
      create: { name: 'EMPLOYEE', description: 'Nhân viên công ty' },
    });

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
  } finally {
    await prisma.$disconnect();
  }
}

cleanDatabase();
