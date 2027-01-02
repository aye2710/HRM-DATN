import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { 
  ArrowLeft, Save, CheckCircle2, FileSignature, DollarSign, TrendingUp, 
  ArrowRight, Award, ShieldAlert, UploadCloud, Trash2, Calendar, User, 
  Building2, Briefcase, FileText, Check, AlertCircle, Info, RotateCcw, XCircle, UserCheck
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate } from '../../../utils/dateUtils';
import { SearchableEmployeeSelect } from '../../../components/common/SearchableEmployeeSelect';
import { PageHeader } from '../../../components/common/PageHeader';

const AUTHORITIES = [
  'Ban Giám Đốc',
  'Tổng Giám Đốc',
  'Phó Tổng Giám Đốc',
  'Giám Đốc Khối Nhân Sự'
];

const DISCIPLINE_FORMS = [
  'Khiển trách',
  'Kéo dài thời hạn nâng lương (không quá 06 tháng)',
  'Cách chức',
  'Sa thải (Chấm dứt hợp đồng lao động)'
];

const DECISION_CONFIG = {
  PROMOTION: {
    name: 'Bổ nhiệm',
    pageTitle: 'Soạn Thảo Quyết Định Bổ Nhiệm',
    subDesc: 'Ban hành quyết định bổ nhiệm nhân sự vào chức vụ, vị trí quản lý hoặc chuyên môn cao hơn',
    badgeColor: '#0284c7',
    badgeBg: 'rgba(2, 132, 199, 0.1)',
    badgeBorder: 'rgba(2, 132, 199, 0.25)',
    defaultTitle: 'Quyết định bổ nhiệm chức vụ mới',
    defaultReason: 'Căn cứ vào kết quả đánh giá năng lực công tác, phẩm chất đạo đức và nhu cầu kiện toàn bộ máy nhân sự.',
    backUrl: '/internal/decisions/promotion',
    icon: <TrendingUp size={16} />
  },
  DEMOTION: {
    name: 'Miễn nhiệm',
    pageTitle: 'Soạn Thảo Quyết Định Miễn Nhiệm',
    subDesc: 'Ban hành quyết định thôi giữ chức vụ quản lý hoặc điều chuyển về vị trí công tác phù hợp',
    badgeColor: '#ea580c',
    badgeBg: 'rgba(234, 88, 12, 0.1)',
    badgeBorder: 'rgba(234, 88, 12, 0.25)',
    defaultTitle: 'Quyết định miễn nhiệm chức vụ',
    defaultReason: 'Căn cứ theo nguyện vọng cá nhân hoặc yêu cầu sắp xếp lại cơ cấu tổ chức bộ máy.',
    backUrl: '/internal/decisions/demotion',
    icon: <RotateCcw size={16} />
  },
  TRANSFER: {
    name: 'Điều chuyển',
    pageTitle: 'Soạn Thảo Quyết Định Điều Chuyển',
    subDesc: 'Điều chuyển nhân sự giữa các phòng ban, khối chuyên môn hoặc thay đổi vị trí công tác',
    badgeColor: '#10b981',
    badgeBg: 'rgba(16, 185, 129, 0.1)',
    badgeBorder: 'rgba(16, 185, 129, 0.25)',
    defaultTitle: 'Quyết định điều chuyển công tác / vị trí',
    defaultReason: 'Căn cứ vào nhu cầu điều chuyển nhân sự giữa các bộ phận trong doanh nghiệp và năng lực chuyên môn.',
    backUrl: '/internal/decisions/transfer',
    icon: <ArrowRight size={16} />
  },
  TERMINATION: {
    name: 'Nghỉ việc',
    pageTitle: 'Soạn Thảo Quyết Định Nghỉ Việc',
    subDesc: 'Chấm dứt hợp đồng lao động, hoàn tất thủ tục bàn giao tài sản và giải quyết thôi việc',
    badgeColor: '#ef4444',
    badgeBg: 'rgba(239, 68, 68, 0.1)',
    badgeBorder: 'rgba(239, 68, 68, 0.25)',
    defaultTitle: 'Quyết định chấm dứt hợp đồng lao động và thôi việc',
    defaultReason: 'Căn cứ vào Đơn xin chấm dứt hợp đồng lao động của người lao động và sự chấp thuận của Ban Giám Đốc.',
    backUrl: '/internal/decisions/termination',
    icon: <XCircle size={16} />
  },
  SALARY_ADJUSTMENT: {
    name: 'Tăng / Giảm lương',
    pageTitle: 'Soạn Thảo Quyết Định Điều Chỉnh Mức Lương',
    subDesc: 'Xét duyệt tăng lương định kỳ hoặc điều chỉnh mức thu nhập theo kết quả đánh giá KPI',
    badgeColor: '#7c3aed',
    badgeBg: 'rgba(124, 58, 237, 0.1)',
    badgeBorder: 'rgba(124, 58, 237, 0.25)',
    defaultTitle: 'Quyết định điều chỉnh mức lương định kỳ',
    defaultReason: 'Căn cứ vào kết quả đánh giá năng lực và hiệu suất hoàn thành tốt nhiệm vụ.',
    backUrl: '/internal/decisions/salary',
    icon: <DollarSign size={16} />
  },
  REWARD: {
    name: 'Khen thưởng',
    pageTitle: 'Soạn Thảo Quyết Định Khen Thưởng',
    subDesc: 'Khen thưởng cá nhân hoặc tập thể có thành tích đột xuất, xuất sắc trong công việc',
    badgeColor: '#f59e0b',
    badgeBg: 'rgba(245, 158, 11, 0.1)',
    badgeBorder: 'rgba(245, 158, 11, 0.25)',
    defaultTitle: 'Quyết định khen thưởng thành tích xuất sắc',
    defaultReason: 'Căn cứ vào thành tích đóng góp nổi bật và cống hiến xuất sắc trong phong trào thi đua và dự án.',
    backUrl: '/internal/decisions/reward',
    icon: <Award size={16} />
  },
  DISCIPLINE: {
    name: 'Kỷ luật nhân sự',
    pageTitle: 'Soạn Thảo Quyết Định Kỷ Luật Lao Động',
    subDesc: 'Thi hành biện pháp chế tài đối với các hành vi vi phạm nội quy, quy chế công ty',
    badgeColor: '#dc2626',
    badgeBg: 'rgba(220, 38, 38, 0.1)',
    badgeBorder: 'rgba(220, 38, 38, 0.25)',
    defaultTitle: 'Quyết định thi hành kỷ luật nhân sự',
    defaultReason: 'Căn cứ vào biên bản họp xét kỷ luật của Hội đồng Kỷ luật Công ty về hành vi vi phạm nội quy lao động.',
    backUrl: '/internal/decisions/discipline',
    icon: <ShieldAlert size={16} />
  },
  RECRUITMENT: {
    name: 'Tiếp nhận chính thức',
    pageTitle: 'Soạn Thảo Quyết Định Tiếp Nhận Nhân Sự Chính Thức',
    subDesc: 'Công nhận hoàn thành thử việc và tiếp nhận nhân sự chính thức vào biên chế Công ty',
    badgeColor: '#2563eb',
    badgeBg: 'rgba(37, 99, 235, 0.1)',
    badgeBorder: 'rgba(37, 99, 235, 0.25)',
    defaultTitle: 'Quyết định tiếp nhận nhân sự chính thức',
    defaultReason: 'Căn cứ vào kết quả đánh giá đạt yêu cầu sau thời gian thử việc và đề xuất của Trưởng bộ phận.',
    backUrl: '/internal/decisions/all',
    icon: <UserCheck size={16} />
  }
};

export const DecisionCreate = () => {
  const navigate = useNavigate();
  const { id: editId } = useParams();
  const isEditMode = Boolean(editId);
  const [searchParams] = useSearchParams();
  const paramType = searchParams.get('type');
  const paramEmpId = searchParams.get('employeeId');

  const currentConfig = paramType && DECISION_CONFIG[paramType] ? DECISION_CONFIG[paramType] : null;

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const initialType = currentConfig ? paramType : (paramType || 'SALARY_ADJUSTMENT');
  const initialTitle = currentConfig ? currentConfig.defaultTitle : 'Quyết định điều chỉnh mức lương định kỳ';
  const initialReason = currentConfig ? currentConfig.defaultReason : 'Căn cứ vào kết quả đánh giá năng lực và hiệu suất hoàn thành tốt nhiệm vụ.';

  const [formData, setFormData] = useState({
    decisionNumber: '',
    title: initialTitle,
    type: initialType,
    employeeId: paramEmpId || '',
    oldSalary: 0,
    newSalary: '',
    oldDepartmentId: '',
    newDepartmentId: '',
    oldPositionId: '',
    newPositionId: '',
    reason: initialReason,
    effectiveDate: new Date().toLocaleDateString('en-CA'),
    signBy: 'Ban Giám Đốc',
    fileUrl: '',
    rewardAmount: '',
    disciplineForm: initialType === 'DISCIPLINE' ? 'Khiển trách' : '',
    disciplineDuration: initialType === 'DISCIPLINE' ? '03 tháng' : '',
    status: 'PENDING'
  });

  const selectedEmp = employees.find(e => e.id === formData.employeeId);
  const newDeptObj = departments.find(d => d.id === formData.newDepartmentId);
  const newPosObj = positions.find(p => p.id === formData.newPositionId);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [empRes, deptRes, posRes, decRes] = await Promise.all([
          axios.get('/api/employees'),
          axios.get('/api/departments'),
          axios.get('/api/positions'),
          axios.get('/api/decisions')
        ]);
        const activeEmps = empRes.data.filter(e => e.status !== 'RESIGNED');
        setEmployees(activeEmps);
        setDepartments(deptRes.data);
        setPositions(posRes.data);

        // Auto generate decision number (or load existing draft in edit mode)
        if (isEditMode && editId) {
          const existingRes = await axios.get(`/api/decisions/${editId}`);
          const d = existingRes.data;
          if (d.status !== 'DRAFT') {
            toast.error('Chỉ có thể chỉnh sửa quyết định đang ở trạng thái Bản nháp!');
            navigate(`/internal/decisions/${editId}`, { replace: true });
            return;
          }
          setFormData({
            decisionNumber: d.decisionNumber || '',
            title: d.title || '',
            type: d.type || 'SALARY_ADJUSTMENT',
            employeeId: d.employeeId || '',
            oldSalary: d.oldSalary ? Number(d.oldSalary) : 0,
            newSalary: d.newSalary ? String(Number(d.newSalary)) : '',
            oldDepartmentId: d.oldDepartmentId || '',
            newDepartmentId: d.newDepartmentId || '',
            oldPositionId: d.oldPositionId || '',
            newPositionId: d.newPositionId || '',
            reason: d.reason || '',
            effectiveDate: d.effectiveDate ? new Date(d.effectiveDate).toLocaleDateString('en-CA') : new Date().toLocaleDateString('en-CA'),
            signBy: d.signBy || 'Ban Giám Đốc',
            fileUrl: d.fileUrl || '',
            rewardAmount: d.rewardAmount ? String(Number(d.rewardAmount)) : '',
            disciplineForm: d.type === 'DISCIPLINE' ? (d.disciplineForm || 'Khiển trách') : '',
            disciplineDuration: d.type === 'DISCIPLINE' ? (d.disciplineDuration || '') : '',
            status: d.status || 'DRAFT'
          });
        } else {
          const year = new Date().getFullYear();
          const nextNum = (decRes.data?.length || 0) + 1;

          let initOldSalary = 0;
          let initOldDept = '';
          let initOldPos = '';

          if (paramEmpId) {
            const matchedEmp = activeEmps.find(e => e.id === paramEmpId);
            if (matchedEmp) {
              const activeContract = matchedEmp.contracts?.find(c => c.status === 'ACTIVE') || matchedEmp.contracts?.[0];
              initOldSalary = activeContract?.baseSalary ? Number(activeContract.baseSalary) : 0;
              initOldDept = matchedEmp.departmentId || '';
              initOldPos = matchedEmp.positionId || '';
            }
          }

          setFormData(prev => ({
            ...prev,
            decisionNumber: `QĐ-${year}/${String(nextNum).padStart(3, '0')}/LLA`,
            employeeId: paramEmpId || prev.employeeId,
            oldSalary: initOldSalary || prev.oldSalary,
            oldDepartmentId: initOldDept || prev.oldDepartmentId,
            oldPositionId: initOldPos || prev.oldPositionId
          }));
        }
      } catch (err) {
        console.error(err);
        toast.error('Lỗi khi tải dữ liệu khởi tạo');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [paramEmpId, paramType, editId, isEditMode]);

  const handleEmployeeChange = (e) => {
    const empId = typeof e === 'string' ? e : (e?.target ? e.target.value : (e || ''));
    const emp = employees.find(item => item.id === empId);
    if (emp) {
      const activeContract = emp.contracts?.find(c => c.status === 'ACTIVE') || emp.contracts?.[0];
      const currentSalary = activeContract?.baseSalary ? Number(activeContract.baseSalary) : 0;
      setFormData(prev => ({
        ...prev,
        employeeId: empId,
        oldSalary: currentSalary,
        oldDepartmentId: emp.departmentId || '',
        oldPositionId: emp.positionId || '',
        newPositionId: (prev.type === 'PROMOTION' || prev.type === 'DEMOTION') && prev.newPositionId === emp.positionId ? '' : prev.newPositionId
      }));
    } else {
      setFormData(prev => ({ ...prev, employeeId: empId, oldSalary: 0, oldDepartmentId: '', oldPositionId: '' }));
    }
  };

  const handleTypeChange = (e) => {
    const newType = e.target.value;
    const cfg = DECISION_CONFIG[newType];
    setFormData(prev => ({
      ...prev,
      type: newType,
      title: cfg ? cfg.defaultTitle : prev.title,
      reason: cfg ? cfg.defaultReason : prev.reason,
      newSalary: '',
      newDepartmentId: '',
      newPositionId: '',
      rewardAmount: '',
      disciplineForm: newType === 'DISCIPLINE' ? (prev.disciplineForm || 'Khiển trách') : '',
      disciplineDuration: newType === 'DISCIPLINE' ? (prev.disciplineDuration || '03 tháng') : ''
    }));
  };

  const handleSelectPositionWithDeptSync = (posId) => {
    const matchedPos = positions.find(p => p.id === posId);
    setFormData(prev => ({
      ...prev,
      newPositionId: posId,
      ...(matchedPos?.departmentId ? { newDepartmentId: matchedPos.departmentId } : {})
    }));
  };

  const handleDisciplineFormChange = (e) => {
    const form = e.target.value;
    let duration = '';
    if (form === 'Khiển trách') {
      duration = '03 tháng';
    } else if (form.includes('Kéo dài')) {
      duration = '06 tháng';
    } else {
      // Cách chức hoặc Sa thải -> không có thời hạn chấp hành
      duration = '';
    }
    setFormData(prev => ({
      ...prev,
      disciplineForm: form,
      disciplineDuration: duration,
      newPositionId: form === 'Cách chức' ? prev.newPositionId : ''
    }));
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      return toast.error('Dung lượng tệp đính kèm không được vượt quá 10MB');
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setFormData(prev => ({ ...prev, fileUrl: event.target.result }));
      toast.success('Đã tải lên tệp đính kèm!');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (statusTarget = 'PENDING') => {
    if (submitting) return;
    if (!formData.employeeId) return toast.error('Vui lòng chọn nhân sự áp dụng');
    if (!formData.title?.trim()) return toast.error('Vui lòng nhập trích yếu quyết định');

    if (formData.type === 'SALARY_ADJUSTMENT' && (!formData.newSalary || Number(formData.newSalary) <= 0)) {
      return toast.error('Vui lòng nhập mức lương mới hợp lệ (> 0)');
    }
    if (formData.newSalary !== '' && formData.newSalary !== null && Number(formData.newSalary) <= 0) {
      return toast.error('Mức lương mới phải lớn hơn 0');
    }
    if (formData.type === 'REWARD' && (!formData.rewardAmount || Number(formData.rewardAmount) <= 0)) {
      return toast.error('Vui lòng nhập số tiền khen thưởng hợp lệ (> 0)');
    }
    if ((formData.type === 'PROMOTION' || formData.type === 'DEMOTION') && !formData.newPositionId) {
      return toast.error('Vui lòng chọn chức vụ / vị trí mới');
    }
    if (formData.type === 'DISCIPLINE' && formData.disciplineForm === 'Cách chức' && !formData.newPositionId) {
      return toast.error('Vui lòng chọn vị trí chức danh mới sau khi cách chức!');
    }
    if (formData.type === 'TRANSFER' && !formData.newDepartmentId && !formData.newPositionId) {
      return toast.error('Vui lòng chọn Phòng ban tiếp nhận hoặc Vị trí chức danh mới cần điều chuyển!');
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        rewardAmount: formData.type === 'REWARD' ? formData.rewardAmount : null,
        disciplineForm: formData.type === 'DISCIPLINE' ? formData.disciplineForm : null,
        disciplineDuration: formData.type === 'DISCIPLINE' ? formData.disciplineDuration : null,
        status: statusTarget
      };
      if (isEditMode && editId) {
        await axios.put(`/api/decisions/${editId}`, payload);
        toast.success(statusTarget === 'DRAFT' ? 'Đã cập nhật bản nháp quyết định thành công!' : 'Đã cập nhật và gửi quyết định chờ phê duyệt!');
      } else {
        await axios.post('/api/decisions', payload);
        toast.success(statusTarget === 'DRAFT' ? 'Đã lưu bản nháp quyết định thành công!' : 'Đã tạo và gửi quyết định chờ phê duyệt!');
      }

      const targetUrl = currentConfig?.backUrl || '/internal/decisions/all';
      navigate(targetUrl);
    } catch (error) {
      toast.error(error.response?.data?.error || (isEditMode ? 'Lỗi khi cập nhật quyết định' : 'Lỗi khi tạo quyết định'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Đang khởi tạo trang soạn thảo quyết định...</div>;
  }

  const effectiveDateObj = new Date(formData.effectiveDate || new Date());
  const activeConfig = DECISION_CONFIG[formData.type] || currentConfig;

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        leftActions={
          <button
            onClick={() => navigate(currentConfig?.backUrl || '/internal/decisions/all')}
            className="btn btn-outline"
            style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}
          >
            <ArrowLeft size={16} /> {currentConfig ? currentConfig.name : 'Danh sách'}
          </button>
        }
        icon={<FileSignature size={20} />}
        iconColor={activeConfig?.badgeColor || '#2563EB'}
        iconBg={activeConfig?.badgeBg || '#EFF6FF'}
        title={currentConfig ? currentConfig.pageTitle : 'Soạn Thảo Quyết Định Mới'}
        badge={
          activeConfig ? (
            <span className="badge" style={{ backgroundColor: activeConfig.badgeBg, color: activeConfig.badgeColor, border: `1px solid ${activeConfig.badgeBorder}`, fontSize: '0.75rem', fontWeight: 700 }}>
              {activeConfig.name}
            </span>
          ) : null
        }
        subtitle={currentConfig ? currentConfig.subDesc : 'Điền đầy đủ thông tin để khởi tạo văn bản quyết định trình Ban Giám Đốc phê duyệt'}
      />

      {/* 2. Bố cục 2 Cột (Split-View): Trái Nhập Liệu - Phải Xem Trước Văn Bản Quyết Định Realtime */}
      <div className="resp-split" style={{ display: 'grid', gridTemplateColumns: 'minmax(480px, 1.15fr) minmax(420px, 1fr)', gap: '1.25rem', alignItems: 'flex-start' }}>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        
        {/* Card 1: Thông tin văn bản */}
        <div className="resp-card-pad" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.25rem' }}>
          <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} color="#2563EB" /> 1. Định danh & Loại quyết định
          </h4>

          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600, margin: 0 }}>Số hiệu quyết định</label>
                <span style={{ fontSize: '0.72rem', color: '#059669', backgroundColor: '#ECFDF5', padding: '1px 6px', borderRadius: '4px', fontWeight: 600, border: '1px solid #A7F3D0' }}>
                  Tự động sinh
                </span>
              </div>
              <input
                type="text"
                className="form-input"
                value={formData.decisionNumber || 'Đang tạo số tự động...'}
                readOnly
                style={{ backgroundColor: '#F8FAFC', color: '#1E293B', fontWeight: 700, cursor: 'not-allowed', border: '1px solid #CBD5E1' }}
                title="Hệ thống tự động sinh số hiệu văn bản theo quy chuẩn pháp lý"
              />
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Loại quyết định *</label>
              {currentConfig ? (
                /* Khi truy cập từ từng trang con: Khóa cố định chỉ hiển thị duy nhất 1 loại */
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 12px',
                  backgroundColor: currentConfig.badgeBg,
                  border: `1px solid ${currentConfig.badgeBorder}`,
                  borderRadius: '6px',
                  fontWeight: 700,
                  color: currentConfig.badgeColor,
                  fontSize: '0.875rem',
                  height: '38px'
                }}>
                  {currentConfig.icon}
                  <span>{currentConfig.name}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#64748B', marginLeft: 'auto' }}>(Cố định theo mục)</span>
                </div>
              ) : (
                /* Khi truy cập từ trang Tổng hợp: Cho phép chọn loại */
                <select
                  className="form-select"
                  value={formData.type}
                  onChange={handleTypeChange}
                >
                  <option value="PROMOTION">Bổ nhiệm chức vụ</option>
                  <option value="DEMOTION">Miễn nhiệm chức vụ</option>
                  <option value="TRANSFER">Điều chuyển công tác / Vị trí</option>
                  <option value="TERMINATION">Thôi việc / Chấm dứt HĐ</option>
                  <option value="SALARY_ADJUSTMENT">Điều chỉnh mức lương</option>
                  <option value="REWARD">Khen thưởng thành tích</option>
                  <option value="DISCIPLINE">Thi hành kỷ luật</option>
                  <option value="RECRUITMENT">Tiếp nhận nhân sự chính thức</option>
                </select>
              )}
            </div>
          </div>

          <div style={{ marginTop: '12px' }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Trích yếu văn bản (Tiêu đề) *</label>
            <input
              type="text"
              className="form-input"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="VD: Quyết định bổ nhiệm chức vụ mới..."
              required
            />
          </div>
        </div>

        {/* Card 2: Nhân sự áp dụng & Chi tiết biến động */}
        <div className="resp-card-pad" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.25rem' }}>
          <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <User size={18} color="#2563EB" /> 2. Nhân sự áp dụng & Chi tiết nội dung
          </h4>

          <div>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Nhân sự áp dụng quyết định *</label>
            <SearchableEmployeeSelect
              employees={employees}
              value={formData.employeeId}
              onChange={handleEmployeeChange}
              placeholder="-- Gõ tên, mã NV, phòng ban hoặc chức vụ để tìm nhanh --"
              required
            />
          </div>

          {/* Thông tin hồ sơ ban đầu của nhân sự */}
          {selectedEmp && (
            <div style={{ 
              marginTop: '10px',
              padding: '0.75rem 1rem', 
              borderRadius: '8px', 
              backgroundColor: '#F1F5F9', 
              border: '1px solid #E2E8F0',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '0.65rem',
              fontSize: '0.8rem'
            }}>
              <div>
                <div style={{ color: '#64748B', fontSize: '0.72rem' }}>Phòng ban hiện tại:</div>
                <div style={{ fontWeight: 600, color: '#1E293B' }}>{selectedEmp.department?.name || 'Chưa phân bổ'}</div>
              </div>
              <div>
                <div style={{ color: '#64748B', fontSize: '0.72rem' }}>Chức danh hiện tại:</div>
                <div style={{ fontWeight: 600, color: '#1E293B' }}>{selectedEmp.position?.title || 'Chưa bổ nhiệm'}</div>
              </div>
              <div>
                <div style={{ color: '#64748B', fontSize: '0.72rem' }}>Mức lương HĐLĐ hiện tại:</div>
                <div style={{ fontWeight: 700, color: '#047857' }}>
                  {Number(formData.oldSalary || 0).toLocaleString('vi-VN')} VNĐ/tháng
                </div>
              </div>
            </div>
          )}

          {/* DYNAMIC FIELDS THEO TỪNG LOẠI QUYẾT ĐỊNH */}
          <div style={{ marginTop: '14px' }}>
            
            {/* 1. TĂNG / GIẢM LƯƠNG */}
            {formData.type === 'SALARY_ADJUSTMENT' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px dashed #7C3AED' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#7C3AED', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <DollarSign size={16} /> Điều chỉnh Mức lương cơ bản
                </div>
                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Lương hợp đồng hiện tại</label>
                    <input
                      type="text"
                      className="form-input"
                      value={Number(formData.oldSalary || 0).toLocaleString('vi-VN') + ' VNĐ'}
                      disabled
                      style={{ backgroundColor: '#F1F5F9', color: '#047857', fontWeight: 700 }}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0F172A' }}>Mức lương mới (VNĐ) *</label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="VD: 15000000"
                      value={formData.newSalary}
                      onChange={(e) => setFormData({ ...formData, newSalary: e.target.value })}
                      style={{ fontWeight: 700, borderColor: '#7C3AED' }}
                      required
                    />
                  </div>
                </div>
                {formData.newSalary && (
                  <div style={{ marginTop: '8px', padding: '6px 10px', borderRadius: '6px', backgroundColor: '#F5F3FF', fontSize: '0.75rem', color: '#6D28D9', fontWeight: 600 }}>
                    ➔ Chênh lệch: {Number(formData.newSalary) - Number(formData.oldSalary || 0) >= 0 ? `Tăng +${(Number(formData.newSalary) - Number(formData.oldSalary || 0)).toLocaleString('vi-VN')} VNĐ` : `Giảm ${(Number(formData.newSalary) - Number(formData.oldSalary || 0)).toLocaleString('vi-VN')} VNĐ`}
                  </div>
                )}
              </div>
            )}

            {/* 2. BỔ NHIỆM */}
            {formData.type === 'PROMOTION' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px dashed #0284C7', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0284C7', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingUp size={16} /> Bổ nhiệm Chức vụ / Vị trí mới
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Chức vụ / Vị trí bổ nhiệm mới *</label>
                  <select
                    className="form-select"
                    value={formData.newPositionId}
                    onChange={(e) => handleSelectPositionWithDeptSync(e.target.value)}
                    required
                  >
                    <option value="">-- Chọn chức vụ bổ nhiệm mới --</option>
                    {positions
                      .filter(p => p.status === 'ACTIVE' || p.id === formData.newPositionId)
                      .map(p => {
                        const isCurrentPos = selectedEmp && p.id === selectedEmp.positionId;
                        return (
                          <option key={p.id} value={p.id} disabled={isCurrentPos}>
                            {p.title} ({p.department?.name || 'Toàn công ty'}){isCurrentPos ? ' — [Vị trí hiện tại]' : ''}
                          </option>
                        );
                      })}
                  </select>
                </div>

                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                  <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Mức lương hiện tại</label>
                      <input
                        type="text"
                        className="form-input"
                        value={Number(formData.oldSalary || 0).toLocaleString('vi-VN') + ' VNĐ'}
                        disabled
                        style={{ backgroundColor: '#F1F5F9', color: '#047857', fontWeight: 700 }}
                      />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Mức lương mới sau bổ nhiệm (VNĐ - Tùy chọn)</label>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="Để trống nếu giữ nguyên mức lương cũ"
                        value={formData.newSalary}
                        onChange={(e) => setFormData({ ...formData, newSalary: e.target.value })}
                        style={{ fontWeight: 700 }}
                      />
                    </div>
                  </div>
                  {formData.newSalary && (
                    <div style={{ fontSize: '0.75rem', color: '#0284C7', fontWeight: 600, marginTop: '6px' }}>
                      ➔ Lương mới: {Number(formData.newSalary).toLocaleString('vi-VN')} VNĐ/tháng (Chênh lệch: {Number(formData.newSalary) - Number(formData.oldSalary || 0) >= 0 ? '+' : ''}{(Number(formData.newSalary) - Number(formData.oldSalary || 0)).toLocaleString('vi-VN')} VNĐ)
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. MIỄN NHIỆM */}
            {formData.type === 'DEMOTION' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px dashed #EA580C', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#EA580C', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <RotateCcw size={16} /> Miễn nhiệm & Chuyển giao vị trí
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Vị trí / Chức danh mới sau miễn nhiệm *</label>
                  <select
                    className="form-select"
                    value={formData.newPositionId}
                    onChange={(e) => handleSelectPositionWithDeptSync(e.target.value)}
                    required
                  >
                    <option value="">-- Chọn vị trí mới sau miễn nhiệm --</option>
                    {positions
                      .filter(p => p.status === 'ACTIVE' || p.id === formData.newPositionId)
                      .map(p => {
                        const isCurrentPos = selectedEmp && p.id === selectedEmp.positionId;
                        return (
                          <option key={p.id} value={p.id} disabled={isCurrentPos}>
                            {p.title} ({p.department?.name || 'Toàn công ty'}){isCurrentPos ? ' — [Vị trí hiện tại]' : ''}
                          </option>
                        );
                      })}
                  </select>
                </div>

                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                  <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Mức lương hiện tại</label>
                      <input
                        type="text"
                        className="form-input"
                        value={Number(formData.oldSalary || 0).toLocaleString('vi-VN') + ' VNĐ'}
                        disabled
                        style={{ backgroundColor: '#F1F5F9', color: '#047857', fontWeight: 700 }}
                      />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Mức lương mới sau miễn nhiệm (VNĐ - Tùy chọn)</label>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="Để trống nếu giữ nguyên lương cũ"
                        value={formData.newSalary}
                        onChange={(e) => setFormData({ ...formData, newSalary: e.target.value })}
                        style={{ fontWeight: 700 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. THUYÊN CHUYỂN */}
            {formData.type === 'TRANSFER' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px dashed #10B981', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#10B981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ArrowRight size={16} /> Điều chuyển Công tác / Vị trí chuyên môn
                </div>
                
                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Đơn vị / Phòng ban tiếp nhận</label>
                    <select
                      className="form-select"
                      value={formData.newDepartmentId}
                      onChange={(e) => setFormData({ ...formData, newDepartmentId: e.target.value })}
                    >
                      <option value="">-- Giữ nguyên phòng ban hiện tại --</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                    <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                      (Hiện tại: {selectedEmp?.department?.name || 'Chưa gán'})
                    </span>
                  </div>

                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Vị trí / Chức danh mới</label>
                    <select
                      className="form-select"
                      value={formData.newPositionId}
                      onChange={(e) => setFormData({ ...formData, newPositionId: e.target.value })}
                    >
                      <option value="">-- Giữ nguyên chức danh hiện tại --</option>
                      {positions.map(p => (
                        <option key={p.id} value={p.id}>{p.title} ({p.department?.name || 'Toàn công ty'})</option>
                      ))}
                    </select>
                    <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                      (Hiện tại: {selectedEmp?.position?.title || 'Chưa có'})
                    </span>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569' }}>
                        Mức lương ban đầu (Hiện tại)
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        value={Number(formData.oldSalary || 0).toLocaleString('vi-VN') + ' VNĐ'}
                        disabled
                        style={{ backgroundColor: '#ECFDF5', color: '#047857', fontWeight: 700 }}
                      />
                    </div>

                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F172A' }}>
                        Mức lương mới sau điều chuyển (VNĐ)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100000"
                        className="form-input"
                        placeholder="Để trống nếu giữ nguyên mức lương"
                        value={formData.newSalary}
                        onChange={(e) => setFormData({ ...formData, newSalary: e.target.value })}
                        style={{ fontWeight: 700 }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 5. NGHỈ VIỆC */}
            {formData.type === 'TERMINATION' && (() => {
              const activeCt = selectedEmp?.contracts?.find(c => c.status === 'ACTIVE') || selectedEmp?.contracts?.[0];
              const ctType = activeCt?.contractType || 'OFFICIAL_1Y';
              const reqDays = ctType === 'INDEFINITE' ? 45 : (ctType === 'OFFICIAL_1Y' ? 30 : 3);
              const todayMs = new Date().setHours(0, 0, 0, 0);
              const effMs = formData.effectiveDate ? new Date(formData.effectiveDate).setHours(0, 0, 0, 0) : todayMs;
              const diffDays = Math.ceil((effMs - todayMs) / (1000 * 60 * 60 * 24));
              const isShort = diffDays < reqDays;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px dashed #EF4444', color: '#991B1B', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <XCircle size={16} color="#EF4444" /> Quy trình Chấm dứt Hợp đồng & Bàn giao thôi việc
                    </div>
                    <div>
                      Khi quyết định này được Ban Giám Đốc phê duyệt, hệ thống sẽ:
                    </div>
                    <ul style={{ margin: '4px 0 0 1.25rem', padding: 0, fontSize: '0.8rem', lineHeight: 1.5 }}>
                      <li>Khởi tạo bộ <strong>Checklist bàn giao 4 giai đoạn</strong> (Chuyên môn, IT BM-02, Hành chính, Nhân sự).</li>
                      <li>Tự động tính toán <strong>tiền thanh toán phép năm còn tồn</strong> (Điều 113 & 114 BLLĐ).</li>
                      <li>Khóa tài khoản truy cập hệ thống khi hoàn tất thủ tục thu hồi tài sản.</li>
                    </ul>
                  </div>

                  {selectedEmp && (
                    <div style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      backgroundColor: isShort ? '#FFFBEB' : '#F0FDF4',
                      border: `1px solid ${isShort ? '#FDE68A' : '#BBF7D0'}`,
                      color: isShort ? '#92400E' : '#166534',
                      fontSize: '0.8rem',
                      lineHeight: 1.45
                    }}>
                      {isShort ? (
                        <>
                          <strong>⚠ Cảnh báo thời hạn báo trước (Điều 35 BLLĐ 2019):</strong> Hợp đồng hiện hành ({ctType === 'INDEFINITE' ? 'Không xác định thời hạn' : ctType === 'OFFICIAL_1Y' ? 'Xác định thời hạn' : 'Thử việc'}) yêu cầu báo trước tối thiểu <strong>{reqDays} ngày</strong> (Ngày hiệu lực đang chọn cách hôm nay <strong>{Math.max(0, diffDays)} ngày</strong>). Vui lòng ghi rõ "Hai bên thỏa thuận chấm dứt HĐLĐ sớm" tại phần căn cứ nếu nghỉ trước hạn.
                        </>
                      ) : (
                        <>
                          <strong>✓ Đảm bảo thời hạn báo trước ({diffDays} ngày):</strong> Tuân thủ đúng quy định báo trước tối thiểu <strong>{reqDays} ngày</strong> theo Điều 35 Bộ luật Lao động 2019.
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 6. KHEN THƯỞNG */}
            {formData.type === 'REWARD' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#FFFBEB', border: '1px dashed #F59E0B' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#B45309', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Award size={16} /> Hình thức & Tiền thưởng Khen thưởng
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Số tiền thưởng bằng tiền mặt (VNĐ) *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    placeholder="VD: 5000000"
                    value={formData.rewardAmount}
                    onChange={(e) => setFormData({ ...formData, rewardAmount: e.target.value })}
                    style={{ fontWeight: 700 }}
                    required
                  />
                  <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                    (Tiền thưởng sẽ được tự động cộng vào kỳ tính lương tương ứng)
                  </span>
                </div>
              </div>
            )}

            {/* 7. TIẾP NHẬN NHÂN SỰ CHÍNH THỨC */}
            {formData.type === 'RECRUITMENT' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#EFF6FF', border: '1px dashed #2563EB', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#1D4ED8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <UserCheck size={16} /> Thông tin tiếp nhận chính thức (Chuyển ACTIVE)
                </div>
                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Phòng ban tiếp nhận</label>
                    <select
                      className="form-select"
                      value={formData.newDepartmentId}
                      onChange={(e) => setFormData({ ...formData, newDepartmentId: e.target.value })}
                    >
                      <option value="">-- Giữ nguyên phòng ban hiện tại --</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Chức danh chính thức</label>
                    <select
                      className="form-select"
                      value={formData.newPositionId}
                      onChange={(e) => setFormData({ ...formData, newPositionId: e.target.value })}
                    >
                      <option value="">-- Giữ nguyên chức danh hiện tại --</option>
                      {positions.map(p => (
                        <option key={p.id} value={p.id}>{p.title} ({p.department?.name || 'Toàn công ty'})</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Mức lương chính thức (VNĐ - Tùy chọn)</label>
                  <input
                    type="number"
                    min="1"
                    step="100000"
                    className="form-input"
                    placeholder="Để trống nếu giữ nguyên mức lương trên HĐ hiện tại"
                    value={formData.newSalary}
                    onChange={(e) => setFormData({ ...formData, newSalary: e.target.value })}
                    style={{ fontWeight: 700 }}
                  />
                </div>
              </div>
            )}

            {/* 8. KỶ LUẬT */}
            {formData.type === 'DISCIPLINE' && (
              <div style={{ padding: '1rem', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px dashed #DC2626', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#DC2626', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldAlert size={16} /> Hình thức Kỷ luật theo Bộ luật Lao động 2019
                </div>

                <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: (formData.disciplineForm === 'Cách chức' || formData.disciplineForm?.includes('Kéo dài') || formData.disciplineForm === 'Khiển trách') ? '1fr 1fr' : '1fr', gap: '12px' }}>
                  <div>
                    <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Hình thức kỷ luật *</label>
                    <select
                      className="form-select"
                      value={formData.disciplineForm}
                      onChange={handleDisciplineFormChange}
                    >
                      {DISCIPLINE_FORMS.map((form, i) => (
                        <option key={i} value={form}>{form}</option>
                      ))}
                    </select>
                  </div>

                  {/* 1. Khiển trách: Cố định 3 tháng theo Điều 126 BLLĐ */}
                  {formData.disciplineForm === 'Khiển trách' && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Thời hiệu xóa kỷ luật (Điều 126 BLLĐ)</label>
                      <input
                        type="text"
                        className="form-input"
                        disabled
                        value="03 tháng (Đương nhiên xóa kỷ luật nếu không tái phạm)"
                        style={{ backgroundColor: '#F8FAFC', color: '#475569', fontSize: '0.8rem', fontWeight: 600 }}
                      />
                    </div>
                  )}

                  {/* 2. Kéo dài thời hạn nâng lương: Tối đa 6 tháng */}
                  {formData.disciplineForm?.includes('Kéo dài') && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Thời hạn hoãn nâng lương (Tối đa 6 tháng) *</label>
                      <select
                        className="form-select"
                        value={formData.disciplineDuration || '06 tháng'}
                        onChange={(e) => setFormData({ ...formData, disciplineDuration: e.target.value })}
                        required
                      >
                        <option value="03 tháng">03 tháng</option>
                        <option value="06 tháng">06 tháng (Tối đa theo Điều 124 BLLĐ)</option>
                      </select>
                    </div>
                  )}

                  {/* 3. Cách chức: Chọn vị trí mới */}
                  {formData.disciplineForm === 'Cách chức' && (
                    <div>
                      <label className="form-label" style={{ fontSize: '0.75rem', fontWeight: 600, color: '#DC2626' }}>Vị trí chức danh mới sau khi cách chức *</label>
                      <select
                        className="form-select"
                        value={formData.newPositionId}
                        onChange={(e) => handleSelectPositionWithDeptSync(e.target.value)}
                        style={{ borderColor: '#DC2626' }}
                        required
                      >
                        <option value="">-- Chọn chức danh đảm nhiệm mới --</option>
                        {positions
                          .filter(p => p.status === 'ACTIVE' || p.id === formData.newPositionId)
                          .map(p => {
                            const isCurrentPos = p.id === selectedEmp?.positionId;
                            return (
                              <option key={p.id} value={p.id} disabled={isCurrentPos}>
                                {p.title} {isCurrentPos ? '— [Vị trí hiện tại bị cách chức]' : `(${p.department?.name || 'Công ty'})`}
                              </option>
                            );
                          })}
                      </select>
                    </div>
                  )}
                </div>

                {/* Hướng dẫn khi chọn Cách chức */}
                {formData.disciplineForm === 'Cách chức' && (
                  <div style={{ backgroundColor: '#FFF1F2', border: '1px solid #FECDD3', borderRadius: '6px', padding: '8px 12px', fontSize: '0.78rem', color: '#9F1239', lineHeight: 1.45 }}>
                    <strong>⚠ Lưu ý nghiệp vụ Cách chức:</strong> Nhân sự sẽ bị tước bỏ quyền quản lý của chức vụ hiện tại ({selectedEmp?.position?.title || 'Quản lý'}), giáng cấp chuyển về chức danh mới và hệ thống sẽ tự động thu hồi các quyền phê duyệt (Manager). <em>Không áp dụng thời hạn kỷ luật tạm thời.</em>
                  </div>
                )}

                {/* Thông báo chế tài Sa thải */}
                {formData.disciplineForm?.includes('Sa thải') && (
                  <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '6px', padding: '10px 14px', fontSize: '0.8rem', color: '#991B1B', lineHeight: 1.5 }}>
                    <div style={{ fontWeight: 700, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <XCircle size={16} color="#DC2626" /> Chế tài Sa thải - Chấm dứt Hợp đồng Lao động (Điều 125 BLLĐ 2019)
                    </div>
                    <div>
                      Áp dụng chấm dứt quan hệ lao động kể từ ngày hiệu lực ({formData.effectiveDate ? formatDate(formData.effectiveDate) : 'ngày ký'}). Khi quyết định được Ban Giám Đốc phê duyệt, hệ thống sẽ <strong>tự động chuyển trạng thái nhân sự thôi việc</strong> và kích hoạt <strong>Checklist bàn giao 4 bên BM-02 (13 đầu việc)</strong>. <em>Hình thức sa thải không có thời hạn chấp hành.</em>
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>

        {/* Card 3: Thẩm quyền & Pháp lý */}
        <div className="resp-card-pad" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '1.25rem' }}>
          <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} color="#2563EB" /> 3. Hiệu lực, Thẩm quyền ký & Tệp đính kèm
          </h4>

          <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Ngày bắt đầu có hiệu lực *</label>
              <DateInput
                className="form-input"
                value={formData.effectiveDate}
                onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Cấp có thẩm quyền ký quyết định *</label>
              <select
                className="form-select"
                value={formData.signBy}
                onChange={(e) => setFormData({ ...formData, signBy: e.target.value })}
              >
                {AUTHORITIES.map((auth, i) => (
                  <option key={i} value={auth}>{auth}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: '12px' }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Căn cứ pháp lý & Lý do ban hành *</label>
            <textarea
              className="form-input"
              rows={3}
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              placeholder="VD: Căn cứ vào kết quả đánh giá năng lực công tác và yêu cầu nhiệm vụ..."
              required
            />
          </div>

          {/* Tệp scan đính kèm */}
          <div style={{ marginTop: '12px' }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Tệp văn bản scan hoặc PDF đính kèm (Tùy chọn)</label>
            {formData.fileUrl ? (
              <div style={{ border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px', backgroundColor: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '12px' }}>
                {String(formData.fileUrl).startsWith('data:application/pdf') ? (
                  <div style={{ width: '56px', height: '56px', borderRadius: '6px', border: '1px solid #FECACA', backgroundColor: '#FEF2F2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.75rem' }}>
                    PDF
                  </div>
                ) : (
                  <img src={formData.fileUrl} alt="Scan QĐ" style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #CBD5E1' }} />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0F172A', display: 'block' }}>Đã đính kèm tệp văn bản</span>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, fileUrl: '' }))}
                    style={{ fontSize: '0.78rem', color: '#EF4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginTop: '3px' }}
                  >
                    Xóa & Tải tệp khác
                  </button>
                </div>
              </div>
            ) : (
              <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '14px', border: '2px dashed #CBD5E1', borderRadius: '8px', backgroundColor: '#F8FAFC', cursor: 'pointer', gap: '4px' }}>
                <UploadCloud size={20} color="#2563EB" />
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#2563EB' }}>Chọn ảnh scan hoặc tài liệu đính kèm</span>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>PNG, JPG, PDF (Tối đa 10MB)</span>
                <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={handleFileUpload} />
              </label>
            )}
          </div>
        </div>

        {/* Action Buttons ở cuối trang */}
        <div className="resp-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingBottom: '2rem' }}>
          <button
            type="button"
            onClick={() => navigate(currentConfig?.backUrl || '/internal/decisions/all')}
            className="btn btn-outline"
            style={{ padding: '8px 20px', fontSize: '0.875rem' }}
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('DRAFT')}
            className="btn btn-outline"
            style={{ padding: '8px 20px', fontSize: '0.875rem', borderColor: '#93C5FD', color: '#2563EB', fontWeight: 600 }}
          >
            <Save size={15} style={{ display: 'inline', marginRight: '5px' }} />
            Lưu Bản Nháp
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('PENDING')}
            className="btn btn-primary"
            style={{ padding: '8px 24px', fontSize: '0.875rem', fontWeight: 600 }}
          >
            <CheckCircle2 size={16} style={{ display: 'inline', marginRight: '6px' }} />
            Gửi Phê Duyệt
          </button>
        </div>

      </div>

      {/* CỘT PHẢI: KHUNG XEM TRƯỚC VĂN BẢN HÀNH CHÍNH REALTIME (LIVE DOCUMENT PREVIEW) */}
      <div className="resp-split-aside" style={{
        position: 'sticky',
        top: '16px',
        backgroundColor: '#FFFFFF',
        borderRadius: '12px',
        border: '1px solid #CBD5E1',
        boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
        overflow: 'hidden'
      }}>
        <div className="resp-wrap" style={{
          padding: '0.75rem 1.25rem',
          backgroundColor: '#0F172A',
          color: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.8rem',
          fontWeight: 700
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={16} color="#38BDF8" />
            <span>BẢN XEM TRƯỚC VĂN BẢN HÀNH CHÍNH (REALTIME A4)</span>
          </div>
          <span style={{ fontSize: '0.7rem', backgroundColor: 'rgba(56, 189, 248, 0.15)', color: '#38BDF8', padding: '2px 8px', borderRadius: '999px' }}>
            Tự động điền dữ liệu
          </span>
        </div>

        <div className="resp-doc-a4 resp-page-unlock" style={{
          padding: '1.75rem 2rem',
          backgroundColor: '#FCFBF9',
          color: '#0F172A',
          fontFamily: '"Times New Roman", Times, serif',
          fontSize: '0.92rem',
          lineHeight: 1.6,
          maxHeight: 'calc(100vh - 95px)',
          overflowY: 'auto'
        }}>
          {/* Quốc hiệu & Tên công ty */}
          <div className="resp-doc-a4-header" style={{ display: 'grid', gridTemplateColumns: '1fr 1.15fr', gap: '10px', textAlign: 'center', marginBottom: '1.25rem' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', textTransform: 'uppercase' }}>CÔNG TY TNHH LLA</div>
              <div style={{ fontSize: '0.8rem', borderBottom: '1px solid #475569', display: 'inline-block', paddingBottom: '2px', marginTop: '2px' }}>
                Số: <strong>{formData.decisionNumber || 'QĐ-2026/.../LLA'}</strong>
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', textTransform: 'uppercase' }}>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
              <div style={{ fontWeight: 700, fontSize: '0.84rem', borderBottom: '1px solid #0F172A', display: 'inline-block', paddingBottom: '2px' }}>
                Độc lập - Tự do - Hạnh phúc
              </div>
              <div style={{ fontSize: '0.78rem', fontStyle: 'italic', marginTop: '4px', color: '#334155' }}>
                Hà Nội, ngày {formData.effectiveDate ? new Date(formData.effectiveDate).getDate() : new Date().getDate()} tháng {formData.effectiveDate ? new Date(formData.effectiveDate).getMonth() + 1 : new Date().getMonth() + 1} năm {formData.effectiveDate ? new Date(formData.effectiveDate).getFullYear() : new Date().getFullYear()}
              </div>
            </div>
          </div>

          {/* Tiêu đề Quyết định */}
          <div style={{ textAlign: 'center', margin: '1.25rem 0' }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '0.03em' }}>QUYẾT ĐỊNH</div>
            <div style={{ fontSize: '0.92rem', fontWeight: 700, marginTop: '2px' }}>
              V/v: {formData.title || 'Ban hành quyết định nhân sự'}
            </div>
            <div style={{ width: '120px', height: '1px', backgroundColor: '#0F172A', margin: '8px auto 0' }} />
          </div>

          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.92rem', marginBottom: '0.85rem', textTransform: 'uppercase' }}>
            {formData.signBy || 'BAN GIÁM ĐỐC'} CÔNG TY TNHH LLA
          </div>

          {/* Căn cứ pháp lý */}
          <div style={{ fontStyle: 'italic', fontSize: '0.86rem', marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div>- Căn cứ Bộ luật Lao động nước CHXHCN Việt Nam năm 2019;</div>
            <div>- Căn cứ Điều lệ tổ chức và Quy chế Quản trị Nhân sự của Công ty TNHH LLA;</div>
            <div>- Căn cứ đề xuất của Trưởng phòng Nhân sự ({formData.reason || 'Theo yêu cầu công tác'});</div>
          </div>

          <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.98rem', margin: '0.85rem 0' }}>
            QUYẾT ĐỊNH:
          </div>

          {/* Nội dung các Điều khoản */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.88rem', textAlign: 'justify' }}>
            <div>
              <strong>Điều 1.</strong> Nay {
                formData.type === 'PROMOTION' ? 'bổ nhiệm' :
                formData.type === 'DEMOTION' ? 'miễn nhiệm và bố trí công tác đối với' :
                formData.type === 'TRANSFER' ? 'điều chuyển công tác đối với' :
                formData.type === 'SALARY_ADJUSTMENT' ? 'điều chỉnh mức lương cơ bản đối với' :
                formData.type === 'TERMINATION' ? 'chấm dứt Hợp đồng lao động và giải quyết thôi việc đối với' :
                formData.type === 'REWARD' ? 'khen thưởng thành tích xuất sắc đối với' :
                formData.type === 'RECRUITMENT' ? 'công nhận hoàn thành thử việc và tiếp nhận chính thức đối với' :
                formData.type === 'DISCIPLINE' ? (
                  formData.disciplineForm === 'Cách chức' ? 'thi hành kỷ luật cách chức đối với' :
                  formData.disciplineForm?.includes('Sa thải') ? 'thi hành kỷ luật sa thải và chấm dứt HĐLĐ đối với' :
                  'thi hành kỷ luật lao động đối với'
                ) :
                'thi hành kỷ luật lao động đối với'
              } ông/bà:{' '}
              <strong style={{ color: '#1D4ED8' }}>{selectedEmp ? `${selectedEmp.fullName} (Mã NV: ${selectedEmp.code})` : '................................................'}</strong>
              {selectedEmp ? `, hiện đang công tác tại bộ phận ${selectedEmp.department?.name || 'Văn phòng'} với chức danh ${selectedEmp.position?.title || 'Chuyên viên'}.` : '.'}
            </div>

            <div>
              <strong>Điều 2.</strong> Nội dung chi tiết và chế độ áp dụng kể từ ngày{' '}
              <strong>{formData.effectiveDate ? formatDate(formData.effectiveDate) : '.../.../2026'}</strong>:
              <div style={{ paddingLeft: '0.75rem', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {(formData.type === 'PROMOTION' || formData.type === 'DEMOTION' || formData.type === 'TRANSFER' || formData.type === 'RECRUITMENT') && (
                  <>
                    <div>• Đơn vị công tác mới: <strong>{departments.find(d => d.id === formData.newDepartmentId)?.name || selectedEmp?.department?.name || 'Giữ nguyên đơn vị hiện tại'}</strong></div>
                    <div>• Chức danh đảm nhiệm mới: <strong>{positions.find(p => p.id === formData.newPositionId)?.title || selectedEmp?.position?.title || 'Theo phân công'}</strong></div>
                  </>
                )}
                {(formData.newSalary || formData.type === 'SALARY_ADJUSTMENT') && (
                  <div>
                    • Mức lương cơ bản mới: <strong style={{ color: '#047857' }}>{Number(formData.newSalary || formData.oldSalary || 0).toLocaleString('vi-VN')} VNĐ/tháng</strong>
                    {formData.oldSalary ? ` (Mức lương cũ: ${Number(formData.oldSalary).toLocaleString('vi-VN')} VNĐ/tháng)` : ''}.
                  </div>
                )}
                {formData.type === 'REWARD' && (
                  <div>• Mức tiền thưởng khen thưởng: <strong style={{ color: '#B45309' }}>{Number(formData.rewardAmount || 0).toLocaleString('vi-VN')} VNĐ</strong> (Cộng vào kỳ lương hiện hành).</div>
                )}
                {formData.type === 'DISCIPLINE' && (
                  <div>
                    • Hình thức kỷ luật: <strong style={{ color: '#DC2626' }}>{formData.disciplineForm}</strong>
                    {formData.disciplineForm === 'Khiển trách' && <span> (Thời hiệu xóa kỷ luật: 03 tháng theo Điều 126 BLLĐ 2019)</span>}
                    {formData.disciplineForm?.includes('Kéo dài') && <span> (Thời hạn hoãn nâng lương: <strong>{formData.disciplineDuration || '06 tháng'}</strong> theo Điều 124 BLLĐ 2019)</span>}
                    {formData.disciplineForm === 'Cách chức' && (
                      <span>
                        . Chức danh đảm nhiệm mới sau khi cách chức: <strong style={{ color: '#1D4ED8' }}>{positions.find(p => p.id === formData.newPositionId)?.title || 'Chuyên viên'}</strong> (Thu hồi chức vụ quản lý {selectedEmp?.position?.title || 'hiện tại'})
                      </span>
                    )}
                    {formData.disciplineForm?.includes('Sa thải') && (
                      <span style={{ color: '#DC2626' }}> (Chấm dứt HĐLĐ kể từ ngày hiệu lực, yêu cầu hoàn tất bàn giao BM-02 và giải quyết thôi việc theo Điều 125 BLLĐ 2019)</span>
                    )}
                    .
                  </div>
                )}
                {formData.type === 'TERMINATION' && (
                  <div>• Trách nhiệm bàn giao: Ông/bà <strong>{selectedEmp?.fullName || '...'}</strong> có trách nhiệm hoàn thành bàn giao công việc, hồ sơ và hoàn trả trang thiết bị công ty (Mẫu BM-02) trước ngày nghỉ chính thức để Phòng Nhân sự – Kế toán thanh toán lương và chốt sổ BHXH theo quy định.</div>
                )}
              </div>
            </div>

            <div>
              <strong>Điều 3.</strong> Quyết định này có hiệu lực kể từ ngày ký. Phòng Hành chính - Nhân sự, Phòng Tài chính - Kế toán, Trưởng các bộ phận liên quan và ông/bà <strong>{selectedEmp?.fullName || '....................'}</strong> chịu trách nhiệm thi hành Quyết định này./.
            </div>
          </div>

          {/* Chữ ký & Nơi nhận */}
          <div className="resp-doc-a4-sig" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem', fontSize: '0.82rem' }}>
            <div>
              <div style={{ fontWeight: 700, fontStyle: 'italic' }}>Nơi nhận:</div>
              <div>- Như Điều 3 (để thi hành);</div>
              <div>- Lưu: VT, HSNS LLA.</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 700, textTransform: 'uppercase' }}>TM. {formData.signBy || 'BAN GIÁM ĐỐC'}</div>
              <div style={{ fontSize: '0.75rem', fontStyle: 'italic', color: '#64748B' }}>(Ký, ghi rõ họ tên và đóng dấu)</div>
              <div style={{ height: '55px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ border: '1.5px dashed #EF4444', color: '#EF4444', padding: '2px 10px', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 700, transform: 'rotate(-4deg)' }}>
                  ĐANG SOẠN THẢO • CÔNG TY TNHH LLA
                </span>
              </div>
              <div style={{ fontWeight: 700 }}>{formData.signBy || 'Ban Giám Đốc'}</div>
            </div>
          </div>
        </div>
      </div>

      </div>

    </div>
  );
};
