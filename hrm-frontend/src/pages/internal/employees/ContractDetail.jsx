import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  ChevronLeft, FileText, Briefcase, Calendar, DollarSign, Upload, 
  Trash2, ExternalLink, Eye, CheckCircle2, AlertTriangle, Clock, 
  Layers, User, Building, ShieldCheck, X, Plus, AlertCircle, Info, Sparkles,
  Download, Image as ImageIcon, Paperclip
} from 'lucide-react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

const normalizeContractFiles = (raw) => {
  if (!raw) return [];
  let list = [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    list = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    list = [raw];
  }
  return list.filter(Boolean).map((item, idx) => {
    if (typeof item === 'string') {
      const isPdf = item.toLowerCase().includes('.pdf') || item.startsWith('data:application/pdf');
      return {
        id: `file-${idx}`,
        name: `Tài liệu đính kèm ${idx + 1}${isPdf ? '.pdf' : '.jpg'}`,
        fileUrl: item,
        fileSize: null,
        fileType: isPdf ? 'application/pdf' : 'image/jpeg',
        uploadedAt: null
      };
    }
    return {
      id: item.id || `file-${idx}`,
      name: item.name || `Tài liệu ${idx + 1}`,
      fileUrl: item.fileUrl || item.url || '',
      fileSize: item.fileSize || null,
      fileType: item.fileType || (item.fileUrl?.toLowerCase().includes('.pdf') ? 'application/pdf' : 'image/jpeg'),
      uploadedAt: item.uploadedAt || null
    };
  });
};

const formatFileSize = (bytes) => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const ContractDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState(null);

  // States Ký Hợp đồng mới
  const [showSignModal, setShowSignModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [signMode, setSignMode] = useState('RENEW'); // 'PROBATION_TO_OFFICIAL', 'RENEW_OR_NEW'
  const [policyConfig, setPolicyConfig] = useState({
    internDurationMonths: 3,
    probationDurationMonths: 2,
    probationPeriodDays: 60,
    probationPeriodCollege: 30,
    internMonth1Stipend: 800000,
    internMonth2_3Stipend: 1500000,
    probationSalaryPercent: 85,
    defaultFixedAllowance: 500000
  });
  const [formData, setFormData] = useState({
    contractType: 'OFFICIAL_1Y',
    termMonths: 12,
    contractNumber: '',
    baseSalary: '',
    allowance: 0,
    insuranceSalary: '',
    paymentMethod: 'BANK_TRANSFER',
    startDate: '',
    endDate: '',
    signBy: 'Ban Giám Đốc',
    signDate: toISODateString(new Date()),
    workLocation: 'Trụ sở chính',
    appendixNote: '',
    evaluationResult: 'NONE', // 'PASSED', 'FAILED', 'NONE'
    fileUrls: []
  });

  const fetchEmployeeData = async () => {
    setLoading(true);
    try {
      const [empRes, settingsRes] = await Promise.all([
        axios.get(`/api/employees/${id}`),
        axios.get('/api/settings').catch(() => ({ data: [] }))
      ]);
      setEmployee(empRes.data);
      const settingsList = Array.isArray(settingsRes.data) ? settingsRes.data : [];
      if (settingsList.length > 0) {
        const getNum = (key, fallback) => {
          const found = settingsList.find(s => s.key === key);
          const n = Number(found?.value);
          return Number.isFinite(n) && n > 0 ? n : fallback;
        };
        setPolicyConfig({
          internDurationMonths: getNum('INTERN_DURATION_MONTHS', 3),
          probationDurationMonths: getNum('PROBATION_DURATION_MONTHS', 2),
          probationPeriodDays: getNum('PROBATION_PERIOD_DAYS', 60),
          probationPeriodCollege: getNum('PROBATION_PERIOD_COLLEGE', 30),
          internMonth1Stipend: getNum('INTERN_MONTH1_STIPEND', 800000),
          internMonth2_3Stipend: getNum('INTERN_MONTH2_3_STIPEND', 1500000),
          probationSalaryPercent: getNum('PROBATION_SALARY_PERCENT', 85),
          defaultFixedAllowance: getNum('DEFAULT_FIXED_ALLOWANCE', 500000)
        });
      }
    } catch (error) {
      console.error(error);
      toast.error('Không tìm thấy thông tin nhân viên hoặc hồ sơ hợp đồng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchEmployeeData();
    }
  }, [id]);

  const formatCurrency = (val) => {
    if (val === null || val === undefined || val === '') return '0 đ';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
  };

  const formatLocalISO = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const calculateDefaultEndDate = (type, startStr, termMonths = 12) => {
    if (!startStr) return '';
    if (type === 'INDEFINITE') return '';
    const d = new Date(`${startStr.slice(0, 10)}T00:00:00`);
    if (isNaN(d.getTime())) return '';
    if (type === 'PROBATION') {
      const startCopy = new Date(d);
      d.setMonth(d.getMonth() + (policyConfig.probationDurationMonths || 2));
      d.setDate(d.getDate() - 1);
      // BLLĐ 2019 Điều 25: Trung cấp/Sơ cấp tối đa 30 ngày, Cao đẳng/Đại học trở lên tối đa 60 ngày (tính cả 2 đầu mút)
      const edu = String(employee?.highestEducation || '').toLowerCase();
      const isVocational =
        (edu.includes('trung cấp') || edu.includes('sơ cấp')) &&
        !edu.includes('cao đẳng') &&
        !edu.includes('đại học');
      const maxProbDays = isVocational
        ? (policyConfig.probationPeriodCollege || 30)
        : (policyConfig.probationPeriodDays || 60);
      const maxEnd = new Date(startCopy);
      maxEnd.setDate(maxEnd.getDate() + Math.max(0, maxProbDays - 1));
      const finalDate = d > maxEnd ? maxEnd : d;
      return formatLocalISO(finalDate);
    }
    if (type === 'OFFICIAL_1Y') {
      d.setMonth(d.getMonth() + Number(termMonths || 12));
      d.setDate(d.getDate() - 1);
      return formatLocalISO(d);
    }
    if (type === 'INTERNSHIP') {
      d.setMonth(d.getMonth() + (policyConfig.internDurationMonths || 3));
      d.setDate(d.getDate() - 1);
      return formatLocalISO(d);
    }
    return '';
  };

  const getDefiniteContractCount = () => {
    if (!employee?.contracts) return 0;
    return employee.contracts.filter(c => c.contractType === 'OFFICIAL_1Y').length;
  };

  const openSignModal = (mode = 'RENEW_OR_NEW') => {
    if (!employee) return;
    setSignMode(mode);
    const definiteCount = getDefiniteContractCount();
    const isProbationEmp = employee.status === 'PROBATION' || employee.status === 'INTERNSHIP';
    
    // Tìm hợp đồng mới nhất
    const latestContract = employee.contracts && employee.contracts.length > 0 ? employee.contracts[0] : null;
    
    let initType = 'OFFICIAL_1Y';
    if (definiteCount >= 2) {
      initType = 'INDEFINITE';
    } else if (employee.status === 'INTERNSHIP') {
      initType = 'PROBATION';
    } else if (isProbationEmp) {
      initType = 'OFFICIAL_1Y';
    }

    let startStr = new Date().toLocaleDateString('en-CA');
    if (latestContract?.endDate) {
      const nextDay = new Date(latestContract.endDate);
      nextDay.setDate(nextDay.getDate() + 1);
      startStr = formatLocalISO(nextDay);
    }

    const defaultEnd = calculateDefaultEndDate(initType, startStr, 12);
    const year = new Date().getFullYear();
    const genNumber = `HĐLĐ-${year}/${Math.floor(100 + Math.random() * 900)}/${employee.code || 'NV'}`;

    const isPromotingFromIntern = employee.status === 'INTERNSHIP' && initType === 'PROBATION';
    const defaultSalary = isPromotingFromIntern
      ? 7000000
      : (latestContract?.baseSalary ? Number(latestContract.baseSalary) : 10000000);
    const defaultAllowance = initType === 'PROBATION'
      ? (latestContract?.allowance && Number(latestContract.allowance) > 0 ? Number(latestContract.allowance) : policyConfig.defaultFixedAllowance)
      : (latestContract?.allowance ? Number(latestContract.allowance) : 0);
    const defaultInsurance = (initType === 'PROBATION' || initType === 'INTERNSHIP')
      ? 0
      : (latestContract?.insuranceSalary ? Number(latestContract.insuranceSalary) : defaultSalary);

    setFormData({
      contractType: initType,
      termMonths: 12,
      contractNumber: genNumber,
      baseSalary: defaultSalary,
      allowance: defaultAllowance,
      insuranceSalary: defaultInsurance,
      paymentMethod: latestContract?.paymentMethod || 'BANK_TRANSFER',
      startDate: startStr,
      endDate: defaultEnd,
      signBy: latestContract?.signBy || 'Ban Giám Đốc',
      signDate: new Date().toLocaleDateString('en-CA'),
      workLocation: latestContract?.workLocation || employee.workLocation || 'Trụ sở chính',
      appendixNote: '',
      evaluationResult: isProbationEmp ? 'PASSED' : 'NONE',
      fileUrls: []
    });
    setShowSignModal(true);
  };

  const closeSignModal = () => {
    setShowSignModal(false);
    if (new URLSearchParams(location.search).get('action') === 'sign') {
      navigate(`/internal/contracts/${employee?.id || id}`, { replace: true });
    }
  };

  // Tự động mở modal nếu có query param ?action=sign
  useEffect(() => {
    if (employee && employee.status !== 'RESIGNED') {
      const searchParams = new URLSearchParams(location.search);
      if (searchParams.get('action') === 'sign') {
        const isProb = employee.status === 'PROBATION' || employee.status === 'INTERNSHIP';
        openSignModal(isProb ? 'PROBATION_TO_OFFICIAL' : 'RENEW_OR_NEW');
      }
    }
  }, [employee, location.search]);

  const handleContractTypeChange = (newType) => {
    setFormData(prev => {
      const next = {
        ...prev,
        contractType: newType,
        endDate: calculateDefaultEndDate(newType, prev.startDate, prev.termMonths || 12)
      };
      if (newType === 'INTERNSHIP') {
        next.baseSalary = policyConfig.internMonth1Stipend;
        next.allowance = 0;
        next.insuranceSalary = 0;
      } else if (newType === 'PROBATION') {
        if (!prev.baseSalary || Number(prev.baseSalary) <= policyConfig.internMonth2_3Stipend) {
          next.baseSalary = 7000000;
        }
        next.allowance = Number(prev.allowance) > 0 ? prev.allowance : policyConfig.defaultFixedAllowance;
        next.insuranceSalary = 0;
      } else if (newType === 'OFFICIAL_1Y' || newType === 'INDEFINITE') {
        if (!prev.baseSalary || Number(prev.baseSalary) <= policyConfig.internMonth2_3Stipend) {
          next.baseSalary = 7000000;
        }
        next.insuranceSalary = next.insuranceSalary > 0 ? next.insuranceSalary : next.baseSalary;
      }
      return next;
    });
  };

  const handleStartDateChange = (newStart) => {
    setFormData(prev => ({
      ...prev,
      startDate: newStart,
      endDate: calculateDefaultEndDate(prev.contractType, newStart, prev.termMonths || 12)
    }));
  };

  const handleModalFileUpload = (files) => {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files);
    const MAX_TOTAL_BYTES = 15 * 1024 * 1024; // ~20MB sau mã hóa base64, an toàn dưới giới hạn 25MB JSON
    const existingBytes = (formData.fileUrls || []).reduce((sum, item) => {
      if (typeof item === 'object' && item?.fileSize) return sum + Number(item.fileSize);
      const str = typeof item === 'string' ? item : String(item?.fileUrl || '');
      return sum + Math.round((str.length * 3) / 4);
    }, 0);
    let addedBytes = 0;
    for (const f of fileArr) {
      if (f.size > 10 * 1024 * 1024) {
        return toast.error(`Tệp "${f.name}" vượt quá dung lượng tối đa 10MB mỗi tệp!`);
      }
      addedBytes += f.size;
    }
    if (existingBytes + addedBytes > MAX_TOTAL_BYTES) {
      return toast.error('Tổng dung lượng tất cả tệp đính kèm vượt quá 15MB (giới hạn tải lên của máy chủ). Vui lòng nén hoặc bớt tệp!');
    }

    const t = toast.loading(`Đang xử lý ${fileArr.length} tệp...`);
    Promise.all(fileArr.map(file => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve({
        id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        name: file.name,
        fileUrl: e.target.result,
        fileSize: file.size,
        fileType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
        uploadedAt: new Date().toISOString()
      });
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
    }))).then(newItems => {
      toast.dismiss(t);
      setFormData(prev => ({
        ...prev,
        fileUrls: [...prev.fileUrls, ...newItems]
      }));
      toast.success(`Đã thêm ${newItems.length} tệp đính kèm.`);
    }).catch(() => {
      toast.dismiss(t);
      toast.error('Lỗi khi đọc tệp!');
    });
  };

  const handleSubmitSignContract = async (e) => {
    e.preventDefault();

    // Nếu chọn Không đạt thử việc: Chấm dứt thử việc & Chuyển sang thôi việc (Không sinh HĐ mới)
    if (formData.evaluationResult === 'FAILED') {
      setIsSubmitting(true);
      const t = toast.loading('Đang xử lý kết thúc thử việc...');
      try {
        const isIntern = employee.status === 'INTERNSHIP';
        await axios.post('/api/contracts', {
          employeeId: employee.id,
          contractType: isIntern ? 'INTERNSHIP' : 'PROBATION',
          evaluationResult: 'FAILED',
          endDate: formData.endDate || new Date().toLocaleDateString('en-CA'),
          appendixNote: formData.appendixNote || (isIntern ? 'Không đạt đánh giá thực tập' : 'Không đạt đánh giá thử việc (Điều 27 BLLĐ 2019)')
        });
        toast.dismiss(t);
        toast.success('Đã hoàn tất đánh giá không đạt. Nhân sự đã chuyển sang trạng thái Thôi việc.');
        setShowSignModal(false);
        fetchEmployeeData();
        navigate(`/internal/contracts/${employee.id}`, { replace: true });
      } catch (err) {
        toast.dismiss(t);
        toast.error(err.response?.data?.error || 'Lỗi khi cập nhật kết quả thử việc');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!formData.startDate) {
      return toast.error('Vui lòng chọn ngày bắt đầu hợp đồng!');
    }
    if (formData.contractType !== 'INDEFINITE' && !formData.endDate) {
      return toast.error('Vui lòng chọn ngày kết thúc hợp đồng!');
    }
    if (!formData.baseSalary || Number(formData.baseSalary) <= 0) {
      return toast.error('Vui lòng nhập mức lương cơ bản hợp lệ!');
    }
    
    setIsSubmitting(true);
    const t = toast.loading('Đang khởi tạo và ký kết hợp đồng...');
    try {
      await axios.post('/api/contracts', {
        employeeId: employee.id,
        contractNumber: formData.contractNumber,
        contractType: formData.contractType,
        baseSalary: Number(formData.baseSalary),
        allowance: Number(formData.allowance || 0),
        insuranceSalary: formData.insuranceSalary !== '' && formData.insuranceSalary !== null && formData.insuranceSalary !== undefined
          ? Number(formData.insuranceSalary)
          : Number(formData.baseSalary),
        paymentMethod: formData.paymentMethod,
        startDate: formData.startDate,
        endDate: formData.contractType === 'INDEFINITE' ? null : formData.endDate,
        signBy: formData.signBy,
        signDate: formData.signDate,
        workLocation: formData.workLocation,
        appendixNote: formData.appendixNote,
        evaluationResult: formData.evaluationResult,
        fileUrl: formData.fileUrls.length > 0 ? JSON.stringify(formData.fileUrls) : null
      });

      toast.dismiss(t);
      toast.success(
        formData.evaluationResult === 'PASSED'
          ? (formData.contractType === 'PROBATION'
              ? 'Ký HĐ thử việc thành công! Nhân sự đã chuyển sang giai đoạn THỬ VIỆC.'
              : 'Ký HĐ chính thức thành công! Nhân viên đã được nâng trạng thái sang CHÍNH THỨC.')
          : 'Ký hợp đồng thành công!'
      );
      setShowSignModal(false);
      fetchEmployeeData();
      navigate(`/internal/contracts/${employee.id}`, { replace: true });
    } catch (err) {
      toast.dismiss(t);
      const errMsg = err.response?.data?.error || 'Lỗi khi ký hợp đồng!';
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getContractTypeName = (type) => {
    switch (type) {
      case 'INTERNSHIP': return 'Hợp đồng Thực tập';
      case 'PROBATION': return 'Hợp đồng Thử việc';
      case 'OFFICIAL_1Y': return 'HĐ Chính thức (Có thời hạn 1 năm)';
      case 'INDEFINITE': return 'HĐ Chính thức (Không thời hạn)';
      default: return type || 'Chưa xác định';
    }
  };

  const formatContractPeriod = (contract) => {
    if (!contract) return '—';
    const start = formatDate(contract.startDate);
    if (contract.contractType === 'INDEFINITE') {
      return `${start} ➔ Không thời hạn`;
    }
    if (contract.endDate) {
      return `${start} ➔ ${formatDate(contract.endDate)}`;
    }
    return `${start} ➔ Chưa có ngày kết thúc`;
  };

  const getContractStatusBadge = (status, endDate, contractType) => {
    if (status === 'TERMINATED') {
      return <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Đã chấm dứt</span>;
    }
    if (status === 'EXPIRED') {
      return <span className="badge" style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Hết hạn</span>;
    }

    if (contractType === 'INDEFINITE') {
      return (
        <span className="badge" style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
          Không thời hạn
        </span>
      );
    }

    if (endDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const end = new Date(endDate);
      end.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((end - today) / (1000 * 3600 * 24));
      
      if (diffDays < -30 && contractType === 'OFFICIAL_1Y') {
        return (
          <span className="badge" title="Quá 30 ngày kể từ ngày hết hạn (K2 Đ20 BLLĐ 2019)" style={{ backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
            Quá hạn {Math.abs(diffDays)} ngày (Vô thời hạn)
          </span>
        );
      }
      if (diffDays < 0) {
        return (
          <span className="badge" style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
            Quá hạn {Math.abs(diffDays)} ngày
          </span>
        );
      }
      if (diffDays === 0) {
        return (
          <span className="badge" style={{ backgroundColor: '#ef4444', color: 'white', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
            Hết hạn hôm nay
          </span>
        );
      }
      if (diffDays <= 15) {
        return (
          <span className="badge" style={{ backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
            Còn {diffDays} ngày (Sắp hết hạn)
          </span>
        );
      }
      if (diffDays <= 30) {
        return (
          <span className="badge" style={{ backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
            Còn {diffDays} ngày
          </span>
        );
      }
    }

    switch (status) {
      case 'ACTIVE': return <span className="badge" style={{ backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Hiệu lực</span>;
      case 'EXPIRED': return <span className="badge" style={{ backgroundColor: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Hết hạn</span>;
      case 'TERMINATED': return <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '3px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>Đã chấm dứt</span>;
      default: return <span className="badge badge-purple">{status}</span>;
    }
  };

  const getEmployeeStatusName = (status) => {
    switch (status) {
      case 'ACTIVE': return 'Chính thức';
      case 'PROBATION': return 'Thử việc';
      case 'INTERNSHIP': return 'Thực tập';
      case 'ONBOARDING': return 'Đang hội nhập';
      case 'MATERNITY_LEAVE': return 'Nghỉ thai sản';
      case 'UNPAID_LEAVE': return 'Nghỉ không lương';
      case 'SUSPENDED': return 'Tạm đình chỉ';
      case 'RESIGNED': return 'Đã nghỉ việc';
      default: return status || '—';
    }
  };

  const handleUploadContractFiles = async (contractId, fileList) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    
    // Kiểm tra định dạng & dung lượng
    for (const f of files) {
      if (f.size > 15 * 1024 * 1024) {
        return toast.error(`Tệp "${f.name}" vượt quá dung lượng tối đa 15MB!`);
      }
    }

    const t = toast.loading(`Đang tải lên và lưu ${files.length} tệp...`);
    try {
      const readPromises = files.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve({
          id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          name: file.name,
          fileUrl: e.target.result,
          fileSize: file.size,
          fileType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
          uploadedAt: new Date().toISOString()
        });
        reader.onerror = (e) => reject(e);
        reader.readAsDataURL(file);
      }));

      const newAttachments = await Promise.all(readPromises);
      const curContract = employee?.contracts?.find(c => c.id === contractId);
      const existingList = curContract ? normalizeContractFiles(curContract.fileUrl) : [];
      const combinedList = [...existingList, ...newAttachments];

      await axios.patch(`/api/contracts/${contractId}`, {
        fileUrl: JSON.stringify(combinedList)
      });

      toast.dismiss(t);
      toast.success(`Đã lưu ${newAttachments.length} tệp đính kèm thành công!`);
      fetchEmployeeData();
    } catch (err) {
      toast.dismiss(t);
      console.error(err);
      toast.error(err.response?.data?.error || 'Lỗi khi lưu tệp hợp đồng!');
    }
  };

  const handleDeleteContractFile = async (contractId, fileId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa tệp đính kèm này khỏi hợp đồng?')) return;
    const curContract = employee?.contracts?.find(c => c.id === contractId);
    if (!curContract) return;

    const list = normalizeContractFiles(curContract.fileUrl);
    const updatedList = list.filter(f => f.id !== fileId);
    const t = toast.loading('Đang xóa tệp...');
    try {
      await axios.patch(`/api/contracts/${contractId}`, {
        fileUrl: updatedList.length > 0 ? JSON.stringify(updatedList) : null
      });
      toast.dismiss(t);
      toast.success('Đã xóa tệp thành công!');
      fetchEmployeeData();
      if (previewFile && previewFile.id === fileId) {
        setPreviewFile(null);
      }
    } catch (err) {
      toast.dismiss(t);
      toast.error(err.response?.data?.error || 'Lỗi khi xóa tệp!');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted">
        Đang tải dữ liệu lịch sử hợp đồng nhân viên...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-6">
        <button onClick={() => navigate('/internal/contracts')} className="btn btn-outline mb-4">
          <ChevronLeft size={16} className="mr-1" /> Quay lại danh sách Hợp đồng
        </button>
        <div className="card text-center py-12 text-slate-500">
          Không tìm thấy hồ sơ nhân viên này.
        </div>
      </div>
    );
  }

  const definiteCount = getDefiniteContractCount();

  return (
    <div className="flex-col gap-5 animate-fade-in" style={{ padding: '0.5rem 0.5rem 2rem 0.5rem' }}>
      
      {/* Top Navigation & Header chuẩn đồng bộ */}
      <PageHeader
        leftActions={
          <button 
            onClick={() => navigate('/internal/contracts')} 
            className="btn btn-outline" 
            style={{ padding: '6px 12px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <ChevronLeft size={16} /> Danh sách HĐ
          </button>
        }
        icon={<FileText size={20} />}
        title={`Lịch sử Hợp đồng Lao động: ${employee.fullName}`}
        badge={getEmployeeStatusName(employee.status)}
        subtitle={
          <>
            Mã NV: <strong className="text-blue-600">{employee.code}</strong> • {employee.department?.name || 'Phòng ban'} • {employee.position?.title || 'Chức vụ'}
          </>
        }
        actions={
          <>
            {employee.status === 'PROBATION' || employee.status === 'INTERNSHIP' ? (
              <button
                onClick={() => openSignModal('PROBATION_TO_OFFICIAL')}
                className="btn btn-primary"
                style={{
                  backgroundColor: '#16a34a',
                  borderColor: '#16a34a',
                  color: 'white',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)'
                }}
              >
                <CheckCircle2 size={16} /> Đánh giá kết thúc thử việc
              </button>
            ) : employee.status !== 'RESIGNED' ? (
              <button
                onClick={() => openSignModal('RENEW_OR_NEW')}
                className="btn btn-primary"
                style={{
                  backgroundColor: '#2563eb',
                  borderColor: '#2563eb',
                  color: 'white',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  boxShadow: '0 2px 4px rgba(37, 99, 235, 0.25)'
                }}
              >
                <Plus size={16} /> {definiteCount >= 2 ? 'Ký HĐ Vô thời hạn (Lần 3)' : 'Tái ký / Ký HĐ mới'}
              </button>
            ) : null}
          </>
        }
      />

      {/* Thông tin tổng quan hồ sơ nhân sự (Tách từng dòng rõ ràng, không dồn hàng ngang) */}
      <div className="resp-card-pad" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px 24px', boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid #f1f5f9' }}>
          <User size={18} color="#2563eb" />
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#0f172a' }}>
            Thông tin Nhân sự & Hạn ngạch Hợp đồng
          </h3>
        </div>

        <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '4px 48px' }}>
          {/* Cột trái: Thông tin định danh & vị trí */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '160px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Họ và tên:</span>
              <strong className="resp-minw-0 resp-break" style={{ fontSize: '0.9rem', color: '#0f172a' }}>{employee.fullName}</strong>
            </div>
            
            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '160px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Mã nhân viên:</span>
              <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#2563eb' }}>{employee.code}</span>
            </div>

            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '160px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Phòng ban:</span>
              <span className="resp-minw-0 resp-break" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>{employee.department?.name || '—'}</span>
            </div>

            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '160px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Chức vụ / Vị trí:</span>
              <span className="resp-minw-0 resp-break" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>{employee.position?.title || '—'}</span>
            </div>
          </div>

          {/* Cột phải: Thông tin hợp đồng & trạng thái */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '190px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Ngày gia nhập công ty:</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 500, color: '#334155' }}>
                {employee.joinDate ? new Date(employee.joinDate).toLocaleDateString('vi-VN') : '—'}
              </span>
            </div>

            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '190px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Trạng thái nhân sự:</span>
              <span className="badge" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '2px 10px', borderRadius: '6px', fontWeight: 600, fontSize: '0.75rem' }}>
                {getEmployeeStatusName(employee.status)}
              </span>
            </div>

            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '190px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Số lần ký HĐ có thời hạn:</span>
              <strong className="resp-minw-0 resp-break" style={{ fontSize: '0.85rem', color: definiteCount >= 2 ? '#b45309' : '#0f172a' }}>
                {definiteCount} / 2 lần {definiteCount >= 2 ? '(Đã hết lượt có thời hạn)' : ''}
              </strong>
            </div>

            <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', padding: '9px 0', borderBottom: '1px solid #f8fafc' }}>
              <span className="resp-minw-0" style={{ width: '190px', fontSize: '0.83rem', color: '#64748b', flexShrink: 0 }}>Tổng số hợp đồng đã lưu:</span>
              <span className="badge badge-purple" style={{ fontSize: '0.78rem', padding: '2px 10px', borderRadius: '6px', fontWeight: 600 }}>
                {employee.contracts?.length || 0} hợp đồng
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Danh sách toàn bộ Hợp đồng của nhân sự qua các thời kỳ */}
      <div className="flex-col gap-4">
        <h2 style={{ margin: '8px 0 0 0', fontSize: '1.15rem', fontWeight: 700, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={18} color="#3b82f6" /> Danh sách Hợp đồng & Phụ lục ({employee.contracts?.length || 0})
        </h2>

        {!employee.contracts || employee.contracts.length === 0 ? (
          <div className="card text-center py-12 text-slate-400" style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            Nhân viên này chưa có bản ghi hợp đồng nào trong hệ thống.
          </div>
        ) : (
          <div className="flex-col gap-4">
            {employee.contracts.map((contract, index) => {
              const contractFiles = normalizeContractFiles(contract.fileUrl);
              const appendices = contract.appendices || [];

              return (
                <div 
                  key={contract.id} 
                  className="resp-card-pad"
                  style={{ 
                    backgroundColor: '#ffffff', 
                    borderRadius: '12px', 
                    border: '1px solid #e2e8f0', 
                    padding: '20px', 
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)' 
                  }}
                >
                  {/* Header Hợp đồng */}
                  <div className="flex justify-between items-start mb-4" style={{ flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div className="flex items-center gap-2 resp-wrap">
                        <Briefcase size={18} color="#2563eb" />
                        <h3 className="font-bold text-slate-800 m-0 text-base">
                          {index + 1}. {getContractTypeName(contract.contractType)}
                        </h3>
                        {index === 0 && (
                          <span style={{ fontSize: '0.7rem', backgroundColor: '#dbeafe', color: '#1d4ed8', padding: '1px 8px', borderRadius: '4px', fontWeight: 700 }}>
                            HỢP ĐỒNG MỚI NHẤT
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                        <span>Số hiệu: <strong className="text-slate-700">{contract.contractNumber || 'HĐLĐ-Lưu-nội-bộ'}</strong></span>
                        <span>•</span>
                        <span>Địa điểm: {contract.workLocation || 'Trụ sở chính'}</span>
                        {contract.signBy && <span>• Người ký: {contract.signBy}</span>}
                      </div>
                    </div>
                    <div>
                      {getContractStatusBadge(contract.status, contract.endDate, contract.contractType)}
                    </div>
                  </div>

                  {/* 4 Chỉ số Lương & Thời hạn */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', backgroundColor: '#f8fafc', padding: '14px 16px', borderRadius: '10px', border: '1px solid #f1f5f9', marginBottom: '16px' }}>
                    <div>
                      <span className="text-slate-400 text-xs block">Lương cơ bản (Khởi điểm):</span>
                      <strong className="text-emerald-700 text-sm">{formatCurrency(contract.baseSalary)}</strong>
                      {(() => {
                        const todayKey = new Date().toLocaleDateString('en-CA');
                        const effectiveSalaryAppendices = appendices
                          .filter(a => a.changeType === 'SALARY_ADJUSTMENT' && a.newSalary && (!a.effectiveDate || toISODateString(a.effectiveDate) <= todayKey))
                          .sort((a, b) => new Date(b.effectiveDate || 0) - new Date(a.effectiveDate || 0));
                        const latestEffective = effectiveSalaryAppendices[0];
                        if (!latestEffective) return null;
                        return (
                          <div style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600, marginTop: '2px' }}>
                            Hiện hành: {formatCurrency(latestEffective.newSalary)}
                          </div>
                        );
                      })()}
                    </div>
                    <div>
                      <span className="text-slate-400 text-xs block">Phụ cấp lương:</span>
                      <strong className="text-slate-700 text-sm">{contract.allowance ? formatCurrency(contract.allowance) : '0 đ'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 text-xs block">Lương đóng BHXH:</span>
                      <strong className="text-blue-700 text-sm">
                        {contract.insuranceSalary !== null && contract.insuranceSalary !== undefined
                          ? formatCurrency(contract.insuranceSalary)
                          : formatCurrency(contract.baseSalary)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 text-xs block">Thời hạn hiệu lực:</span>
                      <span className="text-slate-800 font-semibold text-xs">
                        {formatContractPeriod(contract)}
                      </span>
                    </div>
                  </div>

                  {/* Danh sách Phụ lục Hợp đồng (Contract Appendix) */}
                  <div style={{ paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
                    <div className="flex items-center justify-between mb-2 resp-wrap">
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                        <Layers size={14} color="#6366f1" /> Phụ lục Hợp đồng đã ban hành ({appendices.length}):
                      </span>
                      <span className="text-[11px] text-slate-400 italic">
                        (Tự động liên kết khi phê duyệt Quyết định tăng lương)
                      </span>
                    </div>

                    {appendices.length > 0 ? (
                      <div className="flex-col gap-2">
                        {appendices.map(app => (
                          <div 
                            key={app.id} 
                            style={{ 
                              padding: '10px 14px', 
                              borderRadius: '8px', 
                              border: '1px solid #e0e7ff', 
                              backgroundColor: '#f5f7ff', 
                              display: 'flex', 
                              justifyContent: 'space-between', 
                              alignItems: 'center', 
                              fontSize: '0.8rem',
                              flexWrap: 'wrap',
                              gap: '8px'
                            }}
                          >
                            <div>
                              <div className="font-semibold text-indigo-900 flex items-center gap-2">
                                <span>{app.appendixNumber}</span>
                                <span className="text-slate-400 font-normal">• Ngày hiệu lực: {new Date(app.effectiveDate).toLocaleDateString('vi-VN')}</span>
                              </div>
                              <div className="text-slate-600 mt-0.5 text-xs">{app.title}</div>
                            </div>
                            <div className="text-right resp-text-left">
                              <span className="text-slate-400 text-xs mr-1">Điều chỉnh:</span>
                              <span className="line-through text-slate-400 mr-2 text-xs">{formatCurrency(app.oldSalary)}</span>
                              <strong className="text-emerald-700 text-sm font-bold">➔ {formatCurrency(app.newSalary)}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic py-1">
                        Chưa có phụ lục điều chỉnh nào gắn với hợp đồng này.
                      </div>
                    )}
                  </div>

                  {/* Tệp đính kèm / Bản scan hợp đồng */}
                  <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Paperclip size={15} color="#2563eb" />
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#1e293b' }}>
                          Tài liệu đính kèm & Bản scan ({contractFiles.length})
                        </span>
                      </div>

                      <label 
                        className="btn btn-primary" 
                        style={{ padding: '5px 12px', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <Upload size={13} /> Tải tệp lên
                        <input 
                          type="file" 
                          multiple 
                          accept="image/*,application/pdf" 
                          style={{ display: 'none' }} 
                          onChange={(e) => {
                            handleUploadContractFiles(contract.id, e.target.files);
                            e.target.value = '';
                          }} 
                        />
                      </label>
                    </div>

                    {/* Danh sách tệp đính kèm */}
                    {contractFiles.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {contractFiles.map((file) => {
                          const isPdf = file.fileType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf') || String(file.fileUrl).includes('.pdf') || String(file.fileUrl).startsWith('data:application/pdf');
                          return (
                            <div 
                              key={file.id} 
                              style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                justifyContent: 'space-between', 
                                padding: '10px 14px', 
                                borderRadius: '8px', 
                                border: '1px solid #e2e8f0', 
                                backgroundColor: '#f8fafc',
                                gap: '12px',
                                flexWrap: 'wrap'
                              }}
                            >
                              <div className="resp-minw-0" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '220px', flex: 1 }}>
                                <div style={{ width: '34px', height: '34px', borderRadius: '6px', backgroundColor: isPdf ? '#fee2e2' : '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  {isPdf ? <FileText size={18} color="#dc2626" /> : <ImageIcon size={18} color="#2563eb" />}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0f172a', wordBreak: 'break-all' }}>
                                    {file.name}
                                  </div>
                                  <div style={{ fontSize: '0.73rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px', flexWrap: 'wrap' }}>
                                    <span style={{ padding: '1px 6px', borderRadius: '4px', backgroundColor: isPdf ? '#fef2f2' : '#eff6ff', color: isPdf ? '#b91c1c' : '#1d4ed8', fontWeight: 600, fontSize: '0.68rem', border: isPdf ? '1px solid #fecaca' : '1px solid #bfdbfe' }}>
                                      {isPdf ? 'PDF' : 'Ảnh'}
                                    </span>
                                    {file.fileSize && <span>{formatFileSize(file.fileSize)}</span>}
                                    {file.uploadedAt && <span>• Tải lên: {new Date(file.uploadedAt).toLocaleDateString('vi-VN')}</span>}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  onClick={() => setPreviewFile(file)}
                                  className="btn btn-outline"
                                  style={{ padding: '6px 9px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', borderColor: '#bfdbfe', backgroundColor: '#eff6ff', borderRadius: '6px' }}
                                  title="Mở xem tài liệu"
                                >
                                  <Eye size={15} />
                                </button>
                                <a
                                  href={file.fileUrl}
                                  download={file.name}
                                  className="btn btn-outline"
                                  style={{ padding: '6px 9px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155', textDecoration: 'none', borderColor: '#cbd5e1', backgroundColor: '#ffffff', borderRadius: '6px' }}
                                  title="Tải tệp về máy"
                                >
                                  <Download size={15} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteContractFile(contract.id, file.id)}
                                  className="btn btn-outline"
                                  style={{ padding: '6px 9px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', borderColor: '#fecaca', backgroundColor: '#fef2f2', borderRadius: '6px' }}
                                  title="Xóa tệp đính kèm này"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ padding: '14px 16px', borderRadius: '8px', border: '1px dashed #cbd5e1', backgroundColor: '#f8fafc', color: '#64748b', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                        <span>Chưa có tệp scan hoặc tài liệu đính kèm cho hợp đồng này.</span>
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Hỗ trợ PDF, PNG, JPG (tối đa 15MB)</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Mở xem tài liệu đơn giản */}
      {previewFile && createPortal(
        <div className="resp-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(4px)', padding: '20px' }}>
          <div className="resp-modal-box" style={{ width: '880px', maxWidth: '96vw', maxHeight: '92vh', backgroundColor: '#ffffff', borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)' }}>
            
            <div className="resp-modal-header resp-wrap" style={{ padding: '12px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <div className="resp-minw-0 resp-break">
                <h4 className="resp-minw-0 resp-break" style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
                  {previewFile.name}
                </h4>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  {previewFile.fileSize ? formatFileSize(previewFile.fileSize) : ''} {previewFile.uploadedAt ? `• ${new Date(previewFile.uploadedAt).toLocaleDateString('vi-VN')}` : ''}
                </span>
              </div>

              <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={previewFile.fileUrl}
                  download={previewFile.name}
                  className="btn btn-primary"
                  style={{ padding: '5px 12px', fontSize: '0.78rem', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <Download size={13} /> Tải về máy
                </a>
                <button
                  className="resp-modal-close"
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '6px', borderRadius: '6px' }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflow: 'auto', padding: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0f172a' }}>
              {String(previewFile.fileUrl).startsWith('data:image/') || String(previewFile.fileUrl).endsWith('.png') || String(previewFile.fileUrl).endsWith('.jpg') || String(previewFile.fileUrl).endsWith('.jpeg') || String(previewFile.fileUrl).endsWith('.webp') ? (
                <img
                  src={previewFile.fileUrl}
                  alt={previewFile.name}
                  style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain', borderRadius: '6px' }}
                />
              ) : String(previewFile.fileUrl).startsWith('data:application/pdf') || String(previewFile.fileUrl).includes('.pdf') ? (
                <iframe
                  src={previewFile.fileUrl}
                  title={previewFile.name}
                  style={{ width: '100%', height: '72vh', border: 'none', backgroundColor: '#ffffff', borderRadius: '6px' }}
                />
              ) : (
                <div style={{ textAlign: 'center', color: '#cbd5e1', padding: '30px' }}>
                  <FileText size={40} style={{ margin: '0 auto 10px', color: '#94a3b8' }} />
                  <p style={{ margin: '0 0 12px', fontSize: '0.85rem' }}>Định dạng này không hỗ trợ xem trực tiếp trên trình duyệt.</p>
                  <a
                    href={previewFile.fileUrl}
                    download={previewFile.name}
                    className="btn btn-primary"
                    style={{ padding: '6px 14px', fontSize: '0.82rem', textDecoration: 'none' }}
                  >
                    Tải xuống để xem trên máy
                  </a>
                </div>
              )}
            </div>

          </div>
        </div>,
        document.body
      )}

      {/* Modal Ký Hợp đồng Lao động Mới / Tiếp nhận Chính thức */}
      {showSignModal && createPortal(
        <div className="resp-modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(5px)', padding: '16px' }}>
          <div className="resp-modal-box" style={{ width: '840px', maxWidth: '100%', maxHeight: '92vh', backgroundColor: 'white', borderRadius: '16px', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
            
            {/* Modal Header */}
            <div className="resp-modal-header" style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
              <div className="resp-minw-0" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="resp-shrink-0" style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: signMode === 'PROBATION_TO_OFFICIAL' ? '#dcfce7' : '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {signMode === 'PROBATION_TO_OFFICIAL' ? <CheckCircle2 size={22} color="#16a34a" /> : <FileText size={22} color="#2563eb" />}
                </div>
                <div className="resp-minw-0 resp-break">
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                    {signMode === 'PROBATION_TO_OFFICIAL' ? 'Ký HĐ Tiếp nhận Nhân sự Chính thức' : 'Tái ký / Giao kết Hợp đồng Lao động Mới'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                    Nhân sự: <strong>{employee.fullName}</strong> ({employee.code}) • {employee.department?.name || 'Phòng ban'} • {employee.position?.title || 'Chức vụ'}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                className="resp-modal-close"
                onClick={closeSignModal}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '6px', borderRadius: '6px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitSignContract} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="resp-modal-body" style={{ padding: '20px 24px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
                
                {/* 1. Đánh giá thử việc nếu nhân sự đang là Thử việc */}
                {(employee.status === 'PROBATION' || employee.status === 'INTERNSHIP') && (
                  <div style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '14px 18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <ShieldCheck size={18} color="#16a34a" />
                      <strong style={{ fontSize: '0.88rem', color: '#166534' }}>
                        Đánh giá kết quả Thử việc (Điều 27 Bộ luật Lao động 2019)
                      </strong>
                    </div>
                    <p style={{ margin: '0 0 10px 0', fontSize: '0.8rem', color: '#15803d', lineHeight: 1.4 }}>
                      Hết thời hạn thử việc, nếu đạt yêu cầu thì người sử dụng lao động tiến hành giao kết Hợp đồng lao động chính thức và tự động nâng trạng thái nhân sự lên <strong>CHÍNH THỨC (ACTIVE)</strong>.
                    </p>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#14532d', backgroundColor: 'white', padding: '8px 14px', borderRadius: '8px', border: formData.evaluationResult === 'PASSED' ? '2px solid #16a34a' : '1px solid #bbf7d0' }}>
                        <input 
                          type="radio" 
                          name="evalResult" 
                          value="PASSED" 
                          checked={formData.evaluationResult === 'PASSED'} 
                          onChange={() => setFormData(prev => ({
                            ...prev,
                            evaluationResult: 'PASSED',
                            endDate: calculateDefaultEndDate(prev.contractType, prev.startDate, prev.termMonths || 12)
                          }))} 
                          style={{ accentColor: '#16a34a' }}
                        />
                        <span>ĐẠT — Kích hoạt trạng thái CHÍNH THỨC & Giao kết HĐ mới</span>
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, color: '#991b1b', backgroundColor: 'white', padding: '8px 14px', borderRadius: '8px', border: formData.evaluationResult === 'FAILED' ? '2px solid #ef4444' : '1px solid #fecaca' }}>
                        <input 
                          type="radio" 
                          name="evalResult" 
                          value="FAILED" 
                          checked={formData.evaluationResult === 'FAILED'} 
                          onChange={() => setFormData(prev => ({
                            ...prev,
                            evaluationResult: 'FAILED',
                            endDate: new Date().toLocaleDateString('en-CA')
                          }))} 
                          style={{ accentColor: '#ef4444' }}
                        />
                        <span>KHÔNG ĐẠT — Dừng thử việc & Chuyển sang Thôi việc</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Nếu chọn KHÔNG ĐẠT: Giao diện kết thúc thôi việc gọn gàng, không đòi hỏi các trường HĐ rác */}
                {formData.evaluationResult === 'FAILED' ? (
                  <div style={{ backgroundColor: '#fff5f5', border: '1px solid #fed7d7', borderRadius: '10px', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertCircle size={20} color="#e53e3e" />
                      <strong style={{ fontSize: '0.92rem', color: '#9b2c2c' }}>
                        Xác nhận Kết thúc Thử việc & Thôi việc (Không đạt yêu cầu)
                      </strong>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#742a2a', lineHeight: 1.5 }}>
                      Căn cứ Điều 27 Bộ luật Lao động 2019, người lao động thử việc không đạt yêu cầu sẽ chấm dứt hợp đồng thử việc. Hệ thống sẽ:
                      <br />• Chuyển trạng thái nhân sự thành <strong>ĐÃ NGHỈ VIỆC (RESIGNED)</strong>.
                      <br />• Đóng hợp đồng thử việc hiện tại thành <strong>ĐÃ CHẤM DỨT (TERMINATED)</strong>.
                      <br />• <strong>Không</strong> sinh hợp đồng mới rác trong hệ thống.
                    </p>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                        Ngày làm việc cuối cùng / Ngày thôi việc: <span className="text-red-500">*</span>
                      </label>
                      <DateInput
                        required
                        className="form-input w-full"
                        value={formData.endDate}
                        onChange={e => setFormData({ ...formData, endDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                        Lý do không đạt thử việc:
                      </label>
                      <textarea
                        rows={3}
                        className="form-input w-full"
                        value={formData.appendixNote}
                        onChange={e => setFormData({ ...formData, appendixNote: e.target.value })}
                        placeholder="Ghi rõ lý do không đạt (ví dụ: Không đạt chỉ tiêu KPI thử việc, không phù hợp văn hóa công ty...)"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* 2. Cảnh báo Luật Lao động nếu đã ký đủ 2 lần HĐ có thời hạn */}
                    {definiteCount >= 2 && (
                      <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <AlertTriangle size={18} color="#b45309" style={{ marginTop: '2px', flexShrink: 0 }} />
                        <div style={{ fontSize: '0.82rem', color: '#92400e', lineHeight: 1.5 }}>
                          <strong>Ràng buộc Pháp lý (Khoản 2 Điều 20 Bộ luật Lao động 2019):</strong><br />
                          Nhân sự này đã ký đủ <strong>02 lần Hợp đồng xác định thời hạn</strong> ({definiteCount}/2 lần). Hệ thống đã tự động khóa loại hợp đồng sang <strong>HĐ Chính thức (Không thời hạn)</strong> để đảm bảo tuân thủ pháp luật.
                        </div>
                      </div>
                    )}

                    {/* 3. Lưới các trường thông tin hợp đồng */}
                    <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                      
                      <div>
                        <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                          Số hợp đồng: <span className="text-red-500">*</span>
                        </label>
                        <input 
                          type="text" 
                          required 
                          className="form-input w-full" 
                          value={formData.contractNumber} 
                          onChange={e => setFormData({ ...formData, contractNumber: e.target.value })} 
                          placeholder="HĐLĐ-2026/001/..." 
                        />
                      </div>

                      <div>
                        <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                          Loại hợp đồng: <span className="text-red-500">*</span>
                        </label>
                        <select
                          className="form-input w-full"
                          value={formData.contractType}
                          disabled={definiteCount >= 2}
                          onChange={e => handleContractTypeChange(e.target.value)}
                          style={{ backgroundColor: definiteCount >= 2 ? '#f1f5f9' : 'white' }}
                        >
                          {definiteCount < 2 && <option value="OFFICIAL_1Y">HĐ Chính thức (Có thời hạn: 12 - 36 tháng)</option>}
                          <option value="INDEFINITE">HĐ Chính thức (Không thời hạn)</option>
                          {definiteCount < 2 && <option value="PROBATION">Hợp đồng Thử việc</option>}
                          {definiteCount < 2 && <option value="INTERNSHIP">Hợp đồng Thực tập</option>}
                        </select>

                        {/* Chọn nhanh thời hạn cho HĐ có thời hạn theo Khoản 1 Điều 20 BLLĐ 2019 */}
                        {formData.contractType === 'OFFICIAL_1Y' && (
                          <div style={{ marginTop: '8px' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>
                              Thời hạn hợp đồng (Khoản 1 Điều 20 BLLĐ 2019):
                            </span>
                            <div className="resp-wrap" style={{ display: 'flex', gap: '6px' }}>
                              {[
                                { m: 12, label: '12 tháng (1 năm)' },
                                { m: 24, label: '24 tháng (2 năm)' },
                                { m: 36, label: '36 tháng (3 năm - Tối đa)' },
                              ].map(opt => (
                                <button
                                  key={opt.m}
                                  type="button"
                                  onClick={() => {
                                    setFormData(prev => ({
                                      ...prev,
                                      termMonths: opt.m,
                                      endDate: calculateDefaultEndDate('OFFICIAL_1Y', prev.startDate, opt.m)
                                    }));
                                  }}
                                  style={{
                                    padding: '3px 8px',
                                    fontSize: '0.72rem',
                                    borderRadius: '6px',
                                    border: (formData.termMonths || 12) === opt.m ? '2px solid #2563eb' : '1px solid #cbd5e1',
                                    backgroundColor: (formData.termMonths || 12) === opt.m ? '#eff6ff' : 'white',
                                    color: (formData.termMonths || 12) === opt.m ? '#1d4ed8' : '#475569',
                                    fontWeight: (formData.termMonths || 12) === opt.m ? 700 : 500,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Cảnh báo lương thử việc theo Điều 26 BLLĐ 2019 */}
                        {formData.contractType === 'PROBATION' && (
                          <div style={{ marginTop: '6px', padding: '6px 10px', backgroundColor: '#fefce8', border: '1px solid #fef08a', borderRadius: '6px', fontSize: '0.73rem', color: '#854d0e', lineHeight: 1.4 }}>
                            💡 <strong>Điều 26 BLLĐ 2019:</strong> Tiền lương thử việc ít nhất phải bằng <strong>85%</strong> mức lương chính thức của công việc đó ({policyConfig.probationSalaryPercent}%).
                          </div>
                        )}

                        <span style={{ fontSize: '0.73rem', color: '#475569', display: 'block', marginTop: '4px' }}>
                          {formData.contractType === 'INTERNSHIP' && `Lộ trình Thực tập (${policyConfig.internDurationMonths}T): Tháng 1 tự động áp dụng ${formatCurrency(policyConfig.internMonth1Stipend)} chia ngày công (0đ PC); Tháng 2–${policyConfig.internDurationMonths} tự động chuyển ${formatCurrency(policyConfig.internMonth2_3Stipend)} chia ngày công + ${formatCurrency(policyConfig.defaultFixedAllowance)} PC mà không cần ký lại HĐ.`}
                          {formData.contractType === 'PROBATION' && `Lộ trình Thử việc (${policyConfig.probationDurationMonths}T): Hưởng ${policyConfig.probationSalaryPercent}% lương hợp đồng + ${formatCurrency(policyConfig.defaultFixedAllowance)} phụ cấp cố định, chưa đóng BHXH.`}
                          {(formData.contractType === 'OFFICIAL_1Y' || formData.contractType === 'INDEFINITE') && `Chính thức: Hưởng 100% lương hợp đồng + phụ cấp + đóng BHXH.`}
                        </span>
                      </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Ngày bắt đầu hiệu lực: <span className="text-red-500">*</span>
                    </label>
                    <DateInput 
                      required 
                      className="form-input w-full" 
                      value={formData.startDate} 
                      onChange={e => handleStartDateChange(e.target.value)} 
                    />
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Ngày kết thúc: {formData.contractType === 'INDEFINITE' ? <span style={{ color: '#16a34a', fontWeight: 600 }}>(Không thời hạn)</span> : <span className="text-red-500">*</span>}
                    </label>
                    <DateInput 
                      className="form-input w-full" 
                      value={formData.contractType === 'INDEFINITE' ? '' : formData.endDate} 
                      disabled={formData.contractType === 'INDEFINITE'} 
                      onChange={e => setFormData({ ...formData, endDate: e.target.value })} 
                      style={{ backgroundColor: formData.contractType === 'INDEFINITE' ? '#f1f5f9' : 'white' }} 
                    />
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      {formData.contractType === 'INTERNSHIP'
                        ? `Mức hỗ trợ Thực tập (VNĐ — gợi ý ${formatCurrency(policyConfig.internMonth1Stipend)}):`
                        : formData.contractType === 'PROBATION'
                          ? `Mức lương cơ bản chính thức 100% (VNĐ — Bảng lương tự áp ${policyConfig.probationSalaryPercent}%):`
                          : 'Mức lương cơ bản (VNĐ):'}{' '}
                      <span className="text-red-500">*</span>
                    </label>
                    <input 
                      type="number" 
                      required 
                      min="1" 
                      step="100000" 
                      className="form-input w-full" 
                      value={formData.baseSalary} 
                      onChange={e => {
                        const val = e.target.value;
                        setFormData(prev => {
                          const isNoInsType = prev.contractType === 'PROBATION' || prev.contractType === 'INTERNSHIP';
                          const isInsEmpty = prev.insuranceSalary === '' || prev.insuranceSalary === null || prev.insuranceSalary === undefined;
                          const shouldSyncIns = !isNoInsType && (isInsEmpty || String(prev.insuranceSalary) === String(prev.baseSalary));
                          return {
                            ...prev,
                            baseSalary: val,
                            insuranceSalary: shouldSyncIns ? val : prev.insuranceSalary
                          };
                        });
                      }} 
                    />
                    <span style={{ fontSize: '0.75rem', color: '#2563eb', fontWeight: 600, marginTop: '3px', display: 'block' }}>
                      {formatCurrency(formData.baseSalary)}
                    </span>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Phụ cấp / Trợ cấp (VNĐ):
                    </label>
                    <input 
                      type="number" 
                      min="0" 
                      step="100000" 
                      className="form-input w-full" 
                      value={formData.allowance} 
                      onChange={e => setFormData({ ...formData, allowance: e.target.value })} 
                    />
                    <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '3px', display: 'block' }}>
                      {formatCurrency(formData.allowance)}
                    </span>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Lương đóng BHXH (VNĐ):
                    </label>
                    <input 
                      type="number" 
                      min="0" 
                      step="100000" 
                      className="form-input w-full" 
                      value={formData.insuranceSalary} 
                      onChange={e => setFormData({ ...formData, insuranceSalary: e.target.value })} 
                    />
                    <span style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '3px', display: 'block' }}>
                      {formatCurrency(
                        formData.insuranceSalary !== '' && formData.insuranceSalary !== null && formData.insuranceSalary !== undefined
                          ? formData.insuranceSalary
                          : formData.baseSalary
                      )}
                    </span>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Hình thức thanh toán lương:
                    </label>
                    <select
                      className="form-input w-full"
                      value={formData.paymentMethod}
                      onChange={e => setFormData({ ...formData, paymentMethod: e.target.value })}
                    >
                      <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                      <option value="CASH">Tiền mặt</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Người đại diện ký (Người SDLĐ):
                    </label>
                    <input 
                      type="text" 
                      className="form-input w-full" 
                      value={formData.signBy} 
                      onChange={e => setFormData({ ...formData, signBy: e.target.value })} 
                    />
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Ngày ký văn bản:
                    </label>
                    <DateInput 
                      className="form-input w-full" 
                      value={formData.signDate} 
                      onChange={e => setFormData({ ...formData, signDate: e.target.value })} 
                    />
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Địa điểm làm việc:
                    </label>
                    <input 
                      type="text" 
                      className="form-input w-full" 
                      value={formData.workLocation} 
                      onChange={e => setFormData({ ...formData, workLocation: e.target.value })} 
                    />
                  </div>

                  <div style={{ gridColumn: 'span 2' }}>
                    <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#334155' }}>
                      Ghi chú / Thỏa thuận phụ:
                    </label>
                    <textarea 
                      rows={2} 
                      className="form-input w-full" 
                      placeholder="Nội dung điều khoản đặc biệt, cam kết đào tạo..." 
                      value={formData.appendixNote} 
                      onChange={e => setFormData({ ...formData, appendixNote: e.target.value })} 
                    />
                  </div>
                </div>

                {/* 4. Đính kèm hồ sơ scan / PDF */}
                <div style={{ backgroundColor: '#f8fafc', padding: '14px 18px', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
                  <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ fontSize: '0.83rem', fontWeight: 600, color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Upload size={15} color="#2563eb" /> Đính kèm Bản scan hợp đồng có chữ ký (Ảnh đa trang / PDF):
                    </span>
                    <label style={{ fontSize: '0.78rem', color: '#2563eb', fontWeight: 600, cursor: 'pointer', padding: '4px 10px', borderRadius: '6px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Plus size={13} /> Chọn tệp
                      <input type="file" multiple accept="image/*,application/pdf" style={{ display: 'none' }} onChange={e => handleModalFileUpload(e.target.files)} />
                    </label>
                  </div>
                  {formData.fileUrls.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                      {formData.fileUrls.map((item, idx) => {
                        const fileObj = typeof item === 'string' ? { name: `Tệp ${idx + 1}`, fileUrl: item } : item;
                        const isPdf = fileObj.fileType === 'application/pdf' || fileObj.name?.toLowerCase().endsWith('.pdf') || String(fileObj.fileUrl).includes('.pdf') || String(fileObj.fileUrl).startsWith('data:application/pdf');
                        return (
                          <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', borderRadius: '6px', backgroundColor: 'white', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              {isPdf ? <FileText size={16} color="#dc2626" /> : <ImageIcon size={16} color="#2563eb" />}
                              <span style={{ fontWeight: 600, color: '#0f172a', wordBreak: 'break-all' }}>{fileObj.name}</span>
                              {fileObj.fileSize && <span style={{ color: '#94a3b8', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>({formatFileSize(fileObj.fileSize)})</span>}
                            </div>
                            <button
                              type="button"
                              onClick={() => setFormData({ ...formData, fileUrls: formData.fileUrls.filter((_, i) => i !== idx) })}
                              style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '2px 8px', fontSize: '0.75rem', fontWeight: 600, flexShrink: 0 }}
                            >
                              Xóa
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Chưa đính kèm tệp nào (có thể tải bổ sung bất kỳ lúc nào sau khi ký).</span>
                  )}
                </div>
              </>
            )}

          </div>

          {/* Modal Footer */}
          <div className="resp-modal-footer" style={{ padding: '14px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', backgroundColor: '#f8fafc' }}>
            <button 
              type="button" 
              onClick={closeSignModal} 
              className="btn btn-outline" 
              style={{ padding: '7px 18px', fontSize: '0.85rem' }}
            >
              Hủy
            </button>
            <button 
              type="submit" 
              disabled={isSubmitting} 
              className="btn btn-primary" 
              style={{ 
                padding: '7px 22px', 
                fontSize: '0.85rem', 
                backgroundColor: formData.evaluationResult === 'FAILED' ? '#dc2626' : (formData.evaluationResult === 'PASSED' ? '#16a34a' : '#2563eb'), 
                borderColor: formData.evaluationResult === 'FAILED' ? '#dc2626' : (formData.evaluationResult === 'PASSED' ? '#16a34a' : '#2563eb'), 
                fontWeight: 600, 
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px' 
              }}
            >
              <CheckCircle2 size={16} />
              {isSubmitting ? 'Đang xử lý...' : (formData.evaluationResult === 'FAILED' ? 'Xác nhận Kết thúc Thử việc' : (formData.evaluationResult === 'PASSED' ? 'Ký HĐ & Kích hoạt Chính thức' : 'Hoàn tất & Ký Hợp đồng'))}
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
