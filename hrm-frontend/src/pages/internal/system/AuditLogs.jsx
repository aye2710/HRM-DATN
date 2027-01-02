import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import * as XLSX from 'xlsx';
import {
  ShieldAlert, Search, Plus, RefreshCw, Eye, X, Check,
  Shield, FileSpreadsheet, Activity, Clock, Lock, Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { TablePagination } from '../../../components/common/TablePagination';
import { formatDateTime, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

const sanitizeExcelCell = (val) => {
  const s = String(val ?? '—');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

const MODULE_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'SECURITY', label: 'Bảo mật & Hệ thống' },
  { key: 'HR', label: 'Nhân sự & Hợp đồng' },
  { key: 'ATTENDANCE', label: 'Chấm công & OT' },
  { key: 'LEAVE', label: 'Nghỉ phép' },
  { key: 'PAYROLL', label: 'Lương thưởng' },
  { key: 'KPI', label: 'Đánh giá KPI' },
  { key: 'RECRUITMENT', label: 'Tuyển dụng' },
  { key: 'ASSET', label: 'Tài sản & Thiết bị' }
];

const ACTION_GROUP_TABS = [
  { key: 'ALL', label: 'Tất cả thao tác' },
  { key: 'CREATE', label: 'Thêm mới / Cấp' },
  { key: 'UPDATE', label: 'Chỉnh sửa / Điều chuyển' },
  { key: 'APPROVE', label: 'Phê duyệt / Khóa' },
  { key: 'DELETE', label: 'Xóa / Từ chối' },
  { key: 'SECURITY', label: 'Bảo mật & Đăng nhập' }
];

const TABLE_LABEL_MAP = {
  Account: 'Tài khoản ESS',
  Role: 'Vai trò RBAC',
  RolePermission: 'Phân quyền vai trò',
  SystemSetting: 'Tham số hệ thống',
  MANUAL_ENTRY: 'Ghi chú kiểm toán',
  Employee: 'Hồ sơ nhân viên',
  Contract: 'Hợp đồng lao động',
  Department: 'Phòng ban / Tổ chức',
  Position: 'Chức vụ',
  Decision: 'Quyết định nhân sự',
  Attendance: 'Chấm công',
  AttendanceAdjustment: 'Giải trình công',
  Shift: 'Ca làm việc',
  Holiday: 'Ngày lễ',
  LeaveRequest: 'Đơn nghỉ phép',
  LeavePolicy: 'Chính sách phép',
  LeaveTypeConfig: 'Loại nghỉ phép',
  OTRequest: 'Làm thêm giờ (OT)',
  PayrollPeriod: 'Kỳ bảng lương',
  Payslip: 'Phiếu lương',
  KPI: 'Mục tiêu KPI',
  KPITemplate: 'Mẫu KPI',
  PerformanceReview: 'Đánh giá KPI',
  ReviewCycle: 'Chu kỳ đánh giá',
  JobPosting: 'Tin tuyển dụng',
  Candidate: 'Ứng viên',
  InterviewRound: 'Phỏng vấn',
  JobOffer: 'Thư mời Offer',
  PreOnboardingProfile: 'Hội nhập nhân viên mới',
  Asset: 'Tài sản thiết bị',
  AssetAssignment: 'Cấp phát tài sản'
};

const getTableLabel = (tableName = '') => TABLE_LABEL_MAP[tableName] || tableName || 'Hệ thống';

const ACTION_LABEL_MAP = {
  // Bảo mật & Hệ thống
  LOGIN_SUCCESS: 'Đăng nhập thành công',
  LOGIN_FAILED: 'Đăng nhập thất bại',
  LOGIN_BLOCKED: 'Đăng nhập bị chặn',
  CHANGE_PASSWORD: 'Đổi mật khẩu',
  FIRST_LOGIN_CHANGE_PASSWORD: 'Đổi mật khẩu lần đầu',
  CREATE_ACCOUNT: 'Cấp tài khoản nhân viên',
  RESET_PASSWORD: 'Đặt lại mật khẩu',
  LOCK_ACCOUNT: 'Khóa tài khoản',
  UNLOCK_ACCOUNT: 'Mở khóa tài khoản',
  UPDATE_SETTINGS: 'Cập nhật tham số hệ thống',
  RESET_SETTINGS: 'Khôi phục tham số mặc định',
  CREATE_ROLE: 'Tạo vai trò mới',
  UPDATE_ROLE: 'Chỉnh sửa vai trò',
  DELETE_ROLE: 'Xóa vai trò',
  UPDATE_ROLE_PERMISSIONS: 'Phân quyền vai trò',
  SECURITY_NOTE: 'Ghi chú an toàn',
  AUDIT_VERIFY: 'Kiểm tra tuân thủ',
  DB_BACKUP: 'Sao lưu dữ liệu',
  ACCESS_OVERRIDE: 'Cấp quyền khẩn cấp',

  // Nhân sự, Hợp đồng, Tổ chức, Quyết định
  CREATE_EMPLOYEE: 'Thêm mới nhân viên',
  UPDATE_EMPLOYEE: 'Cập nhật hồ sơ nhân viên',
  DELETE_EMPLOYEE: 'Xóa hồ sơ nhân viên',
  IMPORT_EMPLOYEE: 'Import nhân viên từ Excel',
  TERMINATE_EMPLOYEE: 'Cho nghỉ việc & khóa tài khoản',
  TRANSFER_EMPLOYEE: 'Điều chuyển công tác',
  APPROVE_PROFILE_CHANGE: 'Duyệt sửa hồ sơ nhân viên',
  REJECT_PROFILE_CHANGE: 'Từ chối sửa hồ sơ nhân viên',
  CREATE_CONTRACT: 'Tạo hợp đồng lao động',
  UPDATE_CONTRACT: 'Chỉnh sửa hợp đồng lao động',
  DELETE_CONTRACT: 'Xóa hợp đồng lao động',
  CREATE_DEPARTMENT: 'Thêm phòng ban',
  CREATE_DEPARTMENT_BATCH: 'Import phòng ban hàng loạt',
  DELETE_DEPARTMENT: 'Xóa phòng ban',
  CREATE_POSITION: 'Thêm chức vụ',
  CREATE_POSITION_BATCH: 'Import chức vụ hàng loạt',
  DELETE_POSITION: 'Xóa chức vụ',
  CREATE_DECISION: 'Tạo quyết định nhân sự',
  APPROVE_DECISION: 'Phê duyệt quyết định',
  REJECT_DECISION: 'Từ chối quyết định',
  DELETE_DECISION: 'Xóa quyết định',
  REVOKE_DECISION: 'Thu hồi quyết định',
  COMPLETE_ONBOARDING: 'Hoàn tất tiếp nhận nhân viên mới',
  BOD_OVERRIDE_ONBOARDING_PAYROLL_LOCK: 'GĐ duyệt vượt chốt nhận lương',
  INITIATE_OFFBOARDING: 'Khởi tạo quy trình nghỉ việc',
  OFFBOARDING_ASSET_RETURN: 'Thu hồi tài sản khi nghỉ việc',
  OFFBOARDING_FINALIZE: 'Hoàn tất thủ tục nghỉ việc',
  TRIGGER_DAILY_SECURITY_CUTOFF: 'Tự động khóa tài khoản nghỉ việc',

  // Chấm công, OT, Ca làm việc, Ngày lễ
  MANUAL_ATTENDANCE_RECORD: 'Chỉnh sửa chấm công',
  ATTENDANCE_DAILY_SWEEP: 'Chốt công tự động cuối ngày',
  IMPORT_MACHINE_ATTENDANCE_LOGS: 'Import dữ liệu máy chấm công',
  SUBMIT_ATTENDANCE_ADJUSTMENT: 'Gửi đơn giải trình công',
  APPROVE_ATTENDANCE_ADJUSTMENT: 'Duyệt giải trình công',
  REJECT_ATTENDANCE_ADJUSTMENT: 'Từ chối giải trình công',
  CREATE_SHIFT: 'Tạo ca làm việc',
  UPDATE_SHIFT: 'Chỉnh sửa ca làm việc',
  DELETE_SHIFT: 'Xóa ca làm việc',
  CREATE_HOLIDAY: 'Thêm ngày nghỉ lễ',
  DELETE_HOLIDAY: 'Xóa ngày nghỉ lễ',
  SUBMIT_OT_REQUEST: 'Gửi đơn làm thêm giờ (OT)',
  APPROVE_OT_REQUEST: 'Duyệt đơn tăng ca (OT)',
  REJECT_OT_REQUEST: 'Từ chối đơn tăng ca (OT)',
  CANCEL_OT_REQUEST: 'Hủy đơn tăng ca (OT)',

  // Nghỉ phép
  SUBMIT_LEAVE_REQUEST: 'Gửi đơn xin nghỉ phép',
  APPROVE_LEAVE_REQUEST: 'Duyệt đơn nghỉ phép',
  REJECT_LEAVE_REQUEST: 'Từ chối đơn nghỉ phép',
  REVOKE_LEAVE_REQUEST: 'Thu hồi đơn nghỉ phép',
  CANCEL_LEAVE_REQUEST: 'Hủy đơn nghỉ phép',
  CREATE_LEAVE_TYPE: 'Thêm loại nghỉ phép',
  UPDATE_LEAVE_TYPE: 'Chỉnh sửa loại nghỉ phép',
  DELETE_LEAVE_TYPE: 'Xóa loại nghỉ phép',
  CREATE_LEAVE_POLICY: 'Tạo chính sách nghỉ phép',
  UPDATE_LEAVE_POLICY: 'Chỉnh sửa chính sách nghỉ phép',
  DELETE_LEAVE_POLICY: 'Xóa chính sách nghỉ phép',

  // Lương thưởng & KPI
  CREATE_PAYROLL_PERIOD: 'Tạo kỳ bảng lương',
  DELETE_PAYROLL_PERIOD: 'Xóa kỳ bảng lương',
  GENERATE_PAYROLL: 'Chạy tính bảng lương',
  LOCK_PAYROLL: 'Khóa sổ kỳ lương',
  UNLOCK_PAYROLL: 'Mở khóa kỳ lương',
  LOCK_PAYSLIP_PAYMENT: 'Khóa xác nhận chi trả lương',
  UNLOCK_PAYSLIP_PAYMENT: 'Mở khóa chi trả phiếu lương',
  ADJUST_LLA_PAYSLIP: 'Điều chỉnh phiếu lương',
  ADJUST_PAYSLIP: 'Điều chỉnh phiếu lương',
  SELF_REVIEW_KPI: 'Nhân viên tự đánh giá KPI',
  UPDATE_PERFORMANCE_REVIEW: 'Chấm điểm đánh giá KPI',
  CREATE_REVIEW_CYCLE: 'Tạo chu kỳ đánh giá KPI',
  CREATE_KPI_TEMPLATE: 'Tạo mẫu KPI',
  UPDATE_KPI_TEMPLATE: 'Chỉnh sửa mẫu KPI',
  DELETE_KPI_TEMPLATE: 'Xóa mẫu KPI',
  ASSIGN_KPI_TEMPLATE: 'Áp dụng mẫu KPI',
  ASSIGN_KPI: 'Giao chỉ tiêu KPI',
  DELETE_KPI: 'Xóa chỉ tiêu KPI',

  // Tuyển dụng
  CREATE_JOB_POSTING: 'Đăng tin tuyển dụng',
  UPDATE_JOB_POSTING: 'Chỉnh sửa tin tuyển dụng',
  DELETE_JOB_POSTING: 'Xóa tin tuyển dụng',
  CREATE_CANDIDATE: 'Ứng viên nộp hồ sơ trực tuyến',
  UPDATE_CANDIDATE: 'Cập nhật hồ sơ ứng viên',
  DELETE_CANDIDATE: 'Xóa ứng viên',
  REQUEST_PREONBOARDING_REVISION: 'Yêu cầu sửa hồ sơ Pre-Onboarding',
  CREATE_INTERVIEW: 'Tạo lịch phỏng vấn',
  UPDATE_INTERVIEW: 'Chỉnh sửa lịch phỏng vấn',
  UPDATE_INTERVIEW_STATUS: 'Cập nhật trạng thái phỏng vấn',
  ADD_INTERVIEW_FEEDBACK: 'Ghi nhận đánh giá phỏng vấn',
  DELETE_INTERVIEW: 'Xóa lịch phỏng vấn',
  NO_SHOW_INTERVIEW: 'Ứng viên vắng mặt phỏng vấn',
  SEND_OFFER: 'Gửi thư mời nhận việc (Offer)',
  ACCEPT_OFFER_HIRE: 'Ứng viên nhận việc (Offer)',
  REJECT_OFFER: 'Từ chối thư mời nhận việc',

  // Tài sản & Thiết bị
  CREATE_ASSET: 'Thêm mới tài sản',
  CREATE_ASSET_BATCH: 'Nhập hàng loạt tài sản',
  UPDATE_ASSET_PRODUCT: 'Cập nhật dòng sản phẩm tài sản',
  UPDATE_ASSET: 'Chỉnh sửa tài sản',
  SOFT_DELETE_ASSET: 'Xóa / thanh lý tài sản',
  ASSIGN_ASSET: 'Cấp phát tài sản',
  RETURN_ASSET: 'Thu hồi tài sản',
  RETURN_ASSET_BATCH: 'Thu hồi hàng loạt tài sản',
  SEND_TO_MAINTENANCE: 'Chuyển tài sản đi bảo trì',
  MAINTENANCE_COMPLETE: 'Hoàn tất bảo trì tài sản'
};

const getActionLabel = (action = '') => {
  const upper = String(action).toUpperCase();
  if (ACTION_LABEL_MAP[upper]) return ACTION_LABEL_MAP[upper];
  if (upper.startsWith('CREATE')) return 'Tạo mới dữ liệu';
  if (upper.startsWith('UPDATE') || upper.startsWith('EDIT')) return 'Cập nhật dữ liệu';
  if (upper.startsWith('DELETE') || upper.startsWith('REMOVE')) return 'Xóa dữ liệu';
  if (upper.startsWith('APPROVE')) return 'Phê duyệt';
  if (upper.startsWith('REJECT')) return 'Từ chối';
  if (upper.startsWith('REVOKE')) return 'Thu hồi';
  if (upper.startsWith('CANCEL')) return 'Hủy bỏ';
  if (upper.startsWith('SUBMIT')) return 'Gửi yêu cầu';
  if (upper.startsWith('ASSIGN')) return 'Cấp phát / Bàn giao';
  if (upper.startsWith('RETURN')) return 'Thu hồi / Hoàn trả';
  if (upper.includes('IMPORT')) return 'Import dữ liệu';
  return action;
};

const getActionStyle = (action = '') => {
  const upper = action.toUpperCase();
  if (
    upper.includes('DELETE') ||
    upper.includes('REJECT') ||
    upper.includes('FAILED') ||
    upper.includes('BLOCKED') ||
    upper.includes('CANCEL') ||
    upper.includes('REVOKE') ||
    upper.includes('TERMINATE') ||
    upper.includes('NO_SHOW') ||
    upper.includes('CUTOFF') ||
    upper.includes('LOCK_ACCOUNT')
  ) {
    return { color: '#DC2626', bg: '#FEF2F2', border: '#FECACA', isRisk: true };
  }
  if (
    upper.includes('CREATE') ||
    upper.includes('ADD') ||
    upper.includes('IMPORT') ||
    upper.includes('SUBMIT') ||
    upper.includes('INITIATE') ||
    upper.includes('SEND') ||
    upper.includes('ACCEPT') ||
    upper.includes('UNLOCK') ||
    upper.includes('COMPLETE')
  ) {
    return { color: '#059669', bg: '#ECFDF5', border: '#A7F3D0', isRisk: false };
  }
  if (upper.includes('APPROVE') || upper.includes('FINALIZE') || upper.includes('GENERATE') || upper.includes('OVERRIDE') || upper.includes('LOCK') || upper.includes('SWEEP')) {
    return { color: '#2563EB', bg: '#EFF6FF', border: '#BFDBFE', isRisk: false };
  }
  if (upper.includes('LOGIN') || upper.includes('LOGOUT') || upper.includes('PASSWORD') || upper.includes('SECURITY') || upper.includes('ROLE') || upper.includes('SETTINGS') || upper.includes('RESET')) {
    return { color: '#D97706', bg: '#FFFBEB', border: '#FDE68A', isRisk: false };
  }
  return { color: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD', isRisk: false };
};

export const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeModule, setActiveModule] = useState('ALL');
  const [tableFilter, setTableFilter] = useState('ALL');
  const [actionGroup, setActionGroup] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [availableActions, setAvailableActions] = useState([]);
  const [availableTables, setAvailableTables] = useState([]);
  const [summary, setSummary] = useState({
    totalAll: 0,
    todayCount: 0,
    securityCount: 0,
    hrCount: 0,
    attendanceCount: 0,
    leaveCount: 0,
    payrollCount: 0,
    kpiCount: 0,
    recruitmentCount: 0,
    assetCount: 0
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [creatingLog, setCreatingLog] = useState(false);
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

  const abortRef = useRef(null);

  const fetchLogs = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setLoading(true);
      const res = await axios.get('/api/settings/audit-logs', {
        signal: controller.signal,
        params: {
          page: currentPage,
          limit: pageSize,
          module: activeModule,
          tableName: tableFilter,
          actionGroup,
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
        setAvailableTables(res.data.tables || []);
        if (res.data.summary) setSummary(res.data.summary);
        if (res.data.pagination) {
          setTotalRecords(res.data.pagination.total || 0);
          setTotalPages(res.data.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        return;
      }
      console.error('Error fetching audit logs:', err);
      toast.error(err.response?.data?.error || 'Không thể tải nhật ký kiểm toán');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [currentPage, pageSize, activeModule, tableFilter, actionGroup, actionFilter, debouncedSearch, fromDate, toDate]);

  useEffect(() => {
    fetchLogs();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchLogs]);

  const handleModuleChange = (key) => {
    setActiveModule(key);
    setTableFilter('ALL');
    setActionFilter('ALL');
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setTableFilter('ALL');
    setActionGroup('ALL');
    setActionFilter('ALL');
    setFromDate('');
    setToDate('');
    setCurrentPage(1);
  };

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      const allRows = [];
      let page = 1;
      let pages = 1;

      let truncated = false;
      do {
        const res = await axios.get('/api/settings/audit-logs', {
          params: {
            page,
            limit: 100,
            module: activeModule,
            tableName: tableFilter,
            actionGroup,
            action: actionFilter,
            search: debouncedSearch,
            fromDate: fromDate || undefined,
            toDate: toDate || undefined
          }
        });
        const items = res.data?.data || [];
        allRows.push(...items);
        pages = res.data?.pagination?.totalPages || 1;
        page += 1;
      } while (page <= pages && page <= 20);
      if (page <= pages) {
        truncated = true;
      }

      if (allRows.length === 0) {
        toast.error('Không có dữ liệu phù hợp để xuất');
        return;
      }

      const sheetData = [
        ['Thời gian', 'Hành động', 'Mã hành động', 'Người thực hiện', 'Phân hệ / Bảng', 'Mã đối tượng', 'Chi tiết thao tác'],
        ...allRows.map((l) => [
          l.createdAt ? formatDateTime(l.createdAt) : (l.time || '—'),
          sanitizeExcelCell(getActionLabel(l.action)),
          sanitizeExcelCell(l.action),
          sanitizeExcelCell(l.user || '—'),
          sanitizeExcelCell(getTableLabel(l.tableName)),
          sanitizeExcelCell(l.recordId || l.resource || '—'),
          sanitizeExcelCell(l.details || '—')
        ])
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sheetData);
      ws['!cols'] = [
        { wch: 20 },
        { wch: 26 },
        { wch: 26 },
        { wch: 26 },
        { wch: 20 },
        { wch: 28 },
        { wch: 60 }
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'Audit_Logs');
      XLSX.writeFile(wb, `Nhat_Ky_Kiem_Toan_${toISODateString(new Date())}.xlsx`);
      if (truncated) {
        toast(`Đã xuất tối đa ${allRows.length} bản ghi gần nhất (giới hạn 2.000 dòng). Hãy thu hẹp bộ lọc ngày/phân hệ nếu cần xuất toàn bộ.`);
      } else {
        toast.success(`Đã xuất ${allRows.length} bản ghi nhật ký (.xlsx) thành công!`);
      }
    } catch (err) {
      console.error('Error exporting audit logs:', err);
      toast.error('Lỗi khi xuất file Excel nhật ký kiểm toán');
    } finally {
      setExporting(false);
    }
  };

  const handleCreateLog = async (e) => {
    e.preventDefault();
    if (creatingLog) return;
    const cleanResource = newResource.trim();
    const cleanNewVal = newNewVal.trim();
    if (!cleanResource || !cleanNewVal) {
      return toast.error('Vui lòng điền đủ thông tin đối tượng và nội dung');
    }

    setCreatingLog(true);
    try {
      await axios.post('/api/settings/audit-logs', {
        action: newAction,
        resource: cleanResource,
        details: `Cũ: ${newOldVal.trim() || '-'} | Mới: ${cleanNewVal}`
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
    } finally {
      setCreatingLog(false);
    }
  };

  const tabCountMap = {
    ALL: summary.totalAll,
    SECURITY: summary.securityCount,
    HR: summary.hrCount,
    ATTENDANCE: summary.attendanceCount,
    LEAVE: summary.leaveCount,
    PAYROLL: summary.payrollCount,
    KPI: summary.kpiCount,
    RECRUITMENT: summary.recruitmentCount,
    ASSET: summary.assetCount
  };

  return (
    <div className="flex-col gap-5 animate-fade-in" style={{ padding: '0 0.5rem 2rem 0.5rem' }}>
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
            <button onClick={handleExportExcel} className="btn btn-primary flex items-center gap-1.5" style={{ height: 36 }} disabled={exporting}>
              <FileSpreadsheet size={15} />
              <span>{exporting ? 'Đang xuất...' : 'Xuất Excel (.xlsx)'}</span>
            </button>
          </>
        }
      />

      {/* 1. KPI Tóm tắt nhanh */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-semibold uppercase">Tổng bản ghi kiểm toán</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: '#0F172A' }}>{summary.totalAll}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: '#EFF6FF', color: '#2563EB' }}>
            <Activity size={20} />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-semibold uppercase">Sự kiện hôm nay</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: '#059669' }}>{summary.todayCount}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: '#ECFDF5', color: '#059669' }}>
            <Clock size={20} />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-semibold uppercase">Bảo mật & Hệ thống</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: '#D97706' }}>{summary.securityCount}</div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: '#FFFBEB', color: '#D97706' }}>
            <Lock size={20} />
          </div>
        </div>
        <div className="card glass p-4 flex items-center justify-between" style={{ borderRadius: '14px' }}>
          <div>
            <div className="text-xs text-muted font-semibold uppercase">Nghiệp vụ HR, Lương & TS</div>
            <div className="text-2xl font-extrabold mt-1" style={{ color: '#0284C7' }}>
              {(summary.hrCount || 0) +
                (summary.attendanceCount || 0) +
                (summary.leaveCount || 0) +
                (summary.payrollCount || 0) +
                (summary.kpiCount || 0) +
                (summary.recruitmentCount || 0) +
                (summary.assetCount || 0)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: '#F0F9FF', color: '#0284C7' }}>
            <Users size={20} />
          </div>
        </div>
      </div>

      {/* 2. Bảng Dữ Liệu Nhật Ký */}
      <div className="card glass flex-col gap-0" style={{ padding: 0, borderRadius: '16px', overflow: 'hidden' }}>
        {/* Thanh Tab phân hệ */}
        <div className="flex items-center gap-2 px-4 pt-3 pb-2.5 overflow-x-auto resp-tabs-scroll" style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
          {MODULE_TABS.map((tab) => {
            const isActive = activeModule === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => handleModuleChange(tab.key)}
                style={{
                  height: 34,
                  fontSize: '0.82rem',
                  fontWeight: isActive ? 700 : 600,
                  padding: '0 0.9rem',
                  borderRadius: '8px',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  border: isActive ? '1px solid #2563EB' : '1px solid #E2E8F0',
                  backgroundColor: isActive ? '#2563EB' : '#FFFFFF',
                  color: isActive ? '#FFFFFF' : '#475569',
                  transition: 'all 0.15s ease'
                }}
              >
                <span>{tab.label}</span>
                <span style={{
                  fontSize: '0.72rem',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : '#F1F5F9',
                  color: isActive ? '#FFFFFF' : '#64748B'
                }}>
                  {tabCountMap[tab.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bộ lọc Server-side & Nhóm thao tác rút gọn */}
        <div className="p-4 flex-col gap-3" style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
          <div className="flex items-center gap-2.5 flex-wrap resp-filter-bar">
            <div className="resp-filter-item" style={{ position: 'relative', flex: '1 1 260px', maxWidth: '340px' }}>
              <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Tìm hành động, đối tượng, chi tiết..."
                className="form-input"
                style={{ paddingLeft: '2.4rem', paddingRight: searchTerm ? '2rem' : '0.75rem', height: 38 }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap resp-filter-bar">
              <select
                className="form-input resp-filter-item resp-select-safe"
                style={{ width: 'auto', minWidth: '180px', height: 38, padding: '0 0.75rem', fontSize: '0.84rem' }}
                value={tableFilter}
                onChange={(e) => { setTableFilter(e.target.value); setActionFilter('ALL'); setCurrentPage(1); }}
                title="Lọc theo phân hệ / bảng dữ liệu trong tab"
              >
                <option value="ALL">Tất cả đối tượng ({availableTables.length})</option>
                {availableTables.map((tbl) => (
                  <option key={tbl} value={tbl}>{getTableLabel(tbl)}</option>
                ))}
              </select>

              <select
                className="form-input resp-filter-item resp-select-safe"
                style={{ width: 'auto', minWidth: '210px', height: 38, padding: '0 0.75rem', fontSize: '0.84rem' }}
                value={actionFilter}
                onChange={(e) => { setActionFilter(e.target.value); if (e.target.value !== 'ALL') setActionGroup('ALL'); setCurrentPage(1); }}
              >
                <option value="ALL">Tất cả hành động ({availableActions.length})</option>
                {availableActions.map((act) => (
                  <option key={act} value={act}>{getActionLabel(act)}</option>
                ))}
              </select>

              <input
                type="date"
                className="form-input resp-filter-item"
                style={{ width: 'auto', height: 38, fontSize: '0.82rem' }}
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => {
                  const nextFrom = e.target.value;
                  if (toDate && nextFrom && nextFrom > toDate) {
                    toast.error('Ngày bắt đầu không được lớn hơn ngày kết thúc');
                    return;
                  }
                  setFromDate(nextFrom);
                  setCurrentPage(1);
                }}
                title="Từ ngày"
              />
              <span className="text-muted text-xs resp-hide-mob">→</span>
              <input
                type="date"
                className="form-input resp-filter-item"
                style={{ width: 'auto', height: 38, fontSize: '0.82rem' }}
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => {
                  const nextTo = e.target.value;
                  if (fromDate && nextTo && nextTo < fromDate) {
                    toast.error('Ngày kết thúc không được nhỏ hơn ngày bắt đầu');
                    return;
                  }
                  setToDate(nextTo);
                  setCurrentPage(1);
                }}
                title="Đến ngày"
              />

              {(searchTerm || tableFilter !== 'ALL' || actionGroup !== 'ALL' || actionFilter !== 'ALL' || fromDate || toDate) && (
                <button onClick={handleResetFilters} className="btn btn-outline text-xs" style={{ height: 38 }}>
                  Xóa lọc
                </button>
              )}
            </div>
          </div>

          {/* Pills lọc nhanh theo nhóm thao tác (gom nhiều mã hành động vào 4 nhóm gọn) */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted font-semibold">Nhóm thao tác:</span>
            {ACTION_GROUP_TABS.map((grp) => {
              const active = actionGroup === grp.key && actionFilter === 'ALL';
              return (
                <button
                  key={grp.key}
                  type="button"
                  onClick={() => { setActionGroup(grp.key); setActionFilter('ALL'); setCurrentPage(1); }}
                  style={{
                    height: 28,
                    padding: '0 0.7rem',
                    fontSize: '0.76rem',
                    fontWeight: active ? 700 : 500,
                    borderRadius: '999px',
                    border: active ? '1px solid #2563EB' : '1px solid #E2E8F0',
                    backgroundColor: active ? '#EFF6FF' : '#F8FAFC',
                    color: active ? '#1D4ED8' : '#475569',
                    cursor: 'pointer'
                  }}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="table-container" style={{ margin: 0, borderRadius: 0 }}>
          <table className="resp-table-min-lg">
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC' }}>
                <th style={{ width: '160px' }}>THỜI GIAN</th>
                <th style={{ width: '230px' }}>HÀNH ĐỘNG</th>
                <th style={{ width: '190px' }}>NGƯỜI THỰC HIỆN</th>
                <th style={{ width: '210px' }}>PHÂN HỆ / ĐỐI TƯỢNG</th>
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
                  const actionVi = getActionLabel(log.action);
                  return (
                    <tr key={log.id} style={badge.isRisk ? { borderLeft: '3px solid #EF4444' } : undefined}>
                      <td className="text-muted text-xs font-mono">{log.time}</td>

                      <td>
                        <span
                          className="font-bold text-xs"
                          title={`Mã hệ thống: ${log.action}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            width: 'fit-content',
                            padding: '0.24rem 0.65rem',
                            borderRadius: '999px',
                            color: badge.color,
                            backgroundColor: badge.bg,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {actionVi}
                        </span>
                      </td>

                      <td>
                        <span className="badge badge-outline font-semibold" style={{ color: '#0F172A' }}>{log.user}</span>
                      </td>

                      <td>
                        <div className="flex-col gap-0.5">
                          <span className="text-xs font-bold" style={{ color: '#0F172A' }}>{getTableLabel(log.tableName)}</span>
                          <span className="text-xs text-muted font-mono" style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.recordId || log.resource}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span
                          className="text-xs"
                          style={{
                            color: '#334155',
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

      {/* MODAL 1: XEM CHI TIẾT NHẬT KÝ (Nền Sáng Đồng Bộ) */}
      {selectedLog && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card animate-fade-in resp-modal-box resp-modal-pad" style={{
            width: '100%', maxWidth: '560px', backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 20px 45px rgba(15, 23, 42, 0.18)',
            borderRadius: '16px', padding: '1.75rem'
          }}>
            <div className="flex justify-between items-center mb-5 pb-3 resp-wrap" style={{ borderBottom: '1px solid #E2E8F0' }}>
              <div className="flex items-center gap-2.5 resp-minw-0">
                <div className="p-2 rounded-xl resp-shrink-0" style={{ backgroundColor: '#FFFBEB', color: '#D97706' }}>
                  <ShieldAlert size={22} />
                </div>
                <div className="resp-minw-0">
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0F172A' }}>
                    Chi Tiết Bản Ghi Kiểm Toán
                  </h3>
                  <p className="text-muted text-xs mt-0.5 font-mono resp-break">ID: {selectedLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="btn btn-outline resp-modal-close"
                style={{ padding: '0.4rem', border: 'none', borderRadius: '50%' }}
              >
                <X size={20} color="#64748B" />
              </button>
            </div>

            <div className="flex-col gap-2.5 text-sm">
              <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted">Hành động:</span>
                <div className="resp-text-left resp-break" style={{ textAlign: 'right' }}>
                  <strong className="resp-break" style={{ color: getActionStyle(selectedLog.action).color }}>{getActionLabel(selectedLog.action)}</strong>
                  <div className="font-mono text-xs text-muted resp-break">{selectedLog.action}</div>
                </div>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted">Tài khoản thực hiện:</span>
                <strong className="resp-break" style={{ color: '#0F172A' }}>{selectedLog.user}</strong>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted">Thời điểm:</span>
                <span className="font-mono font-semibold resp-break" style={{ color: '#334155' }}>{selectedLog.time}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted">Phân hệ / Bảng:</span>
                <span className="font-semibold resp-break" style={{ color: '#0F172A' }}>{getTableLabel(selectedLog.tableName)}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl resp-wrap" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted">Mã đối tượng:</span>
                <span className="font-mono text-xs resp-break" style={{ color: '#475569' }}>{selectedLog.recordId || selectedLog.resource}</span>
              </div>
              <div className="p-3 rounded-xl flex-col gap-1.5" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                <span className="text-muted font-semibold text-xs">Nội dung chi tiết:</span>
                <p className="text-xs m-0 resp-break" style={{ lineHeight: 1.6, whiteSpace: 'pre-wrap', color: '#0F172A' }}>
                  {selectedLog.detailsText}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-5 pt-4 resp-modal-footer" style={{ borderTop: '1px solid #E2E8F0' }}>
              <button type="button" onClick={() => setSelectedLog(null)} className="btn btn-primary">
                Đóng
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: GHI VẾT KIỂM TOÁN THỦ CÔNG (Nền Sáng Đồng Bộ) */}
      {showAddModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div className="card animate-fade-in resp-modal-box resp-modal-pad" style={{
            width: '100%', maxWidth: '520px', backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 20px 45px rgba(15, 23, 42, 0.18)',
            borderRadius: '16px', padding: '1.75rem'
          }}>
            <div className="flex justify-between items-center mb-5 pb-3 resp-wrap" style={{ borderBottom: '1px solid #E2E8F0' }}>
              <div className="flex items-center gap-2.5 resp-minw-0">
                <div className="p-2 rounded-xl resp-shrink-0" style={{ backgroundColor: '#EFF6FF', color: '#2563EB' }}>
                  <Shield size={22} />
                </div>
                <div className="resp-minw-0">
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: '#0F172A' }}>
                    Ghi Vết Kiểm Toán Thủ Công
                  </h3>
                  <p className="text-muted text-xs mt-0.5">Lưu nhật ký bảo mật hoặc kiểm toán tuân thủ</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="btn btn-outline resp-modal-close"
                style={{ padding: '0.4rem', border: 'none', borderRadius: '50%' }}
              >
                <X size={20} color="#64748B" />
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
                  Đối tượng kiểm toán <span style={{ color: '#DC2626' }}>*</span>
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
                    Giá trị sau <span style={{ color: '#DC2626' }}>*</span>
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

              <div className="flex justify-end gap-3 mt-5 pt-4 resp-modal-footer" style={{ borderTop: '1px solid #E2E8F0' }}>
                <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-outline" disabled={creatingLog}>
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-primary flex items-center gap-2" disabled={creatingLog}>
                  <Check size={16} /> {creatingLog ? 'Đang lưu...' : 'Lưu Nhật Ký'}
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
export default AuditLogs;
