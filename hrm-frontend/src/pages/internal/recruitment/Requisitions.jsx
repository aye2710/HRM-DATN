import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Briefcase, Search, Plus, Filter, Edit2, Trash2, Users, X, 
  AlertTriangle, Calendar, Sparkles, MapPin, Building, FileText, 
  Clock, UserCheck, CheckCircle2, Lock 
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

// Danh mục chuẩn các cấp bậc (đồng bộ 100% giá trị với Positions.jsx)
const REQUISITION_LEVELS = [
  { value: 'Intern', label: 'Intern (Thực tập sinh)' },
  { value: 'Fresher', label: 'Fresher (Mới tốt nghiệp)' },
  { value: 'Junior', label: 'Junior (Sơ cấp)' },
  { value: 'Staff', label: 'Staff (Nhân viên chính thức)' },
  { value: 'Mid', label: 'Mid-level (Trung cấp)' },
  { value: 'Senior', label: 'Senior (Chuyên viên cao cấp)' },
  { value: 'Lead', label: 'Team Lead (Trưởng nhóm)' },
  { value: 'Manager', label: 'Manager (Quản lý / Trưởng phòng)' },
  { value: 'Director', label: 'Director (Giám đốc khối)' }
];

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getLevelDisplay = (val) => {
  if (!val) return '';
  if (val === 'Mid') return 'Mid-level';
  if (val === 'Lead') return 'Team Lead';
  return val;
};

export const Requisitions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  const [requisitions, setRequisitions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editingId, setEditingId] = useState('');
  const [editingMeta, setEditingMeta] = useState({ originalStatus: 'DRAFT', candidateCount: 0, hiredCount: 0 });
  const [saving, setSaving] = useState(false);
  
  const getTodayStr = () => toISODateString(new Date());

  const initialFormState = { 
    title: '', 
    description: '', 
    amount: 1, 
    publishDate: toISODateString(new Date()),
    deadline: '', 
    status: 'DRAFT', 
    departmentId: '',
    positionId: '',
    salaryRange: '',
    jobType: 'Full-time',
    level: '',
    location: '',
    workplaceType: 'On-site',
    experienceLevel: '',
    recruitmentReason: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      axios.get('/api/job-postings'),
      axios.get('/api/departments'),
      axios.get('/api/positions')
    ])
    .then(([jobRes, deptRes, posRes]) => {
      setRequisitions(jobRes.data);
      setDepartments(deptRes.data);
      setPositions(posRes.data);
    })
    .catch(err => console.error(err))
    .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenAdd = () => {
    setModalMode('add');
    setEditingMeta({ originalStatus: 'DRAFT', candidateCount: 0, hiredCount: 0 });
    setFormData({
      ...initialFormState,
      publishDate: getTodayStr()
    });
    setShowModal(true);
  };

  const handleOpenEdit = (req) => {
    setModalMode('edit');
    setEditingId(req.id);
    const candidateCount = req._count?.candidates ?? (req.candidates?.length || 0);
    const hiredCount = req.candidates ? req.candidates.filter(c => c.status === 'HIRED').length : 0;
    setEditingMeta({
      originalStatus: req.status || 'DRAFT',
      candidateCount,
      hiredCount
    });
    setFormData({
      title: req.title || '',
      description: req.description || '',
      amount: req.amount || 1,
      publishDate: req.publishDate ? toISODateString(req.publishDate) : '',
      deadline: req.deadline ? toISODateString(req.deadline) : '',
      status: req.status || 'DRAFT',
      departmentId: req.departmentId || '',
      positionId: req.positionId || '',
      salaryRange: req.salaryRange || '',
      jobType: req.jobType || 'Full-time',
      level: req.level || '',
      location: req.location || '',
      workplaceType: req.workplaceType || 'On-site',
      experienceLevel: req.experienceLevel || '',
      recruitmentReason: req.recruitmentReason || ''
    });
    setShowModal(true);
  };

  // Chọn vị trí -> tự động liên kết phòng ban, mức lương, cấp bậc và sinh tiêu đề gợi ý
  const handlePositionChange = (e) => {
    const posId = e.target.value;
    const selectedPos = positions.find(p => p.id === posId);
    
    if (selectedPos) {
      let salaryText = 'Thỏa thuận';
      if (selectedPos.minSalary > 0 && selectedPos.maxSalary > 0) {
        salaryText = `${selectedPos.minSalary.toLocaleString('vi-VN')} - ${selectedPos.maxSalary.toLocaleString('vi-VN')} VNĐ`;
      } else if (selectedPos.minSalary > 0) {
        salaryText = `Từ ${selectedPos.minSalary.toLocaleString('vi-VN')} VNĐ`;
      } else if (selectedPos.maxSalary > 0) {
        salaryText = `Lên đến ${selectedPos.maxSalary.toLocaleString('vi-VN')} VNĐ`;
      }

      const newLevel = selectedPos.level || 'Mid';
      const displayLevel = getLevelDisplay(newLevel);
      
      // Khử trùng lặp cấp bậc nếu tên vị trí đã chứa cấp bậc (VD: "Chuyên viên DevOps (Junior)")
      const titleBase = selectedPos.title.trim();
      const escapedRaw = escapeRegex(newLevel);
      const escapedDisp = escapeRegex(displayLevel);
      const hasLevel = new RegExp(`\\(${escapedRaw}\\)|\\b${escapedRaw}\\b|\\(${escapedDisp}\\)|\\b${escapedDisp}\\b`, 'i').test(titleBase);
      const levelSuffix = hasLevel ? '' : ` (${displayLevel})`;
      const countPrefix = formData.amount > 1 ? `${formData.amount} ` : '';
      const autoTitle = `Tuyển dụng ${countPrefix}${titleBase}${levelSuffix}`;

      setFormData({
        ...formData,
        positionId: posId,
        departmentId: selectedPos.departmentId || '',
        level: newLevel,
        salaryRange: salaryText,
        title: autoTitle
      });
    } else {
      setFormData({ 
        ...formData, 
        positionId: posId,
        departmentId: '',
        level: '',
        salaryRange: ''
      });
    }
  };

  // Nút sinh tiêu đề gợi ý chủ động
  const handleSuggestTitle = () => {
    const selectedPos = positions.find(p => p.id === formData.positionId);
    if (!selectedPos) {
      toast('Vui lòng chọn Vị trí (Chức danh) trước khi tạo tiêu đề!', { icon: 'ℹ️' });
      return;
    }
    const countPrefix = formData.amount > 1 ? `${formData.amount} ` : '';
    const titleBase = selectedPos.title.trim();
    const currLevel = formData.level || selectedPos.level || '';
    const displayLevel = getLevelDisplay(currLevel);
    const escapedRaw = escapeRegex(currLevel);
    const escapedDisp = escapeRegex(displayLevel);
    const hasLevel = currLevel && new RegExp(`\\(${escapedRaw}\\)|\\b${escapedRaw}\\b|\\(${escapedDisp}\\)|\\b${escapedDisp}\\b`, 'i').test(titleBase);
    const levelSuffix = (!currLevel || hasLevel) ? '' : ` (${displayLevel})`;
    const generated = `Tuyển dụng ${countPrefix}${titleBase}${levelSuffix}`;
    setFormData(prev => ({ ...prev, title: generated }));
    toast.success('Đã cập nhật tiêu đề gợi ý!');
  };

  // Khi đổi ngày phát hành -> đồng bộ ngày kết thúc nếu ngày kết thúc < ngày phát hành
  const handlePublishDateChange = (newPublishDate) => {
    setFormData(prev => {
      const nextState = { ...prev, publishDate: newPublishDate };
      if (nextState.deadline && nextState.deadline < newPublishDate) {
        nextState.deadline = newPublishDate;
      }
      return nextState;
    });
  };

  // Nút chọn nhanh ngày kết thúc (+15, +30, +45 ngày tính từ ngày phát hành)
  const handleQuickDeadline = (days) => {
    const baseStr = formData.publishDate || getTodayStr();
    const d = new Date(baseStr);
    d.setDate(d.getDate() + days);
    setFormData(prev => ({ ...prev, deadline: d.toLocaleDateString('en-CA') }));
  };

  // Nút điền mẫu JD chuẩn tự động
  const handleGenerateJdTemplate = () => {
    const selectedPos = positions.find(p => p.id === formData.positionId);
    const posTitle = selectedPos ? selectedPos.title : (formData.title || 'Vị trí công tác');
    const levelText = formData.level || 'Chính thức';
    const locText = formData.location ? `tại ${formData.location} (${formData.workplaceType || 'On-site'})` : '';

    const template = `📌 1. MÔ TẢ CÔNG VIỆC:
- Tiếp nhận và trực tiếp triển khai các nhiệm vụ chuyên môn theo vai trò ${posTitle} ${locText}.
- Phối hợp chặt chẽ với các phòng ban liên quan để đảm bảo tiến độ và chất lượng dự án.
- Nghiên cứu, đề xuất các giải pháp cải tiến quy trình làm việc nhằm nâng cao hiệu suất chung.
- Báo cáo định kỳ kết quả công việc và tiến độ cho Trưởng bộ phận.

🎯 2. YÊU CẦU ỨNG VIÊN:
- Trình độ: Tốt nghiệp Cao đẳng/Đại học chuyên ngành liên quan hoặc có năng lực thực tế tương đương.
- Cấp bậc / Kinh nghiệm: ${levelText} (${formData.experienceLevel || 'Phù hợp với cấp bậc ứng tuyển'}).
- Kỹ năng giao tiếp, làm việc nhóm tốt, có tinh thần trách nhiệm và chủ động trong công việc.
- Tư duy logic, khả năng giải quyết vấn đề và ham học hỏi nghiệp vụ/công nghệ mới.

🎁 3. QUYỀN LỢI ĐƯỢC HƯỞNG:
- Thu nhập cạnh tranh: ${formData.salaryRange || 'Thỏa thuận theo năng lực'}.
- Đóng BHXH, BHYT, BHTN đầy đủ theo quy định của Luật Lao động.
- Thưởng hiệu quả kinh doanh, thưởng dự án, thưởng các dịp lễ tết và tháng lương 13.
- Cơ hội đào tạo nâng cao chuyên môn và lộ trình thăng tiến nghề nghiệp rõ ràng.
- Môi trường làm việc trẻ trung, năng động, teambuilding định kỳ hàng năm.`;

    setFormData(prev => ({ ...prev, description: template }));
    toast.success('Đã điền mẫu JD chuẩn!');
  };

  const handleSave = () => {
    if (saving) return;
    if (!formData.title?.trim()) return toast.error("Vui lòng nhập tên chiến dịch tuyển dụng");
    // Chỉ bắt buộc chọn Vị trí khi ô Vị trí không bị khóa (tránh kẹt chết với chiến dịch cũ positionId: null đang PUBLISHED / đã có ứng viên)
    if (!lockPositionField && !formData.positionId) return toast.error("Vui lòng chọn Vị trí (Chức danh) cần tuyển");
    if (!formData.deadline) return toast.error("Vui lòng chọn Ngày kết thúc");
    if (modalMode === 'edit' && formData.amount < editingMeta.hiredCount) {
      return toast.error(`Số lượng cần tuyển (${formData.amount}) không được nhỏ hơn số nhân sự đã tiếp nhận (${editingMeta.hiredCount})!`);
    }
    
    const today = getTodayStr();
    if (modalMode === 'add' && formData.publishDate && formData.publishDate < today) {
      return toast.error("Ngày phát hành không được chọn ngày trong quá khứ!");
    }
    const minEndDate = formData.publishDate || today;
    if (formData.deadline < minEndDate) {
      return toast.error("Ngày kết thúc không được bé hơn Ngày phát hành!");
    }
    
    setSaving(true);
    // Khi sửa tin đang PUBLISHED, chỉ gửi đúng các trường vận hành được phép (tránh lỗi 400 coreModified do trường null/múi giờ)
    const payload = isPublishedEdit
      ? {
          status: formData.status,
          amount: formData.amount,
          deadline: formData.deadline
        }
      : formData;
    const req = modalMode === 'add'
      ? axios.post('/api/job-postings', payload)
      : axios.put(`/api/job-postings/${editingId}`, payload);
    req
      .then(() => {
        toast.success(modalMode === 'add' ? "Thêm yêu cầu tuyển dụng thành công!" : "Cập nhật thành công!");
        fetchData();
        setShowModal(false);
      })
      .catch(err => {
        const errMsg = err.response?.data?.error || (modalMode === 'add' ? "Lỗi khi thêm yêu cầu" : "Lỗi khi cập nhật");
        Swal.fire({
          title: 'Kiểm Soát Tuyển Dụng',
          text: errMsg,
          icon: 'warning',
          confirmButtonText: 'Đã hiểu',
          confirmButtonColor: '#7c3aed'
        });
      })
      .finally(() => setSaving(false));
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({ 
      title: 'Xác nhận xóa', 
      text: 'Bạn có chắc muốn xóa Yêu cầu này?', 
      icon: 'warning', 
      showCancelButton: true, 
      confirmButtonText: 'Đồng ý', 
      cancelButtonText: 'Hủy' 
    });
    if (result.isConfirmed) {
      axios.delete(`/api/job-postings/${id}`)
        .then(() => {
          toast.success("Đã xóa yêu cầu tuyển dụng!");
          fetchData();
        })
        .catch(err => toast.error(err.response?.data?.error || "Lỗi xóa"));
    }
  };

  // Trạng thái khóa thông tin khi đang Phát hành / đã có ứng viên
  const isPublishedEdit = modalMode === 'edit' && editingMeta.originalStatus === 'PUBLISHED';
  const hasCandidates = modalMode === 'edit' && editingMeta.candidateCount > 0;
  const lockCoreFields = isPublishedEdit;
  const lockPositionField = isPublishedEdit || hasCandidates;
  const lockedInputStyle = { opacity: 0.72, cursor: 'not-allowed', backgroundColor: 'var(--bg-hover)' };

  // Tính định biên phòng ban hiện tại
  const selectedDept = departments.find(d => d.id === formData.departmentId);
  const currentEmpCount = selectedDept?._count?.employees || 0;
  const deptQuota = selectedDept?.quota || 15;
  const remainingQuota = Math.max(0, deptQuota - currentEmpCount);
  const remainingNeeded = Math.max(0, formData.amount - (modalMode === 'edit' ? editingMeta.hiredCount : 0));
  const isOverQuota = selectedDept && remainingNeeded > remainingQuota;

  const filteredRequisitions = requisitions.filter(r => {
    const matchSearch = r.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDept = deptFilter === '' || r.departmentId === deptFilter;
    const matchStatus = statusFilter === '' || r.status === statusFilter;
    return matchSearch && matchDept && matchStatus;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedRequisitions,
  } = usePagination(filteredRequisitions, 10);

  return (
    <div className="flex-col gap-5 animate-fade-in relative" style={{ padding: '0 0.5rem' }}>
      <PageHeader
        icon={<FileText size={20} />}
        title="Yêu cầu Tuyển dụng"
        badge="ĐỊNH BIÊN TUYỂN DỤNG"
        subtitle="Quản lý các chiến dịch tuyển dụng và kiểm soát trần định biên nhân sự theo phòng ban"
        actions={
          <button onClick={handleOpenAdd} className="btn btn-primary">
            <Plus size={18} /> Lập Phiếu Tuyển dụng
          </button>
        }
      />

      <div className="card glass flex-col gap-4" style={{ flex: 1 }}>
        <div className="flex justify-between items-center">
          <div className="flex gap-4 items-center w-full resp-filter-bar">
            <div className="resp-filter-item" style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
              <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Tìm kiếm chiến dịch..." 
                className="form-input w-full"
                style={{ paddingLeft: '2.5rem' }}
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              />
            </div>
            
            <select
              className="form-input resp-filter-item resp-select-safe"
              style={{ width: '200px' }}
              value={deptFilter}
              onChange={(e) => { setDeptFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="">-- Tất cả phòng ban --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            
            <select
              className="form-input resp-filter-item resp-select-safe"
              style={{ width: '180px' }}
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            >
              <option value="">-- Trạng thái --</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Phát hành</option>
              <option value="CLOSED">Ngừng phát hành</option>
            </select>
          </div>
        </div>

        <div className="table-container">
          <table className="resp-table-min-lg">
            <thead>
              <tr>
                <th>Chiến dịch / Vị trí</th>
                <th>Phòng ban</th>
                <th>Số lượng</th>
                <th>Mức lương</th>
                <th>Ngày phát hành</th>
                <th>Ngày kết thúc</th>
                <th>Tiến độ</th>
                <th>Trạng thái</th>
                <th className="text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center text-muted py-8">Đang tải dữ liệu...</td>
                </tr>
              ) : paginatedRequisitions.length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center text-muted py-8">Chưa có yêu cầu tuyển dụng nào</td>
                </tr>
              ) : (
                paginatedRequisitions.map(req => {
                  const hiredCount = req.candidates ? req.candidates.filter(c => c.status === 'HIRED').length : 0;
                  const ratio = req.amount > 0 ? (hiredCount / req.amount) * 100 : 0;

                  return (
                    <tr key={req.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg" style={{ backgroundColor: 'var(--bg-hover)' }}>
                            <Briefcase size={16} color="var(--primary)" />
                          </div>
                          <div className="flex-col">
                            <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{req.title}</span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {req.position?.title ? `${req.position.title} • ` : ''}
                              {req.level ? `${getLevelDisplay(req.level)} • ` : ''}{req.jobType || 'Full-time'}
                              {req.location ? ` • ${req.location}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        {req.department?.name || '-'}
                      </td>
                      <td>
                        <div className="flex items-center gap-1 font-bold">
                          <Users size={14} color="var(--text-muted)" /> {req.amount}
                        </div>
                      </td>
                      <td>
                        <span style={{ color: 'var(--success)', fontWeight: 500 }}>{req.salaryRange || 'Thỏa thuận'}</span>
                      </td>
                      <td>
                        <span className="text-xs font-medium text-[var(--text-main)]">
                          {req.publishDate 
                            ? formatDate(req.publishDate) 
                            : (req.createdAt ? formatDate(req.createdAt) : '-')}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs font-medium" style={{ color: req.deadline ? 'var(--text-main)' : 'var(--text-muted)' }}>
                          {req.deadline ? formatDate(req.deadline) : '-'}
                        </span>
                      </td>
                      <td>
                        <div className="flex-col gap-1">
                          <div className="flex justify-between items-center" style={{ fontSize: '0.85rem' }}>
                            <span>{hiredCount} / {req.amount}</span>
                            <span style={{ color: 'var(--text-muted)' }}>{Math.round(ratio)}%</span>
                          </div>
                          <div style={{ width: '100px', height: '6px', backgroundColor: 'var(--bg-hover)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, ratio)}%`, backgroundColor: 'var(--success)', borderRadius: '3px' }}></div>
                          </div>
                        </div>
                      </td>
                      <td>
                        {(() => {
                          const todayStr = getTodayStr();
                          const isFuturePublish = req.publishDate && toISODateString(req.publishDate) > todayStr;
                          
                          if (req.status === 'PUBLISHED') {
                            if (isFuturePublish) {
                              return (
                                <span className="badge badge-warning" title={`Tự động đăng lên trang tuyển vào ngày ${formatDate(req.publishDate)}`}>
                                  Chờ đăng ({formatDate(req.publishDate)})
                                </span>
                              );
                            }
                            return <span className="badge badge-success">Phát hành</span>;
                          }
                          if (req.status === 'CLOSED') {
                            return <span className="badge badge-error">Ngừng phát hành</span>;
                          }
                          return <span className="badge badge-purple">Bản nháp</span>;
                        })()}
                      </td>
                      <td className="text-center">
                        {(() => {
                          const totalCandidates = req._count?.candidates ?? (req.candidates?.length || 0);
                          const cannotDelete = req.status === 'PUBLISHED' || totalCandidates > 0;
                          const deleteTooltip = req.status === 'PUBLISHED'
                            ? 'Không thể xóa tin đang Phát hành (cần Ngừng phát hành trước)'
                            : totalCandidates > 0
                              ? `Không thể xóa chiến dịch đã có ${totalCandidates} ứng viên ứng tuyển`
                              : 'Xóa chiến dịch';

                          return (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleOpenEdit(req)}
                                className="btn btn-outline"
                                style={{ padding: '0.4rem', border: 'none' }}
                                title={req.status === 'PUBLISHED' ? 'Quản lý / Gia hạn / Ngừng phát hành' : 'Chỉnh sửa chiến dịch'}
                              >
                                <Edit2 size={16} color="var(--text-muted)" />
                              </button>
                              <button
                                onClick={() => !cannotDelete && handleDelete(req.id)}
                                disabled={cannotDelete}
                                className="btn btn-outline"
                                style={{
                                  padding: '0.4rem',
                                  border: 'none',
                                  opacity: cannotDelete ? 0.35 : 1,
                                  cursor: cannotDelete ? 'not-allowed' : 'pointer'
                                }}
                                title={deleteTooltip}
                              >
                                <Trash2 size={16} color="var(--error)" />
                              </button>
                            </div>
                          );
                        })()}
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
          itemLabel="chiến dịch"
          flush={false}
        />
      </div>

      {/* Modal */}
      {showModal && createPortal(
        <div className="flex items-center justify-center animate-fade-in resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: 'rgba(67, 89, 113, 0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="card glass flex-col overflow-hidden resp-modal-box" style={{ width: '820px', maxWidth: '96vw', maxHeight: '92vh', padding: 0 }}>
            <div className="flex justify-between items-center resp-modal-header" style={{ padding: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <div>
                <h3 className="text-xl font-bold text-[var(--text-main)]">
                  {modalMode === 'add' ? 'Lập Phiếu Yêu Cầu Tuyển Dụng' : 'Cập Nhật Phiếu Yêu Cầu Tuyển Dụng'}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Kiểm tra trần định biên nhân sự phòng ban và bảo vệ ngân sách quỹ lương
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors resp-modal-close">
                <X size={20} />
              </button>
            </div>

            <div className="resp-modal-body resp-grid-1" style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.15rem', overflowY: 'auto' }}>
              {isPublishedEdit && (
                <div
                  style={{
                    gridColumn: 'span 2',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.65rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(37, 99, 235, 0.08)',
                    border: '1px solid rgba(37, 99, 235, 0.28)',
                    color: '#1d4ed8',
                    fontSize: '0.8rem',
                    lineHeight: '1.45'
                  }}
                >
                  <Lock size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Chiến dịch đang Phát hành công khai:</strong> Các thông tin cốt lõi (Vị trí, Tiêu đề, Mức lương, Ngày phát hành, Hình thức làm việc, JD) đã được khóa để đảm bảo minh bạch với ứng viên. Bạn chỉ có thể <strong>gia hạn Ngày kết thúc</strong>, <strong>điều chỉnh Số lượng</strong> hoặc chuyển trạng thái sang <strong>Ngừng phát hành</strong>.
                  </div>
                </div>
              )}

              {!isPublishedEdit && hasCandidates && (
                <div
                  style={{
                    gridColumn: 'span 2',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.65rem 0.9rem',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(217, 119, 6, 0.08)',
                    border: '1px solid rgba(217, 119, 6, 0.28)',
                    color: '#b45309',
                    fontSize: '0.8rem'
                  }}
                >
                  <Lock size={15} style={{ flexShrink: 0 }} />
                  <span>
                    Chiến dịch đã có <strong>{editingMeta.candidateCount} ứng viên</strong> ứng tuyển — Vị trí và Phòng ban được khóa cố định để bảo toàn hồ sơ ứng viên.
                  </span>
                </div>
              )}

              {/* Row 1: Vị trí & Phòng ban */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Vị trí (Chức danh) <span style={{ color: 'var(--error)' }}>*</span>
                  {lockPositionField && <Lock size={12} style={{ display: 'inline', marginLeft: '6px' }} />}
                </label>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem', ...(lockPositionField ? lockedInputStyle : {}) }} 
                  value={formData.positionId} 
                  onChange={handlePositionChange}
                  disabled={lockPositionField}
                >
                  <option value="" className="text-black">-- Chọn vị trí cần tuyển --</option>
                  {positions.map(p => (
                    <option key={p.id} value={p.id} className="text-black">
                      {p.title} {p.code ? `(${p.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">
                    Phòng ban phụ trách <span className="text-xs text-[var(--text-muted)] font-normal">(Cố định theo vị trí)</span>
                  </label>
                  {selectedDept && (
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                      isOverQuota ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-600'
                    }`}>
                      Định biên: {currentEmpCount}/{deptQuota} (Trống {remainingQuota})
                    </span>
                  )}
                </div>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem', ...lockedInputStyle }} 
                  value={formData.departmentId} 
                  disabled
                >
                  <option value="" className="text-black">-- Tự động theo vị trí --</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id} className="text-black">{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              {/* Row 2: Tiêu đề chiến dịch */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 2' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">
                    Tiêu đề chiến dịch <span style={{ color: 'var(--error)' }}>*</span>
                  </label>
                  {!lockCoreFields && (
                    <button
                      type="button"
                      onClick={handleSuggestTitle}
                      className="flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      <Sparkles size={13} />
                      <span>Gợi ý tiêu đề chuẩn</span>
                    </button>
                  )}
                </div>
                <input 
                  type="text" 
                  className="form-input w-full font-medium" 
                  style={lockCoreFields ? lockedInputStyle : undefined}
                  value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})} 
                  disabled={lockCoreFields}
                  placeholder="VD: Tuyển dụng 2 Frontend Developer (Mid-level)" 
                />
              </div>

              {/* Row 3: Cấp bậc & Mức lương (Cố định theo vị trí đã chọn) */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Cấp bậc chuyên môn <span className="text-xs text-[var(--text-muted)] font-normal">(Cố định theo vị trí)</span>
                </label>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem', ...lockedInputStyle }} 
                  value={formData.level} 
                  disabled
                >
                  <option value="" className="text-black">-- Tự động theo vị trí --</option>
                  {REQUISITION_LEVELS.map(lvl => (
                    <option key={lvl.value} value={lvl.value} className="text-black">{lvl.label}</option>
                  ))}
                  {formData.level && !REQUISITION_LEVELS.some(l => l.value === formData.level) && (
                    <option value={formData.level} className="text-black">{formData.level}</option>
                  )}
                </select>
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Mức lương dự kiến <span className="text-xs text-[var(--text-muted)] font-normal">(Cố định theo vị trí)</span>
                </label>
                <input 
                  type="text" 
                  className="form-input w-full font-medium" 
                  style={lockedInputStyle} 
                  value={formData.salaryRange} 
                  disabled
                  placeholder="Tự động theo vị trí..." 
                />
              </div>

              {/* Row 4: Yêu cầu kinh nghiệm & Loại hình làm việc */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Yêu cầu kinh nghiệm</label>
                <input 
                  type="text" 
                  className="form-input w-full font-medium" 
                  style={lockCoreFields ? lockedInputStyle : undefined}
                  value={formData.experienceLevel} 
                  onChange={e => setFormData({...formData, experienceLevel: e.target.value})} 
                  disabled={lockCoreFields}
                  placeholder="VD: 1 - 2 năm kinh nghiệm, Không yêu cầu..." 
                />
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Loại hình làm việc</label>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem', ...(lockCoreFields ? lockedInputStyle : {}) }} 
                  value={formData.jobType} 
                  onChange={e => setFormData({...formData, jobType: e.target.value})}
                  disabled={lockCoreFields}
                >
                  <option value="Full-time" className="text-black">Toàn thời gian (Full-time)</option>
                  <option value="Part-time" className="text-black">Bán thời gian (Part-time)</option>
                </select>
              </div>

              {/* Row 5: Địa điểm làm việc & Chế độ làm việc */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Địa điểm làm việc</label>
                <input 
                  type="text" 
                  className="form-input w-full font-medium" 
                  style={lockCoreFields ? lockedInputStyle : undefined}
                  value={formData.location} 
                  onChange={e => setFormData({...formData, location: e.target.value})} 
                  disabled={lockCoreFields}
                  placeholder="VD: Hà Nội, TP. Hồ Chí Minh, Toàn quốc..." 
                />
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Chế độ làm việc</label>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem', ...(lockCoreFields ? lockedInputStyle : {}) }} 
                  value={formData.workplaceType} 
                  onChange={e => setFormData({...formData, workplaceType: e.target.value})}
                  disabled={lockCoreFields}
                >
                  <option value="On-site" className="text-black">Tại văn phòng (On-site)</option>
                  <option value="Hybrid" className="text-black">Linh hoạt kết hợp (Hybrid)</option>
                  <option value="Remote" className="text-black">Làm việc từ xa (Remote 100%)</option>
                </select>
              </div>

              {/* Row 6: Số lượng tuyển & Lý do tuyển dụng */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Số lượng cần tuyển <span style={{ color: 'var(--error)' }}>*</span>
                  {modalMode === 'edit' && editingMeta.hiredCount > 0 && (
                    <span className="text-xs text-[var(--text-muted)] font-normal"> (Đã tuyển: {editingMeta.hiredCount})</span>
                  )}
                </label>
                <input 
                  type="number" 
                  className="form-input w-full font-bold" 
                  value={formData.amount} 
                  onChange={e => {
                    const minAllowed = Math.max(1, modalMode === 'edit' ? editingMeta.hiredCount : 1);
                    setFormData({...formData, amount: Math.max(minAllowed, parseInt(e.target.value) || minAllowed)});
                  }} 
                  min={Math.max(1, modalMode === 'edit' ? editingMeta.hiredCount : 1)} 
                />
                {isOverQuota && (
                  <span className="text-xs text-red-500 font-medium flex items-center gap-1" style={{ fontSize: '0.75rem' }}>
                    <AlertTriangle size={12} /> Cảnh báo: Vượt {remainingNeeded - remainingQuota} chỉ tiêu so với định biên còn trống ({remainingQuota})!
                  </span>
                )}
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Lý do tuyển dụng</label>
                <input 
                  type="text" 
                  className="form-input w-full font-medium" 
                  style={lockCoreFields ? lockedInputStyle : undefined}
                  value={formData.recruitmentReason} 
                  onChange={e => setFormData({...formData, recruitmentReason: e.target.value})} 
                  disabled={lockCoreFields}
                  placeholder="VD: Mở rộng quy mô, thay thế nhân sự nghỉ..." 
                />
              </div>

              {/* Row 7: Ngày phát hành & Ngày kết thúc */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Ngày phát hành <span style={{ color: 'var(--error)' }}>*</span>
                </label>
                <DateInput 
                  className="form-input w-full font-medium" 
                  style={{ colorScheme: 'dark', ...(lockCoreFields ? lockedInputStyle : {}) }} 
                  value={formData.publishDate} 
                  onChange={e => handlePublishDateChange(e.target.value)} 
                  min={modalMode === 'add' ? getTodayStr() : undefined}
                  disabled={lockCoreFields}
                />
              </div>

              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 1' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">
                    Ngày kết thúc <span style={{ color: 'var(--error)' }}>*</span>
                  </label>
                  <div className="flex gap-1">
                    {[15, 30, 45].map(days => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => handleQuickDeadline(days)}
                        className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-hover)] hover:bg-[var(--primary)] hover:text-white transition-colors"
                        style={{ border: '1px solid var(--border)', fontSize: '0.7rem' }}
                        title={`Cộng thêm ${days} ngày từ ngày phát hành`}
                      >
                        +{days}d
                      </button>
                    ))}
                  </div>
                </div>
                <DateInput 
                  className="form-input w-full font-medium" 
                  style={{ colorScheme: 'dark' }} 
                  value={formData.deadline} 
                  onChange={e => setFormData({...formData, deadline: e.target.value})} 
                  min={formData.publishDate || getTodayStr()}
                />
              </div>

              {/* Row 8: Trạng thái phát hành */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 2' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Trạng thái phát hành</label>
                <select 
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)]" 
                  style={{ padding: '0.55rem' }} 
                  value={formData.status} 
                  onChange={e => setFormData({...formData, status: e.target.value})}
                >
                  <option value="DRAFT" className="text-black" disabled={isPublishedEdit && hasCandidates}>
                    Nháp (DRAFT - Nội bộ){isPublishedEdit && hasCandidates ? ' — Đã có ứng viên, không thể đưa về Nháp' : ''}
                  </option>
                  <option value="PUBLISHED" className="text-black">Phát hành (PUBLISHED - Công khai)</option>
                  <option value="CLOSED" className="text-black">Ngừng phát hành (CLOSED - Đã đóng)</option>
                </select>
              </div>

              {/* Row 9: Mô tả chi tiết JD */}
              <div className="flex-col gap-1.5" style={{ gridColumn: 'span 2' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">Mô tả công việc & Quyền lợi (JD)</label>
                  {!lockCoreFields && (
                    <button
                      type="button"
                      onClick={handleGenerateJdTemplate}
                      className="flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      <Sparkles size={13} />
                      <span>Điền mẫu JD chuẩn</span>
                    </button>
                  )}
                </div>
                <textarea 
                  className="form-input w-full font-mono text-xs" 
                  style={{ minHeight: '130px', padding: '0.75rem', lineHeight: '1.6', ...(lockCoreFields ? lockedInputStyle : {}) }} 
                  value={formData.description} 
                  onChange={e => setFormData({...formData, description: e.target.value})} 
                  disabled={lockCoreFields}
                  placeholder="Mô tả công việc, yêu cầu ứng viên và chế độ đãi ngộ..." 
                />
              </div>
            </div>

            <div className="flex justify-end resp-modal-footer" style={{ gap: '0.75rem', padding: '1.25rem', borderTop: '1px solid rgba(255,255,255,0.1)', backgroundColor: 'var(--bg-hover)' }}>
              <button onClick={() => setShowModal(false)} className="btn btn-outline" disabled={saving}>Hủy bỏ</button>
              <button onClick={handleSave} className="btn btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu thông tin'}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
