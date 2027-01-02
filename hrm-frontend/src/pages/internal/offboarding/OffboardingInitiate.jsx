import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  UserMinus, Search, CheckCircle2, ArrowRight, ClipboardList, FileSignature
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { InitiateOffboardingModal } from './OffboardingModals';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { PageHeader } from '../../../components/common/PageHeader';

export const OffboardingInitiate = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [allEmployees, setAllEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Modal
  const [showInitiateModal, setShowInitiateModal] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        axios.get('/api/employees'),
        axios.get('/api/departments')
      ]);
      setAllEmployees(empRes.data || []);
      setDepartments(deptRes.data || []);
    } catch (error) {
      console.error('Error fetching employees for initiate:', error);
      toast.error('Lỗi khi tải danh sách nhân sự');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter Active Employees
  const filteredActiveEmployees = useMemo(() => {
    return allEmployees.filter(emp => {
      if (emp.status === 'RESIGNED') return false; // Hide already resigned
      const matchSearch = !searchTerm || 
        emp.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.phone?.includes(searchTerm);
      const matchDept = !deptFilter || emp.departmentId === deptFilter;
      return matchSearch && matchDept;
    });
  }, [allEmployees, searchTerm, deptFilter]);

  const {
    currentPage,
    setCurrentPage,
    pageSize: itemsPerPage,
    setPageSize: setItemsPerPage,
    totalItems,
    totalPages,
    paginatedItems: paginatedEmployees,
  } = usePagination(filteredActiveEmployees, 10);

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<UserMinus size={20} />}
        iconBg="#FEF2F2"
        iconColor="#DC2626"
        title="Khởi tạo Thôi việc & Tiếp nhận Đơn xin nghỉ"
        badge={
          <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', backgroundColor: '#FEF2F2', color: '#991B1B', border: '1px solid #FECACA' }}>
            TIẾP NHẬN BÁO GIẢM
          </span>
        }
        subtitle="Chọn nhân sự nộp đơn xin thôi việc hoặc thỏa thuận chấm dứt hợp đồng để khởi tạo quy trình bàn giao 4 giai đoạn"
        actions={
          <button
            onClick={() => navigate('/internal/offboarding/checklist')}
            className="btn btn-outline"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
          >
            Xem Tiến độ Checklist Bàn giao <ArrowRight size={15} />
          </button>
        }
      />

      {/* 2. Banner Quy trình chuẩn */}
      <div style={{ backgroundColor: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '10px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
        <div style={{ color: '#ea580c', marginTop: '2px' }}>
          <CheckCircle2 size={20} />
        </div>
        <div style={{ fontSize: '0.84rem', color: '#9a3412', lineHeight: 1.5 }}>
          <strong>Lưu ý nghiệp vụ Tiếp nhận Thôi việc:</strong>
          <div>
            1. Khi chọn nhân viên và nhập Ngày làm việc cuối cùng, hệ thống sẽ tự động gán bộ <strong>Checklist Bàn giao chuẩn 4 giai đoạn</strong>.<br/>
            2. Tài khoản của nhân sự sẽ tiếp tục hoạt động cho đến hết <strong>Ngày làm việc cuối cùng</strong> hoặc khi HR thực hiện Chốt thôi việc.<br/>
            3. Nếu nhân viên còn nắm giữ tài sản công ty (Laptop, Thẻ từ...), hệ thống sẽ yêu cầu hoàn tất thu hồi trước khi cho phép chốt hồ sơ thôi việc.
          </div>
        </div>
      </div>

      {/* 3. Bảng Nhân sự đang công tác để chọn khởi tạo */}
      <div className="card glass" style={{ display: 'flex', flexDirection: 'column', padding: 0 }}>
        
        {/* Bộ lọc */}
        <div className="resp-stack resp-card-pad" style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: '#ffffff' }}>
          <div className="resp-filter-bar" style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '300px' }}>
            <div className="resp-filter-item" style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                placeholder="Tìm nhân sự theo họ tên, mã NV, số điện thoại..." 
                className="form-input"
                style={{ paddingLeft: '2.25rem', width: '100%', fontSize: '0.85rem' }}
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              />
            </div>

            <select
              className="form-select resp-filter-item resp-select-safe"
              style={{ width: '220px', fontSize: '0.85rem' }}
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="">-- Tất cả phòng ban --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Tìm thấy <strong style={{ color: '#0f172a' }}>{filteredActiveEmployees.length}</strong> nhân sự đang công tác
          </div>
        </div>

        {/* Table */}
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table style={{ minWidth: '950px' }}>
            <thead>
              <tr>
                <th>Mã NV</th>
                <th>Họ và tên</th>
                <th>Phòng ban</th>
                <th>Vị trí</th>
                <th>Loại hợp đồng</th>
                <th>Trạng thái hiện tại</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Đang nạp danh sách nhân sự...</td></tr>
              ) : paginatedEmployees.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Không tìm thấy nhân viên phù hợp</td></tr>
              ) : (
                paginatedEmployees.map(emp => {
                  const latestContractType = emp.contracts?.find(c => c.status === 'ACTIVE')?.contractType || emp.contracts?.[0]?.contractType;
                  const contractLabelMap = {
                    INDEFINITE: 'HĐ Không xác định thời hạn',
                    OFFICIAL_1Y: 'HĐ Xác định thời hạn (1 năm)',
                    OFFICIAL: 'HĐ Lao động chính thức',
                    PROBATION: 'Hợp đồng Thử việc',
                    INTERNSHIP: 'Hợp đồng Thực tập sinh'
                  };
                  const contractLabel = contractLabelMap[latestContractType] || 'Chưa có hợp đồng';
                  const isOffboarding = Boolean(emp.resignationDate);

                  return (
                  <tr key={emp.id}>
                    <td style={{ fontWeight: 600, color: 'var(--primary)' }}>{emp.code}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{emp.fullName}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{emp.email || '—'}</div>
                    </td>
                    <td>{emp.department?.name || 'Chưa gán'}</td>
                    <td>{emp.position?.title || 'Chưa có chức danh'}</td>
                    <td>
                      <span style={{ fontSize: '0.8rem', color: '#475569' }}>
                        {contractLabel}
                      </span>
                    </td>
                    <td>
                      {isOffboarding ? (
                        <span className="badge" style={{ fontSize: '0.72rem', backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa' }}>
                          Đang bàn giao
                        </span>
                      ) : (
                        <span className="badge badge-success" style={{ fontSize: '0.72rem' }}>
                          {emp.status === 'ACTIVE' ? 'Đang làm việc' : emp.status}
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          onClick={() => setShowInitiateModal(emp)}
                          className="btn btn-outline"
                          style={{ height: 28, padding: '0 8px', fontSize: '0.75rem', color: '#ea580c', borderColor: '#fdba74', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          title="Khởi tạo nhanh lịch nghỉ & bộ checklist bàn giao 4 giai đoạn"
                        >
                          <ClipboardList size={13} /> Bàn giao
                        </button>
                        <button
                          onClick={() => navigate(`/internal/employees/decisions/create?type=TERMINATION&employeeId=${emp.id}`)}
                          className="btn btn-outline"
                          style={{ height: 28, padding: '0 8px', fontSize: '0.75rem', color: '#dc2626', borderColor: '#fca5a5', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          title="Soạn thảo Quyết định thôi việc & Kích hoạt bàn giao"
                        >
                          <FileSignature size={13} /> Lập QĐ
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

        {/* Phân trang */}
        {!loading && (
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={itemsPerPage}
            totalItems={totalItems}
            onPageChange={setCurrentPage}
            onPageSizeChange={setItemsPerPage}
            itemLabel="nhân viên"
          />
        )}
      </div>

      {/* Modal Khởi tạo */}
      {showInitiateModal && (
        <InitiateOffboardingModal
          employee={showInitiateModal}
          onClose={() => setShowInitiateModal(null)}
          onSuccess={() => {
            navigate('/internal/offboarding/checklist');
          }}
        />
      )}

    </div>
  );
};
