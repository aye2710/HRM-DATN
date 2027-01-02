import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { 
  CalendarClock, Search, Plus, Filter, Lock, Unlock, PlayCircle, Calculator,
  Trash2, Eye, RefreshCw, Banknote, Users, X, Check, ArrowRight
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { PageHeader } from '../../../components/common/PageHeader';

export const PayrollPeriods = () => {
  const navigate = useNavigate();
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [calculatingId, setCalculatingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Modal tạo kỳ lương
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newMonth, setNewMonth] = useState(new Date().getMonth() + 1);
  const [newYear, setNewYear] = useState(new Date().getFullYear());
  const [standardWorkingDays, setStandardWorkingDays] = useState(26);
  const [autoGenerate, setAutoGenerate] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchPeriods = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/payroll/periods');
      setPeriods(res.data || []);
    } catch (error) {
      console.error(error);
      toast.error('Không thể tải danh sách kỳ lương');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPeriods();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  useEffect(() => {
    if (!showCreateModal) return;
    let active = true;
    axios.get(`/api/payroll/period/info?month=${newMonth}&year=${newYear}`)
      .then(res => {
        if (active && res.data?.standardWorkingDays) {
          setStandardWorkingDays(Number(res.data.standardWorkingDays));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [showCreateModal, newMonth, newYear]);

  const formatCurrency = (val) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(val) || 0);
  };

  // Tạo Kỳ Lương Mới
  const handleCreatePeriod = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const stdDays = Number(standardWorkingDays);
    if (!Number.isFinite(stdDays) || stdDays < 1 || stdDays > 31) {
      return toast.error('Số ngày công chuẩn phải nằm trong khoảng từ 1 đến 31.');
    }
    setSubmitting(true);
    try {
      await axios.post('/api/payroll/periods', {
        month: Number(newMonth),
        year: Number(newYear),
        standardWorkingDays: Number(standardWorkingDays)
      });

      toast.success(`Đã tạo kỳ lương Tháng ${newMonth}/${newYear} thành công!`);

      // Nếu chọn tự động tính toán luôn (truyền nguyên ngày công chuẩn vừa khai báo)
      if (autoGenerate) {
        try {
          const genRes = await axios.post('/api/payroll/generate', {
            month: Number(newMonth),
            year: Number(newYear),
            standardWorkingDays: stdDays
          });
          toast.success(genRes.data.message || 'Đã tự động tính toán bảng lương!');
        } catch (err) {
          toast.error('Kỳ lương đã tạo nhưng tính toán lương gặp sự cố');
        }
      }

      setShowCreateModal(false);
      fetchPeriods();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi tạo kỳ lương mới');
    } finally {
      setSubmitting(false);
    }
  };

  // Tính lại lương (Run calculation)
  const handleCalculate = async (period) => {
    if (period.status === 'LOCKED') {
      return toast.error(`Kỳ lương ${period.name} đã bị KHÓA SỔ. Cần mở khóa trước khi chạy lại!`);
    }

    setCalculatingId(period.id);
    try {
      const res = await axios.post('/api/payroll/generate', {
        month: period.month,
        year: period.year
      });
      toast.success(res.data.message || `Đã tính toán bảng lương cho ${period.name}`);
      fetchPeriods();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi tính lương');
    } finally {
      setCalculatingId(null);
    }
  };

  // Khóa / Mở Khóa Kỳ Lương (có đối soát pre-lock-check giống màn hình Bảng lương)
  const handleToggleLock = async (period) => {
    if (togglingId) return;
    const isLocked = period.status === 'LOCKED';
    const actionText = isLocked ? 'MỞ KHÓA' : 'KHÓA SỔ';
    const confirmText = isLocked
      ? `Bạn có chắc muốn MỞ KHÓA ${period.name}? (Dữ liệu chấm công và lương có thể được sửa và tính lại)`
      : `Bạn có chắc muốn KHÓA SỔ ${period.name}? (Sau khi khóa, dữ liệu công và lương sẽ chuyển sang Read-Only để chi trả ngân hàng)`;

    let preLockHtml = '';
    if (!isLocked) {
      try {
        const checkRes = await axios.get(`/api/payroll/period/pre-lock-check?month=${period.month}&year=${period.year}`);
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
            <p style="margin-bottom:8px;color:#475569;">Hệ thống đã tự động rà soát <strong>${period.name}</strong> trước khi chốt cứng:</p>
            <div style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
              ${rows.map(r => `
                <div style="display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-bottom:1px solid #F1F5F9;background:${r.warn ? '#FFFBEB' : '#F8FAFC'};">
                  <span style="color:#334155;">${r.warn ? '⚠️' : '✅'} ${r.label}</span>
                  <strong style="color:${r.warn ? '#B45309' : '#0F766E'};white-space:nowrap;">${r.val}</strong>
                </div>
              `).join('')}
            </div>
            <p style="margin-top:8px;font-size:0.78rem;color:#64748B;">Sau khi khóa sổ, dữ liệu bảng lương và công của ${period.name} sẽ chuyển sang chế độ chỉ đọc.</p>
          </div>
        `;
      } catch {
        preLockHtml = '';
      }
    }

    const result = await Swal.fire({
      title: `${actionText} Kỳ Lương?`,
      ...(preLockHtml ? { html: preLockHtml, width: 580 } : { text: confirmText }),
      icon: isLocked ? 'info' : 'warning',
      showCancelButton: true,
      confirmButtonText: `${actionText} ngay`,
      cancelButtonText: 'Hủy',
      confirmButtonColor: isLocked ? '#0284c7' : '#ef4444'
    });

    if (result.isConfirmed) {
      setTogglingId(period.id);
      try {
        const nextStatus = isLocked ? 'DRAFT' : 'LOCKED';
        await axios.post('/api/payroll/period/toggle-lock', {
          month: period.month,
          year: period.year,
          status: nextStatus
        });
        toast.success(`Đã ${actionText} ${period.name} thành công!`);
        fetchPeriods();
      } catch (err) {
        toast.error(err.response?.data?.error || 'Lỗi khi thay đổi trạng thái kỳ lương');
      } finally {
        setTogglingId(null);
      }
    }
  };

  // Xóa Kỳ Lương
  const handleDeletePeriod = async (period) => {
    if (deletingId) return;
    if (period.status === 'LOCKED') {
      return toast.error('Kỳ lương đã khóa sổ, không được phép xóa!');
    }

    const result = await Swal.fire({
      title: `Xóa ${period.name}?`,
      text: `Toàn bộ ${period.employees} phiếu lương trong kỳ này sẽ bị xóa vĩnh viễn!`,
      icon: 'error',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý xóa',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#ef4444'
    });

    if (result.isConfirmed) {
      setDeletingId(period.id);
      try {
        await axios.delete(`/api/payroll/periods/${period.id}`);
        toast.success(`Đã xóa ${period.name}`);
        fetchPeriods();
      } catch (err) {
        toast.error(err.response?.data?.error || 'Lỗi khi xóa kỳ lương');
      } finally {
        setDeletingId(null);
      }
    }
  };

  // Điều hướng xem bảng lương chi tiết
  const handleViewPayslips = (period) => {
    navigate(`/internal/payroll/payslips?month=${period.month}&year=${period.year}`);
  };

  const sortedPeriods = useMemo(() => {
    return [...periods].sort((a, b) => {
      const timeA = Number(a.year || 0) * 100 + Number(a.month || 0);
      const timeB = Number(b.year || 0) * 100 + Number(b.month || 0);
      return timeB - timeA;
    });
  }, [periods]);

  // Lọc và sắp xếp danh sách chính xác theo tháng/năm giảm dần (Kỳ mới nhất luôn ở trên cùng)
  const filteredPeriods = useMemo(() => {
    return sortedPeriods.filter(p => {
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q || (p.name || '').toLowerCase().includes(q) || (p.monthYear || '').includes(q);
      const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [sortedPeriods, searchTerm, statusFilter]);

  // Phân trang
  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems: totalRecords,
    totalPages,
    paginatedItems: currentPeriods,
  } = usePagination(filteredPeriods, 10);

  // Số liệu tổng hợp
  const totalCount = periods.length;
  const draftCount = periods.filter(p => p.status === 'DRAFT').length;
  const lockedCount = periods.filter(p => p.status === 'LOCKED').length;
  const latestNet = sortedPeriods.length > 0 ? sortedPeriods[0].totalNet : 0;

  return (
    <div className="flex-col gap-5 animate-fade-in" style={{ padding: '0 0.5rem' }}>
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<CalendarClock size={20} />}
        title="Quản lý Chu kỳ Lương & Khóa sổ"
        subtitle="Khởi tạo kỳ tính lương hàng tháng, đối soát chấm công, tính toán bảng lương tự động và chốt số liệu giải ngân."
        actions={
          <>
            <button 
              onClick={fetchPeriods} 
              className="btn btn-outline" 
              style={{ height: 36, fontSize: '0.8125rem', borderColor: 'var(--border)', backgroundColor: '#FFFFFF' }} 
              title="Làm mới"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Làm mới</span>
            </button>
            <button 
              onClick={() => setShowCreateModal(true)} 
              className="btn flex items-center gap-1.5" 
              style={{ height: 36, fontSize: '0.8125rem', backgroundColor: '#0F766E', color: '#FFFFFF', border: 'none', fontWeight: 600 }}
            >
              <Plus size={16} />
              <span>Tạo Kỳ Lương Mới</span>
            </button>
          </>
        }
      />

      {/* 2. Thanh Tóm tắt Tài chính & Trạng thái Chu kỳ (Financial Summary Bar - Chuẩn Enterprise) */}
      <div 
        className="resp-grid-2 resp-grid-2-xs1"
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(4, 1fr)', 
          backgroundColor: '#FFFFFF', 
          borderRadius: '0.5rem', 
          border: '1px solid var(--border)',
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          overflow: 'hidden'
        }}
      >
        <div className="resp-kpi-border-reset" style={{ padding: '1rem 1.25rem', borderRight: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
            Tổng số kỳ lương đã lập
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
            {totalCount} <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-muted)' }}>chu kỳ</span>
          </div>
        </div>

        <div className="resp-kpi-border-reset" style={{ padding: '1rem 1.25rem', borderRight: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#B45309', marginBottom: '0.35rem' }}>
            Kỳ đang mở (Bản nháp)
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#D97706', fontVariantNumeric: 'tabular-nums' }}>
            {draftCount} <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-muted)' }}>kỳ có thể chỉnh sửa</span>
          </div>
        </div>

        <div className="resp-kpi-border-reset" style={{ padding: '1rem 1.25rem', borderRight: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#15803D', marginBottom: '0.35rem' }}>
            Kỳ đã khóa sổ (Chốt chi)
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#16A34A', fontVariantNumeric: 'tabular-nums' }}>
            {lockedCount} <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--text-muted)' }}>kỳ read-only</span>
          </div>
        </div>

        <div className="resp-kpi-border-reset" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
            Thực chi kỳ gần nhất (Lương Net)
          </div>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0F766E', fontVariantNumeric: 'tabular-nums' }}>
            {formatCurrency(latestNet)}
          </div>
        </div>
      </div>

      {/* 3. Bảng Dữ Liệu & Bộ Lọc Kèm Phan Trang */}
      <div 
        style={{ 
          backgroundColor: '#FFFFFF', 
          borderRadius: '0.5rem', 
          border: '1px solid var(--border)',
          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
          overflow: 'hidden'
        }}
      >
        <div className="p-4 flex justify-between items-center gap-4 flex-wrap resp-filter-bar" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex gap-3 items-center resp-filter-item" style={{ flex: 1, minWidth: '280px', maxWidth: '420px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Tìm theo tên kỳ (VD: 10/2026)..." 
                className="form-input"
                style={{ paddingLeft: '2.4rem', height: 38 }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button 
                  onClick={() => setSearchTerm('')}
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-2 items-center resp-filter-item resp-wrap">
            <span className="text-xs text-muted font-medium">Trạng thái:</span>
            <select 
              className="form-input resp-select-safe" 
              style={{ width: 'auto', height: 38, padding: '0 0.75rem', fontSize: '0.85rem' }}
              value={statusFilter} 
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái ({periods.length})</option>
              <option value="DRAFT">Bản nháp (Đang mở)</option>
              <option value="LOCKED">Đã khóa sổ</option>
            </select>
          </div>
        </div>

        <div className="table-container" style={{ margin: 0, borderRadius: 0 }}>
          <table className="resp-table-min">
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                <th>KỲ TÍNH LƯƠNG</th>
                <th>CÔNG CHUẨN</th>
                <th>SỐ NHÂN SỰ</th>
                <th>TỔNG QUỸ GROSS</th>
                <th>THỰC LÃNH (NET)</th>
                <th>TRẠNG THÁI</th>
                <th className="text-center" style={{ width: '180px' }}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center p-12 text-muted">
                    <RefreshCw size={24} className="animate-spin mx-auto mb-2" />
                    Đang tải danh sách kỳ lương...
                  </td>
                </tr>
              ) : currentPeriods.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center p-12 text-muted">
                    Không tìm thấy kỳ lương nào. Hãy bấm <strong>"+ Tạo Kỳ Lương Mới"</strong> để bắt đầu.
                  </td>
                </tr>
              ) : (
                currentPeriods.map(period => (
                  <tr key={period.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg" style={{ backgroundColor: period.status === 'LOCKED' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(234, 179, 8, 0.12)' }}>
                          <CalendarClock size={18} color={period.status === 'LOCKED' ? 'var(--success)' : 'var(--warning)'} />
                        </div>
                        <div className="flex-col">
                          <span style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.9rem' }}>
                            {period.name}
                          </span>
                          <span className="text-xs text-muted">Tháng {period.month} Năm {period.year}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="badge badge-info font-bold">{period.standardWorkingDays || 26} ngày</span>
                    </td>

                    <td>
                      <div className="flex items-center gap-1.5 font-bold text-main">
                        <Users size={14} color="var(--text-muted)" />
                        <span>{period.employees}</span>
                        <span className="text-xs text-muted font-normal">nhân sự</span>
                      </div>
                    </td>

                    <td>
                      <span className="money-text font-semibold text-main">{formatCurrency(period.totalGross)}</span>
                    </td>

                    <td>
                      <span className="money-text font-bold" style={{ color: 'var(--success)', fontSize: '0.95rem' }}>
                        {formatCurrency(period.totalNet)}
                      </span>
                    </td>

                    <td>
                      {period.status === 'LOCKED' ? (
                        <span className="badge badge-danger flex items-center gap-1 font-bold" style={{ width: 'fit-content' }}>
                          <Lock size={12} /> ĐÃ KHÓA SỔ
                        </span>
                      ) : (
                        <span className="badge badge-warning flex items-center gap-1 font-bold" style={{ width: 'fit-content' }}>
                          <PlayCircle size={12} /> BẢN NHÁP (MỞ)
                        </span>
                      )}
                    </td>

                    <td className="text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* 1. Xem bảng lương chi tiết */}
                        <button 
                          onClick={() => handleViewPayslips(period)}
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
                          title={`Xem Bảng lương Tháng ${period.month}/${period.year}`}
                        >
                          <Eye size={15} />
                        </button>

                        {/* 2. Chạy / Tính toán lại lương */}
                        <button 
                          onClick={() => handleCalculate(period)}
                          disabled={period.status === 'LOCKED' || calculatingId === period.id}
                          className="btn btn-outline"
                          style={{ 
                            width: 32, 
                            height: 32, 
                            padding: 0, 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            borderRadius: '8px', 
                            color: period.status === 'LOCKED' ? 'var(--text-muted)' : '#D97706',
                            borderColor: period.status === 'LOCKED' ? '#E2E8F0' : '#FDE68A',
                            backgroundColor: period.status === 'LOCKED' ? '#F8FAFC' : '#FFFBEB',
                            cursor: period.status === 'LOCKED' ? 'not-allowed' : 'pointer'
                          }}
                          title={period.status === 'LOCKED' ? "Kỳ đã khóa sổ" : `Tính toán lại lương Tháng ${period.month}/${period.year}`}
                        >
                          <Calculator size={15} className={calculatingId === period.id ? 'animate-spin' : ''} />
                        </button>

                        {/* 3. Khóa / Mở Khóa */}
                        <button 
                          onClick={() => handleToggleLock(period)}
                          disabled={togglingId === period.id}
                          className="btn btn-outline"
                          style={{ 
                            width: 32, 
                            height: 32, 
                            padding: 0, 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            borderRadius: '8px', 
                            color: period.status === 'LOCKED' ? '#0284C7' : '#EF4444',
                            borderColor: period.status === 'LOCKED' ? '#BAE6FD' : '#FECACA',
                            backgroundColor: period.status === 'LOCKED' ? '#F0F9FF' : '#FEF2F2',
                            opacity: togglingId === period.id ? 0.6 : 1
                          }}
                          title={period.status === 'LOCKED' ? "Mở khóa sổ kỳ lương này" : "Khóa sổ kỳ lương này"}
                        >
                          {period.status === 'LOCKED' ? <Unlock size={15} /> : <Lock size={15} />}
                        </button>

                        {/* 4. Xóa (chỉ xóa khi DRAFT) */}
                        {period.status === 'DRAFT' && (
                          <button 
                            onClick={() => handleDeletePeriod(period)}
                            disabled={deletingId === period.id}
                            className="btn btn-outline"
                            style={{ 
                              width: 32, 
                              height: 32, 
                              padding: 0, 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              justifyContent: 'center', 
                              borderRadius: '8px', 
                              color: '#DC2626',
                              borderColor: '#FCA5A5',
                              backgroundColor: '#FFF1F2',
                              opacity: deletingId === period.id ? 0.6 : 1
                            }}
                            title="Xóa kỳ lương này (Chỉ xóa được khi là Bản nháp)"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 4. Thanh Phân Trang */}
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalRecords}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="kỳ lương"
        />
      </div>

      {/* 5. MODAL TẠO KỲ LƯƠNG MỚI (React Portal Full Screen Backdrop) */}
      {showCreateModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '1rem'
        }}>
          <div className="card animate-fade-in resp-modal-box resp-modal-pad" style={{
            width: '100%',
            maxWidth: '520px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.25)',
            borderRadius: '16px',
            padding: '2rem',
            color: '#0F172A'
          }}>
            <div className="flex justify-between items-center mb-6 resp-wrap" style={{ borderBottom: '1px solid #E2E8F0', paddingBottom: '1rem' }}>
              <div className="flex items-center gap-3 resp-minw-0">
                <div className="p-2.5 rounded-xl resp-shrink-0" style={{ backgroundColor: '#EFF6FF' }}>
                  <CalendarClock size={24} color="#2563EB" />
                </div>
                <div className="resp-minw-0">
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#0F172A' }}>
                    Khởi Tạo Kỳ Lương Mới
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: '#64748B', margin: 0 }}>Thiết lập chu kỳ tính công &amp; trả lương doanh nghiệp</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn btn-outline resp-modal-close" 
                style={{ padding: '0.4rem', border: 'none', borderRadius: '50%' }}
              >
                <X size={20} color="#64748B" />
              </button>
            </div>

            <form onSubmit={handleCreatePeriod} className="flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 600, color: '#334155' }}>
                    Tháng <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <select 
                    className="form-input"
                    value={newMonth}
                    onChange={e => setNewMonth(Number(e.target.value))}
                    required
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                      <option key={m} value={m}>Tháng {m}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 600, color: '#334155' }}>
                    Năm <span style={{ color: '#EF4444' }}>*</span>
                  </label>
                  <select 
                    className="form-input"
                    value={newYear}
                    onChange={e => setNewYear(Number(e.target.value))}
                    required
                  >
                    {(() => {
                      const curY = new Date().getFullYear();
                      return [curY - 1, curY, curY + 1].map(y => (
                        <option key={y} value={y}>{y}</option>
                      ));
                    })()}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600, color: '#334155' }}>
                  Số ngày công chuẩn trong tháng (Standard Days)
                </label>
                <div className="flex items-center gap-3">
                  <input 
                    type="number"
                    min="1"
                    max="31"
                    className="form-input"
                    value={standardWorkingDays}
                    onChange={e => setStandardWorkingDays(e.target.value)}
                    required
                  />
                  <span className="text-sm" style={{ whiteSpace: 'nowrap', color: '#475569' }}>ngày làm việc</span>
                </div>
                <span className="text-xs mt-1 block" style={{ color: '#64748B' }}>
                  Công chuẩn tự động tính theo số ngày làm việc T2–T6 + Thứ 7 cách tuần (mặc định ~26 công/tháng).
                </span>
              </div>

              <div className="p-3 rounded-xl mt-2" style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                <label className="flex items-center gap-3 cursor-pointer" style={{ margin: 0 }}>
                  <input 
                    type="checkbox" 
                    checked={autoGenerate} 
                    onChange={e => setAutoGenerate(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: '#2563EB' }}
                  />
                  <div>
                    <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1E293B' }}>
                      Tự động tính lương cho toàn bộ nhân sự ngay
                    </span>
                    <p className="text-xs mb-0 mt-0.5" style={{ color: '#475569' }}>
                      Hệ thống sẽ quét hợp đồng lao động, dữ liệu chấm công và tính lương Gross/Net tự động.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4 resp-modal-footer" style={{ borderTop: '1px solid #E2E8F0' }}>
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)} 
                  className="btn btn-outline"
                >
                  Hủy bỏ
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary flex items-center gap-2"
                  disabled={submitting}
                >
                  {submitting ? <RefreshCw size={18} className="animate-spin" /> : <Check size={18} />}
                  {submitting ? 'Đang xử lý...' : 'Xác Nhận Tạo Kỳ Lương'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
