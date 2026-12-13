import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import {
  ShieldAlert, Search, Plus, RefreshCw, Eye, X, Check,
  Shield, FileSpreadsheet, Activity, Clock, Lock, Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { TablePagination } from '../../../components/common/TablePagination';
import { formatDateTime } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

const MODULE_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'SECURITY', label: 'Bảo mật & Hệ thống' },
  { key: 'HR', label: 'Nhân sự & Hợp đồng' },
  { key: 'TIME_PAYROLL', label: 'Chấm công & Lương' },
  { key: 'RECRUITMENT_ASSET', label: 'Tuyển dụng & Tài sản' }
];

const getActionStyle = (action = '') => {
  const upper = action.toUpperCase();
  if (upper.includes('DELETE') || upper.includes('REJECT') || upper.includes('FAILED') || upper.includes('CANCEL') || upper.includes('NO_SHOW')) {
    return { color: 'var(--error)', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.3)' };
  }
  if (upper.includes('CREATE') || upper.includes('ADD') || upper.includes('SEND') || upper.includes('ACCEPT')) {
    return { color: 'var(--success)', bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.3)' };
  }
  if (upper.includes('APPROVE') || upper.includes('FINALIZE') || upper.includes('LOCK')) {
    return { color: 'var(--primary)', bg: 'rgba(105, 108, 255, 0.14)', border: 'rgba(105, 108, 255, 0.35)' };
  }
  if (upper.includes('LOGIN') || upper.includes('LOGOUT') || upper.includes('PASSWORD') || upper.includes('SECURITY')) {
    return { color: 'var(--warning)', bg: 'rgba(234, 179, 8, 0.12)', border: 'rgba(234, 179, 8, 0.3)' };
  }
  return { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', border: 'rgba(56, 189, 248, 0.3)' };
};

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeModule, setActiveModule] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [availableActions, setAvailableActions] = useState([]);
  const [summary, setSummary] = useState({
    totalAll: 0,
    todayCount: 0,
    securityCount: 0,
    hrCount: 0,
    timePayrollCount: 0,
    recruitmentAssetCount: 0
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAction, setNewAction] = useState('SECURITY_NOTE');
  const [newResource, setNewResource] = useState('');
  const [newOldVal, setNewOldVal] = useState('-');
  const [newNewVal, setNewNewVal] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get('/api/settings/audit-logs', {
        params: {
          page: currentPage,
          limit: pageSize,
          module: activeModule,
          action: actionFilter,
          search: debouncedSearch,
          fromDate: fromDate || undefined,
          toDate: toDate || undefined
        }
      });

      if (res.data?.data) {
        const mapped = res.data.data.map((l) => ({
          ...l,
          time: l.createdAt ? formatDateTime(l.createdAt) : (l.time || '—'),
          detailsText: l.details || '—'
        }));
        setLogs(mapped);
        setAvailableActions(res.data.actions || []);
        if (res.data.summary) setSummary(res.data.summary);
        if (res.data.pagination) {
          setTotalRecords(res.data.pagination.total || 0);
          setTotalPages(res.data.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Error fetching audit logs:', err);
      toast.error('Không thể tải nhật ký kiểm toán');
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, activeModule, actionFilter, debouncedSearch, fromDate, toDate]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleModuleChange = (key) => {
    setActiveModule(key);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setActiveModule('ALL');
    setSearchTerm('');
    setDebouncedSearch('');
    setActionFilter('ALL');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    const headers = ['Thời gian', 'Hành động (Action)', 'Người thực hiện', 'Phân hệ', 'Đối tượng', 'Chi tiết'];
    const rows = logs.map((l) => [
      `"${l.time}"`,
      `"${l.action}"`,
      `"${l.user}"`,
      `"${l.tableName || ''}"`,
      `"${l.recordId || l.resource || ''}"`,
      `"${(l.detailsText || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [
      headers.join(','),
      ...rows.map((row) => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Audit_Logs_HRM_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Đã tải xuống file Nhật ký Kiểm toán (trang hiện tại)!');
  };

  const handleCreateLog = async (e) => {
    e.preventDefault();
    if (!newResource || !newNewVal) {
      return toast.error('Vui lòng điền đủ thông tin đối tượng và nội dung');
    }

    try {
      await axios.post('/api/settings/audit-logs', {
        action: newAction,
        resource: newResource,
        details: `Cũ: ${newOldVal} | Mới: ${newNewVal}`
      });

      toast.success('Đã ghi lại nhật ký kiểm toán mới!');
      setShowAddModal(false);
      setNewResource('');
      setNewOldVal('-');
      setNewNewVal('');
      fetchLogs();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Lỗi khi ghi nhật ký kiểm toán');
    }
  };

  const tabCountMap = {
    ALL: summary.totalAll,
    SECURITY: summary.securityCount,
    HR: summary.hrCount,
    TIME_PAYROLL: summary.timePayrollCount,
    RECRUITMENT_ASSET: summary.recruitmentAssetCount
  };

  return (
    <div className="flex-col gap-5 animate-fade-in" style={{ padding: '0 0.5rem' }}>
      <PageHeader
        icon={<ShieldAlert size={20} />}
        title="Nhật Ký Kiểm Toán & An Toàn Dữ Liệu (Audit Logs)"
        badge="Immutable Trail"
        subtitle="Lưu vết các thao tác thay đổi dữ liệu, phê duyệt nghiệp vụ và sự kiện bảo mật trên toàn hệ thống"
        actions={
          <>
            <button onClick={fetchLogs} className="btn btn-outline flex items-center gap-1.5" style={{ height: 36 }} disabled={loading}>
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Làm mới</span>
            </button>
            <button onClick={() => setShowAddModal(true)} className="btn btn-outline flex items-center gap-1.5" style={{ height: 36 }}>
              <Plus size={15} />
              <span>Ghi Vết Kiểm Toán</span>
            </button>
            <button onClick={handleExportCSV} className="btn btn-primary flex items-center gap-1.5" style={{ height: 36 }}>
              <FileSpreadsheet size={15} />
              <span>Xuất CSV</span>
            </button>
          </>
        }
      />

      {/* 1. KPI Tóm tắt nhanh */}
      <div className="grid grid-cols-4 gap-4">
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-medium">Tổng bản ghi kiểm toán</div>
            <div className="text-2xl font-extrabold mt-1">{summary.totalAll}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(105, 108, 255, 0.14)' }}>
            <Activity size={20} color="var(--primary)" />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-medium">Sự kiện hôm nay</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: 'var(--success)' }}>{summary.todayCount}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(34, 197, 94, 0.12)' }}>
            <Clock size={20} color="var(--success)" />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-medium">Bảo mật & Hệ thống</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: 'var(--warning)' }}>{summary.securityCount}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(234, 179, 8, 0.12)' }}>
            <Lock size={20} color="var(--warning)" />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-medium">Nhân sự, Lương & Tuyển dụng</div>
            <div className="text-2xl font-extrabold mt-1">
              {summary.hrCount + summary.timePayrollCount + summary.recruitmentAssetCount}
            </div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: 'rgba(56, 189, 248, 0.12)' }}>
            <Users size={20} color="#38bdf8" />
          </div>
        </div>
      </div>

      {/* 2. Bảng Dữ Liệu Nhật Ký */}
      <div className="card glass flex-col gap-0" style={{ padding: 0, borderRadius: '16px', overflow: 'hidden' }}>
        {/* Thanh Tab phân hệ */}
        <div className="flex items-center gap-2 px-4 pt-3 pb-2 overflow-x-auto" style={{ borderBottom: '1px solid var(--border)' }}>
          {MODULE_TABS.map((tab) => {
            const isActive = activeModule === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleModuleChange(tab.key)}
                className={`btn ${isActive ? 'btn-primary' : 'btn-outline'}`}
                style={{
                  height: 34,
                  fontSize: '0.82rem',
                  padding: '0 0.85rem',
                  whiteSpace: 'nowrap',
                  borderColor: isActive ? 'var(--primary)' : 'transparent',
                  background: isActive ? 'var(--primary)' : 'rgba(255,255,255,0.03)'
                }}
              >
                <span>{tab.label}</span>
                <span className="ml-1.5 text-xs opacity-80">({tabCountMap[tab.key] ?? 0})</span>
              </button>
            );
          })}
        </div>

        {/* Bộ lọc Server-side */}
        <div className="p-4 flex justify-between items-center gap-3 flex-wrap" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center gap-3" style={{ flex: 1, minWidth: '240px', maxWidth: '380px' }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Tìm hành động, bảng dữ liệu, chi tiết..."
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

          <div className="flex items-center gap-2 flex-wrap">
            <select
              className="form-input"
              style={{ width: 'auto', minWidth: '190px', height: 38, padding: '0 0.75rem', fontSize: '0.85rem' }}
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="ALL">Tất cả hành động</option>
              {availableActions.map((act) => (
                <option key={act} value={act}>{act}</option>
              ))}
            </select>

            <input
              type="date"
              className="form-input"
              style={{ width: 'auto', height: 38, fontSize: '0.82rem' }}
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setCurrentPage(1); }}
              title="Từ ngày"
            />
            <span className="text-muted text-xs">→</span>
            <input
              type="date"
              className="form-input"
              style={{ width: 'auto', height: 38, fontSize: '0.82rem' }}
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setCurrentPage(1); }}
              title="Đến ngày"
            />

            {(activeModule !== 'ALL' || searchTerm || actionFilter !== 'ALL' || fromDate || toDate) && (
              <button onClick={handleResetFilters} className="btn btn-outline text-xs" style={{ height: 38 }}>
                Xóa lọc
              </button>
            )}
          </div>
        </div>

        <div className="table-container" style={{ margin: 0, borderRadius: 0 }}>
          <table>
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.02)' }}>
                <th style={{ width: '165px' }}>THỜI GIAN</th>
                <th style={{ width: '210px' }}>HÀNH ĐỘNG</th>
                <th style={{ width: '190px' }}>NGƯỜI THỰC HIỆN</th>
                <th style={{ width: '220px' }}>PHÂN HỆ / ĐỐI TƯỢNG</th>
                <th>CHI TIẾT THAO TÁC</th>
                <th className="text-center" style={{ width: '75px' }}>XEM</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center p-12 text-muted">
                    Đang tải nhật ký kiểm toán...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center p-12 text-muted">
                    Không tìm thấy nhật ký kiểm toán phù hợp.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const badge = getActionStyle(log.action);
                  return (
                    <tr key={log.id}>
                      <td className="text-muted text-xs font-mono">{log.time}</td>

                      <td>
                        <span
                          className="font-bold text-xs"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '999px',
                            color: badge.color,
                            backgroundColor: badge.bg,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {log.action}
                        </span>
                      </td>

                      <td>
                        <span className="badge badge-outline font-semibold">{log.user}</span>
                      </td>

                      <td>
                        <div className="flex-col gap-0.5">
                          <span className="text-xs font-bold text-main">{log.tableName || 'SYSTEM'}</span>
                          <span className="text-xs text-muted font-mono" style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.recordId || log.resource}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span
                          className="text-xs text-main"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {log.detailsText}
                        </span>
                      </td>

                      <td className="text-center">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="btn btn-outline"
                          style={{ padding: '0.3rem 0.5rem', height: 30 }}
                          title="Xem chi tiết bản ghi kiểm toán"
                        >
                          <Eye size={13} />
                        </button>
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
          totalItems={totalRecords}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
          itemLabel="bản ghi"
        />
      </div>

      {/* MODAL 1: XEM CHI TIẾT NHẬT KÝ */}
      {selectedLog && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card glass animate-fade-in" style={{
            width: '100%', maxWidth: '540px', backgroundColor: '#1e1e2d',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
            borderRadius: '16px', padding: '2rem'
          }}>
            <div className="flex justify-between items-center mb-6 pb-3" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl" style={{ backgroundColor: 'rgba(234, 179, 8, 0.15)' }}>
                  <ShieldAlert size={22} color="var(--warning)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#fff' }}>
                    Chi Tiết Bản Ghi Kiểm Toán
                  </h3>
                  <p className="text-muted text-xs mt-0.5 font-mono">ID: {selectedLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="btn btn-outline"
                style={{ padding: '0.4rem', border: 'none', borderRadius: '50%' }}
              >
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            <div className="flex-col gap-3 text-sm">
              <div className="flex justify-between items-center p-3 rounded-xl" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Hành động:</span>
                <strong style={{ color: getActionStyle(selectedLog.action).color }}>{selectedLog.action}</strong>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Tài khoản thực hiện:</span>
                <strong className="text-main">{selectedLog.user}</strong>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Thời điểm:</span>
                <span className="font-mono text-muted">{selectedLog.time}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Phân hệ / Bảng:</span>
                <span className="font-mono text-main">{selectedLog.tableName || '—'}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Mã đối tượng:</span>
                <span className="font-mono text-xs text-muted">{selectedLog.recordId || selectedLog.resource}</span>
              </div>
              <div className="p-3 rounded-xl flex-col gap-1.5" style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)' }}>
                <span className="text-muted">Nội dung chi tiết:</span>
                <p className="text-main text-xs m-0" style={{ lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {selectedLog.detailsText}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <button type="button" onClick={() => setSelectedLog(null)} className="btn btn-outline">
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: GHI VẾT KIỂM TOÁN THỦ CÔNG */}
      {showAddModal && createPortal(
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card glass animate-fade-in" style={{
            width: '100%', maxWidth: '520px', backgroundColor: '#1e1e2d',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8)',
            borderRadius: '16px', padding: '2rem'
          }}>
            <div className="flex justify-between items-center mb-6 pb-3" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl" style={{ backgroundColor: 'rgba(105, 108, 255, 0.15)' }}>
                  <Shield size={22} color="var(--primary)" />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#fff' }}>
                    Ghi Vết Kiểm Toán Thủ Công
                  </h3>
                  <p className="text-muted text-xs mt-0.5">Lưu nhật ký bảo mật hoặc kiểm toán tuân thủ</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="btn btn-outline"
                style={{ padding: '0.4rem', border: 'none', borderRadius: '50%' }}
              >
                <X size={20} color="var(--text-muted)" />
              </button>
            </div>

            <form onSubmit={handleCreateLog} className="flex-col gap-4">
              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>Mã hành động (Action Code)</label>
                <select className="form-input" value={newAction} onChange={(e) => setNewAction(e.target.value)}>
                  <option value="SECURITY_NOTE">SECURITY_NOTE (Ghi chú an toàn)</option>
                  <option value="AUDIT_VERIFY">AUDIT_VERIFY (Kiểm tra tuân thủ)</option>
                  <option value="DB_BACKUP">DB_BACKUP (Sao lưu dữ liệu)</option>
                  <option value="ACCESS_OVERRIDE">ACCESS_OVERRIDE (Cấp quyền khẩn cấp)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ fontWeight: 600 }}>
                  Đối tượng kiểm toán <span style={{ color: 'var(--error)' }}>*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Kiểm tra dữ liệu hồ sơ nhân sự tháng 12..."
                  className="form-input"
                  value={newResource}
                  onChange={(e) => setNewResource(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 600 }}>Giá trị trước</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newOldVal}
                    onChange={(e) => setNewOldVal(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 600 }}>
                    Giá trị sau <span style={{ color: 'var(--error)' }}>*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Đã xác nhận khớp 100%"
                    className="form-input"
                    value={newNewVal}
                    onChange={(e) => setNewNewVal(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-outline">
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary flex items-center gap-2">
                  <Check size={16} /> Lưu Nhật Ký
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
