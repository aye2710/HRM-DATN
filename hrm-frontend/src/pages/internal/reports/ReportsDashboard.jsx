import React, { useState, useEffect, useRef } from 'react';
import { 
  BarChart3, TrendingUp, Users, DollarSign, PieChart, Activity, 
  Download, RefreshCw, Building, Award, CheckCircle2, 
  AlertCircle, ShieldCheck, UserCheck, UserMinus, Briefcase, 
  FileSpreadsheet, ArrowUpRight, ArrowDownRight, Layers, Laptop,
  PackageCheck, Wrench, Clock, FileText, ChevronRight, CheckCircle,
  Calendar, AlertTriangle, Target, Zap
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { PageHeader } from '../../../components/common/PageHeader';
import { toISODateString } from '../../../utils/dateUtils';
import { sanitizeExcelCell } from '../../../utils/securityUtils';

export const ReportsDashboard = () => {
  const now = new Date();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('DEPT_QUOTA'); 
  // 'DEPT_QUOTA' | 'PAYROLL' | 'DEMOGRAPHICS' | 'ASSETS' | 'RECRUITMENT' | 'ATTENDANCE' | 'KPI'
  const [attendanceFilterMode, setAttendanceFilterMode] = useState('ALL'); // 'ALL' | 'MONTH'
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [payrollPeriodFilter, setPayrollPeriodFilter] = useState(''); // '' = tự động chọn kỳ chuẩn gần nhất | monthYear | 'ALL'
  const abortRef = useRef(null);

  const fetchReportData = async (
    mode = attendanceFilterMode,
    month = filterMonth,
    year = filterYear,
    payrollPeriod = payrollPeriodFilter
  ) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg('');
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const params = {
        ...(mode === 'MONTH' ? { month, year } : {}),
        ...(payrollPeriod ? { payrollPeriod } : {})
      };
      const res = await axios.get('/api/reports/overview', { headers, params, signal: controller.signal });
      setData(res.data);
    } catch (error) {
      if (axios.isCancel(error) || error.name === 'CanceledError' || error.code === 'ERR_CANCELED') {
        return;
      }
      console.error(error);
      const msg = error.response?.data?.error || 'Lỗi khi tải dữ liệu báo cáo';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchReportData(attendanceFilterMode, filterMonth, filterYear, payrollPeriodFilter);
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [attendanceFilterMode, filterMonth, filterYear, payrollPeriodFilter]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(amount) || 0);
  };

  const getContractTypeLabel = (type) => {
    switch (type) {
      case 'OFFICIAL_1Y': return 'Hợp đồng Xác định thời hạn (1 năm)';
      case 'INDEFINITE': return 'Hợp đồng Không xác định thời hạn';
      case 'OFFICIAL': return 'Hợp đồng Chính thức';
      case 'PROBATION': return 'Hợp đồng Thử việc';
      case 'INTERNSHIP': return 'Hợp đồng Thực tập';
      default: return type || 'Khác';
    }
  };

  // Xuất file Excel .xlsx nhiều sheet Báo cáo tổng hợp đa chiều chuẩn LLA
  const handleExportExcel = () => {
    if (!data) {
      toast.error('Chưa có dữ liệu báo cáo để xuất');
      return;
    }
    const {
      summary = {},
      departments = [],
      expiringContracts = [],
      genderStats = {},
      contractStats = [],
      hierarchyStats = [],
      payrollTrends = [],
      allPayrollPeriods,
      salaryBreakdown = {},
      assetStats = {},
      decisionStats = [],
      recruitmentStats = {},
      attendanceStats = {},
      kpiStats = {},
      seniorityStats = []
    } = data;
    const exportPayrollList = Array.isArray(allPayrollPeriods) && allPayrollPeriods.length > 0 ? allPayrollPeriods : payrollTrends;

    const wb = XLSX.utils.book_new();
    const safeAoaToSheet = (rows) =>
      XLSX.utils.aoa_to_sheet(rows.map((r) => (Array.isArray(r) ? r.map(sanitizeExcelCell) : r)));

    const overviewRows = [
      ['BÁO CÁO QUẢN TRỊ NHÂN SỰ TOÀN DIỆN (HR ANALYTICS & DSS)'],
      [`Ngày xuất báo cáo: ${new Date().toLocaleString('vi-VN')}`],
      [`Kỳ chấm công đang lọc: ${attendanceFilterMode === 'MONTH' ? `Tháng ${filterMonth}/${filterYear}` : 'Toàn bộ dữ liệu'}`],
      [],
      ['Chỉ số', 'Giá trị'],
      ['Tổng quy mô nhân sự', summary.totalEmployees || 0],
      ['Nhân sự đang hoạt động', summary.activeEmployees || 0],
      ['Nhân sự chính thức', summary.officialEmployees || 0],
      ['Nhân sự thử việc', summary.probationEmployees || 0],
      ['Thực tập sinh', summary.internshipEmployees || 0],
      ['Đang Onboarding', summary.onboardingEmployees || 0],
      ['Tỷ lệ biến động thôi việc (%)', summary.turnoverRate || 0],
      ['Kỳ lương đang xem', data.selectedPayrollPeriod?.name || summary.latestPayrollPeriod || 'Chưa có'],
      ['Tổng quỹ lương Gross kỳ đang xem', summary.latestGrossPayroll || 0],
      ['Tổng thực chi Net kỳ đang xem', summary.latestNetPayroll || 0],
      ['Tổng khấu trừ BHXH + BHYT + BHTN + Công đoàn + Tạm ứng', summary.latestDeductionPayroll || 0],
      ['Tổng giá trị tài sản phần cứng', summary.totalAssetValue || 0],
      ['Tỷ lệ đúng giờ chuyên cần (%)', attendanceStats.punctualityRate || 0]
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(overviewRows), '1_Tong_Quan');

    const deptRows = [
      ['Phòng ban', 'Mã PB', 'Định biên chỉ tiêu', 'Thực tế', 'Tỷ lệ lấp đầy (%)', 'Vị trí còn thiếu'],
      ...departments.map(d => [d.name, d.code || '', d.quota, d.actual, `${d.fillRate}%`, d.shortage])
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(deptRows), '2_Dinh_Bien');

    const payrollRows = [
      ['Kỳ lương', 'Số NS', 'Lương cơ bản', 'Lương theo công', 'Phụ cấp & Thưởng', 'Tổng Gross', 'BHXH (8%)', 'BHYT (1.5%)', 'BHTN (1%)', 'Tổng BH', 'Công ty thanh toán', 'Tạm ứng', 'Quỹ Công đoàn', 'Phạt đi muộn (ko trừ lương)', 'Thực chi Net', 'Trạng thái'],
      ...exportPayrollList.map(p => [
        p.name,
        p.employees,
        p.totalBase,
        p.totalSalaryByDays || 0,
        p.totalAllowancesAndBonus || 0,
        p.totalGross,
        p.totalBhxh || 0,
        p.totalBhyt || 0,
        p.totalBhtn || 0,
        p.totalInsurance || 0,
        p.totalCompanyPayout || 0,
        p.totalAdvance || 0,
        p.totalUnionFee || 0,
        p.totalLatePenalty || 0,
        p.totalNet,
        p.status === 'LOCKED' ? 'Đã khóa sổ' : 'Bản nháp'
      ]),
      [],
      [`BÓC TÁCH CHI TIẾT: ${(data.selectedPayrollPeriod?.name || 'KỲ LƯƠNG GẦN NHẤT').toUpperCase()}`],
      ['Khoản mục', 'Số tiền (VNĐ)'],
      ['Lương cơ bản hợp đồng', salaryBreakdown.baseSalary || 0],
      ['Lương theo ngày công thực tế', salaryBreakdown.salaryByDays || 0],
      ['Phụ cấp, CTP & Thưởng', salaryBreakdown.allowancesBonus || 0],
      ['Trích đóng BHXH (8%)', salaryBreakdown.bhxhDeduction || 0],
      ['Trích đóng BHYT (1.5%)', salaryBreakdown.bhytDeduction || 0],
      ['Trích đóng BHTN (1%)', salaryBreakdown.bhtnDeduction || 0],
      ['Tạm ứng lương', salaryBreakdown.advanceAmount || 0],
      ['Quỹ Công đoàn', salaryBreakdown.unionFee || 0],
      ['Phạt đi muộn + phạt khác (ko trừ vào lương)', salaryBreakdown.latePenaltyAmount || 0],
      ['Tổng Thực nhận (Net)', salaryBreakdown.netPayout || 0]
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(payrollRows), '3_Quy_Luong_LLA');

    const demoRows = [
      ['CƠ CẤU GIỚI TÍNH'],
      ['Giới tính', 'Số lượng'],
      ['Nam', genderStats.MALE || 0],
      ['Nữ', genderStats.FEMALE || 0],
      ['Khác', genderStats.OTHER || 0],
      [],
      ['CƠ CẤU HỢP ĐỒNG ĐANG HIỆU LỰC'],
      ['Loại hợp đồng', 'Số lượng'],
      ...contractStats.map(c => [getContractTypeLabel(c.type), c.count]),
      [],
      ['PHÂN BỐ THÂM NIÊN'],
      ['Nhóm thâm niên', 'Số lượng', 'Tỷ lệ (%)'],
      ...seniorityStats.map(s => [s.label, s.count, `${s.percent}%`]),
      [],
      ['CƠ CẤU CẤP BẬC'],
      ['Cấp bậc', 'Số lượng'],
      ...hierarchyStats.map(h => [h.label || h.level, h.count]),
      [],
      [`HỢP ĐỒNG SẮP HẾT HẠN (TRONG ${summary.contractExpiryWarnDays || 30} NGÀY)`],
      ['Mã NV', 'Họ tên', 'Phòng ban', 'Loại hợp đồng', 'Ngày hết hạn'],
      ...expiringContracts.map(c => [
        c.employeeCode,
        c.employeeName,
        c.departmentName,
        getContractTypeLabel(c.contractType),
        c.endDate ? toISODateString(c.endDate) : ''
      ])
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(demoRows), '4_Nhan_Khau_HD');

    const assetRows = [
      ['Phòng ban / Bộ phận', 'Số lượng thiết bị', 'Tổng giá trị (VNĐ)'],
      ...(assetStats.deptAllocation || []).map(d => [d.name, d.count, d.totalValue]),
      [],
      ['Chủng loại thiết bị', 'Tổng SL', 'Tổng giá trị (VNĐ)', 'Sẵn kho', 'Đang cấp phát', 'Bảo dưỡng'],
      ...(assetStats.categories || []).map(c => [
        getCategoryLabel(c.category),
        c.count,
        c.totalValue || 0,
        c.availableCount || 0,
        c.assignedCount || 0,
        c.maintenanceCount || 0
      ])
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(assetRows), '5_Tai_San');

    const recruitRows = [
      ['PHỄU TUYỂN DỤNG', 'Số lượng'],
      ['1. Tiếp nhận hồ sơ', recruitmentStats.funnel?.applied || 0],
      ['2. Đạt sơ loại CV', recruitmentStats.funnel?.screening || 0],
      ['3. Tham gia phỏng vấn', recruitmentStats.funnel?.interview || 0],
      ['4. Đề nghị Offer', recruitmentStats.funnel?.offered || 0],
      ['5. Tiếp nhận chính thức (Hired)', recruitmentStats.funnel?.hired || 0],
      ['Hồ sơ từ chối / không đạt', recruitmentStats.rejectedCandidates || 0],
      ['Tổng vòng phỏng vấn đã tạo', recruitmentStats.totalInterviews || 0],
      ['Tổng thư mời Offer / Đã nhận Offer', `${recruitmentStats.totalOffers || 0} / ${recruitmentStats.acceptedOffers || 0}`],
      [],
      ['QUYẾT ĐỊNH NHÂN SỰ', 'Số lượng'],
      ...decisionStats.map(d => [getDecisionLabel(d.type).label, d.count]),
      ['Đã duyệt / Chờ duyệt', `${data.decisionSummary?.approvedCount || 0} / ${data.decisionSummary?.pendingCount || 0}`],
      ['Tổng tiền thưởng đã duyệt (VNĐ)', data.decisionSummary?.totalApprovedRewardAmount || 0]
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(recruitRows), '6_Tuyen_Dung_QD');

    const attRows = [
      ['Chỉ số chuyên cần & nghỉ phép', 'Giá trị'],
      ['Tổng bản ghi chấm công', attendanceStats.totalRecords || 0],
      ['Tổng ngày công ghi nhận', attendanceStats.totalWorkingDaysRecorded || 0],
      ['Đúng giờ (Normal)', attendanceStats.normalCount || 0],
      ['Đi muộn (Late)', attendanceStats.lateCount || 0],
      ['Về sớm (Early Leave)', attendanceStats.earlyCount || 0],
      ['Vắng mặt (Absent)', attendanceStats.absentCount || 0],
      ['Nghỉ phép (On Leave)', attendanceStats.onLeaveCount || 0],
      ['Nghỉ lễ (Holiday)', attendanceStats.holidayCount || 0],
      ['Tỷ lệ đúng giờ trên lượt đi làm (%)', attendanceStats.punctualityRate ?? 0],
      ['Tổng giờ OT đã duyệt', attendanceStats.totalOtHours || 0],
      ['Đơn OT (Đã duyệt / Chờ / Từ chối)', `${attendanceStats.approvedOtRequests || 0} / ${attendanceStats.pendingOtRequests || 0} / ${attendanceStats.rejectedOtRequests || 0}`],
      ['Giải trình công (Đã duyệt / Chờ / Từ chối)', `${attendanceStats.approvedAdjustments || 0} / ${attendanceStats.pendingAdjustments || 0} / ${attendanceStats.rejectedAdjustments || 0}`],
      ['Nghỉ phép (Đã duyệt / Chờ / Từ chối)', `${attendanceStats.approvedLeaves || 0} / ${attendanceStats.pendingLeaves || 0} / ${attendanceStats.rejectedLeaves || 0}`],
      [`Quỹ phép năm ${attendanceStats.leaveBalanceYear || ''} (Đã dùng / Tổng cấp)`, `${attendanceStats.totalLeaveDaysUsed || 0} / ${attendanceStats.totalLeaveDaysGranted || 0} ngày`]
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(attRows), '7_Chuyen_Can');

    const kpiRows = [
      ['CHỈ SỐ HIỆU SUẤT KPI', 'Giá trị'],
      ['Tổng phiếu đánh giá', kpiStats.totalReviews || 0],
      ['Điểm trung bình toàn công ty', kpiStats.avgReviewScore || 0],
      ['Tỷ lệ hoàn thành đánh giá (%)', kpiStats.reviewCompletionRate || 0],
      ['Tỷ lệ hoàn thành chỉ tiêu KPI (%)', kpiStats.kpiCompletionRate || 0],
      ['Tỷ lệ đạt (Hạng A/B/C) (%)', kpiStats.kpiPassRate || 0],
      [],
      ['Xếp loại KPI', 'Số lượng nhân sự'],
      [`Hạng A (>= ${kpiStats.thresholds?.gradeAMin ?? 90} điểm)`, kpiStats.gradeA || 0],
      [`Hạng B (${kpiStats.thresholds?.gradeBMin ?? 75} đến < ${kpiStats.thresholds?.gradeAMin ?? 90} điểm)`, kpiStats.gradeB || 0],
      [`Hạng C (${kpiStats.thresholds?.gradeCMin ?? 60} đến < ${kpiStats.thresholds?.gradeBMin ?? 75} điểm)`, kpiStats.gradeC || 0],
      [`Hạng D (< ${kpiStats.thresholds?.gradeCMin ?? 60} điểm)`, kpiStats.gradeD || 0],
      [],
      ['HIỆU SUẤT THEO PHÒNG BAN', 'Số phiếu', 'Điểm TB', 'Số hạng A', 'Tỷ lệ đạt (%)'],
      ...(kpiStats.departmentKpis || []).map(d => [d.name, d.count, d.avgScore, d.gradeACount, `${d.passRate}%`])
    ];
    XLSX.utils.book_append_sheet(wb, safeAoaToSheet(kpiRows), '8_KPI');

    XLSX.writeFile(wb, `Bao_Cao_HR_Analytics_DSS_${toISODateString(new Date())}.xlsx`);
    toast.success('Đã xuất Báo Cáo Tổng Hợp (.xlsx) thành công!');
  };

  if (loading) {
    return (
      <div className="flex-col items-center justify-center p-16 text-muted">
        <RefreshCw size={36} className="animate-spin mb-3 text-primary" />
        <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>Đang tổng hợp dữ liệu báo cáo đa chiều...</h3>
        <p className="text-xs text-muted mt-1">Đang hợp nhất số liệu thời gian thực từ 7 phân hệ quản trị nhân sự</p>
      </div>
    );
  }

  if (errorMsg && !data) {
    return (
      <div className="flex-col items-center justify-center p-16 gap-3 text-center">
        <AlertCircle size={40} color="#EF4444" />
        <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>Không thể tải dữ liệu báo cáo</h3>
        <p className="text-xs text-muted" style={{ margin: 0 }}>{errorMsg}</p>
        <button
          onClick={() => fetchReportData(attendanceFilterMode, filterMonth, filterYear, payrollPeriodFilter)}
          className="btn btn-primary"
          style={{ height: 36 }}
        >
          <RefreshCw size={15} /> Thử tải lại
        </button>
      </div>
    );
  }

  const { 
    summary = {}, 
    departments = [], 
    genderStats = { MALE: 0, FEMALE: 0, OTHER: 0 }, 
    contractStats = [], 
    expiringContracts = [],
    seniorityStats = [],
    hierarchyStats = [],
    availablePayrollPeriods = [],
    selectedPayrollPeriod = null,
    payrollTrends = [],
    salaryBreakdown = {
      baseSalary: 0,
      salaryByDays: 0,
      allowancesBonus: 0,
      bhxhDeduction: 0,
      bhytDeduction: 0,
      bhtnDeduction: 0,
      insuranceDeduction: 0,
      companyPayout: 0,
      advanceAmount: 0,
      unionFee: 0,
      latePenaltyAmount: 0,
      deductions: 0,
      netPayout: 0
    },
    assetStats = { totalAssets: 0, availableAssets: 0, assignedAssets: 0, maintenanceAssets: 0, disposedOrLostAssets: 0, totalAssetValue: 0, availableValue: 0, assignedValue: 0, maintenanceValue: 0, utilizationRate: 0, categories: [], deptAllocation: [] },
    decisionStats = [],
    decisionSummary = { totalDecisions: 0, approvedCount: 0, pendingCount: 0, totalApprovedRewardAmount: 0 },
    recruitmentStats = { totalJobPostings: 0, openJobPostings: 0, openTargetHeadcount: 0, totalCandidates: 0, hiredCandidates: 0, rejectedCandidates: 0, totalInterviews: 0, totalOffers: 0, acceptedOffers: 0, conversionRate: 0, funnel: {} },
    attendanceStats = {
      totalRecords: 0,
      totalWorkingDaysRecorded: 0,
      punctualityRate: 0,
      normalCount: 0,
      lateCount: 0,
      earlyCount: 0,
      absentCount: 0,
      onLeaveCount: 0,
      totalOtHours: 0,
      pendingOtRequests: 0,
      approvedOtRequests: 0,
      rejectedOtRequests: 0,
      pendingAdjustments: 0,
      approvedAdjustments: 0,
      rejectedAdjustments: 0,
      approvedLeaves: 0,
      pendingLeaves: 0,
      rejectedLeaves: 0,
      paidLeaves: 0,
      unpaidLeaves: 0,
      leaveBalanceYear: now.getFullYear(),
      totalLeaveDaysGranted: 0,
      totalLeaveDaysUsed: 0
    },
    kpiStats = { totalReviews: 0, completedReviews: 0, pendingReviews: 0, avgReviewScore: 0, reviewCompletionRate: 0, kpiPassRate: 0, reviewCyclesCount: 0, gradeA: 0, gradeB: 0, gradeC: 0, gradeD: 0, totalKpis: 0, completedKpis: 0, kpiCompletionRate: 0, departmentKpis: [], topPerformers: [], thresholds: { gradeAMin: 90, gradeBMin: 75, gradeCMin: 60 } }
  } = data || {};

  // Tính toán chỉ số hỗ trợ (Largest Remainder để tổng tỷ lệ giới tính luôn = 100%)
  const rawGenderTotal = (genderStats.MALE || 0) + (genderStats.FEMALE || 0) + (genderStats.OTHER || 0);
  let malePercent = 0;
  let femalePercent = 0;
  let otherPercent = 0;
  if (rawGenderTotal > 0) {
    const exacts = [
      { key: 'MALE', val: ((genderStats.MALE || 0) / rawGenderTotal) * 100 },
      { key: 'FEMALE', val: ((genderStats.FEMALE || 0) / rawGenderTotal) * 100 },
      { key: 'OTHER', val: ((genderStats.OTHER || 0) / rawGenderTotal) * 100 }
    ].map(item => ({ ...item, floor: Math.floor(item.val), rem: item.val - Math.floor(item.val) }));
    let remaining = 100 - exacts.reduce((s, x) => s + x.floor, 0);
    const byRem = [...exacts].sort((a, b) => b.rem - a.rem);
    for (let i = 0; i < remaining; i += 1) {
      byRem[i % byRem.length].floor += 1;
    }
    malePercent = exacts.find(x => x.key === 'MALE').floor;
    femalePercent = exacts.find(x => x.key === 'FEMALE').floor;
    otherPercent = exacts.find(x => x.key === 'OTHER').floor;
  }

  const totalQuota = departments.reduce((sum, d) => sum + (d.quota || 0), 0);
  const totalActual = departments.reduce((sum, d) => sum + (d.actual || 0), 0);
  const overallFillRate = totalQuota > 0 ? Math.round((totalActual / totalQuota) * 100) : 0;
  const totalShortage = departments.reduce((sum, d) => sum + (d.shortage || 0), 0);

  const payrollDivisor = summary.latestPayrollEmployees > 0 ? summary.latestPayrollEmployees : (summary.activeEmployees || 0);
  const avgCostPerEmp = payrollDivisor > 0 ? Math.round((summary.latestGrossPayroll || 0) / payrollDivisor) : 0;
  const netRatio = summary.latestGrossPayroll > 0 ? Math.round((summary.latestNetPayroll / summary.latestGrossPayroll) * 100) : 0;
  const kpiThresholds = kpiStats.thresholds || { gradeAMin: 90, gradeBMin: 75, gradeCMin: 60 };

  const maxDeptChartVal = Math.max(...departments.map(d => Math.max(d.actual || 0, d.quota || 0)), 1);

  // Helper dịch loại quyết định đầy đủ theo DecisionType
  const getDecisionLabel = (type) => {
    switch (type) {
      case 'SALARY_ADJUSTMENT': return { label: 'Điều chỉnh lương', color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' };
      case 'PROMOTION': return { label: 'Bổ nhiệm / Thăng chức', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' };
      case 'REWARD': return { label: 'Khen thưởng', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' };
      case 'DISCIPLINE': return { label: 'Kỷ luật', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' };
      case 'TRANSFER': return { label: 'Điều chuyển công tác', color: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' };
      case 'TERMINATION': return { label: 'Chấm dứt hợp đồng', color: '#475569', bg: '#F8FAFC', border: '#CBD5E1' };
      case 'DEMOTION': return { label: 'Miễn nhiệm / Giáng chức', color: '#EA580C', bg: '#FFF7ED', border: '#FED7AA' };
      case 'RECRUITMENT': return { label: 'Tiếp nhận / Tuyển dụng', color: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD' };
      default: return { label: type || 'Khác', color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' };
    }
  };

  // Helper dịch danh mục tài sản đầy đủ theo AssetCategory
  const getCategoryLabel = (cat) => {
    switch (cat) {
      case 'DESKTOP': return 'Bộ máy tính để bàn (PC)';
      case 'LAPTOP': return 'Máy tính xách tay (Laptop)';
      case 'MONITOR': return 'Màn hình máy tính';
      case 'PHONE': return 'Điện thoại / Thiết bị di động';
      case 'ACCESS_CARD': return 'Thẻ ra vào / Thẻ từ';
      case 'OFFICE_EQUIPMENT': return 'Thiết bị văn phòng & Arm';
      case 'VEHICLE': return 'Phương tiện di chuyển';
      case 'NETWORK': return 'Thiết bị mạng & Server';
      case 'OTHER': return 'Thiết bị khác';
      default: return cat || 'Khác';
    }
  };

  // RENDER BỘ THẺ KPI THÔNG MINH LINH HOẠT THEO TỪNG TAB
  const renderDynamicKpiCards = () => {
    const cardContainerStyle = {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
      gap: '0.85rem'
    };

    const cardBaseStyle = {
      backgroundColor: '#FFFFFF',
      borderRadius: '0.75rem',
      border: '1px solid #E2E8F0',
      padding: '1rem 1.1rem',
      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      gap: '0.35rem',
      minHeight: '115px'
    };

    switch (activeTab) {
      case 'DEPT_QUOTA':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Quân Số Thực Tế</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.1 }}>{summary.activeEmployees || 0}</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                {summary.officialEmployees || 0} chính thức • {summary.probationEmployees || 0} thử việc • {summary.internshipEmployees || 0} thực tập
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Chỉ Tiêu Định Biên (Quota)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#F8FAFC', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.1 }}>{totalQuota}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Quy hoạch trên {departments.length} phòng ban</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Lệ Lấp Đầy Kế Hoạch</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShieldCheck size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#D97706', lineHeight: 1.1 }}>{overallFillRate}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Đã đạt {totalActual}/{totalQuota} vị trí</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Vị Trí Cần Bổ Sung</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEE2E2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserCheck size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.1 }}>{totalShortage}</div>
              <div style={{ fontSize: '0.72rem', color: '#EF4444', fontWeight: 600 }}>Cần tập trung tuyển dụng</div>
            </div>
          </div>
        );

      case 'PAYROLL':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Quỹ Lương Thực Chi (Net)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <DollarSign size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{formatCurrency(summary.latestNetPayroll)}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {summary.latestPayrollPeriodName ? `Kỳ: ${summary.latestPayrollPeriodName}` : 'Khoản thực chuyển khoản nhân viên'}
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tổng Quỹ Lương Gross</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <TrendingUp size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{formatCurrency(summary.latestGrossPayroll)}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Lương theo công + phụ cấp & thưởng</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Chi Phí Bình Quân / Người</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#F5F3FF', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Award size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#7C3AED', lineHeight: 1.1 }}>{formatCurrency(avgCostPerEmp)}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Tính trên {payrollDivisor} lượt phiếu lương</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Trọng Thực Chi (Net/Gross)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Activity size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#D97706', lineHeight: 1.1 }}>{netRatio}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {summary.latestGrossPayroll > 0 ? `BH, Công đoàn & Tạm ứng: ${Math.max(0, 100 - netRatio)}%` : 'Chưa có dữ liệu kỳ lương'}
              </div>
            </div>
          </div>
        );

      case 'DEMOGRAPHICS':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Lệ Giới Tính</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{malePercent}% Nam • {femalePercent}% Nữ</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {genderStats.MALE || 0} Nam • {genderStats.FEMALE || 0} Nữ{(genderStats.OTHER || 0) > 0 ? ` • ${genderStats.OTHER} Chưa cập nhật` : ''}
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Hợp Đồng Chính Thức</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{summary.officialEmployees || 0}</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>Tỷ lệ lao động dài hạn ổn định</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Lệ Thôi Việc (Turnover)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEE2E2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserMinus size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: summary.turnoverRate > 15 ? '#EF4444' : '#059669', lineHeight: 1.1 }}>{summary.turnoverRate || 0}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{summary.resignedEmployees || 0} nhân sự thôi việc</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Lực Lượng Nòng Cốt (1-3 Năm)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FAF5FF', color: '#9333EA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Award size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#9333EA', lineHeight: 1.1 }}>{seniorityStats[1]?.count || 0}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Chiếm {seniorityStats[1]?.percent || 0}% tổng quân số</div>
            </div>
          </div>
        );

      case 'ASSETS':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tổng Giá Trị Phần Cứng</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Laptop size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{formatCurrency(assetStats.totalAssetValue)}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Định giá tổng {assetStats.totalAssets} thiết bị</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Công Suất Cấp Phát</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle2 size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{assetStats.utilizationRate || 0}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {assetStats.assignedAssets} đang dùng • {formatCurrency(assetStats.assignedValue || 0)}
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Sẵn Sàng Trong Kho</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#3B82F6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PackageCheck size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#3B82F6', lineHeight: 1.1 }}>{assetStats.availableAssets}</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                Giá trị tồn kho: {formatCurrency(assetStats.availableValue || 0)}
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Đang Bảo Dưỡng / Hỏng</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEE2E2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Wrench size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.1 }}>{assetStats.maintenanceAssets}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Chờ sửa chữa & kiểm định</div>
            </div>
          </div>
        );

      case 'RECRUITMENT':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Vị Trí Đang Mở Tuyển</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Briefcase size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{recruitmentStats.openJobPostings}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                Cần tuyển {recruitmentStats.openTargetHeadcount || 0} vị trí ({recruitmentStats.totalJobPostings} chiến dịch)
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tổng Hồ Sơ Ứng Tuyển</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#F5F3FF', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#7C3AED', lineHeight: 1.1 }}>{recruitmentStats.totalCandidates}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {recruitmentStats.totalInterviews || 0} buổi PV • {recruitmentStats.totalOffers || 0} Offer
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Trúng Tuyển Chính Thức</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserCheck size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{recruitmentStats.hiredCandidates}</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                {recruitmentStats.acceptedOffers || 0} đã nhận Offer • {recruitmentStats.rejectedCandidates || 0} từ chối
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Lệ Chuyển Đổi Phễu</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ArrowUpRight size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#D97706', lineHeight: 1.1 }}>{recruitmentStats.conversionRate}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Hired / Tổng hồ sơ tiếp nhận</div>
            </div>
          </div>
        );

      case 'ATTENDANCE':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tỷ Lệ Đi Làm Đúng Giờ</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle2 size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{attendanceStats.punctualityRate ?? 0}%</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>
                {attendanceStats.totalRecords || 0} lượt chấm công • {attendanceStats.totalWorkingDaysRecorded || 0} công
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Tổng Giờ Tăng Ca (OT)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FAF5FF', color: '#9333EA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#9333EA', lineHeight: 1.1 }}>{attendanceStats.totalOtHours || 0}h</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Làm thêm giờ có phê duyệt</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Đơn Nghỉ Phép Đã Duyệt</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Calendar size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{attendanceStats.approvedLeaves || 0}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>{attendanceStats.paidLeaves || 0} có lương • {attendanceStats.unpaidLeaves || 0} không lương</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Đơn Chờ Phê Duyệt</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEF3C7', color: '#D97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertCircle size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#D97706', lineHeight: 1.1 }}>
                {(attendanceStats.pendingLeaves || 0) + (attendanceStats.pendingOtRequests || 0) + (attendanceStats.pendingAdjustments || 0)}
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {attendanceStats.pendingLeaves || 0} phép • {attendanceStats.pendingOtRequests || 0} OT • {attendanceStats.pendingAdjustments || 0} giải trình
              </div>
            </div>
          </div>
        );

      case 'KPI':
        return (
          <div style={cardContainerStyle}>
            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Xếp Loại Xuất Sắc (A)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Award size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#059669', lineHeight: 1.1 }}>{kpiStats.gradeA}</div>
              <div style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600 }}>Hoàn thành vượt mục tiêu công việc</div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Xếp Loại Khá & Tốt (B/C)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#2563EB', lineHeight: 1.1 }}>{kpiStats.gradeB + kpiStats.gradeC}</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                Tỷ lệ đạt (A/B/C): <strong>{kpiStats.kpiPassRate || 0}%</strong>
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Hoàn Thành Đánh Giá</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FAF5FF', color: '#7C3AED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Target size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#7C3AED', lineHeight: 1.1 }}>{kpiStats.reviewCompletionRate ?? 0}%</div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                {kpiStats.completedReviews || 0}/{kpiStats.totalReviews || 0} phiếu đã chấm • KPI: {kpiStats.kpiCompletionRate || 0}% • ĐTB: {kpiStats.avgReviewScore || 0}
              </div>
            </div>

            <div style={cardBaseStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Cần Cải Thiện (D)</span>
                <div style={{ width: 32, height: 32, borderRadius: '8px', backgroundColor: '#FEE2E2', color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={16} />
                </div>
              </div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.1 }}>{kpiStats.gradeD}</div>
              <div style={{ fontSize: '0.72rem', color: '#EF4444', fontWeight: 600 }}>Cần hỗ trợ & đào tạo thêm</div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex-col gap-5 animate-fade-in pb-12" style={{ padding: '0 0.5rem' }}>
      {/* 1. Header chuẩn đồng bộ + 7 Tab chuyển đổi góc nhìn */}
      <PageHeader
        icon={<BarChart3 size={20} />}
        title="Báo Cáo Tổng Hợp & Phân Tích (HR Analytics & DSS)"
        badge="Live Data"
        subtitle="Hệ thống hỗ trợ ra quyết định (DSS) — Hợp nhất số liệu đa chiều từ Định biên, Quỹ lương, Lao động, Trang thiết bị, Tuyển dụng, Chuyên cần và KPI"
        actions={
          <>
            <button onClick={() => fetchReportData(attendanceFilterMode, filterMonth, filterYear, payrollPeriodFilter)} className="btn btn-outline flex items-center gap-1.5" style={{ height: 36 }}>
              <RefreshCw size={15} />
              <span>Làm mới</span>
            </button>
            <button onClick={handleExportExcel} className="btn btn-primary flex items-center gap-1.5" style={{ height: 36 }}>
              <FileSpreadsheet size={15} />
              <span>Xuất Báo Cáo Excel (.xlsx)</span>
            </button>
          </>
        }
      >
        {/* 7 Tab Chuyển Đổi Góc Nhìn Quản Trị Toàn Diện */}
        <div className="flex items-center gap-2 pt-2 overflow-x-auto resp-tabs-scroll" style={{ borderTop: '1px solid #F1F5F9' }}>
          <button 
            onClick={() => setActiveTab('DEPT_QUOTA')}
            className={`btn ${activeTab === 'DEPT_QUOTA' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Building size={15} /> 1. Định Biên & Phòng Ban
          </button>
          <button 
            onClick={() => setActiveTab('PAYROLL')}
            className={`btn ${activeTab === 'PAYROLL' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <DollarSign size={15} /> 2. Quỹ Lương & Chi Phí
          </button>
          <button 
            onClick={() => setActiveTab('DEMOGRAPHICS')}
            className={`btn ${activeTab === 'DEMOGRAPHICS' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Users size={15} /> 3. Nhân Khẩu & Cơ Cấu
          </button>
          <button 
            onClick={() => setActiveTab('ASSETS')}
            className={`btn ${activeTab === 'ASSETS' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Laptop size={15} /> 4. Tài Sản & Thiết Bị
          </button>
          <button 
            onClick={() => setActiveTab('RECRUITMENT')}
            className={`btn ${activeTab === 'RECRUITMENT' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Briefcase size={15} /> 5. Tuyển Dụng & Quyết Định
          </button>
          <button 
            onClick={() => setActiveTab('ATTENDANCE')}
            className={`btn ${activeTab === 'ATTENDANCE' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Clock size={15} /> 6. Chuyên Cần & Nghỉ Phép
          </button>
          <button 
            onClick={() => setActiveTab('KPI')}
            className={`btn ${activeTab === 'KPI' ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.85rem', height: 34, borderRadius: '8px', whiteSpace: 'nowrap' }}
          >
            <Award size={15} /> 7. Hiệu Suất & Đánh Giá KPI
          </button>
        </div>
      </PageHeader>

      {/* 2. BỘ 4 THẺ KPI ĐIỀU HÀNH THÔNG MINH (TỰ ĐỔI LINH HOẠT THEO TỪNG TAB) */}
      {renderDynamicKpiCards()}

      {/* 3. NỘI DUNG CHI TIẾT TỪNG PHÂN HỆ PHÂN TÍCH */}

      {/* TAB 1: ĐỊNH BIÊN & CƠ CẤU PHÒNG BAN */}
      {activeTab === 'DEPT_QUOTA' && (
        <div className="flex-col gap-6">
          {/* Biểu Đồ Cột Trực Quan: Định Biên vs Thực Tế */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Biểu Đồ So Sánh Nhân Sự Thực Tế vs Định Biên Chỉ Tiêu
                </h3>
                <p className="text-xs text-muted mt-0.5">So sánh quân số thực tế (cột xanh) và khung định biên quy hoạch (khung nét đứt) giữa các phòng ban</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5">
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: 'var(--primary)', display: 'inline-block' }} />
                  Thực tế đang làm
                </span>
                <span className="flex items-center gap-1.5">
                  <span style={{ width: 12, height: 12, borderRadius: 3, background: 'rgba(255, 255, 255, 0.1)', border: '1px dashed #94a3b8', display: 'inline-block' }} />
                  Định biên chỉ tiêu
                </span>
              </div>
            </div>

            <div className="flex items-end gap-3 pt-6 pb-2" style={{ height: '240px', overflowX: 'auto', borderBottom: '1px solid var(--border)' }}>
              {departments.map((dept, i) => {
                const heightPercent = (dept.actual || 0) > 0 ? Math.max(15, Math.round((dept.actual / maxDeptChartVal) * 100)) : 0;
                const isOver = dept.actual > dept.quota;
                const isFull = dept.actual === dept.quota;

                return (
                  <div key={dept.id || i} className="flex-col items-center gap-2" style={{ flex: '1 0 75px', minWidth: '75px' }}>
                    <div className="flex-col items-center gap-0.5">
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: isOver ? 'var(--error)' : isFull ? 'var(--success)' : 'var(--primary)' }}>
                        {dept.actual}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>/{dept.quota}</span>
                    </div>

                    <div style={{ position: 'relative', width: '38px', height: '140px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
                      <div 
                        style={{ 
                          position: 'absolute',
                          bottom: 0,
                          width: '100%',
                          height: `${(dept.quota || 0) > 0 ? Math.min(100, Math.round((dept.quota / maxDeptChartVal) * 100)) : 0}%`,
                          backgroundColor: 'rgba(255, 255, 255, 0.05)',
                          border: '1px dashed rgba(148, 163, 184, 0.4)',
                          borderRadius: '6px'
                        }}
                      />
                      <div 
                        style={{ 
                          width: '28px', 
                          height: `${heightPercent}%`, 
                          background: isOver 
                            ? 'linear-gradient(180deg, #ef4444 0%, rgba(239, 68, 68, 0.5) 100%)' 
                            : isFull 
                              ? 'linear-gradient(180deg, #10b981 0%, rgba(16, 185, 129, 0.5) 100%)'
                              : 'linear-gradient(180deg, var(--primary) 0%, rgba(99, 102, 241, 0.4) 100%)',
                          borderRadius: '6px 6px 2px 2px',
                          zIndex: 1,
                          transition: 'height 0.4s ease'
                        }} 
                      />
                    </div>

                    <span 
                      className="text-xs text-muted text-center" 
                      style={{ maxWidth: '75px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.72rem' }}
                      title={dept.name}
                    >
                      {dept.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bảng Chi Tiết Định Biên */}
          <div className="card glass flex-col gap-0" style={{ padding: 0, borderRadius: '16px', overflow: 'hidden' }}>
            <div className="p-4 flex justify-between items-center" style={{ borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Bảng Theo Dõi Định Biên Nhân Sự (Headcount Quota vs Actual)
                </h3>
                <p className="text-xs text-muted mt-0.5">Kiểm soát lấp đầy định biên để phục vụ kế hoạch điều chuyển và tuyển dụng kịp thời</p>
              </div>
            </div>

            <div className="table-container" style={{ margin: 0, borderRadius: 0 }}>
              <table>
                <thead>
                  <tr style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                    <th>PHÒNG BAN</th>
                    <th className="text-center">MÃ PB</th>
                    <th className="text-center">ĐỊNH BIÊN (QUOTA)</th>
                    <th className="text-center">THỰC TẾ (ACTUAL)</th>
                    <th style={{ width: '220px' }}>TỶ LỆ LẤP ĐẦY</th>
                    <th className="text-center">TÌNH TRẠNG</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map(dept => {
                    const isOver = dept.actual > dept.quota;
                    const isFull = dept.actual === dept.quota;
                    return (
                      <tr key={dept.id}>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 rounded-lg" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
                              <Building size={16} color="var(--primary)" />
                            </div>
                            <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{dept.name}</span>
                          </div>
                        </td>
                        <td className="text-center"><span className="badge badge-outline">{dept.code || 'PB'}</span></td>
                        <td className="text-center font-bold text-muted">{dept.quota} nhân sự</td>
                        <td className="text-center font-bold" style={{ color: 'var(--text-main)' }}>{dept.actual} nhân sự</td>
                        <td>
                          <div className="flex-col gap-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span>{dept.fillRate}%</span>
                              <span className="text-muted">{dept.actual}/{dept.quota}</span>
                            </div>
                            <div style={{ width: '100%', height: 7, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                              <div 
                                style={{ 
                                  width: `${Math.min(100, dept.fillRate)}%`, 
                                  height: '100%', 
                                  backgroundColor: isOver ? 'var(--error)' : isFull ? 'var(--success)' : 'var(--primary)',
                                  borderRadius: 3
                                }} 
                              />
                            </div>
                          </div>
                        </td>
                        <td className="text-center">
                          {isOver ? (
                            <span className="badge badge-danger font-bold">Vượt định biên (+{dept.actual - dept.quota})</span>
                          ) : isFull ? (
                            <span className="badge badge-success font-bold">Đủ định biên</span>
                          ) : (
                            <span className="badge badge-info font-bold">Còn trống {dept.quota - dept.actual} vị trí</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          {/* Bảng Hợp đồng sắp hết hạn (theo tham số CONTRACT_EXPIRY_WARN_DAYS) */}
          {expiringContracts.length > 0 && (
            <div className="card glass flex-col gap-0" style={{ padding: 0, borderRadius: '16px', overflow: 'hidden', border: '1px solid #FDE68A' }}>
              <div className="p-4 flex justify-between items-center resp-wrap" style={{ borderBottom: '1px solid #FDE68A', backgroundColor: '#FFFBEB' }}>
                <div className="flex items-center gap-2">
                  <AlertCircle size={18} color="#D97706" />
                  <h3 style={{ fontSize: '1.02rem', fontWeight: 700, margin: 0, color: '#92400E' }}>
                    Cảnh Báo Hợp Đồng Sắp Hết Hạn Trong {summary.contractExpiryWarnDays || 30} Ngày ({expiringContracts.length})
                  </h3>
                </div>
                {summary.totalOnboardingTasks > 0 && (
                  <span className="badge badge-info font-semibold">
                    Onboarding: {summary.completedOnboardingTasks || 0}/{summary.totalOnboardingTasks} đầu việc
                  </span>
                )}
              </div>
              <div className="table-container" style={{ margin: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>MÃ NV</th>
                      <th>NHÂN SỰ</th>
                      <th>PHÒNG BAN</th>
                      <th>LOẠI HỢP ĐỒNG</th>
                      <th className="text-center">NGÀY HẾT HẠN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expiringContracts.map(c => (
                      <tr key={c.id}>
                        <td><span className="badge badge-outline">{c.employeeCode}</span></td>
                        <td className="font-semibold">{c.employeeName}</td>
                        <td>{c.departmentName || '—'}</td>
                        <td>{getContractTypeLabel(c.contractType)}</td>
                        <td className="text-center font-bold" style={{ color: '#D97706' }}>
                          {c.endDate ? toISODateString(c.endDate).split('-').reverse().join('/') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUỸ LƯƠNG & BIẾN ĐỘNG THU NHẬP */}
      {activeTab === 'PAYROLL' && (
        <div className="flex-col gap-6">
          {/* Thanh chọn Kỳ báo cáo Quỹ lương */}
          <div className="card glass p-4 flex items-center justify-between flex-wrap gap-3" style={{ borderRadius: '14px' }}>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Calendar size={16} color="var(--primary)" />
              <span className="text-sm font-semibold">Kỳ báo cáo Quỹ lương:</span>
              {selectedPayrollPeriod ? (
                <>
                  <span className="font-bold text-sm" style={{ color: 'var(--primary)' }}>
                    {selectedPayrollPeriod.name}
                  </span>
                  {selectedPayrollPeriod.status === 'LOCKED' ? (
                    <span className="badge badge-danger font-bold">Đã khóa sổ</span>
                  ) : selectedPayrollPeriod.status === 'ALL' ? (
                    <span className="badge badge-info font-bold">Lũy kế nhiều kỳ</span>
                  ) : (
                    <span className="badge badge-warning font-bold">Bản nháp</span>
                  )}
                  <span className="text-xs text-muted">({selectedPayrollPeriod.employees} lượt phiếu lương)</span>
                  {!selectedPayrollPeriod.isCumulative && salaryBreakdown.salaryByDays === 0 && selectedPayrollPeriod.employees > 0 && (
                    <span className="badge badge-warning" style={{ fontSize: '0.72rem' }}>
                      Kỳ này chưa có ngày công thực tế (Lương theo công = 0 đ)
                    </span>
                  )}
                </>
              ) : (
                <span className="text-xs text-muted">Chưa có kỳ lương nào</span>
              )}
            </div>

            {availablePayrollPeriods.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap resp-full">
                <select
                  className="form-input resp-select-safe"
                  style={{ minWidth: 260, height: 34, padding: '0 10px', fontSize: '0.85rem' }}
                  value={payrollPeriodFilter || selectedPayrollPeriod?.monthYear || ''}
                  onChange={e => setPayrollPeriodFilter(e.target.value)}
                >
                  {availablePayrollPeriods.map(p => (
                    <option key={p.id} value={p.monthYear}>
                      {p.name} — {p.status === 'LOCKED' ? 'Đã khóa sổ' : 'Bản nháp'} ({p.employees} NS{!p.hasWorkData ? ' • chưa có công' : ''})
                    </option>
                  ))}
                  <option value="ALL">Tổng hợp tất cả các kỳ (Lũy kế)</option>
                </select>
                {payrollPeriodFilter && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ height: 34, fontSize: '0.82rem' }}
                    onClick={() => setPayrollPeriodFilter('')}
                  >
                    Mặc định
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bóc Tách Thành Phần Quỹ Lương Doanh Nghiệp chuẩn LLA */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div className="card glass p-4 flex-col gap-1" style={{ borderLeft: '4px solid #2563EB' }}>
              <span className="text-xs text-muted uppercase font-semibold">Lương Cơ Bản Hợp Đồng</span>
              <div className="money-text font-bold text-xl" style={{ color: '#2563EB' }}>
                {formatCurrency(salaryBreakdown.baseSalary)}
              </div>
              <span className="text-xs text-muted">Lương theo ngày công: {formatCurrency(salaryBreakdown.salaryByDays)}</span>
            </div>

            <div className="card glass p-4 flex-col gap-1" style={{ borderLeft: '4px solid #10B981' }}>
              <span className="text-xs text-muted uppercase font-semibold">Phụ Cấp, CTP & Thưởng</span>
              <div className="money-text font-bold text-xl" style={{ color: '#10B981' }}>
                {formatCurrency(salaryBreakdown.allowancesBonus)}
              </div>
              <span className="text-xs text-muted">Điện thoại, xăng xe, ăn trưa, CTP, OT & thưởng</span>
            </div>

            <div className="card glass p-4 flex-col gap-1" style={{ borderLeft: '4px solid #EF4444' }}>
              <span className="text-xs text-muted uppercase font-semibold">Trích Nộp Bảo Hiểm (3 Quỹ)</span>
              <div className="money-text font-bold text-xl" style={{ color: '#EF4444' }}>
                {formatCurrency(salaryBreakdown.insuranceDeduction)}
              </div>
              <span className="text-xs text-muted">
                BHXH: {formatCurrency(salaryBreakdown.bhxhDeduction)} • BHYT: {formatCurrency(salaryBreakdown.bhytDeduction)} • BHTN: {formatCurrency(salaryBreakdown.bhtnDeduction)}
              </span>
            </div>

            <div className="card glass p-4 flex-col gap-1" style={{ borderLeft: '4px solid #F59E0B' }}>
              <span className="text-xs text-muted uppercase font-semibold">Công Đoàn & Tạm Ứng (Ghi nhận Cột O)</span>
              <div className="money-text font-bold text-xl" style={{ color: '#D97706' }}>
                {formatCurrency((salaryBreakdown.unionFee || 0) + (salaryBreakdown.advanceAmount || 0))}
              </div>
              <span className="text-xs text-muted">
                Công đoàn: {formatCurrency(salaryBreakdown.unionFee)} • Ứng: {formatCurrency(salaryBreakdown.advanceAmount)} • Cột O (ko trừ): {formatCurrency(salaryBreakdown.latePenaltyAmount)}
              </span>
            </div>
          </div>

          {/* Biểu Đồ Sóng Xu Hướng Quỹ Lương 6 Tháng */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Xu Hướng Biến Động Quỹ Lương Qua Các Kỳ (6 Tháng Gần Nhất)
                </h3>
                <p className="text-xs text-muted mt-0.5">Biểu đồ so sánh dòng tiền: Tổng Gross vs Thực chi Net (sau BHXH/BHYT/BHTN, Tạm ứng & Quỹ Công đoàn)</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5"><span style={{ width: 12, height: 12, borderRadius: 2, background: '#2563EB' }} /> Tổng Gross</span>
                <span className="flex items-center gap-1.5"><span style={{ width: 12, height: 12, borderRadius: 2, background: '#10B981' }} /> Thực chi Net</span>
              </div>
            </div>

            {/* SVG Trend Wave Chart */}
            {payrollTrends.length > 0 && (
              <div className="resp-chart-scroll">
                <div className="resp-chart-inner" style={{ height: '220px', width: '100%', position: 'relative', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', padding: '1rem 0' }}>
                  {payrollTrends.map((p, idx) => {
                    const maxGross = Math.max(...payrollTrends.map(x => x.totalGross), 1);
                    const grossHeight = (p.totalGross || 0) > 0 ? Math.max(16, Math.round((p.totalGross / maxGross) * 160)) : 0;
                    const netHeight = (p.totalNet || 0) > 0 ? Math.max(12, Math.round((p.totalNet / maxGross) * 160)) : 0;

                    return (
                      <div key={idx} className="flex-col items-center gap-2" style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                        <div className="flex items-end gap-2" style={{ height: '160px' }}>
                          <div style={{ width: 28, height: `${grossHeight}px`, background: 'linear-gradient(180deg, #3B82F6 0%, rgba(59,130,246,0.3) 100%)', borderRadius: '4px 4px 0 0' }} title={`Gross: ${formatCurrency(p.totalGross)}`} />
                          <div style={{ width: 28, height: `${netHeight}px`, background: 'linear-gradient(180deg, #10B981 0%, rgba(16,185,129,0.3) 100%)', borderRadius: '4px 4px 0 0' }} title={`Net: ${formatCurrency(p.totalNet)}`} />
                        </div>
                        <span className="text-xs text-muted font-semibold">{p.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="table-container" style={{ margin: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>KỲ LƯƠNG</th>
                    <th className="text-center">SỐ NHÂN SỰ</th>
                    <th className="text-right">LƯƠNG CƠ BẢN</th>
                    <th className="text-right">TỔNG GROSS</th>
                    <th className="text-right">TRỪ BH (3 QUỸ)</th>
                    <th className="text-right">QUỸ CÔNG ĐOÀN</th>
                    <th className="text-right" style={{ backgroundColor: 'rgba(16, 185, 129, 0.08)' }}>THỰC CHI (NET)</th>
                    <th className="text-center">TRẠNG THÁI</th>
                  </tr>
                </thead>
                <tbody>
                  {payrollTrends.map(p => (
                    <tr key={p.id}>
                      <td><span style={{ fontWeight: 700, color: 'var(--text-main)' }}>{p.name}</span></td>
                      <td className="text-center font-semibold">{p.employees} nhân sự</td>
                      <td className="text-right money-text">{formatCurrency(p.totalBase)}</td>
                      <td className="text-right money-text font-semibold">{formatCurrency(p.totalGross)}</td>
                      <td className="text-right money-text" style={{ color: '#EF4444' }}>{formatCurrency(p.totalInsurance || 0)}</td>
                      <td className="text-right money-text" style={{ color: '#D97706' }}>{formatCurrency(p.totalUnionFee || 0)}</td>
                      <td className="text-right money-text font-bold" style={{ color: 'var(--success)', fontSize: '1.05rem', backgroundColor: 'rgba(16, 185, 129, 0.05)' }}>
                        {formatCurrency(p.totalNet)}
                      </td>
                      <td className="text-center">
                        {p.status === 'LOCKED' ? (
                          <span className="badge badge-danger font-bold">Đã khóa sổ</span>
                        ) : (
                          <span className="badge badge-warning font-bold">Bản nháp</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CƠ CẤU LAO ĐỘNG & NHÂN KHẨU HỌC */}
      {activeTab === 'DEMOGRAPHICS' && (
        <div className="flex-col gap-5">
          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            {/* Card: Giới Tính (SVG Donut Chart) */}
            <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
              <div className="flex justify-between items-start gap-2 resp-wrap">
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                    Cơ Cấu Giới Tính Nhân Sự
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Phân bố giới tính trên {summary.activeEmployees || 0} nhân sự đang hoạt động
                  </p>
                </div>
                <span className="badge badge-info font-semibold">{summary.activeEmployees || 0} NS</span>
              </div>

              <div className="flex items-center gap-6 flex-wrap" style={{ paddingTop: '0.25rem' }}>
                {/* SVG Donut Ring */}
                <div style={{ position: 'relative', width: 136, height: 136, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg width="136" height="136" viewBox="0 0 42 42">
                    <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#E2E8F0" strokeWidth="6" />
                    {otherPercent > 0 && (
                      <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#94A3B8" strokeWidth="6"
                        strokeDasharray={`${otherPercent} ${100 - otherPercent}`} strokeDashoffset={`${25 - malePercent - femalePercent}`} />
                    )}
                    <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#2563EB" strokeWidth="6"
                      strokeDasharray={`${malePercent} ${100 - malePercent}`} strokeDashoffset="25" />
                    <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#EC4899" strokeWidth="6"
                      strokeDasharray={`${femalePercent} ${100 - femalePercent}`} strokeDashoffset={`${25 - malePercent}`} />
                  </svg>
                  <div style={{ position: 'absolute', textAlign: 'center' }}>
                    <span style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>{summary.activeEmployees || 0}</span>
                    <span style={{ display: 'block', fontSize: '0.68rem', color: '#64748B' }}>Nhân sự</span>
                  </div>
                </div>

                {/* Legend chi tiết kèm thanh tỷ lệ */}
                <div className="flex-col gap-2.5" style={{ flex: 1, minWidth: 180 }}>
                  {[
                    { label: 'Nam', count: genderStats.MALE || 0, pct: malePercent, color: '#2563EB' },
                    { label: 'Nữ', count: genderStats.FEMALE || 0, pct: femalePercent, color: '#EC4899' },
                    ...((genderStats.OTHER || 0) > 0
                      ? [{ label: 'Chưa cập nhật / Khác', count: genderStats.OTHER || 0, pct: otherPercent, color: '#94A3B8' }]
                      : [])
                  ].map((g, idx) => (
                    <div key={idx} className="flex-col gap-1 p-2 rounded-lg" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-2">
                          <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: g.color, display: 'inline-block' }} />
                          {g.label}
                        </span>
                        <span><strong>{g.count}</strong> ({g.pct}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 6, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${g.pct}%`, height: '100%', backgroundColor: g.color, borderRadius: 4 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Card: Thâm Niên Công Tác */}
            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Phân Bố Thâm Niên Công Tác
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Độ gắn bó của nhân viên và cơ cấu thâm niên cống hiến
                </p>
              </div>

              <div className="flex-col gap-2.5 pt-1">
                {seniorityStats.map((s, i) => {
                  const barColor = i === 0 ? '#3B82F6' : i === 1 ? '#10B981' : '#8B5CF6';
                  return (
                    <div key={i} className="flex-col gap-1.5 p-3 rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div className="flex justify-between items-center text-xs font-semibold resp-wrap">
                        <span style={{ color: '#0F172A' }}>{s.label}</span>
                        <span className="badge badge-primary font-bold">{s.count} người ({s.percent}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 8, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${s.percent}%`, height: '100%', backgroundColor: barColor, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Cơ cấu Hợp đồng & Cấp bậc */}
          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            {(() => {
              const totalContracts = contractStats.reduce((sum, c) => sum + (c.count || 0), 0);
              const contractColors = ['#2563EB', '#10B981', '#F59E0B', '#8B5CF6'];
              return (
                <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
                  <div className="flex justify-between items-start gap-2 resp-wrap">
                    <div>
                      <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                        Cơ Cấu Hợp Đồng Lao Động
                      </h3>
                      <p className="text-xs text-muted mt-0.5">Hợp đồng đang có hiệu lực theo loại hình ký kết</p>
                    </div>
                    <span className="badge badge-primary font-bold">{totalContracts} Hợp đồng</span>
                  </div>

                  <div className="flex-col gap-2.5 pt-1">
                    {contractStats.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px dashed #CBD5E1' }}>
                        Chưa có hợp đồng đang hiệu lực
                      </div>
                    ) : (
                      contractStats.map((c, i) => {
                        const pct = totalContracts > 0 ? Math.round((c.count / totalContracts) * 100) : 0;
                        const barColor = contractColors[i % contractColors.length];
                        return (
                          <div key={i} className="flex-col gap-1.5 p-3 rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                            <div className="flex justify-between items-center gap-2 resp-wrap">
                              <span className="text-sm font-semibold" style={{ color: '#0F172A' }}>{getContractTypeLabel(c.type)}</span>
                              <span className="badge badge-primary font-bold">{c.count} HĐ ({pct}%)</span>
                            </div>
                            <div style={{ width: '100%', height: 7, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{ width: `${pct}%`, height: '100%', backgroundColor: barColor, borderRadius: 4 }} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Tóm tắt trạng thái nhân sự bổ sung để cân đối khối hợp đồng */}
                  <div className="pt-2" style={{ borderTop: '1px solid #E2E8F0' }}>
                    <div className="text-xs font-semibold text-muted mb-2">Phân bổ trạng thái làm việc hiện tại</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '0.5rem' }}>
                      <div className="p-2 rounded-lg text-center" style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0' }}>
                        <div className="text-base font-extrabold" style={{ color: '#059669' }}>{summary.officialEmployees || 0}</div>
                        <div className="text-xs font-semibold" style={{ color: '#065F46' }}>Chính thức</div>
                      </div>
                      <div className="p-2 rounded-lg text-center" style={{ backgroundColor: '#FEF3C7', border: '1px solid #FDE68A' }}>
                        <div className="text-base font-extrabold" style={{ color: '#D97706' }}>{summary.probationEmployees || 0}</div>
                        <div className="text-xs font-semibold" style={{ color: '#92400E' }}>Thử việc</div>
                      </div>
                      <div className="p-2 rounded-lg text-center" style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                        <div className="text-base font-extrabold" style={{ color: '#2563EB' }}>{summary.internshipEmployees || 0}</div>
                        <div className="text-xs font-semibold" style={{ color: '#1E40AF' }}>Thực tập</div>
                      </div>
                      <div className="p-2 rounded-lg text-center" style={{ backgroundColor: '#F1F5F9', border: '1px solid #CBD5E1' }}>
                        <div className="text-base font-extrabold" style={{ color: '#475569' }}>{summary.resignedEmployees || 0}</div>
                        <div className="text-xs font-semibold" style={{ color: '#334155' }}>Đã nghỉ việc</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div className="flex justify-between items-start gap-2 resp-wrap">
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                    Cơ Cấu Cấp Bậc Nhân Sự (Hierarchy)
                  </h3>
                  <p className="text-xs text-muted mt-0.5">Phân tầng quản trị theo chức danh công việc</p>
                </div>
                <span className="badge badge-info font-bold">{summary.activeEmployees || 0} nhân sự</span>
              </div>
              <div className="flex-col gap-2.5 pt-1">
                {hierarchyStats.map((h, i) => {
                  const pct = h.percent ?? (summary.activeEmployees > 0 ? Math.round((h.count / summary.activeEmployees) * 100) : 0);
                  const levelColors = ['#7C3AED', '#2563EB', '#0EA5E9', '#10B981'];
                  const barColor = levelColors[i % levelColors.length];
                  return (
                    <div key={i} className="flex-col gap-1.5 p-3 rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div className="flex justify-between items-center gap-2 resp-wrap">
                        <span className="text-sm font-semibold" style={{ color: '#0F172A' }}>{h.label || h.level}</span>
                        <span className="badge badge-info font-bold">{h.count} nhân sự ({pct}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 7, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: barColor, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TÀI SẢN & ĐẦU TƯ TRANG THIẾT BỊ PHẦN CỨNG */}
      {activeTab === 'ASSETS' && (
        <div className="flex-col gap-5">
          {/* Hàng 1: Phân bổ theo phòng ban + Cơ cấu giá trị theo Trạng thái */}
          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
              <div className="flex justify-between items-start gap-2 resp-wrap">
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                    Phân Bổ Giá Trị Tài Sản Theo Phòng Ban
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Giá trị thiết bị đang giao cho từng phòng ban quản lý
                  </p>
                </div>
                <span className="badge badge-info font-bold">{assetStats.assignedAssets || 0} đang cấp</span>
              </div>

              <div className="table-container" style={{ margin: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>PHÒNG BAN / BỘ PHẬN</th>
                      <th className="text-center">SỐ LƯỢNG</th>
                      <th className="text-right">GIÁ TRỊ ĐẦU TƯ</th>
                      <th className="text-right">TỶ TRỌNG</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(assetStats.deptAllocation || []).length === 0 ? (
                      <tr><td colSpan="4" className="text-center py-6 text-muted">Chưa có thiết bị nào được bàn giao cho phòng ban</td></tr>
                    ) : (
                      (assetStats.deptAllocation || []).map((d, i) => {
                        const share = assetStats.totalAssetValue > 0 ? Math.round((d.totalValue / assetStats.totalAssetValue) * 100) : 0;
                        return (
                          <tr key={i}>
                            <td><strong>{d.name}</strong></td>
                            <td className="text-center font-semibold">{d.count} thiết bị</td>
                            <td className="text-right money-text font-bold" style={{ color: 'var(--primary)' }}>{formatCurrency(d.totalValue)}</td>
                            <td className="text-right"><span className="badge badge-info">{share}%</span></td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cơ cấu vốn phần cứng theo trạng thái sử dụng */}
            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div className="flex justify-between items-start gap-2 resp-wrap">
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                    Phân Bổ Vốn Thiết Bị Theo Trạng Thái
                  </h3>
                  <p className="text-xs text-muted mt-0.5">Theo dõi giá trị tài sản đang dùng, tồn kho và bảo dưỡng</p>
                </div>
                <span className="badge badge-primary font-bold">{assetStats.totalAssets || 0} thiết bị</span>
              </div>

              <div className="flex-col gap-2.5 pt-1">
                {[
                  {
                    label: 'Đang cấp phát sử dụng (Assigned)',
                    count: assetStats.assignedAssets || 0,
                    value: assetStats.assignedValue || 0,
                    color: '#10B981'
                  },
                  {
                    label: 'Sẵn sàng trong kho (Available)',
                    count: assetStats.availableAssets || 0,
                    value: assetStats.availableValue || 0,
                    color: '#2563EB'
                  },
                  {
                    label: 'Đang bảo dưỡng / sửa chữa (Maintenance)',
                    count: assetStats.maintenanceAssets || 0,
                    value: assetStats.maintenanceValue || 0,
                    color: '#EF4444'
                  }
                ].map((st, idx) => {
                  const valPct = assetStats.totalAssetValue > 0 ? Math.round((st.value / assetStats.totalAssetValue) * 100) : 0;
                  return (
                    <div key={idx} className="flex-col gap-1.5 p-3 rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div className="flex justify-between items-center text-xs font-semibold gap-2 resp-wrap">
                        <span style={{ color: '#0F172A' }}>{st.label}</span>
                        <span className="font-bold" style={{ color: st.color }}>{st.count} cái • {formatCurrency(st.value)} ({valPct}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 7, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${valPct}%`, height: '100%', backgroundColor: st.color, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })}
                {(assetStats.disposedOrLostAssets || 0) > 0 && (
                  <div className="text-xs text-muted pt-1">
                    * Có {assetStats.disposedOrLostAssets} thiết bị ở trạng thái Thanh lý / Thất lạc.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Hàng 2: Cơ cấu chi tiết theo chủng loại (kèm giá trị & trạng thái từng loại) */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Cơ Cấu Danh Mục Tài Sản Công Ty
                </h3>
                <p className="text-xs text-muted mt-0.5">Số lượng, giá trị đầu tư và tình trạng tồn kho theo từng chủng loại</p>
              </div>
              <span className="badge badge-info font-bold">{formatCurrency(assetStats.totalAssetValue)}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem' }}>
              {(assetStats.categories || []).map((cat, idx) => {
                const valueShare = assetStats.totalAssetValue > 0 ? Math.round(((cat.totalValue || 0) / assetStats.totalAssetValue) * 100) : 0;
                return (
                  <div key={idx} className="p-3.5 rounded-xl flex-col gap-2.5" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                    <div className="flex items-center justify-between gap-2 resp-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg" style={{ background: 'rgba(99, 102, 241, 0.1)' }}>
                          <Laptop size={16} color="var(--primary)" />
                        </div>
                        <div>
                          <div className="text-sm font-bold" style={{ color: '#0F172A' }}>{getCategoryLabel(cat.category)}</div>
                          <div className="text-xs text-muted">{formatCurrency(cat.totalValue || 0)} ({valueShare}%)</div>
                        </div>
                      </div>
                      <span className="badge badge-primary font-bold">{cat.count} cái</span>
                    </div>

                    <div style={{ width: '100%', height: 6, backgroundColor: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${valueShare}%`, height: '100%', backgroundColor: '#2563EB', borderRadius: 4 }} />
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted resp-wrap">
                      <span>Sẵn kho: <strong style={{ color: '#2563EB' }}>{cat.availableCount || 0}</strong></span>
                      <span>Đang cấp: <strong style={{ color: '#059669' }}>{cat.assignedCount || 0}</strong></span>
                      <span>Bảo dưỡng: <strong style={{ color: '#DC2626' }}>{cat.maintenanceCount || 0}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: TUYỂN DỤNG & QUYẾT ĐỊNH NHÂN SỰ */}
      {activeTab === 'RECRUITMENT' && (
        <div className="flex-col gap-5">
          {/* Phễu Tuyển Dụng Trực Quan (Visual Recruitment Funnel) */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-start flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Mô Hình Phễu Chuyển Đổi Tuyển Dụng
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Theo dõi tỷ lệ chuyển đổi ứng viên từ tiếp nhận hồ sơ đến trúng tuyển chính thức
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="badge badge-info font-semibold">{recruitmentStats.totalInterviews || 0} lịch phỏng vấn</span>
                <span className="badge badge-warning font-semibold">{recruitmentStats.totalOffers || 0} Offer ({recruitmentStats.acceptedOffers || 0} đã nhận)</span>
                <span className="badge badge-danger font-semibold">{recruitmentStats.rejectedCandidates || 0} từ chối/loại</span>
              </div>
            </div>

            {(() => {
              const applied = recruitmentStats.funnel?.applied || 0;
              const screening = recruitmentStats.funnel?.screening || 0;
              const interview = recruitmentStats.funnel?.interview || 0;
              const offered = recruitmentStats.funnel?.offered || 0;
              const hired = recruitmentStats.funnel?.hired || 0;
              const pct = (val) => (applied > 0 ? Math.round((val / applied) * 100) : 0);
              return (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', paddingTop: '0.25rem' }}>
                  <div className="p-3.5 rounded-xl flex-col gap-1 text-center" style={{ background: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                    <span className="text-xs uppercase font-bold text-blue-700">1. Tiếp Nhận Hồ Sơ</span>
                    <div className="text-2xl font-extrabold text-blue-900">{applied}</div>
                    <span className="text-xs text-blue-600">{applied > 0 ? '100%' : '0%'} ứng viên</span>
                  </div>

                  <div className="p-3.5 rounded-xl flex-col gap-1 text-center" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                    <span className="text-xs uppercase font-bold text-emerald-700">2. Đạt Sơ Loại CV</span>
                    <div className="text-2xl font-extrabold text-emerald-900">{screening}</div>
                    <span className="text-xs text-emerald-600">{pct(screening)}% qua vòng hồ sơ</span>
                  </div>

                  <div className="p-3.5 rounded-xl flex-col gap-1 text-center" style={{ background: '#FAF5FF', border: '1px solid #E9D5FF' }}>
                    <span className="text-xs uppercase font-bold text-purple-700">3. Phỏng Vấn Chuyên Môn</span>
                    <div className="text-2xl font-extrabold text-purple-900">{interview}</div>
                    <span className="text-xs text-purple-600">{pct(interview)}% vào phỏng vấn</span>
                  </div>

                  <div className="p-3.5 rounded-xl flex-col gap-1 text-center" style={{ background: '#FEF3C7', border: '1px solid #FDE68A' }}>
                    <span className="text-xs uppercase font-bold text-amber-700">4. Đề Nghị Offer</span>
                    <div className="text-2xl font-extrabold text-amber-900">{offered}</div>
                    <span className="text-xs text-amber-600">{pct(offered)}% vào vòng Offer</span>
                  </div>

                  <div className="p-3.5 rounded-xl flex-col gap-1 text-center" style={{ background: '#ECFDF5', border: '2px solid #10B981' }}>
                    <span className="text-xs uppercase font-bold text-green-700">5. Tiếp Nhận Hired</span>
                    <div className="text-2xl font-extrabold text-green-900">{hired}</div>
                    <span className="text-xs text-green-600 font-bold">{recruitmentStats.conversionRate || 0}% chuyển đổi</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Phân Loại Quyết Định Nhân Sự */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Quyết Định Nhân Sự Đã Ban Hành ({summary.totalDecisions || 0} quyết định)
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Tổng hợp phân loại quyết định bổ nhiệm, điều chỉnh lương, khen thưởng, kỷ luật & thôi việc
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="badge badge-success font-bold">{decisionSummary.approvedCount || 0} đã duyệt</span>
                <span className="badge badge-warning font-bold">{decisionSummary.pendingCount || 0} chờ duyệt</span>
                {(decisionSummary.totalApprovedRewardAmount || 0) > 0 && (
                  <span className="badge badge-primary font-bold">Tổng thưởng: {formatCurrency(decisionSummary.totalApprovedRewardAmount)}</span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem' }}>
              {decisionStats.length === 0 ? (
                <div className="p-4 text-muted text-center col-span-3">Chưa có quyết định nhân sự nào được ban hành</div>
              ) : (
                decisionStats.map((d, i) => {
                  const meta = getDecisionLabel(d.type);
                  const share = (summary.totalDecisions || 0) > 0 ? Math.round((d.count / summary.totalDecisions) * 100) : 0;
                  return (
                    <div key={i} className="p-3.5 rounded-xl flex-col gap-2" style={{ backgroundColor: meta.bg, border: `1px solid ${meta.border}` }}>
                      <div className="flex items-center justify-between gap-2 resp-wrap">
                        <div className="flex items-center gap-2">
                          <Award size={17} color={meta.color} />
                          <span className="text-sm font-bold" style={{ color: meta.color }}>{meta.label}</span>
                        </div>
                        <span className="badge font-bold" style={{ background: meta.color, color: '#fff' }}>{d.count} QĐ ({share}%)</span>
                      </div>
                      <div style={{ width: '100%', height: 6, backgroundColor: '#FFFFFF', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${share}%`, height: '100%', backgroundColor: meta.color, borderRadius: 4 }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CHUYÊN CẦN & NGHỈ PHÉP */}
      {activeTab === 'ATTENDANCE' && (
        <div className="flex-col gap-5">
          {/* Thanh lọc kỳ chấm công */}
          <div className="card glass p-4 flex items-center justify-between flex-wrap gap-3" style={{ borderRadius: '14px' }}>
            <div className="flex items-center gap-2 text-sm font-semibold flex-wrap">
              <Calendar size={16} color="var(--primary)" />
              <span>Phạm vi thống kê Chuyên cần, Nghỉ phép & Tăng ca:</span>
              <span className="badge badge-info font-semibold">
                {attendanceFilterMode === 'MONTH' ? `Tháng ${filterMonth}/${filterYear}` : 'Toàn bộ lịch sử'}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setAttendanceFilterMode('ALL')}
                className={`btn ${attendanceFilterMode === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
                style={{ height: 32, fontSize: '0.82rem' }}
              >
                Toàn bộ lịch sử
              </button>
              <button
                type="button"
                onClick={() => setAttendanceFilterMode('MONTH')}
                className={`btn ${attendanceFilterMode === 'MONTH' ? 'btn-primary' : 'btn-outline'}`}
                style={{ height: 32, fontSize: '0.82rem' }}
              >
                Lọc theo tháng
              </button>
              {attendanceFilterMode === 'MONTH' && (
                <>
                  <select
                    className="form-input"
                    style={{ width: 110, height: 32, padding: '0 8px' }}
                    value={filterMonth}
                    onChange={e => setFilterMonth(Number(e.target.value))}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                      <option key={m} value={m}>Tháng {m}</option>
                    ))}
                  </select>
                  <select
                    className="form-input"
                    style={{ width: 95, height: 32, padding: '0 8px' }}
                    value={filterYear}
                    onChange={e => setFilterYear(Number(e.target.value))}
                  >
                    {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>

          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            {/* Phân Tích Kỷ Luật Đi Làm */}
            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div className="flex justify-between items-start gap-2 resp-wrap">
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                    Tỷ Lệ Tuân Thủ Giờ Giấc Làm Việc
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Tổng {attendanceStats.totalRecords || 0} bản ghi ({attendanceStats.workStatusTotal ?? ((attendanceStats.normalCount || 0) + (attendanceStats.lateCount || 0) + (attendanceStats.earlyCount || 0) + (attendanceStats.absentCount || 0))} lượt đi làm • {attendanceStats.totalWorkingDaysRecorded || 0} công ghi nhận)
                  </p>
                </div>
                <span className="badge badge-success font-bold" title="Tính trên các lượt đi làm/vắng (không tính ngày nghỉ phép và nghỉ lễ)">
                  {attendanceStats.punctualityRate ?? 0}% đúng giờ (trên lượt đi làm)
                </span>
              </div>

              <div className="flex-col gap-2 pt-1">
                {(() => {
                  const totalRec = attendanceStats.totalRecords || 0;
                  const workTotal = attendanceStats.workStatusTotal ?? ((attendanceStats.normalCount || 0) + (attendanceStats.lateCount || 0) + (attendanceStats.earlyCount || 0) + (attendanceStats.absentCount || 0));
                  const pctWork = (v) => (workTotal > 0 ? Math.round((v / workTotal) * 100) : 0);
                  const pctTotal = (v) => (totalRec > 0 ? Math.round((v / totalRec) * 100) : 0);
                  const rows = [
                    { label: 'Đi làm đúng giờ chuẩn (Normal)', val: attendanceStats.normalCount || 0, p: pctWork(attendanceStats.normalCount || 0), basis: 'lượt đi làm', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
                    { label: 'Đi muộn (Late)', val: attendanceStats.lateCount || 0, p: pctWork(attendanceStats.lateCount || 0), basis: 'lượt đi làm', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
                    { label: 'Về sớm (Early Leave)', val: attendanceStats.earlyCount || 0, p: pctWork(attendanceStats.earlyCount || 0), basis: 'lượt đi làm', color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE' },
                    { label: 'Vắng mặt không phép (Absent)', val: attendanceStats.absentCount || 0, p: pctWork(attendanceStats.absentCount || 0), basis: 'lượt đi làm', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
                    { label: 'Nghỉ phép (On Leave)', val: attendanceStats.onLeaveCount || 0, p: pctTotal(attendanceStats.onLeaveCount || 0), basis: 'tổng bản ghi', color: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
                    { label: 'Nghỉ lễ (Holiday)', val: attendanceStats.holidayCount || 0, p: pctTotal(attendanceStats.holidayCount || 0), basis: 'tổng bản ghi', color: '#0891B2', bg: '#ECFEFF', border: '#A5F3FC' }
                  ];
                  return rows.map((r, i) => (
                    <div key={i} className="flex-col gap-1.5 p-2.5 rounded-xl" style={{ backgroundColor: r.bg, border: `1px solid ${r.border}` }}>
                      <div className="flex justify-between items-center text-xs font-semibold resp-wrap">
                        <span style={{ color: '#0F172A' }}>{r.label}</span>
                        <span style={{ color: r.color, fontWeight: 700 }}>{r.val} lượt ({r.p}% {r.basis})</span>
                      </div>
                      <div style={{ width: '100%', height: 6, backgroundColor: '#FFFFFF', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${r.p}%`, height: '100%', backgroundColor: r.color, borderRadius: 4 }} />
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* Phân Loại Đơn Nghỉ Phép, OT & Giải trình công */}
            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Nghỉ Phép, Làm Thêm Giờ (OT) & Giải Trình Công
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Theo dõi trạng thái xử lý đơn từ và quỹ phép năm toàn công ty
                </p>
              </div>

              <div className="flex-col gap-2.5 pt-1">
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span className="text-sm font-semibold">Nghỉ phép năm hưởng lương (Paid)</span>
                  <span className="badge badge-primary font-bold">{attendanceStats.paidLeaves || 0} đơn</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span className="text-sm font-semibold">Nghỉ việc riêng không lương (Unpaid)</span>
                  <span className="badge badge-outline font-bold">{attendanceStats.unpaidLeaves || 0} đơn</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span className="text-sm font-semibold">Đơn nghỉ phép (Chờ / Từ chối)</span>
                  <span className="badge badge-warning font-bold">{attendanceStats.pendingLeaves || 0} chờ • {attendanceStats.rejectedLeaves || 0} từ chối</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span className="text-sm font-semibold">Tăng ca OT (Đã duyệt / Chờ / Từ chối)</span>
                  <span className="badge badge-info font-bold">{attendanceStats.totalOtHours || 0}h ({attendanceStats.approvedOtRequests || 0} duyệt • {attendanceStats.pendingOtRequests || 0} chờ • {attendanceStats.rejectedOtRequests || 0} từ chối)</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <span className="text-sm font-semibold">Giải trình công (Đã duyệt / Chờ / Từ chối)</span>
                  <span className="badge badge-outline font-bold">{attendanceStats.approvedAdjustments || 0} duyệt • {attendanceStats.pendingAdjustments || 0} chờ • {attendanceStats.rejectedAdjustments || 0} từ chối</span>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                  <span className="text-sm font-semibold text-blue-900">Quỹ phép năm {attendanceStats.leaveBalanceYear || now.getFullYear()} toàn công ty</span>
                  <span className="badge badge-primary font-bold">Đã dùng {attendanceStats.totalLeaveDaysUsed || 0} / {attendanceStats.totalLeaveDaysGranted || 0} ngày</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: HIỆU SUẤT & ĐÁNH GIÁ KPI */}
      {activeTab === 'KPI' && (
        <div className="flex-col gap-5">
          {/* Card 1: Phân bổ xếp hạng KPI */}
          <div className="card glass p-5 flex-col gap-4" style={{ borderRadius: '16px' }}>
            <div className="flex justify-between items-start flex-wrap gap-2">
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Phân Bổ Thang Điểm & Xếp Hạng Đánh Giá KPI
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Đo lường năng suất lao động theo ngưỡng điểm cấu hình trong Tham số Hệ thống ({kpiStats.reviewCyclesCount || 0} chu kỳ đánh giá)
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge badge-primary font-bold">Điểm TB toàn cty: {kpiStats.avgReviewScore || 0}</span>
                <span className="badge badge-info font-bold">{kpiStats.completedReviews || 0}/{kpiStats.totalReviews || 0} phiếu đã chấm</span>
              </div>
            </div>

            {(() => {
              const gradedRev = kpiStats.completedReviews || 0;
              const pct = (v) => (gradedRev > 0 ? Math.round((v / gradedRev) * 100) : 0);
              const grades = [
                { title: 'Hạng A • Xuất Sắc', count: kpiStats.gradeA || 0, desc: `Đạt ≥ ${kpiThresholds.gradeAMin} điểm`, bg: '#ECFDF5', border: '#A7F3D0', color: '#059669' },
                { title: 'Hạng B • Tốt & Khá', count: kpiStats.gradeB || 0, desc: `Từ ${kpiThresholds.gradeBMin} đến < ${kpiThresholds.gradeAMin} điểm`, bg: '#EFF6FF', border: '#BFDBFE', color: '#2563EB' },
                { title: 'Hạng C • Đạt Yêu Cầu', count: kpiStats.gradeC || 0, desc: `Từ ${kpiThresholds.gradeCMin} đến < ${kpiThresholds.gradeBMin} điểm`, bg: '#FEF3C7', border: '#FDE68A', color: '#D97706' },
                { title: 'Hạng D • Chưa Đạt', count: kpiStats.gradeD || 0, desc: `Dưới ${kpiThresholds.gradeCMin} điểm`, bg: '#FEE2E2', border: '#FECACA', color: '#DC2626' }
              ];
              return (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '1rem' }}>
                  {grades.map((g, idx) => {
                    const p = pct(g.count);
                    return (
                      <div key={idx} className="p-4 rounded-xl flex-col gap-2" style={{ background: g.bg, border: `1px solid ${g.border}` }}>
                        <div className="flex justify-between items-center">
                          <span className="text-xs uppercase font-bold" style={{ color: g.color }}>{g.title}</span>
                          <span className="text-xs font-bold" style={{ color: g.color }}>{p}%</span>
                        </div>
                        <div className="text-3xl font-extrabold" style={{ color: g.color }}>{g.count}</div>
                        <div style={{ width: '100%', height: 6, backgroundColor: '#FFFFFF', borderRadius: 4, overflow: 'hidden' }}>
                          <div style={{ width: `${p}%`, height: '100%', backgroundColor: g.color, borderRadius: 4 }} />
                        </div>
                        <span className="text-xs font-medium" style={{ color: g.color }}>{g.desc}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* Hàng 2: Hiệu suất theo phòng ban & Top nhân sự đạt điểm cao */}
          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Điểm Đánh Giá Trung Bình Theo Phòng Ban
                </h3>
                <p className="text-xs text-muted mt-0.5">So sánh năng suất và tỷ lệ đạt (A/B/C) giữa các đơn vị</p>
              </div>
              {(kpiStats.departmentKpis || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-muted rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px dashed #CBD5E1' }}>
                  Chưa có dữ liệu đánh giá KPI theo phòng ban
                </div>
              ) : (
                <div className="table-container" style={{ margin: 0 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>PHÒNG BAN</th>
                        <th className="text-center">SỐ PHIẾU</th>
                        <th className="text-center">ĐIỂM TB</th>
                        <th className="text-right">TỶ LỆ ĐẠT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(kpiStats.departmentKpis || []).map((d, idx) => (
                        <tr key={idx}>
                          <td className="font-semibold">{d.name}</td>
                          <td className="text-center">{d.count} phiếu ({d.gradeACount} A)</td>
                          <td className="text-center font-bold" style={{ color: '#2563EB' }}>{d.avgScore}</td>
                          <td className="text-right"><span className="badge badge-success font-bold">{d.passRate}%</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card glass p-5 flex-col gap-3" style={{ borderRadius: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                  Top Nhân Sự Đạt Điểm Hiệu Suất Cao
                </h3>
                <p className="text-xs text-muted mt-0.5">Những cá nhân dẫn đầu theo các phiếu đánh giá đã ghi nhận</p>
              </div>
              {(kpiStats.topPerformers || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-muted rounded-xl" style={{ backgroundColor: '#F8FAFC', border: '1px dashed #CBD5E1' }}>
                  Chưa có phiếu đánh giá nhân sự nào
                </div>
              ) : (
                <div className="flex-col gap-2 pt-1">
                  {(kpiStats.topPerformers || []).map((emp, idx) => (
                    <div key={emp.id || idx} className="flex items-center justify-between p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                      <div className="flex items-center gap-2.5">
                        <span className="badge badge-primary font-bold">#{idx + 1}</span>
                        <div>
                          <div className="text-sm font-bold" style={{ color: '#0F172A' }}>{emp.fullName} <span className="text-xs font-normal text-muted">({emp.employeeCode})</span></div>
                          <div className="text-xs text-muted">{emp.departmentName} • {emp.cycleName}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm" style={{ color: '#059669' }}>{emp.score}đ</span>
                        <span className={`badge font-bold ${emp.finalGrade === 'A' ? 'badge-success' : emp.finalGrade === 'B' ? 'badge-info' : emp.finalGrade === 'C' ? 'badge-warning' : 'badge-danger'}`}>
                          Hạng {emp.finalGrade}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default ReportsDashboard;
