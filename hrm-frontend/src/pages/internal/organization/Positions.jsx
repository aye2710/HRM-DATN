import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Briefcase, Search, Plus, Filter, Edit2, Trash2, X, AlertTriangle, Lock, Unlock, Download, Upload, RefreshCw } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { exportToExcel } from '../../../utils/excelHelper';
import { UniversalImportModal } from '../../../components/common/UniversalImportModal';
import { TableCheckbox, BulkSelectionBar, useTableSelection, runBatchDelete } from '../../../components/common/TableSelection';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { PageHeader } from '../../../components/common/PageHeader';

// Hàm loại bỏ dấu tiếng Việt
const removeVietnameseTones = (str) => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
};

// Hàm sinh mã vị trí thông minh theo chuẩn doanh nghiệp [PB]-[VỊ_TRÍ]
const generatePositionCode = (title, deptCode = '', existingPositions = [], currentId = null) => {
  if (!title || !title.trim()) return '';

  const cleanTitle = removeVietnameseTones(title.trim().toLowerCase());

  // 1. Từ điển quy ước chức danh phổ biến
  const roleMap = [
    { regex: /front\s*end|frontend|\bfe\b/i, code: 'FE' },
    { regex: /back\s*end|backend|\bbe\b/i, code: 'BE' },
    { regex: /full\s*stack|fullstack|\bfs\b/i, code: 'FS' },
    { regex: /mobile|android|ios|flutter|react\s*native/i, code: 'MOB' },
    { regex: /devops|cloud|sre|ha\s*tang/i, code: 'DEVOPS' },
    { regex: /tester|kiem\s*thu|\bqa\b|\bqc\b/i, code: 'QA' },
    { regex: /data\s*engineer|data\s*analyst|ky\s*su\s*du\s*lieu|khoa\s*hoc\s*du\s*lieu/i, code: 'DATA' },
    { regex: /ui\s*\/\s*ux|uiux|designer|thiet\s*ke|do\s*hoa/i, code: 'UIUX' },
    { regex: /product\s*manager|product\s*owner|\bpm\b|\bpo\b/i, code: 'PM' },
    { regex: /scrum\s*master/i, code: 'SM' },
    { regex: /business\s*analyst|phan\s*tich\s*nghiep\s*vu|\bba\b/i, code: 'BA' },
    { regex: /tuyen\s*dung|recruiter|recruitment/i, code: 'REC' },
    { regex: /c&b|tien\s*luong|dai\s*ngo|compensation/i, code: 'CNB' },
    { regex: /nhan\s*su\s*tong\s*hop|hr\s*generalist|hrbp/i, code: 'HRBP' },
    { regex: /dao\s*tao|training|l&d/i, code: 'LND' },
    { regex: /ke\s*toan\s*thue|thue/i, code: 'TAX' },
    { regex: /ke\s*toan\s*tong\s*hop/i, code: 'KTTH' },
    { regex: /ke\s*toan\s*kho|kho/i, code: 'KHO' },
    { regex: /ke\s*toan\s*thanh\s*toan/i, code: 'KTTT' },
    { regex: /ke\s*toan/i, code: 'KT' },
    { regex: /thu\s*quy|treasury/i, code: 'TREAS' },
    { regex: /kiem\s*toan/i, code: 'AUDIT' },
    { regex: /content|bien\s*tap|copywriter/i, code: 'CONTENT' },
    { regex: /seo|digital\s*marketing/i, code: 'SEO' },
    { regex: /media|video|editor/i, code: 'MEDIA' },
    { regex: /kinh\s*doanh|ban\s*hang|sales/i, code: 'SALES' },
    { regex: /cham\s*soc\s*khach\s*hang|cskh|support/i, code: 'CSKH' },
    { regex: /phap\s*che|legal/i, code: 'LEGAL' },
    { regex: /an\s*ninh|bao\s*mat|security/i, code: 'SEC' },
    { regex: /hanh\s*chinh|admin/i, code: 'ADMIN' },
    { regex: /giam\s*doc\s*dieu\s*hanh|\bceo\b/i, code: 'CEO' },
    { regex: /giam\s*doc\s*cong\s*nghe|\bcto\b/i, code: 'CTO' },
    { regex: /giam\s*doc\s*tai\s*chinh|\bcfo\b/i, code: 'CFO' },
    { regex: /giam\s*doc\s*nhan\s*su|\bchro\b/i, code: 'CHRO' },
    { regex: /giam\s*doc\s*van\s*hanh|\bcoo\b/i, code: 'COO' },
    { regex: /giam\s*doc|director/i, code: 'DIR' },
    { regex: /truong\s*phong|lead/i, code: 'LEAD' }
  ];

  let roleCode = '';
  for (const item of roleMap) {
    if (item.regex.test(cleanTitle)) {
      roleCode = item.code;
      break;
    }
  }

  // 2. Nếu không khớp từ điển: lược bỏ hư từ và lấy các chữ cái đầu
  if (!roleCode) {
    const words = cleanTitle
      .split(/[\s\-_/]+/)
      .filter(w => !['nhan', 'vien', 'chuyen', 'to', 'truong', 'pho', 'can', 'bo', 'chuc', 'danh', 'vi', 'tri'].includes(w));
    const targetWords = words.length > 0 ? words : cleanTitle.split(/[\s\-_/]+/);
    roleCode = targetWords.map(w => w[0]?.toUpperCase()).join('').slice(0, 5);
  }

  const prefix = (deptCode || '').trim().toUpperCase();
  let baseCode = roleCode;
  if (prefix) {
    if (roleCode === prefix || roleCode.startsWith(`${prefix}-`)) {
      baseCode = roleCode;
    } else {
      baseCode = `${prefix}-${roleCode}`;
    }
  }

  // 3. Tự động kiểm tra trùng lặp và thêm hậu tố nếu cần
  let finalCode = baseCode;
  let counter = 2;
  const isCodeTaken = (c) => existingPositions.some(p => p.code?.toUpperCase() === c.toUpperCase() && p.id !== currentId);
  while (isCodeTaken(finalCode)) {
    finalCode = `${baseCode}_${counter}`;
    counter++;
  }

  return finalCode;
};

// Danh mục chuẩn các cấp bậc thâm niên trong doanh nghiệp
const POSITION_LEVELS = [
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

// Hàm format số tiền sang định dạng tiếng Việt kèm phiên âm chữ
const formatSalaryText = (amount) => {
  if (!amount || amount === 0) return '0 đ (Thỏa thuận)';
  const formatted = Number(amount).toLocaleString('vi-VN');
  if (amount >= 1000000 && amount % 1000000 === 0) {
    return `${formatted} đ (${amount / 1000000} triệu)`;
  }
  if (amount >= 1000000) {
    const millions = (amount / 1000000).toFixed(1).replace('.0', '');
    return `${formatted} đ (~${millions} triệu)`;
  }
  return `${formatted} đ`;
};

export const Positions = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [positions, setPositions] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [filterDepartment, setFilterDepartment] = useState('');
  const [filterLevel, setFilterLevel] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editingId, setEditingId] = useState('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [formData, setFormData] = useState({ code: '', title: '', description: '', level: 'Staff', minSalary: 0, maxSalary: 0, departmentId: '', status: 'ACTIVE' });
  const [deleteId, setDeleteId] = useState(null);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);
  const [lockTarget, setLockTarget] = useState(null);

  // Modal Nhập dữ liệu dùng chung
  const [showImportModal, setShowImportModal] = useState(false);

  const positionImportColumns = [
    { key: 'title', label: 'Tên vị trí / Chức danh', required: true, sample: 'Lập trình viên Frontend' },
    { key: 'departmentName', label: 'Phòng ban', required: true, sample: 'Phòng Kỹ thuật & Công nghệ' },
    { key: 'code', label: 'Mã chức danh (để trống tự sinh)', required: false, sample: 'IT-FE' },
    { key: 'level', label: 'Cấp bậc (Intern/Junior/Senior/Lead/Manager/Director)', required: false, sample: 'Senior' },
    { key: 'minSalary', label: 'Lương tối thiểu (VNĐ)', required: false, sample: '15000000' },
    { key: 'maxSalary', label: 'Lương tối đa (VNĐ)', required: false, sample: '25000000' },
    { key: 'description', label: 'Mô tả công việc', required: false, sample: 'Phát triển giao diện React và tối ưu hiệu năng web' },
    { key: 'status', label: 'Trạng thái', required: false, sample: 'Hoạt động' }
  ];

  const samplePositionData = [
    {
      title: 'Lập trình viên Frontend',
      departmentName: 'Phòng Kỹ thuật & Công nghệ',
      code: 'IT-FE',
      level: 'Senior',
      minSalary: '18000000',
      maxSalary: '28000000',
      description: 'Xây dựng giao diện web React/TypeScript',
      status: 'Hoạt động'
    },
    {
      title: 'Lập trình viên Backend',
      departmentName: 'Phòng Kỹ thuật & Công nghệ',
      code: 'IT-BE',
      level: 'Senior',
      minSalary: '20000000',
      maxSalary: '32000000',
      description: 'Xây dựng REST API Node.js và hệ cơ sở dữ liệu PostgreSQL',
      status: 'Hoạt động'
    },
    {
      title: 'Chuyên viên Tuyển dụng',
      departmentName: 'Phòng Nhân sự & Hành chính',
      code: 'HR-REC',
      level: 'Staff',
      minSalary: '10000000',
      maxSalary: '16000000',
      description: 'Tìm nguồn ứng viên, sàng lọc CV và điều phối lịch phỏng vấn',
      status: 'Hoạt động'
    },
    {
      title: 'Kế toán tổng hợp',
      departmentName: 'Phòng Tài chính - Kế toán',
      code: 'TCKT-KTTH',
      level: 'Staff',
      minSalary: '12000000',
      maxSalary: '18000000',
      description: 'Báo cáo thuế, hạch toán sổ sách chứng từ và tính lương',
      status: 'Hoạt động'
    },
    {
      title: 'Chuyên viên Digital Marketing',
      departmentName: 'Phòng Marketing & Truyền thông',
      code: 'MKT-SEO',
      level: 'Staff',
      minSalary: '11000000',
      maxSalary: '17000000',
      description: 'Quản lý chiến dịch quảng cáo và tối ưu SEO',
      status: 'Hoạt động'
    }
  ];

  // Xuất file Excel danh mục vị trí chức danh (hỗ trợ xuất toàn bộ hoặc các dòng đã chọn)
  const handleExportExcelPositions = (rowsOverride = null) => {
    const sourceList = Array.isArray(rowsOverride) ? rowsOverride : positions;
    if (sourceList.length === 0) return toast.error('Không có dữ liệu vị trí để xuất.');
    try {
      const exportData = sourceList.map(p => ({
        code: p.code || '',
        title: p.title,
        departmentName: p.department?.name || 'Chưa gán phòng ban',
        level: p.level || 'Staff',
        minSalary: p.minSalary || 0,
        maxSalary: p.maxSalary || 0,
        description: p.description || '',
        status: p.status === 'ACTIVE' || p.status === 'Hoạt động' ? 'Hoạt động' : 'Tạm khóa'
      }));

      const columns = [
        { key: 'code', label: 'Mã vị trí' },
        { key: 'title', label: 'Tên chức danh / Vị trí' },
        { key: 'departmentName', label: 'Phòng ban trực thuộc' },
        { key: 'level', label: 'Cấp bậc' },
        { key: 'minSalary', label: 'Lương tối thiểu (VNĐ)', format: 'currency' },
        { key: 'maxSalary', label: 'Lương tối đa (VNĐ)', format: 'currency' },
        { key: 'description', label: 'Mô tả công việc' },
        { key: 'status', label: 'Trạng thái' }
      ];

      exportToExcel({
        data: exportData,
        fileName: Array.isArray(rowsOverride) ? `Vi_Tri_Da_Chon_${sourceList.length}` : 'Danh_Muc_Chuc_Danh_Vi_Tri_Viec_Lam',
        sheetName: 'Danh mục vị trí',
        columns
      });
      toast.success(`Đã xuất file Excel (${sourceList.length} vị trí) thành công!`);
    } catch (err) {
      console.error(err);
      toast.error('Lỗi khi xuất file Excel vị trí.');
    }
  };

  // Xác nhận nạp danh sách vị trí chức danh từ Excel
  const handleConfirmImportPositions = async (validRows) => {
    try {
      const res = await axios.post('/api/positions/bulk-import', { positions: validRows });
      fetchPositions();
      return res.data;
    } catch (err) {
      throw new Error(err.response?.data?.error || 'Lỗi khi nạp danh sách vị trí chức danh');
    }
  };

  useEffect(() => {
    fetchPositions();
    fetchDepartments();
  }, []);

  const fetchPositions = () => {
    setLoading(true);
    axios.get('/api/positions')
      .then(res => setPositions(res.data))
      .catch(err => {
        console.error(err);
        toast.error(err.response?.data?.error || 'Không thể tải danh sách vị trí chức danh');
      })
      .finally(() => setLoading(false));
  };

  const fetchDepartments = () => {
    axios.get('/api/departments')
      .then(res => setDepartments(res.data))
      .catch(err => {
        console.error(err);
        toast.error('Không thể tải danh sách phòng ban');
      });
  };

  const getDeptCode = (deptId) => {
    const dept = departments.find(d => d.id === deptId);
    return dept ? dept.code : '';
  };

  const handleOpenAdd = () => {
    setModalMode('add');
    setEditingId('');
    setCodeManuallyEdited(false);
    setFormData({ code: '', title: '', description: '', level: 'Staff', minSalary: 0, maxSalary: 0, departmentId: '', status: 'ACTIVE' });
    setShowModal(true);
  };

  const handleOpenEdit = (pos) => {
    setModalMode('edit');
    setEditingId(pos.id);
    setCodeManuallyEdited(true);
    setFormData({
      code: pos.code || '',
      title: pos.title || '',
      description: pos.description || '',
      level: pos.level || 'Staff',
      minSalary: pos.minSalary || 0,
      maxSalary: pos.maxSalary || 0,
      departmentId: pos.departmentId || '',
      status: pos.status || 'ACTIVE'
    });
    setShowModal(true);
  };

  // Tự động sinh mã vị trí khi nhập Tên vị trí (không ghi đè nếu người dùng đã tự sửa mã)
  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    const deptCode = getDeptCode(formData.departmentId);
    const shouldAuto = modalMode === 'add' && !codeManuallyEdited;
    const autoCode = shouldAuto ? generatePositionCode(newTitle, deptCode, positions, editingId) : formData.code;
    setFormData({
      ...formData,
      title: newTitle,
      code: autoCode
    });
  };

  // Cập nhật lại mã nếu đổi Phòng ban trực thuộc (chỉ khi chưa tự sửa mã)
  const handleDepartmentChange = (e) => {
    const newDeptId = e.target.value;
    const deptCode = getDeptCode(newDeptId);
    const shouldAuto = modalMode === 'add' && !codeManuallyEdited;
    const autoCode = shouldAuto ? generatePositionCode(formData.title, deptCode, positions, editingId) : formData.code;
    setFormData({
      ...formData,
      departmentId: newDeptId,
      code: autoCode
    });
  };

  const handleSave = () => {
    if (isSubmitting) return;
    const cleanTitle = formData.title.trim();
    let cleanCode = formData.code ? formData.code.trim().toUpperCase() : '';

    if (!cleanTitle) {
      toast.error('Vui lòng nhập Tên vị trí / Chức danh!');
      return;
    }

    if (!cleanCode) {
      const deptCode = getDeptCode(formData.departmentId);
      cleanCode = generatePositionCode(cleanTitle, deptCode, positions, editingId);
    }

    if (!cleanCode || cleanCode.length < 2) {
      toast.error('Mã vị trí phải có tối thiểu 2 ký tự (Ví dụ: DEV-FE, HR-REC)!');
      return;
    }

    // Kiểm tra trùng lặp mã vị trí
    const isDuplicate = positions.some(
      p => p.code?.toUpperCase() === cleanCode && p.id !== editingId
    );
    if (isDuplicate) {
      toast.error(`Mã vị trí "${cleanCode}" đã tồn tại! Vui lòng chọn mã khác.`);
      return;
    }

    const minSal = Math.round(Number(formData.minSalary || 0));
    const maxSal = Math.round(Number(formData.maxSalary || 0));
    if (!Number.isFinite(minSal) || !Number.isFinite(maxSal) || minSal < 0 || maxSal < 0 || minSal > 2147483647 || maxSal > 2147483647) {
      toast.error('Mức lương phải nằm trong khoảng 0 đến 2.147.483.647 VNĐ!');
      return;
    }
    if (minSal > 0 && maxSal > 0 && minSal > maxSal) {
      toast.error('Lương tối thiểu không được lớn hơn lương tối đa!');
      return;
    }

    const payload = {
      ...formData,
      title: cleanTitle,
      code: cleanCode,
      minSalary: minSal,
      maxSalary: maxSal
    };

    setIsSubmitting(true);
    const reqPromise = modalMode === 'add'
      ? axios.post('/api/positions', payload)
      : axios.put(`/api/positions/${editingId}`, payload);

    reqPromise
      .then(() => {
        toast.success(modalMode === 'add' ? 'Đã thêm vị trí thành công!' : 'Đã cập nhật vị trí!');
        fetchPositions();
        setShowModal(false);
      })
      .catch(err => toast.error(err.response?.data?.error || (modalMode === 'add' ? 'Lỗi thêm vị trí' : 'Lỗi sửa vị trí')))
      .finally(() => setIsSubmitting(false));
  };

  const handleConfirmToggleStatus = () => {
    if (!lockTarget || isSubmitting) return;
    const isCurrentlyActive = lockTarget.status === 'ACTIVE';
    const newStatus = isCurrentlyActive ? 'INACTIVE' : 'ACTIVE';
    setIsSubmitting(true);
    axios.put(`/api/positions/${lockTarget.id}`, { status: newStatus })
      .then(() => {
        toast.success(newStatus === 'ACTIVE' ? 'Đã mở khóa vị trí!' : 'Đã khóa vị trí!');
        fetchPositions();
        setLockTarget(null);
      })
      .catch(err => {
        toast.error(err.response?.data?.error || 'Lỗi cập nhật trạng thái');
        setLockTarget(null);
      })
      .finally(() => setIsSubmitting(false));
  };

  const handleDelete = () => {
    if (!deleteId || isSubmitting) return;
    setIsSubmitting(true);
    axios.delete(`/api/positions/${deleteId}`)
      .then(() => {
        toast.success('Đã xóa vị trí chức danh thành công!');
        fetchPositions();
        setDeleteId(null);
      })
      .catch(err => toast.error(err.response?.data?.error || 'Lỗi xóa vị trí'))
      .finally(() => setIsSubmitting(false));
  };

  const filteredPositions = positions.filter(pos => {
    const matchSearch = pos.title?.toLowerCase().includes(searchTerm.toLowerCase()) || pos.code?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDept = filterDepartment ? pos.departmentId === filterDepartment : true;
    const matchLevel = filterLevel ? pos.level === filterLevel : true;
    return matchSearch && matchDept && matchLevel;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedPositions,
  } = usePagination(filteredPositions, 10);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(Math.max(1, totalPages));
    }
  }, [currentPage, totalPages, setCurrentPage]);

  const {
    selectedIds,
    selectedSet,
    selectedCount,
    toggleOne,
    toggleMany,
    getHeaderCheckState,
    clearSelection,
    getSelectedItems
  } = useTableSelection(filteredPositions);

  const headerCheckState = getHeaderCheckState(paginatedPositions);

  const handleBatchDeletePositions = () => {
    runBatchDelete({
      count: selectedCount,
      itemLabel: 'vị trí',
      confirmText: 'Hệ thống sẽ xóa các vị trí đã chọn (những vị trí đang có nhân viên đảm nhiệm sẽ được tự động giữ lại).',
      executeDeletes: () => selectedIds.map(id => axios.delete(`/api/positions/${id}`)),
      onDone: () => {
        clearSelection();
        fetchPositions();
      },
      setIsDeleting: setIsBatchDeleting
    });
  };

  return (
    <div className="flex-col gap-5 animate-fade-in relative" style={{ padding: '0 0.5rem' }}>
      <PageHeader
        icon={<Briefcase size={20} />}
        title="Vị trí / Chức danh"
        subtitle="Quản lý danh mục vị trí, cấp bậc và khung lương theo tiêu chuẩn"
        actions={
          <>
            <button 
              onClick={() => handleExportExcelPositions()} 
              className="btn btn-outline"
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.45rem', 
                padding: '0.5rem 0.95rem', 
                fontSize: '0.84rem', 
                fontWeight: 600,
                backgroundColor: '#FFFFFF',
                borderColor: '#CBD5E1', 
                color: '#0F172A',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
              }}
            >
              <Download size={15} color="#475569" />
              <span>Xuất dữ liệu</span>
            </button>

            <button 
              onClick={() => setShowImportModal(true)} 
              className="btn btn-outline"
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.45rem', 
                padding: '0.5rem 0.95rem', 
                fontSize: '0.84rem', 
                fontWeight: 600,
                backgroundColor: '#FFFFFF',
                borderColor: '#CBD5E1', 
                color: '#0F172A',
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
              }}
            >
              <Upload size={15} color="#475569" />
              <span>Nhập dữ liệu</span>
            </button>

            <button onClick={handleOpenAdd} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.5rem 1rem', fontSize: '0.84rem', fontWeight: 700 }}>
              <Plus size={16} /> Thêm Vị trí
            </button>

            <button onClick={() => { fetchPositions(); fetchDepartments(); }} className="btn btn-outline" style={{ padding: '0.5rem', borderColor: '#CBD5E1', backgroundColor: '#FFFFFF' }} title="Tải lại danh sách">
              <RefreshCw size={15} color="#475569" />
            </button>
          </>
        }
      />

      <div className="card glass flex-col gap-4">
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div className="resp-filter-bar" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="resp-filter-item" style={{ position: 'relative', width: '250px', maxWidth: '100%' }}>
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Tìm mã, tên vị trí..."
                className="form-input w-full"
                style={{ paddingLeft: '2.35rem', height: 38, fontSize: '0.85rem' }}
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              />
            </div>
            
            <select
              className="form-input bg-white border border-[var(--border)] text-[var(--text-heading)] rounded-lg outline-none resp-filter-item resp-select-safe"
              style={{ width: '195px', height: 38, fontSize: '0.85rem' }}
              value={filterDepartment}
              onChange={(e) => { setFilterDepartment(e.target.value); setCurrentPage(1); }}
            >
              <option value="" className="text-black">-- Tất cả phòng ban --</option>
              {departments.map(d => (
                <option key={d.id} value={d.id} className="text-black">{d.name}</option>
              ))}
            </select>

            <select
              className="form-input bg-white border border-[var(--border)] text-[var(--text-heading)] rounded-lg outline-none resp-filter-item resp-select-safe"
              style={{ width: '180px', height: 38, fontSize: '0.85rem' }}
              value={filterLevel}
              onChange={(e) => { setFilterLevel(e.target.value); setCurrentPage(1); }}
            >
              <option value="" className="text-black">-- Tất cả cấp bậc --</option>
              {POSITION_LEVELS.map(lvl => (
                <option key={lvl.value} value={lvl.value} className="text-black">{lvl.label}</option>
              ))}
            </select>
          </div>
        </div>

        <BulkSelectionBar
          selectedCount={selectedCount}
          itemLabel="vị trí"
          onExportSelected={() => handleExportExcelPositions(getSelectedItems())}
          onDeleteSelected={handleBatchDeletePositions}
          onClear={clearSelection}
          isDeleting={isBatchDeleting}
        />

        <div className="table-container">
          <table className="resp-table-min-lg">
            <thead>
              <tr>
                <th style={{ width: '44px', textAlign: 'center' }}>
                  <TableCheckbox
                    checked={headerCheckState.checked}
                    indeterminate={headerCheckState.indeterminate}
                    onChange={() => toggleMany(paginatedPositions)}
                    title="Chọn tất cả trang này"
                  />
                </th>
                <th>Mã vị trí</th>
                <th>Tên vị trí / Chức danh</th>
                <th>Phòng ban</th>
                <th>Cấp bậc</th>
                <th>Khung lương (VND)</th>
                <th>Trạng thái</th>
                <th className="text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted py-8">Đang tải danh sách vị trí chức danh...</td>
                </tr>
              ) : paginatedPositions.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted py-8">Không tìm thấy vị trí nào</td>
                </tr>
              ) : (
                paginatedPositions.map(pos => {
                  const isChecked = selectedSet.has(pos.id);
                  return (
                  <tr key={pos.id} style={isChecked ? { backgroundColor: '#F8FAFF' } : undefined}>
                    <td style={{ textAlign: 'center' }}>
                      <TableCheckbox
                        checked={isChecked}
                        onChange={() => toggleOne(pos.id)}
                        title={`Chọn ${pos.title}`}
                      />
                    </td>
                    <td>
                      <span style={{ color: 'var(--primary)', fontWeight: 600, fontFamily: 'monospace', letterSpacing: '0.5px' }}>
                        {pos.code}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg" style={{ backgroundColor: 'var(--bg-hover)' }}>
                          <Briefcase size={16} color="var(--accent)" />
                        </div>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{pos.title}</span>
                      </div>
                    </td>
                    <td>{pos.department?.name || 'Chung (Toàn công ty)'}</td>
                    <td>
                      <span className="badge badge-info">{pos.level}</span>
                    </td>
                    <td>
                      <span className="money-text font-medium">
                        {Number(pos.minSalary || 0) === 0 && Number(pos.maxSalary || 0) === 0 ? 'Thỏa thuận' :
                          Number(pos.minSalary || 0) === 0 ? `Đến ${Number(pos.maxSalary || 0).toLocaleString('vi-VN')} đ` :
                          Number(pos.maxSalary || 0) === 0 ? `Từ ${Number(pos.minSalary || 0).toLocaleString('vi-VN')} đ` :
                          `${Number(pos.minSalary || 0).toLocaleString('vi-VN')} - ${Number(pos.maxSalary || 0).toLocaleString('vi-VN')} đ`}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${pos.status === 'ACTIVE' ? 'badge-success' : 'badge-error'}`}>
                        {pos.status === 'ACTIVE' ? 'Hoạt động' : 'Ngưng hoạt động'}
                      </span>
                    </td>
                    <td className="text-center">
                      <div style={{ display: 'inline-grid', gridTemplateColumns: 'repeat(3, 28px)', gap: '4px', justifyContent: 'center', alignItems: 'center' }}>
                        <button 
                          onClick={() => setLockTarget(pos)} 
                          style={{
                            height: 28, width: 28, padding: 0,
                            borderRadius: '6px',
                            backgroundColor: pos.status === 'ACTIVE' ? '#F0FDF4' : '#FEF3C7',
                            border: `1px solid ${pos.status === 'ACTIVE' ? '#BBF7D0' : '#FDE68A'}`,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          title={pos.status === 'ACTIVE' ? 'Khóa vị trí (Ngưng hoạt động)' : 'Mở khóa vị trí (Hoạt động)'}
                        >
                          {pos.status === 'ACTIVE' ? <Unlock size={14} color="#16A34A" /> : <Lock size={14} color="#D97706" />}
                        </button>
                        
                        <button 
                          onClick={() => handleOpenEdit(pos)} 
                          style={{
                            height: 28, width: 28, padding: 0,
                            borderRadius: '6px',
                            backgroundColor: '#F8FAFC',
                            border: '1px solid #E2E8F0',
                            color: '#475569',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#EFF6FF'; e.currentTarget.style.borderColor = '#BFDBFE'; e.currentTarget.style.color = '#2563EB'; }}
                          onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#F8FAFC'; e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.color = '#475569'; }}
                          title="Chỉnh sửa thông tin vị trí"
                        >
                          <Edit2 size={14} />
                        </button>
                        
                        <button 
                          onClick={() => setDeleteId(pos.id)} 
                          style={{
                            height: 28, width: 28, padding: 0,
                            borderRadius: '6px',
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #E2E8F0',
                            color: '#94A3B8',
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FEF2F2'; e.currentTarget.style.borderColor = '#FECACA'; e.currentTarget.style.color = '#EF4444'; }}
                          onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#FFFFFF'; e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.color = '#94A3B8'; }}
                          title="Xóa vị trí"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                }))}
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
          itemLabel="vị trí"
          flush={false}
        />
      </div>

      {showModal && createPortal(
        <div className="flex items-center justify-center animate-fade-in resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: 'rgba(67, 89, 113, 0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="card glass flex-col overflow-hidden resp-modal-box" style={{ width: '700px', maxWidth: '95vw', padding: 0, animation: 'slideUp 0.3s ease-out' }}>
            <div className="flex justify-between items-center resp-modal-header" style={{ padding: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <h3 className="text-xl font-bold text-[var(--text-main)]">
                {modalMode === 'add' ? 'Thêm Vị trí Mới' : 'Cập nhật Vị trí'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-[var(--text-muted)] hover:text-[var(--primary)] transition-colors resp-modal-close">
                <X size={20} />
              </button>
            </div>

            <div className="resp-modal-body resp-grid-1" style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
              {/* Row 1: Tên vị trí & Phòng ban trực thuộc */}
              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Tên vị trí / Chức danh <span style={{ color: 'var(--error)' }}>*</span>
                </label>
                <input
                  type="text"
                  className="form-input w-full"
                  value={formData.title}
                  onChange={handleTitleChange}
                  placeholder="Nhập tên vị trí / chức danh..."
                />
              </div>

              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Phòng ban trực thuộc</label>
                <select
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)] rounded-lg outline-none"
                  style={{ padding: '0.5rem' }}
                  value={formData.departmentId}
                  onChange={handleDepartmentChange}
                >
                  <option value="" className="text-black">-- Toàn công ty (Không thuộc PB nào) --</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id} className="text-black">{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              {/* Row 2: Mã vị trí & Cấp bậc */}
              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">
                  Mã vị trí <span className="text-xs text-[var(--text-muted)] font-normal">{modalMode === 'add' ? '(Tự sinh / Có thể sửa)' : '(Cố định)'}</span>
                </label>
                <input
                  type="text"
                  readOnly={modalMode === 'edit'}
                  disabled={modalMode === 'edit'}
                  className="form-input w-full font-mono font-semibold"
                  value={formData.code}
                  onChange={e => {
                    const nextCode = e.target.value.toUpperCase();
                    setCodeManuallyEdited(nextCode.trim().length > 0);
                    setFormData({ ...formData, code: nextCode });
                  }}
                  placeholder="Hệ thống tự sinh theo vị trí..."
                  style={{
                    textTransform: 'uppercase',
                    letterSpacing: '1px',
                    ...(modalMode === 'edit' ? { opacity: 0.75, cursor: 'not-allowed', backgroundColor: 'var(--bg-hover)' } : {})
                  }}
                />
              </div>

              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Cấp bậc</label>
                <select
                  className="form-input w-full bg-white border border-[var(--border)] text-[var(--text-heading)] rounded-lg outline-none"
                  style={{ padding: '0.5rem' }}
                  value={formData.level}
                  onChange={e => setFormData({ ...formData, level: e.target.value })}
                >
                  {POSITION_LEVELS.map(lvl => (
                    <option key={lvl.value} value={lvl.value} className="text-black">{lvl.label}</option>
                  ))}
                </select>
              </div>

              {/* Row 3: Lương tối thiểu & Lương tối đa */}
              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">Lương tối thiểu (VNĐ)</label>
                  {formData.minSalary > 0 && (
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      {formatSalaryText(formData.minSalary)}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="500000"
                  min="0"
                  max="2147483647"
                  className="form-input w-full font-mono font-medium"
                  value={formData.minSalary}
                  onChange={e => {
                    const v = e.target.value;
                    setFormData({ ...formData, minSalary: v === '' ? '' : Math.min(2147483647, Math.max(0, parseInt(v, 10) || 0)) });
                  }}
                  onBlur={() => {
                    if (formData.minSalary === '') setFormData(prev => ({ ...prev, minSalary: 0 }));
                  }}
                  placeholder="0"
                />
              </div>

              <div className="flex-col gap-2" style={{ gridColumn: 'span 1' }}>
                <div className="flex justify-between items-center resp-wrap">
                  <label className="text-sm font-medium text-[var(--text-muted)]">Lương tối đa (VNĐ)</label>
                  {formData.maxSalary > 0 && (
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      {formatSalaryText(formData.maxSalary)}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="500000"
                  min="0"
                  max="2147483647"
                  className="form-input w-full font-mono font-medium"
                  value={formData.maxSalary}
                  onChange={e => {
                    const v = e.target.value;
                    setFormData({ ...formData, maxSalary: v === '' ? '' : Math.min(2147483647, Math.max(0, parseInt(v, 10) || 0)) });
                  }}
                  onBlur={() => {
                    if (formData.maxSalary === '') setFormData(prev => ({ ...prev, maxSalary: 0 }));
                  }}
                  placeholder="0"
                />
              </div>

              {/* Row 4: Mô tả công việc */}
              <div className="flex-col gap-2" style={{ gridColumn: 'span 2' }}>
                <label className="text-sm font-medium text-[var(--text-muted)]">Mô tả công việc</label>
                <textarea
                  className="form-input w-full"
                  style={{ minHeight: '80px', padding: '0.75rem' }}
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Nhập mô tả công việc..."
                />
              </div>
            </div>

            <div className="flex justify-end resp-modal-footer" style={{ gap: '0.75rem', padding: '1.25rem', borderTop: '1px solid rgba(255,255,255,0.1)', backgroundColor: 'var(--bg-hover)' }}>
              <button onClick={() => setShowModal(false)} className="btn btn-outline" disabled={isSubmitting}>Hủy bỏ</button>
              <button onClick={handleSave} className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Đang lưu...' : 'Lưu thông tin'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Lock/Unlock Confirmation Modal */}
      {lockTarget && createPortal(
        <div className="flex items-center justify-center animate-fade-in resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: 'rgba(67, 89, 113, 0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="card glass flex-col items-center justify-center text-center gap-4 resp-modal-box resp-modal-pad" style={{ width: '420px', padding: '1.5rem', animation: 'zoomIn 0.2s ease-out' }}>
            <div className="flex items-center justify-center mb-2" style={{ width: '4rem', height: '4rem', borderRadius: '50%', backgroundColor: lockTarget.status === 'ACTIVE' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.15)' }}>
              {lockTarget.status === 'ACTIVE' ? (
                <Lock size={32} color="#F59E0B" />
              ) : (
                <Unlock size={32} color="#10B981" />
              )}
            </div>
            <h3 className="text-xl font-bold text-[var(--text-main)]">
              {lockTarget.status === 'ACTIVE' ? 'Xác nhận khóa vị trí?' : 'Xác nhận mở khóa vị trí?'}
            </h3>
            <p className="text-[var(--text-muted)] text-sm mb-4">
              {lockTarget.status === 'ACTIVE' ? (
                <>Vị trí <strong>{lockTarget.title}</strong> ({lockTarget.code}) sẽ chuyển sang trạng thái <strong>Ngưng hoạt động</strong>. Bạn có chắc chắn muốn khóa?</>
              ) : (
                <>Vị trí <strong>{lockTarget.title}</strong> ({lockTarget.code}) sẽ được mở khóa và chuyển sang trạng thái <strong>Hoạt động</strong>.</>
              )}
            </p>

            <div className="flex justify-center w-full resp-modal-footer" style={{ gap: '0.75rem' }}>
              <button onClick={() => setLockTarget(null)} className="btn btn-outline" style={{ flex: 1 }} disabled={isSubmitting}>Hủy</button>
              <button 
                onClick={handleConfirmToggleStatus} 
                disabled={isSubmitting}
                className="btn" 
                style={{ 
                  flex: 1, 
                  backgroundColor: lockTarget.status === 'ACTIVE' ? '#F59E0B' : '#10B981', 
                  color: 'white',
                  border: 'none'
                }}
              >
                {isSubmitting ? 'Đang xử lý...' : (lockTarget.status === 'ACTIVE' ? 'Xác nhận khóa' : 'Xác nhận mở khóa')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {deleteId && createPortal(
        <div className="flex items-center justify-center animate-fade-in resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 100, backgroundColor: 'rgba(67, 89, 113, 0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="card glass flex-col items-center justify-center text-center gap-4 resp-modal-box resp-modal-pad" style={{ width: '400px', padding: '1.5rem', animation: 'zoomIn 0.2s ease-out' }}>
            <div className="flex items-center justify-center mb-2" style={{ width: '4rem', height: '4rem', borderRadius: '50%', backgroundColor: 'var(--bg-hover)' }}>
              <AlertTriangle size={32} color="var(--error)" />
            </div>
            <h3 className="text-xl font-bold text-[var(--text-main)]">Xác nhận xóa?</h3>
            <p className="text-[var(--text-muted)] text-sm mb-4">
              Thao tác này sẽ xóa vĩnh viễn vị trí này khỏi hệ thống.
            </p>

            <div className="flex justify-center w-full resp-modal-footer" style={{ gap: '0.75rem' }}>
              <button onClick={() => setDeleteId(null)} className="btn btn-outline" style={{ flex: 1 }} disabled={isSubmitting}>Hủy</button>
              <button onClick={handleDelete} disabled={isSubmitting} className="btn" style={{ flex: 1, backgroundColor: 'var(--error)', color: 'white' }}>
                {isSubmitting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Nhập Excel Hàng Loạt */}
      <UniversalImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Nhập danh mục vị trí chức danh từ Excel"
        subtitle="Tải file mẫu, điền tên chức danh, phòng ban và nạp hàng loạt vào hệ thống"
        templateFileName="Mau_Nhap_Chuc_Danh_Vi_Tri"
        columns={positionImportColumns}
        sampleData={samplePositionData}
        onConfirmImport={handleConfirmImportPositions}
      />
    </div>
  );
};
