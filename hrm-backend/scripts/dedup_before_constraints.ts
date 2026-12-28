import { prisma } from '../src/db';

/**
 * Script tiền kiểm tra & gộp bản ghi trùng lặp an toàn trước khi đẩy các ràng buộc @@unique
 * lên PostgreSQL (Attendance, LeaveBalance, Payslip, Holiday, OnboardingTask).
 */
async function dedupBeforeConstraints() {
  console.log('[DEDUP] Kiểm tra & dọn bản ghi trùng trước khi prisma db push...');

  try {
    // 1. Attendance: giữ bản ghi mới nhất/đầy đủ nhất theo (employeeId, date)
    const dupAtt: any[] = await prisma.$queryRawUnsafe(`
      SELECT "employeeId", "date", COUNT(*)::int AS cnt
      FROM "Attendance"
      GROUP BY "employeeId", "date"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupAtt) {
      const items = await prisma.attendance.findMany({
        where: { employeeId: row.employeeId, date: row.date },
        orderBy: [{ workingDay: 'desc' }, { id: 'desc' }]
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.attendance.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupAtt.length > 0) console.log(`  ✓ Đã dọn ${dupAtt.length} nhóm Attendance trùng.`);

    // 2. LeaveBalance: giữ bản ghi theo (employeeId, year)
    const dupBal: any[] = await prisma.$queryRawUnsafe(`
      SELECT "employeeId", "year", COUNT(*)::int AS cnt
      FROM "LeaveBalance"
      GROUP BY "employeeId", "year"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupBal) {
      const items = await prisma.leaveBalance.findMany({
        where: { employeeId: row.employeeId, year: row.year },
        orderBy: [{ usedDays: 'desc' }, { totalDays: 'desc' }, { id: 'desc' }]
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.leaveBalance.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupBal.length > 0) console.log(`  ✓ Đã dọn ${dupBal.length} nhóm LeaveBalance trùng.`);

    // 3. Payslip: giữ 1 phiếu theo (employeeId, payrollPeriodId)
    const dupSlip: any[] = await prisma.$queryRawUnsafe(`
      SELECT "employeeId", "payrollPeriodId", COUNT(*)::int AS cnt
      FROM "Payslip"
      GROUP BY "employeeId", "payrollPeriodId"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupSlip) {
      const items = await prisma.payslip.findMany({
        where: { employeeId: row.employeeId, payrollPeriodId: row.payrollPeriodId },
        orderBy: { id: 'asc' }
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.payslipDetail.deleteMany({ where: { payslipId: { in: delIds } } });
        await prisma.payslip.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupSlip.length > 0) console.log(`  ✓ Đã dọn ${dupSlip.length} nhóm Payslip trùng.`);

    // 4. Holiday: giữ 1 ngày lễ theo date
    const dupHol: any[] = await prisma.$queryRawUnsafe(`
      SELECT "date", COUNT(*)::int AS cnt
      FROM "Holiday"
      GROUP BY "date"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupHol) {
      const items = await prisma.holiday.findMany({
        where: { date: row.date },
        orderBy: { id: 'asc' }
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.holiday.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupHol.length > 0) console.log(`  ✓ Đã dọn ${dupHol.length} nhóm Holiday trùng.`);

    // 5. OnboardingTask: giữ 1 bản ghi theo (employeeId, taskName, category), ưu tiên isCompleted = true
    const dupTask: any[] = await prisma.$queryRawUnsafe(`
      SELECT "employeeId", "taskName", "category", COUNT(*)::int AS cnt
      FROM "OnboardingTask"
      GROUP BY "employeeId", "taskName", "category"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupTask) {
      const items = await prisma.onboardingTask.findMany({
        where: { employeeId: row.employeeId, taskName: row.taskName, category: row.category },
        orderBy: [{ isCompleted: 'desc' }, { id: 'asc' }]
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.onboardingTask.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupTask.length > 0) console.log(`  ✓ Đã dọn ${dupTask.length} nhóm OnboardingTask trùng.`);

    // 6. PerformanceReview: giữ 1 bản ghi theo (employeeId, reviewCycleId), ưu tiên COMPLETED / điểm cao nhất
    const dupReviews: any[] = await prisma.$queryRawUnsafe(`
      SELECT "employeeId", "reviewCycleId", COUNT(*)::int AS cnt
      FROM "PerformanceReview"
      GROUP BY "employeeId", "reviewCycleId"
      HAVING COUNT(*) > 1
    `);
    for (const row of dupReviews) {
      const items = await prisma.performanceReview.findMany({
        where: { employeeId: row.employeeId, reviewCycleId: row.reviewCycleId },
        orderBy: [{ status: 'asc' }, { score: 'desc' }, { createdAt: 'desc' }]
      });
      const delIds = items.slice(1).map(i => i.id);
      if (delIds.length > 0) {
        await prisma.performanceReview.deleteMany({ where: { id: { in: delIds } } });
      }
    }
    if (dupReviews.length > 0) console.log(`  ✓ Đã dọn ${dupReviews.length} nhóm PerformanceReview trùng.`);

    console.log('[DEDUP] Hoàn tất kiểm tra dữ liệu trùng!');
  } catch (err: any) {
    // Nếu DB mới tinh chưa có bảng thì bỏ qua an toàn
    console.warn('[DEDUP] Bỏ qua hoặc bảng chưa khởi tạo:', err?.message || err);
  } finally {
    await prisma.$disconnect();
  }
}

dedupBeforeConstraints();
