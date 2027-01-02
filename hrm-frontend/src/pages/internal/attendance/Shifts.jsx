import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Search, Plus, Edit2, Trash2, X, Cpu, CheckCircle2, AlertTriangle, Settings } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { PageHeader } from '../../../components/common/PageHeader';

export const Shifts = () => {
  const navigate = useNavigate();
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [policyConfig, setPolicyConfig] = useState({
    graceMinutes: 5,
    maxLateQuota: 3,
    latePenaltyAmount: 50000,
    minHoursFullDay: 7.5,
    minHoursHalfDay: 3.5,
    calcMode: 'PRO_RATA',
    standardWorkHours: 8,
    morningCutoff: '09:00',
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    id: null,
    name: '',
    startTime: '08:00',
    endTime: '17:30',
    breakTime: '12:00 - 13:30',
    workHours: 8,
    isActive: true
  });

  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await axios.get('/api/settings', { headers });
      const list = Array.isArray(res.data) ? res.data : [];
      const map = Object.fromEntries(list.map(item => [item.key, item.value]));
      setPolicyConfig({
        graceMinutes: Number(map.LATE_GRACE_PERIOD_MINUTES ?? 5),
        maxLateQuota: Number(map.MAX_LATE_PERMISSION_PER_MONTH ?? 3),
        latePenaltyAmount: Number(map.LATE_PENALTY_AMOUNT ?? 50000),
        minHoursFullDay: Number(map.MIN_HOURS_FULL_DAY ?? 7.5),
        minHoursHalfDay: Number(map.MIN_HOURS_HALF_DAY ?? 3.5),
        calcMode: String(map.ATTENDANCE_WORK_CALCULATION_MODE || 'PRO_RATA').toUpperCase().trim(),
        standardWorkHours: Number(map.STANDARD_WORK_HOURS_PER_DAY ?? 8),
        morningCutoff: String(map.MORNING_LATE_CUTOFF_TIME || '09:00').trim(),
      });
    } catch (err) {
      // Giữ giá trị mặc định nếu không đọc được tham số
      console.warn('Không tải được tham số hệ thống:', err);
    }
  };

  const fetchShifts = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/attendance/shifts');
      setShifts(res.data || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi tải danh sách ca làm việc');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShifts();
    fetchSettings();
  }, []);

  const handleOpenModal = (shift = null) => {
    if (shift) {
      setFormData({
        id: shift.id,
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        breakTime: shift.breakTime || '',
        workHours: Number(shift.workHours),
        isActive: shift.isActive
      });
    } else {
      setFormData({
        id: null,
        name: '',
        startTime: '08:00',
        endTime: '17:30',
        breakTime: '12:00 - 13:30',
        workHours: 8,
        isActive: true
      });
    }
    setIsModalOpen(true);
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!formData.name?.trim() || !formData.startTime || !formData.endTime) {
      return toast.error('Vui lòng điền đủ thông tin ca làm việc');
    }
    const hhmmRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!hhmmRegex.test(formData.startTime) || !hhmmRegex.test(formData.endTime)) {
      return toast.error('Giờ bắt đầu và giờ kết thúc phải đúng định dạng HH:mm (00:00 - 23:59).');
    }
    const hrs = Number(formData.workHours);
    if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 24) {
      return toast.error('Định mức giờ công phải nằm trong khoảng 0.5 đến 24 giờ.');
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name,
        startTime: formData.startTime,
        endTime: formData.endTime,
        breakTime: formData.breakTime || null,
        workHours: Number(formData.workHours),
        isActive: formData.isActive
      };

      if (formData.id) {
        await axios.put(`/api/attendance/shifts/${formData.id}`, payload);
      } else {
        await axios.post('/api/attendance/shifts', payload);
      }

      toast.success(formData.id ? 'Đã cập nhật thông số ca làm việc' : 'Đã thêm ca làm việc mới');
      setIsModalOpen(false);
      fetchShifts();
      fetchSettings();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi lưu ca làm việc');
    } finally {
      setSubmitting(false);
    }
  };

  const addMinutesToTime = (timeStr, mins) => {
    if (!timeStr || !timeStr.includes(':')) return timeStr;
    const [h, m] = timeStr.split(':').map(Number);
    const total = h * 60 + m + mins;
    const nh = Math.floor(total / 60) % 24;
    const nm = total % 60;
    return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
  };

  const filteredShifts = shifts.filter(s =>
    s.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedShifts,
    resetPage,
  } = usePagination(filteredShifts, 10);

  useEffect(() => {
    resetPage();
  }, [searchTerm, resetPage]);

  // Khớp chính xác thứ tự ưu tiên getDefaultActiveShift() ở Backend (không fallback sang ca đã ngưng áp dụng)
  const primaryShift =
    shifts.find(s => s.isActive && s.name?.toLowerCase().includes('hành chính')) ||
    shifts.find(s => s.isActive && s.startTime === '08:00') ||
    shifts.find(s => s.isActive) ||
    null;
  const sampleStart = primaryShift?.startTime || '08:00';
  const sampleGraceEnd = addMinutesToTime(sampleStart, policyConfig.graceMinutes);
  const formattedPenalty = `${new Intl.NumberFormat('vi-VN').format(policyConfig.latePenaltyAmount)} đ`;

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Clock size={20} />}
        title="Cấu hình Ca làm việc & Quy tắc Đối soát Máy chấm công"
        subtitle="Thiết lập khung giờ chuẩn để hệ thống tự động phân tích log Vân tay / FaceID thành công chuẩn, đi muộn hoặc thiếu giờ ra."
        actions={
          <>
            <button
              className="btn btn-outline"
              onClick={() => navigate('/internal/system/parameters')}
              style={{ height: 36, padding: '0 0.85rem', fontSize: '0.82rem' }}
              title="Điều chỉnh số phút ân hạn, hạn mức đi muộn và mức phạt trong Tham số nghiệp vụ"
            >
              <Settings size={15} /> Cấu hình tham số
            </button>
            <button className="btn btn-primary" onClick={() => handleOpenModal()} style={{ height: 36, padding: '0 0.95rem', fontSize: '0.82rem' }}>
              <Plus size={15} /> Thêm Ca làm việc
            </button>
          </>
        }
      />

      {/* Lưu ý mô hình 1 ca hành chính chung */}
      <div style={{
        backgroundColor: '#EFF6FF',
        border: '1px solid #BFDBFE',
        borderRadius: '0.65rem',
        padding: '0.65rem 1rem',
        fontSize: '0.8rem',
        color: '#1E40AF',
        lineHeight: 1.45
      }}>
        <strong>Lưu ý áp dụng:</strong> Hệ thống đang vận hành theo mô hình <strong>1 ca hành chính chung</strong> (ưu tiên ca đang hoạt động có tên chứa <em>"hành chính"</em> — hiện tại: <strong>{primaryShift?.name || 'Chưa có'}</strong>). Khi sửa ca chính này, hệ thống tự đồng bộ <code>STANDARD_SHIFT_END_TIME</code> và <code>STANDARD_WORK_HOURS_PER_DAY</code>; các ca phụ khác chỉ lưu tham khảo và chưa tự áp dụng riêng cho nhân viên.
      </div>

      {/* 2. Thanh Quy tắc Đối soát Log Máy chấm công tự động (Đồng bộ động từ Tham số hệ thống) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: '0.75rem'
      }}>
        <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '0.65rem', padding: '0.75rem 1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <CheckCircle2 size={18} color="#15803D" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.78rem', color: '#166534', lineHeight: 1.45 }}>
            <strong style={{ color: '#14532D', display: 'block', marginBottom: 2 }}>
              1. Ân hạn đi muộn &le; {policyConfig.graceMinutes} phút ({sampleStart} &ndash; {sampleGraceEnd})
            </strong>
            Quét vào ca không quá <strong>{policyConfig.graceMinutes} phút</strong> so với giờ bắt đầu ca và có quét ra cuối ca ➔ Ghi nhận đúng giờ, không tính đi muộn.
          </div>
        </div>

        <div style={{ backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '0.65rem', padding: '0.75rem 1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <AlertTriangle size={18} color="#B45309" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.78rem', color: '#92400E', lineHeight: 1.45 }}>
            <strong style={{ color: '#78350F', display: 'block', marginBottom: 2 }}>
              2. Đi muộn sau {sampleGraceEnd} (Miễn phạt {policyConfig.maxLateQuota} lần/tháng)
            </strong>
            Quét sau mốc ân hạn tính trạng thái <strong>Đi muộn (LATE)</strong>. Miễn phạt <strong>{policyConfig.maxLateQuota} lần/tháng</strong>; từ lần thứ <strong>{policyConfig.maxLateQuota + 1}</strong> phạt <strong>{formattedPenalty}/lần</strong> trên bảng lương.
          </div>
        </div>

        <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '0.65rem', padding: '0.75rem 1rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <Cpu size={18} color="#DC2626" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: '0.78rem', color: '#991B1B', lineHeight: 1.45 }}>
            {policyConfig.calcMode === 'STEP_BASED' ? (
              <>
                <strong style={{ color: '#7F1D1D', display: 'block', marginBottom: 2 }}>
                  3. Định mức giờ công theo bậc ({policyConfig.minHoursFullDay}h / {policyConfig.minHoursHalfDay}h) &amp; Giải trình
                </strong>
                Làm thực tế &ge; <strong>{policyConfig.minHoursFullDay} giờ</strong> tính <strong>1.0 công</strong>; từ <strong>{policyConfig.minHoursHalfDay}</strong> đến &lt; <strong>{policyConfig.minHoursFullDay} giờ</strong> tính <strong>0.5 công</strong>. Đi muộn sau <strong>{policyConfig.morningCutoff}</strong> cắt công sáng. Thiếu giờ vào/ra gửi Đơn giải trình để HR duyệt.
              </>
            ) : (
              <>
                <strong style={{ color: '#7F1D1D', display: 'block', marginBottom: 2 }}>
                  3. Tính công tỷ lệ (Pro-rata / {policyConfig.standardWorkHours}h chuẩn) &amp; Cắt sáng {policyConfig.morningCutoff}
                </strong>
                Công quy đổi = <strong>giờ làm thực tế / {policyConfig.standardWorkHours}h</strong> (sàn tối thiểu <strong>{policyConfig.minHoursHalfDay}h</strong>, dưới sàn tính 0 công). Check-in sau <strong>{policyConfig.morningCutoff}</strong> cắt công sáng (tối đa 0.5 công chiều). Thiếu giờ vào/ra gửi Đơn giải trình để HR duyệt.
              </>
            )}
          </div>
        </div>
      </div>

      {/* 3. Bảng Danh sách Ca làm việc */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        border: '1px solid #E2E8F0',
        overflow: 'hidden'
      }}>
        <div className="resp-filter-bar" style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="resp-filter-item" style={{ position: 'relative', width: '280px' }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
            <input 
              type="text" 
              placeholder="Tìm tên ca làm việc..." 
              className="form-input"
              style={{ paddingLeft: '2.1rem', width: '100%', height: 34, fontSize: '0.8125rem' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
            Tổng số: <strong>{filteredShifts.length}</strong> ca làm việc đang cấu hình
          </span>
        </div>

        <div className="table-responsive">
          <table className="resp-table-min" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '0.75rem 1.25rem', textAlign: 'left', fontWeight: 700 }}>Tên Ca làm việc</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 700 }}>Khung giờ chuẩn</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 700 }}>Mốc tính đi muộn (&gt;{policyConfig.graceMinutes}p)</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left', fontWeight: 700 }}>Nghỉ giữa ca</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 700 }}>Định mức</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 700 }}>Trạng thái</th>
                <th style={{ padding: '0.75rem 1.25rem', textAlign: 'right', fontWeight: 700 }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#64748B' }}>Đang tải dữ liệu...</td></tr>
              ) : filteredShifts.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '2rem', color: '#64748B' }}>
                    Không tìm thấy ca làm việc phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedShifts.map(shift => {
                  const graceLimit = addMinutesToTime(shift.startTime, policyConfig.graceMinutes);
                  return (
                    <tr key={shift.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                      <td style={{ padding: '0.8rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <div style={{ width: 28, height: 28, borderRadius: '6px', backgroundColor: '#EFF6FF', color: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Clock size={14} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span>{shift.name}</span>
                              {primaryShift && shift.id === primaryShift.id && (
                                <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: '999px', backgroundColor: '#DBEAFE', color: '#1D4ED8' }}>
                                  Ca mặc định
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                              {primaryShift && shift.id === primaryShift.id ? 'Đang dùng để đối soát Máy chấm công' : 'Ca tham khảo'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <span style={{ fontWeight: 700, color: '#1D4ED8', fontFamily: 'monospace', backgroundColor: '#EFF6FF', padding: '3px 8px', borderRadius: '6px', border: '1px solid #BFDBFE' }}>
                          {shift.startTime} - {shift.endTime}
                        </span>
                      </td>
                      <td style={{ padding: '0.8rem 1rem' }}>
                        <span style={{ fontSize: '0.78rem', color: '#B45309', fontWeight: 600 }}>
                          Sau {graceLimit} ➔ Báo vàng ⚠
                        </span>
                      </td>
                      <td style={{ padding: '0.8rem 1rem', color: '#475569', fontFamily: 'monospace' }}>
                        {shift.breakTime || '—'}
                      </td>
                      <td style={{ padding: '0.8rem 1rem', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700, color: '#0F172A' }}>{Number(shift.workHours)}h (1.0 công)</span>
                      </td>
                      <td style={{ padding: '0.8rem 1rem', textAlign: 'center' }}>
                        <span style={{
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          backgroundColor: shift.isActive ? '#DCFCE7' : '#FEE2E2',
                          color: shift.isActive ? '#15803D' : '#B91C1C'
                        }}>
                          {shift.isActive ? 'Đang áp dụng' : 'Ngưng áp dụng'}
                        </span>
                      </td>
                      <td style={{ padding: '0.8rem 1.25rem', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                          <button
                            className="btn btn-outline resp-icon-btn"
                            style={{ height: 28, width: 28, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Chỉnh sửa ca làm việc"
                            onClick={() => handleOpenModal(shift)}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            className="btn btn-outline resp-icon-btn"
                            style={{ height: 28, padding: '0 0.5rem', color: '#DC2626', borderColor: '#FECACA' }}
                            title="Xóa"
                            disabled={submitting}
                            onClick={() => {
                              Swal.fire({
                                title: 'Xóa ca làm việc?',
                                text: `Bạn có chắc chắn muốn xóa "${shift.name}" không?`,
                                icon: 'warning',
                                showCancelButton: true,
                                confirmButtonColor: '#DC2626',
                                confirmButtonText: 'Đồng ý xóa',
                                cancelButtonText: 'Hủy'
                              }).then(async (result) => {
                                if (result.isConfirmed) {
                                  setSubmitting(true);
                                  try {
                                    await axios.delete(`/api/attendance/shifts/${shift.id}`);
                                    fetchShifts();
                                    toast.success('Đã xóa ca làm việc thành công');
                                  } catch (e) {
                                    toast.error(e.response?.data?.error || 'Lỗi khi xóa ca làm việc');
                                  } finally {
                                    setSubmitting(false);
                                  }
                                }
                              });
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="ca làm việc"
        />
      </div>

      {/* Modal Thêm / Sửa Ca */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-box" style={{ maxWidth: '440px', width: '100%' }}>
            <div className="modal-header">
              <h3 className="modal-title">{formData.id ? 'Cập nhật Ca làm việc' : 'Thêm Ca làm việc mới'}</h3>
              <button className="modal-close resp-modal-close" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveShift}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div>
                  <label className="form-label">Tên ca làm việc *</label>
                  <input
                    required
                    type="text"
                    className="form-input"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="VD: Ca Hành chính Văn phòng"
                  />
                </div>
                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Giờ bắt đầu (In) *</label>
                    <input
                      required
                      type="time"
                      className="form-input"
                      value={formData.startTime}
                      onChange={e => setFormData({ ...formData, startTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Giờ kết thúc (Out) *</label>
                    <input
                      required
                      type="time"
                      className="form-input"
                      value={formData.endTime}
                      onChange={e => setFormData({ ...formData, endTime: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="form-label">Khung giờ nghỉ trưa (Break time)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.breakTime}
                    onChange={e => setFormData({ ...formData, breakTime: e.target.value })}
                    placeholder="VD: 12:00 - 13:30"
                  />
                </div>
                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', alignItems: 'end' }}>
                  <div>
                    <label className="form-label">Định mức giờ công *</label>
                    <input
                      required
                      type="number"
                      step="0.5"
                      className="form-input"
                      value={formData.workHours}
                      onChange={e => setFormData({ ...formData, workHours: e.target.value })}
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', height: '38px', cursor: 'pointer', fontWeight: 600, fontSize: '0.84rem', color: '#0F172A' }}>
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                      style={{ width: 16, height: 16 }}
                    />
                    Đang áp dụng
                  </label>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)} disabled={submitting}>Hủy</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Đang lưu...' : 'Lưu cấu hình ca'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
