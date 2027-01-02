import { Router, Request, Response } from 'express';
import { prisma } from '../../db';
import { authenticateToken, adminOnly, isAdminRole, requireSelfEmployeeId } from '../../middlewares/auth.middleware';
import { createAuditLog } from '../../utils/audit';
import { getSettingValue } from '../system/setting.routes';
import { getVnNowParts, parseCalendarDateToUtc } from '../../utils/date';

const router = Router();

const hrOnly = adminOnly;
const managerOrHr = adminOnly;

async function getOrCreateCurrentQuarterCycle(dbClient: any = prisma) {
  const vnNow = getVnNowParts();

  // Tự động đóng các kỳ đánh giá ACTIVE đã quá hạn chót (endDate < hôm nay giờ VN)
  await dbClient.reviewCycle.updateMany({
    where: {
      status: 'ACTIVE',
      endDate: { lt: vnNow.utcDate }
    },
    data: { status: 'CLOSED' }
  });

  let activeCycle = await dbClient.reviewCycle.findFirst({
    where: {
      status: 'ACTIVE',
      endDate: { gte: vnNow.utcDate }
    },
    orderBy: { startDate: 'desc' }
  });

  if (!activeCycle) {
    const q = Math.floor((vnNow.month - 1) / 3) + 1;
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = q * 3;
    activeCycle = await dbClient.reviewCycle.create({
      data: {
        name: `Kỳ Đánh Giá Hiệu Suất Quý ${q} - ${vnNow.year}`,
        startDate: new Date(Date.UTC(vnNow.year, startMonth - 1, 1)),
        endDate: new Date(Date.UTC(vnNow.year, endMonth, 0)),
        status: 'ACTIVE'
      }
    });
  }
  return activeCycle;
}

function formatCyclePeriodFallback(cycle?: { startDate?: Date; endDate?: Date } | null): string {
  if (cycle?.startDate && cycle?.endDate) {
    const s = parseCalendarDateToUtc(cycle.startDate);
    const e = parseCalendarDateToUtc(cycle.endDate);
    if (s && e) {
      return `${String(s.day).padStart(2, '0')}/${String(s.month).padStart(2, '0')}/${s.year} - ${String(e.day).padStart(2, '0')}/${String(e.month).padStart(2, '0')}/${e.year}`;
    }
  }
  const vnNow = getVnNowParts();
  const q = Math.floor((vnNow.month - 1) / 3) + 1;
  return `Q${q}-${vnNow.year}`;
}

// ==========================================
// HÀM TIỆN ÍCH TÍNH TIẾN ĐỘ & ĐIỂM KPI CHUẨN
// ==========================================
export function calculateKpiProgress(
  targetVal: number,
  achievedVal: number,
  unitVal: string = '%',
  directionVal?: string | null,
  maxCapVal: number = 120,
  minFloorVal: number = 0
): number {
  let direction = directionVal?.toUpperCase();
  if (!direction) {
    if (unitVal === 'ms' || unitVal === 'ngày' || unitVal === 'bug' || unitVal === 'lỗi' || unitVal === 'lần') {
      direction = 'LOWER_IS_BETTER';
    } else {
      direction = 'HIGHER_IS_BETTER';
    }
  }

  let progress = 0;

  if (direction === 'BOOLEAN') {
    if (targetVal === 0) {
      progress = achievedVal === 0 ? 100 : 0;
    } else {
      progress = achievedVal >= targetVal ? 100 : 0;
    }
  } else if (direction === 'LOWER_IS_BETTER') {
    if (targetVal === 0) {
      // Chỉ tiêu 0 lỗi / 0 sự cố:
      // 0 lỗi = 100%, mỗi lỗi phát sinh trừ 25% điểm
      progress = achievedVal <= 0 ? 100 : Math.max(minFloorVal, 100 - (achievedVal * 25));
    } else if (achievedVal <= targetVal) {
      // Số lỗi thực tế ít hơn hoặc bằng mục tiêu:
      // Đạt tối thiểu 100% điểm; nếu ít hơn nữa thì cộng thưởng tối đa lên đến maxCapVal
      const bonus = targetVal > 0 ? ((targetVal - achievedVal) / targetVal) * (maxCapVal - 100) : 0;
      progress = Math.min(maxCapVal, Math.round(100 + bonus));
    } else {
      // Vượt quá số lỗi quy định: Càng nhiều lỗi điểm càng thấp
      progress = Math.max(minFloorVal, Math.round((targetVal / achievedVal) * 100));
    }
  } else {
    // HIGHER_IS_BETTER (Mặc định: Càng cao càng tốt)
    if (targetVal === 0) {
      progress = achievedVal > 0 ? maxCapVal : 100;
    } else {
      const rawProgress = (achievedVal / targetVal) * 100;
      progress = Math.max(minFloorVal, Math.min(maxCapVal, Math.round(rawProgress)));
    }
  }

  return progress;
}

// ==========================================
// 1. ĐÁNH GIÁ HIỆU SUẤT (PERFORMANCE REVIEW)
// ==========================================

// Lấy danh sách phiếu đánh giá (Chỉ ADMIN xem toàn bộ; Nhân viên chỉ xem của mình)
router.get('/reviews', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const where: any = {};

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      where.employeeId = selfEmpId;
    }

    const reviews = await prisma.performanceReview.findMany({
      where,
      include: {
        employee: {
          select: { fullName: true, code: true, department: { select: { name: true } }, position: { select: { title: true } } }
        },
        reviewCycle: true
      },
      orderBy: { id: 'desc' }
    });

    const gradeAMin = Number(await getSettingValue('KPI_RATING_A_MIN', 90)) || 90;
    const gradeBMin = Number(await getSettingValue('KPI_RATING_B_MIN', 75)) || 75;
    const gradeCMin = Number(await getSettingValue('KPI_RATING_C_MIN', 60)) || 60;

    const formatted = reviews.map(r => {
      const hasScore = r.score !== null && r.score !== undefined;
      const scoreNum = hasScore ? Number(r.score) : 0;
      let finalGrade = null;
      if (r.status === 'COMPLETED') {
        if (scoreNum >= gradeAMin) finalGrade = 'A';
        else if (scoreNum >= gradeBMin) finalGrade = 'B';
        else if (scoreNum >= gradeCMin) finalGrade = 'C';
        else finalGrade = 'D';
      }

      return {
        id: r.id,
        employeeId: r.employeeId,
        empId: r.employee.code,
        name: r.employee.fullName,
        position: r.employee.position?.title || 'Chuyên viên',
        department: r.employee.department?.name || 'Không xác định',
        selfScore: r.selfScore !== null && r.selfScore !== undefined ? Number(r.selfScore) : 0,
        selfComments: r.selfComments || '',
        managerScore: scoreNum,
        kpiScore: r.kpiScore !== null && r.kpiScore !== undefined ? Number(r.kpiScore) : 0,
        competencyScore: r.competencyScore !== null && r.competencyScore !== undefined ? Number(r.competencyScore) : 0,
        kpiWeight: r.kpiWeight !== null && r.kpiWeight !== undefined ? Number(r.kpiWeight) : 70,
        competencyWeight: r.competencyWeight !== null && r.competencyWeight !== undefined ? Number(r.competencyWeight) : 30,
        finalGrade,
        note: r.comments || '',
        status: r.status || 'PENDING',
        cycleId: r.reviewCycleId,
        cycleName: r.reviewCycle?.name || 'Kỳ đánh giá',
        cycleEndDate: r.reviewCycle?.endDate
      };
    });

    return res.json(formatted);
  } catch (error) {
    console.error('Error fetching reviews:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy dữ liệu đánh giá' });
  }
});

// Lấy danh sách KPI & Đánh giá của 1 nhân viên cụ thể (Cổng ESS - Chặn IDOR, hỗ trợ lọc ?reviewCycleId=)
router.get('/employee/:employeeId', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId } = req.params;
    const reviewCycleId = req.query.reviewCycleId as string | undefined;

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (selfEmpId !== employeeId) {
        return res.status(403).json({ error: 'Bạn không có quyền xem thông tin đánh giá KPI của nhân viên khác.' });
      }
    }

    const [kpis, reviews] = await Promise.all([
      prisma.kPI.findMany({
        where: {
          employeeId,
          ...(reviewCycleId ? { reviewCycleId } : {})
        },
        include: { reviewCycle: true },
        orderBy: { id: 'desc' }
      }),
      prisma.performanceReview.findMany({
        where: { employeeId },
        include: { reviewCycle: true },
        orderBy: { id: 'desc' }
      })
    ]);

    const formattedKpis = kpis.map((k) => {
      const targetVal = k.target !== null && k.target !== undefined ? Number(k.target) : 100;
      const achievedVal = k.achieved !== null && k.achieved !== undefined ? Number(k.achieved) : 0;
      const unitVal = k.unit || '%';
      const weightVal = k.weight !== null && k.weight !== undefined ? Number(k.weight) : 25;
      const direction = k.direction || 'HIGHER_IS_BETTER';
      const maxCap = k.maxScoreCap !== null && k.maxScoreCap !== undefined ? Number(k.maxScoreCap) : 120;
      const minFloor = k.minScoreFloor !== null && k.minScoreFloor !== undefined ? Number(k.minScoreFloor) : 0;
      
      const progress = calculateKpiProgress(targetVal, achievedVal, unitVal, direction, maxCap, minFloor);
      const selfScore = (progress / 10).toFixed(1);
      
      return {
        id: k.id,
        title: k.description,
        target: `${targetVal} ${unitVal}`,
        rawTarget: targetVal,
        rawAchieved: achievedVal,
        unit: unitVal,
        weight: weightVal,
        direction,
        maxScoreCap: maxCap,
        minScoreFloor: minFloor,
        category: k.category || 'OUTPUT',
        period: k.period || (k.reviewCycle?.name ?? formatCyclePeriodFallback(k.reviewCycle)),
        reviewCycleId: k.reviewCycleId,
        cycleName: k.reviewCycle?.name || null,
        kpiStatus: k.status || 'IN_PROGRESS',
        progress,
        selfScore,
        status: progress >= 90 ? 'EXCELLENT' : (progress >= 70 ? 'ON_TRACK' : 'NEEDS_ATTENTION'),
        evidenceUrl: k.evidenceUrl || '',
        comment: `Đạt ${achievedVal}/${targetVal} ${unitVal} (${progress}%)`
      };
    });

    const totalWeight = formattedKpis.reduce((acc, curr) => acc + curr.weight, 0);
    const autoKpiScore = formattedKpis.length > 0 && totalWeight > 0
      ? Math.round(formattedKpis.reduce((acc, curr) => acc + (curr.progress * curr.weight), 0) / totalWeight)
      : 0;
    const weightedScore = formattedKpis.length > 0 && totalWeight > 0
      ? (autoKpiScore / 10).toFixed(1)
      : '0.0';

    const mappedReviews = reviews.map(r => ({
      ...r,
      managerScore: r.score !== null && r.score !== undefined ? Number(r.score) : 0
    }));

    return res.json({
      kpis: formattedKpis,
      reviews: mappedReviews,
      autoKpiScore,
      weightedScore,
      totalWeight
    });
  } catch (error) {
    console.error('Error fetching employee KPI:', error);
    return res.status(500).json({ error: 'Lỗi khi lấy dữ liệu KPI cá nhân' });
  }
});

// Nhân viên tự đánh giá bản thân (Self-Review - Mọi vai trò chỉ được tự đánh giá phiếu của chính mình)
router.put('/reviews/:id/self-review', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { selfScore, selfComments } = req.body;

    const review = await prisma.performanceReview.findUnique({
      where: { id },
      include: { reviewCycle: true, employee: { select: { fullName: true } } }
    });

    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy phiếu đánh giá.' });
    }

    if (!req.user?.employeeId || review.employeeId !== req.user.employeeId) {
      return res.status(403).json({ error: 'Bạn chỉ có thể tự đánh giá trên phiếu của chính mình.' });
    }

    if (review.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Phiếu đánh giá này đã được Quản lý chốt điểm hoàn tất, không thể chỉnh sửa tự đánh giá.' });
    }

    if (review.reviewCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Kỳ đánh giá này đã đóng, không thể gửi tự đánh giá.' });
    }

    const vnToday = getVnNowParts();
    const cycleEndParsed = parseCalendarDateToUtc(review.reviewCycle.endDate);
    if (cycleEndParsed && vnToday.dateStr > cycleEndParsed.dateStr) {
      return res.status(400).json({ error: 'Đã quá hạn chót của kỳ đánh giá.' });
    }

    const scoreNum = Number(selfScore ?? 80);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      return res.status(400).json({ error: 'Điểm tự đánh giá phải từ 0 đến 100.' });
    }

    const updated = await prisma.performanceReview.update({
      where: { id },
      data: {
        selfScore: scoreNum,
        selfComments: selfComments ? String(selfComments).trim() : null,
        status: 'SELF_EVALUATED'
      }
    });

    await createAuditLog({
      action: 'SELF_REVIEW_KPI',
      tableName: 'PerformanceReview',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Nhân viên ${review.employee.fullName} hoàn thành tự đánh giá: ${scoreNum} điểm.`
    });

    return res.json({
      message: 'Đã gửi phiếu tự đánh giá thành công! Quản lý sẽ sớm nghiệm thu kết quả.',
      review: updated
    });
  } catch (error) {
    console.error('Error submitting self review:', error);
    return res.status(500).json({ error: 'Lỗi khi gửi tự đánh giá' });
  }
});

// Chấm điểm và nghiệm thu phiếu đánh giá (Quản lý / HR, Chống tự chấm điểm)
router.put('/reviews/:id', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    if (req.user?.role?.toUpperCase() === 'EMPLOYEE') {
      return res.status(403).json({ error: 'Nhân viên không có quyền chấm điểm nghiệm thu phiếu đánh giá.' });
    }

    const id = req.params.id as string;
    const { score, competencyScore, comments, kpiWeight, competencyWeight } = req.body;

    const review = await prisma.performanceReview.findUnique({
      where: { id },
      include: { reviewCycle: true, employee: { select: { fullName: true } } }
    });

    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy phiếu đánh giá' });
    }

    if (review.status === 'COMPLETED') {
      return res.status(400).json({ error: 'Phiếu đánh giá này đã hoàn tất (COMPLETED), không thể chấm điểm đè!' });
    }

    // Chống tự chấm điểm phiếu đánh giá của chính mình
    if (req.user?.employeeId && review.employeeId === req.user.employeeId) {
      return res.status(403).json({ error: 'Quản lý không thể tự chấm điểm đánh giá hiệu suất của chính mình.' });
    }

    if (review.reviewCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Kỳ đánh giá này đã đóng, không thể chấm điểm.' });
    }

    // Kiểm tra thời hạn chấm điểm theo ngày lịch VN (UTC+7)
    const vnToday = getVnNowParts();
    const cycleEndParsed = parseCalendarDateToUtc(review.reviewCycle.endDate);
    if (cycleEndParsed && vnToday.dateStr > cycleEndParsed.dateStr) {
      return res.status(400).json({ 
        error: 'Đã quá hạn chót để chấm điểm cho kỳ đánh giá này.' 
      });
    }

    // Tự động tính điểm KPI định lượng từ danh sách KPI của nhân viên
    const employeeKpis = await prisma.kPI.findMany({
      where: {
        employeeId: review.employeeId,
        ...(review.reviewCycleId ? { reviewCycleId: review.reviewCycleId } : {})
      }
    });

    let autoKpiScore = 0;
    if (employeeKpis.length > 0) {
      let totalW = 0;
      let sumWeighted = 0;
      for (const k of employeeKpis) {
        const tVal = k.target !== null && k.target !== undefined ? Number(k.target) : 100;
        const aVal = k.achieved !== null && k.achieved !== undefined ? Number(k.achieved) : 0;
        const wVal = k.weight !== null && k.weight !== undefined ? Number(k.weight) : 25;
        const dir = k.direction || 'HIGHER_IS_BETTER';
        const mCap = k.maxScoreCap !== null && k.maxScoreCap !== undefined ? Number(k.maxScoreCap) : 120;
        const mFloor = k.minScoreFloor !== null && k.minScoreFloor !== undefined ? Number(k.minScoreFloor) : 0;
        const prog = calculateKpiProgress(tVal, aVal, k.unit || '%', dir, mCap, mFloor);
        totalW += wVal;
        sumWeighted += (prog * wVal);
      }
      autoKpiScore = totalW > 0 ? Math.round(sumWeighted / totalW) : 0;
    }

    const kW = Number(kpiWeight ?? review.kpiWeight ?? 70);
    const cW = Number(competencyWeight ?? review.competencyWeight ?? 30);
    if (!Number.isFinite(kW) || !Number.isFinite(cW) || kW < 0 || cW < 0 || Math.abs(kW + cW - 100) > 0.01) {
      return res.status(400).json({ error: `Tổng trọng số KPI (${kW}%) và Năng lực (${cW}%) phải bằng 100%.` });
    }

    const compScoreNum = competencyScore !== undefined && competencyScore !== null && competencyScore !== ''
      ? Number(competencyScore)
      : (review.competencyScore !== null && review.competencyScore !== undefined ? Number(review.competencyScore) : 80);

    if (!Number.isFinite(compScoreNum) || compScoreNum < 0 || compScoreNum > 100) {
      return res.status(400).json({ error: 'Điểm Năng lực & Thái độ phải là số từ 0 đến 100.' });
    }

    // Tính điểm tổng hợp và giới hạn trần 100 điểm: (KPI * kW%) + (Năng lực/Thái độ * cW%)
    const rawCalculated = Math.round((autoKpiScore * kW / 100) + (compScoreNum * cW / 100));
    const finalCalculatedScore = Math.min(100, Math.max(0, rawCalculated));

    let finalScore = finalCalculatedScore;
    if (score !== undefined && score !== null && score !== '') {
      finalScore = Number(score);
    }

    if (!Number.isFinite(finalScore) || finalScore < 0 || finalScore > 100) {
      return res.status(400).json({ error: 'Điểm đánh giá phải là số từ 0 đến 100.' });
    }

    const gradeAMin = Number(await getSettingValue('KPI_RATING_A_MIN', 90)) || 90;
    const gradeBMin = Number(await getSettingValue('KPI_RATING_B_MIN', 75)) || 75;
    const gradeCMin = Number(await getSettingValue('KPI_RATING_C_MIN', 60)) || 60;

    let finalGrade = 'D';
    if (finalScore >= gradeAMin) finalGrade = 'A';
    else if (finalScore >= gradeBMin) finalGrade = 'B';
    else if (finalScore >= gradeCMin) finalGrade = 'C';

    const updatedReview = await prisma.$transaction(async (tx) => {
      const claimed = await tx.performanceReview.updateMany({
        where: { id, status: { not: 'COMPLETED' } },
        data: {
          score: finalScore,
          kpiScore: autoKpiScore,
          competencyScore: compScoreNum,
          kpiWeight: kW,
          competencyWeight: cW,
          comments: comments ? String(comments).trim() : null,
          finalGrade,
          status: 'COMPLETED'
        }
      });
      if (claimed.count === 0) {
        throw new Error('Phiếu đánh giá này đã hoàn tất (COMPLETED), không thể chấm điểm đè!');
      }

      // Đồng bộ trạng thái các KPI thuộc chu kỳ sang COMPLETED trong cùng transaction
      if (employeeKpis.length > 0) {
        await tx.kPI.updateMany({
          where: { id: { in: employeeKpis.map(k => k.id) } },
          data: { status: 'COMPLETED' }
        });
      }

      return tx.performanceReview.findUniqueOrThrow({ where: { id } });
    });

    await createAuditLog({
      action: 'UPDATE_PERFORMANCE_REVIEW',
      tableName: 'PerformanceReview',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Chấm điểm KPI nhân viên ${review.employee.fullName}: ${finalScore} điểm (Hạng ${finalGrade}) [KPI: ${autoKpiScore}đ (${kW}%), Thái độ: ${compScoreNum}đ (${cW}%)]. Nhận xét: ${comments || 'Không'}`
    });

    return res.json(updatedReview);
  } catch (error) {
    console.error('Error updating review:', error);
    return res.status(400).json({ error: 'Lỗi khi cập nhật phiếu đánh giá' });
  }
});

// ==========================================
// 2. MẪU ĐÁNH GIÁ (KPI TEMPLATES)
// ==========================================

// Lấy danh sách mẫu KPI (bao gồm thông tin chức danh position)
router.get('/templates', authenticateToken, async (req: Request, res: Response): Promise<any> => {
  try {
    const templates = await prisma.kPITemplate.findMany({
      include: {
        position: {
          select: { id: true, title: true, code: true }
        }
      },
      orderBy: { id: 'desc' }
    });
    return res.json(templates);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy mẫu KPI' });
  }
});

// Tạo mẫu KPI mới (HR Manager Only)
router.post('/templates', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const { name, department, positionId, criteria, weight, status, items } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Tên mẫu KPI không được để trống.' });
    }

    let parsedItems: any[] | null = null;
    if (items !== undefined && items !== null) {
      if (typeof items === 'string') {
        try {
          parsedItems = JSON.parse(items);
        } catch {
          return res.status(400).json({ error: 'Dữ liệu tiêu chí KPI (items) không đúng định dạng JSON.' });
        }
      } else if (Array.isArray(items)) {
        parsedItems = items;
      }
    }

    if (Array.isArray(parsedItems) && parsedItems.length > 0) {
      for (const it of parsedItems) {
        const w = Number(it.weight);
        if (!Number.isFinite(w) || w <= 0 || w > 100) {
          return res.status(400).json({ error: 'Mỗi tiêu chí KPI phải có trọng số dương lớn hơn 0 và <= 100%.' });
        }
      }
      const sumWeight = parsedItems.reduce((sum: number, it: any) => sum + Number(it.weight), 0);
      if (Math.abs(sumWeight - 100) > 0.5) {
        return res.status(400).json({ error: `Tổng trọng số các tiêu chí trong mẫu phải bằng đúng 100% (Hiện tại là ${sumWeight}%).` });
      }
    }

    const stringifiedItems = parsedItems ? JSON.stringify(parsedItems) : null;

    const newTemplate = await prisma.kPITemplate.create({
      data: {
        name: String(name).trim(),
        department: department ? String(department).trim() : 'Toàn công ty',
        positionId: positionId || null,
        criteria: Number(criteria) || (Array.isArray(parsedItems) ? parsedItems.length : 1),
        weight: weight || '100%',
        status: status || 'Active',
        items: stringifiedItems
      },
      include: {
        position: { select: { id: true, title: true } }
      }
    });

    await createAuditLog({
      action: 'CREATE_KPI_TEMPLATE',
      tableName: 'KPITemplate',
      recordId: newTemplate.id,
      accountId: req.user?.accountId,
      details: `Tạo mẫu KPI: "${newTemplate.name}" cho phòng ban ${newTemplate.department} / Chức danh ${newTemplate.position?.title || 'Chung'}`
    });

    return res.status(201).json(newTemplate);
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi khi tạo mẫu KPI' });
  }
});

// Cập nhật mẫu KPI (HR Manager Only)
router.put('/templates/:id', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { name, department, positionId, criteria, weight, status, items } = req.body;

    let parsedItems: any[] | undefined = undefined;
    if (items !== undefined && items !== null) {
      if (typeof items === 'string') {
        try {
          parsedItems = JSON.parse(items);
        } catch {
          return res.status(400).json({ error: 'Dữ liệu tiêu chí KPI (items) không đúng định dạng JSON.' });
        }
      } else if (Array.isArray(items)) {
        parsedItems = items;
      }
    }

    if (Array.isArray(parsedItems) && parsedItems.length > 0) {
      for (const it of parsedItems) {
        const w = Number(it.weight);
        if (!Number.isFinite(w) || w <= 0 || w > 100) {
          return res.status(400).json({ error: 'Mỗi tiêu chí KPI phải có trọng số dương lớn hơn 0 và <= 100%.' });
        }
      }
      const sumWeight = parsedItems.reduce((sum: number, it: any) => sum + Number(it.weight), 0);
      if (Math.abs(sumWeight - 100) > 0.5) {
        return res.status(400).json({ error: `Tổng trọng số các tiêu chí trong mẫu phải bằng đúng 100% (Hiện tại là ${sumWeight}%).` });
      }
    }

    const stringifiedItems = parsedItems !== undefined ? JSON.stringify(parsedItems) : undefined;
    const computedCriteria = criteria !== undefined
      ? Number(criteria)
      : (Array.isArray(parsedItems) ? parsedItems.length : undefined);

    const updated = await prisma.kPITemplate.update({
      where: { id },
      data: {
        ...(name && { name: String(name).trim() }),
        ...(department && { department: String(department).trim() }),
        ...(positionId !== undefined && { positionId: positionId || null }),
        ...(computedCriteria !== undefined && { criteria: computedCriteria }),
        ...(weight && { weight }),
        ...(status && { status }),
        ...(stringifiedItems !== undefined && { items: stringifiedItems })
      },
      include: {
        position: { select: { id: true, title: true } }
      }
    });

    await createAuditLog({
      action: 'UPDATE_KPI_TEMPLATE',
      tableName: 'KPITemplate',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Cập nhật Mẫu KPI: "${updated.name}" (${updated.criteria} tiêu chuẩn)`
    });

    return res.json(updated);
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi khi cập nhật mẫu KPI' });
  }
});

// Xóa mẫu KPI (HR Manager Only)
router.delete('/templates/:id', authenticateToken, hrOnly, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const template = await prisma.kPITemplate.findUnique({ where: { id } });
    if (!template) {
      return res.status(404).json({ error: 'Không tìm thấy mẫu KPI để xóa.' });
    }

    await prisma.kPITemplate.delete({ where: { id } });

    await createAuditLog({
      action: 'DELETE_KPI_TEMPLATE',
      tableName: 'KPITemplate',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Xóa mẫu KPI: "${template.name}"`
    });

    return res.json({ message: 'Đã xóa mẫu KPI' });
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi khi xóa mẫu KPI' });
  }
});

// ==========================================
// 4. QUẢN LÝ MỤC TIÊU CÁ NHÂN (KPI ASSIGNMENTS)
// ==========================================

// Lấy danh sách KPI (Chỉ ADMIN xem toàn bộ; Nhân viên chỉ xem KPI của mình)
router.get('/kpi', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const where: any = {};

    if (!isAdminRole(req.user?.role)) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      where.employeeId = selfEmpId;
    }

    const kpis = await prisma.kPI.findMany({
      where,
      include: {
        employee: {
          select: { 
            id: true, 
            fullName: true, 
            code: true,
            department: { select: { id: true, name: true } },
            position: { select: { id: true, title: true } }
          }
        },
        reviewCycle: true
      },
      orderBy: { id: 'desc' }
    });
    return res.json(kpis);
  } catch (error) {
    return res.status(500).json({ error: 'Lỗi khi lấy danh sách KPI' });
  }
});

// Giao bộ chỉ tiêu từ Mẫu KPI chuẩn (Hỗ trợ cả 1 người và giao hàng loạt theo Phòng ban / Chức danh / Danh sách)
router.post('/assign-template', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, employeeIds, departmentId, department, positionId, scope, templateId, period, startDate, endDate, reviewCycleId, customItems } = req.body;

    let targetEmployeeIds: string[] = [];

    if (employeeIds && Array.isArray(employeeIds) && employeeIds.length > 0) {
      targetEmployeeIds = employeeIds;
    } else if (employeeId) {
      targetEmployeeIds = [employeeId];
    } else if (scope === 'DEPARTMENT' && (departmentId || department)) {
      const emps = await prisma.employee.findMany({
        where: {
          ...(departmentId ? { departmentId } : { department: { name: department } }),
          status: { notIn: ['RESIGNED', 'SUSPENDED'] }
        },
        select: { id: true }
      });
      targetEmployeeIds = emps.map(e => e.id);
    } else if (scope === 'POSITION' && positionId) {
      const emps = await prisma.employee.findMany({
        where: {
          positionId,
          status: { notIn: ['RESIGNED', 'SUSPENDED'] }
        },
        select: { id: true }
      });
      targetEmployeeIds = emps.map(e => e.id);
    }

    if (targetEmployeeIds.length > 0) {
      const validEmps = await prisma.employee.findMany({
        where: {
          id: { in: Array.from(new Set(targetEmployeeIds)) },
          status: { notIn: ['RESIGNED', 'SUSPENDED'] }
        },
        select: { id: true }
      });
      targetEmployeeIds = validEmps.map(e => e.id);
    }

    if (targetEmployeeIds.length === 0) {
      return res.status(400).json({ error: 'Không tìm thấy nhân sự đang làm việc phù hợp để giao KPI. Vui lòng kiểm tra lại phạm vi đã chọn.' });
    }

    let itemsToAssign = customItems;
    if (!itemsToAssign || !Array.isArray(itemsToAssign) || itemsToAssign.length === 0) {
      if (!templateId) return res.status(400).json({ error: 'Vui lòng chọn Mẫu KPI' });
      const template = await prisma.kPITemplate.findUnique({ where: { id: templateId } });
      if (!template || !template.items) {
        return res.status(400).json({ error: 'Mẫu KPI này chưa có tiêu chuẩn định sẵn.' });
      }
      try {
        itemsToAssign = JSON.parse(template.items);
      } catch (e) {
        return res.status(400).json({ error: 'Lỗi đọc cấu trúc tiêu chí của mẫu' });
      }
    }

    for (const it of itemsToAssign) {
      const w = Number(it.weight);
      if (!Number.isFinite(w) || w <= 0 || w > 100) {
        return res.status(400).json({ error: 'Trọng số mỗi chỉ tiêu phải > 0 và <= 100%.' });
      }
      const tVal = it.target !== null && it.target !== undefined ? Number(it.target) : 100;
      if (!Number.isFinite(tVal) || tVal < 0) {
        return res.status(400).json({ error: 'Chỉ tiêu mục tiêu KPI phải >= 0.' });
      }
    }

    // Kiểm tra tổng trọng số phải xấp xỉ 100%
    const totalWeight = itemsToAssign.reduce((sum: number, it: any) => sum + Number(it.weight), 0);
    if (Math.abs(totalWeight - 100) > 1) {
      return res.status(400).json({ error: `Tổng trọng số bộ chỉ tiêu phải bằng 100% (Hiện tại là ${totalWeight}%).` });
    }

    // Tự động quản lý chu kỳ đánh giá theo quý VN hiện tại (không hardcode năm 2026)
    let activeCycle = reviewCycleId
      ? await prisma.reviewCycle.findUnique({ where: { id: reviewCycleId } })
      : await getOrCreateCurrentQuarterCycle(prisma);
    if (!activeCycle) {
      return res.status(400).json({ error: 'Không tìm thấy chu kỳ đánh giá hợp lệ.' });
    }
    if (activeCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Chu kỳ đánh giá đã đóng, không thể giao thêm KPI.' });
    }
    const vnTodayAssign = getVnNowParts();
    const assignCycleEnd = parseCalendarDateToUtc(activeCycle.endDate);
    if (assignCycleEnd && vnTodayAssign.dateStr > assignCycleEnd.dateStr) {
      return res.status(400).json({ error: 'Chu kỳ đánh giá đã quá hạn chót, không thể giao thêm KPI.' });
    }
    const targetCycleId = activeCycle.id;
    const defaultPeriodStr = formatCyclePeriodFallback(activeCycle);

    // Thực thi giao KPI + khởi tạo PerformanceReview nguyên tử trong transaction
    const txOut = await prisma.$transaction(async (tx) => {
      const [existingReviews, existingKpis] = await Promise.all([
        tx.performanceReview.findMany({
          where: { employeeId: { in: targetEmployeeIds }, reviewCycleId: targetCycleId }
        }),
        tx.kPI.findMany({
          where: { employeeId: { in: targetEmployeeIds }, reviewCycleId: targetCycleId },
          select: { employeeId: true, description: true }
        })
      ]);

      const completedSet = new Set(existingReviews.filter(r => r.status === 'COMPLETED').map(r => r.employeeId));
      const reviewExistsSet = new Set(existingReviews.map(r => r.employeeId));
      const existingKpiKeySet = new Set(
        existingKpis.map(k => `${k.employeeId}_${k.description.trim().toLowerCase()}`)
      );

      const eligibleTargetIds = targetEmployeeIds.filter(empId => !completedSet.has(empId));
      if (eligibleTargetIds.length === 0) {
        throw new Error('Các nhân sự đã chọn đều đã chốt đánh giá (COMPLETED) trong kỳ này, không thể giao thêm KPI.');
      }

      let totalCreated = 0;
      let assignedEmployeesCount = 0;
      for (const empId of eligibleTargetIds) {
        let empAdded = 0;
        for (const item of itemsToAssign) {
          const desc = String(item.title || item.description || '').trim();
          if (!desc) continue;
          const dupKey = `${empId}_${desc.toLowerCase()}`;
          if (existingKpiKeySet.has(dupKey)) continue;
          existingKpiKeySet.add(dupKey);

          const targetVal = item.target !== null && item.target !== undefined ? Number(item.target) : 100;
          const achievedVal = item.achieved !== null && item.achieved !== undefined ? Number(item.achieved) : 0;
          const weightVal = item.weight !== null && item.weight !== undefined ? Number(item.weight) : 25;
          const maxCapVal = item.maxScoreCap !== null && item.maxScoreCap !== undefined ? Number(item.maxScoreCap) : 120;
          const minFloorVal = item.minScoreFloor !== null && item.minScoreFloor !== undefined ? Number(item.minScoreFloor) : 0;

          await tx.kPI.create({
            data: {
              employeeId: empId,
              reviewCycleId: targetCycleId,
              description: desc,
              target: targetVal,
              achieved: achievedVal,
              unit: item.unit || '%',
              weight: weightVal,
              direction: item.direction || 'HIGHER_IS_BETTER',
              maxScoreCap: maxCapVal,
              minScoreFloor: minFloorVal,
              category: item.category || 'OUTPUT',
              period: period || (startDate && endDate ? `${startDate} - ${endDate}` : defaultPeriodStr),
              status: 'IN_PROGRESS'
            }
          });
          totalCreated++;
          empAdded++;
        }
        if (empAdded > 0) assignedEmployeesCount++;

        if (targetCycleId && !reviewExistsSet.has(empId)) {
          await tx.performanceReview.upsert({
            where: { employeeId_reviewCycleId: { employeeId: empId, reviewCycleId: targetCycleId } },
            create: {
              employeeId: empId,
              reviewCycleId: targetCycleId,
              score: 0,
              kpiScore: 0,
              competencyScore: 80,
              kpiWeight: 70,
              competencyWeight: 30,
              finalGrade: null,
              status: 'PENDING',
              comments: 'Đang đánh giá...'
            },
            update: {}
          });
        }
      }

      if (totalCreated === 0) {
        throw new Error('Các chỉ tiêu KPI trong mẫu đã được giao cho nhân sự ở kỳ đánh giá này trước đó.');
      }

      return { totalCreated, assignedEmployeesCount, firstEmpId: eligibleTargetIds[0] };
    });

    await createAuditLog({
      action: 'ASSIGN_KPI_TEMPLATE',
      tableName: 'KPI',
      recordId: txOut.firstEmpId,
      accountId: req.user?.accountId,
      details: `Giao bộ ${itemsToAssign.length} chỉ tiêu KPI chuẩn cho ${txOut.assignedEmployeesCount} nhân sự (Tổng ${txOut.totalCreated} bản ghi).`
    });

    return res.status(201).json({
      message: `Đã giao thành công ${txOut.totalCreated} chỉ tiêu KPI chuẩn cho ${txOut.assignedEmployeesCount} nhân sự!`,
      totalCreated: txOut.totalCreated,
      employeeCount: txOut.assignedEmployeesCount
    });
  } catch (error: any) {
    console.error('Error assigning template:', error);
    return res.status(400).json({ error: error.message || 'Lỗi khi giao mẫu KPI' });
  }
});

// Gán KPI đơn lẻ thủ công cho nhân viên hoặc nhóm nhân viên (Quản lý / HR Only)
router.post('/kpi', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const { employeeId, employeeIds, departmentId, department, positionId, scope, description, target, achieved, unit, weight, category, period, startDate, endDate, reviewCycleId, direction, maxScoreCap, minScoreFloor, evidenceUrl } = req.body;

    let targetEmployeeIds: string[] = [];
    if (employeeIds && Array.isArray(employeeIds) && employeeIds.length > 0) {
      targetEmployeeIds = employeeIds;
    } else if (employeeId) {
      targetEmployeeIds = [employeeId];
    } else if (scope === 'DEPARTMENT' && (departmentId || department)) {
      const emps = await prisma.employee.findMany({
        where: {
          ...(departmentId ? { departmentId } : { department: { name: department } }),
          status: { notIn: ['RESIGNED', 'SUSPENDED'] }
        },
        select: { id: true }
      });
      targetEmployeeIds = emps.map(e => e.id);
    } else if (scope === 'POSITION' && positionId) {
      const emps = await prisma.employee.findMany({
        where: { positionId, status: { notIn: ['RESIGNED', 'SUSPENDED'] } },
        select: { id: true }
      });
      targetEmployeeIds = emps.map(e => e.id);
    }

    if (targetEmployeeIds.length > 0) {
      const validEmps = await prisma.employee.findMany({
        where: {
          id: { in: Array.from(new Set(targetEmployeeIds)) },
          status: { notIn: ['RESIGNED', 'SUSPENDED'] }
        },
        select: { id: true }
      });
      targetEmployeeIds = validEmps.map(e => e.id);
    }

    if (targetEmployeeIds.length === 0 || !description?.trim() || target === undefined || target === null || target === '') {
      return res.status(400).json({ error: 'Thiếu thông tin gán KPI bắt buộc (nhân sự đang làm việc, mô tả, chỉ tiêu)' });
    }

    const parsedTarget = Number(target);
    const parsedAchieved = achieved !== undefined && achieved !== null && achieved !== '' ? Number(achieved) : 0;
    const newWeight = weight !== undefined && weight !== null && weight !== '' ? Number(weight) : 25;
    const parsedMaxCap = maxScoreCap !== undefined && maxScoreCap !== null ? Number(maxScoreCap) : 120;
    const parsedMinFloor = minScoreFloor !== undefined && minScoreFloor !== null ? Number(minScoreFloor) : 0;

    if (!Number.isFinite(parsedTarget) || parsedTarget < 0) {
      return res.status(400).json({ error: 'Chỉ tiêu KPI phải là số >= 0.' });
    }
    if (!Number.isFinite(parsedAchieved) || parsedAchieved < 0) {
      return res.status(400).json({ error: 'Kết quả đạt được phải là số >= 0.' });
    }
    if (!Number.isFinite(newWeight) || newWeight <= 0 || newWeight > 100) {
      return res.status(400).json({ error: 'Trọng số KPI phải là số > 0 và <= 100%.' });
    }

    const activeCycle = reviewCycleId
      ? await prisma.reviewCycle.findUnique({ where: { id: reviewCycleId } })
      : await getOrCreateCurrentQuarterCycle(prisma);
    if (!activeCycle) {
      return res.status(400).json({ error: 'Không tìm thấy chu kỳ đánh giá hợp lệ.' });
    }
    if (activeCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Chu kỳ đánh giá đã đóng, không thể gán thêm KPI.' });
    }
    const vnTodayKpi = getVnNowParts();
    const kpiCycleEnd = parseCalendarDateToUtc(activeCycle.endDate);
    if (kpiCycleEnd && vnTodayKpi.dateStr > kpiCycleEnd.dateStr) {
      return res.status(400).json({ error: 'Chu kỳ đánh giá đã quá hạn chót, không thể gán thêm KPI.' });
    }
    const targetCycleId = activeCycle.id;
    const defaultPeriodStr = formatCyclePeriodFallback(activeCycle);
    const cleanDesc = String(description).trim();

    const txOut = await prisma.$transaction(async (tx) => {
      const existingReviews = await tx.performanceReview.findMany({
        where: { employeeId: { in: targetEmployeeIds }, reviewCycleId: targetCycleId }
      });
      const completedSet = new Set(existingReviews.filter(r => r.status === 'COMPLETED').map(r => r.employeeId));
      const reviewExistsSet = new Set(existingReviews.map(r => r.employeeId));

      const eligibleIds = targetEmployeeIds.filter(empId => !completedSet.has(empId));
      if (eligibleIds.length === 0) {
        throw new Error('Nhân sự đã chốt đánh giá (COMPLETED) trong kỳ này, không thể gán thêm KPI.');
      }

      let createdCount = 0;
      const cleanEvidenceUrl =
        evidenceUrl !== undefined && evidenceUrl !== null && String(evidenceUrl).trim() !== ''
          ? String(evidenceUrl).trim()
          : null;
      for (const empId of eligibleIds) {
        await tx.kPI.create({
          data: {
            employeeId: empId,
            reviewCycleId: targetCycleId,
            description: cleanDesc,
            target: parsedTarget,
            achieved: parsedAchieved,
            unit: unit || '%',
            weight: newWeight,
            direction: direction || 'HIGHER_IS_BETTER',
            maxScoreCap: parsedMaxCap,
            minScoreFloor: parsedMinFloor,
            category: category || 'OUTPUT',
            period: period || (startDate && endDate ? `${startDate} - ${endDate}` : defaultPeriodStr),
            evidenceUrl: cleanEvidenceUrl,
            status: 'IN_PROGRESS'
          }
        });
        createdCount++;

        if (targetCycleId && !reviewExistsSet.has(empId)) {
          await tx.performanceReview.upsert({
            where: { employeeId_reviewCycleId: { employeeId: empId, reviewCycleId: targetCycleId } },
            create: {
              employeeId: empId,
              reviewCycleId: targetCycleId,
              score: 0,
              kpiScore: 0,
              competencyScore: 80,
              kpiWeight: 70,
              competencyWeight: 30,
              finalGrade: null,
              status: 'PENDING',
              comments: 'Đang đánh giá...'
            },
            update: {}
          });
        }
      }

      return { eligibleIds, createdCount };
    });

    await createAuditLog({
      action: 'ASSIGN_KPI',
      tableName: 'KPI',
      recordId: txOut.eligibleIds[0],
      accountId: req.user?.accountId,
      details: `Gán KPI "${cleanDesc}" (Chỉ tiêu: ${parsedTarget} ${unit || '%'}, trọng số ${newWeight}%) cho ${txOut.eligibleIds.length} nhân viên.`
    });

    return res.status(201).json({
      message: `Đã gán KPI thành công cho ${txOut.eligibleIds.length} nhân sự!`,
      employeeCount: txOut.eligibleIds.length,
      createdCount: txOut.createdCount
    });
  } catch (error: any) {
    return res.status(400).json({ error: error.message || 'Lỗi khi gán KPI mới' });
  }
});

// Cập nhật tiến độ KPI (achieved) hoặc cấu hình (Chặn nhân viên sửa các trường ngoài achieved & evidenceUrl)
router.put('/kpi/:id', authenticateToken, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const { achieved, description, target, unit, weight, category, period, reviewCycleId, direction, maxScoreCap, minScoreFloor, evidenceUrl, status } = req.body;
    const adminUser = isAdminRole(req.user?.role);

    const existingKpi = await prisma.kPI.findUnique({
      where: { id },
      include: { reviewCycle: true }
    });
    if (!existingKpi) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu KPI.' });
    }

    if (existingKpi.reviewCycle && existingKpi.reviewCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Kỳ đánh giá này đã đóng, không thể chỉnh sửa KPI.' });
    }

    if (existingKpi.reviewCycleId) {
      const lockedReview = await prisma.performanceReview.findFirst({
        where: { employeeId: existingKpi.employeeId, reviewCycleId: existingKpi.reviewCycleId, status: 'COMPLETED' }
      });
      if (lockedReview) {
        return res.status(400).json({ error: 'Phiếu đánh giá kỳ này đã chốt (COMPLETED), không thể chỉnh sửa KPI.' });
      }
    }

    // Nếu không phải ADMIN: Chỉ được cập nhật tiến độ (achieved) và link minh chứng (evidenceUrl) cho KPI của chính mình
    if (!adminUser) {
      const selfEmpId = requireSelfEmployeeId(req, res);
      if (!selfEmpId) return;
      if (existingKpi.employeeId !== selfEmpId) {
        return res.status(403).json({ error: 'Bạn không có quyền cập nhật tiến độ KPI của người khác.' });
      }
      if (
        description !== undefined ||
        target !== undefined ||
        unit !== undefined ||
        weight !== undefined ||
        direction !== undefined ||
        maxScoreCap !== undefined ||
        minScoreFloor !== undefined ||
        category !== undefined ||
        period !== undefined ||
        reviewCycleId !== undefined ||
        status !== undefined
      ) {
        return res.status(403).json({ error: 'Nhân viên chỉ được phép cập nhật kết quả thực tế (achieved) và đường dẫn minh chứng.' });
      }
    }

    if (achieved !== undefined) {
      const nAch = Number(achieved);
      if (!Number.isFinite(nAch) || nAch < 0) {
        return res.status(400).json({ error: 'Kết quả đạt được phải là số >= 0.' });
      }
    }
    if (adminUser && target !== undefined) {
      const nTar = Number(target);
      if (!Number.isFinite(nTar) || nTar < 0) {
        return res.status(400).json({ error: 'Chỉ tiêu mục tiêu KPI phải là số >= 0.' });
      }
    }
    if (adminUser && weight !== undefined) {
      const nW = Number(weight);
      if (!Number.isFinite(nW) || nW <= 0 || nW > 100) {
        return res.status(400).json({ error: 'Trọng số KPI phải là số > 0 và <= 100%.' });
      }
    }

    const updatedKpi = await prisma.kPI.update({
      where: { id },
      data: {
        ...(achieved !== undefined && { achieved: Number(achieved) }),
        ...(evidenceUrl !== undefined && { evidenceUrl: String(evidenceUrl).trim() }),
        ...(adminUser && description !== undefined && { description: String(description).trim() }),
        ...(adminUser && target !== undefined && { target: Number(target) }),
        ...(adminUser && unit !== undefined && { unit }),
        ...(adminUser && weight !== undefined && { weight: Number(weight) }),
        ...(adminUser && direction !== undefined && { direction }),
        ...(adminUser && maxScoreCap !== undefined && { maxScoreCap: Number(maxScoreCap) }),
        ...(adminUser && minScoreFloor !== undefined && { minScoreFloor: Number(minScoreFloor) }),
        ...(adminUser && category !== undefined && { category }),
        ...(adminUser && period !== undefined && { period }),
        ...(adminUser && reviewCycleId !== undefined && { reviewCycleId }),
        ...(adminUser && status !== undefined && { status })
      }
    });

    await createAuditLog({
      action: 'UPDATE_KPI',
      tableName: 'KPI',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Cập nhật KPI "${updatedKpi.description}": đạt ${updatedKpi.achieved}/${updatedKpi.target} ${updatedKpi.unit || '%'}.`
    });

    return res.json(updatedKpi);
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi khi cập nhật KPI' });
  }
});

// Xóa KPI (Chỉ ADMIN)
router.delete('/kpi/:id', authenticateToken, managerOrHr, async (req: any, res: Response): Promise<any> => {
  try {
    const id = req.params.id as string;
    const existingKpi = await prisma.kPI.findUnique({
      where: { id },
      include: { reviewCycle: true }
    });
    if (!existingKpi) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu KPI để xóa.' });
    }

    if (existingKpi.reviewCycle && existingKpi.reviewCycle.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Kỳ đánh giá này đã đóng, không thể xóa KPI.' });
    }

    if (existingKpi.reviewCycleId) {
      const lockedReview = await prisma.performanceReview.findFirst({
        where: { employeeId: existingKpi.employeeId, reviewCycleId: existingKpi.reviewCycleId, status: 'COMPLETED' }
      });
      if (lockedReview) {
        return res.status(400).json({ error: 'Phiếu đánh giá kỳ này đã chốt (COMPLETED), không thể xóa chỉ tiêu KPI.' });
      }
    }

    await prisma.kPI.delete({ where: { id } });

    await createAuditLog({
      action: 'DELETE_KPI',
      tableName: 'KPI',
      recordId: id,
      accountId: req.user?.accountId,
      details: `Xóa KPI "${existingKpi.description}"`
    });

    return res.json({ message: 'Đã xóa KPI thành công' });
  } catch (error) {
    return res.status(400).json({ error: 'Lỗi khi xóa KPI' });
  }
});

export default router;
