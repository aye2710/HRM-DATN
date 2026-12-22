import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Plus, Trash2, Edit, X, Eye, Users, 
  FileSpreadsheet, RefreshCw, Download, Upload,
  ArrowUpDown, ArrowUp, ArrowDown, CheckCircle, XCircle, FileEdit
} from 'lucide-react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { exportToExcel } from '../../../utils/excelHelper';
import { UniversalImportModal } from '../../../components/common/UniversalImportModal';
import { TableCheckbox, BulkSelectionBar, useTableSelection, runBatchDelete } from '../../../components/common/TableSelection';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate } from '../../../utils/dateUtils';
import { compareVietnameseNames } from '../../../utils/sortUtils';
import { PageHeader } from '../../../components/common/PageHeader';

export const EmployeeList = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [hideResigned, setHideResigned] = useState(false);

  // Sorting state (Mặc định: Tên A-Z tiếng Việt)
  const [sortField, setSortField] = useState('fullName');
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' | 'desc'

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [showChangeReqModal, setShowChangeReqModal] = useState(false);
  const [processingReqId, setProcessingReqId] = useState(null);

  const FIELD_LABELS = {
    fullName: 'Họ và tên',
    gender: 'Giới tính',
    dateOfBirth: 'Ngày sinh',
    nationality: 'Quốc tịch',
    ethnicity: 'Dân tộc',
    religion: 'Tôn giáo',
    birthPlace: 'Nơi sinh',
    hometown: 'Quê quán',
    maritalStatus: 'Tình trạng hôn nhân',
    permanentAddress: 'Địa chỉ thường trú',
    cccd: 'Số CCCD',
    cccdIssueDate: 'Ngày cấp CCCD',
    cccdExpiryDate: 'Ngày hết hạn CCCD',
    cccdIssuePlace: 'Nơi cấp CCCD',
    highestEducation: 'Trình độ học vấn cao nhất',
    bankName: 'Tên ngân hàng',
    bankBranch: 'Chi nhánh ngân hàng',
    bankAccount: 'Số tài khoản',
    bankAccountHolder: 'Chủ tài khoản',
    taxCode: 'Mã số thuế',
    socialInsurance: 'Số sổ BHXH',
    healthInsurance: 'Số thẻ BHYT'
  };
  const [formData, setFormData] = useState({
    id: '',
    code: '',
    fullName: '',
    cccd: '',
    cccdIssueDate: '',
    cccdIssuePlace: '',
    cccdExpiryDate: '',
    birthPlace: '',
    hometown: '',
    ethnicity: 'Kinh',
    religion: '',
    permanentAddress: '',
    temporaryAddress: '',
    currentAddress: '',
    dataConsent: true,
    gender: 'MALE',
    dateOfBirth: '',
    phone: '',
    email: '',
    joinDate: '',
    status: 'ACTIVE',
    departmentId: '',
    positionId: '',
    managementRole: 'STAFF',
    managerId: '',
    workLocation: 'Văn phòng chính (Trụ sở)',
    employmentType: 'FULL_TIME',
    probationStartDate: '',
    officialStartDate: '',
    taxCode: '',
    socialInsurance: '',
    socialInsuranceNo: '',
    bankAccount: '',
    bankName: '',
    bankBranch: '',
    bankAccountHolder: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, posRes] = await Promise.all([
        axios.get('/api/employees'),
        axios.get('/api/departments'),
        axios.get('/api/positions')
      ]);
      setEmployees(empRes.data || []);
      setDepartments(deptRes.data || []);
      setPositions(posRes.data || []);
      // Lấy danh sách yêu cầu thay đổi thông tin hồ sơ chờ HR duyệt
      try {
        const reqRes = await axios.get('/api/employees/change-requests/pending');
        setPendingRequests(Array.isArray(reqRes.data) ? reqRes.data : []);
      } catch {
        setPendingRequests([]);
      }
    } catch (error) {
      console.error(error);
      toast.error('Lỗi khi tải danh sách nhân sự');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleApproveChangeReq = async (reqItem) => {
    const confirm = await Swal.fire({
      title: 'Phê duyệt thay đổi hồ sơ?',
      text: `Áp dụng các thông tin mới do nhân viên ${reqItem.employee?.fullName || ''} đề xuất vào hồ sơ chính thức?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Phê duyệt & Cập nhật',
      cancelButtonText: 'Đóng',
      confirmButtonColor: '#16A34A'
    });
    if (!confirm.isConfirmed) return;
    setProcessingReqId(reqItem.id);
    try {
      await axios.put(`/api/employees/change-requests/${reqItem.id}/approve`);
      toast.success('Đã phê duyệt và cập nhật hồ sơ nhân viên!');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi phê duyệt yêu cầu.');
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectChangeReq = async (reqItem) => {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: 'Từ chối yêu cầu thay đổi hồ sơ',
      input: 'textarea',
      inputLabel: `Lý do từ chối (${reqItem.employee?.fullName || ''}):`,
      inputPlaceholder: 'VD: Thông tin CCCD chưa khớp bản scan...',
      showCancelButton: true,
      confirmButtonText: 'Xác nhận từ chối',
      cancelButtonText: 'Đóng',
      confirmButtonColor: '#DC2626'
    });
    if (!isConfirmed) return;
    setProcessingReqId(reqItem.id);
    try {
      await axios.put(`/api/employees/change-requests/${reqItem.id}/reject`, {
        rejectReason: reason?.trim() || 'Thông tin chưa chính xác hoặc thiếu tài liệu minh chứng.'
      });
      toast.success('Đã từ chối yêu cầu thay đổi hồ sơ.');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi từ chối yêu cầu.');
    } finally {
      setProcessingReqId(null);
    }
  };

  // Toggle Sort Field & Order
  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Filtered List
  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const q = searchTerm.toLowerCase();
      const matchSearch = searchTerm === '' ||
        (emp.fullName && emp.fullName.toLowerCase().includes(q)) ||
        (emp.code && emp.code.toLowerCase().includes(q)) ||
        (emp.position?.title && emp.position.title.toLowerCase().includes(q)) ||
        (emp.department?.name && emp.department.name.toLowerCase().includes(q)) ||
        (emp.email && emp.email.toLowerCase().includes(q)) ||
        (emp.phone && emp.phone.includes(q)) ||
        (emp.cccd && emp.cccd.includes(q));

      const matchDept = deptFilter ? emp.departmentId === deptFilter : true;
      const matchStatus = statusFilter ? emp.status === statusFilter : true;
      const matchLevel = levelFilter ? emp.position?.level?.toLowerCase() === levelFilter.toLowerCase() : true;
      const matchHideResigned = hideResigned ? emp.status !== 'RESIGNED' : true;
      
      return matchSearch && matchDept && matchStatus && matchLevel && matchHideResigned;
    });
  }, [employees, searchTerm, deptFilter, statusFilter, levelFilter, hideResigned]);

  // Sorted & Filtered List (Phương án 2: Mặc định Tên A-Z, click tiêu đề cột để đảo chiều)
  const sortedAndFilteredEmployees = useMemo(() => {
    return [...filteredEmployees].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'fullName') {
        comparison = compareVietnameseNames(a.fullName, b.fullName, 'asc');
      } else if (sortField === 'code') {
        comparison = (a.code || '').localeCompare(b.code || '', 'vi', { numeric: true });
      } else if (sortField === 'email') {
        comparison = (a.email || '').localeCompare(b.email || '');
      } else if (sortField === 'phone') {
        comparison = (a.phone || '').localeCompare(b.phone || '');
      } else if (sortField === 'position') {
        comparison = (a.position?.title || '').localeCompare(b.position?.title || '', 'vi');
      } else if (sortField === 'department') {
        comparison = (a.department?.name || '').localeCompare(b.department?.name || '', 'vi');
      } else if (sortField === 'joinDate') {
        const timeA = a.joinDate ? new Date(a.joinDate).getTime() : 0;
        const timeB = b.joinDate ? new Date(b.joinDate).getTime() : 0;
        comparison = timeA - timeB;
      } else if (sortField === 'status') {
        comparison = (a.status || '').localeCompare(b.status || '');
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [filteredEmployees, sortField, sortOrder]);

  const {
    currentPage,
    setCurrentPage,
    pageSize: itemsPerPage,
    setPageSize: setItemsPerPage,
    totalItems,
    totalPages,
    paginatedItems: paginatedEmployees,
    resetPage,
  } = usePagination(sortedAndFilteredEmployees, 10);

  useEffect(() => {
    resetPage();
  }, [searchTerm, deptFilter, statusFilter, levelFilter, hideResigned, sortField, sortOrder, resetPage]);

  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  const {
    selectedIds,
    selectedSet,
    selectedCount,
    toggleOne,
    toggleMany,
    getHeaderCheckState,
    clearSelection,
    getSelectedItems
  } = useTableSelection(employees);

  const headerCheckState = getHeaderCheckState(paginatedEmployees);

  const handleBatchDeleteEmployees = () => {
    runBatchDelete({
      count: selectedCount,
      itemLabel: 'hồ sơ nhân sự',
      confirmText: 'Thao tác này sẽ xóa các hồ sơ đã chọn khỏi hệ thống (khuyến nghị chuyển sang "Đã thôi việc" đối với nhân sự đã từng công tác).',
      executeDeletes: () => selectedIds.map(id => axios.delete(`/api/employees/${id}`)),
      onDone: () => {
        clearSelection();
        fetchData();
      },
      setIsDeleting: setIsBatchDeleting
    });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE': return <span className="badge badge-success" style={{ padding: '3px 8px', fontSize: '0.75rem' }}>Chính thức</span>;
      case 'PROBATION': return <span className="badge badge-warning" style={{ padding: '3px 8px', fontSize: '0.75rem' }}>Thử việc</span>;
      case 'INTERNSHIP': return <span className="badge badge-info" style={{ padding: '3px 8px', fontSize: '0.75rem' }}>Thực tập</span>;
      case 'ONBOARDING': return <span className="badge badge-info" style={{ padding: '3px 8px', fontSize: '0.75rem', backgroundColor: '#e0e7ff', color: '#4338ca' }}>Đang hội nhập</span>;
      case 'MATERNITY_LEAVE': return <span className="badge" style={{ backgroundColor: '#fdf2f8', color: '#db2777', border: '1px solid #fbcfe8', padding: '3px 8px', fontSize: '0.75rem' }}>Nghỉ thai sản</span>;
      case 'UNPAID_LEAVE': return <span className="badge" style={{ backgroundColor: '#fffbeb', color: '#d97706', border: '1px solid #fde68a', padding: '3px 8px', fontSize: '0.75rem' }}>Nghỉ không lương</span>;
      case 'SUSPENDED': return <span className="badge" style={{ backgroundColor: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', padding: '3px 8px', fontSize: '0.75rem' }}>Tạm hoãn HĐ</span>;
      case 'RESIGNED': return <span className="badge badge-error" style={{ padding: '3px 8px', fontSize: '0.75rem' }}>Đã thôi việc</span>;
      default: return <span className="badge badge-purple" style={{ padding: '3px 8px', fontSize: '0.75rem' }}>{status}</span>;
    }
  };

  const getManagementRoleBadge = (role) => {
    switch (role) {
      case 'BOD': return <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#991b1b', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Ban Giám Đốc</span>;
      case 'DIRECTOR': return <span className="badge" style={{ backgroundColor: '#fee2e2', color: '#b91c1c', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Giám đốc Khối</span>;
      case 'DEPUTY_DIRECTOR': return <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#92400e', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Phó Giám đốc</span>;
      case 'MANAGER': return <span className="badge" style={{ backgroundColor: '#e0e7ff', color: '#3730a3', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Trưởng phòng</span>;
      case 'DEPUTY_MANAGER': return <span className="badge" style={{ backgroundColor: '#ede9fe', color: '#5b21b6', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Phó phòng</span>;
      case 'TEAM_LEAD': return <span className="badge" style={{ backgroundColor: '#dcfce7', color: '#166534', fontSize: '0.7rem', padding: '1px 6px', fontWeight: 600 }}>Trưởng nhóm</span>;
      default: return null;
    }
  };

  const getContractBadge = (emp) => {
    const activeContract = emp.contracts?.find(c => c.status === 'ACTIVE');
    if (!activeContract) {
      return <span style={{ color: '#94A3B8', fontSize: '0.75rem' }}>Chưa ký HĐ</span>;
    }
    switch (activeContract.contractType) {
      case 'PROBATION':
        return <span style={{ color: '#B45309', fontWeight: 600, fontSize: '0.8rem' }}>HĐ Thử việc</span>;
      case 'OFFICIAL_1Y':
        return <span style={{ color: '#2563EB', fontWeight: 600, fontSize: '0.8rem' }}>HĐ 1 Năm</span>;
      case 'INDEFINITE':
        return <span style={{ color: '#059669', fontWeight: 600, fontSize: '0.8rem' }}>HĐ Vô thời hạn</span>;
      case 'INTERNSHIP':
        return <span style={{ color: '#6D28D9', fontWeight: 600, fontSize: '0.8rem' }}>HĐ Thực tập</span>;
      default:
        return <span style={{ color: '#475569', fontSize: '0.8rem' }}>{activeContract.contractType}</span>;
    }
  };

  const calculateTenure = (joinDateStr) => {
    if (!joinDateStr) return '—';
    const start = new Date(joinDateStr);
    const now = new Date();
    const diffMonths = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (diffMonths < 1) return 'Mới gia nhập';
    if (diffMonths < 12) return `${diffMonths} tháng`;
    const years = Math.floor(diffMonths / 12);
    const months = diffMonths % 12;
    return months > 0 ? `${years} năm ${months} th` : `${years} năm`;
  };

  const handleOpenAdd = () => {
    setIsEditing(false);
    setFormData({
      id: '',
      code: `NV${Math.floor(1000 + Math.random() * 9000)}`,
      fullName: '',
      cccd: '',
      cccdIssueDate: '',
      cccdIssuePlace: 'Cục Cảnh sát QLHC về TTXH',
      cccdExpiryDate: '',
      birthPlace: '',
      hometown: '',
      ethnicity: 'Kinh',
      religion: '',
      permanentAddress: '',
      temporaryAddress: '',
      currentAddress: '',
      dataConsent: true,
      gender: 'MALE',
      dateOfBirth: '',
      phone: '',
      email: '',
      joinDate: new Date().toLocaleDateString('en-CA'),
      status: 'ACTIVE',
      departmentId: '',
      positionId: '',
      managementRole: 'STAFF',
      managerId: '',
      workLocation: 'Văn phòng chính (Trụ sở)',
      employmentType: 'FULL_TIME',
      probationStartDate: '',
      officialJoinDate: '',
      taxCode: '',
      socialInsurance: '',
      socialInsuranceNo: '',
      bankAccount: '',
      bankName: 'Vietcombank',
      bankBranch: '',
      bankAccountHolder: ''
    });
    setShowModal(true);
  };

  const handleOpenEdit = (emp) => {
    setIsEditing(true);
    setFormData({
      id: emp.id,
      code: emp.code,
      fullName: emp.fullName,
      cccd: emp.cccd || '',
      cccdIssueDate: emp.cccdIssueDate ? emp.cccdIssueDate.split('T')[0] : '',
      cccdIssuePlace: emp.cccdIssuePlace || '',
      cccdExpiryDate: emp.cccdExpiryDate ? emp.cccdExpiryDate.split('T')[0] : '',
      birthPlace: emp.birthPlace || '',
      hometown: emp.hometown || '',
      ethnicity: emp.ethnicity || 'Kinh',
      religion: emp.religion || '',
      permanentAddress: emp.permanentAddress || '',
      temporaryAddress: emp.temporaryAddress || '',
      currentAddress: emp.currentAddress || '',
      dataConsent: emp.dataConsent ?? true,
      gender: emp.gender || '',
      dateOfBirth: emp.dateOfBirth ? emp.dateOfBirth.split('T')[0] : '',
      phone: emp.phone || '',
      email: emp.email || '',
      joinDate: emp.joinDate ? emp.joinDate.split('T')[0] : '',
      status: emp.status,
      departmentId: emp.departmentId || '',
      positionId: emp.positionId || '',
      managementRole: emp.managementRole || 'STAFF',
      managerId: emp.managerId || '',
      workLocation: emp.workLocation || 'Văn phòng chính (Trụ sở)',
      employmentType: emp.employmentType || 'FULL_TIME',
      probationStartDate: emp.probationStartDate ? emp.probationStartDate.split('T')[0] : '',
      officialJoinDate: emp.officialJoinDate ? emp.officialJoinDate.split('T')[0] : '',
      taxCode: emp.taxCode || '',
      socialInsurance: emp.socialInsurance || emp.socialInsuranceNo || '',
      socialInsuranceNo: emp.socialInsurance || emp.socialInsuranceNo || '',
      bankAccount: emp.bankAccount || '',
      bankName: emp.bankName || '',
      bankBranch: emp.bankBranch || '',
      bankAccountHolder: emp.bankAccountHolder || emp.fullName || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'Xác nhận xóa nhân sự?',
      text: 'Thao tác này sẽ xóa hồ sơ và các liên kết liên quan. Nếu nhân viên nghỉ việc, khuyến nghị chuyển trạng thái sang "Đã thôi việc" (RESIGNED).',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Xóa hồ sơ',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#EF4444'
    });
    if (!result.isConfirmed) return;
    try {
      await axios.delete(`/api/employees/${id}`);
      toast.success('Xóa nhân sự thành công!');
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi xóa nhân viên');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.code || !formData.fullName || !formData.joinDate) {
      return toast.error('Vui lòng điền đủ các trường bắt buộc (*)');
    }

    setIsSubmitting(true);
    try {
      if (isEditing) {
        await axios.put(`/api/employees/${formData.id}`, formData);
        toast.success('Cập nhật nhân sự thành công!');
      } else {
        await axios.post(`/api/employees`, formData);
        toast.success('Thêm mới nhân sự thành công!');
      }
      setShowModal(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Có lỗi xảy ra khi lưu nhân sự.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Modal Nhập dữ liệu dùng chung
  const [showImportModal, setShowImportModal] = useState(false);

  // Cấu hình các cột Import cho Hồ sơ Nhân sự
  const employeeImportColumns = [
    { key: 'code', label: 'Mã NV (Để trống sẽ tự sinh)', required: false, sample: '' },
    { key: 'fullName', label: 'Họ và tên', required: true, sample: 'Trần Văn Cường' },
    { key: 'cccd', label: 'Số CCCD', required: false, sample: '001201019922' },
    { key: 'phone', label: 'Số điện thoại', required: false, sample: '0987654321' },
    { key: 'email', label: 'Email công ty', required: false, sample: 'cuong.tran@lla.vn' },
    { key: 'gender', label: 'Giới tính', required: false, sample: 'Nam' },
    { key: 'dateOfBirth', label: 'Ngày sinh (DD/MM/YYYY)', required: false, sample: '15/08/1995' },
    { key: 'joinDate', label: 'Ngày vào làm (DD/MM/YYYY)', required: false, sample: '01/10/2026' },
    { key: 'departmentName', label: 'Phòng ban', required: false, sample: 'Phòng Công nghệ' },
    { key: 'positionTitle', label: 'Chức danh', required: false, sample: 'Kỹ sư Lập trình' },
    { key: 'bankAccount', label: 'Số tài khoản NH', required: false, sample: '1903456789012' },
    { key: 'bankName', label: 'Ngân hàng', required: false, sample: 'Techcombank' },
    { key: 'taxCode', label: 'Mã số thuế', required: false, sample: '8392019281' },
    { key: 'socialInsurance', label: 'Số sổ BHXH', required: false, sample: '7912345678' }
  ];

  const sampleEmployeeData = [
    {
      code: '', // Để trống minh họa tính năng tự động sinh mã
      fullName: 'Trần Văn Cường',
      cccd: '001201019922',
      phone: '0987654321',
      email: 'cuong.tran@lla.vn',
      gender: 'Nam',
      dateOfBirth: '15/08/1995',
      joinDate: '01/10/2026',
      departmentName: 'Phòng Công nghệ',
      positionTitle: 'Kỹ sư Lập trình',
      bankAccount: '1903456789012',
      bankName: 'Techcombank',
      taxCode: '8392019281',
      socialInsurance: '7912345678'
    },
    {
      code: 'NV030', // Hoặc tự nhập mã theo ý muốn
      fullName: 'Nguyễn Thị Mai',
      cccd: '001202028811',
      phone: '0912345678',
      email: 'mai.nguyen@lla.vn',
      gender: 'Nữ',
      dateOfBirth: '20/11/1998',
      joinDate: '15/10/2026',
      departmentName: 'Phòng Nhân sự',
      positionTitle: 'Chuyên viên Nhân sự',
      bankAccount: '1029384756',
      bankName: 'Vietcombank',
      taxCode: '8492018273',
      socialInsurance: '7987654321'
    }
  ];

  // Xử lý nạp nhân sự hàng loạt
  const handleConfirmImportEmployees = async (validRows) => {
    const token = localStorage.getItem('token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await axios.post('/api/employees/bulk-import', { employees: validRows }, { headers });
    fetchData();
    return res.data;
  };

  // Export Excel chuẩn Doanh nghiệp (hỗ trợ xuất theo danh sách lọc hoặc các dòng đã chọn)
  const handleExportExcel = (rowsOverride = null) => {
    const sourceList = Array.isArray(rowsOverride) ? rowsOverride : sortedAndFilteredEmployees;
    if (sourceList.length === 0) return toast.error('Không có dữ liệu nhân sự để xuất');
    try {
      const exportData = sourceList.map(emp => ({
        code: emp.code,
        fullName: emp.fullName,
        cccd: emp.cccd || '',
        phone: emp.phone || '',
        email: emp.email || '',
        gender: emp.gender === 'FEMALE' ? 'Nữ' : 'Nam',
        dateOfBirth: emp.dateOfBirth,
        departmentName: emp.department?.name || '',
        positionTitle: emp.position?.title || '',
        level: emp.position?.level || '',
        managementRole: emp.managementRole || 'STAFF',
        joinDate: emp.joinDate,
        bankAccount: emp.bankAccount || '',
        bankName: emp.bankName || '',
        taxCode: emp.taxCode || '',
        socialInsurance: emp.socialInsurance || emp.socialInsuranceNo || '',
        status: ({
          ACTIVE: 'Chính thức',
          PROBATION: 'Thử việc',
          INTERNSHIP: 'Thực tập',
          ONBOARDING: 'Đang hội nhập',
          MATERNITY_LEAVE: 'Nghỉ thai sản',
          UNPAID_LEAVE: 'Nghỉ không lương',
          SUSPENDED: 'Tạm đình chỉ',
          RESIGNED: 'Đã thôi việc'
        }[emp.status] || emp.status)
      }));

      const columns = [
        { key: 'code', label: 'Mã NV' },
        { key: 'fullName', label: 'Họ và tên' },
        { key: 'cccd', label: 'Số CCCD' },
        { key: 'phone', label: 'Số điện thoại' },
        { key: 'email', label: 'Email công ty' },
        { key: 'gender', label: 'Giới tính' },
        { key: 'dateOfBirth', label: 'Ngày sinh', format: 'date' },
        { key: 'departmentName', label: 'Phòng ban' },
        { key: 'positionTitle', label: 'Chức danh' },
        { key: 'level', label: 'Cấp bậc' },
        { key: 'managementRole', label: 'Vai trò' },
        { key: 'joinDate', label: 'Ngày vào làm', format: 'date' },
        { key: 'bankAccount', label: 'Số tài khoản NH' },
        { key: 'bankName', label: 'Ngân hàng' },
        { key: 'taxCode', label: 'Mã số thuế' },
        { key: 'socialInsurance', label: 'Sổ BHXH' },
        { key: 'status', label: 'Trạng thái' }
      ];

      exportToExcel({
        data: exportData,
        fileName: Array.isArray(rowsOverride) ? `Nhan_Su_Da_Chon_${sourceList.length}` : 'Danh_Sach_Nhan_Su',
        sheetName: 'Nhân sự',
        columns
      });
      toast.success(`Đã xuất file Excel (${sourceList.length} nhân sự) thành công!`);
    } catch (error) {
      console.error(error);
      toast.error('Lỗi khi xuất file Excel');
    }
  };

  const renderSortableTh = (field, label, style = {}) => {
    const isCurrent = sortField === field;
    return (
      <th 
        key={field}
        onClick={() => handleSort(field)}
        style={{ 
          padding: '0.85rem 1rem', 
          cursor: 'pointer', 
          userSelect: 'none', 
          transition: 'background-color 0.15s',
          ...style 
        }}
        className="hover:bg-slate-100"
        title={`Sắp xếp theo ${label} (${isCurrent && sortOrder === 'asc' ? 'đang tăng dần, nhấp để giảm dần' : 'nhấp để tăng dần'})`}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ fontWeight: isCurrent ? 700 : 600, color: isCurrent ? '#1E293B' : '#475569' }}>{label}</span>
          {isCurrent ? (
            sortOrder === 'asc' ? (
              <ArrowUp size={13} style={{ color: '#2563EB', strokeWidth: 2.5, flexShrink: 0 }} />
            ) : (
              <ArrowDown size={13} style={{ color: '#2563EB', strokeWidth: 2.5, flexShrink: 0 }} />
            )
          ) : (
            <ArrowUpDown size={12} style={{ color: '#94A3B8', opacity: 0.5, flexShrink: 0 }} />
          )}
        </div>
      </th>
    );
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Users size={20} />}
        title="Hồ sơ & Danh bạ Nhân sự Doanh nghiệp"
        subtitle="Quản trị vòng đời nhân sự, hợp đồng lao động, vị trí chức danh và phòng ban tập trung."
        actions={
          <>
            <button
              onClick={() => setShowChangeReqModal(true)}
              className="btn btn-outline"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.5rem 0.95rem',
                fontSize: '0.84rem',
                fontWeight: 600,
                backgroundColor: pendingRequests.length > 0 ? '#FFFBEB' : '#FFFFFF',
                borderColor: pendingRequests.length > 0 ? '#FCD34D' : '#CBD5E1',
                color: pendingRequests.length > 0 ? '#B45309' : '#0F172A'
              }}
            >
              <FileEdit size={15} color={pendingRequests.length > 0 ? '#D97706' : '#475569'} />
              <span>Yêu cầu sửa hồ sơ</span>
              {pendingRequests.length > 0 && (
                <span style={{
                  backgroundColor: '#DC2626',
                  color: '#FFFFFF',
                  borderRadius: '999px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '1px 6px',
                  lineHeight: 1.4
                }}>
                  {pendingRequests.length}
                </span>
              )}
            </button>

            <button 
              onClick={handleExportExcel} 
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

            <button 
              onClick={handleOpenAdd} 
              className="btn btn-primary"
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.45rem', 
                padding: '0.5rem 1.05rem', 
                fontSize: '0.84rem',
                fontWeight: 700
              }}
            >
              <Plus size={16} />
              <span>Thêm nhân sự</span>
            </button>

            <button 
              onClick={fetchData} 
              className="btn btn-outline"
              style={{ padding: '0.5rem', borderColor: '#CBD5E1', color: '#64748B', backgroundColor: '#FFFFFF' }}
              title="Tải lại dữ liệu"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </>
        }
      />

      {/* 2. Filter Toolbar */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        padding: '0.85rem 1.25rem',
        border: '1px solid #E2E8F0',
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
      }}>
        {/* Search */}
        <div style={{ position: 'relative', width: '250px', maxWidth: '100%' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
          <input 
            type="text" 
            className="form-input w-full"
            placeholder="Tìm Tên, Mã NV, Phòng ban..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ paddingLeft: '2.25rem', fontSize: '0.85rem', height: 38 }}
          />
        </div>

        {/* Dept Filter */}
        <div style={{ width: 190 }}>
          <select 
            className="form-input w-full"
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value)}
            style={{ fontSize: '0.85rem' }}
          >
            <option value="">Tất cả phòng ban</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div style={{ width: 175 }}>
          <select 
            className="form-input w-full"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            style={{ fontSize: '0.85rem' }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Chính thức (Active)</option>
            <option value="PROBATION">Thử việc (Probation)</option>
            <option value="ONBOARDING">Đang hội nhập</option>
            <option value="INTERNSHIP">Thực tập (Intern)</option>
            <option value="MATERNITY_LEAVE">Nghỉ thai sản</option>
            <option value="UNPAID_LEAVE">Nghỉ không lương</option>
            <option value="SUSPENDED">Tạm hoãn HĐ</option>
            <option value="RESIGNED">Đã thôi việc</option>
          </select>
        </div>

        {/* Level Filter */}
        <div style={{ width: 155 }}>
          <select 
            className="form-input w-full"
            value={levelFilter}
            onChange={e => setLevelFilter(e.target.value)}
            style={{ fontSize: '0.85rem' }}
          >
            <option value="">Cấp bậc chuyên môn</option>
            <option value="Intern">Intern</option>
            <option value="Fresher">Fresher</option>
            <option value="Junior">Junior</option>
            <option value="Staff">Staff</option>
            <option value="Mid">Mid</option>
            <option value="Senior">Senior</option>
            <option value="Lead">Lead</option>
            <option value="Manager">Manager</option>
            <option value="Director">Director</option>
          </select>
        </div>

        {/* Checkbox Ẩn thôi việc */}
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.45rem',
          cursor: 'pointer',
          userSelect: 'none',
          fontSize: '0.85rem',
          color: hideResigned ? '#2563EB' : '#475569',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          padding: '0.45rem 0.85rem',
          borderRadius: '0.5rem',
          backgroundColor: hideResigned ? '#EFF6FF' : '#F8FAFC',
          border: `1px solid ${hideResigned ? '#BFDBFE' : '#E2E8F0'}`,
          transition: 'all 0.15s ease',
          height: '38px'
        }}>
          <input
            type="checkbox"
            checked={hideResigned}
            onChange={e => setHideResigned(e.target.checked)}
            style={{ width: '16px', height: '16px', accentColor: '#2563EB', cursor: 'pointer' }}
          />
          Ẩn thôi việc
        </label>
      </div>

      <BulkSelectionBar
        selectedCount={selectedCount}
        itemLabel="nhân sự"
        onExportSelected={() => handleExportExcel(getSelectedItems())}
        onDeleteSelected={handleBatchDeleteEmployees}
        onClear={clearSelection}
        isDeleting={isBatchDeleting}
      />

      {/* 4. Table or Grid View */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        border: '1px solid #E2E8F0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
      }}>
        {loading ? (
          <div style={{ padding: '3.5rem', textAlign: 'center', color: '#94A3B8' }}>
            <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
            Đang tải dữ liệu nhân sự...
          </div>
        ) : sortedAndFilteredEmployees.length === 0 ? (
          <div style={{ padding: '3.5rem', textAlign: 'center', color: '#94A3B8' }}>
            <Users size={32} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
            Không tìm thấy hồ sơ nhân sự nào phù hợp với bộ lọc.
          </div>
        ) : (
          /* LIST TABLE VIEW */
          <div style={{ overflowX: 'auto' }}>
            <table className="w-full text-left" style={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  <th style={{ padding: '0.85rem 0.75rem', width: 44, textAlign: 'center' }}>
                    <TableCheckbox
                      checked={headerCheckState.checked}
                      indeterminate={headerCheckState.indeterminate}
                      onChange={() => toggleMany(paginatedEmployees)}
                      title="Chọn tất cả trang này"
                    />
                  </th>
                  {renderSortableTh('code', 'Mã NV', { width: 110 })}
                  {renderSortableTh('fullName', 'Họ và Tên', { minWidth: 190 })}
                  {renderSortableTh('email', 'Email', { minWidth: 180 })}
                  {renderSortableTh('phone', 'Số điện thoại', { width: 130 })}
                  {renderSortableTh('position', 'Chức danh & Cấp bậc', { minWidth: 190 })}
                  {renderSortableTh('department', 'Phòng ban', { minWidth: 160 })}
                  {renderSortableTh('joinDate', 'Ngày vào làm', { width: 140 })}
                  {renderSortableTh('status', 'Trạng thái', { width: 130 })}
                  <th style={{ padding: '0.85rem 1rem', width: 100, textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {paginatedEmployees.map(emp => {
                  const isChecked = selectedSet.has(emp.id);
                  return (
                  <tr key={emp.id} style={{ borderBottom: '1px solid #F1F5F9', transition: 'background-color 0.15s', ...(isChecked ? { backgroundColor: '#F8FAFF' } : {}) }} className="hover:bg-slate-50">
                    <td style={{ padding: '0.85rem 0.75rem', textAlign: 'center' }}>
                      <TableCheckbox
                        checked={isChecked}
                        onChange={() => toggleOne(emp.id)}
                        title={`Chọn ${emp.fullName}`}
                      />
                    </td>
                    {/* 1. Mã NV */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span 
                        onClick={() => navigate(`/internal/employees/profiles/${emp.id}`)}
                        style={{ fontWeight: 700, color: '#2563EB', cursor: 'pointer' }}
                        className="hover:underline"
                      >
                        {emp.code}
                      </span>
                    </td>

                    {/* 2. Họ và Tên */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span 
                        onClick={() => navigate(`/internal/employees/profiles/${emp.id}`)}
                        style={{ fontWeight: 600, color: '#0F172A', cursor: 'pointer' }}
                        className="hover:text-blue-600"
                      >
                        {emp.fullName}
                      </span>
                    </td>

                    {/* 3. Email */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span style={{ color: '#0F172A', fontWeight: 500, fontSize: '0.825rem', wordBreak: 'break-all' }}>
                        {emp.email || <span style={{ color: '#94A3B8' }}>---</span>}
                      </span>
                    </td>

                    {/* 4. Số điện thoại */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span style={{ color: '#334155', fontSize: '0.825rem', whiteSpace: 'nowrap' }}>
                        {emp.phone || <span style={{ color: '#94A3B8' }}>---</span>}
                      </span>
                    </td>

                    {/* 5. Chức danh & Chức vụ quản lý tách biệt */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, color: '#0F172A' }}>
                            {emp.position?.title || 'Chưa xếp chức danh'}
                          </span>
                          {emp.position?.level && (
                            <span className="badge badge-purple" style={{ fontSize: '0.7rem', padding: '1px 6px' }}>
                              {emp.position.level}
                            </span>
                          )}
                        </div>
                        {emp.managementRole && emp.managementRole !== 'STAFF' && (
                          <div>
                            {getManagementRoleBadge(emp.managementRole)}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* 4. Phòng ban */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <span style={{ color: '#334155', fontWeight: 500 }}>
                        {emp.department?.name || 'Chưa xếp phòng ban'}
                      </span>
                    </td>

                    {/* 5. Ngày vào làm */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      <div style={{ fontWeight: 500, color: '#0F172A' }}>
                        {formatDate(emp.joinDate)}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        {calculateTenure(emp.joinDate)}
                      </div>
                    </td>

                    {/* 6. Trạng thái */}
                    <td style={{ padding: '0.85rem 1rem' }}>
                      {getStatusBadge(emp.status)}
                    </td>

                    {/* 7. Thao tác (Chỉ Xem và Xóa) */}
                    <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
                        <button 
                          onClick={() => navigate(`/internal/employees/profiles/${emp.id}`)} 
                          className="btn btn-outline"
                          style={{ padding: '0.35rem 0.55rem', color: '#2563EB', borderColor: '#E2E8F0', borderRadius: '6px' }}
                          title="Xem chi tiết hồ sơ"
                        >
                          <Eye size={15} />
                        </button>
                        <button 
                          onClick={() => handleDelete(emp.id)} 
                          className="btn btn-outline"
                          style={{ padding: '0.35rem 0.55rem', color: '#EF4444', borderColor: '#FEE2E2', borderRadius: '6px' }}
                          title="Xóa hồ sơ"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. Pagination Footer */}
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={itemsPerPage}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setItemsPerPage}
          itemLabel="nhân sự"
        />
      </div>

      {/* 6. Modal Thêm / Sửa nhân sự */}
      {showModal && createPortal(
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '1rem', backdropFilter: 'blur(3px)'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF', borderRadius: '1rem',
            width: '100%', maxWidth: '780px',
            maxHeight: '92vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)',
            border: '1px solid #E2E8F0', overflow: 'hidden'
          }}>
            <div style={{
              padding: '1.25rem 1.5rem', borderBottom: '1px solid #F1F5F9',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: '#F8FAFC'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0F172A' }}>
                  {isEditing ? 'Cập nhật Thông tin Nhân sự' : 'Tiếp nhận Nhân sự mới'}
                </h3>
                <span style={{ fontSize: '0.8rem', color: '#64748B' }}>
                  {isEditing ? `Mã nhân viên: ${formData.code}` : 'Khai báo thông tin cá nhân và vị trí công tác ban đầu'}
                </span>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Section 1 */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem 0', color: '#2563EB', fontSize: '0.9rem', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.35rem' }}>
                  1. Thông tin Cá nhân & Định danh
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Mã Nhân viên <span style={{ color: '#EF4444' }}>*</span></label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.code}
                      onChange={e => setFormData({ ...formData, code: e.target.value })}
                      disabled={isEditing}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label">Họ và Tên <span style={{ color: '#EF4444' }}>*</span></label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.fullName}
                      onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="VD: Nguyễn Văn A"
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label">Số CCCD (12 số)</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.cccd}
                      onChange={e => setFormData({ ...formData, cccd: e.target.value })}
                      placeholder="VD: 079201012345"
                      maxLength={12}
                    />
                  </div>
                  <div>
                    <label className="form-label">Ngày cấp CCCD</label>
                    <DateInput 
                      className="form-input w-full"
                      value={formData.cccdIssueDate}
                      onChange={e => setFormData({ ...formData, cccdIssueDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Nơi cấp CCCD</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.cccdIssuePlace}
                      onChange={e => setFormData({ ...formData, cccdIssuePlace: e.target.value })}
                      placeholder="Cục Cảnh sát QLHC về TTXH"
                    />
                  </div>
                  <div>
                    <label className="form-label">Ngày hết hạn CCCD</label>
                    <DateInput 
                      className="form-input w-full"
                      value={formData.cccdExpiryDate}
                      onChange={e => setFormData({ ...formData, cccdExpiryDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Giới tính</label>
                    <select 
                      className="form-input w-full"
                      value={formData.gender}
                      onChange={e => setFormData({ ...formData, gender: e.target.value })}
                    >
                      <option value="">-- Chọn giới tính --</option>
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Ngày sinh</label>
                    <DateInput 
                      className="form-input w-full"
                      value={formData.dateOfBirth}
                      onChange={e => setFormData({ ...formData, dateOfBirth: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="form-label">Nơi sinh</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.birthPlace}
                      onChange={e => setFormData({ ...formData, birthPlace: e.target.value })}
                      placeholder="VD: Hà Nội, TP.HCM..."
                    />
                  </div>
                  <div>
                    <label className="form-label">Quê quán</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.hometown}
                      onChange={e => setFormData({ ...formData, hometown: e.target.value })}
                      placeholder="VD: Nam Định, Nghệ An..."
                    />
                  </div>
                  <div>
                    <label className="form-label">Dân tộc</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.ethnicity}
                      onChange={e => setFormData({ ...formData, ethnicity: e.target.value })}
                      placeholder="VD: Kinh, Tày, Mường..."
                    />
                  </div>
                  <div>
                    <label className="form-label">Số điện thoại</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.phone}
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="VD: 0912345678"
                    />
                  </div>
                  <div>
                    <label className="form-label">Email công việc</label>
                    <input 
                      type="email" 
                      className="form-input w-full"
                      value={formData.email}
                      onChange={e => setFormData({ ...formData, email: e.target.value })}
                      placeholder="VD: nguyen.van.a@company.com"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Địa chỉ cư trú */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem 0', color: '#2563EB', fontSize: '0.9rem', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.35rem' }}>
                  2. Địa chỉ cư trú
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="form-label">Địa chỉ thường trú</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.permanentAddress}
                      onChange={e => setFormData({ ...formData, permanentAddress: e.target.value })}
                      placeholder="Số nhà, đường/phố, phường/xã, quận/huyện, tỉnh/thành phố"
                    />
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="form-label">Nơi ở hiện tại</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.currentAddress}
                      onChange={e => setFormData({ ...formData, currentAddress: e.target.value })}
                      placeholder="Số nhà, đường/phố, phường/xã, nơi đang thực tế cư trú"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Vị trí & Công tác */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem 0', color: '#2563EB', fontSize: '0.9rem', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.35rem' }}>
                  3. Thông tin Công tác & Vị trí Quản lý
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Ngày vào làm <span style={{ color: '#EF4444' }}>*</span></label>
                    <DateInput 
                      className="form-input w-full"
                      value={formData.joinDate}
                      onChange={e => setFormData({ ...formData, joinDate: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label">Phòng ban trực thuộc</label>
                    <select 
                      className="form-input w-full"
                      value={formData.departmentId}
                      onChange={e => setFormData({ ...formData, departmentId: e.target.value })}
                    >
                      <option value="">-- Chọn phòng ban --</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Chức danh & Cấp bậc năng lực (Level)</label>
                    <select 
                      className="form-input w-full"
                      value={formData.positionId}
                      onChange={e => setFormData({ ...formData, positionId: e.target.value })}
                    >
                      <option value="">-- Chọn chức danh --</option>
                      {positions.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.title} {p.level ? `(${p.level})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Chức vụ quản lý (Tách riêng khỏi Level)</label>
                    <select 
                      className="form-input w-full"
                      value={formData.managementRole}
                      onChange={e => setFormData({ ...formData, managementRole: e.target.value })}
                    >
                      <option value="STAFF">Nhân viên / Chuyên viên (Staff)</option>
                      <option value="TEAM_LEAD">Trưởng nhóm (Team Leader)</option>
                      <option value="DEPUTY_MANAGER">Phó phòng (Deputy Manager)</option>
                      <option value="MANAGER">Trưởng phòng (Manager)</option>
                      <option value="DEPUTY_DIRECTOR">Phó Giám đốc (Deputy Director)</option>
                      <option value="DIRECTOR">Giám đốc Khối (Director)</option>
                      <option value="BOD">Ban Giám Đốc (Board of Directors)</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Quản lý trực tiếp (Manager)</label>
                    <select 
                      className="form-input w-full"
                      value={formData.managerId}
                      onChange={e => setFormData({ ...formData, managerId: e.target.value })}
                    >
                      <option value="">-- Không có / Báo cáo cấp cao nhất --</option>
                      {employees.filter(emp => !isEditing || emp.id !== formData.id).map(m => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.code}) {m.position?.title ? ` - ${m.position.title}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Địa điểm / Chi nhánh làm việc</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.workLocation}
                      onChange={e => setFormData({ ...formData, workLocation: e.target.value })}
                      placeholder="VD: Trụ sở chính LLA, Chi nhánh HCM..."
                    />
                  </div>
                  <div>
                    <label className="form-label">Loại hình lao động</label>
                    <select 
                      className="form-input w-full"
                      value={formData.employmentType}
                      onChange={e => setFormData({ ...formData, employmentType: e.target.value })}
                    >
                      <option value="FULL_TIME">Toàn thời gian (Full-time)</option>
                      <option value="PART_TIME">Bán thời gian (Part-time)</option>
                      <option value="INTERNSHIP">Thực tập sinh (Intern)</option>
                      <option value="CONTRACT">Khoán việc / Cộng tác viên</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Trạng thái nhân sự <span style={{ color: '#EF4444' }}>*</span></label>
                    <select 
                      className="form-input w-full"
                      value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value })}
                      required
                    >
                      <option value="ACTIVE">Chính thức (Active)</option>
                      <option value="PROBATION">Thử việc (Probation)</option>
                      <option value="ONBOARDING">Đang hội nhập (Onboarding)</option>
                      <option value="INTERNSHIP">Thực tập (Internship)</option>
                      <option value="MATERNITY_LEAVE">Nghỉ thai sản (Maternity Leave)</option>
                      <option value="UNPAID_LEAVE">Nghỉ không lương (Unpaid Leave)</option>
                      <option value="SUSPENDED">Tạm hoãn HĐ (Suspended)</option>
                      <option value="RESIGNED">Đã thôi việc (Resigned)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 4: Thuế, Bảo hiểm & Ngân hàng */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem 0', color: '#2563EB', fontSize: '0.9rem', fontWeight: 700, textTransform: 'uppercase', borderBottom: '1px solid #F1F5F9', paddingBottom: '0.35rem' }}>
                  4. Thuế TNCN, Bảo hiểm & Tài khoản Ngân hàng
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Mã số thuế cá nhân (MST)</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.taxCode}
                      onChange={e => setFormData({ ...formData, taxCode: e.target.value })}
                      placeholder="VD: 8012345678"
                    />
                  </div>
                  <div>
                    <label className="form-label">Số sổ BHXH (10 số)</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.socialInsurance || formData.socialInsuranceNo || ''}
                      onChange={e => setFormData({ ...formData, socialInsurance: e.target.value, socialInsuranceNo: e.target.value })}
                      placeholder="VD: 7912345678"
                    />
                  </div>
                  <div>
                    <label className="form-label">Ngân hàng thụ hưởng</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.bankName}
                      onChange={e => setFormData({ ...formData, bankName: e.target.value })}
                      placeholder="VD: Vietcombank, Techcombank..."
                    />
                  </div>
                  <div>
                    <label className="form-label">Số tài khoản</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.bankAccount}
                      onChange={e => setFormData({ ...formData, bankAccount: e.target.value })}
                      placeholder="VD: 0071000123456"
                    />
                  </div>
                  <div>
                    <label className="form-label">Chi nhánh ngân hàng</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.bankBranch}
                      onChange={e => setFormData({ ...formData, bankBranch: e.target.value })}
                      placeholder="VD: Chi nhánh TP.HCM"
                    />
                  </div>
                  <div>
                    <label className="form-label">Chủ tài khoản</label>
                    <input 
                      type="text" 
                      className="form-input w-full"
                      value={formData.bankAccountHolder}
                      onChange={e => setFormData({ ...formData, bankAccountHolder: e.target.value })}
                      placeholder="VD: NGUYEN VAN A"
                    />
                  </div>
                </div>
              </div>


              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', borderTop: '1px solid #F1F5F9', paddingTop: '1rem' }}>
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)}
                  className="btn btn-outline"
                  disabled={isSubmitting}
                >
                  Hủy
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Lưu hồ sơ'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* 7. Modal Nhập dữ liệu Excel dùng chung */}
      <UniversalImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Nhập dữ liệu Hồ sơ Nhân sự từ Excel"
        subtitle="Tải file mẫu, điền danh sách nhân viên và nạp hàng loạt vào CSDL"
        templateFileName="Mau_Nhap_Nhan_Su_LLA"
        columns={employeeImportColumns}
        sampleData={sampleEmployeeData}
        onConfirmImport={handleConfirmImportEmployees}
      />

      {/* 8. Modal HR Duyệt Yêu cầu Thay đổi Thông tin Hồ sơ (ProfileChangeRequest) */}
      {showChangeReqModal && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, backgroundColor: 'rgba(15,23,42,0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ width: '820px', maxWidth: '96vw', maxHeight: '88vh', backgroundColor: '#FFFFFF', borderRadius: '14px', boxShadow: '0 20px 40px -15px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '1.1rem 1.4rem', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0F172A' }}>
                  Yêu cầu thay đổi thông tin hồ sơ chờ duyệt ({pendingRequests.length})
                </h3>
                <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                  Các trường thông tin nhạy cảm (CCCD, Ngân hàng, Thuế, BHXH...) do nhân viên gửi từ Cổng ESS
                </div>
              </div>
              <button type="button" onClick={() => setShowChangeReqModal(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748B' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {pendingRequests.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748B', fontSize: '0.9rem' }}>
                  Hiện không có yêu cầu thay đổi thông tin hồ sơ nào đang chờ phê duyệt.
                </div>
              ) : (
                pendingRequests.map((item) => {
                  let proposed = {};
                  try { proposed = JSON.parse(item.proposedData || '{}'); } catch { proposed = {}; }
                  const entries = Object.entries(proposed).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
                  return (
                    <div key={item.id} style={{ border: '1px solid #E2E8F0', borderRadius: '10px', padding: '1rem', backgroundColor: '#FFFFFF' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.65rem' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.92rem' }}>
                            {item.employee?.fullName || 'Nhân viên'} <span style={{ color: '#2563EB', fontWeight: 600 }}>({item.employee?.code || '—'})</span>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: '#64748B', marginTop: '2px' }}>
                            {item.employee?.department?.name || '—'} • {item.employee?.position?.title || '—'} • Gửi lúc {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            disabled={processingReqId === item.id}
                            onClick={() => handleApproveChangeReq(item)}
                            style={{ padding: '6px 12px', borderRadius: '7px', border: '1px solid #A7F3D0', backgroundColor: '#ECFDF5', color: '#059669', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <CheckCircle size={14} /> Phê duyệt
                          </button>
                          <button
                            type="button"
                            disabled={processingReqId === item.id}
                            onClick={() => handleRejectChangeReq(item)}
                            style={{ padding: '6px 12px', borderRadius: '7px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <XCircle size={14} /> Từ chối
                          </button>
                        </div>
                      </div>
                      <div style={{ backgroundColor: '#F8FAFC', borderRadius: '8px', padding: '0.65rem 0.85rem', border: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.45rem 1rem', fontSize: '0.8rem' }}>
                        {entries.length === 0 ? (
                          <span style={{ color: '#94A3B8' }}>Không có trường thay đổi hợp lệ.</span>
                        ) : entries.map(([k, v]) => (
                          <div key={k}>
                            <span style={{ color: '#64748B' }}>{FIELD_LABELS[k] || k}: </span>
                            <span style={{ fontWeight: 600, color: '#0F172A' }}>{String(v)}</span>
                          </div>
                        ))}
                      </div>
                      {item.note && (
                        <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '0.5rem', fontStyle: 'italic' }}>
                          Ghi chú của nhân viên: {item.note}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
