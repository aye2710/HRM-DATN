import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock, Plus, Trash2, X, CheckCircle2, AlertTriangle, Calendar
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { TablePagination, usePagination } from '../../components/common/TablePagination';
import { DateInput } from '../../components/common/DateInput';
import { PageHeader } from '../../components/common/PageHeader';
import { toISODateString, formatDate } from '../../utils/dateUtils';
import {
  MonthNavigator,
  getAuthHeaders,
  getMonthQueryStr,
} from '../../components/attendance/AttendanceShared';

export const EmployeeOT = () => {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [myOtRequests, setMyOtRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [otSummary, setOtSummary] = useState({
    totalRequestedHours: 0,
    totalApprovedHours: 0,
    totalYearApprovedHours: 0,
    monthCap: 40,
    yearCap: 200,
    monthWarningPercent: 0,
  });

  const [showOtModal, setShowOtModal] = useState(false);
  const [submittingOt, setSubmittingOt] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [confirmCancelOt, setConfirmCancelOt] = useState(null);
  const [cancellingOt, setCancellingOt] = useState(false);
  const [otForm, setOtForm] = useState({
    date: toISODateString(now),
    requestHours: 2,
    reason: ''
  });

  const employeeId = localStorage.getItem('employeeId');
  const monthQueryStr = getMonthQueryStr(selectedYear, selectedMonth);

  const fetchOtData = useCallback(async () => {
    setLoading(true);
    if (employeeId) {
      try {
        const [res, holidayRes] = await Promise.all([
          axios.get(`/api/ot/employee/${employeeId}?month=${monthQueryStr}`, { headers: getAuthHeaders() }),
          axios.get('/api/holidays', { headers: getAuthHeaders() }).catch(() => ({ data: [] }))
        ]);
        setMyOtRequests(res.data?.requests || []);
        if (res.data?.summary) setOtSummary(res.data.summary);
        if (Array.isArray(holidayRes.data)) setHolidays(holidayRes.data);
      } catch (e) {
        console.error(e);
        setMyOtRequests([]);
        toast.error(e.response?.data?.error || 'Không thể tải dữ liệu làm thêm giờ (OT)');
      }
    }
    setLoading(false);
  }, [employeeId, monthQueryStr]);

  const holidaySet = useMemo(
    () => new Set(holidays.map(h => toISODateString(h.date)).filter(Boolean)),
    [holidays]
  );

  const todayIso = toISODateString(new Date());

  const getOtMultiplierInfo = (otOrDate) => {
    const rawDate = otOrDate && typeof otOrDate === 'object' && !(otOrDate instanceof Date) ? otOrDate.date : otOrDate;
    const dStr = toISODateString(rawDate);
    if (!dStr) return { label: 'Ngày thường (150%)', bg: '#EFF6FF', color: '#1D4ED8', localMidday: null };
    const [y, m, d] = dStr.split('-').map(Number);
    const localMidday = new Date(y, m - 1, d, 12, 0, 0);

    if (otOrDate && typeof otOrDate === 'object' && otOrDate.otRate) {
      const rate = Number(otOrDate.otRate);
      const label = otOrDate.dayTypeLabel || (rate === 300 ? 'Ngày Lễ (300%)' : rate === 200 ? 'Ngày nghỉ tuần (200%)' : 'Ngày thường (150%)');
      if (rate >= 300) return { label, bg: '#FEF2F2', color: '#DC2626', localMidday };
      if (rate >= 200) return { label, bg: '#FFFBEB', color: '#B45309', localMidday };
      return { label, bg: '#EFF6FF', color: '#1D4ED8', localMidday };
    }

    const isHoliday = holidaySet.has(dStr);
    const isWeekend = localMidday.getDay() === 0 || localMidday.getDay() === 6;
    if (isHoliday) return { label: 'Ngày Lễ (Hệ số 300%)', bg: '#FEF2F2', color: '#DC2626', localMidday };
    if (isWeekend) return { label: 'Cuối tuần (Hệ số 200%)', bg: '#FFFBEB', color: '#B45309', localMidday };
    return { label: 'Ngày thường (Hệ số 150%)', bg: '#EFF6FF', color: '#1D4ED8', localMidday };
  };

  useEffect(() => {
    fetchOtData();
  }, [fetchOtData]);

  const filteredOtRequests = useMemo(() => {
    if (statusFilter === 'ALL') return myOtRequests;
    return myOtRequests.filter(r => r.status === statusFilter);
  }, [myOtRequests, statusFilter]);

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedOtRequests,
    resetPage,
  } = usePagination(filteredOtRequests, 10);

  useEffect(() => {
    resetPage();
  }, [selectedMonth, selectedYear, statusFilter, resetPage]);

  const pendingCount = useMemo(
    () => myOtRequests.filter(r => r.status === 'PENDING').length,
    [myOtRequests]
  );

  const handleSubmitOt = async (e) => {
    e.preventDefault();
    if (!otForm.date || !otForm.requestHours) {
      return toast.error('Vui lòng chọn ngày và số giờ làm thêm!');
    }
    if (otForm.date < toISODateString(new Date())) {
      return toast.error('Không được đăng ký làm thêm giờ (OT) cho ngày trong quá khứ!');
    }
    if (Number(otForm.requestHours) <= 0 || Number(otForm.requestHours) > 12) {
      return toast.error('Số giờ làm thêm phải từ 0.5h đến 4h (ngày thường) hoặc tối đa 12h (ngày nghỉ tuần / lễ theo Điều 107 BLLĐ 2019)!');
    }
    setSubmittingOt(true);
    try {
      const res = await axios.post(
        '/api/ot',
        {
          employeeId,
          date: otForm.date,
          requestHours: Number(otForm.requestHours),
          reason: otForm.reason.trim() || 'Làm thêm theo yêu cầu tiến độ dự án'
        },
        { headers: getAuthHeaders() }
      );
      toast.success(res.data.message || 'Đăng ký làm thêm giờ thành công, đang chờ Quản lý phê duyệt!');
      if (res.data.warning) {
        toast(res.data.warning, { icon: '⚠️', duration: 6000 });
      }
      setShowOtModal(false);
      setOtForm({ date: toISODateString(new Date()), requestHours: 2, reason: '' });
      await fetchOtData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi gửi đăng ký OT');
    } finally {
      setSubmittingOt(false);
    }
  };

  const handleCancelOt = async (id) => {
    if (cancellingOt) return;
    setCancellingOt(true);
    try {
      await axios.delete(`/api/ot/${id}`, { headers: getAuthHeaders() });
      toast.success('Đã hủy đăng ký làm thêm!');
      setConfirmCancelOt(null);
      await fetchOtData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi hủy đăng ký OT');
    } finally {
      setCancellingOt(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {/* Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Clock size={20} />}
        iconBg="#F5F3FF"
        iconColor="#7C3AED"
        title="Đăng Ký & Theo Dõi Làm Thêm Giờ (OT)"
        subtitle="Chính sách Điều 107 BLLĐ 2019: Ngày thường 150%, Cuối tuần 200%, Lễ tết 300% lương."
        actions={
          <>
            <MonthNavigator
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              onSelectMonth={setSelectedMonth}
              onSelectYear={setSelectedYear}
              allowFuture={true}
            />
            <button
              onClick={() => {
                setOtForm({ date: toISODateString(new Date()), requestHours: 2, reason: '' });
                setShowOtModal(true);
              }}
              className="btn btn-primary"
              style={{ height: 34, padding: '0 0.9rem', fontSize: '0.8rem', fontWeight: 700, backgroundColor: '#7C3AED', borderColor: '#7C3AED' }}
            >
              <Plus size={15} /> Đăng ký OT mới
            </button>
          </>
        }
      />

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem' }}>
        <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>Tổng giờ đăng ký T{selectedMonth}/{selectedYear}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#6D28D9' }}>{otSummary.totalRequestedHours || 0}h</div>
          </div>
          <Clock size={20} color="#7C3AED" />
        </div>
        <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>Đã duyệt tháng (trần {otSummary.monthCap || 40}h)</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#15803D' }}>
                {otSummary.totalApprovedHours || 0}h / {otSummary.monthCap || 40}h
              </div>
            </div>
            <CheckCircle2 size={20} color="#15803D" />
          </div>
          <div style={{ width: '100%', height: 6, backgroundColor: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              width: `${Math.min(100, Math.round(((otSummary.totalApprovedHours || 0) / (otSummary.monthCap || 40)) * 100))}%`,
              height: '100%',
              backgroundColor: (otSummary.totalApprovedHours || 0) >= (otSummary.monthCap || 40) * 0.8 ? '#F59E0B' : '#10B981',
              borderRadius: '999px'
            }} />
          </div>
        </div>
        <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>Lũy kế năm {selectedYear} (trần {otSummary.yearCap || 200}h)</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F172A' }}>
                {otSummary.totalYearApprovedHours || 0}h / {otSummary.yearCap || 200}h
              </div>
            </div>
            <Calendar size={20} color="#2563EB" />
          </div>
          <div style={{ width: '100%', height: 6, backgroundColor: '#E2E8F0', borderRadius: '999px', overflow: 'hidden' }}>
            <div style={{
              width: `${Math.min(100, Math.round(((otSummary.totalYearApprovedHours || 0) / (otSummary.yearCap || 200)) * 100))}%`,
              height: '100%',
              backgroundColor: '#2563EB',
              borderRadius: '999px'
            }} />
          </div>
        </div>
        <div className="card" style={{ padding: '0.9rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>Đơn đang chờ duyệt</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#D97706' }}>{pendingCount} đơn</div>
          </div>
          <AlertTriangle size={20} color="#D97706" />
        </div>
      </div>

      {/* Bảng lịch sử OT */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        border: '1px solid #E2E8F0',
        overflow: 'hidden'
      }}>
        <div className="resp-card-pad" style={{
          padding: '0.8rem 1.25rem',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          backgroundColor: '#FAF5FF'
        }}>
          <div>
            <strong style={{ fontSize: '0.95rem', color: '#581C87' }}>
              Lịch sử Đăng ký Làm thêm giờ (OT) Tháng {selectedMonth}/{selectedYear} ({filteredOtRequests.length})
            </strong>
            <div style={{ fontSize: '0.73rem', color: '#6B21A8' }}>
              Giới hạn tối đa 4h/ngày • 40h/tháng • 200h/năm (mọi OT phải đăng ký trước khi làm)
            </div>
          </div>
          <div className="resp-wrap resp-full" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {otSummary.isMonthWarning && (
              <span style={{ fontSize: '0.76rem', backgroundColor: '#FFFBEB', border: '1px solid #FCD34D', padding: '3px 10px', borderRadius: '6px', color: '#B45309', fontWeight: 700 }}>
                ⚠️ Cảnh báo: Đạt {otSummary.monthWarningPercent || 80}% hạn mức OT tháng
              </span>
            )}
            <select
              className="form-input resp-select-safe"
              style={{ width: 'auto', minWidth: 160, height: 34, fontSize: '0.8rem' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PENDING">Chờ duyệt</option>
              <option value="APPROVED">Đã phê duyệt</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.7rem 1.1rem', textAlign: 'left', fontWeight: 700 }}>Ngày làm OT</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Phân loại ngày / Hệ số</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>Giờ đăng ký</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Quẹt ra thực tế</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>Giờ nghiệm thu</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Lý do làm thêm</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>Trạng thái</th>
                <th style={{ padding: '0.7rem 1.1rem', textAlign: 'right', fontWeight: 700 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
                    Đang tải lịch sử OT...
                  </td>
                </tr>
              ) : filteredOtRequests.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
                    Chưa có đăng ký làm thêm giờ (OT) nào trong tháng {selectedMonth}/{selectedYear}.
                  </td>
                </tr>
              ) : (
                paginatedOtRequests.map(ot => {
                  const mult = getOtMultiplierInfo(ot);
                  return (
                    <tr key={ot.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '0.7rem 1.1rem', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap' }}>
                        {mult.localMidday ? mult.localMidday.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : formatDate(ot.date)}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', whiteSpace: 'nowrap' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          backgroundColor: mult.bg,
                          color: mult.color
                        }}>
                          {mult.label}
                        </span>
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700, color: '#334155' }}>
                        {Number(ot.requestHours).toFixed(1)}h
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', whiteSpace: 'nowrap' }}>
                        {ot.crossCheck ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.78rem', color: '#1E293B' }}>
                              {ot.crossCheck.checkOutFormatted ? `🚪 ${ot.crossCheck.checkOutFormatted}` : 'Chưa có'}
                              {ot.crossCheck.stayHours > 0 && ` (${ot.crossCheck.stayHours}h sau ca)`}
                            </span>
                            <span style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color:
                                ot.crossCheck.complianceStatus === 'QUALIFIED' ? '#15803D' :
                                  ot.crossCheck.complianceStatus === 'UNDER_HOURS' ? '#B45309' :
                                    ot.crossCheck.complianceStatus === 'ZERO_OT' ? '#B91C1C' :
                                      ot.crossCheck.complianceStatus === 'NO_CHECKOUT' ? '#B91C1C' : '#64748B'
                            }}>
                              {ot.crossCheck.complianceTitle}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: '#94A3B8' }}>—</span>
                        )}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700, color: ot.status === 'APPROVED' ? '#15803D' : '#64748B' }}>
                        {ot.status === 'APPROVED' ? `${Number(ot.actualHours ?? ot.requestHours).toFixed(1)}h` : '—'}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', color: '#334155' }}>
                        {ot.reason || 'Làm thêm tiến độ dự án'}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: ot.status === 'APPROVED' ? '#DCFCE7' : ot.status === 'REJECTED' ? '#FEE2E2' : '#FEF3C7',
                          color: ot.status === 'APPROVED' ? '#15803D' : ot.status === 'REJECTED' ? '#B91C1C' : '#B45309'
                        }}>
                          {ot.status === 'APPROVED' ? 'Đã phê duyệt' : ot.status === 'REJECTED' ? 'Từ chối' : 'Chờ quản lý duyệt'}
                        </span>
                      </td>
                      <td style={{ padding: '0.7rem 1.1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {ot.status === 'PENDING' ? (
                          <button
                            onClick={() => setConfirmCancelOt(ot)}
                            className="btn btn-outline resp-touch-btn"
                            style={{ height: 26, padding: '0 0.5rem', fontSize: '0.72rem', color: '#EF4444', borderColor: '#FECACA' }}
                            title="Hủy đơn OT"
                          >
                            <Trash2 size={13} /> Hủy
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: '#94A3B8' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && (
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="đơn OT"
          />
        )}
      </div>

      {/* Modal Đăng ký OT */}
      {showOtModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          backgroundColor: 'rgba(15, 23, 42, 0.5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div className="resp-modal-box" style={{
            backgroundColor: '#FFFFFF', borderRadius: '0.75rem',
            width: '100%', maxWidth: 480, overflow: 'hidden',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
          }}>
            <div className="resp-modal-header resp-wrap" style={{
              padding: '1rem 1.25rem', borderBottom: '1px solid #E2E8F0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              backgroundColor: '#FAF5FF'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} color="#7C3AED" />
                <strong style={{ fontSize: '0.95rem', color: '#581C87' }}>Đăng ký Làm thêm giờ (OT)</strong>
              </div>
              <button
                type="button"
                onClick={() => setShowOtModal(false)}
                className="resp-modal-close"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitOt} className="resp-modal-body" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{
                backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '0.5rem',
                padding: '0.75rem 0.9rem', fontSize: '0.74rem', color: '#334155', lineHeight: 1.5
              }}>
                <div style={{ fontWeight: 800, color: '#1E293B', marginBottom: 4 }}>
                  📌 Quy định Giới hạn OT Công ty LLA (Căn cứ Đ.107 BLLĐ 2019):
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div>• <strong>Theo ngày:</strong> Tối đa <strong>4 giờ/ngày thường</strong>; tối đa <strong>12 giờ/ngày nghỉ tuần hoặc lễ tết</strong>.</div>
                  <div>• <strong>Theo tháng:</strong> Tối đa <strong>40 giờ/tháng</strong> (cảnh báo khi đạt 80% = 32h và 100%).</div>
                  <div>• <strong>Theo năm:</strong> Tối đa <strong>200 giờ/năm</strong>.</div>
                </div>
                <div style={{ marginTop: 6, color: '#B45309', fontWeight: 600, fontSize: '0.72rem', backgroundColor: '#FFFBEB', padding: '4px 8px', borderRadius: '4px', border: '1px solid #FDE68A' }}>
                  ⚠️ Lưu ý: Không được đăng ký OT cho ngày quá khứ — mọi OT phải đăng ký trước khi thực hiện.
                </div>
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem', color: '#334155', marginBottom: '0.25rem', display: 'block' }}>
                  Ngày làm thêm <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <DateInput
                  className="form-input w-full"
                  min={todayIso}
                  value={otForm.date}
                  onChange={e => setOtForm({ ...otForm, date: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem', color: '#334155', marginBottom: '0.25rem', display: 'block' }}>
                  Số giờ làm thêm (tối đa 4h ngày thường, 12h nghỉ tuần/lễ) <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="12"
                  className="form-input w-full"
                  value={otForm.requestHours}
                  onChange={e => setOtForm({ ...otForm, requestHours: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '0.8rem', color: '#334155', marginBottom: '0.25rem', display: 'block' }}>
                  Lý do làm thêm giờ <span style={{ color: '#EF4444' }}>*</span>
                </label>
                <textarea
                  className="form-input w-full"
                  rows={3}
                  placeholder="Ví dụ: Hỗ trợ triển khai Release hệ thống phiên bản mới / Xử lý sự cố tồn đọng..."
                  value={otForm.reason}
                  onChange={e => setOtForm({ ...otForm, reason: e.target.value })}
                  required
                />
              </div>

              <div className="resp-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setShowOtModal(false)} className="btn btn-outline">
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submittingOt}
                  className="btn btn-primary"
                  style={{ backgroundColor: '#7C3AED', borderColor: '#7C3AED' }}
                >
                  {submittingOt ? 'Đang gửi...' : 'Gửi đăng ký OT'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {confirmCancelOt && createPortal(
        <div className="modal-overlay resp-modal-overlay" onClick={() => setConfirmCancelOt(null)}>
          <div className="modal-card resp-modal-box" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header resp-modal-header">
              <strong style={{ fontSize: '1rem', color: '#0F172A' }}>Xác nhận hủy đơn OT</strong>
              <button onClick={() => setConfirmCancelOt(null)} className="resp-modal-close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
                <X size={18} />
              </button>
            </div>
            <div className="resp-modal-body" style={{ padding: '1.1rem 1.25rem', fontSize: '0.875rem', color: '#334155', lineHeight: 1.5 }}>
              Bạn có chắc chắn muốn hủy đăng ký làm thêm giờ ngày{' '}
              <strong>{formatDate(confirmCancelOt.date)}</strong> ({Number(confirmCancelOt.requestHours).toFixed(1)}h)?
            </div>
            <div className="resp-modal-footer" style={{ padding: '0.85rem 1.25rem', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', backgroundColor: '#F8FAFC' }}>
              <button type="button" onClick={() => setConfirmCancelOt(null)} className="btn btn-outline" disabled={cancellingOt}>
                Giữ lại
              </button>
              <button
                type="button"
                onClick={() => handleCancelOt(confirmCancelOt.id)}
                disabled={cancellingOt}
                className="btn btn-primary"
                style={{ backgroundColor: '#EF4444', borderColor: '#EF4444' }}
              >
                {cancellingOt ? 'Đang hủy...' : 'Xác nhận hủy'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

