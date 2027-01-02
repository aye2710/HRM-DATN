import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings, Save, RefreshCw, DollarSign, Clock, ShieldCheck,
  UserCheck, Target, Search, Info, RotateCcw, Filter,
  ChevronDown, ChevronRight, Undo2, X, History, LayoutGrid, List
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';

const SELECT_OPTIONS_BY_KEY = {
  SATURDAY_WORK_MODE: [
    { value: 'ALTERNATING', label: 'Làm cách tuần (ALTERNATING)' },
    { value: 'ALL', label: 'Làm tất cả Thứ 7 (ALL)' },
    { value: 'NONE', label: 'Nghỉ toàn bộ Thứ 7 (NONE)' }
  ],
  ATTENDANCE_WORK_CALCULATION_MODE: [
    { value: 'PRO_RATA', label: 'Tỷ lệ theo giờ thực tế (PRO_RATA)' },
    { value: 'STEP_BASED', label: 'Bậc thang theo mốc giờ (STEP_BASED)' }
  ],
  LEAVE_CALC_BASE_DATE: [
    { value: 'JOIN_DATE', label: 'Từ ngày vào làm hồ sơ gốc (JOIN_DATE)' },
    { value: 'OFFICIAL_DATE', label: 'Từ ngày ký HĐ chính thức (OFFICIAL_DATE)' }
  ],
  LEAVE_ACCRUAL_MODE: [
    { value: 'FULL_ACCUMULATED', label: 'Cộng đủ từ ngày vào làm (FULL_ACCUMULATED)' },
    { value: 'PRORATED_REMAINING', label: 'Chia theo các tháng còn lại (PRORATED_REMAINING)' }
  ]
};

const TIME_INPUT_KEYS = new Set(['MORNING_LATE_CUTOFF_TIME', 'STANDARD_SHIFT_END_TIME', 'WORK_START_TIME', 'WORK_END_TIME', 'LUNCH_START_TIME', 'LUNCH_END_TIME']);
const CATEGORY_ORDER = ['PAYROLL', 'ATTENDANCE', 'HR', 'RECRUITMENT', 'PERFORMANCE'];

const SUBGROUP_DEFINITIONS = {
  PAYROLL: [
    {
      id: 'PAYROLL_INSURANCE',
      title: 'Bảo hiểm bắt buộc & Quỹ công đoàn',
      keys: ['BHXH_RATE', 'BHYT_RATE', 'BHTN_RATE', 'MAX_INSURANCE_SALARY', 'MAX_BHTN_SALARY', 'OFFICIAL_INSURANCE_DELAY_MONTHS', 'BHXH_UNPAID_ABSENT_EXEMPT_DAYS', 'UNION_FEE_RATE']
    },
    {
      id: 'PAYROLL_COMP',
      title: 'Ngày công chuẩn, Phụ cấp & Khấu trừ',
      keys: ['STANDARD_WORKING_DAYS', 'DEFAULT_FIXED_ALLOWANCE', 'INTERN_MONTH1_STIPEND', 'INTERN_MONTH2_3_STIPEND', 'LATE_PENALTY_AMOUNT']
    }
  ],
  ATTENDANCE: [
    {
      id: 'ATT_SHIFT',
      title: 'Khung giờ ca làm việc & Nghỉ trưa',
      keys: ['STANDARD_SHIFT_END_TIME', 'STANDARD_WORK_HOURS_PER_DAY']
    },
    {
      id: 'ATT_LATE_CALC',
      title: 'Quy tắc đi muộn, về sớm & Tính công',
      keys: ['LATE_GRACE_PERIOD_MINUTES', 'MORNING_LATE_CUTOFF_TIME', 'MAX_LATE_PERMISSION_PER_MONTH', 'ATTENDANCE_WORK_CALCULATION_MODE', 'MIN_HOURS_FULL_DAY', 'MIN_HOURS_HALF_DAY']
    },
    {
      id: 'ATT_SATURDAY',
      title: 'Lịch làm việc ngày Thứ 7',
      keys: ['SATURDAY_WORK_MODE', 'SATURDAY_ANCHOR_DATE', 'SATURDAY_WORK_MULTIPLIER']
    },
    {
      id: 'ATT_OT',
      title: 'Làm thêm giờ (OT)',
      keys: ['OT_RATE_NORMAL', 'OT_RATE_WEEKEND', 'OT_RATE_HOLIDAY', 'MAX_OT_HOURS_DAY', 'MAX_OT_HOURS_MONTH', 'MAX_OT_HOURS_YEAR']
    }
  ],
  HR: [
    {
      id: 'HR_CONTRACT',
      title: 'Hợp đồng lao động, Thử việc & Bảo mật',
      keys: ['CONTRACT_EXPIRY_WARN_DAYS', 'PROBATION_PERIOD_DAYS', 'PROBATION_PERIOD_COLLEGE', 'PROBATION_DURATION_MONTHS', 'MAX_INTERNSHIP_DAYS', 'MAX_DEFINITE_CONTRACTS', 'AUTO_LOCK_RESIGNED_ACCOUNTS']
    },
    {
      id: 'HR_LEAVE',
      title: 'Chính sách Nghỉ phép năm & Cộng phép',
      keys: ['ANNUAL_LEAVE_BASE', 'SENIORITY_LEAVE_STEP', 'LEAVE_APPROVAL_THRESHOLD', 'LEAVE_CALC_BASE_DATE', 'LEAVE_MONTH_CUTOFF_DAY', 'MAX_CARRY_FORWARD_DAYS', 'CARRY_FORWARD_EXPIRY_DATE', 'MIN_OFFICIAL_MONTHS_FOR_LEAVE', 'LEAVE_ACCRUAL_MODE']
    }
  ],
  PERFORMANCE: [
    {
      id: 'PERF_GRADE',
      title: 'Ngưỡng điểm xếp hạng KPI (A / B / C)',
      keys: ['KPI_RATING_A_MIN', 'KPI_RATING_B_MIN', 'KPI_RATING_C_MIN']
    },
    {
      id: 'PERF_BONUS',
      title: 'Mức thưởng hiệu suất theo xếp hạng',
      keys: ['KPI_BONUS_GRADE_A', 'KPI_BONUS_GRADE_B', 'KPI_BONUS_GRADE_C', 'KPI_BONUS_GRADE_D']
    }
  ]
};

const groupItemsBySubgroup = (catKey, items) => {
  const defs = SUBGROUP_DEFINITIONS[catKey];
  if (!defs || defs.length === 0) {
    return [{ id: `${catKey}_ALL`, title: null, items }];
  }

  const itemByKey = new Map(items.map(it => [it.key, it]));
  const assigned = new Set();
  const result = [];

  defs.forEach(def => {
    const matched = [];
    def.keys.forEach(k => {
      if (itemByKey.has(k)) {
        matched.push(itemByKey.get(k));
        assigned.add(k);
      }
    });
    if (matched.length > 0) {
      result.push({ id: def.id, title: def.title, items: matched });
    }
  });

  const remaining = items.filter(it => !assigned.has(it.key));
  if (remaining.length > 0) {
    result.push({ id: `${catKey}_OTHER`, title: 'Tham số bổ sung khác', items: remaining });
  }

  return result;
};

const isVndItem = (item) =>
  item.dataType === 'CURRENCY' || Boolean(item.unit && item.unit.toUpperCase().includes('VNĐ'));

const formatNumberDots = (raw) => {
  if (raw === '' || raw === null || raw === undefined) return '';
  const num = Number(raw);
  if (Number.isNaN(num)) return String(raw);
  return new Intl.NumberFormat('vi-VN').format(num);
};

const formatDisplayValue = (item, raw) => {
  if (item.dataType === 'BOOLEAN') return String(raw) === 'true' ? 'BẬT' : 'TẮT';
  if (isVndItem(item)) return `${formatNumberDots(raw)} đ`;
  return `${raw}${item.unit ? ' ' + item.unit : ''}`;
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const SystemParameters = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [formValues, setFormValues] = useState({});
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyDirty, setOnlyDirty] = useState(false);
  const [onlyCustomDefault, setOnlyCustomDefault] = useState(false);
  const [showSystemKeys, setShowSystemKeys] = useState(false);
  const [showEngineInfo, setShowEngineInfo] = useState(false);
  const [viewMode, setViewMode] = useState('GRID'); // 'GRID' | 'TABLE'
  const [collapsedCats, setCollapsedCats] = useState({});
  const abortRef = useRef(null);

  const fetchSettings = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setLoading(true);
      const res = await axios.get('/api/settings', { signal: controller.signal });
      const data = Array.isArray(res.data) ? res.data : [];
      setSettings(data);

      const initial = {};
      data.forEach(item => {
        initial[item.key] = item.value;
      });
      setFormValues(initial);
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        return;
      }
      console.error(err);
      toast.error(err.response?.data?.error || 'Lỗi khi tải tham số hệ thống');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchSettings]);

  const handleChange = (key, val) => {
    setFormValues(prev => ({
      ...prev,
      [key]: val
    }));
  };

  const dirtyItems = useMemo(() => {
    return settings.filter(item => {
      const current = formValues[item.key] !== undefined ? String(formValues[item.key]) : String(item.value);
      return current !== String(item.value);
    });
  }, [settings, formValues]);

  const dirtyKeys = useMemo(() => new Set(dirtyItems.map(it => it.key)), [dirtyItems]);
  const dirtyCount = dirtyItems.length;

  const customDefaultItems = useMemo(() => {
    return settings.filter(item => {
      const current = formValues[item.key] !== undefined ? String(formValues[item.key]) : String(item.value);
      const defVal = item.defaultValue !== undefined ? String(item.defaultValue) : String(item.value);
      return current !== defVal;
    });
  }, [settings, formValues]);

  const customDefaultKeys = useMemo(() => new Set(customDefaultItems.map(it => it.key)), [customDefaultItems]);
  const customDefaultCount = customDefaultItems.length;

  const handleDiscardAll = () => {
    const resetMap = {};
    settings.forEach(item => {
      resetMap[item.key] = item.value;
    });
    setFormValues(resetMap);
    setOnlyDirty(false);
    toast.success('Đã hoàn tác toàn bộ chỉnh sửa chưa lưu');
  };

  const executeSave = async () => {
    try {
      setSaving(true);
      const updates = dirtyItems.map((item) => ({
        key: item.key,
        value: String(formValues[item.key] ?? item.value).trim()
      }));

      await axios.put('/api/settings/bulk', { updates });

      toast.success(`Đã lưu và đồng bộ ${dirtyCount} thay đổi vào Database!`);
      setOnlyDirty(false);
      await fetchSettings();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi lưu tham số');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (dirtyCount === 0) {
      toast('Chưa có tham số nào thay đổi.');
      return;
    }

    for (const item of dirtyItems) {
      const raw = String(formValues[item.key] ?? '').trim();
      if (raw === '') {
        toast.error(`Tham số "${item.name}" không được để trống.`);
        return;
      }
      if (TIME_INPUT_KEYS.has(item.key) || item.dataType === 'TIME') {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) {
          toast.error(`Tham số "${item.name}" phải đúng định dạng giờ HH:mm.`);
          return;
        }
        continue;
      }
      if (item.dataType === 'NUMBER' || item.dataType === 'PERCENT' || item.dataType === 'CURRENCY' || isVndItem(item)) {
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          toast.error(`Tham số "${item.name}" phải là số không âm hợp lệ.`);
          return;
        }
        if (item.dataType === 'PERCENT' && num > 1000) {
          toast.error(`Tỷ lệ "${item.name}" vượt quá giới hạn hợp lệ (tối đa 1000%).`);
          return;
        }
        if (num > 1_000_000_000) {
          toast.error(`Giá trị "${item.name}" vượt quá giới hạn cho phép.`);
          return;
        }
      }
    }

    const sensitiveChanged = dirtyItems.filter(
      it => it.category === 'PAYROLL' || it.key.includes('BONUS') || it.key.includes('SALARY')
    );

    if (sensitiveChanged.length > 0) {
      const rowsHtml = dirtyItems
        .map(it => {
          const oldFormatted = escapeHtml(formatDisplayValue(it, it.value));
          const newFormatted = escapeHtml(formatDisplayValue(it, formValues[it.key]));
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid #f1f5f9;font-size:12.5px;text-align:left;">
              <span style="font-weight:600;color:#0f172a;flex:1;">${escapeHtml(it.name)}</span>
              <span style="white-space:nowrap;color:#64748b;">${oldFormatted}</span>
              <span style="color:#2563eb;font-weight:700;">→</span>
              <span style="white-space:nowrap;color:#059669;font-weight:700;">${newFormatted}</span>
            </div>
          `;
        })
        .join('');

      const confirmResult = await Swal.fire({
        title: `Xác nhận lưu ${dirtyCount} thay đổi?`,
        html: `
          <div style="text-align:left;font-size:13px;color:#475569;margin-bottom:8px;">
            Các thay đổi dưới đây có ảnh hưởng trực tiếp tới công thức <strong>Lương / Bảo hiểm / Đãi ngộ</strong>:
          </div>
          <div style="max-height:240px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
            ${rowsHtml}
          </div>
        `,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: `Xác nhận lưu (${dirtyCount})`,
        cancelButtonText: 'Kiểm tra lại',
        width: 600
      });

      if (!confirmResult.isConfirmed) return;
    }

    await executeSave();
  };

  const handleResetDefaults = async () => {
    const itemsToReset = customDefaultItems;
    if (itemsToReset.length === 0) {
      toast('Tất cả tham số hiện tại đã đúng với giá trị mặc định.');
      return;
    }

    const listHtml = itemsToReset
      .map(it => {
        const curVal = formValues[it.key] !== undefined ? formValues[it.key] : it.value;
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-bottom:1px solid #f1f5f9;font-size:12.5px;text-align:left;">
            <span style="font-weight:600;color:#0f172a;flex:1;">${escapeHtml(it.name)}</span>
            <span style="white-space:nowrap;color:#d97706;font-weight:600;">${escapeHtml(formatDisplayValue(it, curVal))}</span>
            <span style="color:#64748b;">→</span>
            <span style="white-space:nowrap;color:#2563eb;font-weight:700;">${escapeHtml(formatDisplayValue(it, it.defaultValue))}</span>
          </div>
        `;
      })
      .join('');

    const result = await Swal.fire({
      title: 'Khôi phục Mặc định Pháp luật & Quy chế?',
      html: `
        <div style="text-align:left;font-size:13px;color:#475569;margin-bottom:8px;">
          Hành động này sẽ đặt lại <strong>${itemsToReset.length} tham số đang tùy chỉnh</strong> về chuẩn mặc định ban đầu:
        </div>
        <div style="max-height:240px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
          ${listHtml}
        </div>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Đồng ý khôi phục',
      cancelButtonText: 'Hủy bỏ',
      width: 600
    });

    if (!result.isConfirmed) return;

    try {
      setResetting(true);
      const res = await axios.post('/api/settings/reset');
      const data = res.data || {};
      setSettings(data.settings || []);
      const initial = {};
      (data.settings || []).forEach(item => {
        initial[item.key] = item.value;
      });
      setFormValues(initial);
      setOnlyDirty(false);
      setOnlyCustomDefault(false);

      toast.success('Đã khôi phục thành công toàn bộ tham số về giá trị mặc định!');
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi khôi phục');
    } finally {
      setResetting(false);
    }
  };

  const CATEGORIES = [
    { key: 'ALL', label: 'Tất cả tham số', icon: Settings },
    { key: 'PAYROLL', label: '1. Lương, Bảo hiểm & Công đoàn', icon: DollarSign },
    { key: 'ATTENDANCE', label: '2. Chấm công & Tăng ca', icon: Clock },
    { key: 'HR', label: '3. Hợp đồng & Nghỉ phép', icon: ShieldCheck },
    { key: 'RECRUITMENT', label: '4. Tuyển dụng & Đãi ngộ', icon: UserCheck },
    { key: 'PERFORMANCE', label: '5. Hiệu suất & KPI', icon: Target },
  ];

  const filteredSettings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return settings.filter(item => {
      const matchCat = activeCategory === 'ALL' || item.category === activeCategory;
      const matchDirty = !onlyDirty || dirtyKeys.has(item.key);
      const matchCustom = !onlyCustomDefault || customDefaultKeys.has(item.key);
      const matchSearch =
        q === '' ||
        item.name.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q));
      return matchCat && matchDirty && matchCustom && matchSearch;
    });
  }, [settings, activeCategory, searchTerm, onlyDirty, onlyCustomDefault, dirtyKeys, customDefaultKeys]);

  const groupedSettings = useMemo(() => {
    const groups = {};
    filteredSettings.forEach(item => {
      const cat = item.category || 'GENERAL';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    });
    const ordered = {};
    CATEGORY_ORDER.forEach(cat => {
      if (groups[cat]) ordered[cat] = groups[cat];
    });
    Object.keys(groups).forEach(cat => {
      if (!ordered[cat]) ordered[cat] = groups[cat];
    });
    return ordered;
  }, [filteredSettings]);

  const getCategoryTitle = (cat) => {
    switch (cat) {
      case 'PAYROLL': return '1. Tiền lương, Bảo hiểm Bắt buộc & Quỹ Công đoàn';
      case 'ATTENDANCE': return '2. Ca làm việc, Chấm công & Hệ số Tăng ca (OT)';
      case 'HR': return '3. Hợp đồng Lao động, Thử việc & Quỹ Phép năm';
      case 'RECRUITMENT': return '4. Tuyển dụng, Thử việc & Hội nhập';
      case 'PERFORMANCE': return '5. Đánh giá Hiệu suất & Thang điểm Xếp loại KPI';
      default: return 'Cấu hình chung';
    }
  };

  const getCategoryColor = (cat) => {
    switch (cat) {
      case 'PAYROLL': return '#2563eb';
      case 'ATTENDANCE': return '#10b981';
      case 'HR': return '#8b5cf6';
      case 'RECRUITMENT': return '#f59e0b';
      case 'PERFORMANCE': return '#ec4899';
      default: return '#64748b';
    }
  };

  const renderControl = (item, val, isDirty) => {
    const selectOptions = SELECT_OPTIONS_BY_KEY[item.key];
    const borderStyle = isDirty ? '1.5px solid #f59e0b' : '1px solid #cbd5e1';
    const bgStyle = isDirty ? '#fffbeb' : '#ffffff';

    if (selectOptions) {
      return (
        <select
          className="form-input"
          style={{ height: '36px', fontSize: '0.825rem', fontWeight: 600, backgroundColor: bgStyle, border: borderStyle }}
          value={String(val)}
          onChange={(e) => handleChange(item.key, e.target.value)}
        >
          {selectOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      );
    }

    if (item.dataType === 'BOOLEAN') {
      return (
        <select
          className="form-input"
          style={{ height: '36px', fontSize: '0.825rem', fontWeight: 600, backgroundColor: bgStyle, border: borderStyle }}
          value={String(val)}
          onChange={(e) => handleChange(item.key, e.target.value)}
        >
          <option value="true">BẬT — Kích hoạt tự động</option>
          <option value="false">TẮT — Không áp dụng</option>
        </select>
      );
    }

    if (TIME_INPUT_KEYS.has(item.key) || item.dataType === 'TIME') {
      return (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input
            type="time"
            className="form-input font-mono"
            style={{ height: '36px', fontSize: '0.875rem', fontWeight: 700, backgroundColor: bgStyle, border: borderStyle, color: '#0f172a' }}
            value={val}
            onChange={(e) => handleChange(item.key, e.target.value)}
          />
        </div>
      );
    }

    const vndMode = isVndItem(item);
    const isNumeric = item.dataType === 'NUMBER' || item.dataType === 'PERCENT' || item.dataType === 'CURRENCY';
    const unitLabel = item.unit || (item.dataType === 'PERCENT' ? '%' : '');

    if (vndMode) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          height: '36px',
          borderRadius: '8px',
          border: borderStyle,
          backgroundColor: bgStyle,
          overflow: 'hidden'
        }}>
          <input
            type="text"
            inputMode="numeric"
            className="font-mono"
            style={{
              flex: 1,
              minWidth: 0,
              height: '100%',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              padding: '0 0.65rem',
              fontSize: '0.88rem',
              fontWeight: 700,
              color: '#0f172a'
            }}
            value={formatNumberDots(val)}
            onChange={(e) => {
              const digitsOnly = e.target.value.replace(/[^\d]/g, '');
              handleChange(item.key, digitsOnly === '' ? '' : String(Number(digitsOnly)));
            }}
          />
          {unitLabel && (
            <span style={{
              padding: '0 0.65rem',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              fontSize: '0.72rem',
              fontWeight: 600,
              color: '#64748b',
              backgroundColor: '#f8fafc',
              borderLeft: '1px solid #e2e8f0',
              whiteSpace: 'nowrap'
            }}>
              {unitLabel}
            </span>
          )}
        </div>
      );
    }

    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        height: '36px',
        borderRadius: '8px',
        border: borderStyle,
        backgroundColor: bgStyle,
        overflow: 'hidden'
      }}>
        <input
          type={isNumeric ? 'number' : 'text'}
          step={item.dataType === 'PERCENT' ? '0.1' : (item.key.includes('HOURS') ? '0.5' : '1')}
          className="font-mono"
          style={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            border: 'none',
            outline: 'none',
            background: 'transparent',
            padding: '0 0.65rem',
            fontSize: '0.88rem',
            fontWeight: 700,
            color: '#0f172a'
          }}
          value={val}
          onChange={(e) => handleChange(item.key, e.target.value)}
        />
        {unitLabel && (
          <span style={{
            padding: '0 0.65rem',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            fontSize: '0.72rem',
            fontWeight: 600,
            color: '#64748b',
            backgroundColor: '#f8fafc',
            borderLeft: '1px solid #e2e8f0',
            whiteSpace: 'nowrap'
          }}>
            {unitLabel}
          </span>
        )}
      </div>
    );
  };

  const allCollapsed = Object.keys(groupedSettings).length > 0 && Object.keys(groupedSettings).every(k => collapsedCats[k]);

  return (
    <div className="flex-col gap-4 animate-fade-in" style={{ padding: '0 0.5rem 5rem 0.5rem' }}>
      {/* 1. Header gọn 1 dòng */}
      <div className="card" style={{
        padding: '1rem 1.25rem',
        background: '#ffffff',
        borderRadius: '14px',
        border: '1px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.85rem',
        position: 'relative'
      }}>
        <div className="resp-minw-0" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 320px' }}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: '10px',
            backgroundColor: '#eff6ff',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Settings size={20} />
          </div>
          <div className="resp-minw-0">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                Cấu hình Tham số Nghiệp vụ Động
              </h1>
              <span className="badge badge-outline" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                {settings.length} tham số
              </span>
              <button
                type="button"
                onClick={() => setShowEngineInfo(prev => !prev)}
                title="Toàn bộ tham số lưu trong SystemSetting và tự động áp dụng vào Engine Chấm công, Tính lương LLA, Phép năm và KPI."
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  color: '#2563eb',
                  backgroundColor: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '999px',
                  padding: '2px 8px',
                  cursor: 'pointer'
                }}
              >
                <Info size={13} />
                <span>Dynamic Engine</span>
              </button>
            </div>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
              Quản trị tập trung các chỉ số định lượng về Lương, Bảo hiểm, Công đoàn, Chấm công, OT, Hợp đồng và KPI.
            </p>
            {showEngineInfo && (
              <div style={{
                marginTop: '0.5rem',
                padding: '0.55rem 0.75rem',
                backgroundColor: '#f8fafc',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '0.75rem',
                color: '#334155',
                maxWidth: 680
              }}>
                100% tham số dưới đây được lưu trong bảng <code>SystemSetting</code> và truyền trực tiếp vào các Engine Chấm công, Tính lương LLA, Nghỉ phép năm và KPI mà không cần can thiệp mã nguồn.
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ height: 36, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={() => navigate('/internal/system/audit')}
          >
            <History size={15} />
            <span>Lịch sử thay đổi</span>
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ height: 36, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={handleResetDefaults}
            disabled={saving || resetting}
            title="Đưa các giá trị về chuẩn mặc định pháp luật & quy chế"
          >
            <RotateCcw size={15} className={resetting ? 'animate-spin' : ''} />
            <span>Mặc định pháp luật</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 36, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px', padding: '0 1rem' }}
            onClick={handleSave}
            disabled={saving || resetting}
          >
            <Save size={15} />
            <span>{saving ? 'Đang lưu...' : (dirtyCount > 0 ? `Lưu cấu hình (${dirtyCount})` : 'Lưu cấu hình')}</span>
          </button>
        </div>
      </div>

      {/* 2. Bố cục 2 vùng: Sidebar Trái (240px cố định) + Vùng làm việc Phải */}
      <div className="resp-split" style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* Cột Trái: Menu dọc + Bộ lọc trạng thái */}
        <aside className="resp-split-aside" style={{
          flex: '0 0 240px',
          minWidth: 220,
          position: 'sticky',
          top: '1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}>
          <div className="card resp-aside-nav-scroll" style={{ padding: '0.6rem', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {CATEGORIES.map(cat => {
              const count = cat.key === 'ALL'
                ? settings.length
                : settings.filter(s => s.category === cat.key).length;
              const IconComp = cat.icon;
              const isActive = activeCategory === cat.key;

              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategory(cat.key)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '0.55rem 0.7rem',
                    fontSize: '0.8rem',
                    fontWeight: isActive ? 700 : 500,
                    borderRadius: '8px',
                    border: 'none',
                    borderLeft: isActive ? '3px solid #2563eb' : '3px solid transparent',
                    cursor: 'pointer',
                    backgroundColor: isActive ? '#eff6ff' : 'transparent',
                    color: isActive ? '#1d4ed8' : '#334155',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                    <IconComp size={14} color={isActive ? '#2563eb' : '#94a3b8'} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.label}</span>
                  </span>
                  <span style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: isActive ? '#2563eb' : '#64748b',
                    flexShrink: 0
                  }}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bộ lọc nhanh trạng thái & chế độ hiển thị key */}
          <div className="card" style={{ padding: '0.75rem 0.85rem', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Bộ lọc nhanh
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem', color: '#334155', cursor: 'pointer' }}>
              <span>Chỉ hiện đã sửa ({dirtyCount})</span>
              <input
                type="checkbox"
                checked={onlyDirty}
                onChange={e => setOnlyDirty(e.target.checked)}
                style={{ accentColor: '#2563eb', cursor: 'pointer' }}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem', color: '#334155', cursor: 'pointer' }}>
              <span>Khác mặc định ({customDefaultCount})</span>
              <input
                type="checkbox"
                checked={onlyCustomDefault}
                onChange={e => setOnlyCustomDefault(e.target.checked)}
                style={{ accentColor: '#2563eb', cursor: 'pointer' }}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '0.78rem', color: '#334155', cursor: 'pointer', paddingTop: '0.35rem', borderTop: '1px solid #f1f5f9' }}>
              <span>Hiển thị mã hệ thống</span>
              <input
                type="checkbox"
                checked={showSystemKeys}
                onChange={e => setShowSystemKeys(e.target.checked)}
                style={{ accentColor: '#2563eb', cursor: 'pointer' }}
              />
            </label>
          </div>
        </aside>

        {/* Cột Phải: Vùng làm việc chính */}
        <div style={{ flex: '1 1 620px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Thanh tìm kiếm & chuyển chế độ Grid / Table */}
          <div className="card" style={{
            padding: '0.65rem 0.9rem',
            background: '#ffffff',
            borderRadius: '12px',
            border: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap'
          }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={15} color="#94a3b8" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Tìm theo tên tham số, mã key hoặc mô tả..."
                className="form-input"
                style={{ paddingLeft: '2.25rem', paddingRight: searchTerm ? '2rem' : '0.75rem', height: '36px', fontSize: '0.825rem' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                  title="Xóa tìm kiếm"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ display: 'inline-flex', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                <button
                  type="button"
                  onClick={() => setViewMode('GRID')}
                  title="Xem dạng Lưới 2 cột"
                  style={{
                    height: 34,
                    width: 36,
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: viewMode === 'GRID' ? '#eff6ff' : '#ffffff',
                    color: viewMode === 'GRID' ? '#2563eb' : '#64748b'
                  }}
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('TABLE')}
                  title="Xem dạng Bảng gọn"
                  style={{
                    height: 34,
                    width: 36,
                    border: 'none',
                    borderLeft: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: viewMode === 'TABLE' ? '#eff6ff' : '#ffffff',
                    color: viewMode === 'TABLE' ? '#2563eb' : '#64748b'
                  }}
                >
                  <List size={15} />
                </button>
              </div>

              {Object.keys(groupedSettings).length > 1 && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ height: 34, fontSize: '0.8rem' }}
                  onClick={() => {
                    const next = {};
                    Object.keys(groupedSettings).forEach(k => { next[k] = !allCollapsed; });
                    setCollapsedCats(next);
                  }}
                >
                  {allCollapsed ? 'Mở tất cả' : 'Thu gọn tất cả'}
                </button>
              )}
            </div>
          </div>

          {/* Nội dung tham số */}
          {loading ? (
            <div className="card" style={{ padding: '3rem', display: 'flex', justifyContent: 'center', alignItems: 'center', borderRadius: '12px' }}>
              <RefreshCw size={28} className="animate-spin text-primary" />
            </div>
          ) : (
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {Object.keys(groupedSettings).length === 0 ? (
                <div className="card" style={{ padding: '3rem', textAlign: 'center', color: '#64748b', borderRadius: '12px' }}>
                  <Filter size={32} style={{ margin: '0 auto 0.5rem auto', opacity: 0.5 }} />
                  <p style={{ margin: 0, fontWeight: 500 }}>Không có tham số nào khớp với bộ lọc hiện tại</p>
                </div>
              ) : (
                Object.entries(groupedSettings).map(([catKey, items]) => {
                  const catColor = getCategoryColor(catKey);
                  const isCollapsed = Boolean(collapsedCats[catKey]);
                  const catDirtyCount = items.filter(it => dirtyKeys.has(it.key)).length;

                  return (
                    <div key={catKey} className="card" style={{ padding: 0, background: '#ffffff', borderRadius: '14px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                      {/* Group Header */}
                      <button
                        type="button"
                        onClick={() => setCollapsedCats(prev => ({ ...prev, [catKey]: !prev[catKey] }))}
                        style={{
                          width: '100%',
                          padding: '0.8rem 1.15rem',
                          backgroundColor: '#f8fafc',
                          border: 'none',
                          borderBottom: isCollapsed ? 'none' : '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        <div className="resp-wrap resp-minw-0" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <div style={{ width: '4px', height: '18px', backgroundColor: catColor, borderRadius: '3px' }} />
                          <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>
                            {getCategoryTitle(catKey)}
                          </h3>
                          <span className="badge badge-outline" style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                            {items.length} tham số
                          </span>
                          {catDirtyCount > 0 && (
                            <span className="badge badge-warning" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                              {catDirtyCount} đã sửa
                            </span>
                          )}
                        </div>
                        {isCollapsed ? <ChevronRight size={17} color="#64748b" className="resp-shrink-0" /> : <ChevronDown size={17} color="#64748b" className="resp-shrink-0" />}
                      </button>

                      {/* Items Content */}
                      {!isCollapsed && viewMode === 'GRID' && (
                        <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
                          {groupItemsBySubgroup(catKey, items).map(sub => (
                            <div key={sub.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                              {sub.title && (
                                <div style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '0.35rem 0.65rem',
                                  backgroundColor: '#f8fafc',
                                  borderLeft: `3px solid ${catColor}`,
                                  borderRadius: '6px'
                                }}>
                                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#334155' }}>
                                    {sub.title}
                                  </span>
                                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748b' }}>
                                    {sub.items.length} mục
                                  </span>
                                </div>
                              )}
                              <div className="resp-grid-1" style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                                gap: '0.85rem'
                              }}>
                                {sub.items.map(item => {
                                  const val = formValues[item.key] !== undefined ? formValues[item.key] : item.value;
                                  const isDirty = dirtyKeys.has(item.key);
                                  const isCustom = customDefaultKeys.has(item.key);

                                  return (
                                    <div
                                      key={item.key}
                                      style={{
                                        padding: '0.9rem 1rem',
                                        borderRadius: '10px',
                                        border: isDirty ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
                                        backgroundColor: isDirty ? '#fffbeb' : '#ffffff',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        gap: '0.65rem',
                                        transition: 'border-color 0.15s ease, background-color 0.15s ease'
                                      }}
                                    >
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        {/* Dòng 1: Tên + Badge tùy chọn */}
                                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem' }}>
                                          <label
                                            title={item.key}
                                            style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a', margin: 0, lineHeight: 1.35 }}
                                          >
                                            {item.name}
                                          </label>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                            {showSystemKeys && (
                                              <code style={{ fontSize: '0.66rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '1px 5px', borderRadius: '4px' }}>
                                                {item.key}
                                              </code>
                                            )}
                                            {isDirty && (
                                              <span className="badge badge-warning" style={{ fontSize: '0.68rem', fontWeight: 700 }}>
                                                Đã sửa
                                              </span>
                                            )}
                                            {!isDirty && isCustom && (
                                              <span className="badge badge-info" style={{ fontSize: '0.66rem', fontWeight: 600 }} title={`Mặc định: ${item.defaultValue}`}>
                                                Tùy chỉnh
                                              </span>
                                            )}
                                          </div>
                                        </div>

                                        {/* Dòng 2: Mô tả gọn */}
                                        {item.description && (
                                          <p
                                            title={item.description}
                                            style={{
                                              margin: 0,
                                              fontSize: '0.74rem',
                                              color: '#64748b',
                                              lineHeight: 1.4,
                                              display: '-webkit-box',
                                              WebkitLineClamp: 2,
                                              WebkitBoxOrient: 'vertical',
                                              overflow: 'hidden'
                                            }}
                                          >
                                            {item.description}
                                          </p>
                                        )}
                                      </div>

                                      {/* Dòng 3: Ô nhập có đơn vị bên trong + nút Hoàn tác */}
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                          {renderControl(item, val, isDirty)}
                                        </div>
                                        {isDirty && (
                                          <button
                                            type="button"
                                            className="btn btn-outline"
                                            style={{ height: 36, padding: '0 0.55rem', flexShrink: 0, borderColor: '#f59e0b', color: '#b45309' }}
                                            onClick={() => handleChange(item.key, item.value)}
                                            title={`Hoàn tác về: ${formatDisplayValue(item, item.value)}`}
                                          >
                                            <Undo2 size={14} />
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {!isCollapsed && viewMode === 'TABLE' && (
                        <div className="table-container" style={{ margin: 0 }}>
                          <table className="resp-table-min">
                            <thead>
                              <tr>
                                <th>THAM SỐ NGHIỆP VỤ</th>
                                <th style={{ width: 250 }}>GIÁ TRỊ ÁP DỤNG</th>
                                <th className="text-center" style={{ width: 130 }}>MẶC ĐỊNH</th>
                                <th className="text-center" style={{ width: 90 }}>TRẠNG THÁI</th>
                              </tr>
                            </thead>
                            <tbody>
                              {groupItemsBySubgroup(catKey, items).map(sub => (
                                <React.Fragment key={sub.id}>
                                  {sub.title && (
                                    <tr style={{ backgroundColor: '#f8fafc' }}>
                                      <td colSpan={4} style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem', fontWeight: 700, color: '#334155', borderLeft: `3px solid ${catColor}` }}>
                                        {sub.title} ({sub.items.length})
                                      </td>
                                    </tr>
                                  )}
                                  {sub.items.map(item => {
                                    const val = formValues[item.key] !== undefined ? formValues[item.key] : item.value;
                                    const isDirty = dirtyKeys.has(item.key);
                                    const isCustom = customDefaultKeys.has(item.key);
                                    return (
                                      <tr key={item.key} style={{ backgroundColor: isDirty ? '#fffbeb' : undefined }}>
                                        <td>
                                          <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a' }}>
                                            {item.name}{' '}
                                            {showSystemKeys && (
                                              <code style={{ fontSize: '0.68rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '1px 5px', borderRadius: '4px', marginLeft: 4 }}>
                                                {item.key}
                                              </code>
                                            )}
                                          </div>
                                          {item.description && (
                                            <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: 2 }}>{item.description}</div>
                                          )}
                                        </td>
                                        <td>
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                            <div style={{ flex: 1 }}>{renderControl(item, val, isDirty)}</div>
                                            {isDirty && (
                                              <button
                                                type="button"
                                                className="btn btn-outline"
                                                style={{ height: 36, padding: '0 0.5rem' }}
                                                onClick={() => handleChange(item.key, item.value)}
                                                title="Hoàn tác"
                                              >
                                                <Undo2 size={14} />
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                        <td className="text-center text-xs text-muted font-semibold">
                                          {formatDisplayValue(item, item.defaultValue ?? item.value)}
                                        </td>
                                        <td className="text-center">
                                          {isDirty ? (
                                            <span className="badge badge-warning font-bold">Đã sửa</span>
                                          ) : isCustom ? (
                                            <span className="badge badge-info font-semibold">Tùy chỉnh</span>
                                          ) : (
                                            <span className="badge badge-outline">Chuẩn</span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </form>
          )}
        </div>
      </div>

      {/* 3. Sticky Floating Action Bar ở đáy màn hình (Chỉ hiện khi có thay đổi chưa lưu) */}
      {dirtyCount > 0 && (
        <div className="resp-floating-bar" style={{
          position: 'fixed',
          bottom: '1.25rem',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 40,
          background: 'rgba(255, 255, 255, 0.97)',
          backdropFilter: 'blur(10px)',
          border: '1px solid #cbd5e1',
          borderRadius: '14px',
          padding: '0.75rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1.25rem',
          flexWrap: 'wrap',
          boxShadow: '0 12px 30px rgba(15, 23, 42, 0.16)'
        }}>
          <span style={{ fontSize: '0.85rem', color: '#1e293b', fontWeight: 600 }}>
            Bạn có <strong style={{ color: '#d97706' }}>{dirtyCount} thay đổi</strong> chưa lưu
          </span>
          <div className="resp-floating-bar-actions" style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-outline"
              style={{ height: 36 }}
              onClick={handleDiscardAll}
              disabled={saving || resetting}
            >
              Hủy bỏ
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ height: 36, display: 'flex', alignItems: 'center', gap: '6px', padding: '0 1.2rem' }}
              onClick={handleSave}
              disabled={saving || resetting}
            >
              <Save size={15} />
              <span>{saving ? 'Đang lưu...' : `Lưu cấu hình (${dirtyCount})`}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SystemParameters;
