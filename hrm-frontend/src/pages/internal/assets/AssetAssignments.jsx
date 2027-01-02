import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  Laptop, Monitor, Search, Filter, RotateCcw, CheckCircle, 
  Check, X, Plus, Send, AlertTriangle
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';

const ASSET_CATEGORY_LABELS = {
  LAPTOP: 'Laptop',
  DESKTOP: 'Máy tính để bàn (PC)',
  MONITOR: 'Màn hình',
  PHONE: 'Điện thoại',
  ACCESS_CARD: 'Thẻ ra vào',
  OFFICE_EQUIPMENT: 'Thiết bị văn phòng',
  VEHICLE: 'Phương tiện / Xe',
  OTHER: 'Thiết bị khác'
};

const isArmAsset = (a) =>
  a.status === 'AVAILABLE' &&
  (a.code?.startsWith('TS-ARM-') ||
    (a.category === 'OFFICE_EQUIPMENT' &&
      !a.code?.startsWith('TS-KB-') &&
      !a.name?.toLowerCase().includes('phím')));

const isKeyboardAsset = (a) =>
  a.status === 'AVAILABLE' &&
  (a.code?.startsWith('TS-KB-') || a.name?.toLowerCase().includes('phím'));

export const AssetAssignments = () => {
  const [assignments, setAssignments] = useState([]);
  const [assets, setAssets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState('ALL');

  // Modal Bàn giao thiết bị nhanh (hỗ trợ mọi chủng loại AssetCategory)
  const [showBatchAssignModal, setShowBatchAssignModal] = useState(false);
  const [extraAssetSearch, setExtraAssetSearch] = useState('');
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [batchAssignForm, setBatchAssignForm] = useState({
    employeeId: '',
    assignedDate: toISODateString(new Date()),
    notes: '',
    includePc: true,
    pcAssetId: '',
    includeMonitor: true,
    monitorQty: 2,
    monitor1AssetId: '',
    monitor2AssetId: '',
    includeArm: true,
    armAssetId: '',
    includeKeyboard: true,
    keyboardAssetId: '',
    extraAssetIds: []
  });

  // Modal Thu hồi thiết bị nhanh
  const [showBatchReturnModal, setShowBatchReturnModal] = useState(false);
  const [batchReturnEmpId, setBatchReturnEmpId] = useState('');
  const [batchReturnForm, setBatchReturnForm] = useState({
    returnedDate: toISODateString(new Date()),
    conditionOnReturn: 'Hoạt động bình thường, đầy đủ phụ kiện',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [assetsRes, assignsRes, empsRes] = await Promise.all([
        axios.get('/api/assets'),
        axios.get('/api/assets/assignments'),
        axios.get('/api/employees')
      ]);

      if (Array.isArray(assetsRes.data)) setAssets(assetsRes.data);
      if (Array.isArray(assignsRes.data)) setAssignments(assignsRes.data);
      if (Array.isArray(empsRes.data)) setEmployees(empsRes.data);
    } catch (err) {
      console.error('Failed to fetch asset assignments data:', err);
      toast.error(err.response?.data?.error || 'Lỗi khi tải dữ liệu bàn giao tài sản');
    } finally {
      setLoading(false);
    }
  };

  // Nạp nhanh preset combo
  const applyPresetCombo = (presetType) => {
    const availPcs = assets.filter(a => a.category === 'DESKTOP' && a.status === 'AVAILABLE');
    const availMonitors = assets.filter(a => a.category === 'MONITOR' && a.status === 'AVAILABLE');
    const availArms = assets.filter(isArmAsset);
    const availKbs = assets.filter(isKeyboardAsset);

    if (presetType === 'FULL_WORKSTATION') {
      setBatchAssignForm(prev => ({
        ...prev,
        includePc: true,
        pcAssetId: availPcs[0]?.id || '',
        includeMonitor: true,
        monitorQty: 2,
        monitor1AssetId: availMonitors[0]?.id || '',
        monitor2AssetId: availMonitors[1]?.id || '',
        includeArm: true,
        armAssetId: availArms[0]?.id || '',
        includeKeyboard: true,
        keyboardAssetId: availKbs[0]?.id || ''
      }));
    } else if (presetType === 'BASIC_SINGLE_MONITOR') {
      setBatchAssignForm(prev => ({
        ...prev,
        includePc: true,
        pcAssetId: availPcs[0]?.id || '',
        includeMonitor: true,
        monitorQty: 1,
        monitor1AssetId: availMonitors[0]?.id || '',
        monitor2AssetId: '',
        includeArm: false,
        armAssetId: '',
        includeKeyboard: true,
        keyboardAssetId: availKbs[0]?.id || ''
      }));
    } else if (presetType === 'MONITORS_ONLY') {
      setBatchAssignForm(prev => ({
        ...prev,
        includePc: false,
        pcAssetId: '',
        includeMonitor: true,
        monitorQty: 2,
        monitor1AssetId: availMonitors[0]?.id || '',
        monitor2AssetId: availMonitors[1]?.id || '',
        includeArm: true,
        armAssetId: availArms[0]?.id || '',
        includeKeyboard: false,
        keyboardAssetId: ''
      }));
    }
  };

  // Mở modal bàn giao
  const handleOpenBatchAssignModal = () => {
    const availPcs = assets.filter(a => a.category === 'DESKTOP' && a.status === 'AVAILABLE');
    const availMonitors = assets.filter(a => a.category === 'MONITOR' && a.status === 'AVAILABLE');
    const availArms = assets.filter(isArmAsset);
    const availKbs = assets.filter(isKeyboardAsset);

    const firstActiveEmp = employees.find(e => e.status !== 'RESIGNED');

    setExtraAssetSearch('');
    setBatchAssignForm({
      employeeId: firstActiveEmp?.id || '',
      assignedDate: toISODateString(new Date()),
      notes: '',
      includePc: availPcs.length > 0,
      pcAssetId: availPcs[0]?.id || '',
      includeMonitor: availMonitors.length > 0,
      monitorQty: availMonitors.length >= 2 ? 2 : 1,
      monitor1AssetId: availMonitors[0]?.id || '',
      monitor2AssetId: availMonitors[1]?.id || '',
      includeArm: availArms.length > 0,
      armAssetId: availArms[0]?.id || '',
      includeKeyboard: availKbs.length > 0,
      keyboardAssetId: availKbs[0]?.id || '',
      extraAssetIds: []
    });
    setShowBatchAssignModal(true);
  };

  // Submit bàn giao thiết bị nhanh (hỗ trợ mọi chủng loại)
  const handleBatchAssignSubmit = async (e) => {
    e.preventDefault();
    if (assignSubmitting) return;
    if (!batchAssignForm.employeeId) {
      toast.error('Vui lòng chọn nhân sự tiếp nhận bàn giao');
      return;
    }

    const itemsToAssign = [];
    const seenIds = new Set();
    const pushAsset = (assetObj, defaultNote) => {
      if (!assetObj || seenIds.has(assetObj.id)) return;
      seenIds.add(assetObj.id);
      itemsToAssign.push({
        assetId: assetObj.id,
        name: assetObj.name,
        code: assetObj.code,
        serial: assetObj.serialNumber || assetObj.code,
        quantity: 1,
        condition: assetObj.condition || 'Mới 100%',
        notes: defaultNote || ASSET_CATEGORY_LABELS[assetObj.category] || 'Thiết bị làm việc'
      });
    };

    if (batchAssignForm.includePc && batchAssignForm.pcAssetId) {
      pushAsset(assets.find(a => a.id === batchAssignForm.pcAssetId), 'Máy tính để bàn');
    }
    if (batchAssignForm.includeMonitor) {
      if (batchAssignForm.monitor1AssetId) {
        pushAsset(assets.find(a => a.id === batchAssignForm.monitor1AssetId), 'Màn hình 1');
      }
      if (batchAssignForm.monitorQty === 2 && batchAssignForm.monitor2AssetId) {
        pushAsset(assets.find(a => a.id === batchAssignForm.monitor2AssetId), 'Màn hình 2');
      }
    }
    if (batchAssignForm.includeArm && batchAssignForm.armAssetId) {
      pushAsset(assets.find(a => a.id === batchAssignForm.armAssetId), 'Giá đỡ màn hình');
    }
    if (batchAssignForm.includeKeyboard && batchAssignForm.keyboardAssetId) {
      pushAsset(assets.find(a => a.id === batchAssignForm.keyboardAssetId), 'Bàn phím chuột');
    }
    for (const extraId of batchAssignForm.extraAssetIds || []) {
      pushAsset(assets.find(a => a.id === extraId));
    }

    if (itemsToAssign.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 thiết bị để bàn giao');
      return;
    }

    setAssignSubmitting(true);
    try {
      const payload = {
        employeeId: batchAssignForm.employeeId,
        handoverDocCode: `BG-${Date.now().toString().slice(-6)}`,
        assignedDate: batchAssignForm.assignedDate,
        notes: batchAssignForm.notes || 'Bàn giao thiết bị làm việc',
        items: itemsToAssign,
        conditionOnAssign: 'Hoạt động bình thường, đầy đủ phụ kiện'
      };

      await axios.post('/api/assets/assign', payload);
      toast.success(`Đã bàn giao thành công ${itemsToAssign.length} thiết bị cho nhân sự!`);
      setShowBatchAssignModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi bàn giao thiết bị');
    } finally {
      setAssignSubmitting(false);
    }
  };

  // Parse items list helper
  const parseItems = (assign) => {
    if (!assign) return [];
    if (Array.isArray(assign.items) && assign.items.length > 0) return assign.items;
    if (assign.itemsJson) {
      try {
        const parsed = JSON.parse(assign.itemsJson);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error('Parse itemsJson error:', e);
      }
    }
    if (assign.asset) {
      return [{
        id: assign.asset.id,
        assetId: assign.asset.id,
        code: assign.asset.code,
        name: assign.asset.name,
        serial: assign.asset.serialNumber || assign.asset.code,
        quantity: 1,
        condition: assign.conditionOnAssign || 'Mới 100%',
        price: assign.asset.price || 0,
        notes: ''
      }];
    }
    return [];
  };

  // Danh sách các nhân sự đang giữ thiết bị để thu hồi
  const activeEmployeesWithAssets = useMemo(() => {
    const empMap = new Map();

    for (const a of assets) {
      if (a.status === 'ASSIGNED' && a.assignments && a.assignments.length > 0) {
        const emp = a.assignments[0].employee;
        if (emp && emp.id) {
          if (!empMap.has(emp.id)) {
            empMap.set(emp.id, {
              ...emp,
              items: []
            });
          }
          const record = empMap.get(emp.id);
          if (!record.items.some(x => x.code === a.code)) {
            record.items.push({
              id: a.id,
              code: a.code,
              name: a.name,
              serial: a.serialNumber || a.code,
              condition: a.condition || 'Đang sử dụng',
              price: a.price
            });
          }
        }
      }
    }

    for (const as of assignments) {
      if (as.status === 'ACTIVE' && as.employee && as.employee.id) {
        if (!empMap.has(as.employee.id)) {
          empMap.set(as.employee.id, {
            ...as.employee,
            items: []
          });
        }
        const record = empMap.get(as.employee.id);
        const parsed = parseItems(as);
        for (const it of parsed) {
          const itemKey = it.assetId || it.id || it.code || it.serial;
          const itemCode = it.code || '';
          const itemSerial = it.serial || '';
          const alreadyExists = record.items.some(
            (x) =>
              (x.id && itemKey && x.id === itemKey) ||
              (x.code && itemCode && x.code === itemCode) ||
              (x.code && itemSerial && x.code === itemSerial) ||
              (x.serial && itemSerial && x.serial === itemSerial)
          );
          if (itemKey && !alreadyExists) {
            record.items.push({
              id: it.assetId || it.id,
              code: it.code || it.serial,
              name: it.name,
              serial: it.serial || it.code || '',
              condition: it.condition || 'Đang sử dụng',
              price: it.price || 0
            });
          }
        }
      }
    }

    return Array.from(empMap.values());
  }, [assets, assignments]);

  // Mở modal thu hồi thiết bị
  const openBatchReturnModal = (targetEmpId) => {
    if (activeEmployeesWithAssets.length === 0) {
      toast.error('Hiện tại không có nhân viên nào đang giữ thiết bị để thu hồi.');
      return;
    }
    const initialEmpId = targetEmpId || activeEmployeesWithAssets[0]?.id || '';
    setBatchReturnEmpId(initialEmpId);
    setBatchReturnForm({
      returnedDate: toISODateString(new Date()),
      conditionOnReturn: 'Thiết bị hoàn trả đầy đủ phụ kiện, hoạt động bình thường',
      notes: ''
    });
    setShowBatchReturnModal(true);
  };

  // Submit thu hồi thiết bị
  const handleBatchReturnSubmit = async (e) => {
    e.preventDefault();
    if (returnSubmitting) return;
    if (!batchReturnEmpId) {
      toast.error('Vui lòng chọn nhân sự cần thu hồi thiết bị');
      return;
    }

    setReturnSubmitting(true);
    try {
      const res = await axios.post('/api/assets/assignments/batch-return', {
        employeeId: batchReturnEmpId,
        returnedDate: batchReturnForm.returnedDate,
        conditionOnReturn: batchReturnForm.conditionOnReturn,
        notes: batchReturnForm.notes
      });
      toast.success(res.data?.message || 'Đã thu hồi thành công toàn bộ thiết bị về kho!');
      setShowBatchReturnModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || err.message || 'Lỗi khi thu hồi thiết bị');
    } finally {
      setReturnSubmitting(false);
    }
  };

  // Filtered Assignments
  const filteredAssignments = assignments.filter(assign => {
    const matchesStatus = assignmentStatusFilter === 'ALL' || assign.status === assignmentStatusFilter;
    const itemsList = parseItems(assign);
    const itemsText = itemsList.map(i => i.name).join(' ');
    const q = searchTerm.toLowerCase().trim();
    const matchesSearch = !q ||
      assign.employee?.fullName?.toLowerCase().includes(q) ||
      assign.employee?.code?.toLowerCase().includes(q) ||
      assign.handoverDocCode?.toLowerCase().includes(q) ||
      itemsText.toLowerCase().includes(q) ||
      assign.asset?.code?.toLowerCase().includes(q) ||
      assign.asset?.name?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedAssignments,
    resetPage,
  } = usePagination(filteredAssignments, 10);

  useEffect(() => {
    resetPage();
  }, [searchTerm, assignmentStatusFilter, resetPage]);

  return (
    <div className="flex-col gap-5 animate-fade-in" style={{ padding: '0 0.5rem 3rem 0.5rem' }}>
      {/* Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Monitor size={20} />}
        title="Bàn Giao & Thu Hồi Thiết Bị"
        subtitle="Quản lý cấp phát trọn bộ thiết bị làm việc cho nhân viên và thu hồi thiết bị về kho"
        actions={
          <>
            <button 
              className="btn btn-primary" 
              style={{ gap: 8, padding: '0.55rem 1.15rem' }}
              onClick={handleOpenBatchAssignModal}
            >
              <Plus size={18} /> Bàn giao thiết bị
            </button>
            <button 
              className="btn btn-outline" 
              style={{ gap: 8, padding: '0.55rem 1.15rem', color: '#d97706', borderColor: '#fde68a', background: '#fffbeb' }}
              onClick={() => openBatchReturnModal()}
            >
              <RotateCcw size={18} /> Thu hồi thiết bị
            </button>
          </>
        }
      />

      {/* Control Filter Bar */}
      <div className="card glass flex items-center justify-between gap-4 resp-filter-bar" style={{ padding: '1rem 1.25rem' }}>
        <div className="flex items-center gap-3 flex-1 resp-filter-bar">
          <div className="relative flex-1 resp-filter-item" style={{ maxWidth: 450 }}>
            <Search size={16} className="text-muted" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Tìm theo mã bàn giao, họ tên nhân viên, thiết bị cấp phát..."
              className="form-input"
              style={{ paddingLeft: 36, width: '100%' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 resp-filter-item">
            <Filter size={16} className="text-muted resp-shrink-0" />
            <select
              className="form-input resp-select-safe"
              style={{ width: 'auto', minWidth: 170 }}
              value={assignmentStatusFilter}
              onChange={(e) => setAssignmentStatusFilter(e.target.value)}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang sử dụng</option>
              <option value="RETURNED">Đã hoàn trả về kho</option>
              <option value="DAMAGED">Báo hỏng / Bảo trì</option>
              <option value="LOST">Báo mất</option>
            </select>
          </div>
        </div>

        <div className="text-xs text-muted">
          Tổng số đợt bàn giao: <strong>{filteredAssignments.length}</strong>
        </div>
      </div>

      {/* Assignments History Table */}
      <div className="card glass flex-col gap-4">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>Mã bàn giao</th>
                <th>Nhân sự nhận</th>
                <th>Danh mục thiết bị cấp phát</th>
                <th>Ngày bàn giao</th>
                <th>Trạng thái</th>
                <th>Ghi chú</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-muted">
                    Đang tải dữ liệu hồ sơ bàn giao...
                  </td>
                </tr>
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-8 text-muted">
                    Chưa có đợt bàn giao thiết bị nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedAssignments.map(assign => {
                  const itemsList = parseItems(assign);
                  const firstItem = itemsList[0];
                  const remainingCount = itemsList.length - 1;

                  return (
                    <tr key={assign.id}>
                      <td>
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
                          {assign.handoverDocCode || 'BG-LLA'}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="avatar" style={{ width: 28, height: 28, fontSize: '0.75rem', background: '#3b82f6', color: '#fff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {assign.employee?.avatar ? (
                              <img src={assign.employee.avatar} alt="" style={{ borderRadius: '50%' }} />
                            ) : (
                              assign.employee?.fullName?.charAt(0) || 'U'
                            )}
                          </div>
                          <div className="flex-col">
                            <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.85rem' }}>
                              {assign.employee?.fullName}
                            </span>
                            <span className="text-xs text-muted">
                              {assign.employee?.code} • {assign.employee?.department?.name || 'Văn phòng'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <Laptop size={15} color="var(--primary)" />
                            <span style={{ fontWeight: 500, color: 'var(--text-main)', fontSize: '0.85rem' }}>
                              {firstItem ? firstItem.name : (assign.asset?.name || 'Thiết bị làm việc')}
                            </span>
                          </div>
                          {remainingCount > 0 && (
                            <span className="badge badge-info" style={{ alignSelf: 'flex-start', fontSize: '0.7rem', padding: '2px 6px' }}>
                              + {remainingCount} thiết bị khác kèm theo (Màn hình, Arm, Phím chuột...)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="text-xs text-muted">
                        {formatDate(assign.assignedDate)}
                      </td>
                      <td>
                        {assign.status === 'ACTIVE' ? (
                          <span className="badge badge-success">Đang sử dụng</span>
                        ) : assign.status === 'DAMAGED' ? (
                          <span className="badge badge-warning">Báo hỏng / Bảo trì</span>
                        ) : assign.status === 'LOST' ? (
                          <span className="badge badge-danger" style={{ background: '#fee2e2', color: '#dc2626' }}>Báo mất</span>
                        ) : (
                          <span className="badge badge-info">Đã hoàn trả</span>
                        )}
                      </td>
                      <td className="text-xs text-muted">
                        {assign.notes || '—'}
                      </td>
                      <td className="text-right">
                        {assign.status === 'ACTIVE' ? (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ height: 28, padding: '0 8px', display: 'inline-flex', alignItems: 'center', gap: 4, color: '#d97706', borderColor: '#fde68a', fontSize: '0.75rem' }}
                            title="Thu hồi toàn bộ thiết bị của nhân sự này về kho"
                            onClick={() => openBatchReturnModal(assign.employeeId)}
                          >
                            <RotateCcw size={13} /> Thu hồi
                          </button>
                        ) : assign.status === 'DAMAGED' ? (
                          <span className="text-xs italic" style={{ color: '#d97706' }}>Đang bảo trì</span>
                        ) : assign.status === 'LOST' ? (
                          <span className="text-xs italic" style={{ color: '#dc2626' }}>Đã báo mất</span>
                        ) : (
                          <span className="text-xs text-muted italic">Đã trả kho</span>
                        )}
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
          itemLabel="đợt bàn giao"
          flush={false}
        />
      </div>

      {/* MODAL 1: BÀN GIAO THIẾT BỊ CHO NHÂN SỰ (NHANH GỌN, KHÔNG THỦ TỤC RƯỜM RÀ) */}
      {showBatchAssignModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '1rem'
        }}>
          <div className="card glass flex-col gap-4 animate-scale-up resp-modal-box resp-modal-pad" style={{ width: '100%', maxWidth: '780px', maxHeight: '92vh', overflowY: 'auto', background: '#fff' }}>
            <div className="flex justify-between items-center border-b pb-3 resp-wrap" style={{ borderColor: 'var(--border)' }}>
              <div className="resp-minw-0">
                <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Send size={18} color="var(--primary)" className="resp-shrink-0" /> Bàn Giao Thiết Bị Cho Nhân Sự
                </h2>
                <p className="text-muted text-xs">Cấp phát nhanh thiết bị làm việc từ kho cho nhân viên (tự động chọn thiết bị khả dụng)</p>
              </div>
              <button className="btn btn-outline resp-modal-close" style={{ padding: '0.3rem', border: 'none' }} onClick={() => setShowBatchAssignModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleBatchAssignSubmit} className="flex-col gap-4">
              {/* Nút bấm nhanh chọn gói mẫu */}
              <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <span className="text-xs font-bold text-slate-700 block mb-2">⚡ Chọn nhanh gói cấp phát chuẩn:</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-sm btn-outline" style={{ fontSize: '0.75rem', background: '#fff' }} onClick={() => applyPresetCombo('FULL_WORKSTATION')}>
                    🖥️ Trọn bộ Workstation (PC + 2 Màn + Arm + Phím chuột)
                  </button>
                  <button type="button" className="btn btn-sm btn-outline" style={{ fontSize: '0.75rem', background: '#fff' }} onClick={() => applyPresetCombo('BASIC_SINGLE_MONITOR')}>
                    💻 Bộ cơ bản (PC + 1 Màn + Phím chuột)
                  </button>
                  <button type="button" className="btn btn-sm btn-outline" style={{ fontSize: '0.75rem', background: '#fff' }} onClick={() => applyPresetCombo('MONITORS_ONLY')}>
                    🖥️🖥️ Cặp 2 Màn hình + Giá đỡ Arm
                  </button>
                </div>
              </div>

              {/* Chọn nhân viên tiếp nhận */}
              <div>
                <label className="text-xs font-semibold text-muted mb-1 block">Nhân sự tiếp nhận bàn giao *</label>
                <select
                  required
                  className="form-input font-medium resp-select-safe"
                  value={batchAssignForm.employeeId}
                  onChange={(e) => setBatchAssignForm({ ...batchAssignForm, employeeId: e.target.value })}
                >
                  <option value="">-- Chọn nhân viên tiếp nhận trang thiết bị --</option>
                  {employees.filter(e => e.status !== 'RESIGNED').map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.code}) - {emp.department?.name || 'Văn phòng'} {emp.position?.title ? `(${emp.position.title})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Danh sách 4 dòng thiết bị cho phép chọn */}
              <div className="flex-col gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Danh mục thiết bị cấp phát (Tích chọn món cần giao):
                </label>

                {/* 1. PC Xeon */}
                {(() => {
                  const availPcs = assets.filter(a => a.category === 'DESKTOP' && a.status === 'AVAILABLE');
                  return (
                    <div style={{ background: batchAssignForm.includePc ? '#eff6ff' : '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: `1px solid ${batchAssignForm.includePc ? '#bfdbfe' : '#e2e8f0'}` }}>
                      <div className="flex items-center justify-between resp-wrap">
                        <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-xs text-slate-800">
                          <input
                            type="checkbox"
                            checked={batchAssignForm.includePc}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setBatchAssignForm(prev => ({
                                ...prev,
                                includePc: checked,
                                pcAssetId: checked ? (prev.pcAssetId || availPcs[0]?.id || '') : prev.pcAssetId
                              }));
                            }}
                            style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
                          />
                          <span>🖥️ Bộ máy tính PC Xeon E5-2680v4 (Main X99, RAM 32GB, SSD 500GB)</span>
                        </label>
                        <span className="badge badge-success text-xs font-mono">🟢 Còn {availPcs.length} máy trong kho</span>
                      </div>
                      {batchAssignForm.includePc && (
                        <div className="mt-2.5 pt-2 border-t border-blue-200 flex items-center gap-3 resp-stack">
                          <span className="text-xs text-muted font-medium">Chọn máy cụ thể:</span>
                          {availPcs.length === 0 ? (
                            <span className="text-xs text-red-600 font-bold">Kho đã hết PC khả dụng</span>
                          ) : (
                            <select
                              className="form-input text-xs font-mono font-bold flex-1 resp-select-safe"
                              value={batchAssignForm.pcAssetId}
                              onChange={(e) => setBatchAssignForm({ ...batchAssignForm, pcAssetId: e.target.value })}
                            >
                              {availPcs.map(pc => (
                                <option key={pc.id} value={pc.id}>
                                  [{pc.code}] - {pc.name} ({pc.condition || 'Mới 100%'})
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 2. Màn hình E-Dra 27" */}
                {(() => {
                  const availMonitors = assets.filter(a => a.category === 'MONITOR' && a.status === 'AVAILABLE');
                  return (
                    <div style={{ background: batchAssignForm.includeMonitor ? '#eff6ff' : '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: `1px solid ${batchAssignForm.includeMonitor ? '#bfdbfe' : '#e2e8f0'}` }}>
                      <div className="flex items-center justify-between resp-wrap">
                        <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-xs text-slate-800">
                          <input
                            type="checkbox"
                            checked={batchAssignForm.includeMonitor}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setBatchAssignForm(prev => {
                                if (!checked) return { ...prev, includeMonitor: false };
                                const nextM1 = prev.monitor1AssetId || availMonitors[0]?.id || '';
                                const nextM2 = prev.monitorQty === 2
                                  ? (prev.monitor2AssetId && prev.monitor2AssetId !== nextM1
                                    ? prev.monitor2AssetId
                                    : (availMonitors.find(m => m.id !== nextM1)?.id || ''))
                                  : prev.monitor2AssetId;
                                return { ...prev, includeMonitor: true, monitor1AssetId: nextM1, monitor2AssetId: nextM2 };
                              });
                            }}
                            style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
                          />
                          <span>🖥️ Màn hình E-Dra 27" (IPS - FHD - 120Hz)</span>
                        </label>
                        <div className="flex items-center gap-3 resp-wrap">
                          {batchAssignForm.includeMonitor && (
                            <div className="flex items-center gap-1 bg-white p-1 rounded border border-blue-300">
                              <button
                                type="button"
                                className={`btn btn-xs ${batchAssignForm.monitorQty === 1 ? 'btn-primary' : 'btn-outline'}`}
                                style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                                onClick={() => setBatchAssignForm(prev => ({ ...prev, monitorQty: 1 }))}
                              >
                                1 Màn
                              </button>
                              <button
                                type="button"
                                className={`btn btn-xs ${batchAssignForm.monitorQty === 2 ? 'btn-primary' : 'btn-outline'}`}
                                style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                                onClick={() => setBatchAssignForm(prev => {
                                  const nextM1 = prev.monitor1AssetId || availMonitors[0]?.id || '';
                                  const nextM2 = prev.monitor2AssetId && prev.monitor2AssetId !== nextM1
                                    ? prev.monitor2AssetId
                                    : (availMonitors.find(m => m.id !== nextM1)?.id || '');
                                  return { ...prev, monitorQty: 2, monitor1AssetId: nextM1, monitor2AssetId: nextM2 };
                                })}
                              >
                                2 Màn (Dual)
                              </button>
                            </div>
                          )}
                          <span className="badge badge-success text-xs font-mono">🟢 Còn {availMonitors.length} chiếc</span>
                        </div>
                      </div>
                      {batchAssignForm.includeMonitor && (
                        <div className="mt-2.5 pt-2 border-t border-blue-200 flex-col gap-2">
                          <div className="flex items-center gap-3 resp-stack">
                            <span className="text-xs text-muted font-medium" style={{ minWidth: 90 }}>Màn hình 1:</span>
                            <select
                              className="form-input text-xs font-mono font-bold flex-1 resp-select-safe"
                              value={batchAssignForm.monitor1AssetId}
                              onChange={(e) => {
                                const nextM1 = e.target.value;
                                setBatchAssignForm(prev => ({
                                  ...prev,
                                  monitor1AssetId: nextM1,
                                  monitor2AssetId: prev.monitor2AssetId === nextM1
                                    ? (availMonitors.find(m => m.id !== nextM1)?.id || '')
                                    : prev.monitor2AssetId
                                }));
                              }}
                            >
                              {availMonitors.length === 0 ? (
                                <option value="">Hết màn hình trong kho</option>
                              ) : (
                                availMonitors.map(m => (
                                  <option key={m.id} value={m.id}>
                                    [{m.code}] - {m.name} ({m.condition || 'Mới 100%'})
                                  </option>
                                ))
                              )}
                            </select>
                          </div>
                          {batchAssignForm.monitorQty === 2 && (
                            <div className="flex items-center gap-3 resp-stack">
                              <span className="text-xs text-muted font-medium" style={{ minWidth: 90 }}>Màn hình 2:</span>
                              <select
                                className="form-input text-xs font-mono font-bold flex-1 resp-select-safe"
                                value={batchAssignForm.monitor2AssetId}
                                onChange={(e) => setBatchAssignForm({ ...batchAssignForm, monitor2AssetId: e.target.value })}
                              >
                                {availMonitors.filter(m => m.id !== batchAssignForm.monitor1AssetId).map(m => (
                                  <option key={m.id} value={m.id}>
                                    [{m.code}] - {m.name} ({m.condition || 'Mới 100%'})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 3. Giá đỡ Arm F160 */}
                {(() => {
                  const availArms = assets.filter(isArmAsset);
                  return (
                    <div style={{ background: batchAssignForm.includeArm ? '#eff6ff' : '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: `1px solid ${batchAssignForm.includeArm ? '#bfdbfe' : '#e2e8f0'}` }}>
                      <div className="flex items-center justify-between resp-wrap">
                        <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-xs text-slate-800">
                          <input
                            type="checkbox"
                            checked={batchAssignForm.includeArm}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setBatchAssignForm(prev => ({
                                ...prev,
                                includeArm: checked,
                                armAssetId: checked ? (prev.armAssetId || availArms[0]?.id || '') : prev.armAssetId
                              }));
                            }}
                            style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
                          />
                          <span>🦾 Giá đỡ 2 màn hình North Bayou F160 (Tải trọng 9kg/tay)</span>
                        </label>
                        <span className="badge badge-success text-xs font-mono">🟢 Còn {availArms.length} chiếc</span>
                      </div>
                      {batchAssignForm.includeArm && (
                        <div className="mt-2.5 pt-2 border-t border-blue-200 flex items-center gap-3 resp-stack">
                          <span className="text-xs text-muted font-medium">Chọn chiếc Arm:</span>
                          <select
                            className="form-input text-xs font-mono font-bold flex-1 resp-select-safe"
                            value={batchAssignForm.armAssetId}
                            onChange={(e) => setBatchAssignForm({ ...batchAssignForm, armAssetId: e.target.value })}
                          >
                            {availArms.map(arm => (
                              <option key={arm.id} value={arm.id}>
                                [{arm.code}] - {arm.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 4. Phím chuột EDRA */}
                {(() => {
                  const availKbs = assets.filter(isKeyboardAsset);
                  return (
                    <div style={{ background: batchAssignForm.includeKeyboard ? '#eff6ff' : '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: `1px solid ${batchAssignForm.includeKeyboard ? '#bfdbfe' : '#e2e8f0'}` }}>
                      <div className="flex items-center justify-between resp-wrap">
                        <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-xs text-slate-800">
                          <input
                            type="checkbox"
                            checked={batchAssignForm.includeKeyboard}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setBatchAssignForm(prev => ({
                                ...prev,
                                includeKeyboard: checked,
                                keyboardAssetId: checked ? (prev.keyboardAssetId || availKbs[0]?.id || '') : prev.keyboardAssetId
                              }));
                            }}
                            style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
                          />
                          <span>⌨️ Bàn phím chuột + lót EDRA (Combo Văn phòng)</span>
                        </label>
                        <span className="badge badge-success text-xs font-mono">🟢 Còn {availKbs.length} bộ</span>
                      </div>
                      {batchAssignForm.includeKeyboard && (
                        <div className="mt-2.5 pt-2 border-t border-blue-200 flex items-center gap-3 resp-stack">
                          <span className="text-xs text-muted font-medium">Chọn bộ phím chuột:</span>
                          <select
                            className="form-input text-xs font-mono font-bold flex-1 resp-select-safe"
                            value={batchAssignForm.keyboardAssetId}
                            onChange={(e) => setBatchAssignForm({ ...batchAssignForm, keyboardAssetId: e.target.value })}
                          >
                            {availKbs.map(kb => (
                              <option key={kb.id} value={kb.id}>
                                [{kb.code}] - {kb.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 5. Mọi chủng loại tài sản khả dụng khác trong kho (Laptop, Điện thoại, Thẻ từ, Xe, Khác...) */}
                {(() => {
                  const chosenComboIds = new Set([
                    batchAssignForm.includePc ? batchAssignForm.pcAssetId : '',
                    batchAssignForm.includeMonitor ? batchAssignForm.monitor1AssetId : '',
                    batchAssignForm.includeMonitor && batchAssignForm.monitorQty === 2 ? batchAssignForm.monitor2AssetId : '',
                    batchAssignForm.includeArm ? batchAssignForm.armAssetId : '',
                    batchAssignForm.includeKeyboard ? batchAssignForm.keyboardAssetId : ''
                  ].filter(Boolean));
                  const q = extraAssetSearch.toLowerCase().trim();
                  const otherAvailAssets = assets.filter(a =>
                    a.status === 'AVAILABLE' &&
                    !chosenComboIds.has(a.id) &&
                    (!q || a.code?.toLowerCase().includes(q) || a.name?.toLowerCase().includes(q) || (ASSET_CATEGORY_LABELS[a.category] || '').toLowerCase().includes(q))
                  );
                  const selectedExtras = batchAssignForm.extraAssetIds || [];
                  return (
                    <div style={{ background: selectedExtras.length > 0 ? '#eff6ff' : '#f8fafc', padding: '0.75rem 1rem', borderRadius: 8, border: `1px solid ${selectedExtras.length > 0 ? '#bfdbfe' : '#e2e8f0'}` }}>
                      <div className="flex items-center justify-between gap-2 mb-2 resp-wrap">
                        <span className="font-semibold text-xs text-slate-800">
                          📦 Thiết bị khác trong kho (Laptop, Điện thoại, Thẻ từ, Xe, Phụ kiện...)
                        </span>
                        <span className="badge badge-info text-xs font-mono">
                          Đã chọn {selectedExtras.length} / {otherAvailAssets.length} khả dụng
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="Lọc nhanh theo mã, tên hoặc loại (Laptop, Phone, Thẻ...)..."
                        className="form-input text-xs mb-2"
                        value={extraAssetSearch}
                        onChange={(e) => setExtraAssetSearch(e.target.value)}
                      />
                      {otherAvailAssets.length === 0 ? (
                        <div className="text-xs text-muted italic py-1">Không có thiết bị khả dụng nào khác khớp bộ lọc.</div>
                      ) : (
                        <div style={{ maxHeight: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {otherAvailAssets.map(a => {
                            const checked = selectedExtras.includes(a.id);
                            return (
                              <label
                                key={a.id}
                                className="flex items-center justify-between gap-2 text-xs px-2 py-1.5 rounded cursor-pointer"
                                style={{ background: checked ? '#dbeafe' : '#fff', border: '1px solid #e2e8f0' }}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      setBatchAssignForm(prev => {
                                        const cur = prev.extraAssetIds || [];
                                        const next = cur.includes(a.id) ? cur.filter(x => x !== a.id) : [...cur, a.id];
                                        return { ...prev, extraAssetIds: next };
                                      });
                                    }}
                                    style={{ accentColor: 'var(--primary)' }}
                                  />
                                  <span className="font-mono font-bold text-blue-700">[{a.code}]</span>
                                  <span className="truncate font-medium text-slate-800">{a.name}</span>
                                </span>
                                <span className="badge" style={{ fontSize: '0.68rem', background: '#f1f5f9', color: '#475569', flexShrink: 0 }}>
                                  {ASSET_CATEGORY_LABELS[a.category] || a.category}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              {/* Ngày bàn giao */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
                <div>
                  <label className="text-xs font-semibold text-muted mb-1 block">Ngày bàn giao</label>
                  <DateInput
                    required
                    className="form-input"
                    value={batchAssignForm.assignedDate}
                    onChange={(e) => setBatchAssignForm({ ...batchAssignForm, assignedDate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted mb-1 block">Ghi chú bàn giao (Tùy chọn)</label>
                <textarea
                  rows="2"
                  placeholder="Ghi chú cấu hình hoặc phụ kiện kèm theo..."
                  className="form-input"
                  value={batchAssignForm.notes}
                  onChange={(e) => setBatchAssignForm({ ...batchAssignForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t resp-modal-footer" style={{ borderColor: 'var(--border)' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowBatchAssignModal(false)} disabled={assignSubmitting}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" style={{ gap: 6 }} disabled={assignSubmitting}>
                  <Check size={16} /> {assignSubmitting ? 'Đang bàn giao...' : 'Xác nhận bàn giao thiết bị'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: THU HỒI TRỌN BỘ THIẾT BỊ THEO NHÂN VIÊN */}
      {showBatchReturnModal && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem'
        }}>
          <div className="card glass flex-col gap-4 animate-scale-up resp-modal-box resp-modal-pad" style={{ width: '100%', maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center border-b pb-3 resp-wrap" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-2">
                <RotateCcw size={20} color="var(--warning)" />
                <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
                  Thu Hồi Thiết Bị Về Kho
                </h2>
              </div>
              <button className="btn btn-outline resp-modal-close" style={{ padding: '0.3rem', border: 'none' }} onClick={() => setShowBatchReturnModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleBatchReturnSubmit} className="flex-col gap-4">
              {/* Chọn nhân viên */}
              <div>
                <label className="text-xs font-semibold text-muted mb-1 block">
                  Chọn nhân sự hoàn trả thiết bị *
                </label>
                <select
                  className="form-input resp-select-safe"
                  style={{ width: '100%', fontWeight: 600 }}
                  value={batchReturnEmpId}
                  onChange={(e) => setBatchReturnEmpId(e.target.value)}
                  required
                >
                  {activeEmployeesWithAssets.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.code || 'NV'}) — {emp.department?.name || 'Văn phòng'} [Đang giữ {emp.items?.length || 0} thiết bị]
                    </option>
                  ))}
                </select>
              </div>

              {/* Danh sách thiết bị nhân sự đang giữ sẽ được hoàn trả về kho */}
              {(() => {
                const curEmp = activeEmployeesWithAssets.find(e => e.id === batchReturnEmpId) || null;
                const heldList = curEmp?.items || [];

                return (
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '0.85rem' }}>
                    <div className="flex items-center justify-between mb-2 resp-wrap">
                      <span className="text-xs font-bold uppercase text-slate-700">
                        📦 Danh mục thiết bị nhân sự đang giữ ({heldList.length} thiết bị):
                      </span>
                      <span className="badge badge-info" style={{ fontSize: '0.7rem', padding: '2px 8px' }}>
                        Tự động nhập lại kho (AVAILABLE)
                      </span>
                    </div>

                    {heldList.length === 0 ? (
                      <div className="text-xs text-muted text-center py-3">Nhân sự này hiện không giữ thiết bị nào.</div>
                    ) : (
                      <div className="resp-scroll-x" style={{ maxHeight: '160px', overflowY: 'auto' }}>
                        <table className="resp-table-min" style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #cbd5e1', textAlign: 'left' }}>
                              <th style={{ padding: '4px 6px', width: 35, textAlign: 'center' }}>STT</th>
                              <th style={{ padding: '4px 8px', width: 130 }}>Mã thiết bị</th>
                              <th style={{ padding: '4px 8px' }}>Tên thiết bị / Cấu hình</th>
                              <th style={{ padding: '4px 8px', width: 95 }}>Tình trạng</th>
                            </tr>
                          </thead>
                          <tbody>
                            {heldList.map((item, idx) => (
                              <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                <td style={{ padding: '5px 6px', textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                                <td style={{ padding: '5px 8px', fontFamily: 'monospace', fontWeight: 600, color: '#0369a1' }}>
                                  {item.code || item.serial || '—'}
                                </td>
                                <td style={{ padding: '5px 8px', fontWeight: 500, color: '#1e293b' }}>
                                  {item.name}
                                </td>
                                <td style={{ padding: '5px 8px', color: '#059669', fontSize: '0.72rem' }}>
                                  {item.condition || 'Đang dùng'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
                <div>
                  <label className="text-xs font-semibold text-muted mb-1 block">Ngày hoàn trả thiết bị *</label>
                  <DateInput
                    required
                    className="form-input"
                    value={batchReturnForm.returnedDate}
                    onChange={(e) => setBatchReturnForm({ ...batchReturnForm, returnedDate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted mb-1 block">Tình trạng thiết bị khi nhận lại *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: Thiết bị hoàn trả đầy đủ phụ kiện, hoạt động bình thường"
                  className="form-input"
                  value={batchReturnForm.conditionOnReturn}
                  onChange={(e) => setBatchReturnForm({ ...batchReturnForm, conditionOnReturn: e.target.value })}
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-muted mb-1 block">Ghi chú kiểm tra (Tùy chọn)</label>
                <textarea
                  rows="2"
                  placeholder="Ghi chú thêm nếu phát hiện xước, hư hỏng linh kiện..."
                  className="form-input"
                  value={batchReturnForm.notes}
                  onChange={(e) => setBatchReturnForm({ ...batchReturnForm, notes: e.target.value })}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t resp-modal-footer" style={{ borderColor: 'var(--border)' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowBatchReturnModal(false)} disabled={returnSubmitting}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" style={{ gap: 6, background: '#f59e0b', borderColor: '#f59e0b' }} disabled={returnSubmitting}>
                  <RotateCcw size={16} /> {returnSubmitting ? 'Đang thu hồi...' : 'Xác nhận thu hồi về kho'}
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

export default AssetAssignments;
