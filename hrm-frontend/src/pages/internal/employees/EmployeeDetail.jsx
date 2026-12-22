import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { 
  ArrowLeft, Save, Edit, CheckCircle, Plus, FileText, AlertTriangle, Eye, EyeOff, Upload, 
  X, ExternalLink, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Trash2, Laptop, FileSignature, 
  Award, TrendingUp, ShieldCheck, CheckCircle2, Building2, Briefcase,
  GraduationCap, User, Users, Shield, Calendar, CreditCard, MapPin, Phone, Mail, FileCheck,
  Paperclip, FolderOpen, History, Lock, Unlock, MoreVertical, UploadCloud, Check, KeyRound, Copy,
  UserPlus
} from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  parseAttachedFiles,
  parseContractFiles,
  getContractTypeName,
  getEmployeeStatusMeta,
  getAssetAssignmentStatusMeta
} from '../../../utils/employeeProfileHelpers';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

const getContractStatusBadge = (status, endDate) => {
  if (status === 'ACTIVE' && endDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((end - today) / (1000 * 3600 * 24));
    
    if (diffDays < 0) {
      return <span className="badge badge-warning" style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Hết hạn</span>;
    }
    if (diffDays <= 15) {
      return <span className="badge" style={{ backgroundColor: '#ffedd5', color: '#c2410c', border: '1px solid #fed7aa', padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Sắp hết hạn ({diffDays === 0 ? 'Hôm nay' : `còn ${diffDays} ngày`})</span>;
    }
  }

  switch (status) {
    case 'ACTIVE': return <span className="badge badge-success" style={{ backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0', padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Hiệu lực</span>;
    case 'EXPIRED': return <span className="badge badge-warning" style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Hết hạn</span>;
    case 'TERMINATED': return <span className="badge badge-error" style={{ backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca', padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>Đã chấm dứt</span>;
    default: return <span className="badge badge-info" style={{ padding: '3px 10px', borderRadius: '99px', fontSize: '0.75rem', fontWeight: 600 }}>{status}</span>;
  }
};

// Component trường nhập liệu có thể chỉnh sửa
const FormField = ({ label, value, type = 'text', isEditMode, onChange, options = [], disabled = false, placeholder = '', rows = 2 }) => {
  if (!isEditMode) {
    let displayValue = value;
    if (type === 'select') {
      const matched = options.find(o => String(o.value) === String(value));
      displayValue = matched ? matched.label : value;
    } else if (type === 'date' && value) {
      displayValue = formatDate(value);
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>{label}</span>
        <span style={{ fontSize: '0.88rem', color: '#0F172A', fontWeight: 600, minHeight: '22px' }}>
          {displayValue || <span style={{ color: '#94A3B8', fontWeight: 400 }}>—</span>}
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600 }}>{label}</label>
      {type === 'select' ? (
        <select 
          className="form-select" 
          value={value || ''} 
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          style={{ fontSize: '0.85rem', padding: '6px 10px', height: '36px' }}
        >
          <option value="">-- Chọn {label.toLowerCase()} --</option>
          {options.map((opt, i) => (
            <option key={i} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea
          className="form-input"
          rows={rows}
          value={value || ''}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          style={{ fontSize: '0.85rem', padding: '6px 10px' }}
        />
      ) : type === 'date' ? (
        <DateInput
          value={value || ''}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          style={{ fontSize: '0.85rem', height: '36px' }}
        />
      ) : (
        <input 
          type={type} 
          className="form-input" 
          value={value ?? ''} 
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          style={{ fontSize: '0.85rem', padding: '6px 10px', height: '36px' }}
        />
      )}
    </div>
  );
};

export const EmployeeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showSalary, setShowSalary] = useState(false); // Mặc định che lương bảo mật theo NĐ 13/2023/NĐ-CP
  const [activeNav, setActiveNav] = useState('overview');
  
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [accountLogs, setAccountLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [resettingPwd, setResettingPwd] = useState(false);
  const [lastIssuedPassword, setLastIssuedPassword] = useState('');
  const [showIssuedPassword, setShowIssuedPassword] = useState(false);
  const [copiedIssuedPassword, setCopiedIssuedPassword] = useState(false);
  const [togglingAccount, setTogglingAccount] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [openAccountLogs, setOpenAccountLogs] = useState(false);

  // Accordion Sections Open/Close State (mặc định mở các phần quan trọng như mẫu)
  const [openSections, setOpenSections] = useState({
    overview: true,
    contact: true,
    work: true,
    residence: false,
    finance: false,
    relatives: false,
    training: true, // Mở sẵn như hình chụp của user
    degrees: false,
    certificates: false,
    experience: false,
    contracts: true,
    assets: false,
    decisions: false,
    attachments: false,
    account: true
  });

  useEffect(() => {
    if ((activeNav === 'account' || openSections.account) && id && employee?.account) {
      setLoadingLogs(true);
      axios.get(`/api/employees/${id}/account/logs`)
        .then((res) => setAccountLogs(res.data?.logs || []))
        .catch(() => {})
        .finally(() => setLoadingLogs(false));
    }
  }, [activeNav, openSections?.account, id, employee?.account]);

  const handleCreateAccount = async () => {
    setCreatingAccount(true);
    try {
      const res = await axios.post(`/api/employees/${id}/account/create`);
      toast.success(res.data?.message || 'Cấp tài khoản cổng ESS thành công!');
      if (res.data?.defaultPassword) {
        setLastIssuedPassword(res.data.defaultPassword);
      }
      await fetchData();
      const logsRes = await axios.get(`/api/employees/${id}/account/logs`);
      setAccountLogs(logsRes.data?.logs || []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi cấp tài khoản');
    } finally {
      setCreatingAccount(false);
    }
  };

  const toggleSection = (key) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const scrollToSection = (key) => {
    setActiveNav(key);
    // Tự động mở accordion nếu đang đóng
    setOpenSections(prev => ({ ...prev, [key]: true }));
    const element = document.getElementById(`section-${key}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // State Khóa đào tạo (Training) mô phỏng chính xác giao diện ảnh mẫu
  const [trainings, setTrainings] = useState([]);
  const [isAddingTraining, setIsAddingTraining] = useState(false);
  const [newTrainingForm, setNewTrainingForm] = useState({
    courseName: '',
    startDate: new Date().toLocaleDateString('en-CA'),
    endDate: '',
    decisionNumber: '',
    fileName: '',
    result: 'Đạt'
  });

  // Modal Hợp đồng
  const [showAddContractModal, setShowAddContractModal] = useState(false);
  const [viewingContractFile, setViewingContractFile] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [newContractForm, setNewContractForm] = useState({
    contractNumber: '',
    contractType: 'OFFICIAL_1Y',
    baseSalary: '',
    allowance: '0',
    insuranceSalary: '',
    paymentMethod: 'BANK_TRANSFER',
    startDate: new Date().toLocaleDateString('en-CA'),
    endDate: '',
    signBy: 'Ban Giám Đốc',
    workLocation: 'Trụ sở chính',
    appendixNote: '',
    fileUrls: []
  });
  const [isSubmittingContract, setIsSubmittingContract] = useState(false);

  // Modal Người thân / Phụ thuộc
  const [showAddRelativeModal, setShowAddRelativeModal] = useState(false);
  const [relativeForm, setRelativeForm] = useState({
    fullName: '',
    relation: 'Con',
    dateOfBirth: '',
    cccd: '',
    taxCode: '',
    isDependent: true,
    taxDeductionStart: '',
    taxDeductionEnd: '',
    proofDocument: 'Giấy khai sinh'
  });

  // Modal Bằng cấp
  const [showAddDegreeModal, setShowAddDegreeModal] = useState(false);
  const [degreeForm, setDegreeForm] = useState({
    degreeName: '',
    major: '',
    institution: '',
    gradYear: new Date().getFullYear(),
    classification: 'Giỏi',
    fileUrl: ''
  });

  // Modal Chứng chỉ
  const [showAddCertModal, setShowAddCertModal] = useState(false);
  const [certForm, setCertForm] = useState({
    name: '',
    issuedBy: '',
    issueDate: new Date().toISOString().split('T')[0],
    expiryDate: '',
    fileUrl: ''
  });

  // Modal Kinh nghiệm làm việc
  const [showAddExpModal, setShowAddExpModal] = useState(false);
  const [expForm, setExpForm] = useState({
    company: '',
    position: '',
    startDate: '',
    endDate: '',
    description: ''
  });

  // Hồ sơ đính kèm
  const [attachmentCategory, setAttachmentCategory] = useState('CCCD / Hộ chiếu');
  const [previewAttachment, setPreviewAttachment] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [empRes, deptRes, posRes, allEmpRes] = await Promise.all([
        axios.get(`/api/employees/${id}`),
        axios.get('/api/departments'),
        axios.get('/api/positions'),
        axios.get('/api/employees')
      ]);
      const formattedPositions = (posRes.data || []).map(p => ({
        id: p.id,
        value: p.id,
        label: `${p.title}${p.level ? ` (${p.level})` : ''}`,
        title: p.title,
        level: p.level
      }));
      setEmployee(empRes.data);
      setDepartments(deptRes.data);
      setPositions(formattedPositions);
      setAllEmployees(allEmpRes.data || []);
    } catch (error) {
      toast.error('Không thể tải thông tin nhân sự');
      navigate('/internal/employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleChange = (field, value) => {
    setEmployee({ ...employee, [field]: value });
  };

  const handleUploadAttachment = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      e.target.value = '';
      return toast.error('Dung lượng tài liệu không được vượt quá 10MB');
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const currentFiles = parseAttachedFiles(employee.attachedFiles);
        const nextFiles = [
          ...currentFiles,
          {
            id: `att-${Date.now()}`,
            name: file.name,
            category: attachmentCategory,
            fileUrl: ev.target.result,
            fileSize: file.size,
            uploadedAt: new Date().toISOString(),
            uploadedBy: 'HR'
          }
        ];
        const attachedFilesJson = JSON.stringify(nextFiles);
        await axios.put(`/api/employees/${id}`, {
          ...employee,
          attachedFiles: attachedFilesJson
        });
        setEmployee((prev) => ({ ...prev, attachedFiles: attachedFilesJson }));
        toast.success('Đã tải lên tài liệu đính kèm thành công!');
      } catch (err) {
        toast.error(err.response?.data?.error || 'Lỗi khi lưu tài liệu đính kèm');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteAttachment = async (attId) => {
    if (!window.confirm('Xác nhận xóa tài liệu đính kèm này?')) return;
    try {
      const currentFiles = parseAttachedFiles(employee.attachedFiles);
      const nextFiles = currentFiles.filter((f) => f.id !== attId);
      const attachedFilesJson = nextFiles.length > 0 ? JSON.stringify(nextFiles) : null;
      await axios.put(`/api/employees/${id}`, {
        ...employee,
        attachedFiles: attachedFilesJson
      });
      setEmployee((prev) => ({ ...prev, attachedFiles: attachedFilesJson }));
      toast.success('Đã xóa tài liệu đính kèm!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xóa tài liệu');
    }
  };

  const handleSave = async () => {
    setIsSavingProfile(true);
    try {
      await axios.put(`/api/employees/${id}`, employee);
      toast.success('Đã cập nhật hồ sơ thành công!');
      setIsEditMode(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi lưu dữ liệu');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const calculateSeniority = (dateStr) => {
    if (!dateStr) return '0 năm';
    const diff = new Date() - new Date(dateStr);
    const years = Math.floor(diff / (1000 * 60 * 60 * 24 * 365));
    const months = Math.floor((diff % (1000 * 60 * 60 * 24 * 365)) / (1000 * 60 * 60 * 24 * 30));
    if (years === 0 && months === 0) return 'Mới gia nhập';
    if (years === 0) return `${months} tháng`;
    return `${years} năm ${months} tháng`;
  };

  // Handlers cho Đào tạo
  const handleSaveTraining = () => {
    if (!newTrainingForm.courseName) return toast.error('Vui lòng nhập Tên khóa đào tạo');
    const newCourse = {
      id: `train-${Date.now()}`,
      ...newTrainingForm
    };
    setTrainings([...trainings, newCourse]);
    setIsAddingTraining(false);
    setNewTrainingForm({
      courseName: '',
      startDate: new Date().toLocaleDateString('en-CA'),
      endDate: '',
      decisionNumber: '',
      fileName: '',
      result: 'Đạt'
    });
    toast.success('Đã thêm khóa đào tạo thành công!');
  };

  const handleDeleteTraining = (trainId) => {
    setTrainings(trainings.filter(t => t.id !== trainId));
    toast.success('Đã xóa khóa đào tạo');
  };

  const [editingRelativeId, setEditingRelativeId] = useState(null);
  const resetRelativeForm = () => {
    setEditingRelativeId(null);
    setRelativeForm({
      fullName: '',
      relation: 'Con',
      dateOfBirth: '',
      cccd: '',
      taxCode: '',
      isDependent: true,
      taxDeductionStart: '',
      taxDeductionEnd: '',
      proofDocument: 'Giấy khai sinh'
    });
  };
  const openEditRelative = (rel) => {
    setEditingRelativeId(rel.id);
    setRelativeForm({
      fullName: rel.fullName || '',
      relation: rel.relation || 'Con',
      dateOfBirth: rel.dateOfBirth ? new Date(rel.dateOfBirth).toISOString().split('T')[0] : '',
      cccd: rel.cccd || '',
      taxCode: rel.taxCode || '',
      isDependent: Boolean(rel.isDependent),
      taxDeductionStart: rel.taxDeductionStart ? new Date(rel.taxDeductionStart).toISOString().split('T')[0] : '',
      taxDeductionEnd: rel.taxDeductionEnd ? new Date(rel.taxDeductionEnd).toISOString().split('T')[0] : '',
      proofDocument: rel.proofDocument || ''
    });
    setShowAddRelativeModal(true);
  };

  // Handlers Người thân
  const handleAddRelative = async (e) => {
    e.preventDefault();
    if (!relativeForm.fullName || !relativeForm.relation) {
      return toast.error('Vui lòng điền Họ tên và Mối quan hệ');
    }
    try {
      if (editingRelativeId) {
        await axios.put(`/api/employees/${id}/relatives/${editingRelativeId}`, relativeForm);
        toast.success('Đã cập nhật thông tin người thân / người phụ thuộc!');
      } else {
        await axios.post(`/api/employees/${id}/relatives`, relativeForm);
        toast.success('Đã thêm người thân / người phụ thuộc thành công!');
      }
      setShowAddRelativeModal(false);
      resetRelativeForm();
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi lưu người phụ thuộc');
    }
  };

  const handleDeleteRelative = async (relId) => {
    if (!window.confirm('Xác nhận xóa người thân/người phụ thuộc này?')) return;
    try {
      await axios.delete(`/api/employees/${id}/relatives/${relId}`);
      toast.success('Đã xóa thành công!');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xóa');
    }
  };

  // Handlers Bằng cấp
  const handleAddDegree = async (e) => {
    e.preventDefault();
    if (!degreeForm.degreeName || !degreeForm.major || !degreeForm.institution) {
      return toast.error('Vui lòng điền Tên bằng cấp, Chuyên ngành và Trường đào tạo');
    }
    try {
      await axios.post(`/api/employees/${id}/degrees`, degreeForm);
      toast.success('Đã thêm bằng cấp thành công!');
      setShowAddDegreeModal(false);
      setDegreeForm({
        degreeName: '',
        major: '',
        institution: '',
        gradYear: new Date().getFullYear(),
        classification: 'Giỏi',
        fileUrl: ''
      });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm bằng cấp');
    }
  };

  const handleDeleteDegree = async (degId) => {
    if (!window.confirm('Xác nhận xóa bằng cấp này?')) return;
    try {
      await axios.delete(`/api/employees/${id}/degrees/${degId}`);
      toast.success('Đã xóa bằng cấp!');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xóa bằng cấp');
    }
  };

  // Handlers Chứng chỉ
  const handleAddCert = async (e) => {
    e.preventDefault();
    if (!certForm.name || !certForm.issuedBy) {
      return toast.error('Vui lòng điền Tên chứng chỉ và Đơn vị cấp');
    }
    try {
      await axios.post(`/api/employees/${id}/certificates`, certForm);
      toast.success('Đã thêm chứng chỉ thành công!');
      setShowAddCertModal(false);
      setCertForm({
        name: '',
        issuedBy: '',
        issueDate: new Date().toLocaleDateString('en-CA'),
        expiryDate: '',
        fileUrl: ''
      });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi thêm chứng chỉ');
    }
  };

  const handleDeleteCert = async (certId) => {
    if (!window.confirm('Xác nhận xóa chứng chỉ này?')) return;
    try {
      await axios.delete(`/api/employees/${id}/certificates/${certId}`);
      toast.success('Đã xóa chứng chỉ!');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi xóa chứng chỉ');
    }
  };

  // Quản lý Hợp đồng
  const handleCreateContract = async (e) => {
    e.preventDefault();
    if (!newContractForm.baseSalary || !newContractForm.startDate) {
      return toast.error('Vui lòng nhập Lương cơ bản và Ngày bắt đầu');
    }
    setIsSubmittingContract(true);
    try {
      await axios.post('/api/contracts', {
        employeeId: id,
        ...newContractForm,
        fileUrl: newContractForm.fileUrls.length > 0 ? JSON.stringify(newContractForm.fileUrls) : null,
        baseSalary: parseFloat(newContractForm.baseSalary),
        allowance: parseFloat(newContractForm.allowance || 0),
        insuranceSalary: newContractForm.insuranceSalary ? parseFloat(newContractForm.insuranceSalary) : parseFloat(newContractForm.baseSalary)
      });
      toast.success('Thêm hợp đồng mới thành công!');
      setShowAddContractModal(false);
      setNewContractForm({
        contractNumber: '',
        contractType: 'OFFICIAL_1Y',
        baseSalary: '',
        allowance: '0',
        insuranceSalary: '',
        paymentMethod: 'BANK_TRANSFER',
        startDate: new Date().toLocaleDateString('en-CA'),
        endDate: '',
        signBy: 'Ban Giám Đốc',
        workLocation: 'Trụ sở chính',
        appendixNote: '',
        fileUrls: []
      });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi tạo hợp đồng');
    } finally {
      setIsSubmittingContract(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Đang tải thông tin hồ sơ nhân sự...</div>;
  }

  if (!employee) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#ef4444' }}>Không tìm thấy dữ liệu nhân sự</div>;
  }

  // Danh mục Menu Dọc (In-page Sidebar) mô phỏng chính xác thanh điều hướng ảnh mẫu
  const navItems = [
    { id: 'overview', label: 'Tổng quan', icon: <User size={16} /> },
    { id: 'contact', label: 'Liên hệ', icon: <Phone size={16} /> },
    { id: 'work', label: 'Phân công công việc', icon: <Briefcase size={16} /> },
    { id: 'residence', label: 'Cư trú', icon: <MapPin size={16} /> },
    { id: 'finance', label: 'Ngân hàng, thuế & BHXH', icon: <CreditCard size={16} /> },
    { id: 'relatives', label: 'Người thân & Người phụ thuộc', icon: <Users size={16} /> },
    { id: 'training', label: 'Đào tạo', icon: <GraduationCap size={16} /> },
    { id: 'degrees', label: 'Bằng cấp', icon: <Award size={16} /> },
    { id: 'certificates', label: 'Chứng chỉ', icon: <FileCheck size={16} /> },
    { id: 'experience', label: 'Kinh nghiệm làm việc', icon: <Building2 size={16} /> },
    { id: 'contracts', label: 'Hợp đồng & Lương', icon: <FileText size={16} /> },
    { id: 'assets', label: 'Tài sản', icon: <Laptop size={16} /> },
    { id: 'decisions', label: 'Quá trình công tác nội bộ', icon: <FileSignature size={16} /> },
    { id: 'attachments', label: 'Hồ sơ đính kèm', icon: <Paperclip size={16} /> },
    { id: 'account', label: 'Tài khoản & Bảo mật', icon: <Shield size={16} /> }
  ];

  return (
    <div
      className="animate-fade-in"
      style={{
        padding: '0 0.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        height: 'calc(100vh - 104px)',
        overflow: 'hidden'
      }}
    >
      
      {/* 1. Header chuẩn đồng bộ (Ghim cố định trên cùng) */}
      <div style={{ flexShrink: 0 }}>
        <PageHeader
        leftActions={
          <button
            onClick={() => navigate('/internal/employees')}
            className="btn btn-outline"
            style={{ padding: '6px 10px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
            title="Quay lại danh sách nhân sự"
          >
            <ArrowLeft size={16} />
          </button>
        }
        icon={<User size={20} />}
        title={employee.fullName}
        badge={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '6px', backgroundColor: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
              {employee.code}
            </span>
            <span
              className="badge"
              style={{
                fontSize: '0.72rem',
                padding: '2px 8px',
                backgroundColor: getEmployeeStatusMeta(employee.status).bg,
                color: getEmployeeStatusMeta(employee.status).color,
                border: `1px solid ${getEmployeeStatusMeta(employee.status).border}`
              }}
            >
              {getEmployeeStatusMeta(employee.status).label}
            </span>
          </div>
        }
        subtitle={`${employee.department?.name || 'Chưa xếp phòng ban'} • ${employee.position?.title || 'Chưa xếp chức danh'}`}
        actions={
          <>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate(`/internal/decisions/create?employeeId=${employee.id}`)}
              style={{ fontSize: '0.825rem', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '5px' }}
            >
              <FileSignature size={14} /> Lập quyết định
            </button>
            
            {!isEditMode ? (
              <button
                type="button"
                onClick={() => setIsEditMode(true)}
                className="btn btn-outline"
                style={{ padding: '6px 16px', fontSize: '0.825rem', borderColor: '#2563EB', color: '#2563EB', fontWeight: 600 }}
              >
                <Edit size={14} style={{ display: 'inline', marginRight: '5px' }} />
                Chỉnh sửa
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsEditMode(false)}
                  disabled={isSavingProfile}
                  className="btn btn-outline"
                  style={{ padding: '6px 14px', fontSize: '0.825rem' }}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSavingProfile}
                  className="btn btn-primary"
                  style={{ padding: '6px 20px', fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Save size={15} /> {isSavingProfile ? 'Đang lưu...' : 'Lưu'}
                </button>
              </>
            )}
          </>
        }
      />
      </div>

      {/* 2. Bố Cục 2 Cột: Cột Trái (Mục Lục Dọc ghim cố định) + Cột Phải (Cuộn riêng phần thông tin) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '250px 1fr',
          gap: '1.25rem',
          alignItems: 'stretch',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden'
        }}
      >
        
        {/* CỘT TRÁI: Vertical Anchor Sidebar (Ghim cố định) */}
        <div style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          padding: '8px',
          height: '100%',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
        }}>
          <div style={{ padding: '8px 12px', fontSize: '0.75rem', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Hồ sơ nhân sự
          </div>

          {navItems.map(item => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => scrollToSection(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: isActive ? '#EFF6FF' : 'transparent',
                  color: isActive ? '#2563EB' : '#475569',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '0.825rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease'
                }}
                onMouseOver={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = '#F8FAFC'; }}
                onMouseOut={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <span style={{ color: isActive ? '#2563EB' : '#64748B' }}>{item.icon}</span>
                <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* CỘT PHẢI: Collapsible Accordion Cards (Chỉ cuộn riêng khu vực này) */}
        <div
          style={{
            minWidth: 0,
            height: '100%',
            overflowY: 'auto',
            paddingRight: '6px',
            paddingBottom: '1.5rem'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          {/* CARD 1: TỔNG QUAN (Thông tin nhân thân cơ bản) */}
          <div id="section-overview" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('overview')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <User size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Tổng quan & Nhân thân</h3>
              </div>
              {openSections.overview ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.overview && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <FormField label="Họ và tên" value={employee.fullName} isEditMode={isEditMode} onChange={(v) => handleChange('fullName', v)} />
                <FormField label="Mã nhân sự" value={employee.code} disabled={true} isEditMode={isEditMode} onChange={(v) => handleChange('code', v)} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748B' }}>Tài khoản cổng ESS</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '28px' }}>
                    {employee.account ? (
                      <>
                        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0F172A', fontFamily: 'monospace' }}>
                          {employee.account.username}
                        </span>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: employee.account.isActive ? '#DCFCE7' : '#FEE2E2',
                            color: employee.account.isActive ? '#15803D' : '#B91C1C',
                            border: `1px solid ${employee.account.isActive ? '#BBF7D0' : '#FECACA'}`
                          }}
                        >
                          {employee.account.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                        <button
                          type="button"
                          onClick={() => scrollToSection('account')}
                          title="Đi đến quản lý tài khoản & đổi mật khẩu"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#2563EB',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                            padding: '0 2px'
                          }}
                        >
                          Quản lý
                        </button>
                      </>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.85rem', color: '#94A3B8' }}>Chưa cấp tài khoản</span>
                        <button
                          type="button"
                          onClick={() => scrollToSection('account')}
                          title="Đi đến phần cấp tài khoản"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#2563EB',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                            padding: 0
                          }}
                        >
                          (Cấp ngay)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <FormField 
                  label="Giới tính" 
                  value={employee.gender} 
                  type="select" 
                  options={[
                    { value: 'MALE', label: 'Nam' },
                    { value: 'FEMALE', label: 'Nữ' },
                    { value: 'OTHER', label: 'Khác' }
                  ]} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('gender', v)} 
                />
                <FormField label="Ngày sinh" value={employee.dateOfBirth} type="date" isEditMode={isEditMode} onChange={(v) => handleChange('dateOfBirth', v)} />
                <FormField label="Số CCCD / Hộ chiếu" value={employee.cccd} isEditMode={isEditMode} onChange={(v) => handleChange('cccd', v)} />
                <FormField label="Ngày cấp CCCD" value={employee.cccdIssueDate} type="date" isEditMode={isEditMode} onChange={(v) => handleChange('cccdIssueDate', v)} />
                <FormField label="Nơi cấp CCCD" value={employee.cccdIssuePlace} isEditMode={isEditMode} onChange={(v) => handleChange('cccdIssuePlace', v)} />
                <FormField label="Ngày hết hạn CCCD" value={employee.cccdExpiryDate} type="date" isEditMode={isEditMode} onChange={(v) => handleChange('cccdExpiryDate', v)} />
                <FormField label="Quốc tịch" value={employee.nationality || 'Việt Nam'} isEditMode={isEditMode} onChange={(v) => handleChange('nationality', v)} />
                <FormField label="Dân tộc" value={employee.ethnicity || 'Kinh'} isEditMode={isEditMode} onChange={(v) => handleChange('ethnicity', v)} />
                <FormField label="Tôn giáo" value={employee.religion || 'Không'} isEditMode={isEditMode} onChange={(v) => handleChange('religion', v)} />
                <FormField 
                  label="Tình trạng hôn nhân" 
                  value={employee.maritalStatus} 
                  type="select" 
                  options={[
                    { value: 'SINGLE', label: 'Độc thân' },
                    { value: 'MARRIED', label: 'Đã kết hôn' },
                    { value: 'DIVORCED', label: 'Ly hôn' }
                  ]} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('maritalStatus', v)} 
                />
              </div>
            )}
          </div>

          {/* CARD 2: LIÊN HỆ */}
          <div id="section-contact" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('contact')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Phone size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Thông tin liên hệ</h3>
              </div>
              {openSections.contact ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.contact && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <FormField label="Email doanh nghiệp" value={employee.email} isEditMode={isEditMode} onChange={(v) => handleChange('email', v)} />
                <FormField label="Email cá nhân" value={employee.personalEmail} isEditMode={isEditMode} onChange={(v) => handleChange('personalEmail', v)} />
                <FormField label="Số điện thoại di động" value={employee.phone} isEditMode={isEditMode} onChange={(v) => handleChange('phone', v)} />
                <FormField label="Người liên hệ khẩn cấp" value={employee.emergencyContactName} isEditMode={isEditMode} onChange={(v) => handleChange('emergencyContactName', v)} />
                <FormField label="SĐT khẩn cấp" value={employee.emergencyContactPhone} isEditMode={isEditMode} onChange={(v) => handleChange('emergencyContactPhone', v)} />
                <FormField label="Mối quan hệ người liên hệ" value={employee.emergencyContactRelation} isEditMode={isEditMode} onChange={(v) => handleChange('emergencyContactRelation', v)} />
              </div>
            )}
          </div>

          {/* CARD 3: PHÂN CÔNG CÔNG VIỆC */}
          <div id="section-work" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('work')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Briefcase size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Phân công công việc & Vị trí</h3>
              </div>
              {openSections.work ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.work && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <FormField 
                  label="Phòng ban" 
                  value={employee.departmentId} 
                  type="select" 
                  options={departments.map(d => ({ value: d.id, label: d.name }))} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('departmentId', v)} 
                />
                <FormField 
                  label="Vị trí / Chức danh" 
                  value={employee.positionId} 
                  type="select" 
                  options={positions} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('positionId', v)} 
                />
                <FormField 
                  label="Cấp bậc quản lý" 
                  value={employee.managementRole} 
                  type="select" 
                  options={[
                    { value: 'BOD', label: 'Ban Tổng Giám Đốc' },
                    { value: 'DIRECTOR', label: 'Giám đốc Khối' },
                    { value: 'DEPUTY_DIRECTOR', label: 'Phó Giám đốc Khối' },
                    { value: 'MANAGER', label: 'Trưởng phòng' },
                    { value: 'DEPUTY_MANAGER', label: 'Phó Trưởng phòng' },
                    { value: 'TEAM_LEAD', label: 'Trưởng nhóm (Lead)' },
                    { value: 'STAFF', label: 'Nhân viên' }
                  ]} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('managementRole', v)} 
                />
                <FormField 
                  label="Quản lý trực tiếp" 
                  value={employee.managerId} 
                  type="select" 
                  options={allEmployees.filter(e => e.id !== employee.id).map(e => ({ value: e.id, label: `${e.fullName} (${e.code})` }))} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('managerId', v)} 
                />
                <FormField 
                  label="Trạng thái làm việc" 
                  value={employee.status} 
                  type="select" 
                  options={[
                    { value: 'ACTIVE', label: 'Chính thức' },
                    { value: 'PROBATION', label: 'Thử việc' },
                    { value: 'INTERNSHIP', label: 'Thực tập' },
                    { value: 'ONBOARDING', label: 'Đang hội nhập' },
                    { value: 'MATERNITY_LEAVE', label: 'Nghỉ thai sản' },
                    { value: 'UNPAID_LEAVE', label: 'Nghỉ không lương' },
                    { value: 'SUSPENDED', label: 'Tạm hoãn HĐLĐ' },
                    { value: 'RESIGNED', label: 'Đã thôi việc' }
                  ]} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('status', v)} 
                />
                <FormField 
                  label="Hình thức nhân sự" 
                  value={employee.employmentType || 'FULL_TIME'} 
                  type="select" 
                  options={[
                    { value: 'FULL_TIME', label: 'Toàn thời gian (Full-time)' },
                    { value: 'PART_TIME', label: 'Bán thời gian (Part-time)' },
                    { value: 'INTERNSHIP', label: 'Thực tập sinh' },
                    { value: 'CONTRACT', label: 'Hợp đồng dự án' }
                  ]} 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('employmentType', v)} 
                />
                <FormField label="Ngày gia nhập công ty" value={employee.joinDate} type="date" isEditMode={isEditMode} onChange={(v) => handleChange('joinDate', v)} />
                <FormField label="Ngày tiếp nhận chính thức" value={employee.officialJoinDate} type="date" isEditMode={isEditMode} onChange={(v) => handleChange('officialJoinDate', v)} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Thâm niên công tác</span>
                  <span style={{ fontSize: '0.88rem', color: '#2563EB', fontWeight: 700 }}>{calculateSeniority(employee.joinDate)}</span>
                </div>
                <FormField label="Địa điểm làm việc" value={employee.workLocation || 'Trụ sở chính'} isEditMode={isEditMode} onChange={(v) => handleChange('workLocation', v)} />
              </div>
            )}
          </div>

          {/* CARD 4: CƯ TRÚ */}
          <div id="section-residence" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('residence')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <MapPin size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Cư trú & Hộ khẩu</h3>
              </div>
              {openSections.residence ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.residence && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <FormField label="Địa chỉ thường trú (Hộ khẩu)" value={employee.permanentAddress} isEditMode={isEditMode} onChange={(v) => handleChange('permanentAddress', v)} />
                <FormField
                  label="Địa chỉ tạm trú / Hiện tại"
                  value={employee.temporaryAddress || employee.currentAddress}
                  isEditMode={isEditMode}
                  onChange={(v) => setEmployee({ ...employee, temporaryAddress: v, currentAddress: v })}
                />
                <FormField label="Quê quán" value={employee.hometown} isEditMode={isEditMode} onChange={(v) => handleChange('hometown', v)} />
                <FormField label="Nơi sinh" value={employee.birthPlace} isEditMode={isEditMode} onChange={(v) => handleChange('birthPlace', v)} />
              </div>
            )}
          </div>

          {/* CARD 5: NGÂN HÀNG, THUẾ & BHXH */}
          <div id="section-finance" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('finance')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CreditCard size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Ngân hàng, thuế & BHXH</h3>
              </div>
              {openSections.finance ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.finance && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <FormField label="Số tài khoản ngân hàng" value={employee.bankAccount} isEditMode={isEditMode} onChange={(v) => handleChange('bankAccount', v)} />
                <FormField label="Tên ngân hàng" value={employee.bankName} isEditMode={isEditMode} onChange={(v) => handleChange('bankName', v)} />
                <FormField label="Chi nhánh ngân hàng" value={employee.bankBranch} isEditMode={isEditMode} onChange={(v) => handleChange('bankBranch', v)} />
                <FormField label="Chủ tài khoản" value={employee.bankAccountHolder || employee.fullName} isEditMode={isEditMode} onChange={(v) => handleChange('bankAccountHolder', v)} />
                <FormField label="Mã số thuế cá nhân" value={employee.taxCode} isEditMode={isEditMode} onChange={(v) => handleChange('taxCode', v)} />
                <FormField label="Số sổ BHXH" value={employee.socialInsurance} isEditMode={isEditMode} onChange={(v) => handleChange('socialInsurance', v)} />
                <FormField label="Mã thẻ BHYT" value={employee.healthInsurance} isEditMode={isEditMode} onChange={(v) => handleChange('healthInsurance', v)} />
              </div>
            )}
          </div>

          {/* CARD 6: NGƯỜI THÂN & NGƯỜI PHỤ THUỘC */}
          <div id="section-relatives" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('relatives')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Users size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Người thân & Người phụ thuộc</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); resetRelativeForm(); setShowAddRelativeModal(true); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '0.78rem', height: '28px', color: '#2563EB', borderColor: '#BFDBFE' }}
                >
                  <Plus size={13} /> Thêm người thân
                </button>
                {openSections.relatives ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
              </div>
            </div>

            {openSections.relatives && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                {employee.relatives && employee.relatives.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
                    {employee.relatives.map(rel => (
                      <div key={rel.id} style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px', backgroundColor: '#F8FAFC', position: 'relative' }}>
                        <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem' }}>{rel.fullName}</div>
                        <div style={{ fontSize: '0.78rem', color: '#2563EB', fontWeight: 600, marginTop: '2px' }}>Quan hệ: {rel.relation}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '4px' }}>
                          Ngày sinh: {rel.dateOfBirth ? new Date(rel.dateOfBirth).toLocaleDateString('vi-VN') : '—'}
                        </div>
                        {(rel.cccd || rel.taxCode) && (
                          <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '2px' }}>
                            {rel.cccd ? `CCCD: ${rel.cccd}` : ''}{rel.cccd && rel.taxCode ? ' • ' : ''}{rel.taxCode ? `MST: ${rel.taxCode}` : ''}
                          </div>
                        )}
                        {rel.proofDocument && (
                          <div style={{ fontSize: '0.73rem', color: '#64748B', marginTop: '2px' }}>
                            Hồ sơ: {rel.proofDocument}
                          </div>
                        )}
                        {rel.isDependent && (
                          <span className="badge" style={{ marginTop: '6px', backgroundColor: '#DCFCE7', color: '#166534', border: '1px solid #BBF7D0', fontSize: '0.7rem' }}>
                            Giảm trừ gia cảnh
                          </span>
                        )}
                        <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => openEditRelative(rel)}
                            style={{ background: 'none', border: 'none', color: '#2563EB', cursor: 'pointer', padding: '4px' }}
                            title="Sửa người thân"
                          >
                            <Edit size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRelative(rel.id)}
                            style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '4px' }}
                            title="Xóa"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>
                    Chưa có thông tin người thân hoặc người phụ thuộc.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CARD 7: ĐÀO TẠO (MÔ PHỎNG CHÍNH XÁC GIAO DIỆN MẪU CỦA USER) */}
          <div id="section-training" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('training')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <GraduationCap size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Đào tạo</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setIsAddingTraining(true); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 12px', fontSize: '0.78rem', height: '28px', color: '#2563EB', borderColor: '#BFDBFE', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Plus size={14} /> Thêm khóa
                </button>
                {openSections.training ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
              </div>
            </div>

            {openSections.training && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                {/* Form Thêm mới Khóa Đào tạo khi ấn nút "+ Thêm khóa" */}
                {isAddingTraining && (
                  <div style={{ border: '2px dashed #93C5FD', borderRadius: '10px', padding: '1.25rem', backgroundColor: '#F8FAFC', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1E40AF' }}>Khởi tạo khóa đào tạo mới</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Tên khóa đào tạo *</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="VD: Khóa đào tạo nghiệp vụ nhân sự..."
                          value={newTrainingForm.courseName}
                          onChange={(e) => setNewTrainingForm({ ...newTrainingForm, courseName: e.target.value })}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Quyết định liên quan</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="VD: 23523 hoặc QĐ-2026/001"
                          value={newTrainingForm.decisionNumber}
                          onChange={(e) => setNewTrainingForm({ ...newTrainingForm, decisionNumber: e.target.value })}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Ngày bắt đầu</label>
                        <DateInput
                          className="form-input"
                          value={newTrainingForm.startDate}
                          onChange={(e) => setNewTrainingForm({ ...newTrainingForm, startDate: e.target.value })}
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>Ngày kết thúc</label>
                        <DateInput
                          className="form-input"
                          value={newTrainingForm.endDate}
                          onChange={(e) => setNewTrainingForm({ ...newTrainingForm, endDate: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                      <button type="button" onClick={() => setIsAddingTraining(false)} className="btn btn-outline" style={{ fontSize: '0.8rem', padding: '4px 12px' }}>
                        Hủy
                      </button>
                      <button type="button" onClick={handleSaveTraining} className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '4px 16px' }}>
                        Lưu khóa học
                      </button>
                    </div>
                  </div>
                )}

                {/* Danh sách các Thẻ Khóa đào tạo đã học (Giống ảnh mẫu 100%) */}
                {trainings.map(t => (
                  <div 
                    key={t.id} 
                    style={{ 
                      border: '1px solid #E2E8F0', 
                      borderRadius: '10px', 
                      padding: '1.25rem', 
                      backgroundColor: '#FFFFFF', 
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    {/* Header Thẻ con: Tên khóa học + Thùng rác xóa */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.925rem', color: '#0F172A' }}>
                        {t.courseName}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTraining(t.id)}
                        style={{ border: 'none', background: 'transparent', color: '#EF4444', cursor: 'pointer', padding: '2px' }}
                        title="Xóa khóa đào tạo này"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {/* Dòng 1: Tên khóa */}
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '3px' }}>Tên khóa</div>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={t.courseName} 
                        readOnly 
                        style={{ backgroundColor: '#F8FAFC', fontWeight: 600, color: '#1E293B' }} 
                      />
                    </div>

                    {/* Dòng 2: Ngày bắt đầu - Ngày kết thúc */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '3px' }}>Ngày bắt đầu</div>
                        <div style={{ padding: '6px 10px', backgroundColor: '#F8FAFC', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }}>
                          {formatDate(t.startDate)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '3px' }}>Ngày kết thúc</div>
                        <div style={{ padding: '6px 10px', backgroundColor: '#F8FAFC', borderRadius: '6px', border: '1px solid #E2E8F0', fontSize: '0.85rem' }}>
                          {formatDate(t.endDate)}
                        </div>
                      </div>
                    </div>

                    {/* Dòng 3: Quyết định liên quan */}
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '3px' }}>Quyết định liên quan</div>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={t.decisionNumber} 
                        readOnly 
                        style={{ backgroundColor: '#F8FAFC', color: '#2563EB', fontWeight: 600 }} 
                      />
                    </div>

                    {/* Dòng 4: Tài liệu đính kèm (hộp nét đứt giống hệt ảnh) */}
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '4px' }}>Tài liệu đính kèm</div>
                      <div style={{
                        border: '2px dashed #E2E8F0',
                        borderRadius: '8px',
                        padding: '1.25rem',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        backgroundColor: '#F8FAFC'
                      }}>
                        <div style={{
                          padding: '8px',
                          borderRadius: '8px',
                          backgroundColor: '#EFF6FF',
                          color: '#2563EB',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          <FileText size={20} />
                        </div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>{t.fileName || 'sample-document.docx'}</span>
                      </div>
                    </div>

                    {/* Dòng 5: Kết quả / Ghi chú */}
                    <div>
                      <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '3px' }}>Kết quả / Ghi chú</div>
                      <input 
                        type="text" 
                        className="form-input" 
                        value={t.result} 
                        readOnly 
                        style={{ backgroundColor: '#F8FAFC', color: '#166534', fontWeight: 700 }} 
                      />
                    </div>
                  </div>
                ))}

              </div>
            )}
          </div>

          {/* CARD 8: BẰNG CẤP */}
          <div id="section-degrees" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('degrees')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Award size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Bằng cấp học vấn</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowAddDegreeModal(true); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '0.78rem', height: '28px', color: '#2563EB', borderColor: '#BFDBFE' }}
                >
                  <Plus size={13} /> Thêm bằng cấp
                </button>
                {openSections.degrees ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
              </div>
            </div>

            {openSections.degrees && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ maxWidth: '340px' }}>
                  <FormField
                    label="Trình độ học vấn cao nhất"
                    value={employee.highestEducation}
                    placeholder="VD: Đại học, Thạc sĩ, Cao đẳng..."
                    isEditMode={isEditMode}
                    onChange={(v) => handleChange('highestEducation', v)}
                  />
                </div>
                {employee.degrees && employee.degrees.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {employee.degrees.map(d => (
                      <div key={d.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem' }}>{d.degreeName} - {d.major}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748B' }}>Cơ sở: {d.institution} (Năm tốt nghiệp: {d.gradYear || '—'}) | Xếp loại: <strong>{d.classification}</strong></div>
                        </div>
                        <button onClick={() => handleDeleteDegree(d.id)} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>Chưa có dữ liệu bằng cấp.</div>
                )}
              </div>
            )}
          </div>

          {/* CARD 9: CHỨNG CHỈ */}
          <div id="section-certificates" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('certificates')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileCheck size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Chứng chỉ chuyên môn</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowAddCertModal(true); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '0.78rem', height: '28px', color: '#2563EB', borderColor: '#BFDBFE' }}
                >
                  <Plus size={13} /> Thêm chứng chỉ
                </button>
                {openSections.certificates ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
              </div>
            </div>

            {openSections.certificates && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                {employee.certificates && employee.certificates.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {employee.certificates.map(c => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem' }}>{c.name}</div>
                          <div style={{ fontSize: '0.78rem', color: '#64748B' }}>Đơn vị cấp: {c.issuedBy} | Ngày cấp: {c.issueDate ? new Date(c.issueDate).toLocaleDateString('vi-VN') : '—'}</div>
                        </div>
                        <button onClick={() => handleDeleteCert(c.id)} style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer' }}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>Chưa có chứng chỉ.</div>
                )}
              </div>
            )}
          </div>

          {/* CARD 10: KINH NGHIỆM LÀM VIỆC */}
          <div id="section-experience" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('experience')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Building2 size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Kinh nghiệm làm việc trước đây</h3>
              </div>
              {openSections.experience ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.experience && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                <FormField 
                  label="Tóm tắt quá trình công tác & Kinh nghiệm tích lũy" 
                  value={employee.workExperience} 
                  type="textarea" 
                  rows={4} 
                  placeholder="Mô tả các công ty, chức vụ và dự án đã từng làm việc trước khi gia nhập doanh nghiệp..." 
                  isEditMode={isEditMode} 
                  onChange={(v) => handleChange('workExperience', v)} 
                />
              </div>
            )}
          </div>

          {/* CARD 11: HỢP ĐỒNG & LƯƠNG */}
          <div id="section-contracts" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('contracts')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileText size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Hợp đồng lao động & Lương</h3>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowSalary(prev => !prev); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '0.76rem', height: '28px', color: showSalary ? '#047857' : '#64748B', borderColor: '#CBD5E1', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  title="Ẩn/Hiện mức lương bảo mật theo Nghị định 13/2023/NĐ-CP"
                >
                  {showSalary ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showSalary ? 'Ẩn lương' : 'Hiện lương'}
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowAddContractModal(true); }}
                  className="btn btn-outline"
                  style={{ padding: '4px 10px', fontSize: '0.78rem', height: '28px', color: '#2563EB', borderColor: '#BFDBFE' }}
                >
                  <Plus size={13} /> Thêm hợp đồng
                </button>
                {openSections.contracts ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
              </div>
            </div>

            {openSections.contracts && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                {employee.contracts && employee.contracts.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {employee.contracts.map(c => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem' }}>
                            {c.contractNumber} - {getContractTypeName(c.contractType)}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>
                            Thời hạn: {c.startDate ? new Date(c.startDate).toLocaleDateString('vi-VN') : '—'} ➔ {c.endDate ? new Date(c.endDate).toLocaleDateString('vi-VN') : 'Vô thời hạn'}
                          </div>
                          <div style={{ fontSize: '0.82rem', color: '#047857', fontWeight: 700, marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>Lương cơ bản: {showSalary ? `${Number(c.baseSalary || 0).toLocaleString('vi-VN')} VNĐ/tháng` : '••••••••• VNĐ/tháng'}</span>
                            <button
                              type="button"
                              onClick={() => setShowSalary(prev => !prev)}
                              style={{ background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', padding: '0 2px', display: 'inline-flex', alignItems: 'center' }}
                              title={showSalary ? 'Ẩn mức lương' : 'Hiển thị mức lương'}
                            >
                              {showSalary ? <EyeOff size={13} /> : <Eye size={13} />}
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {getContractStatusBadge(c.status, c.endDate)}
                          <button
                            type="button"
                            onClick={() => navigate(`/internal/contracts/${employee.id}`)}
                            className="btn btn-outline"
                            style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                          >
                            Chi tiết HĐ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>Chưa có hợp đồng nào.</div>
                )}
              </div>
            )}
          </div>

          {/* CARD 12: TÀI SẢN BÀN GIAO */}
          <div id="section-assets" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('assets')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Laptop size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Tài sản & Thiết bị bàn giao</h3>
              </div>
              {openSections.assets ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.assets && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                {employee.assetAssignments && employee.assetAssignments.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {employee.assetAssignments.map(as => {
                      const statusMeta = getAssetAssignmentStatusMeta(as);
                      return (
                        <div key={as.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem' }}>{as.asset?.name || 'Thiết bị'} ({as.asset?.code || '—'})</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                              Ngày bàn giao: {as.assignedDate ? new Date(as.assignedDate).toLocaleDateString('vi-VN') : '—'}
                              {as.returnedDate ? ` • Ngày thu hồi: ${new Date(as.returnedDate).toLocaleDateString('vi-VN')}` : ''}
                            </div>
                          </div>
                          <span className="badge" style={{ backgroundColor: statusMeta.bg, color: statusMeta.color, border: `1px solid ${statusMeta.border}`, fontSize: '0.75rem' }}>
                            {statusMeta.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>Chưa bàn giao tài sản thiết bị nào.</div>
                )}
              </div>
            )}
          </div>

          {/* CARD 13: QUÁ TRÌNH CÔNG TÁC & QUYẾT ĐỊNH */}
          <div id="section-decisions" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('decisions')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileSignature size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Quá trình công tác nội bộ & Quyết định</h3>
              </div>
              {openSections.decisions ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.decisions && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9' }}>
                {employee.decisions && employee.decisions.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {employee.decisions.map(dec => (
                      <div key={dec.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                        <div>
                          <span style={{ fontWeight: 700, color: '#2563EB' }}>{dec.decisionNumber}</span> - <span style={{ fontWeight: 600 }}>{dec.title}</span>
                          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                            Hiệu lực: {dec.effectiveDate ? new Date(dec.effectiveDate).toLocaleDateString('vi-VN') : '—'} | Cấp ký: {dec.signBy || 'Ban Giám Đốc'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate(`/internal/decisions/${dec.id}`)}
                          className="btn btn-outline"
                          style={{ fontSize: '0.75rem', padding: '3px 8px' }}
                        >
                          Xem văn bản
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', color: '#94A3B8', fontSize: '0.85rem', padding: '1rem' }}>Chưa có quyết định nhân sự nào.</div>
                )}
              </div>
            )}
          </div>

          {/* CARD 14: HỒ SƠ ĐÍNH KÈM */}
          <div id="section-attachments" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('attachments')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Paperclip size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Hồ sơ & Tài liệu đính kèm</h3>
              </div>
              {openSections.attachments ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.attachments && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {parseAttachedFiles(employee.attachedFiles).length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {parseAttachedFiles(employee.attachedFiles).map((att) => (
                      <div key={att.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF', gap: '12px' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.88rem', wordBreak: 'break-word' }}>{att.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                            Loại: <strong style={{ color: '#2563EB' }}>{att.category}</strong>
                            {att.uploadedAt ? ` • Tải lên: ${new Date(att.uploadedAt).toLocaleDateString('vi-VN')}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => setPreviewAttachment(att)}
                            className="btn btn-outline"
                            style={{ fontSize: '0.75rem', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Eye size={13} /> Xem
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttachment(att.id)}
                            style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '4px' }}
                            title="Xóa tài liệu"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{
                  border: '2px dashed #CBD5E1',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  backgroundColor: '#F8FAFC'
                }}>
                  <FolderOpen size={26} color="#64748B" />
                  <span style={{ fontSize: '0.84rem', color: '#64748B', textAlign: 'center' }}>
                    Các tài liệu bản sao CCCD, SYLL, Giấy khám sức khỏe, Bản sao bằng cấp (Ảnh / PDF / Word ≤ 10MB)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <select
                      className="form-select"
                      value={attachmentCategory}
                      onChange={(e) => setAttachmentCategory(e.target.value)}
                      style={{ fontSize: '0.8rem', padding: '4px 10px', height: '34px', width: 'auto' }}
                    >
                      <option value="CCCD / Hộ chiếu">CCCD / Hộ chiếu</option>
                      <option value="Sơ yếu lý lịch (SYLL)">Sơ yếu lý lịch (SYLL)</option>
                      <option value="Giấy khám sức khỏe">Giấy khám sức khỏe</option>
                      <option value="Bản sao bằng cấp">Bản sao bằng cấp</option>
                      <option value="Tài liệu khác">Tài liệu khác</option>
                    </select>
                    <label className="btn btn-outline" style={{ fontSize: '0.8rem', padding: '5px 14px', height: '34px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                      <Upload size={14} /> Tải lên tài liệu
                      <input type="file" accept="image/*,application/pdf,.doc,.docx" style={{ display: 'none' }} onChange={handleUploadAttachment} />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* CARD 15: TÀI KHOẢN & BẢO MẬT (CỔNG ESS) */}
          <div id="section-account" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
            <div 
              onClick={() => toggleSection('account')}
              style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', backgroundColor: '#FFFFFF' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Shield size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>Tài khoản Cổng ESS &amp; Bảo mật</h3>
              </div>
              {openSections.account ? <ChevronUp size={18} color="#64748B" /> : <ChevronDown size={18} color="#64748B" />}
            </div>

            {openSections.account && (
              <div style={{ padding: '1.25rem', borderTop: '1px solid #F1F5F9', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <span style={{ fontSize: '0.825rem', color: '#64748B' }}>
                      Cấp tài khoản, cấp lại mật khẩu tạm thời, khóa/mở khóa quyền đăng nhập và theo dõi lịch sử bảo mật của nhân sự trên Cổng thông tin nhân viên (ESS).
                    </span>
                  </div>
                </div>

                {!employee.account ? (
                  <div style={{
                    padding: '2rem 1.5rem',
                    textAlign: 'center',
                    backgroundColor: '#F8FAFC',
                    borderRadius: '0.75rem',
                    border: '1px dashed #CBD5E1',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.75rem'
                  }}>
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      backgroundColor: '#EFF6FF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#2563EB'
                    }}>
                      <UserPlus size={24} />
                    </div>
                    <div>
                      <h4 style={{ margin: '0 0 0.25rem 0', fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>
                        Nhân sự này chưa có tài khoản Cổng ESS
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748B', maxWidth: '480px' }}>
                        Tài khoản Cổng ESS cho phép nhân sự tự tra cứu phiếu lương, nộp đơn nghỉ phép, xin làm ngoài giờ và cập nhật hồ sơ cá nhân.
                      </p>
                      <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: '#475569' }}>
                        Tên đăng nhập mặc định: <strong style={{ fontFamily: 'monospace', color: '#2563EB' }}>{employee.code?.toLowerCase()}</strong> • Mật khẩu mặc định: <strong style={{ fontFamily: 'monospace' }}>123456</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={creatingAccount}
                      onClick={handleCreateAccount}
                      className="btn btn-primary"
                      style={{
                        marginTop: '0.5rem',
                        padding: '8px 18px',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <UserPlus size={16} />
                      {creatingAccount ? 'Đang cấp tài khoản...' : 'Cấp tài khoản Cổng ESS ngay'}
                    </button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                      {/* Thẻ thông tin tài khoản + Khóa/Mở khóa */}
                      <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '0.75rem', padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.5rem' }}>
                          Thông tin tài khoản
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                          <span style={{ color: '#64748B' }}>Tên đăng nhập:</span>
                          <strong style={{ fontFamily: 'monospace', color: '#0F172A' }}>{employee.account.username}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                          <span style={{ color: '#64748B' }}>Vai trò cổng:</span>
                          <span style={{ backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: '1px 8px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700 }}>
                            {employee.account.role?.name || 'EMPLOYEE'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                          <span style={{ color: '#64748B' }}>Trạng thái:</span>
                          <span style={{
                            padding: '2px 10px',
                            borderRadius: '999px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            backgroundColor: employee.account.isActive ? '#DCFCE7' : '#FEE2E2',
                            color: employee.account.isActive ? '#15803D' : '#B91C1C'
                          }}>
                            {employee.account.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                          </span>
                        </div>
                        <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                          <button
                            type="button"
                            disabled={togglingAccount}
                            onClick={async () => {
                              const nextActive = !employee.account.isActive;
                              setTogglingAccount(true);
                              try {
                                const res = await axios.patch(`/api/employees/${id}/account/status`, { isActive: nextActive });
                                toast.success(res.data?.message || 'Đã cập nhật trạng thái tài khoản!');
                                await fetchData();
                                const logsRes = await axios.get(`/api/employees/${id}/account/logs`);
                                setAccountLogs(logsRes.data?.logs || []);
                              } catch (err) {
                                toast.error(err.response?.data?.error || 'Lỗi khi cập nhật trạng thái');
                              } finally {
                                setTogglingAccount(false);
                              }
                            }}
                            className="btn btn-outline"
                            style={{
                              width: '100%',
                              justifyContent: 'center',
                              gap: '0.4rem',
                              borderColor: employee.account.isActive ? '#FECACA' : '#BBF7D0',
                              color: employee.account.isActive ? '#DC2626' : '#059669',
                              backgroundColor: '#FFFFFF'
                            }}
                          >
                            {employee.account.isActive ? <Lock size={15} /> : <Unlock size={15} />}
                            {togglingAccount
                              ? 'Đang xử lý...'
                              : employee.account.isActive ? 'Khóa tài khoản ESS' : 'Mở khóa tài khoản ESS'}
                          </button>
                        </div>
                      </div>

                      {/* Thẻ Đặt lại / Cấp lại mật khẩu */}
                      <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '0.75rem', padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0F172A', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <KeyRound size={16} color="#7C3AED" /> Cấp lại / Đặt lại mật khẩu
                        </div>
                        <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748B', lineHeight: 1.45 }}>
                          Mật khẩu được mã hóa an toàn (bcrypt). Khi nhân viên quên mật khẩu hoặc cần đổi lại, Quản trị viên có thể nhập mật khẩu mới (tối thiểu 6 ký tự) hoặc để trống để đặt về mặc định <strong>123456</strong>.
                        </p>
                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <div style={{ position: 'relative', flex: 1 }}>
                            <input
                              type={showResetPwd ? 'text' : 'password'}
                              className="form-input"
                              placeholder="Nhập mật khẩu mới hoặc để trống (123456)..."
                              value={newResetPassword}
                              onChange={(e) => setNewResetPassword(e.target.value)}
                              style={{ width: '100%', paddingRight: '2.2rem', height: '38px', fontSize: '0.84rem' }}
                            />
                            <button
                              type="button"
                              onClick={() => setShowResetPwd((p) => !p)}
                              style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                            >
                              {showResetPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ height: '38px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                            onClick={() => {
                              const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
                              let gen = 'LLA@';
                              for (let k = 0; k < 6; k++) gen += chars[Math.floor(Math.random() * chars.length)];
                              setNewResetPassword(gen);
                              setShowResetPwd(true);
                            }}
                          >
                            Tạo ngẫu nhiên
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={resettingPwd}
                          onClick={async () => {
                            const pwdToSet = newResetPassword.trim() || '123456';
                            if (pwdToSet.length < 6) {
                              return toast.error('Mật khẩu mới phải có tối thiểu 6 ký tự');
                            }
                            setResettingPwd(true);
                            try {
                              await axios.post(`/api/employees/${id}/account/reset-password`, { newPassword: pwdToSet });
                              setLastIssuedPassword(pwdToSet);
                              setNewResetPassword('');
                              toast.success('Đã đặt lại mật khẩu thành công!');
                              const logsRes = await axios.get(`/api/employees/${id}/account/logs`);
                              setAccountLogs(logsRes.data?.logs || []);
                            } catch (err) {
                              toast.error(err.response?.data?.error || 'Lỗi khi đặt lại mật khẩu');
                            } finally {
                              setResettingPwd(false);
                            }
                          }}
                          className="btn btn-primary"
                          style={{ height: '38px', justifyContent: 'center', gap: '0.4rem', backgroundColor: '#7C3AED', borderColor: '#7C3AED' }}
                        >
                          <KeyRound size={15} />
                          {resettingPwd ? 'Đang cập nhật...' : 'Xác nhận đặt lại mật khẩu'}
                        </button>

                        {lastIssuedPassword && (
                          <div style={{
                            backgroundColor: '#ECFDF5',
                            border: '1px solid #A7F3D0',
                            borderRadius: '0.65rem',
                            padding: '0.6rem 0.85rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                            flexWrap: 'wrap'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#065F46' }}>
                              <span>Mật khẩu tạm vừa cấp:</span>
                              <span style={{
                                fontFamily: 'monospace',
                                fontSize: '0.92rem',
                                fontWeight: 700,
                                letterSpacing: showIssuedPassword ? '0.5px' : '2px',
                                color: '#065F46',
                                backgroundColor: '#D1FAE5',
                                padding: '2px 8px',
                                borderRadius: '4px'
                              }}>
                                {showIssuedPassword ? lastIssuedPassword : '•'.repeat(Math.max(lastIssuedPassword.length, 6))}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {/* Nút Ẩn / Hiện mật khẩu */}
                              <button
                                type="button"
                                onClick={() => setShowIssuedPassword(prev => !prev)}
                                title={showIssuedPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '6px',
                                  border: '1px solid #A7F3D0',
                                  backgroundColor: '#FFFFFF',
                                  color: '#047857',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {showIssuedPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>

                              {/* Nút Copy chỉ có icon */}
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(lastIssuedPassword);
                                  setCopiedIssuedPassword(true);
                                  toast.success('Đã sao chép mật khẩu tạm!');
                                  setTimeout(() => setCopiedIssuedPassword(false), 2000);
                                }}
                                title="Sao chép mật khẩu"
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  borderRadius: '6px',
                                  border: '1px solid #A7F3D0',
                                  backgroundColor: copiedIssuedPassword ? '#D1FAE5' : '#FFFFFF',
                                  color: copiedIssuedPassword ? '#059669' : '#047857',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                {copiedIssuedPassword ? <Check size={15} color="#059669" /> : <Copy size={15} />}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Lịch sử hoạt động tài khoản (AuditLog) - Thu gọn / Mở rộng */}
                    <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '0.75rem', overflow: 'hidden' }}>
                      <div 
                        onClick={() => setOpenAccountLogs(prev => !prev)}
                        style={{
                          padding: '0.85rem 1.1rem',
                          borderBottom: openAccountLogs ? '1px solid #E2E8F0' : 'none',
                          backgroundColor: '#F8FAFC',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          cursor: 'pointer',
                          userSelect: 'none'
                        }}
                      >
                        <strong style={{ fontSize: '0.88rem', color: '#0F172A', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <History size={16} color="#2563EB" /> Lịch sử bảo mật &amp; đăng nhập gần đây
                          {accountLogs.length > 0 && (
                            <span style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              backgroundColor: '#EFF6FF',
                              color: '#1D4ED8',
                              padding: '1px 8px',
                              borderRadius: '999px',
                              border: '1px solid #BFDBFE'
                            }}>
                              {accountLogs.length}
                            </span>
                          )}
                        </strong>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              setLoadingLogs(true);
                              try {
                                const logsRes = await axios.get(`/api/employees/${id}/account/logs`);
                                setAccountLogs(logsRes.data?.logs || []);
                              } catch {
                                toast.error('Không tải được lịch sử');
                              } finally {
                                setLoadingLogs(false);
                              }
                            }}
                            className="btn btn-outline"
                            style={{ height: '28px', padding: '0 0.65rem', fontSize: '0.75rem', backgroundColor: '#FFFFFF' }}
                          >
                            {loadingLogs ? 'Đang tải...' : 'Làm mới'}
                          </button>

                          <div style={{ display: 'flex', alignItems: 'center', color: '#64748B' }}>
                            {openAccountLogs ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                          </div>
                        </div>
                      </div>

                      {openAccountLogs && (
                        <div>
                          {accountLogs.length === 0 ? (
                            <div style={{ padding: '1.5rem', textAlign: 'center', fontSize: '0.82rem', color: '#64748B' }}>
                              Chưa có bản ghi nhật ký bảo mật nào (hoặc bấm "Làm mới" để tải).
                            </div>
                          ) : (
                            <div className="table-responsive" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                <thead style={{ position: 'sticky', top: 0, zIndex: 1 }}>
                                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
                                    <th style={{ padding: '0.6rem 1rem', textAlign: 'left' }}>Thời gian</th>
                                    <th style={{ padding: '0.6rem 0.9rem', textAlign: 'left' }}>Hành động</th>
                                    <th style={{ padding: '0.6rem 1rem', textAlign: 'left' }}>Chi tiết</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {accountLogs.map((log) => (
                                    <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                      <td style={{ padding: '0.6rem 1rem', color: '#475569', whiteSpace: 'nowrap' }}>
                                        {new Date(log.createdAt).toLocaleString('vi-VN')}
                                      </td>
                                      <td style={{ padding: '0.6rem 0.9rem', fontWeight: 700, color: '#1D4ED8', whiteSpace: 'nowrap' }}>
                                        {log.action}
                                      </td>
                                      <td style={{ padding: '0.6rem 1rem', color: '#334155' }}>
                                        {log.details || '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          </div>
        </div>

      </div>

      {/* MODAL THÊM HỢP ĐỒNG */}
      {showAddContractModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.7)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', width: '640px', maxWidth: '95vw', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Thêm Hợp Đồng Lao Động Mới</h3>
              <button onClick={() => setShowAddContractModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateContract} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Số hợp đồng *</label>
                <input type="text" className="form-input" required value={newContractForm.contractNumber} onChange={(e) => setNewContractForm({ ...newContractForm, contractNumber: e.target.value })} placeholder="VD: HĐLĐ-2026/001/LLA" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Loại hợp đồng *</label>
                  <select className="form-select" value={newContractForm.contractType} onChange={(e) => setNewContractForm({ ...newContractForm, contractType: e.target.value })}>
                    <option value="PROBATION">Thử việc</option>
                    <option value="OFFICIAL_1Y">Chính thức (1 năm)</option>
                    <option value="INDEFINITE">Không xác định thời hạn</option>
                    <option value="INTERNSHIP">Thực tập sinh</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Lương cơ bản (VNĐ) *</label>
                  <input type="number" className="form-input" required value={newContractForm.baseSalary} onChange={(e) => setNewContractForm({ ...newContractForm, baseSalary: e.target.value })} placeholder="VD: 15000000" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Ngày bắt đầu *</label>
                  <DateInput className="form-input" required value={newContractForm.startDate} onChange={(e) => setNewContractForm({ ...newContractForm, startDate: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Ngày kết thúc</label>
                  <DateInput className="form-input" value={newContractForm.endDate} onChange={(e) => setNewContractForm({ ...newContractForm, endDate: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowAddContractModal(false)} className="btn btn-outline">Hủy</button>
                <button type="submit" disabled={isSubmittingContract} className="btn btn-primary">Tạo hợp đồng</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL THÊM / SỬA NGƯỜI THÂN */}
      {showAddRelativeModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.7)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', width: '540px', maxWidth: '95vw', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
                {editingRelativeId ? 'Cập nhật Người Thân / Người Phụ Thuộc' : 'Thêm Người Thân / Người Phụ Thuộc'}
              </h3>
              <button onClick={() => { setShowAddRelativeModal(false); resetRelativeForm(); }} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddRelative} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Họ và tên *</label>
                  <input type="text" className="form-input" required value={relativeForm.fullName} onChange={(e) => setRelativeForm({ ...relativeForm, fullName: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Mối quan hệ *</label>
                  <select className="form-select" value={relativeForm.relation} onChange={(e) => setRelativeForm({ ...relativeForm, relation: e.target.value })}>
                    <option value="Con">Con</option>
                    <option value="Vợ/Chồng">Vợ/Chồng</option>
                    <option value="Bố/Mẹ">Bố/Mẹ</option>
                    <option value="Anh/Chị/Em">Anh/Chị/Em</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Ngày sinh</label>
                  <DateInput className="form-input" value={relativeForm.dateOfBirth} onChange={(e) => setRelativeForm({ ...relativeForm, dateOfBirth: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Số CCCD / Mã ĐD</label>
                  <input type="text" className="form-input" placeholder="12 số hoặc mã ĐD" value={relativeForm.cccd} onChange={(e) => setRelativeForm({ ...relativeForm, cccd: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Mã số thuế NPT</label>
                  <input type="text" className="form-input" placeholder="MST nếu có..." value={relativeForm.taxCode} onChange={(e) => setRelativeForm({ ...relativeForm, taxCode: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Hồ sơ chứng minh</label>
                  <input type="text" className="form-input" placeholder="VD: Giấy khai sinh..." value={relativeForm.proofDocument} onChange={(e) => setRelativeForm({ ...relativeForm, proofDocument: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Bắt đầu giảm trừ</label>
                  <DateInput className="form-input" value={relativeForm.taxDeductionStart} onChange={(e) => setRelativeForm({ ...relativeForm, taxDeductionStart: e.target.value })} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.8rem' }}>Kết thúc giảm trừ</label>
                  <DateInput className="form-input" value={relativeForm.taxDeductionEnd} onChange={(e) => setRelativeForm({ ...relativeForm, taxDeductionEnd: e.target.value })} />
                </div>
              </div>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={relativeForm.isDependent} onChange={(e) => setRelativeForm({ ...relativeForm, isDependent: e.target.checked })} />
                  <span>Là người phụ thuộc giảm trừ gia cảnh (Thuế TNCN)</span>
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => { setShowAddRelativeModal(false); resetRelativeForm(); }} className="btn btn-outline">Hủy</button>
                <button type="submit" className="btn btn-primary">{editingRelativeId ? 'Cập nhật' : 'Lưu người thân'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL THÊM BẰNG CẤP */}
      {showAddDegreeModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.7)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', width: '500px', maxWidth: '95vw', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Thêm Bằng Cấp Mới</h3>
              <button onClick={() => setShowAddDegreeModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddDegree} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Tên bằng cấp *</label>
                <input type="text" className="form-input" required placeholder="VD: Cử nhân, Thạc sĩ, Kỹ sư..." value={degreeForm.degreeName} onChange={(e) => setDegreeForm({ ...degreeForm, degreeName: e.target.value })} />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Chuyên ngành *</label>
                <input type="text" className="form-input" required placeholder="VD: Công nghệ thông tin, Quản trị kinh doanh..." value={degreeForm.major} onChange={(e) => setDegreeForm({ ...degreeForm, major: e.target.value })} />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Trường đào tạo *</label>
                <input type="text" className="form-input" required placeholder="VD: Đại học Bách Khoa..." value={degreeForm.institution} onChange={(e) => setDegreeForm({ ...degreeForm, institution: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowAddDegreeModal(false)} className="btn btn-outline">Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu bằng cấp</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL THÊM CHỨNG CHỈ */}
      {showAddCertModal && createPortal(
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.7)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', width: '500px', maxWidth: '95vw', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Thêm Chứng Chỉ Mới</h3>
              <button onClick={() => setShowAddCertModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddCert} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Tên chứng chỉ *</label>
                <input type="text" className="form-input" required placeholder="VD: AWS Solutions Architect, IELTS 7.5..." value={certForm.name} onChange={(e) => setCertForm({ ...certForm, name: e.target.value })} />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: '0.8rem' }}>Đơn vị cấp *</label>
                <input type="text" className="form-input" required placeholder="VD: Amazon Web Services, British Council..." value={certForm.issuedBy} onChange={(e) => setCertForm({ ...certForm, issuedBy: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={() => setShowAddCertModal(false)} className="btn btn-outline">Hủy</button>
                <button type="submit" className="btn btn-primary">Lưu chứng chỉ</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL XEM TÀI LIỆU ĐÍNH KÈM */}
      {previewAttachment && createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.8)', padding: '20px' }}>
          <div style={{ width: '820px', maxWidth: '95vw', maxHeight: '90vh', backgroundColor: '#FFFFFF', borderRadius: '14px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>{previewAttachment.name}</h3>
                <span style={{ fontSize: '0.78rem', color: '#64748B' }}>{previewAttachment.category}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a href={previewAttachment.fileUrl} download={previewAttachment.name} className="btn btn-outline" style={{ fontSize: '0.78rem', padding: '5px 12px', textDecoration: 'none' }}>
                  Tải về
                </a>
                <button type="button" onClick={() => setPreviewAttachment(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20} /></button>
              </div>
            </div>
            <div style={{ flex: 1, overflow: 'auto', padding: '16px', backgroundColor: '#0F172A', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              {String(previewAttachment.fileUrl).startsWith('data:image/') ? (
                <img src={previewAttachment.fileUrl} alt={previewAttachment.name} style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain', borderRadius: '6px' }} />
              ) : String(previewAttachment.fileUrl).startsWith('data:application/pdf') ? (
                <iframe src={previewAttachment.fileUrl} title={previewAttachment.name} style={{ width: '100%', height: '70vh', border: 'none', backgroundColor: '#FFF' }} />
              ) : (
                <div style={{ textAlign: 'center', color: '#CBD5E1', padding: '2rem' }}>
                  <p style={{ marginBottom: '12px' }}>Trình duyệt không hỗ trợ xem trực tiếp định dạng tệp này.</p>
                  <a href={previewAttachment.fileUrl} download={previewAttachment.name} className="btn btn-primary" style={{ textDecoration: 'none' }}>
                    Tải xuống tệp ({previewAttachment.name})
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
