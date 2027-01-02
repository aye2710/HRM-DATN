import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock, Cpu, FileText, AlertTriangle, CheckCircle2, Plus, Calendar, List
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { TablePagination, usePagination } from '../../components/common/TablePagination';
import { PageHeader } from '../../components/common/PageHeader';
import { toISODateString, formatDate } from '../../utils/dateUtils';
import {
  MonthNavigator,
  fmtTime,
  getAuthHeaders,
  getLateMinutes,
  getMonthQueryStr,
} from '../../components/attendance/AttendanceShared';

export const EmployeeAttendance = () => {
  const navigate = useNavigate();
  const now = useMemo(() => new Date(), []);
  const [currentTime, setCurrentTime] = useState(now.toLocaleTimeString('vi-VN'));

  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [myAdjustments, setMyAdjustments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('TABLE');
  const [policyConfig, setPolicyConfig] = useState({
    graceMinutes: 5,
    maxLateQuota: 3,
    latePenaltyAmount: 50000,
    minHoursFullDay: 7.5,
    minHoursHalfDay: 3.5,
    shiftStart: '08:00',
    shiftEnd: '17:30',
  });

  const employeeId = localStorage.getItem('employeeId');
  const monthQueryStr = getMonthQueryStr(selectedYear, selectedMonth);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('vi-VN'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const addMinutesToTime = (timeStr, mins) => {
    if (!timeStr || !timeStr.includes(':')) return timeStr;
    const [h, m] = timeStr.split(':').map(Number);
    const total = h * 60 + m + mins;
    const nh = Math.floor(total / 60) % 24;
    const nm = total % 60;
    return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
  };

  const fetchAttendanceData = useCallback(async () => {
    setLoading(true);
    const headers = getAuthHeaders();

    try {
      const [settingsRes, shiftsRes] = await Promise.all([
        axios.get('/api/settings', { headers }).catch(() => ({ data: [] })),
        axios.get('/api/attendance/shifts', { headers }).catch(() => ({ data: [] })),
      ]);
      const map = Object.fromEntries((Array.isArray(settingsRes.data) ? settingsRes.data : []).map(i => [i.key, i.value]));
      const shiftsList = Array.isArray(shiftsRes.data) ? shiftsRes.data : [];
      const activeShift =
        shiftsList.find(s => s.isActive && s.name?.toLowerCase().includes('hành chính')) ||
        shiftsList.find(s => s.isActive && s.startTime === '08:00') ||
        shiftsList.find(s => s.isActive) ||
        shiftsList[0];
      setPolicyConfig({
        graceMinutes: Number(map.LATE_GRACE_PERIOD_MINUTES ?? 5),
        maxLateQuota: Number(map.MAX_LATE_PERMISSION_PER_MONTH ?? 3),
        latePenaltyAmount: Number(map.LATE_PENALTY_AMOUNT ?? 50000),
        minHoursFullDay: Number(map.MIN_HOURS_FULL_DAY ?? 7.5),
        minHoursHalfDay: Number(map.MIN_HOURS_HALF_DAY ?? 3.5),
        shiftStart: activeShift?.startTime || '08:00',
        shiftEnd: activeShift?.endTime || '17:30',
      });
    } catch (e) {
      console.warn('Không tải được tham số chấm công:', e);
    }

    if (employeeId) {
      try {
        const [attRes, adjRes] = await Promise.all([
          axios.get(`/api/attendance/employee/${employeeId}?month=${monthQueryStr}`, { headers }),
          axios.get('/api/attendance/adjustments', { headers }),
        ]);

        const recordsList = Array.isArray(attRes.data) ? attRes.data : (attRes.data?.records || []);
        const todayStr = toISODateString(new Date());
        const validRecords = recordsList.filter(r => r.date && toISODateString(r.date) <= todayStr);

        setAttendanceRecords(validRecords);
        if (Array.isArray(adjRes.data)) setMyAdjustments(adjRes.data);
      } catch (e) {
        console.error(e);
        toast.error(e.response?.data?.error || 'Lỗi khi tải lịch sử chấm công cá nhân');
      }
    }
    setLoading(false);
  }, [employeeId, monthQueryStr]);

  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  const filteredAttendanceRecords = useMemo(() => {
    if (statusFilter === 'ALL') return attendanceRecords;
    return attendanceRecords.filter((rec) => {
      const inStr = fmtTime(rec.checkIn);
      const outStr = fmtTime(rec.checkOut);
      const lateMins = getLateMinutes(rec.checkIn, policyConfig.shiftStart);
      const isLeave = rec.status === 'ON_LEAVE';
      const isHoliday = rec.status === 'HOLIDAY';
      const isAbsent = rec.status === 'ABSENT';
      const isEarlyLeave = rec.status === 'EARLY_LEAVE';
      const isMissingOut = Boolean(inStr && !outStr && !isLeave && !isHoliday && !isAbsent);
      const isLateOverGrace = Boolean(lateMins > policyConfig.graceMinutes && rec.status !== 'NORMAL' && !isLeave && !isHoliday);
      if (statusFilter === 'LATE') return isLateOverGrace || isEarlyLeave;
      if (statusFilter === 'MISSING') return isMissingOut || isAbsent;
      if (statusFilter === 'ISSUE') return isLateOverGrace || isEarlyLeave || isMissingOut || isAbsent;
      if (statusFilter === 'OK') return !isLateOverGrace && !isEarlyLeave && !isMissingOut && !isAbsent;
      return true;
    });
  }, [attendanceRecords, statusFilter, policyConfig.graceMinutes, policyConfig.shiftStart]);

  const {
    currentPage: attPage,
    setCurrentPage: setAttPage,
    pageSize: attPageSize,
    setPageSize: setAttPageSize,
    totalItems: attTotalItems,
    totalPages: attTotalPages,
    paginatedItems: paginatedAttendance,
    resetPage: resetAttPage,
  } = usePagination(filteredAttendanceRecords, 10);

  useEffect(() => {
    resetAttPage();
  }, [selectedMonth, selectedYear, statusFilter, resetAttPage]);

  const usedLateQuota = useMemo(() => {
    return myAdjustments.filter(a => {
      if (!a.date || a.status === 'REJECTED') return false;
      const dStr = toISODateString(a.date);
      if (!dStr) return false;
      const [y, m] = dStr.split('-').map(Number);
      const isSameMonth = m === Number(selectedMonth) && y === Number(selectedYear);
      return isSameMonth && String(a.type || '').toLowerCase().includes('đi muộn');
    }).length;
  }, [myAdjustments, selectedMonth, selectedYear]);

  const todayRecord = useMemo(() => {
    const localTodayStr = toISODateString(new Date());
    return attendanceRecords.find(r => toISODateString(r.date) === localTodayStr) || null;
  }, [attendanceRecords]);

  const totalMonthDays = useMemo(() => {
    return attendanceRecords.reduce((sum, r) => sum + Number(r.workingDay || 0), 0);
  }, [attendanceRecords]);

  const goToExplanation = (prefill) => {
    navigate('/employee/attendance/explanations', { state: { prefill } });
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Clock size={20} />}
        title="Theo Dõi Bảng Chấm Công Cá Nhân (Công ty LLA)"
        subtitle={
          <>
            Kỳ công đang xem: <strong>Tháng {selectedMonth}/{selectedYear}</strong> (Tính đến ngày {selectedMonth === now.getMonth() + 1 && selectedYear === now.getFullYear() ? `${now.getDate()}/${selectedMonth}/${selectedYear}` : `cuối tháng ${selectedMonth}/${selectedYear}`})
          </>
        }
        actions={
          <>
            <MonthNavigator
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              onSelectMonth={setSelectedMonth}
              onSelectYear={setSelectedYear}
            />
            <button
              onClick={() => navigate('/employee/attendance/explanations')}
              className="btn btn-primary"
              style={{ height: 34, padding: '0 0.85rem', fontSize: '0.8rem', fontWeight: 700 }}
            >
              <FileText size={15} /> Giải trình công
            </button>
            <button
              onClick={() => navigate('/employee/attendance/ot')}
              className="btn btn-outline"
              style={{ height: 34, padding: '0 0.85rem', fontSize: '0.8rem', fontWeight: 700, borderColor: '#8B5CF6', color: '#6D28D9', backgroundColor: '#F5F3FF' }}
            >
              <Plus size={15} /> Đăng ký OT
            </button>
          </>
        }
      />

      {/* 2. Khối Trạng thái Máy chấm công hôm nay & Quy định Chấm công */}
      <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '0.9rem' }}>
        <div className="resp-card-pad" style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '0.75rem',
          padding: '1rem 1.2rem',
          border: '1px solid #E2E8F0',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          gap: '0.9rem'
        }}>
          <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Cpu size={18} color="#2563EB" className="resp-shrink-0" />
              <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>
                Log Máy chấm công hôm nay ({now.toLocaleDateString('vi-VN')})
              </strong>
            </div>
            <span style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 700, backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', padding: '2px 8px', borderRadius: '999px' }}>
              ● Đồng bộ Vân tay / Khuôn mặt
            </span>
          </div>

          <div className="resp-grid-2" style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr', gap: '0.6rem', alignItems: 'center', flex: 1 }}>
            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '0.5rem', padding: '0.85rem 0.55rem', textAlign: 'center' }}>
              <div style={{ fontSize: '0.66rem', color: '#64748B', fontWeight: 600 }}>GIỜ HỆ THỐNG</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0F172A', fontFamily: 'monospace' }}>{currentTime}</div>
            </div>
            <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '0.5rem', padding: '0.85rem 0.55rem', textAlign: 'center' }}>
              <div style={{ fontSize: '0.66rem', color: '#166534', fontWeight: 600 }}>GIỜ VÀO (IN)</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: todayRecord?.checkIn ? '#15803D' : '#94A3B8', fontFamily: 'monospace' }}>
                {fmtTime(todayRecord?.checkIn) || '--:--'}
              </div>
            </div>
            <div style={{ backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '0.5rem', padding: '0.85rem 0.55rem', textAlign: 'center' }}>
              <div style={{ fontSize: '0.66rem', color: '#1E40AF', fontWeight: 600 }}>GIỜ RA (OUT)</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: todayRecord?.checkOut ? '#1D4ED8' : '#94A3B8', fontFamily: 'monospace' }}>
                {fmtTime(todayRecord?.checkOut) || '--:--'}
              </div>
            </div>
            <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '0.5rem', padding: '0.85rem 0.55rem', textAlign: 'center' }}>
              <div style={{ fontSize: '0.66rem', color: '#475569', fontWeight: 600 }}>CÔNG T{selectedMonth}</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>
                {totalMonthDays.toFixed(1).replace('.0', '')} công
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: Quy định chấm công */}
        <div className="resp-card-pad" style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '0.75rem',
          padding: '1rem 1.2rem',
          border: '1px solid #E2E8F0',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '0.55rem'
        }}>
          <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>
              Quy định Chấm công Công ty LLA (Ca HC {policyConfig.shiftStart} - {policyConfig.shiftEnd})
            </strong>
            <span style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: '999px',
              backgroundColor: usedLateQuota >= policyConfig.maxLateQuota ? '#FEE2E2' : '#FEF3C7',
              color: usedLateQuota >= policyConfig.maxLateQuota ? '#B91C1C' : '#B45309',
              border: usedLateQuota >= policyConfig.maxLateQuota ? '1px solid #FECACA' : '1px solid #FDE68A'
            }}>
              Đã dùng: {usedLateQuota} / {policyConfig.maxLateQuota} lần miễn phạt
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.76rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.6rem', backgroundColor: '#F0FDF4', borderRadius: '0.4rem', color: '#166534' }}>
              <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
              <span><strong>Đi muộn &le; {policyConfig.graceMinutes} phút ({policyConfig.shiftStart} &ndash; {addMinutesToTime(policyConfig.shiftStart, policyConfig.graceMinutes)}):</strong> Trong hạn ân hạn, ghi nhận đúng giờ, không phạt.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.6rem', backgroundColor: '#FFFBEB', borderRadius: '0.4rem', color: '#92400E' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span><strong>Đi muộn / Về sớm / Quên quét công:</strong> Vào mục <strong>Giải trình công</strong> để lập đơn (Miễn phạt tối đa <strong>{policyConfig.maxLateQuota} lần/tháng</strong>; vượt hạn mức phạt <strong>{new Intl.NumberFormat('vi-VN').format(policyConfig.latePenaltyAmount)}đ/lần</strong>).</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 0.6rem', backgroundColor: '#FEF2F2', borderRadius: '0.4rem', color: '#991B1B' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0 }} />
              <span><strong>Định mức giờ công thực tế:</strong> Đủ &ge; <strong>{policyConfig.minHoursFullDay}h</strong> tính <strong>1.0 công</strong>; từ <strong>{policyConfig.minHoursHalfDay}h</strong> đến &lt; <strong>{policyConfig.minHoursFullDay}h</strong> tính <strong>0.5 công</strong>.</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Bảng chấm công chi tiết theo tháng */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        border: '1px solid #E2E8F0',
        overflow: 'hidden'
      }}>
        <div className="resp-card-pad" style={{ padding: '0.8rem 1.25rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <strong style={{ fontSize: '0.95rem', color: '#0F172A' }}>
              Chi tiết Bảng chấm công Tháng {selectedMonth}/{selectedYear} ({filteredAttendanceRecords.length} ngày)
            </strong>
            <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
              Các ngày quên Check-out, đi muộn hoặc về sớm có nút lập đơn nhanh chuyển thẳng sang trang Giải trình công
            </div>
          </div>

          <div className="resp-wrap resp-full" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {viewMode === 'TABLE' && (
              <select
                className="form-input resp-select-safe"
                style={{ width: 'auto', minWidth: 185, height: 34, fontSize: '0.8rem' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ISSUE">Ngày có bất thường</option>
                <option value="LATE">Đi muộn / Về sớm</option>
                <option value="MISSING">Thiếu Check-out / Vắng</option>
                <option value="OK">Đủ công / Hợp lệ</option>
              </select>
            )}
            <div style={{ display: 'inline-flex', backgroundColor: '#F1F5F9', padding: 3, borderRadius: '0.5rem', gap: 2 }}>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className="resp-touch-btn"
                style={{
                  border: 'none',
                  borderRadius: '0.38rem',
                  padding: '0.32rem 0.65rem',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  backgroundColor: viewMode === 'TABLE' ? '#FFFFFF' : 'transparent',
                  color: viewMode === 'TABLE' ? '#2563EB' : '#64748B',
                  boxShadow: viewMode === 'TABLE' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                <List size={14} /> Dạng bảng
              </button>
              <button
                type="button"
                onClick={() => setViewMode('CALENDAR')}
                className="resp-touch-btn"
                style={{
                  border: 'none',
                  borderRadius: '0.38rem',
                  padding: '0.32rem 0.65rem',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  backgroundColor: viewMode === 'CALENDAR' ? '#FFFFFF' : 'transparent',
                  color: viewMode === 'CALENDAR' ? '#2563EB' : '#64748B',
                  boxShadow: viewMode === 'CALENDAR' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
                }}
              >
                <Calendar size={14} /> Lịch tháng
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'CALENDAR' ? (
          <div className="resp-card-pad" style={{ padding: '1rem 1.25rem' }}>
            {(() => {
              const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
              const firstWeekday = (new Date(selectedYear, selectedMonth - 1, 1).getDay() + 6) % 7; // Mon=0..Sun=6
              const recordByDay = new Map();
              attendanceRecords.forEach((r) => {
                const dStr = toISODateString(r.date);
                if (!dStr) return;
                const [y, m, d] = dStr.split('-').map(Number);
                if (m === Number(selectedMonth) && y === Number(selectedYear)) {
                  recordByDay.set(d, r);
                }
              });
              const cells = [];
              for (let b = 0; b < firstWeekday; b++) cells.push(null);
              for (let day = 1; day <= daysInMonth; day++) cells.push(day);
              const weekLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

              return (
                <div className="resp-calendar-scroll">
                  <div className="resp-calendar-inner" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '0.45rem' }}>
                      {weekLabels.map((lbl, idx) => (
                        <div key={lbl} style={{ textAlign: 'center', fontSize: '0.74rem', fontWeight: 700, color: idx >= 5 ? '#DC2626' : '#475569', padding: '0.25rem 0' }}>
                          {lbl}
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '0.45rem' }}>
                      {cells.map((day, idx) => {
                        if (!day) {
                          return <div key={`empty-${idx}`} style={{ minHeight: 74, borderRadius: '0.5rem', backgroundColor: '#F8FAFC' }} />;
                        }
                        const rec = recordByDay.get(day);
                        const inStr = rec ? fmtTime(rec.checkIn) : '';
                        const outStr = rec ? fmtTime(rec.checkOut) : '';
                        const lateMins = rec ? getLateMinutes(rec.checkIn, policyConfig.shiftStart) : 0;
                        const isMissingOut = Boolean(rec && inStr && !outStr && rec.status !== 'ON_LEAVE' && rec.status !== 'HOLIDAY' && rec.status !== 'ABSENT');
                        const isLate = Boolean(rec && lateMins > policyConfig.graceMinutes && rec.status !== 'NORMAL' && rec.status !== 'ON_LEAVE' && rec.status !== 'HOLIDAY');
                        let cellBg = '#FFFFFF';
                        let cellBorder = '#E2E8F0';
                        let badgeText = '';
                        let badgeColor = '#475569';
                        if (rec) {
                          if (rec.status === 'ON_LEAVE') {
                            cellBg = '#EEF2FF'; cellBorder = '#C7D2FE'; badgeText = 'Nghỉ phép'; badgeColor = '#4338CA';
                          } else if (rec.status === 'HOLIDAY') {
                            cellBg = '#FAF5FF'; cellBorder = '#E9D5FF'; badgeText = 'Nghỉ lễ'; badgeColor = '#7E22CE';
                          } else if (rec.status === 'ABSENT') {
                            cellBg = '#FEF2F2'; cellBorder = '#FECACA'; badgeText = 'Vắng'; badgeColor = '#DC2626';
                          } else if (isMissingOut) {
                            cellBg = '#FFFBEB'; cellBorder = '#FDE68A'; badgeText = 'Thiếu Out'; badgeColor = '#B45309';
                          } else if (isLate) {
                            cellBg = '#FFFBEB'; cellBorder = '#FDE68A'; badgeText = `Muộn ${lateMins}p`; badgeColor = '#B45309';
                          } else if (rec.status === 'EARLY_LEAVE') {
                            cellBg = '#FFFBEB'; cellBorder = '#FDE68A'; badgeText = 'Về sớm'; badgeColor = '#B45309';
                          } else {
                            cellBg = '#F0FDF4'; cellBorder = '#BBF7D0'; badgeText = `${Number(rec.workingDay ?? 1)} công`; badgeColor = '#15803D';
                          }
                        }
                        return (
                          <div key={day} style={{
                            minHeight: 74,
                            borderRadius: '0.5rem',
                            border: `1px solid ${cellBorder}`,
                            backgroundColor: cellBg,
                            padding: '0.4rem 0.5rem',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong style={{ fontSize: '0.78rem', color: '#0F172A' }}>{day}</strong>
                              {badgeText && (
                                <span style={{ fontSize: '0.64rem', fontWeight: 700, color: badgeColor }}>{badgeText}</span>
                              )}
                            </div>
                            {rec && (inStr || outStr) && (
                              <div style={{ fontSize: '0.68rem', fontFamily: 'monospace', color: '#334155', lineHeight: 1.3 }}>
                                <div>In: {inStr || '--:--'}</div>
                                <div>Out: {outStr || '--:--'}</div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
        <>
        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.7rem 1.1rem', textAlign: 'left', fontWeight: 700 }}>Ngày làm việc</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Giờ Vào (In)</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Giờ Ra (Out)</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'left', fontWeight: 700 }}>Đối soát quy chế LLA</th>
                <th style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 700 }}>Công ghi nhận</th>
                <th style={{ padding: '0.7rem 1.1rem', textAlign: 'right', fontWeight: 700 }}>Lập đơn</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
                    Đang tải dữ liệu chấm công tháng {selectedMonth}/{selectedYear}...
                  </td>
                </tr>
              ) : filteredAttendanceRecords.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: '#64748B' }}>
                    Không có dữ liệu chấm công phù hợp trong tháng {selectedMonth}/{selectedYear}.
                  </td>
                </tr>
              ) : (
                paginatedAttendance.map((rec, i) => {
                  const inStr = fmtTime(rec.checkIn);
                  const outStr = fmtTime(rec.checkOut);
                  const lateMins = getLateMinutes(rec.checkIn, policyConfig.shiftStart);
                  const workVal = rec.workingDay !== undefined ? Number(rec.workingDay) : 1.0;
                  const isLeave = rec.status === 'ON_LEAVE';
                  const isPaidLeaveFull = isLeave && workVal >= 1.0;
                  const isPaidLeaveHalf = isLeave && workVal === 0.5;
                  const isUnpaidLeave = isLeave && workVal === 0.0;
                  const isHoliday = rec.status === 'HOLIDAY';
                  const isAbsent = rec.status === 'ABSENT';
                  const isEarlyLeave = rec.status === 'EARLY_LEAVE';
                  const dateIso = toISODateString(rec.date);
                  const todayIso = toISODateString(new Date());
                  const isTodayInProgress = Boolean(dateIso === todayIso && inStr && !outStr && !isLeave && !isHoliday && !isAbsent);
                  const isMissingOut = Boolean(inStr && !outStr && !isLeave && !isHoliday && !isAbsent && !isTodayInProgress);
                  const isLateOverGrace = Boolean(lateMins > policyConfig.graceMinutes && rec.status !== 'NORMAL' && !isLeave && !isHoliday);
                  const isLateOver30 = Boolean(lateMins > 30 && rec.status !== 'NORMAL' && !isLeave && !isHoliday);
                  const graceClock = addMinutesToTime(policyConfig.shiftStart, policyConfig.graceMinutes);

                  let rowBg = '#FFFFFF';
                  if (isPaidLeaveFull) rowBg = '#EEF2FF';
                  else if (isPaidLeaveHalf) rowBg = '#E0F2FE';
                  else if (isUnpaidLeave) rowBg = '#F8FAFC';
                  else if (isHoliday) rowBg = '#FAF5FF';
                  else if (isAbsent || isLateOver30) rowBg = '#FEF2F2';
                  else if (isMissingOut || isLateOverGrace || isEarlyLeave) rowBg = '#FFFBEB';

                  return (
                    <tr key={rec.id || i} style={{ borderBottom: '1px solid #F1F5F9', backgroundColor: rowBg }}>
                      <td style={{ padding: '0.7rem 1.1rem', fontWeight: 700, color: '#0F172A', whiteSpace: 'nowrap' }}>
                        {rec.date ? new Date(rec.date).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', fontFamily: 'monospace', fontWeight: 700, color: isLateOverGrace ? '#B45309' : '#15803D', whiteSpace: 'nowrap' }}>
                        {isLeave || isHoliday || isAbsent ? '—' : (inStr || '—')} {isLateOverGrace ? `(Muộn ${lateMins}p)` : (lateMins > policyConfig.graceMinutes && rec.status === 'NORMAL' && !isLeave && !isHoliday && !isAbsent) ? '(Đã duyệt đơn)' : lateMins > 0 && !isLeave && !isHoliday && !isAbsent ? `(Ân hạn +${lateMins}p)` : ''}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', fontFamily: 'monospace', fontWeight: 700, color: isMissingOut ? '#B45309' : (isTodayInProgress ? '#2563EB' : '#1E293B'), whiteSpace: 'nowrap' }}>
                        {isLeave || isHoliday || isAbsent ? '—' : (outStr || (isTodayInProgress ? 'Đang trong ca...' : '⚠ — (Quên Check-out)'))}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem' }}>
                        {isPaidLeaveFull ? (
                          <span style={{ backgroundColor: '#EEF2FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            🔵 Nghỉ phép năm (P) — Hưởng 100% lương
                          </span>
                        ) : isPaidLeaveHalf ? (
                          <span style={{ backgroundColor: '#E0F2FE', color: '#0369A1', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            🔷 Nửa ngày phép (P/2) — Hưởng 0.5 công
                          </span>
                        ) : isUnpaidLeave ? (
                          <span style={{ backgroundColor: '#F1F5F9', color: '#475569', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ⚪ Nghỉ không hưởng lương (KL) — 0 công
                          </span>
                        ) : isHoliday ? (
                          <span style={{ backgroundColor: '#FAF5FF', color: '#7E22CE', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            🟣 Nghỉ lễ tết (Lễ) — Hưởng nguyên lương
                          </span>
                        ) : isAbsent ? (
                          <span style={{ backgroundColor: '#FEE2E2', color: '#B91C1C', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ⛔ Vắng không phép (KP) — Trừ công
                          </span>
                        ) : isTodayInProgress ? (
                          <span style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            🟢 Đang trong ca làm việc (Chờ Check-out)
                          </span>
                        ) : isMissingOut ? (
                          <span style={{ backgroundColor: '#FEF3C7', color: '#B45309', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ⚠ Quên Check-out (Cần làm Đơn xác nhận chấm công)
                          </span>
                        ) : isEarlyLeave ? (
                          <span style={{ backgroundColor: '#FFEDD5', color: '#C2410C', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            🏃 Về sớm trước giờ tan ca (Có thể lập Đơn xin về sớm)
                          </span>
                        ) : isLateOver30 ? (
                          <span style={{ backgroundColor: '#FEE2E2', color: '#B91C1C', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ⛔ Đi muộn {lateMins}p (&gt; 30p) ➔ Cần giải trình
                          </span>
                        ) : isLateOverGrace ? (
                          <span style={{ backgroundColor: '#FEF3C7', color: '#B45309', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ⏰ Đi muộn {lateMins}p (&gt; {policyConfig.graceMinutes}p) ➔ Cần nộp Đơn (&le; {policyConfig.maxLateQuota} lần/tháng)
                          </span>
                        ) : (
                          <span style={{ backgroundColor: '#DCFCE7', color: '#15803D', padding: '3px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            ✓ Đúng quy định (&le; {graceClock})
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.7rem 0.9rem', textAlign: 'center', fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap' }}>
                        {`${Number(workVal.toFixed(2))} công`}
                      </td>
                      <td style={{ padding: '0.7rem 1.1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {isPaidLeaveFull || isPaidLeaveHalf || isUnpaidLeave || isHoliday ? (
                          <span style={{ fontSize: '0.73rem', color: '#64748B', fontWeight: 600 }}>Đã ghi nhận nghỉ</span>
                        ) : isAbsent ? (
                          <span style={{ fontSize: '0.73rem', color: '#B91C1C', fontWeight: 600 }}>Vắng không phép</span>
                        ) : isTodayInProgress ? (
                          <span style={{ fontSize: '0.73rem', color: '#2563EB', fontWeight: 600 }}>Đang làm việc</span>
                        ) : isMissingOut ? (
                          <button
                            onClick={() => goToExplanation({
                              category: 'CONFIRM_ATTENDANCE',
                              date: dateIso,
                              subType: 'Đơn xác nhận chấm công (Quên Check-out)',
                              oldTime: `${inStr} / — (Thiếu giờ ra)`,
                              reason: 'do quên quét dấu vân tay lúc ra về (đã làm việc đủ thời gian tại công ty)',
                            })}
                            className="btn btn-outline resp-touch-btn"
                            style={{ height: 28, padding: '0 0.65rem', fontSize: '0.73rem', fontWeight: 700, borderColor: '#2563EB', color: '#1D4ED8' }}
                          >
                            📄 Lập Đơn xác nhận công
                          </button>
                        ) : isEarlyLeave ? (
                          <button
                            onClick={() => goToExplanation({
                              category: 'EARLY_LEAVE_PERMISSION',
                              date: dateIso,
                              duration: '1 tiếng',
                              oldTime: `${inStr || '--'} / ${outStr || '--'} (Về sớm)`,
                              reason: `Em xin phép về sớm ngày ${new Date(rec.date).toLocaleDateString('vi-VN')} do có việc đột xuất ạ`,
                            })}
                            className="btn btn-outline resp-touch-btn"
                            style={{ height: 28, padding: '0 0.65rem', fontSize: '0.73rem', fontWeight: 700, borderColor: '#EA580C', color: '#C2410C' }}
                          >
                            🏃 Lập Đơn xin về sớm
                          </button>
                        ) : isLateOverGrace ? (
                          <button
                            onClick={() => goToExplanation({
                              category: 'LATE_PERMISSION',
                              date: dateIso,
                              duration: `${lateMins} phút`,
                              oldTime: `${inStr} (Muộn ${lateMins} phút)`,
                              reason: `Em xin phép đến muộn ${lateMins} phút ngày ${new Date(rec.date).toLocaleDateString('vi-VN')} do có việc đột xuất đầu giờ sáng ạ`,
                            })}
                            className="btn btn-outline resp-touch-btn"
                            style={{ height: 28, padding: '0 0.65rem', fontSize: '0.73rem', fontWeight: 700, borderColor: '#F59E0B', color: '#B45309' }}
                          >
                            ⏰ Lập Đơn xin đi muộn
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.73rem', color: '#94A3B8' }}>Đạt chuẩn</span>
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
            currentPage={attPage}
            totalPages={attTotalPages}
            pageSize={attPageSize}
            totalItems={attTotalItems}
            onPageChange={setAttPage}
            onPageSizeChange={setAttPageSize}
            itemLabel="ngày"
          />
        )}
        </>
        )}
      </div>
    </div>
  );
};
