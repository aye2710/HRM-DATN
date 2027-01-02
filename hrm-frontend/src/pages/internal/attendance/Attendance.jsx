import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, Search, RefreshCw, Calendar, 
  FileSpreadsheet, X, ShieldAlert, Zap, Edit3, Plus, Upload
} from 'lucide-react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';
import { parseExcelFile } from '../../../utils/excelHelper';

export const AttendanceMgmt = () => {
  const initialTodayStr = toISODateString(new Date());
  const [activeTab, setActiveTab] = useState('matrix'); // 'matrix' | 'daily' | 'monthly'
  const [attendances, setAttendances] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [shiftPolicy, setShiftPolicy] = useState({
    startTime: '08:00',
    endTime: '17:30',
    breakTime: '12:00 - 13:30',
    workHours: 8,
    graceMinutes: 5,
    morningCutoff: '09:00',
    calcMode: 'PRO_RATA',
    minHoursFullDay: 7.0,
    minHoursHalfDay: 3.5,
  });

  // Filters
  const [selectedDate, setSelectedDate] = useState(initialTodayStr);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [matrixRange, setMatrixRange] = useState('W1'); // 'W1' (1-8), 'W2' (9-16), 'W3' (17-24), 'W4' (25-end), 'ALL' (1-end)
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Manual Adjust Modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    date: initialTodayStr,
    checkInTime: '08:00',
    checkOutTime: '17:30',
    status: 'NORMAL',
    workingDay: 1.0,
    note: '',
    autoHint: 'Đủ ca chuẩn (8.0h / 8.0h) → 1.0 công'
  });
  const [submittingManual, setSubmittingManual] = useState(false);
  const [monthSchedule, setMonthSchedule] = useState({
    standardDays: 26,
    weekdayCount: 22,
    workingSaturdays: [],
    offSaturdays: [],
    satMultiplier: 2
  });

  const monthStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

  const fetchData = async (autoSyncIfEmpty = false) => {
    setLoading(true);
    try {
      const [attRes, empRes, deptRes, schedRes, shiftsRes, settingsRes] = await Promise.all([
        axios.get(`/api/attendance?month=${monthStr}`),
        axios.get('/api/employees'),
        axios.get('/api/departments'),
        axios.get(`/api/attendance/month-schedule?year=${selectedYear}&month=${selectedMonth}`),
        axios.get('/api/attendance/shifts').catch(() => ({ data: [] })),
        axios.get('/api/settings').catch(() => ({ data: [] }))
      ]);
      const activeEmps = (empRes.data || []).filter(e => e.status !== 'RESIGNED');
      setEmployees(activeEmps);
      setDepartments(deptRes.data || []);
      const schedData = schedRes.data || { standardDays: 26, weekdayCount: 22, workingSaturdays: [], satMultiplier: 2 };
      setMonthSchedule(schedData);

      const shiftsList = Array.isArray(shiftsRes.data) ? shiftsRes.data : [];
      const defaultShift =
        shiftsList.find(s => s.isActive && s.name?.toLowerCase().includes('hành chính')) ||
        shiftsList.find(s => s.isActive && s.startTime === '08:00') ||
        shiftsList.find(s => s.isActive) ||
        null;
      const settingsList = Array.isArray(settingsRes.data) ? settingsRes.data : [];
      const sMap = Object.fromEntries(settingsList.map(s => [s.key, s.value]));
      setShiftPolicy({
        startTime: defaultShift?.startTime || '08:00',
        endTime: defaultShift?.endTime || String(sMap.STANDARD_SHIFT_END_TIME || '17:30'),
        breakTime: defaultShift?.breakTime ?? '12:00 - 13:30',
        workHours: Number(defaultShift?.workHours ?? sMap.STANDARD_WORK_HOURS_PER_DAY ?? 8),
        graceMinutes: Number(sMap.LATE_GRACE_PERIOD_MINUTES ?? 5),
        morningCutoff: String(sMap.MORNING_LATE_CUTOFF_TIME || '09:00').trim(),
        calcMode: String(sMap.ATTENDANCE_WORK_CALCULATION_MODE || 'PRO_RATA').toUpperCase().trim(),
        minHoursFullDay: Number(sMap.MIN_HOURS_FULL_DAY ?? 7.0),
        minHoursHalfDay: Number(sMap.MIN_HOURS_HALF_DAY ?? 3.5),
      });

      setAttendances(attRes.data || []);
    } catch (error) {
      console.error(error);
      toast.error('Lỗi khi tải dữ liệu chấm công');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(true);
  }, [selectedMonth, selectedYear]);

  // Import file Excel (.xlsx/.xls) hoặc CSV xuất từ máy chấm công vân tay / FaceID (Ronald Jack / ZKTeco)
  const handleImportMachineFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
      return toast.error('Vui lòng chọn file định dạng .xlsx, .xls hoặc .csv');
    }

    const toastId = toast.loading('Đang đọc và đồng bộ dữ liệu máy chấm công...');
    try {
      const logs = [];
      const findColVal = (row, patterns, fallbackIdx) => {
        const keys = Object.keys(row);
        const matchedKey = keys.find(k => {
          const clean = k.trim().toLowerCase();
          return patterns.some(p => clean.includes(p));
        });
        if (matchedKey !== undefined) return String(row[matchedKey] ?? '').trim();
        const vals = Object.values(row);
        return vals[fallbackIdx] !== undefined ? String(vals[fallbackIdx] ?? '').trim() : '';
      };

      if (file.name.toLowerCase().endsWith('.csv')) {
        const text = await file.text();
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        for (let i = 0; i < lines.length; i++) {
          if (i === 0 && (lines[i].toLowerCase().includes('mã') || lines[i].toLowerCase().includes('code'))) continue;
          const cols = lines[i].split(',').map(c => c.replace(/^"|"$/g, '').trim());
          if (cols.length >= 3) {
            logs.push({
              employeeCode: cols[0],
              date: cols[1],
              checkIn: cols[2] || '',
              checkOut: cols[3] || ''
            });
          }
        }
      } else {
        const rows = await parseExcelFile(file);
        for (const row of rows) {
          const employeeCode = findColVal(row, ['mã nv', 'mã nhân viên', 'employeecode', 'code'], 0);
          const date = findColVal(row, ['ngày', 'date'], 1);
          const checkIn = findColVal(row, ['giờ vào', 'checkin', 'check in', 'vào'], 2);
          const checkOut = findColVal(row, ['giờ ra', 'checkout', 'check out', 'ra'], 3);
          if (employeeCode && date) {
            logs.push({ employeeCode, date, checkIn, checkOut });
          }
        }
      }

      if (logs.length === 0) {
        toast.dismiss(toastId);
        return toast.error('File không có dữ liệu hợp lệ (Cột: Mã NV, Ngày YYYY-MM-DD, Giờ vào HH:mm, Giờ ra HH:mm)');
      }
      const res = await axios.post('/api/attendance/import-logs', { logs });
      toast.success(res.data.message || `Đã import ${logs.length} dòng log máy chấm công!`, { id: toastId });
      fetchData(false);
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi đọc file log máy chấm công', { id: toastId });
    }
  };

  // Danh sách các ngày trong tháng được chọn & lọc theo khung tuần/tháng
  const daysInSelectedMonth = useMemo(() => {
    const totalDays = new Date(selectedYear, selectedMonth, 0).getDate();
    const allDays = [];
    const dowNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const workSatSet = new Set(monthSchedule.workingSaturdays || []);
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(selectedYear, selectedMonth - 1, d);
      const dow = dateObj.getDay();
      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isWorkingSaturday = dow === 6 && workSatSet.has(dateStr);
      allDays.push({
        day: d,
        dateStr,
        dow,
        dowLabel: isWorkingSaturday ? `T7 (x${monthSchedule.satMultiplier || 2})` : dowNames[dow],
        isWorkingSaturday,
        isWeekend: dow === 0 || (dow === 6 && !isWorkingSaturday)
      });
    }

    if (matrixRange === 'W1') return allDays.filter(x => x.day >= 1 && x.day <= 8);
    if (matrixRange === 'W2') return allDays.filter(x => x.day >= 9 && x.day <= 16);
    if (matrixRange === 'W3') return allDays.filter(x => x.day >= 17 && x.day <= 24);
    if (matrixRange === 'W4') return allDays.filter(x => x.day >= 25);
    return allDays;
  }, [selectedMonth, selectedYear, matrixRange, monthSchedule]);

  // Map tra cứu nhanh bản ghi chấm công theo `${employeeId}_${YYYY-MM-DD}`
  const attendanceMap = useMemo(() => {
    const map = {};
    attendances.forEach(att => {
      if (!att.date) return;
      const dStr = att.date.split('T')[0];
      map[`${att.employeeId}_${dStr}`] = att;
    });
    return map;
  }, [attendances]);

  // Danh sách nhân viên đã lọc cho bảng Matrix
  const filteredMatrixEmployees = useMemo(() => {
    return employees.filter(emp => {
      const matchSearch = searchTerm === '' ||
        emp.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.code?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchDept = selectedDept === 'ALL' || emp.departmentId === selectedDept;
      return matchSearch && matchDept;
    });
  }, [employees, searchTerm, selectedDept]);

  const {
    currentPage: matrixPage,
    setCurrentPage: setMatrixPage,
    pageSize: matrixPageSize,
    setPageSize: setMatrixPageSize,
    totalItems: totalMatrixItems,
    totalPages: totalMatrixPages,
    paginatedItems: paginatedMatrixEmployees,
  } = usePagination(filteredMatrixEmployees, 10);

  // Filtered Daily Records
  const dailyRecords = useMemo(() => {
    return attendances.filter(att => {
      const recordDate = att.date ? att.date.split('T')[0] : '';
      const matchDate = recordDate === selectedDate;
      const matchSearch = searchTerm === '' || 
        (att.employee?.fullName?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (att.employee?.code?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchDept = selectedDept === 'ALL' || (att.employee?.departmentId || att.employee?.department?.id) === selectedDept;
      const matchStatus = selectedStatus === 'ALL' || att.status === selectedStatus;

      return matchDate && matchSearch && matchDept && matchStatus;
    });
  }, [attendances, selectedDate, searchTerm, selectedDept, selectedStatus]);

  // Monthly Aggregated Summary per Employee
  const monthlySummary = useMemo(() => {
    return employees.map(emp => {
      const empRecords = attendances.filter(att => {
        const dStr = toISODateString(att.date);
        return dStr && att.employeeId === emp.id && dStr.slice(0, 7) === monthStr;
      });

      const totalActualDays = empRecords.reduce((sum, r) => sum + (Number(r.workingDay) || 0), 0);
      const lateCount = empRecords.filter(
        r =>
          r.status === 'LATE' ||
          r.status === 'EARLY_LEAVE' ||
          (r.checkIn && !r.checkOut && !['ON_LEAVE', 'HOLIDAY', 'ABSENT'].includes(r.status))
      ).length;
      const earlyLeaveCount = empRecords.filter(r => r.status === 'EARLY_LEAVE').length;
      const onLeaveCount = Number(
        empRecords.reduce((sum, r) => {
          if (r.status !== 'ON_LEAVE') return sum;
          const wd = Number(r.workingDay || 0);
          if (wd <= 0) return sum; // Nghỉ không lương (KL) không tính vào Nghỉ phép (P)
          if (r.checkIn || r.checkOut) return sum + 0.5; // Nghỉ nửa buổi + đi làm nửa buổi
          return sum + wd;
        }, 0).toFixed(2)
      );
      const holidayCount = empRecords.filter(r => r.status === 'HOLIDAY').length;
      const absentCount = empRecords.filter(r => r.status === 'ABSENT').length;
      const standardDays = Number(monthSchedule.standardDays || 26);
      const completionRate = standardDays > 0 ? Math.min(100, Math.round((totalActualDays / standardDays) * 100)) : 0;

      return {
        employee: emp,
        standardDays,
        totalActualDays: Number(totalActualDays.toFixed(2)),
        lateCount,
        earlyLeaveCount,
        onLeaveCount,
        holidayCount,
        absentCount,
        completionRate
      };
    }).filter(item => {
      const matchSearch = searchTerm === '' || 
        item.employee.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.employee.code.toLowerCase().includes(searchTerm.toLowerCase());
      const matchDept = selectedDept === 'ALL' || item.employee.departmentId === selectedDept;
      return matchSearch && matchDept;
    });
  }, [employees, attendances, selectedMonth, selectedYear, searchTerm, selectedDept, monthSchedule]);

  // Phân trang Daily & Monthly
  const {
    currentPage: dailyPage,
    setCurrentPage: setDailyPage,
    pageSize: dailyPageSize,
    setPageSize: setDailyPageSize,
    totalItems: totalDailyItems,
    totalPages: totalDailyPages,
    paginatedItems: paginatedDailyRecords,
  } = usePagination(dailyRecords, 10);

  const {
    currentPage: monthlyPage,
    setCurrentPage: setMonthlyPage,
    pageSize: monthlyPageSize,
    setPageSize: setMonthlyPageSize,
    totalItems: totalMonthlyItems,
    totalPages: totalMonthlyPages,
    paginatedItems: paginatedMonthly,
  } = usePagination(monthlySummary, 10);

  // Daily Midnight Sweep Action
  const handleDailySweep = async () => {
    const confirmResult = await Swal.fire({
      title: 'Chốt công tự động (Daily Sweep)?',
      text: `Hệ thống sẽ quét và tự động chốt công cho toàn bộ nhân sự ngày ${formatDate(selectedDate)}. Nhân viên không check-in sẽ được ghi nhận Vắng (ABSENT), ngày Lễ tự động hưởng 1.0 công theo BLLĐ 2019 Điều 112.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Chốt công ngay',
      cancelButtonText: 'Đóng',
      confirmButtonColor: '#2563eb'
    });

    if (!confirmResult.isConfirmed) return;

    setSweeping(true);
    try {
      const res = await axios.post('/api/attendance/daily-sweep', {
        date: selectedDate
      });
      toast.success(res.data.message || 'Đã hoàn tất quét và chốt công ngày!');
      fetchData(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi quét chốt công');
    } finally {
      setSweeping(false);
    }
  };

  const formatTimeShort = (isoStr) => {
    if (!isoStr) return null;
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return null;
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(d);
      const hh = parts.find(p => p.type === 'hour')?.value || '00';
      const mm = parts.find(p => p.type === 'minute')?.value || '00';
      return `${hh === '24' ? '00' : hh}:${mm}`;
    } catch {
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }
  };

  // Submit Manual Adjustment
  const handleSubmitManual = async (e) => {
    e.preventDefault();
    if (!manualForm.employeeId || !manualForm.date) {
      return toast.error('Vui lòng chọn nhân viên và ngày chấm công');
    }

    setSubmittingManual(true);
    try {
      const checkInISO = manualForm.checkInTime ? `${manualForm.date}T${manualForm.checkInTime}:00+07:00` : null;
      const checkOutISO = manualForm.checkOutTime ? `${manualForm.date}T${manualForm.checkOutTime}:00+07:00` : null;

      const finalStatus = manualForm.status;
      const finalWorkingDay = Number(manualForm.workingDay ?? 1.0);

      const res = await axios.post('/api/attendance/manual', {
        employeeId: manualForm.employeeId,
        date: manualForm.date,
        checkIn: checkInISO,
        checkOut: checkOutISO,
        status: finalStatus,
        workingDay: finalWorkingDay,
        note: manualForm.note
      });

      toast.success('Ghi nhận điều chỉnh công thành công!');
      setShowManualModal(false);

      if (res.data?.record) {
        const updated = res.data.record;
        setAttendances(prev => {
          const targetDStr = manualForm.date;
          const idx = prev.findIndex(a => a.employeeId === manualForm.employeeId && a.date && a.date.startsWith(targetDStr));
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], ...updated };
            return next;
          }
          return [updated, ...prev];
        });
      }

      fetchData(false);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Lỗi khi lưu điều chỉnh công');
    } finally {
      setSubmittingManual(false);
    }
  };

  const parseHHMM = (str, fallbackMins) => {
    if (!str || typeof str !== 'string' || !str.includes(':')) return fallbackMins;
    const [h, m] = str.trim().split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return fallbackMins;
    return h * 60 + m;
  };

  // Tính toán số công & trạng thái tự động dựa trên giờ vào, giờ ra, cấu hình ca và ngày chấm công
  const calculateAutoWork = (inTime, outTime, dateStr, currentStatus) => {
    // Thứ 7 cách tuần x2 công (áp dụng đồng bộ với backend cho cả nghỉ phép/lễ nếu rơi vào T7 làm việc)
    let dayMult = 1.0;
    if (dateStr) {
      const parts = dateStr.split('-').map(Number);
      if (parts.length === 3) {
        const dObj = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
        if (dObj.getDay() === 6) {
          const isWorkingSat = Boolean(monthSchedule?.workingSaturdays?.includes(dateStr));
          if (isWorkingSat) {
            dayMult = Number(monthSchedule?.satMultiplier || 2.0);
          }
        }
      }
    }

    // Nếu là các loại nghỉ phép/lễ đặc thù:
    if (currentStatus === 'ON_LEAVE') {
      const w = Number((1.0 * dayMult).toFixed(2));
      return { work: w, status: 'ON_LEAVE', hint: `Nghỉ phép năm hưởng nguyên lương (${w} công)` };
    }
    if (currentStatus === 'ON_LEAVE_HALF') {
      const w = Number((0.5 * dayMult).toFixed(2));
      return { work: w, status: 'ON_LEAVE_HALF', hint: `Nửa ngày phép có lương (${w} công)` };
    }
    if (currentStatus === 'UNPAID_LEAVE') return { work: 0.0, status: 'UNPAID_LEAVE', hint: 'Nghỉ không hưởng lương (0 công)' };
    if (currentStatus === 'HOLIDAY') {
      const w = Number((1.0 * dayMult).toFixed(2));
      return { work: w, status: 'HOLIDAY', hint: `Nghỉ lễ tết theo quy định BLLĐ (${w} công)` };
    }
    if (currentStatus === 'ABSENT') return { work: 0.0, status: 'ABSENT', hint: 'Vắng không phép (0 công)' };

    if (!inTime || !outTime) {
      if (inTime && !outTime) {
        return { work: 0.0, status: 'EARLY_LEAVE', hint: 'Có giờ vào nhưng thiếu giờ ra (0 công - Chờ giải trình)' };
      }
      return { work: 0.0, status: 'ABSENT', hint: 'Chưa có giờ vào/ra' };
    }

    const [inH, inM] = inTime.split(':').map(Number);
    const [outH, outM] = outTime.split(':').map(Number);
    if (isNaN(inH) || isNaN(inM) || isNaN(outH) || isNaN(outM)) {
      return { work: 1.0, status: 'NORMAL', hint: 'Giờ chưa đúng định dạng' };
    }

    const inMins = inH * 60 + inM;
    const outMins = outH * 60 + outM;

    if (outMins <= inMins) {
      return { work: 0.0, status: 'EARLY_LEAVE', hint: 'Giờ ra phải lớn hơn giờ vào' };
    }

    const shiftStart = parseHHMM(shiftPolicy.startTime, 8 * 60);
    const shiftEnd = parseHHMM(shiftPolicy.endTime, 17 * 60 + 30);
    let breakStart = null;
    let breakEnd = null;
    if (shiftPolicy.breakTime && shiftPolicy.breakTime.includes('-')) {
      const [bStartStr, bEndStr] = shiftPolicy.breakTime.split('-');
      const bs = parseHHMM(bStartStr, NaN);
      const be = parseHHMM(bEndStr, NaN);
      if (Number.isFinite(bs) && Number.isFinite(be) && be > bs) {
        breakStart = bs;
        breakEnd = be;
      }
    }
    const cutoffMins = parseHHMM(shiftPolicy.morningCutoff, 9 * 60);
    const graceMins = Number.isFinite(shiftPolicy.graceMinutes) ? shiftPolicy.graceMinutes : 5;
    const standardHours = Number(shiftPolicy.workHours) > 0 ? Number(shiftPolicy.workHours) : 8.0;
    const minFull = Number(shiftPolicy.minHoursFullDay) > 0 ? Number(shiftPolicy.minHoursFullDay) : 7.0;
    const minHalf = Number(shiftPolicy.minHoursHalfDay) > 0 ? Number(shiftPolicy.minHoursHalfDay) : 3.5;
    const calcMode = shiftPolicy.calcMode === 'STEP_BASED' ? 'STEP_BASED' : 'PRO_RATA';
    const cutoffLabel = shiftPolicy.morningCutoff || '09:00';

    const morningForfeited = inMins > cutoffMins;
    const isLate = inMins > (shiftStart + graceMins);
    const isEarly = outMins < shiftEnd;

    const effStart = morningForfeited
      ? Math.max(inMins, breakEnd ?? (shiftStart + Math.floor((shiftEnd - shiftStart) / 2)))
      : Math.max(inMins, shiftStart);
    const effEnd = Math.min(outMins, shiftEnd);

    if (effEnd <= effStart) {
      return {
        work: 0.0,
        status: morningForfeited ? 'LATE' : 'EARLY_LEAVE',
        hint: morningForfeited ? `Đến sau ${cutoffLabel} (hủy công sáng) & không làm ca chiều → 0 công` : 'Thời gian làm ngoài ca'
      };
    }

    let breakDeduction = 0;
    if (!morningForfeited && breakStart !== null && breakEnd !== null) {
      const overlapStart = Math.max(effStart, breakStart);
      const overlapEnd = Math.min(effEnd, breakEnd);
      if (overlapEnd > overlapStart) {
        breakDeduction = overlapEnd - overlapStart;
      }
    }

    const netMins = Math.max(0, (effEnd - effStart) - breakDeduction);
    const netHours = Math.round((netMins / 60) * 100) / 100;

    let autoStatus = 'NORMAL';
    if (morningForfeited || isLate) {
      autoStatus = 'LATE';
    } else if (isEarly) {
      autoStatus = 'EARLY_LEAVE';
    }

    if (morningForfeited) {
      if (netHours < minHalf) {
        return {
          work: 0.0,
          status: 'LATE',
          hint: `Đến sau ${cutoffLabel} (hủy công sáng) & Chiều làm ${netHours}h < ${minHalf}h → 0 công`
        };
      }
      const afternoonBase = calcMode === 'PRO_RATA'
        ? Math.min(0.5, Math.round((netHours / standardHours) * 100) / 100)
        : 0.5;
      const afternoonWork = Number((afternoonBase * dayMult).toFixed(2));
      return {
        work: afternoonWork,
        status: 'LATE',
        hint: `Đến sau ${cutoffLabel} (hủy công sáng) & Chiều làm ${netHours}h → ${afternoonWork} công`
      };
    }

    if (calcMode === 'STEP_BASED') {
      if (netHours >= minFull) {
        const fullWork = Number((1.0 * dayMult).toFixed(2));
        return {
          work: fullWork,
          status: autoStatus,
          hint: `Đạt ngưỡng cả ngày (${netHours}h ≥ ${minFull}h) → ${fullWork} công`
        };
      }
      if (netHours >= minHalf) {
        const halfWork = Number((0.5 * dayMult).toFixed(2));
        return {
          work: halfWork,
          status: autoStatus,
          hint: `Đạt ngưỡng nửa ngày (${netHours}h ≥ ${minHalf}h) → ${halfWork} công`
        };
      }
      return {
        work: 0.0,
        status: autoStatus,
        hint: `Thời gian làm ${netHours}h < ${minHalf}h (dưới sàn nửa ngày) → 0 công`
      };
    }

    if (!isEarly && netHours >= standardHours - 0.25) {
      const fullWork = Number((1.0 * dayMult).toFixed(2));
      return {
        work: fullWork,
        status: autoStatus,
        hint: `Đủ ca chuẩn (${netHours}h / ${standardHours}h) → ${fullWork} công`
      };
    }

    if (netHours < minHalf) {
      return {
        work: 0.0,
        status: autoStatus,
        hint: `Thời gian làm ${netHours}h < ${minHalf}h (dưới sàn nửa ngày) → 0 công`
      };
    }

    // Pro-rata: netHours / standardHours
    const ratio = Math.min(1.0, Math.round((netHours / standardHours) * 100) / 100);
    const proRataWork = Number((ratio * dayMult).toFixed(2));
    return {
      work: proRataWork,
      status: autoStatus,
      hint: `Làm thực tế ${netHours}h / ${standardHours}h → ${proRataWork} công (${isEarly ? 'Về sớm' : 'Đúng giờ'})`
    };
  };

  // Mở modal điều chỉnh công mới từ nút bấm header (reset trắng để HR tự chọn)
  const handleOpenNewAdjust = () => {
    const todayStr = toISODateString(new Date());
    const defaultStart = shiftPolicy.startTime || '08:00';
    const defaultEnd = shiftPolicy.endTime || '17:30';
    const auto = calculateAutoWork(defaultStart, defaultEnd, todayStr, 'NORMAL');
    setManualForm({
      employeeId: '',
      date: todayStr,
      checkInTime: defaultStart,
      checkOutTime: defaultEnd,
      status: auto.status,
      workingDay: auto.work,
      note: '',
      autoHint: auto.hint
    });
    setShowManualModal(true);
  };

  const mapDbStatusToFormStatus = (att) => {
    if (!att?.status) return 'NORMAL';
    if (att.status === 'ON_LEAVE') {
      const wd = Number(att.workingDay ?? 1);
      if (att.checkIn || att.checkOut) return 'ON_LEAVE_HALF';
      if (wd === 0) return 'UNPAID_LEAVE';
      if (wd > 0 && wd < 1) return 'ON_LEAVE_HALF';
      return 'ON_LEAVE';
    }
    return att.status;
  };

  // Tự động dò tìm dữ liệu công thực tế của nhân sự theo ngày được chọn để điền vào form
  const handleSyncFormWithAttendance = (empId, dateStr) => {
    if (!empId || !dateStr) return;
    const att = attendances.find(a =>
      a.employeeId === empId && toISODateString(a.date) === dateStr
    );

    if (att) {
      const inTime = att.checkIn ? formatTimeShort(att.checkIn) : '';
      const outTime = att.checkOut ? formatTimeShort(att.checkOut) : '';
      const mappedStatus = mapDbStatusToFormStatus(att);
      const auto = calculateAutoWork(inTime, outTime, dateStr, mappedStatus);
      setManualForm(prev => ({
        ...prev,
        employeeId: empId,
        date: dateStr,
        checkInTime: inTime,
        checkOutTime: outTime,
        status: mappedStatus,
        workingDay: att.workingDay !== undefined ? Number(att.workingDay) : auto.work,
        note: prev.note || 'Hiệu chỉnh công trực tiếp bởi HR',
        autoHint: auto.hint
      }));
    } else {
      const defaultStart = shiftPolicy.startTime || '08:00';
      const defaultEnd = shiftPolicy.endTime || '17:30';
      const auto = calculateAutoWork(defaultStart, defaultEnd, dateStr, 'NORMAL');
      setManualForm(prev => ({
        ...prev,
        employeeId: empId,
        date: dateStr,
        checkInTime: defaultStart,
        checkOutTime: defaultEnd,
        status: auto.status,
        workingDay: auto.work,
        autoHint: auto.hint
      }));
    }
  };

  // Quick Open Manual Adjustment from table row or matrix cell
  const handleOpenEditRow = (att, fallbackEmpId = '', fallbackDateStr = '') => {
    const targetEmpId = att?.employeeId || fallbackEmpId;
    const targetDate = fallbackDateStr || (att?.date ? toISODateString(att.date) : selectedDate);

    if (att) {
      const inTime = att.checkIn ? formatTimeShort(att.checkIn) : '';
      const outTime = att.checkOut ? formatTimeShort(att.checkOut) : '';
      const mappedStatus = mapDbStatusToFormStatus(att);
      const auto = calculateAutoWork(inTime, outTime, targetDate, mappedStatus);
      setManualForm({
        employeeId: targetEmpId,
        date: targetDate,
        checkInTime: inTime,
        checkOutTime: outTime,
        status: mappedStatus,
        workingDay: att.workingDay !== undefined ? Number(att.workingDay) : auto.work,
        note: 'Hiệu chỉnh công trực tiếp bởi HR',
        autoHint: auto.hint
      });
    } else {
      const defaultStart = shiftPolicy.startTime || '08:00';
      const defaultEnd = shiftPolicy.endTime || '17:30';
      const auto = calculateAutoWork(defaultStart, defaultEnd, targetDate, 'NORMAL');
      setManualForm({
        employeeId: targetEmpId,
        date: targetDate,
        checkInTime: defaultStart,
        checkOutTime: defaultEnd,
        status: auto.status,
        workingDay: auto.work,
        note: 'Bổ sung công trực tiếp trên bảng ma trận',
        autoHint: auto.hint
      });
    }
    setShowManualModal(true);
  };

  // Export CSV
  const handleExportCSV = () => {
    const DAILY_STATUS_VI = {
      NORMAL: 'Đúng giờ',
      LATE: 'Đi muộn',
      EARLY_LEAVE: 'Thiếu giờ / Về sớm',
      ON_LEAVE: 'Nghỉ phép',
      HOLIDAY: 'Ngày Lễ',
      ABSENT: 'Vắng mặt'
    };
    if (activeTab === 'daily') {
      if (dailyRecords.length === 0) return toast.error('Không có dữ liệu ngày để xuất');
      const headers = ['Mã NV', 'Họ và Tên', 'Phòng ban', 'Ngày', 'Giờ vào', 'Giờ ra', 'Trạng thái', 'Số công'];
      const rows = dailyRecords.map(r => [
        `"${r.employee?.code || ''}"`,
        `"${r.employee?.fullName || ''}"`,
        `"${r.employee?.department?.name || ''}"`,
        `"${formatDate(r.date)}"`,
        `"${r.checkIn ? formatTimeShort(r.checkIn) : '--:--'}"`,
        `"${r.checkOut ? formatTimeShort(r.checkOut) : '--:--'}"`,
        `"${DAILY_STATUS_VI[r.status] || r.status || 'Vắng mặt'}"`,
        Number(r.workingDay)
      ]);
      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Bang_Cong_Ngay_${selectedDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      if (monthlySummary.length === 0) return toast.error('Không có dữ liệu tháng để xuất');
      const headers = ['Mã NV', 'Họ và Tên', 'Phòng ban', 'Công chuẩn', 'Công thực tế', 'Số lần đi muộn/thiếu giờ', 'Số ngày vắng', 'Tỷ lệ hoàn thành'];
      const rows = monthlySummary.map(m => [
        `"${m.employee.code}"`,
        `"${m.employee.fullName}"`,
        `"${m.employee.department?.name || ''}"`,
        m.standardDays,
        m.totalActualDays,
        m.lateCount,
        m.absentCount,
        `"${m.completionRate}%"`
      ]);
      const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Tong_Hop_Cong_Thang_${selectedMonth}_${selectedYear}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Clock size={20} />}
        title="Bảng Chấm Công Doanh Nghiệp"
        subtitle="Click trực tiếp vào từng ô ngày trên bảng ma trận để điều chỉnh hoặc bổ sung giờ Vào / Ra."
        actions={
          <>
            <label
              className="btn btn-outline"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.75rem', fontSize: '0.8rem', height: 34, borderColor: '#CBD5E1', color: '#334155', fontWeight: 600, cursor: 'pointer', margin: 0 }}
              title="Import file Excel (.xlsx/.xls) hoặc CSV xuất từ máy chấm công vân tay / FaceID (Mã NV, YYYY-MM-DD, HH:mm, HH:mm)"
            >
              <Upload size={14} /> Import file máy
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportMachineFile} style={{ display: 'none' }} />
            </label>

            <button 
              onClick={handleOpenNewAdjust} 
              className="btn btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.8rem', fontSize: '0.8rem', height: 34 }}
            >
              <Plus size={14} /> Điều chỉnh công
            </button>

            <button 
              onClick={handleExportCSV} 
              className="btn btn-outline"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.4rem 0.75rem', fontSize: '0.8rem', height: 34, borderColor: '#CBD5E1', color: '#059669' }}
            >
              <FileSpreadsheet size={14} /> Xuất Excel
            </button>

            <button 
              onClick={() => fetchData(false)} 
              className="btn btn-outline"
              style={{ padding: '0.4rem 0.55rem', height: 34, borderColor: '#CBD5E1', color: '#64748B' }}
              title="Tải lại dữ liệu"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            </button>
          </>
        }
      />

      {/* 2. Tab Bar & Single-Line Filter Controls */}
      <div className="resp-stack" style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        padding: '0.6rem 0.85rem',
        border: '1px solid #E2E8F0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}>
        {/* Tab Buttons */}
        <div className="resp-tabs-scroll" style={{ display: 'flex', gap: '0.2rem', backgroundColor: '#F1F5F9', padding: '0.2rem', borderRadius: '0.5rem' }}>
          <button
            onClick={() => setActiveTab('matrix')}
            style={{
              padding: '0.38rem 0.85rem',
              borderRadius: '0.375rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              backgroundColor: activeTab === 'matrix' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'matrix' ? '#2563EB' : '#64748B',
              boxShadow: activeTab === 'matrix' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Bảng chấm công (Ma trận)
          </button>
          <button
            onClick={() => {
              setActiveTab('daily');
              if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
                const [sy, sm] = selectedDate.split('-').map(Number);
                if (sy && sm && (sy !== Number(selectedYear) || sm !== Number(selectedMonth))) {
                  setSelectedYear(sy);
                  setSelectedMonth(sm);
                }
              }
            }}
            style={{
              padding: '0.38rem 0.85rem',
              borderRadius: '0.375rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              backgroundColor: activeTab === 'daily' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'daily' ? '#2563EB' : '#64748B',
              boxShadow: activeTab === 'daily' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Nhật ký theo ngày
          </button>
          <button
            onClick={() => setActiveTab('monthly')}
            style={{
              padding: '0.38rem 0.85rem',
              borderRadius: '0.375rem',
              fontSize: '0.8rem',
              fontWeight: 600,
              border: 'none',
              cursor: 'pointer',
              backgroundColor: activeTab === 'monthly' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'monthly' ? '#2563EB' : '#64748B',
              boxShadow: activeTab === 'monthly' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.15s ease'
            }}
          >
            Tổng hợp công tháng
          </button>
        </div>

        {/* Filters */}
        <div className="resp-filter-bar" style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {activeTab === 'daily' ? (
            <div className="resp-filter-bar" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748B', whiteSpace: 'nowrap' }}>Ngày:</span>
              <DateInput 
                value={selectedDate} 
                onChange={e => {
                  const newDate = e.target.value;
                  setSelectedDate(newDate);
                  setDailyPage(1);
                  if (newDate && /^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
                    const [ny, nm] = newDate.split('-').map(Number);
                    if (ny && nm && (ny !== Number(selectedYear) || nm !== Number(selectedMonth))) {
                      setSelectedYear(ny);
                      setSelectedMonth(nm);
                    }
                  }
                }}
                className="form-input resp-filter-item"
                style={{ width: '150px', fontSize: '0.8rem', height: 32 }}
              />
            </div>
          ) : (
            <div className="resp-wrap resp-full" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <select 
                value={selectedMonth} 
                onChange={e => { setSelectedMonth(Number(e.target.value)); setMatrixPage(1); setMonthlyPage(1); }}
                className="form-input" 
                style={{ width: 'auto', padding: '0.25rem 0.55rem', fontSize: '0.8rem', height: 32, fontWeight: 600 }}
              >
                {[...Array(12)].map((_, i) => (
                  <option key={i + 1} value={i + 1}>Tháng {i + 1}</option>
                ))}
              </select>
              <select 
                value={selectedYear} 
                onChange={e => { setSelectedYear(Number(e.target.value)); setMatrixPage(1); setMonthlyPage(1); }}
                className="form-input" 
                style={{ width: 'auto', padding: '0.25rem 0.55rem', fontSize: '0.8rem', height: 32, fontWeight: 600 }}
              >
                <option value={2025}>2025</option>
                <option value={2026}>2026</option>
                <option value={2027}>2027</option>
              </select>

              {activeTab === 'matrix' && (
                <select
                  value={matrixRange}
                  onChange={e => setMatrixRange(e.target.value)}
                  className="form-input"
                  style={{ width: 'auto', padding: '0.25rem 0.55rem', fontSize: '0.8rem', height: 32, backgroundColor: '#F8FAFC', color: '#1E293B', fontWeight: 600 }}
                >
                  <option value="W1">Ngày 01 ➔ 08 (Tuần 1)</option>
                  <option value="W2">Ngày 09 ➔ 16 (Tuần 2)</option>
                  <option value="W3">Ngày 17 ➔ 24 (Tuần 3)</option>
                  <option value="W4">Ngày 25 ➔ Cuối tháng</option>
                  <option value="ALL">Cả tháng (01 ➔ {new Date(selectedYear, selectedMonth, 0).getDate()})</option>
                </select>
              )}
            </div>
          )}

          <select 
            value={selectedDept} 
            onChange={e => { setSelectedDept(e.target.value); setMatrixPage(1); setDailyPage(1); setMonthlyPage(1); }}
            className="form-input resp-filter-item"
            style={{ width: 'auto', minWidth: 145, padding: '0.25rem 0.55rem', fontSize: '0.8rem', height: 32 }}
          >
            <option value="ALL">Tất cả phòng ban</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          {activeTab === 'daily' && (
            <select 
              value={selectedStatus} 
              onChange={e => { setSelectedStatus(e.target.value); setDailyPage(1); }}
              className="form-input resp-filter-item"
              style={{ width: 'auto', minWidth: 135, padding: '0.25rem 0.55rem', fontSize: '0.8rem', height: 32 }}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="NORMAL">Đúng giờ</option>
              <option value="LATE">Đi muộn</option>
              <option value="EARLY_LEAVE">Về sớm</option>
              <option value="ON_LEAVE">Nghỉ phép</option>
              <option value="HOLIDAY">Ngày Lễ</option>
              <option value="ABSENT">Vắng mặt</option>
            </select>
          )}

          <div className="resp-filter-item" style={{ position: 'relative', width: 185 }}>
            <Search size={14} style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
            <input 
              type="text" 
              placeholder="Tìm Tên hoặc Mã NV..."
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setMatrixPage(1); setDailyPage(1); setMonthlyPage(1); }}
              className="form-input"
              style={{ paddingLeft: '1.9rem', paddingRight: '0.5rem', width: '100%', fontSize: '0.8rem', height: 32 }}
            />
          </div>
        </div>
      </div>

      {/* 3. Main Data Table */}
      <div style={{
        backgroundColor: '#FFFFFF',
        borderRadius: '0.75rem',
        border: '1px solid #E2E8F0',
        overflow: 'hidden',
        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
      }}>
        {activeTab === 'matrix' ? (
          /* TAB 1: TIMESHEET MATRIX (GIỐNG BẢNG CHẤM CÔNG THỰC TẾ DOANH NGHIỆP) */
          <div>
            {/* Chú thích nhanh (Legend bar) + Điều hướng tuần */}
            <div style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#F8FAFC',
              borderBottom: '1px solid #E2E8F0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              fontSize: '0.75rem',
              color: '#475569'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#EBFBEE', border: '1px solid #A7F3D0', display: 'inline-block' }} />
                  <span>Đủ công</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#FFF8DB', border: '1px solid #FDE68A', display: 'inline-block' }} />
                  <span>⚠ Đi muộn / Quên ra</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#EEF2FF', border: '1px solid #C7D2FE', display: 'inline-block' }} />
                  <span><strong style={{ color: '#2563EB' }}>P</strong>: Phép năm (1 công)</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#E0F2FE', border: '1px solid #BAE6FD', display: 'inline-block' }} />
                  <span><strong style={{ color: '#0284C7' }}>P/2</strong>: Nửa ngày phép (0.5)</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#F1F5F9', border: '1px solid #CBD5E1', display: 'inline-block' }} />
                  <span><strong style={{ color: '#475569' }}>KL</strong>: Nghỉ không lương (0)</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#FAF5FF', border: '1px solid #E9D5FF', display: 'inline-block' }} />
                  <span><strong style={{ color: '#9333EA' }}>Lễ</strong>: Nghỉ lễ tết BLLĐ</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#FEF2F2', border: '1px solid #FECACA', display: 'inline-block' }} />
                  <span><strong style={{ color: '#DC2626' }}>KP</strong>: Không phép</span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: '#FAFAFA', border: '1px solid #E2E8F0', display: 'inline-block' }} />
                  <span><strong>—</strong>: Nghỉ tuần</span>
                </span>
              </div>

              <div className="resp-tabs-scroll resp-full" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {['W1', 'W2', 'W3', 'W4', 'ALL'].map((key, i) => {
                  const labels = ['Tuần 1 (01-08)', 'Tuần 2 (09-16)', 'Tuần 3 (17-24)', 'Tuần 4 (25+)', 'Cả tháng'];
                  return (
                    <button
                      key={key}
                      onClick={() => setMatrixRange(key)}
                      style={{
                        border: '1px solid',
                        borderColor: matrixRange === key ? '#2563EB' : '#CBD5E1',
                        backgroundColor: matrixRange === key ? '#EFF6FF' : '#FFFFFF',
                        color: matrixRange === key ? '#1D4ED8' : '#475569',
                        fontWeight: matrixRange === key ? 700 : 500,
                        fontSize: '0.72rem',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      {labels[i]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="resp-table-scroll" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: matrixRange === 'ALL' ? 'fixed' : 'auto' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <th className="resp-sticky-col" style={{
                      position: 'sticky',
                      left: 0,
                      zIndex: 3,
                      backgroundColor: '#F8FAFC',
                      width: 210,
                      minWidth: 210,
                      padding: '0.6rem 0.9rem',
                      textAlign: 'left',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#334155',
                      borderRight: '2px solid #E2E8F0'
                    }}>
                      HỌ VÀ TÊN NHÂN SỰ
                    </th>
                    {daysInSelectedMonth.map(d => (
                      <th
                        key={d.dateStr}
                        style={{
                          width: matrixRange === 'ALL' ? 68 : 'auto',
                          minWidth: 68,
                          padding: '0.45rem 0.35rem',
                          textAlign: 'center',
                          backgroundColor: d.isWeekend ? '#F1F5F9' : '#F8FAFC',
                          color: d.isWeekend ? '#64748B' : '#334155',
                          borderRight: '1px solid #E2E8F0',
                          fontSize: '0.72rem',
                          textTransform: 'none'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: d.dow === 0 ? '#DC2626' : d.dow === 6 ? '#D97706' : '#1E293B' }}>
                          {d.dowLabel}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 500 }}>
                          {String(d.day).padStart(2, '0')}/{String(selectedMonth).padStart(2, '0')}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={daysInSelectedMonth.length + 1} style={{ textAlign: 'center', padding: '3rem', color: '#94A3B8' }}>
                        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                        Đang tải bảng chấm công ma trận...
                      </td>
                    </tr>
                  ) : paginatedMatrixEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={daysInSelectedMonth.length + 1} style={{ textAlign: 'center', padding: '3rem', color: '#94A3B8' }}>
                        Không tìm thấy nhân sự phù hợp với bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    paginatedMatrixEmployees.map(emp => (
                      <tr key={emp.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                        {/* Cột Tên Nhân viên cố định bên trái */}
                        <td className="resp-sticky-col" style={{
                          position: 'sticky',
                          left: 0,
                          zIndex: 2,
                          backgroundColor: '#FFFFFF',
                          padding: '0.65rem 0.9rem',
                          borderRight: '2px solid #E2E8F0',
                          verticalAlign: 'middle'
                        }}>
                          <div style={{ fontWeight: 700, color: '#1E293B', fontSize: '0.84rem', lineHeight: 1.3 }}>
                            {emp.fullName}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: 1 }}>
                            {emp.code} • {emp.department?.name || 'Chưa xếp PB'}
                          </div>
                        </td>

                        {/* Các ô ngày trong kỳ */}
                        {daysInSelectedMonth.map(d => {
                          const att = attendanceMap[`${emp.id}_${d.dateStr}`];
                          const checkInStr = att?.checkIn ? formatTimeShort(att.checkIn) : null;
                          const checkOutStr = att?.checkOut ? formatTimeShort(att.checkOut) : null;

                          // Xác định trạng thái phân loại chi tiết các loại nghỉ và ký hiệu chuẩn
                          const isHoliday = att?.status === 'HOLIDAY';
                          const isAbsent = att?.status === 'ABSENT';
                          const isLeave = att?.status === 'ON_LEAVE';
                          const workDayVal = att?.workingDay !== undefined ? Number(att.workingDay) : null;

                          // Phân loại cụ thể phép:
                          const isPaidLeaveFull = isLeave && (workDayVal === null || workDayVal >= 1.0);
                          const isPaidLeaveHalf = isLeave && workDayVal === 0.5;
                          const isUnpaidLeave = isLeave && workDayVal === 0;

                          const isMissingOut = Boolean(checkInStr && !checkOutStr && !isLeave && !isHoliday && !isAbsent);
                          const isLateOrEarly = att?.status === 'LATE' || att?.status === 'EARLY_LEAVE' || isMissingOut;
                          const isNormalFull = Boolean(checkInStr && checkOutStr && !isLateOrEarly);

                          let cellBg = '#FFFFFF';
                          if (d.isWeekend && !att) cellBg = '#FAFAFA';
                          else if (isPaidLeaveFull) cellBg = '#EEF2FF'; // Xanh tím nhạt cho chữ P (1 công)
                          else if (isPaidLeaveHalf) cellBg = '#E0F2FE'; // Xanh cyan nhạt cho P/2 (0.5 công)
                          else if (isUnpaidLeave) cellBg = '#F1F5F9'; // Xám nhạt cho KL (0 công)
                          else if (isHoliday) cellBg = '#FAF5FF'; // Tím nhạt cho Lễ
                          else if (isAbsent) cellBg = '#FEF2F2'; // Đỏ nhạt cho KP
                          else if (isLateOrEarly) cellBg = '#FFF8DB'; // Vàng cam nhạt cảnh báo ⚠
                          else if (isNormalFull) cellBg = '#EBFBEE'; // Xanh lá nhạt đủ công

                          const cellTooltip = att ? (
                            `${emp.fullName} - Ngày ${d.day}/${selectedMonth}/${selectedYear}\n` +
                            `• Trạng thái: ${att.status === 'NORMAL' ? 'Đúng giờ' : att.status === 'LATE' ? 'Đi muộn ⚠' : att.status === 'EARLY_LEAVE' ? 'Về sớm ⚠' : att.status === 'ON_LEAVE' ? 'Nghỉ phép' : att.status === 'HOLIDAY' ? 'Nghỉ lễ' : att.status === 'ABSENT' ? 'Không phép' : att.status}\n` +
                            `• Quẹt thẻ: Vào ${checkInStr || '--:--'} | Ra ${checkOutStr || '—'}\n` +
                            `• Công ghi nhận: ${workDayVal !== null ? workDayVal : 0} công` +
                            (workDayVal && workDayVal < 1.0 && workDayVal > 0 ? ` (Tỷ lệ giờ làm / 8 tiếng)` : '') +
                            `\n(Nhấn để xem hoặc điều chỉnh)`
                          ) : `Chưa có chấm công ngày ${d.day}/${selectedMonth}/${selectedYear} (Nhấn để chấm bù)`;

                          return (
                            <td
                              key={d.dateStr}
                              onClick={() => handleOpenEditRow(att, emp.id, d.dateStr)}
                              title={cellTooltip}
                              style={{
                                backgroundColor: cellBg,
                                borderRight: '1px solid #E2E8F0',
                                padding: '0.5rem 0.55rem',
                                verticalAlign: 'middle',
                                cursor: 'pointer',
                                minWidth: 68,
                                height: 54,
                                transition: 'filter 0.12s ease'
                              }}
                            >
                              {!att ? (
                                <div style={{ color: '#475569', fontSize: '0.82rem', fontWeight: 500 }}>—</div>
                              ) : isPaidLeaveFull ? (
                                <div style={{ color: '#2563EB', fontSize: '0.82rem', fontWeight: 700 }} title="Nghỉ phép năm hưởng nguyên lương (1.0 công)">P</div>
                              ) : isPaidLeaveHalf ? (
                                <div style={{ color: '#0284C7', fontSize: '0.82rem', fontWeight: 700 }} title="Nghỉ nửa ngày phép (0.5 công)">P/2</div>
                              ) : isUnpaidLeave ? (
                                <div style={{ color: '#475569', fontSize: '0.82rem', fontWeight: 700 }} title="Nghỉ không hưởng lương (0.0 công)">KL</div>
                              ) : isHoliday ? (
                                <div style={{ color: '#9333EA', fontSize: '0.78rem', fontWeight: 700 }} title="Nghỉ lễ tết theo quy định BLLĐ (Hưởng nguyên lương)">Lễ</div>
                              ) : isAbsent ? (
                                <div style={{ color: '#DC2626', fontSize: '0.78rem', fontWeight: 700 }} title="Nghỉ không phép (Trừ công)">KP</div>
                              ) : isLateOrEarly ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.78rem', lineHeight: 1.25 }}>
                                  <div style={{ color: '#854D0E', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                    ⚠ {checkInStr || '--:--'}
                                  </div>
                                  <div style={{ color: '#854D0E', fontWeight: 500 }}>
                                    {checkOutStr || '—'}
                                  </div>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.78rem', lineHeight: 1.25 }}>
                                  <div style={{ color: '#14532D', fontWeight: 500 }}>
                                    {checkInStr || '--:--'}
                                  </div>
                                  <div style={{ color: '#14532D', fontWeight: 500 }}>
                                    {checkOutStr || '—'}
                                  </div>
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Phân trang Matrix */}
            <TablePagination
              currentPage={matrixPage}
              totalPages={totalMatrixPages}
              pageSize={matrixPageSize}
              totalItems={totalMatrixItems}
              onPageChange={setMatrixPage}
              onPageSizeChange={setMatrixPageSize}
              itemLabel="nhân sự"
            />
          </div>
        ) : activeTab === 'daily' ? (
          /* TAB 2: DAILY ATTENDANCE */
          <div>
            <div className="resp-table-scroll" style={{ overflowX: 'auto' }}>
            <table className="w-full text-left resp-table-min-lg" style={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  <th style={{ padding: '0.75rem 1rem', width: 100 }}>Mã NV</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Nhân sự</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Phòng ban</th>
                  <th style={{ padding: '0.75rem 1rem', width: 120 }}>Giờ Check-in</th>
                  <th style={{ padding: '0.75rem 1rem', width: 120 }}>Giờ Check-out</th>
                  <th style={{ padding: '0.75rem 1rem', width: 120 }}>Đi muộn (phút)</th>
                  <th style={{ padding: '0.75rem 1rem', width: 130 }}>Trạng thái</th>
                  <th style={{ padding: '0.75rem 1rem', width: 90, textAlign: 'center' }}>Số công</th>
                  <th style={{ padding: '0.75rem 1rem', width: 85, textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '3rem', color: '#94A3B8' }}>
                      <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
                      Đang tải dữ liệu chấm công...
                    </td>
                  </tr>
                ) : dailyRecords.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem', color: '#94A3B8' }}>
                      <Clock size={28} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
                      <div>Không có bản ghi chấm công nào trong ngày {formatDate(selectedDate)}.</div>
                      <button
                        onClick={handleDailySweep}
                        disabled={sweeping}
                        className="btn btn-outline"
                        style={{ marginTop: '0.75rem', fontSize: '0.8rem', height: 32 }}
                      >
                        <Zap size={14} /> {sweeping ? 'Đang quét chốt công...' : 'Quét chốt công ngày này'}
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedDailyRecords.map(att => {
                    const checkInDate = att.checkIn ? new Date(att.checkIn) : null;
                    const checkOutDate = att.checkOut ? new Date(att.checkOut) : null;

                    const checkInShort = formatTimeShort(att.checkIn);
                    let lateMinutes = 0;
                    if (checkInShort && att.status !== 'ON_LEAVE' && att.status !== 'HOLIDAY' && att.status !== 'ABSENT') {
                      const [sH = 8, sM = 0] = String(shiftPolicy.startTime || '08:00').split(':').map(Number);
                      const [cH = 0, cM = 0] = checkInShort.split(':').map(Number);
                      const totalMin = cH * 60 + cM;
                      const standardMin = sH * 60 + sM;
                      if (totalMin > standardMin) {
                        lateMinutes = totalMin - standardMin;
                      }
                    }

                    return (
                      <tr key={att.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                        <td style={{ padding: '0.65rem 1rem', fontWeight: 700, color: '#2563EB' }}>
                          {att.employee?.code || '—'}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                          {att.employee?.fullName}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', color: '#475569' }}>
                          {att.employee?.department?.name || '—'}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: checkInDate ? '#0F172A' : '#94A3B8' }}>
                          {checkInDate ? formatTimeShort(att.checkIn) : '--:--'}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: checkOutDate ? '#0F172A' : '#94A3B8' }}>
                          {checkOutDate ? formatTimeShort(att.checkOut) : '—'}
                        </td>
                        <td style={{ padding: '0.65rem 1rem' }}>
                          {lateMinutes > 0 ? (
                            <span style={{ color: lateMinutes > shiftPolicy.graceMinutes ? '#B91C1C' : '#B45309', fontWeight: 600 }}>
                              +{lateMinutes} phút {lateMinutes <= shiftPolicy.graceMinutes ? '(ân hạn)' : ''}
                            </span>
                          ) : (
                            <span style={{ color: '#059669', fontSize: '0.8rem' }}>Đúng giờ</span>
                          )}
                        </td>
                        <td style={{ padding: '0.65rem 1rem' }}>
                          {att.status === 'NORMAL' && <span className="badge badge-success">Đúng giờ</span>}
                          {att.status === 'LATE' && <span className="badge badge-warning">Đi muộn</span>}
                          {att.status === 'EARLY_LEAVE' && <span className="badge badge-warning">Thiếu giờ / Về sớm</span>}
                          {att.status === 'ON_LEAVE' && <span className="badge badge-info">Nghỉ phép (P)</span>}
                          {att.status === 'HOLIDAY' && <span className="badge badge-warning">Ngày Lễ</span>}
                          {att.status === 'ABSENT' && <span className="badge badge-error">Vắng mặt</span>}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'center', fontWeight: 700 }}>
                          {Number(att.workingDay).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                        </td>
                        <td style={{ padding: '0.65rem 1rem', textAlign: 'right' }}>
                          <button
                            onClick={() => handleOpenEditRow(att)}
                            className="btn btn-outline resp-icon-btn"
                            style={{ padding: '0.3rem 0.5rem', height: 28, color: '#2563EB', borderColor: '#E2E8F0' }}
                            title="Chỉnh sửa công"
                          >
                            <Edit3 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
            {!loading && (
              <TablePagination
                currentPage={dailyPage}
                totalPages={totalDailyPages}
                pageSize={dailyPageSize}
                totalItems={totalDailyItems}
                onPageChange={setDailyPage}
                onPageSizeChange={setDailyPageSize}
                itemLabel="bản ghi"
              />
            )}
          </div>
        ) : (
          /* TAB 3: MONTHLY SUMMARY */
          <div>
            <div className="resp-table-scroll" style={{ overflowX: 'auto' }}>
            <table className="w-full text-left resp-table-min-lg" style={{ borderCollapse: 'collapse', width: '100%', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569', fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  <th style={{ padding: '0.75rem 1rem', width: 100 }}>Mã NV</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Nhân sự</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Phòng ban</th>
                  <th style={{ padding: '0.75rem 1rem', width: 110, textAlign: 'center' }}>Công chuẩn</th>
                  <th style={{ padding: '0.75rem 1rem', width: 120, textAlign: 'center' }}>Công thực tế</th>
                  <th style={{ padding: '0.75rem 1rem', width: 130, textAlign: 'center' }}>Đi muộn / Thiếu giờ</th>
                  <th style={{ padding: '0.75rem 1rem', width: 110, textAlign: 'center' }}>Nghỉ phép (P)</th>
                  <th style={{ padding: '0.75rem 1rem', width: 150 }}>Tỷ lệ hoàn thành</th>
                </tr>
              </thead>
              <tbody>
                {paginatedMonthly.map(item => (
                  <tr key={item.employee.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '0.65rem 1rem', fontWeight: 700, color: '#2563EB' }}>
                      {item.employee.code}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', fontWeight: 600, color: '#0F172A' }}>
                      {item.employee.fullName}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', color: '#475569' }}>
                      {item.employee.department?.name || '—'}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', textAlign: 'center', fontWeight: 600, color: '#64748B' }}>
                      {item.standardDays}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', textAlign: 'center', fontWeight: 800, color: '#15803D' }}>
                      {Number(item.totalActualDays).toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: '0.65rem 1rem', textAlign: 'center', color: item.lateCount > 0 ? '#B45309' : '#64748B', fontWeight: 600 }}>
                      {item.lateCount} lần
                    </td>
                    <td style={{ padding: '0.65rem 1rem', textAlign: 'center', color: '#2563EB', fontWeight: 600 }}>
                      {item.onLeaveCount} ngày
                    </td>
                    <td style={{ padding: '0.65rem 1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ flex: 1, backgroundColor: '#E2E8F0', height: 7, borderRadius: 4, overflow: 'hidden' }}>
                          <div style={{
                            width: `${item.completionRate}%`,
                            backgroundColor: item.completionRate >= 90 ? '#10B981' : item.completionRate >= 70 ? '#3B82F6' : '#EF4444',
                            height: '100%'
                          }} />
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', width: 35 }}>
                          {item.completionRate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            {!loading && (
              <TablePagination
                currentPage={monthlyPage}
                totalPages={totalMonthlyPages}
                pageSize={monthlyPageSize}
                totalItems={totalMonthlyItems}
                onPageChange={setMonthlyPage}
                onPageSizeChange={setMonthlyPageSize}
                itemLabel="nhân sự"
              />
            )}
          </div>
        )}
      </div>

      {/* 4. Modal Điều chỉnh công thủ công (Manual Adjustment) */}
      {showManualModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          backgroundColor: 'rgba(15, 23, 42, 0.6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '1rem', backdropFilter: 'blur(3px)'
        }}>
          <div className="resp-modal-box" style={{
            backgroundColor: '#FFFFFF', borderRadius: '1rem',
            width: '100%', maxWidth: '500px',
            boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            border: '1px solid #E2E8F0', overflow: 'hidden'
          }}>
            <div className="resp-modal-header" style={{
              padding: '1rem 1.25rem', borderBottom: '1px solid #F1F5F9',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: '#F8FAFC'
            }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0F172A' }}>
                  Ghi nhận / Điều chỉnh Công
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#64748B' }}>Cập nhật giờ Vào / Ra hoặc trạng thái nghỉ phép (P)</span>
              </div>
              <button 
                className="resp-modal-close"
                onClick={() => setShowManualModal(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94A3B8' }}
              >
                <X size={20} />
              </button>
            </div>

            <form className="resp-modal-body" onSubmit={handleSubmitManual} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label className="form-label">Nhân sự <span style={{ color: '#EF4444' }}>*</span></label>
                <select 
                  className="form-input w-full"
                  value={manualForm.employeeId}
                  onChange={e => {
                    const newEmpId = e.target.value;
                    setManualForm(prev => ({ ...prev, employeeId: newEmpId }));
                    handleSyncFormWithAttendance(newEmpId, manualForm.date);
                  }}
                  required
                >
                  <option value="">-- Chọn nhân sự --</option>
                  {employees.map(e => (
                    <option key={e.id} value={e.id}>{e.code} - {e.fullName} ({e.department?.name || 'Chưa xếp PB'})</option>
                  ))}
                </select>
              </div>

              <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Ngày chấm công <span style={{ color: '#EF4444' }}>*</span></label>
                  <DateInput 
                    className="form-input w-full"
                    value={manualForm.date}
                    max={toISODateString(new Date())}
                    onChange={e => {
                      const newDate = e.target.value;
                      const auto = calculateAutoWork(manualForm.checkInTime, manualForm.checkOutTime, newDate, manualForm.status);
                      setManualForm(prev => ({ 
                        ...prev, 
                        date: newDate,
                        workingDay: auto.work,
                        status: auto.status,
                        autoHint: auto.hint
                      }));
                      handleSyncFormWithAttendance(manualForm.employeeId, newDate);
                    }}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Trạng thái công & Loại nghỉ</label>
                  <select 
                    className="form-input w-full"
                    value={manualForm.status}
                    onChange={e => {
                      const st = e.target.value;
                      const auto = calculateAutoWork(manualForm.checkInTime, manualForm.checkOutTime, manualForm.date, st);
                      setManualForm(prev => ({ 
                        ...prev, 
                        status: st, 
                        workingDay: auto.work,
                        autoHint: auto.hint
                      }));
                    }}
                  >
                    <option value="NORMAL">Đúng giờ / Đủ ca (Xanh lá - 1.0 công)</option>
                    <option value="EARLY_LEAVE">Thiếu giờ / Về sớm (Vàng ⚠ - Tính tỷ lệ)</option>
                    <option value="LATE">Đi muộn (Vàng ⚠)</option>
                    <option value="ON_LEAVE">Nghỉ phép năm có lương (Chữ P - 1.0 công)</option>
                    <option value="ON_LEAVE_HALF">Nửa ngày phép có lương (Chữ P/2 - 0.5 công)</option>
                    <option value="UNPAID_LEAVE">Nghỉ không hưởng lương (Chữ KL - 0 công)</option>
                    <option value="HOLIDAY">Ngày Lễ tết BLLĐ (Chữ Lễ - Hưởng 100% lương)</option>
                    <option value="ABSENT">Vắng không phép (Chữ KP - 0 công)</option>
                  </select>
                </div>
              </div>

              <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Giờ vào (Check-in)</label>
                  <input 
                    type="time"
                    className="form-input w-full"
                    value={manualForm.checkInTime}
                    onChange={e => {
                      const newIn = e.target.value;
                      const auto = calculateAutoWork(newIn, manualForm.checkOutTime, manualForm.date, manualForm.status);
                      setManualForm(prev => ({ 
                        ...prev, 
                        checkInTime: newIn,
                        workingDay: auto.work,
                        status: auto.status,
                        autoHint: auto.hint
                      }));
                    }}
                  />
                </div>
                <div>
                  <label className="form-label">Giờ ra (Check-out)</label>
                  <input 
                    type="time"
                    className="form-input w-full"
                    value={manualForm.checkOutTime}
                    onChange={e => {
                      const newOut = e.target.value;
                      const auto = calculateAutoWork(manualForm.checkInTime, newOut, manualForm.date, manualForm.status);
                      setManualForm(prev => ({ 
                        ...prev, 
                        checkOutTime: newOut,
                        workingDay: auto.work,
                        status: auto.status,
                        autoHint: auto.hint
                      }));
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Số ngày công (Tự động tính từ giờ vào/ra, có thể sửa tay)</label>
                <input 
                  type="number"
                  step="0.01"
                  min="0"
                  max="3"
                  className="form-input w-full"
                  value={manualForm.workingDay}
                  onChange={e => {
                    const val = parseFloat(e.target.value) || 0;
                    setManualForm(prev => ({ 
                      ...prev, 
                      workingDay: val,
                      autoHint: 'Chỉnh sửa công thủ công (Ghi đè theo quyết định của HR)'
                    }));
                  }}
                />
                {manualForm.autoHint && (
                  <div style={{
                    marginTop: '0.45rem',
                    fontSize: '0.78rem',
                    backgroundColor: '#F0FDF4',
                    border: '1px solid #BBF7D0',
                    color: '#15803D',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '0.375rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    fontWeight: 500
                  }}>
                    <span>⚡</span>
                    <span>{manualForm.autoHint}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="form-label">Ghi chú / Lý do <span style={{ color: '#EF4444' }}>*</span></label>
                <textarea 
                  className="form-input w-full"
                  rows={2}
                  value={manualForm.note}
                  onChange={e => setManualForm({ ...manualForm, note: e.target.value })}
                  required
                />
              </div>

              <div className="resp-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
                <button type="button" onClick={() => setShowManualModal(false)} className="btn btn-outline">
                  Hủy
                </button>
                <button type="submit" disabled={submittingManual} className="btn btn-primary">
                  {submittingManual ? 'Đang lưu...' : 'Lưu điều chỉnh'}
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
