import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Search, Plus, Filter, Trash2, XCircle } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

export const Holidays = () => {
  const [holidays, setHolidays] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ name: '', date: '' });

  const fetchHolidays = () => {
    setLoading(true);
    axios.get('/api/holidays')
      .then(res => setHolidays(Array.isArray(res.data) ? res.data : []))
      .catch(err => toast.error(err.response?.data?.error || 'Lỗi lấy danh sách nghỉ lễ'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHolidays();
  }, []);

  const handleOpenCreate = () => {
    setFormData({ name: '', date: '' });
    setShowModal(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    axios.post('/api/holidays', formData)
      .then(() => {
        toast.success('Thêm ngày lễ thành công');
        setShowModal(false);
        setFormData({ name: '', date: '' });
        fetchHolidays();
      })
      .catch(err => toast.error(err.response?.data?.error || 'Lỗi khi thêm ngày lễ'))
      .finally(() => setSubmitting(false));
  };

  const filteredHolidays = (Array.isArray(holidays) ? holidays : []).filter(h =>
    (h?.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getWeekdayLabel = (dateVal) => {
    const iso = toISODateString(dateVal);
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (isNaN(dt.getTime())) return '—';
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return days[dt.getUTCDay()];
  };
  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedHolidays,
    resetPage,
  } = usePagination(filteredHolidays, 10);

  useEffect(() => {
    resetPage();
  }, [searchTerm, resetPage]);

  const handleDelete = async (id) => {
    if (submitting) return;
    const result = await Swal.fire({ title: 'Xóa ngày lễ?', text: "Hành động này không thể hoàn tác", icon: 'warning', showCancelButton: true, confirmButtonText: 'Xóa', cancelButtonText: 'Hủy' });
    if (result.isConfirmed) {
      setSubmitting(true);
      axios.delete(`/api/holidays/${id}`)
        .then(() => {
          toast.success('Xóa thành công');
          fetchHolidays();
        })
        .catch(err => toast.error(err.response?.data?.error || 'Lỗi khi xóa ngày lễ'))
        .finally(() => setSubmitting(false));
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <PageHeader
        icon={<CalendarDays size={20} />}
        title="Lịch Nghỉ Lễ"
        subtitle="Cấu hình các ngày nghỉ lễ có lương trong năm của Công ty và Quốc gia"
        actions={
          <button className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={18} /> Thêm Ngày lễ
          </button>
        }
      />

      <div className="card glass resp-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem' }}>
        <div className="resp-filter-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="resp-filter-item" style={{ display: 'flex', gap: '1rem', alignItems: 'center', flex: 1, maxWidth: '400px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Tìm kiếm kỳ nghỉ lễ..." 
                className="form-input"
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-container">
          <table className="resp-table-min">
            <thead>
              <tr>
                <th>Tên Kỳ nghỉ</th>
                <th>Ngày áp dụng</th>
                <th>Thứ trong tuần</th>
                <th className="text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Đang tải...</td></tr>
              ) : filteredHolidays.length === 0 ? (
                <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>Chưa có lịch nghỉ lễ nào</td></tr>
              ) : (
                paginatedHolidays.map(holiday => (
                  <tr key={holiday.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ padding: '0.5rem', borderRadius: '0.5rem', backgroundColor: 'var(--bg-hover)' }}>
                          <CalendarDays size={16} color="var(--error)" />
                        </div>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{holiday.name || '—'}</span>
                      </div>
                    </td>
                    <td><span style={{ color: 'var(--text-main)', fontWeight: 500 }}>{holiday.date ? formatDate(holiday.date) : '—'}</span></td>
                    <td>
                      <span className="badge badge-info">{getWeekdayLabel(holiday.date)}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                        <button onClick={() => handleDelete(holiday.id)} disabled={submitting} className="btn btn-outline resp-icon-btn" style={{ padding: '0.4rem', border: 'none' }} title="Xóa ngày lễ">
                          <Trash2 size={16} color="var(--error)" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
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
            itemLabel="ngày lễ"
            flush={false}
          />
        )}
      </div>

      {showModal && createPortal(
        <div className="resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)' }}>
          <div className="card glass animate-fade-in resp-modal-box resp-modal-pad" style={{ width: '450px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', backgroundColor: '#FFFFFF', borderRadius: '0.75rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', color: 'var(--text-main)', margin: 0 }}>Thêm Ngày Lễ</h2>
              <button className="resp-modal-close" onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <XCircle size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label className="form-label">Tên ngày lễ</label>
                <input required type="text" className="form-input" style={{ width: '100%' }} placeholder="VD: Tết Nguyên Đán" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
              </div>
              <div>
                <label className="form-label">Ngày nghỉ</label>
                <DateInput required className="form-input" style={{ width: '100%' }} value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
              </div>
              <div className="resp-modal-footer" style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowModal(false)} disabled={submitting}>Hủy</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={submitting}>
                  {submitting ? 'Đang lưu...' : 'Lưu'}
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
