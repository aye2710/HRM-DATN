import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { 
  Download, Calculator, Lock, Unlock, Banknote, ShieldAlert, 
  FileSignature, Search, Filter, Eye, EyeOff, X, ArrowLeft, 
  CheckCircle, User, Briefcase, Calendar, RefreshCw,
  FileSpreadsheet, Users, Edit3, Settings
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { PageHeader } from '../../../components/common/PageHeader';
import { sanitizeExcelCell } from '../../../utils/securityUtils';

const safeAoaToSheet = (rows) =>
  XLSX.utils.aoa_to_sheet(rows.map(row => row.map(cell => sanitizeExcelCell(cell))));

export const PayrollMgmt = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Mặc định mở tháng/năm hiện tại hoặc đọc từ URL params
  const nowDate = new Date();
  const initialMonth = searchParams.get('month') ? Number(searchParams.get('month')) : (nowDate.getMonth() + 1);
  const initialYear = searchParams.get('year') ? Number(searchParams.get('year')) : nowDate.getFullYear();

  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const [periodInfo, setPeriodInfo] = useState({
    status: 'DRAFT',
    standardWorkingDays: 26,
    weekdayCount: 22,
    workingSaturdays: [],
    offSaturdays: [],
    satMode: 'ALTERNATING',
    satMultiplier: 2,
    satAnchor: '2026-11-07'
  });
  
  // Bộ lọc tìm kiếm
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [togglingLock, setTogglingLock] = useState(false);
  const [insCaps, setInsCaps] = useState({
    maxInsuranceSalary: 46800000,
    maxBhtnSalary: 106200000,
    bhxhRate: 8,
    bhytRate: 1.5,
    bhtnRate: 1
  });

  // Modal chỉnh sửa dòng lương LLA
  const [editingPayslip, setEditingPayslip] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [maskSalary, setMaskSalary] = useState(false); // Chế độ che số liệu lương bảo mật NĐ 13/2023/NĐ-CP

  const getLla = (pr) => {
    const stdDays = Number(periodInfo.standardWorkingDays || 26);
    if (pr.lla) {
      return {
        ...pr.lla,
        standardWorkingDays: pr.lla.standardWorkingDays || stdDays,
        kpiScore: pr.lla.kpiScore ?? null,
        kpiGrade: pr.lla.kpiGrade ?? null,
        kpiBonus: Number(pr.lla.kpiBonus ?? 0)
      };
    }
    const baseSalary = Number(pr.baseSalary || 0);
    const actualWorkingDays = Number(pr.actualWorkingDays || 0);
    const appliedMonthSalary = baseSalary;
    const salaryByDays = stdDays > 0 ? Math.round((appliedMonthSalary / stdDays) * actualWorkingDays) : 0;
    const fixedAllowance = 500000;
    const insDed = Number(pr.insuranceDeduction || 0);
    const companyPayout = salaryByDays + fixedAllowance - insDed;
    return {
      contractType: 'OFFICIAL_1Y',
      stageCode: 'OFFICIAL',
      stageLabel: 'Chính thức 100%',
      internMonthIndex: null,
      probationPercent: 100,
      baseSalary,
      appliedMonthSalary,
      standardWorkingDays: stdDays,
      actualWorkingDays,
      salaryByDays,
      ctpAndCommission: 0,
      kpiScore: null,
      kpiGrade: null,
      kpiBonus: 0,
      fixedAllowance,
      otAndBonus: 0,
      insuranceBaseSalary: insDed > 0 ? baseSalary : 0,
      bhtnBaseSalary: insDed > 0 ? baseSalary : 0,
      insuranceDeduction: insDed,
      bhxhDeduction: insDed > 0 ? Math.round((insDed * 8) / 10.5) : 0,
      bhytDeduction: insDed > 0 ? Math.round((insDed * 1.5) / 10.5) : 0,
      bhtnDeduction: insDed > 0 ? Math.max(0, insDed - Math.round((insDed * 8) / 10.5) - Math.round((insDed * 1.5) / 10.5)) : 0,
      companyPayout,
      advanceAmount: 0,
      latePenaltyAmount: 0,
      unionFee: 0,
      taxDeduction: 0,
      netSalary: Number(pr.netSalary ?? Math.max(0, companyPayout))
    };
  };

  // Chuẩn hóa danh sách dòng chặng hiển thị (1 dòng bình thường hoặc 2+ dòng tách chặng y hệt Excel LLA)
  const getSegmentRows = (lla) => {
    if (lla.isSplitPeriod && Array.isArray(lla.splitSegments) && lla.splitSegments.length > 1) {
      return lla.splitSegments.map((seg, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === lla.splitSegments.length - 1;
        const fixedAllowance = seg.fixedAllowance !== undefined ? Number(seg.fixedAllowance) : (isFirst ? Number(lla.fixedAllowance || 0) : 0);
        const ctpAndCommission = seg.ctpAndCommission !== undefined ? Number(seg.ctpAndCommission) : (isLast ? Number(lla.ctpAndCommission || 0) : 0);
        const otAndBonus = seg.otAndBonus !== undefined ? Number(seg.otAndBonus) : (isLast ? Number(lla.otAndBonus || 0) : 0);
        const insuranceBaseSalary = seg.insuranceBaseSalary !== undefined ? Number(seg.insuranceBaseSalary) : (isLast ? Number(lla.insuranceBaseSalary || 0) : 0);
        const insuranceDeduction = seg.insuranceDeduction !== undefined ? Number(seg.insuranceDeduction) : (isLast ? Number(lla.insuranceDeduction || 0) : 0);
        const companyPayout = seg.companyPayout !== undefined
          ? Number(seg.companyPayout)
          : Number(seg.salaryByDays || 0) + ctpAndCommission + fixedAllowance + otAndBonus - insuranceDeduction;
        const advanceAmount = seg.advanceAmount !== undefined ? Number(seg.advanceAmount) : (isFirst ? Number(lla.advanceAmount || 0) : 0);
        const latePenaltyAmount = seg.latePenaltyAmount !== undefined ? Number(seg.latePenaltyAmount) : (isFirst ? Number(lla.latePenaltyAmount || 0) : 0);
        const unionFee = seg.unionFee !== undefined ? Number(seg.unionFee) : (isFirst ? Number(lla.unionFee || 0) : 0);
        const segmentNetSalary = seg.segmentNetSalary !== undefined
          ? Number(seg.segmentNetSalary)
          : Math.max(0, companyPayout - advanceAmount - unionFee);

        return {
          ...seg,
          fixedAllowance,
          ctpAndCommission,
          otAndBonus,
          insuranceBaseSalary,
          insuranceDeduction,
          companyPayout,
          advanceAmount,
          latePenaltyAmount,
          unionFee,
          segmentNetSalary
        };
      });
    }
    return [{
      stageCode: lla.stageCode,
      stageLabel: lla.stageLabel,
      baseSalary: lla.baseSalary,
      appliedMonthSalary: lla.appliedMonthSalary,
      workingDays: lla.actualWorkingDays,
      salaryByDays: lla.salaryByDays,
      ctpAndCommission: lla.ctpAndCommission,
      fixedAllowance: lla.fixedAllowance,
      otAndBonus: lla.otAndBonus,
      insuranceBaseSalary: lla.insuranceBaseSalary,
      insuranceDeduction: lla.insuranceDeduction,
      companyPayout: lla.companyPayout,
      advanceAmount: lla.advanceAmount,
      latePenaltyAmount: lla.latePenaltyAmount,
      unionFee: lla.unionFee,
      segmentNetSalary: lla.netSalary
    }];
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [payrollRes, periodRes] = await Promise.all([
        axios.get(`/api/payroll?month=${month}&year=${year}`),
        axios.get(`/api/payroll/period/info?month=${month}&year=${year}`)
      ]);
      const pInfo = periodRes.data || { status: 'DRAFT', standardWorkingDays: 26 };
      setPeriodInfo(pInfo);
      setPayrolls(payrollRes.data || []);
    } catch (error) {
      console.error(error);
      toast.error('Lỗi khi tải bảng lương');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    axios.get('/api/settings')
      .then(res => {
        const list = Array.isArray(res.data) ? res.data : (res.data?.parameters || []);
        const maxIns = list.find(p => p.key === 'MAX_INSURANCE_SALARY')?.value;
        const maxBhtn = list.find(p => p.key === 'MAX_BHTN_SALARY')?.value;
        const bhxhR = list.find(p => p.key === 'BHXH_EMPLOYEE_RATE')?.value;
        const bhytR = list.find(p => p.key === 'BHYT_EMPLOYEE_RATE')?.value;
        const bhtnR = list.find(p => p.key === 'BHTN_EMPLOYEE_RATE')?.value;
        setInsCaps({
          maxInsuranceSalary: maxIns !== undefined ? Number(maxIns) : 46800000,
          maxBhtnSalary: maxBhtn !== undefined ? Number(maxBhtn) : 106200000,
          bhxhRate: bhxhR !== undefined ? Number(bhxhR) : 8,
          bhytRate: bhytR !== undefined ? Number(bhytR) : 1.5,
          bhtnRate: bhtnR !== undefined ? Number(bhtnR) : 1
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const qMonth = searchParams.get('month') ? Number(searchParams.get('month')) : null;
    const qYear = searchParams.get('year') ? Number(searchParams.get('year')) : null;
    if (qMonth && qMonth !== month) setMonth(qMonth);
    if (qYear && qYear !== year) setYear(qYear);
  }, [searchParams]);

  useEffect(() => {
    const curM = searchParams.get('month');
    const curY = searchParams.get('year');
    if (curM !== String(month) || curY !== String(year)) {
      setSearchParams({ month: String(month), year: String(year) }, { replace: true });
    }
    setCurrentPage(1);
    fetchData();
  }, [month, year]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedDept]);

  const handleGenerate = async () => {
    if (periodInfo.status === 'LOCKED') {
      return toast.error(`Kỳ lương ${month}/${year} đã bị KHÓA SỔ. Cần mở khóa trước khi chạy lại!`);
    }
    setCalculating(true);
    try {
      const res = await axios.post('/api/payroll/generate', { month, year });
      toast.success(res.data.message || `Đã tính toán xong bảng lương tháng ${month}/${year}`);
      fetchData(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi tính lương');
    } finally {
      setCalculating(false);
    }
  };

  const handleTogglePeriodLock = async () => {
    if (togglingLock) return;
    const isLocked = periodInfo.status === 'LOCKED';
    const actionText = isLocked ? 'MỞ KHÓA' : 'KHÓA SỔ';

    let preLockHtml = '';
    if (!isLocked) {
      try {
        const checkRes = await axios.get(`/api/payroll/period/pre-lock-check?month=${month}&year=${year}`);
        const c = checkRes.data;
        const rows = [
          {
            label: 'Đơn Phép / OT / Giải trình còn chờ duyệt (PENDING)',
            val: `${c.pendingRequests?.total || 0} đơn (${c.pendingRequests?.leaves || 0} phép, ${c.pendingRequests?.ot || 0} OT, ${c.pendingRequests?.adjustments || 0} giải trình)`,
            warn: (c.pendingRequests?.total || 0) > 0
          },
          {
            label: 'Nhân sự đang bị Tạm khóa chi trả (chậm hồ sơ gốc)',
            val: `${c.paymentLockedCount || 0} nhân sự`,
            warn: (c.paymentLockedCount || 0) > 0
          },
          {
            label: 'Nhân sự có thực lĩnh > 0 nhưng thiếu STK ngân hàng',
            val: `${c.missingBankCount || 0} nhân sự`,
            warn: (c.missingBankCount || 0) > 0
          },
          {
            label: 'Nhân sự biến động Thực lĩnh > 20% so với tháng trước',
            val: `${c.netSpikeCount || 0} nhân sự`,
            warn: (c.netSpikeCount || 0) > 0
          },
          {
            label: 'Phiếu lương đã chỉnh sửa thủ công',
            val: `${c.manualAdjustedCount || 0} phiếu`,
            warn: false
          }
        ];
        preLockHtml = `
          <div style="text-align:left;font-size:0.84rem;margin-top:8px;">
            <p style="margin-bottom:8px;color:#475569;">Hệ thống đã tự động rà soát kỳ lương <strong>${month}/${year}</strong> trước khi chốt cứng:</p>
            <div style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
              ${rows.map(r => `
                <div style="display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-bottom:1px solid #F1F5F9;background:${r.warn ? '#FFFBEB' : '#F8FAFC'};">
                  <span style="color:#334155;">${r.warn ? '⚠️' : '✅'} ${r.label}</span>
                  <strong style="color:${r.warn ? '#B45309' : '#0F766E'};white-space:nowrap;">${r.val}</strong>
                </div>
              `).join('')}
            </div>
            <p style="margin-top:8px;font-size:0.78rem;color:#64748B;">Sau khi khóa sổ, dữ liệu bảng lương và công tháng ${month}/${year} sẽ chuyển sang chế độ chỉ đọc.</p>
          </div>
        `;
      } catch {
        preLockHtml = '';
      }
    }

    const result = await Swal.fire({
      title: `${actionText} Kỳ Lương Tháng ${month}/${year}?`,
      ...(preLockHtml
        ? { html: preLockHtml, width: 580 }
        : {
            text: isLocked
              ? `Bạn có chắc muốn MỞ KHÓA kỳ lương tháng ${month}/${year}? (Cho phép điều chỉnh công và tính lại lương)`
              : `Bạn có chắc muốn KHÓA SỔ kỳ lương tháng ${month}/${year}? (Sau khi khóa, dữ liệu sẽ chuyển sang Read-Only để chi trả ngân hàng)`
          }),
      icon: isLocked ? 'info' : 'warning',
      showCancelButton: true,
      confirmButtonText: `${actionText} ngay`,
      cancelButtonText: 'Đóng',
      confirmButtonColor: isLocked ? '#0284c7' : '#ef4444'
    });

    if (result.isConfirmed) {
      setTogglingLock(true);
      try {
        const nextStatus = isLocked ? 'DRAFT' : 'LOCKED';
        await axios.post('/api/payroll/period/toggle-lock', {
          month,
          year,
          status: nextStatus
        });
        toast.success(`Đã ${actionText} kỳ lương thành công!`);
        fetchData(false);
      } catch (err) {
        toast.error(err.response?.data?.error || 'Lỗi khi đổi trạng thái khóa kỳ lương');
      } finally {
        setTogglingLock(false);
      }
    }
  };

  const handleTogglePaymentLock = async (payslip, lock) => {
    const actionText = lock ? 'TẠM KHÓA CHI TRẢ' : 'MỞ KHÓA CHI TRẢ';
    const confirmText = lock 
      ? `Bạn có chắc muốn TẠM KHÓA chi trả lương của nhân sự ${payslip.employee?.fullName}? (Chế tài chậm hồ sơ: Kế toán sẽ không thể xuất lệnh chuyển tiền cho nhân sự này)`
      : `Bạn có xác nhận nhân sự ${payslip.employee?.fullName} đã nộp đầy đủ hồ sơ gốc bản cứng (CCCD sao y, Sơ yếu lý lịch, Giấy KSK) để MỞ KHÓA CHI TRẢ?`;

    const result = await Swal.fire({
      title: `${actionText}?`,
      text: confirmText,
      icon: lock ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: `${actionText} ngay`,
      cancelButtonText: 'Đóng',
      confirmButtonColor: lock ? '#EF4444' : '#10B981'
    });

    if (result.isConfirmed) {
      try {
        await axios.post(`/api/payroll/payslip/${payslip.id}/toggle-payment-hold`, {
          lock,
          reason: lock ? 'Tạm khóa chi trả do chậm nộp hồ sơ gốc cứng quá 7 ngày' : 'HR xác nhận đã thu đủ hồ sơ cứng. Mở khóa chi trả.'
        });
        toast.success(`Đã ${actionText.toLowerCase()} thành công!`);
        fetchData(false);
      } catch (err) {
        toast.error('Lỗi khi cập nhật trạng thái chi trả');
      }
    }
  };

  const openEditModal = (pr) => {
    if (periodInfo.status === 'LOCKED') {
      return toast.error('Kỳ lương đã khóa sổ, vui lòng mở khóa trước khi chỉnh sửa!');
    }
    const lla = getLla(pr);
    setEditingPayslip(pr);
    setEditForm({
      baseSalary: lla.baseSalary,
      appliedMonthSalary: lla.appliedMonthSalary,
      actualWorkingDays: lla.actualWorkingDays,
      ctpAndCommission: lla.ctpAndCommission,
      fixedAllowance: lla.fixedAllowance,
      otAndBonus: lla.otAndBonus,
      insuranceBaseSalary: lla.insuranceBaseSalary,
      insuranceDeduction: lla.insuranceDeduction,
      advanceAmount: lla.advanceAmount,
      latePenaltyAmount: lla.latePenaltyAmount,
      unionFee: lla.unionFee,
      _insDirty: false,
      _insBaseChanged: false
    });
  };

  const handleSaveLlaEdit = async (e) => {
    e.preventDefault();
    if (!editingPayslip || savingEdit) return;
    setSavingEdit(true);
    try {
      const { _insDirty, _insBaseChanged, insuranceDeduction, ...restForm } = editForm;
      const payload = {
        ...restForm,
        standardWorkingDays: periodInfo.standardWorkingDays || 26
      };
      if (_insDirty) {
        payload.insuranceDeduction = insuranceDeduction;
      } else if (_insBaseChanged) {
        payload.resetCustomInsurance = true;
      }
      await axios.put(`/api/payroll/payslip/${editingPayslip.id}/lla-adjust`, payload);
      toast.success(`Đã cập nhật bảng lương của ${editingPayslip.employee?.fullName}!`);
      setEditingPayslip(null);
      fetchData(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi lưu điều chỉnh lương');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleExportBankTransfer = async () => {
    try {
      const res = await axios.get(`/api/payroll/period/export-extras?month=${month}&year=${year}`);
      const { bankTransferRows = [], excludedLockedRows = [], totalTransferAmount = 0 } = res.data || {};
      if (bankTransferRows.length === 0) {
        return toast.error('Không có nhân sự đủ điều kiện chi trả ngân hàng trong tháng này.');
      }
      const monthStr = String(month).padStart(2, '0');
      const rows = [
        [`ỦY NHIỆM CHI CHUYỂN LƯƠNG NGÂN HÀNG — THÁNG ${monthStr}/${year} (CÔNG TY TNHH LLA)`],
        [`Tổng lệnh chi hợp lệ: ${bankTransferRows.length} NV | Tổng tiền: ${Number(totalTransferAmount).toLocaleString('vi-VN')} VNĐ | Đã loại trừ (tạm khóa chi trả): ${excludedLockedRows.length} NV`],
        ['STT', 'Mã NV', 'Họ và tên', 'Phòng ban', 'Tên chủ tài khoản', 'Số tài khoản', 'Ngân hàng', 'Chi nhánh', 'Số tiền chuyển (VNĐ)', 'Nội dung chuyển khoản'],
        ...bankTransferRows.map((r, i) => [
          i + 1,
          r.employeeCode,
          r.fullName,
          r.department,
          r.bankAccountHolder,
          r.bankAccount || '(CHƯA CÓ STK)',
          r.bankName,
          r.bankBranch,
          r.netSalary,
          r.transferNote
        ])
      ];
      const ws = safeAoaToSheet(rows);
      ws['!cols'] = [{ wch: 5 }, { wch: 10 }, { wch: 24 }, { wch: 20 }, { wch: 24 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 42 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'ChuyenKhoanLuong');
      if (excludedLockedRows.length > 0) {
        const wsEx = safeAoaToSheet([
          ['DANH SÁCH NHÂN SỰ BỊ LOẠI TRỪ DO TẠM KHÓA CHI TRẢ'],
          ['STT', 'Mã NV', 'Họ và tên', 'Số tiền tạm giữ (VNĐ)', 'Lý do khóa'],
          ...excludedLockedRows.map((r, i) => [i + 1, r.employeeCode, r.fullName, r.netSalary, r.reason])
        ]);
        wsEx['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 24 }, { wch: 20 }, { wch: 45 }];
        XLSX.utils.book_append_sheet(wb, wsEx, 'TamKhoaChiTra');
      }
      XLSX.writeFile(wb, `Chuyen_Khoan_Luong_LLA_T${monthStr}_${year}.xlsx`);
      toast.success(`Đã xuất lệnh chuyển khoản (${bankTransferRows.length} NV hợp lệ, loại ${excludedLockedRows.length} NV đang khóa)!`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xuất file chuyển khoản ngân hàng');
    }
  };

  const handleExportBhxhD02 = async () => {
    try {
      const res = await axios.get(`/api/payroll/period/export-extras?month=${month}&year=${year}`);
      const { bhxhChangesRows = [] } = res.data || {};
      const monthStr = String(month).padStart(2, '0');
      if (bhxhChangesRows.length === 0) {
        return toast('Tháng này không phát sinh biến động Báo tăng / Báo giảm BHXH.', { icon: 'ℹ️' });
      }
      const rows = [
        [`DANH SÁCH BÁO TĂNG / BÁO GIẢM BHXH THÁNG ${monthStr}/${year} (THAM CHIẾU MẪU D02-LT)`],
        ['STT', 'Loại biến động', 'Mã NV', 'Họ và tên', 'Số sổ BHXH', 'CCCD', 'Phòng ban', 'Chức vụ', 'Mức lương đóng BHXH (VNĐ)', 'Ghi chú'],
        ...bhxhChangesRows.map((r, i) => [
          i + 1,
          r.changeType,
          r.employeeCode,
          r.fullName,
          r.socialInsurance || '(Chưa cập nhật)',
          r.cccd,
          r.department,
          r.position,
          r.insuranceBaseSalary,
          r.note
        ])
      ];
      const ws = safeAoaToSheet(rows);
      ws['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 10 }, { wch: 24 }, { wch: 18 }, { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 22 }, { wch: 36 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'BaoTangGiam_D02LT');
      XLSX.writeFile(wb, `Bao_Tang_Giam_BHXH_D02LT_T${monthStr}_${year}.xlsx`);
      toast.success(`Đã xuất danh sách D02-LT (${bhxhChangesRows.length} biến động BHXH)!`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xuất danh sách BHXH D02-LT');
    }
  };

  const handleExportExcel = () => {
    if (payrolls.length === 0) return toast.error("Không có dữ liệu để xuất");

    const stdDays = periodInfo.standardWorkingDays || 26;
    const monthStr = String(month).padStart(2, '0');

    const headers = [
      "STT",
      "Họ Và Tên",
      "Lương cơ bản",
      `Lương T${month}`,
      "Ngày công thực tế",
      "Tổng lương",
      "CTP + Hoa hồng + trách nhiệm + thưởng",
      "Xếp loại KPI",
      "Điểm KPI",
      "Thưởng KPI",
      "Điện thoại + Xăng xe + Phụ cấp ăn trưa",
      "Lương làm thêm giờ + thưởng",
      "Lương đóng BHXH/BHYT",
      "Lương đóng BHTN",
      "BHXH (NLĐ)",
      "BHYT (NLĐ)",
      "BHTN (NLĐ)",
      "Tổng trừ BH",
      "Công ty thanh toán",
      "Ứng Lương",
      "Phạt đi muộn + phạt khác (ko trừ vào lương)",
      "Quỹ Công đoàn",
      "Thực nhận (Chặng)",
      "Thực nhận (Tổng)"
    ];

    const sheetRows = [
      [`CÔNG TY TNHH LLA — BẢNG LƯƠNG THÁNG ${monthStr}/${year}`],
      [`Ngày công : ${stdDays} ngày`, "", "", "", "", stdDays],
      headers
    ];
    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } }, // Tiêu đề
      { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } }                    // Ngày công : XX ngày
    ];

    let currentRowIdx = 3;
    payrolls.forEach((pr, index) => {
      const lla = getLla(pr);
      const segs = getSegmentRows(lla);
      const startRow = currentRowIdx;

      segs.forEach((seg, sIdx) => {
        sheetRows.push([
          sIdx === 0 ? index + 1 : "",
          sIdx === 0 ? (pr.employee?.fullName || "") : "",
          Number(seg.baseSalary || 0),
          Number(seg.appliedMonthSalary || 0),
          Number(seg.workingDays || 0),
          Number(seg.salaryByDays || 0),
          Number(seg.ctpAndCommission || 0) || "",
          sIdx === 0 ? (lla.kpiGrade || "") : "",
          sIdx === 0 && lla.kpiScore !== null && lla.kpiScore !== undefined ? Number(lla.kpiScore) : "",
          sIdx === 0 ? (Number(lla.kpiBonus || 0) || "") : "",
          Number(seg.fixedAllowance || 0) || "",
          Number(seg.otAndBonus || 0) || "",
          Number(seg.insuranceBaseSalary || 0) || "",
          sIdx === segs.length - 1 ? (Number(lla.bhtnBaseSalary ?? seg.insuranceBaseSalary ?? 0) || "") : "",
          sIdx === segs.length - 1 ? (Number(lla.bhxhDeduction || 0) || "") : "",
          sIdx === segs.length - 1 ? (Number(lla.bhytDeduction || 0) || "") : "",
          sIdx === segs.length - 1 ? (Number(lla.bhtnDeduction || 0) || "") : "",
          Number(seg.insuranceDeduction || 0) || "",
          Number(seg.companyPayout || 0),
          Number(seg.advanceAmount || 0) || "",
          Number(seg.latePenaltyAmount || 0) || "",
          Number(seg.unionFee || 0) || "",
          Number(seg.segmentNetSalary || 0),
          sIdx === 0 ? Number(lla.netSalary || 0) : ""
        ]);
        currentRowIdx++;
      });

      if (segs.length > 1) {
        const endRow = currentRowIdx - 1;
        merges.push({ s: { r: startRow, c: 0 }, e: { r: endRow, c: 0 } });   // STT
        merges.push({ s: { r: startRow, c: 1 }, e: { r: endRow, c: 1 } });   // Họ tên
        merges.push({ s: { r: startRow, c: 23 }, e: { r: endRow, c: 23 } }); // Tổng thực nhận
      } else {
        merges.push({ s: { r: startRow, c: 22 }, e: { r: startRow, c: 23 } });
      }
    });

    const ws = safeAoaToSheet(sheetRows);
    ws["!merges"] = merges;
    ws["!cols"] = [
      { wch: 6 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
      { wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 10 }, { wch: 14 },
      { wch: 18 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
      { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 14 },
      { wch: 16 }, { wch: 12 }, { wch: 18 }, { wch: 13 },
      { wch: 15 }, { wch: 16 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `BangLuong_T${monthStr}_${year}`);
    XLSX.writeFile(wb, `BANG_LUONG_LLA_THANG_${monthStr}_${year}.xlsx`);
    toast.success(`Đã xuất bảng lương Excel chuẩn LLA tháng ${monthStr}/${year}!`);
  };

  // Format số chuẩn Excel LLA (VD: 7,000,000 hoặc để trống nếu = 0 cho các cột phụ)
  const formatLlaNumber = (amount, blankIfZero = false) => {
    if (maskSalary) return '•••••••';
    const num = Number(amount) || 0;
    if (blankIfZero && num === 0) return '';
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(num));
  };

  const formatCurrency = (amount) => {
    if (maskSalary) return '••••••••• ₫';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(amount) || 0);
  };

  // Tính tổng chỉ số tài chính theo chuẩn LLA
  const totalBase = useMemo(() => payrolls.reduce((sum, p) => sum + Number(getLla(p).baseSalary || 0), 0), [payrolls, periodInfo]);
  const totalCompanyPayout = useMemo(() => payrolls.reduce((sum, p) => sum + Number(getLla(p).companyPayout || 0), 0), [payrolls, periodInfo]);
  const totalNet = useMemo(() => payrolls.reduce((sum, p) => sum + Number(getLla(p).netSalary || 0), 0), [payrolls, periodInfo]);
    const totalDeduction = useMemo(() => payrolls.reduce((sum, p) => {
    const lla = getLla(p);
    return sum + Number(lla.insuranceDeduction || 0) + Number(lla.advanceAmount || 0) + Number(lla.unionFee || 0);
  }, 0), [payrolls, periodInfo]);
  const lockedCount = useMemo(() => payrolls.filter(p => p.isPaymentLocked).length, [payrolls]);

  // Danh sách phòng ban duy nhất
  const departments = useMemo(() => {
    return Array.from(new Set(payrolls.map(p => p.employee?.department?.name).filter(Boolean)));
  }, [payrolls]);

  // Danh sách đã lọc theo tìm kiếm và phòng ban
  const filteredPayrolls = useMemo(() => {
    return payrolls.filter(pr => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q || 
        (pr.employee?.fullName || '').toLowerCase().includes(q) ||
        (pr.employee?.code || '').toLowerCase().includes(q) ||
        (pr.employee?.department?.name || '').toLowerCase().includes(q);
      const matchDept = selectedDept === 'ALL' || pr.employee?.department?.name === selectedDept;
      return matchSearch && matchDept;
    });
  }, [payrolls, searchTerm, selectedDept]);

  // Phân trang dữ liệu
  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems: totalRecords,
    totalPages,
    startIndex,
    paginatedItems: currentPayrolls,
  } = usePagination(filteredPayrolls, 10);

  // Preview tính toán trực tiếp trong Modal Sửa dòng lương LLA
  const livePreviewEdit = useMemo(() => {
    const stdDays = Number(periodInfo.standardWorkingDays || 26);
    const applied = Number(editForm.appliedMonthSalary || 0);
    const days = Number(editForm.actualWorkingDays || 0);
    const salaryByDays = stdDays > 0 ? Math.round((applied / stdDays) * days) : 0;
    const ctp = Number(editForm.ctpAndCommission || 0);
    const allowance = Number(editForm.fixedAllowance || 0);
    const ot = Number(editForm.otAndBonus || 0);
    const insDed = Number(editForm.insuranceDeduction || 0);
    const companyPayout = salaryByDays + ctp + allowance + ot - insDed;
    const adv = Number(editForm.advanceAmount || 0);
    const union = Number(editForm.unionFee || 0);
    // Cột O (Phạt đi muộn) không trừ vào Thực nhận; không tính Thuế TNCN theo mẫu LLA
    const netSalary = Math.max(0, companyPayout - adv - union);
    return { salaryByDays, companyPayout, netSalary };
  }, [editForm, periodInfo]);

  return (
    <div className="animate-fade-in flex-col gap-5" style={{ padding: '0 0.5rem' }}>
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        leftActions={
          <button 
            onClick={() => navigate('/internal/payroll/periods')}
            className="btn btn-outline" 
            style={{ width: 38, height: 38, padding: 0, borderRadius: '50%', backgroundColor: '#F8FAFC' }}
            title="Quay lại danh sách kỳ lương"
          >
            <ArrowLeft size={18} />
          </button>
        }
        icon={<Banknote size={20} />}
        title={`BẢNG LƯƠNG THÁNG ${String(month).padStart(2, '0')}/${year} — CÔNG TY TNHH LLA`}
        badge={
          periodInfo.status === 'LOCKED' ? (
            <span className="badge badge-danger flex items-center gap-1 font-bold" style={{ padding: '0.25rem 0.65rem' }}>
              <Lock size={12} /> ĐÃ KHÓA SỔ
            </span>
          ) : (
            <span className="badge badge-warning flex items-center gap-1 font-bold" style={{ padding: '0.25rem 0.65rem' }}>
              <Unlock size={12} /> BẢN NHÁP (MỞ)
            </span>
          )
        }
        subtitle={
          <>
            Công chuẩn cố định tính lương: <strong style={{ color: 'var(--primary)' }}>{periodInfo.standardWorkingDays || 26} ngày công</strong> • Lịch thực tế T{String(month).padStart(2, '0')}/{year}: {periodInfo.calendarWorkingDays ?? periodInfo.standardWorkingDays ?? 26} công ({periodInfo.weekdayCount ?? 22} T2–T6 + {periodInfo.workingSaturdays?.length ?? 0} T7 × {periodInfo.satMultiplier ?? 2})
          </>
        }
        actions={
          <>
            <div className="flex items-center p-1 rounded-xl" style={{ border: '1px solid var(--border)', backgroundColor: '#F8FAFC' }}>
              <select 
                className="form-input" 
                style={{ height: 32, padding: '0 0.5rem', fontSize: '0.85rem', width: 'auto', border: 'none', background: 'transparent', fontWeight: 700 }}
                value={month} 
                onChange={e => setMonth(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                  <option key={m} value={m}>Tháng {String(m).padStart(2, '0')}</option>
                ))}
              </select>
              <span className="text-muted text-xs">/</span>
              <select 
                className="form-input" 
                style={{ height: 32, padding: '0 0.5rem', fontSize: '0.85rem', width: 'auto', border: 'none', background: 'transparent', fontWeight: 700 }}
                value={year} 
                onChange={e => setYear(Number(e.target.value))}
              >
                {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => navigate('/internal/system/parameters')}
              className="btn btn-outline flex items-center gap-1.5"
              style={{ height: 36 }}
              title="Cấu hình tham số Thứ 7 cách tuần x2 công, Phụ cấp mặc định, Tỷ lệ thử việc..."
            >
              <Settings size={15} />
              <span>Tham Số Lương & Công</span>
            </button>

            <button
              onClick={handleTogglePeriodLock}
              disabled={togglingLock}
              className="btn btn-outline flex items-center gap-1.5"
              style={periodInfo.status === 'LOCKED' 
                ? { borderColor: 'var(--primary)', color: 'var(--primary)', height: 36, opacity: togglingLock ? 0.6 : 1 } 
                : { borderColor: 'var(--error)', color: 'var(--error)', height: 36, opacity: togglingLock ? 0.6 : 1 }}
            >
              {periodInfo.status === 'LOCKED' ? <Unlock size={15} /> : <Lock size={15} />}
              <span>{periodInfo.status === 'LOCKED' ? 'Mở Khóa Sổ' : 'Khóa Sổ'}</span>
            </button>

            <button 
              onClick={handleGenerate} 
              className="btn btn-primary flex items-center gap-1.5" 
              disabled={periodInfo.status === 'LOCKED' || calculating}
              style={{ height: 36 }}
            >
              <Calculator size={15} className={calculating ? 'animate-spin' : ''} />
              <span>{calculating ? 'Đang Tính...' : 'Tính Lại Bảng Lương'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMaskSalary(prev => !prev)}
              className="btn btn-outline flex items-center gap-1.5"
              style={{ height: 36, borderColor: maskSalary ? '#F59E0B' : 'var(--border)', color: maskSalary ? '#D97706' : 'var(--text-main)' }}
            >
              {maskSalary ? <Eye size={15} /> : <EyeOff size={15} />}
              <span>{maskSalary ? 'Hiện Số Liệu' : 'Che Bảo Mật'}</span>
            </button>

            <button 
              onClick={handleExportExcel} 
              className="btn btn-outline flex items-center gap-1.5" 
              style={{ borderColor: 'var(--success)', color: 'var(--success)', height: 36 }}
              title="Xuất bảng lương tổng hợp LLA"
            >
              <FileSpreadsheet size={15} />
              <span>Xuất Excel LLA</span>
            </button>

            <button
              onClick={handleExportBankTransfer}
              className="btn btn-outline flex items-center gap-1.5"
              style={{ borderColor: '#0284C7', color: '#0369A1', height: 36 }}
              title="Xuất Ủy nhiệm chi Ngân hàng (tự loại nhân sự đang bị tạm khóa chi trả)"
            >
              <Banknote size={15} />
              <span>Excel Ngân Hàng</span>
            </button>

            <button
              onClick={handleExportBhxhD02}
              className="btn btn-outline flex items-center gap-1.5"
              style={{ borderColor: '#7C3AED', color: '#6D28D9', height: 36 }}
              title="Xuất danh sách Báo tăng / Báo giảm BHXH tháng (D02-LT)"
            >
              <Download size={15} />
              <span>Báo Tăng/Giảm BHXH</span>
            </button>
          </>
        }
      >
        {/* Banner giải thích lịch công chuẩn động của tháng & các ngày Thứ 7 đi làm cách tuần x2 công */}
        <div style={{
          backgroundColor: '#EFF6FF',
          border: '1px solid #BFDBFE',
          borderRadius: '12px',
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          <div className="flex items-center gap-2.5 flex-wrap" style={{ fontSize: '0.82rem', color: '#1E3A8A' }}>
            <Calendar size={17} color="#2563EB" />
            <span>
              <strong>Mẫu số tính lương: {periodInfo.standardWorkingDays || 26} công chuẩn</strong>{' '}
              (Lịch làm việc T{String(month).padStart(2, '0')}/{year}: <strong>{periodInfo.calendarWorkingDays ?? periodInfo.standardWorkingDays ?? 26} công</strong> gồm <strong>{periodInfo.weekdayCount || 22}</strong> ngày thường T2–T6 và{' '}
              <strong>{periodInfo.workingSaturdays?.length || 0}</strong> Thứ 7 cách tuần × <strong>{periodInfo.satMultiplier || 2}</strong>):
            </span>
            {periodInfo.workingSaturdays?.map(sat => (
              <span key={sat} className="badge badge-info font-bold" style={{ fontSize: '0.74rem', backgroundColor: '#DBEAFE', color: '#1D4ED8' }}>
                T7 đi làm: {sat.split('-').reverse().join('/')} (x{periodInfo.satMultiplier || 2} công)
              </span>
            ))}
          </div>
          <span style={{ fontSize: '0.75rem', color: '#475569' }}>
            Mốc chu kỳ: Thứ 7 ngày <strong>{periodInfo.satAnchor ? periodInfo.satAnchor.split('-').reverse().join('/') : '07/11/2026'}</strong>
          </span>
        </div>
      </PageHeader>

      {/* Cảnh Báo Khóa chi trả do trễ nộp hồ sơ gốc cứng > 7 ngày */}
      {lockedCount > 0 && (
        <div className="resp-wrap" style={{
          backgroundColor: '#FEF2F2',
          border: '1px solid #FECACA',
          borderRadius: '14px',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          color: '#991B1B'
        }}>
          <div className="resp-minw-0" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <ShieldAlert size={20} color="#DC2626" className="resp-shrink-0" />
            <div style={{ fontSize: '0.85rem' }}>
              <strong>CHẾ TÀI HỒ SƠ: Phát hiện {lockedCount} nhân sự bị TẠM KHÓA CHI TRẢ LƯƠNG</strong> do quá 7 ngày làm việc chưa nộp đủ hồ sơ gốc bản cứng.
            </div>
          </div>
          <span className="badge badge-danger font-bold">{lockedCount} nhân sự bị giữ lương</span>
        </div>
      )}

      {/* 2. Bốn Thẻ Tổng Quan Chỉ Số Tài Chính */}
      <div className="grid grid-cols-4 gap-4">
        <div className="card glass p-4 flex-col gap-1" style={{ borderRadius: '14px' }}>
          <div className="flex items-center justify-between text-muted text-xs uppercase font-bold tracking-wider mb-1">
            <span>Tổng Lương Cơ Bản (HĐ)</span>
            <Banknote size={16} color="var(--text-muted)" />
          </div>
          <div className="money-text font-bold" style={{ fontSize: '1.35rem', color: 'var(--text-main)' }}>
            {formatCurrency(totalBase)}
          </div>
          <span className="text-xs text-muted">{payrolls.length} nhân sự trong bảng lương</span>
        </div>

        <div className="card glass p-4 flex-col gap-1" style={{ borderRadius: '14px', borderColor: 'rgba(105, 108, 255, 0.25)' }}>
          <div className="flex items-center justify-between text-muted text-xs uppercase font-bold tracking-wider mb-1">
            <span>Tổng Công Ty Thanh Toán</span>
            <Banknote size={16} color="var(--primary)" />
          </div>
          <div className="money-text font-bold" style={{ fontSize: '1.35rem', color: 'var(--primary)' }}>
            {formatCurrency(totalCompanyPayout)}
          </div>
          <span className="text-xs text-muted">Chia theo công chuẩn tháng: {periodInfo.standardWorkingDays || 26} ngày</span>
        </div>

        <div className="card glass p-4 flex-col gap-1" style={{ borderRadius: '14px', borderColor: 'rgba(239, 68, 68, 0.25)' }}>
          <div className="flex items-center justify-between text-muted text-xs uppercase font-bold tracking-wider mb-1">
            <span>Tổng Khấu Trừ (BH + Ứng + CĐ)</span>
            <ShieldAlert size={16} color="var(--error)" />
          </div>
          <div className="money-text font-bold" style={{ fontSize: '1.35rem', color: 'var(--error)' }}>
            {formatCurrency(totalDeduction)}
          </div>
          <span className="text-xs text-muted">BHXH/BHYT/BHTN, Ứng lương, Công đoàn (Không gồm Cột O)</span>
        </div>

        <div className="card glass p-4 flex-col gap-1" style={{ borderRadius: '14px', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
          <div className="flex items-center justify-between text-muted text-xs uppercase font-bold tracking-wider mb-1">
            <span>Tổng Thực Nhận (Cột Q)</span>
            <FileSignature size={16} color="var(--success)" />
          </div>
          <div className="money-text font-bold" style={{ fontSize: '1.35rem', color: 'var(--success)' }}>
            {formatCurrency(totalNet)}
          </div>
          <span className="text-xs text-muted">Số tiền thực chuyển khoản cho nhân viên</span>
        </div>
      </div>

      {/* 3. BẢNG LƯƠNG 16 CỘT CHUẨN EXCEL CÔNG TY TNHH LLA */}
      <div className="card glass flex-col gap-0" style={{ padding: 0, borderRadius: '16px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
        {/* Header Giống Hệt Bảng Excel Công Ty TNHH LLA */}
        <div style={{
          background: '#FFFFFF',
          borderBottom: '2px solid #1E293B',
          padding: '1rem 1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div className="flex items-center gap-3 resp-minw-0">
            <div className="resp-shrink-0" style={{
              width: 46,
              height: 46,
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #0284C7 0%, #38BDF8 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 900,
              fontSize: '1.05rem',
              letterSpacing: '0.5px',
              boxShadow: '0 4px 10px rgba(2, 132, 199, 0.25)'
            }}>
              LLA
            </div>
            <div className="resp-minw-0">
              <div style={{ fontWeight: 900, fontSize: '1.05rem', color: '#0284C7', letterSpacing: '0.5px' }}>
                LLA <span style={{ fontWeight: 500, fontSize: '0.75rem', color: '#64748B' }}>Empowering Innovation</span>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                Biểu mẫu Bảng lương 16 cột chuẩn Kế toán Công ty TNHH LLA (Bấm vào nút <strong>Sửa</strong> ở từng dòng để nhập CTP/Hoa hồng, Ứng lương, Phạt muộn)
              </div>
            </div>
          </div>

          <div className="resp-minw-0 resp-full" style={{ textAlign: 'center', flex: 1, minWidth: '260px' }}>
            <div style={{ fontFamily: '"Times New Roman", Times, serif', fontWeight: 800, fontSize: '1.3rem', color: '#0F172A', textTransform: 'uppercase' }}>
              BẢNG LƯƠNG THÁNG {String(month).padStart(2, '0')}/{year}
            </div>
            <div style={{ fontFamily: '"Times New Roman", Times, serif', fontWeight: 700, fontSize: '1.05rem', color: '#1E293B' }}>
              Ngày công : {periodInfo.standardWorkingDays || 26} ngày
            </div>
          </div>

          {/* Thanh Tìm Kiếm & Lọc Phòng Ban */}
          <div className="flex items-center gap-2.5 flex-wrap resp-filter-bar">
            <div className="resp-filter-item" style={{ position: 'relative', width: '230px' }}>
              <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Tìm họ tên, mã NV..." 
                className="form-input"
                style={{ paddingLeft: '2.2rem', height: 34, fontSize: '0.82rem' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select 
              className="form-input resp-filter-item resp-select-safe" 
              style={{ width: 'auto', height: 34, padding: '0 0.65rem', fontSize: '0.82rem' }}
              value={selectedDept}
              onChange={e => setSelectedDept(e.target.value)}
            >
              <option value="ALL">Tất cả phòng ban ({payrolls.length})</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Bảng Excel 16 cột cuộn ngang mượt mà */}
        <div className="table-container" style={{ margin: 0, borderRadius: 0, overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1680px', fontFamily: '"Times New Roman", Times, sans-serif', fontSize: '0.88rem' }}>
            <thead>
              {/* Dòng hiển thị số công chuẩn phía trên cột Tổng lương (Cột F) giống hệt file Excel LLA */}
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #94A3B8' }}>
                <th colSpan={5} style={{ padding: '4px 8px', borderRight: '1px solid #CBD5E1' }}></th>
                <th style={{ textAlign: 'center', fontWeight: 800, fontSize: '1.05rem', color: '#0F172A', padding: '4px 8px', borderRight: '1px solid #CBD5E1', backgroundColor: '#FEF9C3' }}>
                  {periodInfo.standardWorkingDays || 26}
                </th>
                <th colSpan={12} style={{ padding: '4px 8px' }}></th>
              </tr>
              <tr style={{ backgroundColor: '#F1F5F9', color: '#0F172A', borderBottom: '2px solid #334155' }}>
                <th style={{ width: '48px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>STT</th>
                <th className="resp-payroll-sticky-col" style={{ minWidth: '175px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 700 }}>Họ Và Tên</th>
                <th style={{ width: '105px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 700 }}>Lương cơ bản</th>
                <th style={{ width: '105px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 700 }}>Lương T{month}</th>
                <th style={{ width: '88px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Ngày công thực tế</th>
                <th style={{ width: '110px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 700, backgroundColor: '#FEFCE8' }}>Tổng lương</th>
                <th style={{ width: '120px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>CTP + Hoa hồng + trách nhiệm + thưởng</th>
                <th style={{ width: '125px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Điện thoại + Xăng xe + Phụ cấp ăn trưa</th>
                <th style={{ width: '115px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Lương làm thêm giờ + thưởng</th>
                <th style={{ width: '105px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Lương đóng BHXH</th>
                <th style={{ width: '95px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Trừ tiền BH</th>
                <th style={{ width: '115px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 700, backgroundColor: '#F0F9FF' }}>Công ty thanh toán</th>
                <th style={{ width: '95px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Ứng Lương</th>
                <th style={{ width: '130px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Phạt đi muộn + phạt khác (ko trừ vào lương)</th>
                <th style={{ width: '95px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 6px', fontWeight: 700 }}>Quỹ Công đoàn</th>
                <th colSpan={2} style={{ minWidth: '215px', textAlign: 'center', borderRight: '1px solid #94A3B8', padding: '10px 8px', fontWeight: 800, backgroundColor: '#ECFDF5' }}>Thực nhận</th>
                <th style={{ width: '90px', textAlign: 'center', padding: '10px 6px', fontWeight: 700, fontFamily: 'Inter, sans-serif', fontSize: '0.75rem' }}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="18" className="text-center p-12 text-muted">
                    <RefreshCw size={24} className="animate-spin mx-auto mb-2" />
                    Đang tải dữ liệu Bảng lương Công ty TNHH LLA...
                  </td>
                </tr>
              ) : currentPayrolls.length === 0 ? (
                <tr>
                  <td colSpan="18" className="text-center p-12 text-muted">
                    {payrolls.length === 0 
                      ? 'Chưa có dữ liệu lương tháng này. Hãy bấm "Tính Lại Bảng Lương" phía trên!' 
                      : 'Không tìm thấy nhân sự phù hợp với từ khóa.'}
                  </td>
                </tr>
              ) : (
                currentPayrolls.map((pr, idx) => {
                  const lla = getLla(pr);
                  const stt = startIndex + idx + 1;
                  const segments = getSegmentRows(lla);
                  const isSplitPeriod = segments.length > 1;
                  const isInternship = !isSplitPeriod && (lla.contractType === 'INTERNSHIP' || String(lla.stageCode || '').startsWith('INTERN_'));
                  const isProbation = !isSplitPeriod && !isInternship && lla.probationPercent < 100;
                  const splitTooltip = isSplitPeriod
                    ? segments.map(s => `${s.fromDate?.slice(8, 10)}/${s.fromDate?.slice(5, 7)}→${s.toDate?.slice(8, 10)}/${s.toDate?.slice(5, 7)} (${s.stageLabel}): ${Number(s.workingDays).toFixed(1)} công`).join(' | ')
                    : '';
                  const rowBg = pr.isPaymentLocked ? '#FFF5F5' : '#FFFFFF';

                  return (
                    <React.Fragment key={pr.id || idx}>
                      {segments.map((seg, segIdx) => (
                        <tr
                          key={`${pr.id || idx}-seg-${segIdx}`}
                          style={{
                            borderBottom: segIdx === segments.length - 1 ? '1px solid #94A3B8' : '1px solid #E2E8F0',
                            backgroundColor: rowBg
                          }}
                        >
                          {/* Cột A: STT (gộp dọc khi tách chặng) */}
                          {segIdx === 0 && (
                            <td rowSpan={segments.length} style={{ textAlign: 'center', borderRight: '1px solid #CBD5E1', padding: '10px 6px', fontWeight: 600 }}>
                              {stt}
                            </td>
                          )}

                          {/* Cột B: Họ Và Tên (gộp dọc khi tách chặng) */}
                          {segIdx === 0 && (
                            <td rowSpan={segments.length} className="resp-payroll-sticky-col" style={{ borderRight: '1px solid #CBD5E1', padding: '10px 10px' }}>
                              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.92rem' }}>
                                {pr.employee?.fullName}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B', fontFamily: 'Inter, sans-serif', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                <span>{pr.employee?.code}</span>
                                {isSplitPeriod && (
                                  <span title={splitTooltip} style={{ backgroundColor: '#EDE9FE', color: '#6D28D9', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>
                                    {lla.stageLabel || 'Tách chặng'}
                                  </span>
                                )}
                                {isInternship && (
                                  <span style={{ backgroundColor: '#E0F2FE', color: '#0369A1', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>
                                    {lla.stageLabel || 'Thực tập'}
                                  </span>
                                )}
                                {isProbation && (
                                  <span style={{ backgroundColor: '#FEF3C7', color: '#B45309', padding: '1px 5px', borderRadius: '4px', fontWeight: 600 }}>
                                    Thử việc {lla.probationPercent}%
                                  </span>
                                )}
                                {pr.isPaymentLocked && (
                                  <span style={{ backgroundColor: '#FEE2E2', color: '#DC2626', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                                    Giữ lương
                                  </span>
                                )}
                                {lla.kpiGrade && (
                                  <span
                                    title={`KPI: ${lla.kpiScore || 0}đ (Hạng ${lla.kpiGrade}) • Thưởng hiệu suất: ${formatCurrency(lla.kpiBonus)}`}
                                    style={{
                                      backgroundColor: lla.kpiGrade === 'A' ? '#DCFCE7' : lla.kpiGrade === 'B' ? '#DBEAFE' : '#FEF3C7',
                                      color: lla.kpiGrade === 'A' ? '#15803D' : lla.kpiGrade === 'B' ? '#1D4ED8' : '#B45309',
                                      padding: '1px 5px',
                                      borderRadius: '4px',
                                      fontWeight: 700
                                    }}
                                  >
                                    🎯 KPI {lla.kpiGrade} {Number(lla.kpiBonus) > 0 ? `(+${(Number(lla.kpiBonus) / 1000).toLocaleString()}k)` : ''}
                                  </span>
                                )}
                              </div>
                            </td>
                          )}

                          {/* Cột C: Lương cơ bản */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 600 }}>
                            {formatLlaNumber(seg.baseSalary)}
                          </td>

                          {/* Cột D: Lương T{month} */}
                          <td
                            style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 600 }}
                            title={seg.stageLabel || splitTooltip}
                          >
                            {formatLlaNumber(seg.appliedMonthSalary)}
                          </td>

                          {/* Cột E: Ngày công thực tế */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 700, color: '#0F172A' }}>
                            {Number(seg.workingDays || 0).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                          </td>

                          {/* Cột F: Tổng lương */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 700, backgroundColor: '#FEFCE8' }}>
                            {formatLlaNumber(seg.salaryByDays)}
                          </td>

                          {/* Cột G: CTP + Hoa hồng + trách nhiệm + thưởng */}
                          <td
                            style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px' }}
                            title={lla.kpiGrade && Number(lla.kpiBonus) > 0 && Number(seg.ctpAndCommission) > 0 ? `Bao gồm Thưởng KPI Hạng ${lla.kpiGrade} (${lla.kpiScore || 0}đ): +${formatCurrency(lla.kpiBonus)}` : ''}
                          >
                            {formatLlaNumber(seg.ctpAndCommission, true)}
                          </td>

                          {/* Cột H-I: Điện thoại + Xăng xe + Phụ cấp ăn trưa */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px' }}>
                            {formatLlaNumber(seg.fixedAllowance, true)}
                          </td>

                          {/* Cột J: Lương làm thêm giờ + thưởng */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px' }}>
                            {formatLlaNumber(seg.otAndBonus, true)}
                          </td>

                          {/* Cột K: Lương đóng BHXH */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', color: '#475569' }}>
                            {formatLlaNumber(seg.insuranceBaseSalary, true)}
                          </td>

                          {/* Cột L: Trừ tiền BH */}
                          <td
                            style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', color: '#DC2626' }}
                            title={Number(seg.insuranceDeduction) > 0 ? `BHXH: ${formatCurrency(lla.bhxhDeduction)} • BHYT: ${formatCurrency(lla.bhytDeduction)} • BHTN: ${formatCurrency(lla.bhtnDeduction)}` : ''}
                          >
                            {formatLlaNumber(seg.insuranceDeduction, true)}
                          </td>

                          {/* Cột M: Công ty thanh toán */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 700, backgroundColor: '#F0F9FF', color: '#0369A1' }}>
                            {formatLlaNumber(seg.companyPayout)}
                          </td>

                          {/* Cột N: Ứng Lương */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', color: '#DC2626' }}>
                            {formatLlaNumber(seg.advanceAmount, true)}
                          </td>

                          {/* Cột O: Phạt đi muộn + phạt khác (ko trừ vào lương) */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', color: '#B45309' }} title="Ghi nhận theo dõi, không trừ vào Thực nhận">
                            {formatLlaNumber(seg.latePenaltyAmount, true)}
                          </td>

                          {/* Cột P: Quỹ Công đoàn */}
                          <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', color: '#DC2626' }}>
                            {formatLlaNumber(seg.unionFee, true)}
                          </td>

                          {/* Cột Q & R: Thực nhận (khi tách 2 chặng: Q là từng chặng, R là ô vàng tổng cộng) */}
                          {isSplitPeriod ? (
                            <>
                              <td style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 700, color: '#0F172A', backgroundColor: '#F8FAFC' }}>
                                {formatLlaNumber(seg.segmentNetSalary)}
                              </td>
                              {segIdx === 0 && (
                                <td
                                  rowSpan={segments.length}
                                  style={{ textAlign: 'right', borderRight: '1px solid #94A3B8', padding: '8px', fontWeight: 800, fontSize: '0.96rem', backgroundColor: '#FEF08A', color: '#0F172A' }}
                                  title="Tổng thực nhận cả 2 chặng trong tháng"
                                >
                                  {formatLlaNumber(lla.netSalary)}
                                </td>
                              )}
                            </>
                          ) : (
                            <td colSpan={2} style={{ textAlign: 'right', borderRight: '1px solid #CBD5E1', padding: '8px', fontWeight: 800, fontSize: '0.95rem', backgroundColor: '#ECFDF5', color: '#047857' }}>
                              {formatLlaNumber(lla.netSalary)}
                            </td>
                          )}

                          {/* Cột Thao tác (gộp dọc khi tách chặng) */}
                          {segIdx === 0 && (
                            <td rowSpan={segments.length} style={{ textAlign: 'center', padding: '6px', fontFamily: 'Inter, sans-serif' }}>
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(pr)}
                                  className="btn btn-outline"
                                  style={{
                                    width: 32,
                                    height: 32,
                                    padding: 0,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: '8px',
                                    color: '#0284C7',
                                    borderColor: '#BAE6FD',
                                    backgroundColor: '#F0F9FF'
                                  }}
                                  title="Điều chỉnh dòng lương này"
                                >
                                  <Edit3 size={15} />
                                </button>
                                {periodInfo.status !== 'LOCKED' && (
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePaymentLock(pr, !pr.isPaymentLocked)}
                                    className="btn btn-outline"
                                    style={{
                                      width: 32,
                                      height: 32,
                                      padding: 0,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      borderRadius: '8px',
                                      color: pr.isPaymentLocked ? '#10B981' : '#EF4444',
                                      borderColor: pr.isPaymentLocked ? '#A7F3D0' : '#FECACA',
                                      backgroundColor: pr.isPaymentLocked ? '#ECFDF5' : '#FEF2F2'
                                    }}
                                    title={pr.isPaymentLocked ? 'Mở khóa chi trả lương (đã nộp đủ hồ sơ)' : 'Tạm khóa chi trả lương (chậm nộp hồ sơ)'}
                                  >
                                    {pr.isPaymentLocked ? <Unlock size={15} /> : <Lock size={15} />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => navigate(`/internal/payroll/payslips/${pr.id}?month=${month}&year=${year}`)}
                                  className="btn btn-outline"
                                  style={{
                                    width: 32,
                                    height: 32,
                                    padding: 0,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: '8px',
                                    color: 'var(--primary)',
                                    borderColor: 'rgba(105, 108, 255, 0.3)',
                                    backgroundColor: 'rgba(105, 108, 255, 0.08)'
                                  }}
                                  title="Mở xem chi tiết Phiếu lương & In ấn"
                                >
                                  <Eye size={15} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            {/* Dòng Tổng Cộng Cuối Bảng */}
            {currentPayrolls.length > 0 && (
              <tfoot>
                <tr style={{ backgroundColor: '#FEF9C3', borderTop: '2px solid #334155', fontWeight: 800, color: '#0F172A' }}>
                  <td colSpan={2} style={{ textAlign: 'center', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    TỔNG CỘNG ({filteredPayrolls.length} NHÂN SỰ)
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).baseSalary || 0), 0))}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).appliedMonthSalary || 0), 0))}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {filteredPayrolls.reduce((s, p) => s + Number(getLla(p).actualWorkingDays || 0), 0).toFixed(1)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).salaryByDays || 0), 0))}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).ctpAndCommission || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).fixedAllowance || 0), 0))}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).otAndBonus || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).insuranceBaseSalary || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', color: '#DC2626' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).insuranceDeduction || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', color: '#0369A1' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).companyPayout || 0), 0))}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', color: '#DC2626' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).advanceAmount || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', color: '#B45309' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).latePenaltyAmount || 0), 0), true)}
                  </td>
                  <td style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', color: '#DC2626' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).unionFee || 0), 0), true)}
                  </td>
                  <td colSpan={2} style={{ textAlign: 'right', padding: '10px 8px', borderRight: '1px solid #94A3B8', backgroundColor: '#FDE047', color: '#047857', fontSize: '1rem' }}>
                    {formatLlaNumber(filteredPayrolls.reduce((s, p) => s + Number(getLla(p).netSalary || 0), 0))}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* 4. Thanh Điều Khiển Phân Trang */}
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalRecords}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="nhân sự"
        />
      </div>

      {/* 5. MODAL CHỈNH SỬA TRỰC TIẾP DÒNG BẢNG LƯƠNG LLA */}
      {editingPayslip && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <form onSubmit={handleSaveLlaEdit} className="card animate-fade-in resp-modal-box resp-modal-pad" style={{
            width: '100%',
            maxWidth: '720px',
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            padding: '1.5rem',
            maxHeight: '92vh',
            overflowY: 'auto',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)'
          }}>
            <div className="flex items-center justify-between pb-3 mb-4 resp-wrap" style={{ borderBottom: '1px solid #E2E8F0' }}>
              <div className="resp-minw-0">
                <span className="badge badge-info mb-1">ĐIỀU CHỈNH BẢNG LƯƠNG LLA — THÁNG {String(month).padStart(2, '0')}/{year}</span>
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>
                  {editingPayslip.employee?.fullName} ({editingPayslip.employee?.code})
                </h3>
              </div>
              <button type="button" onClick={() => setEditingPayslip(null)} className="btn btn-outline resp-modal-close" style={{ padding: '0.35rem', borderRadius: '50%' }}>
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div>
                <label className="form-label text-xs font-bold">Lương cơ bản (Cột C)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.baseSalary}
                  onChange={e => setEditForm({ ...editForm, baseSalary: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Lương T{month} áp dụng (Cột D)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.appliedMonthSalary}
                  onChange={e => setEditForm({ ...editForm, appliedMonthSalary: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Ngày công thực tế / {periodInfo.standardWorkingDays || 26} (Cột E)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-input"
                  value={editForm.actualWorkingDays}
                  onChange={e => setEditForm({ ...editForm, actualWorkingDays: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div>
                <label className="form-label text-xs font-bold flex items-center justify-between">
                  <span>CTP + Thưởng KPI (Cột G)</span>
                  {editingPayslip && getLla(editingPayslip).kpiGrade && (
                    <span className="text-xs" style={{ color: '#8B5CF6', fontWeight: 600 }}>
                      (KPI: {getLla(editingPayslip).kpiGrade} - {getLla(editingPayslip).kpiScore || 0}đ)
                    </span>
                  )}
                </label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.ctpAndCommission}
                  onChange={e => setEditForm({ ...editForm, ctpAndCommission: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Điện thoại + Xăng + Ăn trưa (Cột H-I)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.fixedAllowance}
                  onChange={e => setEditForm({ ...editForm, fixedAllowance: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Làm thêm giờ + Thưởng (Cột J)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.otAndBonus}
                  onChange={e => setEditForm({ ...editForm, otAndBonus: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label className="form-label text-xs font-bold">Lương đóng BHXH (Cột K)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.insuranceBaseSalary}
                  onChange={e => {
                    const insBase = Math.max(0, Number(e.target.value));
                    const bhxhR = Number(insCaps.bhxhRate ?? 8) / 100;
                    const bhytR = Number(insCaps.bhytRate ?? 1.5) / 100;
                    const bhtnR = Number(insCaps.bhtnRate ?? 1) / 100;
                    const baseBhxhBhyt = Math.min(insBase, insCaps.maxInsuranceSalary);
                    const baseBhtn = Math.min(insBase, insCaps.maxBhtnSalary);
                    const autoDed = Math.round(baseBhxhBhyt * bhxhR) + Math.round(baseBhxhBhyt * bhytR) + Math.round(baseBhtn * bhtnR);
                    setEditForm({
                      ...editForm,
                      insuranceBaseSalary: insBase,
                      insuranceDeduction: autoDed,
                      _insDirty: false,
                      _insBaseChanged: true
                    });
                  }}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Trừ tiền BH (BHXH + BHYT + BHTN - Cột L)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.insuranceDeduction}
                  onChange={e => setEditForm({ ...editForm, insuranceDeduction: Number(e.target.value), _insDirty: true, _insBaseChanged: false })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div>
                <label className="form-label text-xs font-bold">Ứng Lương (Cột N)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.advanceAmount}
                  onChange={e => setEditForm({ ...editForm, advanceAmount: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Phạt muộn (ko trừ vào lương - Cột O)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.latePenaltyAmount}
                  onChange={e => setEditForm({ ...editForm, latePenaltyAmount: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="form-label text-xs font-bold">Quỹ Công đoàn (Cột P)</label>
                <input
                  type="number"
                  className="form-input"
                  value={editForm.unionFee}
                  onChange={e => setEditForm({ ...editForm, unionFee: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Khung Tổng Hợp Tự Động */}
            <div style={{
              backgroundColor: '#F0FDF4',
              border: '1px solid #BBF7D0',
              borderRadius: '12px',
              padding: '0.9rem 1.1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
              marginBottom: '1rem'
            }}>
              <div>
                <div className="text-xs text-muted">Tổng lương theo ngày công (Cột F):</div>
                <strong style={{ fontSize: '1rem', color: '#0F172A' }}>{formatCurrency(livePreviewEdit.salaryByDays)}</strong>
              </div>
              <div>
                <div className="text-xs text-muted">Công ty thanh toán (Cột M):</div>
                <strong style={{ fontSize: '1rem', color: '#0369A1' }}>{formatCurrency(livePreviewEdit.companyPayout)}</strong>
              </div>
              <div>
                <div className="text-xs text-muted">Thực nhận (Cột Q):</div>
                <strong style={{ fontSize: '1.25rem', color: '#047857' }}>{formatCurrency(livePreviewEdit.netSalary)}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 resp-modal-footer">
              <button type="button" onClick={() => setEditingPayslip(null)} className="btn btn-outline">
                Hủy
              </button>
              <button type="submit" disabled={savingEdit} className="btn btn-primary">
                {savingEdit ? 'Đang lưu...' : 'Lưu Dòng Bảng Lương'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
};
