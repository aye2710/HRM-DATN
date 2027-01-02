import React, { useState, useEffect, useMemo } from 'react';
import { 
  Target, TrendingUp, Award, Search, Filter, Download, 
  Calendar, CheckCircle2, AlertTriangle, Plus, X, Star, FileText,
  UserCheck, ChevronRight, Edit3, RotateCcw
} from 'lucide-react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { TablePagination, usePagination } from '../../../components/common/TablePagination';
import { DateInput } from '../../../components/common/DateInput';
import { formatDate, toISODateString } from '../../../utils/dateUtils';
import { PageHeader } from '../../../components/common/PageHeader';
import { escapeCsvCell } from '../../../utils/securityUtils';

export const Performance = () => {
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState('ALL');
  const [filterGrade, setFilterGrade] = useState('ALL');
  const [filterCycle, setFilterCycle] = useState('ALL');
  const [ratingThresholds, setRatingThresholds] = useState({ gradeAMin: 90, gradeBMin: 75, gradeCMin: 60 });

  // Modal Review State
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [score, setScore] = useState(80);
  const [competencyScore, setCompetencyScore] = useState(80);
  const [kpiWeight, setKpiWeight] = useState(70);
  const [competencyWeight, setCompetencyWeight] = useState(30);
  const [comments, setComments] = useState('');
  const [empKpis, setEmpKpis] = useState([]);
  const [loadingEmpKpis, setLoadingEmpKpis] = useState(false);
  const [empWeightedScore, setEmpWeightedScore] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [res, settingsRes] = await Promise.all([
        axios.get('/api/kpi/reviews'),
        axios.get('/api/settings').catch(() => ({ data: [] }))
      ]);
      setEvaluations(res.data || []);
      const sList = Array.isArray(settingsRes.data) ? settingsRes.data : [];
      const sMap = Object.fromEntries(sList.map(s => [s.key, s.value]));
      setRatingThresholds({
        gradeAMin: Number(sMap.KPI_RATING_A_MIN ?? 90) || 90,
        gradeBMin: Number(sMap.KPI_RATING_B_MIN ?? 75) || 75,
        gradeCMin: Number(sMap.KPI_RATING_C_MIN ?? 60) || 60
      });
    } catch (err) {
      toast.error('Lỗi khi tải dữ liệu KPI');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenReview = async (review) => {
    setSelectedReview(review);
    const compVal = review.competencyScore !== null && review.competencyScore !== undefined ? Number(review.competencyScore) : 80;
    const kW = review.kpiWeight !== null && review.kpiWeight !== undefined ? Number(review.kpiWeight) : 70;
    const cW = review.competencyWeight !== null && review.competencyWeight !== undefined ? Number(review.competencyWeight) : 30;
    setCompetencyScore(compVal);
    setKpiWeight(kW);
    setCompetencyWeight(cW);
    setScore(review.managerScore !== null && review.managerScore !== undefined ? Number(review.managerScore) : 80);
    setComments(review.note || '');
    setEmpKpis([]);
    setEmpWeightedScore(null);
    setIsReviewModalOpen(true);

    if (review.employeeId) {
      setLoadingEmpKpis(true);
      try {
        const cycleQuery = review.cycleId ? `?reviewCycleId=${encodeURIComponent(review.cycleId)}` : '';
        const res = await axios.get(`/api/kpi/employee/${review.employeeId}${cycleQuery}`);
        if (res.data?.kpis) {
          setEmpKpis(res.data.kpis);
        }
        const exactAutoKpi = res.data?.autoKpiScore !== undefined && res.data?.autoKpiScore !== null
          ? Number(res.data.autoKpiScore)
          : (res.data?.weightedScore !== null && res.data?.weightedScore !== undefined
              ? Math.round(Number(res.data.weightedScore) * 10)
              : null);
        if (exactAutoKpi !== null) {
          setEmpWeightedScore(exactAutoKpi);
          if (review.status !== 'COMPLETED') {
            const autoFinal = Math.min(100, Math.round((exactAutoKpi * (kW / 100)) + (compVal * (cW / 100))));
            setScore(autoFinal);
          }
        }
      } catch (e) {
        console.error('Lỗi nạp chỉ tiêu của nhân viên:', e);
      } finally {
        setLoadingEmpKpis(false);
      }
    }
  };

  const handleSubmitReview = async () => {
    if (submittingReview || !selectedReview) return;
    if (String(score).trim() === '' || Number(score) < 0 || Number(score) > 100 || Number.isNaN(Number(score))) {
      return toast.error("Vui lòng nhập Điểm tổng kết hợp lệ từ 0 đến 100");
    }
    if (String(competencyScore).trim() === '' || Number(competencyScore) < 0 || Number(competencyScore) > 100 || Number.isNaN(Number(competencyScore))) {
      return toast.error("Vui lòng nhập Điểm năng lực & thái độ hợp lệ từ 0 đến 100");
    }
    setSubmittingReview(true);
    try {
      await axios.put(`/api/kpi/reviews/${selectedReview.id}`, {
        score: Number(score),
        competencyScore: Number(competencyScore),
        kpiWeight: Number(kpiWeight),
        competencyWeight: Number(competencyWeight),
        comments
      });
      toast.success('Chấm điểm và nghiệm thu đánh giá thành công!');
      setIsReviewModalOpen(false);
      fetchData();
    } catch (err) {
      if (err.response?.data?.error) {
        toast.error(err.response.data.error);
      } else {
        toast.error('Lỗi khi lưu kết quả chấm điểm');
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  // Distinct Departments & Cycles
  const departments = useMemo(() => {
    return Array.from(new Set(evaluations.map(e => e.department).filter(Boolean)));
  }, [evaluations]);

  const cycles = useMemo(() => {
    const map = new Map();
    for (const e of evaluations) {
      if (e.cycleId && !map.has(e.cycleId)) {
        map.set(e.cycleId, e.cycleName || e.cycleId);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [evaluations]);

  // Filtered List
  const filteredEvaluations = useMemo(() => {
    return evaluations.filter(kpi => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || 
        (kpi.name && kpi.name.toLowerCase().includes(q)) ||
        (kpi.empId && kpi.empId.toLowerCase().includes(q));

      const matchDept = filterDept === 'ALL' || kpi.department === filterDept;
      const matchGrade = filterGrade === 'ALL' || kpi.finalGrade === filterGrade;
      const matchCycle = filterCycle === 'ALL' || kpi.cycleId === filterCycle;

      return matchSearch && matchDept && matchGrade && matchCycle;
    });
  }, [evaluations, searchQuery, filterDept, filterGrade, filterCycle]);

  // Phân trang
  const {
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: paginatedEvaluations,
  } = usePagination(filteredEvaluations, 10);

  // Statistics (chỉ tính điểm TB trên các phiếu đã hoàn tất COMPLETED, tránh phiếu PENDING = 0 kéo tụt điểm TB công ty)
  const stats = useMemo(() => {
    const scopeList = filterCycle === 'ALL' ? evaluations : evaluations.filter(e => e.cycleId === filterCycle);
    const total = scopeList.length;
    const completed = scopeList.filter(e => e.status === 'COMPLETED' && e.finalGrade);
    const gradeA = completed.filter(e => e.finalGrade === 'A').length;
    const gradeB = completed.filter(e => e.finalGrade === 'B').length;
    const gradeC = completed.filter(e => e.finalGrade === 'C' || e.finalGrade === 'D').length;
    
    const sumScore = completed.reduce((acc, curr) => acc + Number(curr.managerScore || 0), 0);
    const avgScore = completed.length > 0 ? (sumScore / completed.length).toFixed(1) : '—';

    return { total, completedCount: completed.length, gradeA, gradeB, gradeC, avgScore };
  }, [evaluations, filterCycle]);

  // CSV Export
  const handleExportCSV = () => {
    if (filteredEvaluations.length === 0) return toast.error("Không có dữ liệu phù hợp để xuất");

    const headers = ["Mã NV", "Họ và tên", "Phòng ban", "Chu kỳ đánh giá", "Tự đánh giá", "Quản lý đánh giá", "Xếp loại (Curve)", "Nhận xét của Quản lý"];
    const rows = filteredEvaluations.map(e => [
      escapeCsvCell(e.empId || ''),
      escapeCsvCell(e.name || ''),
      escapeCsvCell(e.department || ''),
      escapeCsvCell(e.cycleName || ''),
      e.status === 'PENDING' && !e.selfComments && !e.selfScore ? '' : (e.selfScore ?? 0),
      e.status === 'COMPLETED' ? (e.managerScore ?? 0) : '',
      escapeCsvCell(e.finalGrade || 'Chưa xếp loại'),
      escapeCsvCell(e.note || '')
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bang_Danh_Gia_KPI_${toISODateString(new Date())}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Đã tải xuống file báo cáo đánh giá KPI!");
  };

  const hasFilter = searchQuery || filterDept !== 'ALL' || filterGrade !== 'ALL' || filterCycle !== 'ALL';

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Target size={20} />}
        title="Đánh giá Hiệu suất & Xếp loại KPI"
        badge="ĐÁNH GIÁ HIỆU SUẤT"
        subtitle="Hệ thống tự động liên kết các chỉ tiêu KPI đã giao để quản lý nghiệm thu, chấm điểm năng lực và xếp loại nhân sự."
        actions={
          <button 
            onClick={handleExportCSV} 
            className="btn btn-outline" 
            style={{ height: '36px', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Download size={15} /> Xuất Báo cáo CSV
          </button>
        }
      />

      {/* 2. Top KPI Metric Cards (Sleek Modern Design) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        
        {/* Card 1: Hạng A */}
        <div style={{
          backgroundColor: '#FFFFFF', padding: '1.1rem 1.25rem', borderRadius: '12px',
          border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex', flexDirection: 'column', gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 700, textTransform: 'uppercase' }}>
              Nhóm A (Top 20%)
            </span>
            <div style={{ width: 28, height: 28, borderRadius: '6px', backgroundColor: '#DCFCE7', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Award size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#166534' }}>
            {stats.gradeA}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Xuất sắc (≥ {ratingThresholds.gradeAMin}đ) • Xét thưởng hiệu suất
          </div>
        </div>

        {/* Card 2: Hạng B */}
        <div style={{
          backgroundColor: '#FFFFFF', padding: '1.1rem 1.25rem', borderRadius: '12px',
          border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex', flexDirection: 'column', gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#1E40AF', fontWeight: 700, textTransform: 'uppercase' }}>
              Nhóm B (Mid 60%)
            </span>
            <div style={{ width: 28, height: 28, borderRadius: '6px', backgroundColor: '#DBEAFE', color: '#1E40AF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1E40AF' }}>
            {stats.gradeB}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Đạt yêu cầu ({ratingThresholds.gradeBMin} - {ratingThresholds.gradeAMin - 1}đ) • 100% lương
          </div>
        </div>

        {/* Card 3: Hạng C/D */}
        <div style={{
          backgroundColor: '#FFFFFF', padding: '1.1rem 1.25rem', borderRadius: '12px',
          border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex', flexDirection: 'column', gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#C2410C', fontWeight: 700, textTransform: 'uppercase' }}>
              Nhóm C/D (Bot 20%)
            </span>
            <div style={{ width: 28, height: 28, borderRadius: '6px', backgroundColor: '#FFEDD5', color: '#C2410C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#C2410C' }}>
            {stats.gradeC}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Cần cải thiện (&lt; {ratingThresholds.gradeBMin}đ) • Kèm cặp (PIP)
          </div>
        </div>

        {/* Card 4: Điểm TB */}
        <div style={{
          backgroundColor: '#FFFFFF', padding: '1.1rem 1.25rem', borderRadius: '12px',
          border: '1px solid #E2E8F0', boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex', flexDirection: 'column', gap: '6px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', color: '#6D28D9', fontWeight: 700, textTransform: 'uppercase' }}>
              Điểm Đánh Giá TB
            </span>
            <div style={{ width: 28, height: 28, borderRadius: '6px', backgroundColor: '#F3E8FF', color: '#6D28D9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Star size={16} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#6D28D9' }}>
            {stats.avgScore} <span style={{ fontSize: '0.9rem', color: '#64748B', fontWeight: 500 }}>/ 100</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Đã chốt: <strong>{stats.completedCount}</strong> / {stats.total} phiếu đánh giá
          </div>
        </div>

      </div>

      {/* 3. Bảng Dữ Liệu & Bộ Lọc Nằm Gọn Gàng Trong 1 Khối */}
      <div className="resp-card-pad" style={{
        backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #E2E8F0',
        padding: '1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', gap: '1rem'
      }}>
        
        {/* Thanh Lọc Ngang Chuẩn Hóa: Toàn bộ nằm trên 1 hàng */}
        <div className="resp-filter-bar" style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: '10px'
        }}>
          <div className="resp-filter-bar" style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '320px', flexWrap: 'wrap' }}>
            
            {/* Ô tìm kiếm có icon */}
            <div className="resp-filter-item" style={{ position: 'relative', width: '280px' }}>
              <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="Tìm tên nhân sự, mã nhân viên..." 
                className="form-input"
                style={{ paddingLeft: '34px', height: '36px', fontSize: '0.85rem' }}
                value={searchQuery} 
                onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }} 
              />
            </div>

            {/* Dropdown Phòng ban */}
            <select 
              className="form-select resp-filter-item" 
              style={{ width: '190px', height: '36px', fontSize: '0.825rem' }}
              value={filterDept} 
              onChange={e => { setFilterDept(e.target.value); setCurrentPage(1); }}
            >
              <option value="ALL">-- Tất cả phòng ban --</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            {/* Dropdown Xếp loại */}
            <select 
              className="form-select resp-filter-item" 
              style={{ width: '180px', height: '36px', fontSize: '0.825rem' }}
              value={filterGrade} 
              onChange={e => { setFilterGrade(e.target.value); setCurrentPage(1); }}
            >
              <option value="ALL">-- Tất cả xếp loại --</option>
              <option value="A">Hạng A (Top 20% Xuất sắc)</option>
              <option value="B">Hạng B (Mid 60% Đạt)</option>
              <option value="C">Hạng C (Bot 20% Cần cải thiện)</option>
              <option value="D">Hạng D (Không đạt)</option>
            </select>

            {/* Dropdown Chu kỳ đánh giá */}
            <select
              className="form-select resp-filter-item"
              style={{ width: '190px', height: '36px', fontSize: '0.825rem' }}
              value={filterCycle}
              onChange={e => { setFilterCycle(e.target.value); setCurrentPage(1); }}
            >
              <option value="ALL">-- Tất cả chu kỳ --</option>
              {cycles.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            {/* Nút xóa lọc nếu đang áp dụng */}
            {hasFilter && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setFilterDept('ALL'); setFilterGrade('ALL'); setFilterCycle('ALL'); setCurrentPage(1); }}
                className="btn btn-outline"
                style={{ height: '36px', fontSize: '0.8rem', padding: '0 10px', color: '#EF4444', borderColor: '#FECACA', display: 'flex', alignItems: 'center', gap: '4px' }}
                title="Xóa bộ lọc"
              >
                <X size={14} /> Xóa lọc
              </button>
            )}
          </div>

          <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>
            Hiển thị: <strong>{filteredEvaluations.length}</strong> / {evaluations.length} nhân sự
          </span>
        </div>

        {/* 4. Table Danh Sách */}
        <div className="table-container">
          <table className="resp-table-min-lg" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #E2E8F0', backgroundColor: '#F8FAFC' }}>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'left', fontWeight: 700 }}>MÃ NV</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'left', fontWeight: 700 }}>NHÂN SỰ</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'left', fontWeight: 700 }}>PHÒNG BAN</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'center', fontWeight: 700 }}>TỰ ĐÁNH GIÁ</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'center', fontWeight: 700 }}>QUẢN LÝ CHẤM</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'center', fontWeight: 700 }}>XẾP LOẠI (CURVE)</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'left', fontWeight: 700 }}>NHẬN XÉT CỦA QUẢN LÝ</th>
                <th style={{ padding: '10px 14px', fontSize: '0.76rem', color: '#64748B', textAlign: 'center', fontWeight: 700 }}>THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '3rem 0', color: '#94A3B8' }}>
                    Đang tải danh sách đánh giá hiệu suất...
                  </td>
                </tr>
              ) : filteredEvaluations.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '3rem 0', color: '#94A3B8' }}>
                    Chưa có dữ liệu đánh giá phù hợp với bộ lọc.
                  </td>
                </tr>
              ) : (
                paginatedEvaluations.map(kpi => (
                  <tr key={kpi.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    
                    {/* Mã NV */}
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#2563EB' }}>
                        {kpi.empId}
                      </span>
                    </td>

                    {/* Nhân sự */}
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          backgroundColor: '#EFF6FF', color: '#2563EB',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 700, fontSize: '0.82rem'
                        }}>
                          {kpi.name?.charAt(0) || 'N'}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.88rem' }}>
                            {kpi.name}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                            {kpi.position || 'Chuyên viên'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Phòng ban & Chu kỳ */}
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                        <span style={{
                          padding: '3px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600,
                          backgroundColor: '#F1F5F9', color: '#334155'
                        }}>
                          {kpi.department}
                        </span>
                        {kpi.cycleName && (
                          <span style={{
                            padding: '1px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600,
                            backgroundColor: '#EFF6FF', color: '#1D4ED8'
                          }}>
                            {kpi.cycleName}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Tự đánh giá */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <strong style={{ fontSize: '0.95rem', color: '#0F172A' }}>
                        {kpi.status === 'PENDING' && !kpi.selfComments && !kpi.selfScore ? '--' : (kpi.selfScore ?? 0)}
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}> / 100</span>
                    </td>

                    {/* Quản lý chấm */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      <strong style={{ fontSize: '1rem', color: kpi.status === 'COMPLETED' ? '#2563EB' : '#94A3B8', fontWeight: 800 }}>
                        {kpi.status === 'COMPLETED' && kpi.managerScore !== null && kpi.managerScore !== undefined ? kpi.managerScore : '--'}
                      </strong>
                      <span style={{ fontSize: '0.75rem', color: '#94A3B8' }}> / 100</span>
                    </td>

                    {/* Xếp loại Curve */}
                    <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                      {!kpi.finalGrade || kpi.status !== 'COMPLETED' ? (
                        <span className="badge" style={{
                          padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600,
                          backgroundColor: '#F1F5F9', color: '#64748B', border: '1px solid #E2E8F0'
                        }}>
                          Chưa xếp loại
                        </span>
                      ) : kpi.finalGrade === 'A' ? (
                        <span className="badge" style={{
                          padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700,
                          backgroundColor: '#DCFCE7', color: '#166534', border: '1px solid #BBF7D0'
                        }}>
                          Hạng A (Top 20%)
                        </span>
                      ) : kpi.finalGrade === 'C' || kpi.finalGrade === 'D' ? (
                        <span className="badge" style={{
                          padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700,
                          backgroundColor: '#FEF3C7', color: '#B45309', border: '1px solid #FDE68A'
                        }}>
                          {kpi.finalGrade === 'D' ? 'Hạng D (Không đạt)' : 'Hạng C (Bot 20%)'}
                        </span>
                      ) : (
                        <span className="badge" style={{
                          padding: '3px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700,
                          backgroundColor: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE'
                        }}>
                          Hạng B (Mid 60%)
                        </span>
                      )}
                    </td>

                    {/* Nhận xét */}
                    <td style={{ padding: '12px 14px', maxWidth: '260px' }}>
                      <div style={{
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        fontSize: '0.825rem', color: kpi.note ? '#475569' : '#94A3B8', fontStyle: kpi.note ? 'normal' : 'italic'
                      }} title={kpi.note}>
                        {kpi.note || 'Chưa có ghi chú phản hồi'}
                      </div>
                    </td>

                    {/* Thao tác: Nút bấm Chấm điểm / Xem điểm trực quan */}
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {kpi.status !== 'COMPLETED' ? (
                          <button 
                            className="btn btn-primary"
                            style={{
                              padding: '6px 14px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              borderRadius: '8px',
                              boxShadow: '0 1px 3px rgba(37, 99, 235, 0.2)'
                            }}
                            onClick={() => handleOpenReview(kpi)}
                            title="Bấm để mở phiếu chấm điểm và nghiệm thu KPI"
                          >
                            <Edit3 size={14} /> Chấm điểm
                          </button>
                        ) : (
                          <button 
                            className="btn btn-outline"
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              borderRadius: '8px',
                              color: '#059669',
                              borderColor: '#A7F3D0',
                              backgroundColor: '#F0FDF4'
                            }}
                            onClick={() => handleOpenReview(kpi)}
                            title="Xem chi tiết kết quả đã chốt"
                          >
                            <Award size={14} /> Xem kết quả ({kpi.managerScore ?? 0}đ)
                          </button>
                        )}
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân Trang */}
        <TablePagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="nhân sự"
          flush={false}
        />

      </div>

      {/* MODAL 2: Chấm Điểm & Đánh Giá */}
      {isReviewModalOpen && selectedReview && createPortal(
        <div className="resp-modal-overlay" style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999,
          backgroundColor: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
          <div className="resp-modal-box" style={{
            backgroundColor: '#FFFFFF', borderRadius: '16px', width: '580px', maxWidth: '95vw', maxHeight: '90vh',
            border: '1px solid #E2E8F0', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            overflowY: 'auto', display: 'flex', flexDirection: 'column'
          }}>
            <div className="resp-modal-header" style={{
              padding: '1.25rem 1.5rem', borderBottom: '1px solid #E2E8F0',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              backgroundColor: '#F8FAFC'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={20} color="#2563EB" />
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                  Chấm điểm & Đánh giá Hiệu suất
                </h3>
              </div>
              <button className="resp-modal-close" onClick={() => setIsReviewModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
                <X size={20} />
              </button>
            </div>

            <div className="resp-modal-body" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{
                backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0',
                borderRadius: '8px', padding: '0.75rem 1rem'
              }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '2px' }}>Nhân sự đang đánh giá:</div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#0F172A' }}>
                  {selectedReview.name} <span style={{ fontSize: '0.8rem', color: '#2563EB', fontWeight: 600 }}>({selectedReview.empId})</span>
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748B', marginTop: '2px' }}>
                  Phòng ban: {selectedReview.department} • Điểm nhân viên tự chấm: <strong>{selectedReview.selfScore || 0}/100</strong>
                </div>
              </div>

              {/* Banner Nhân viên Tự đánh giá (Quy trình 2 chiều) */}
              {selectedReview.selfComments && (
                <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '8px', padding: '10px 14px' }}>
                  <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#166534' }}>
                      💬 Nhân viên đã gửi Tự đánh giá ({selectedReview.selfScore || 0}đ):
                    </span>
                    <span className="badge" style={{ backgroundColor: '#DCFCE7', color: '#15803D', fontSize: '0.72rem', fontWeight: 700 }}>
                      SELF_EVALUATED
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#166534', marginTop: '4px', fontStyle: 'italic', lineHeight: 1.4 }}>
                    "{selectedReview.selfComments}"
                  </div>
                </div>
              )}

              {/* Bảng chi tiết các chỉ số KPI mà nhân viên đã thực hiện */}
              {loadingEmpKpis ? (
                <div style={{ fontSize: '0.8rem', color: '#64748B', textAlign: 'center', padding: '0.5rem' }}>
                  Đang nạp các chỉ tiêu KPI của nhân viên...
                </div>
              ) : empKpis.length > 0 ? (
                <div style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0F172A' }}>
                      Chi tiết các chỉ tiêu đã giao ({empKpis.length} chỉ tiêu):
                    </span>
                    {empWeightedScore !== null && (
                      <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 700 }}>
                        Tổng điểm KPI: {empWeightedScore}đ
                      </span>
                    )}
                  </div>
                  <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {empKpis.map((k, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', backgroundColor: '#FFFFFF', padding: '6px 8px', borderRadius: '4px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: '70%' }}>
                          <span style={{ fontWeight: 600, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {k.title}
                          </span>
                          <span style={{ color: '#64748B', fontSize: '0.7rem' }}>
                            Trọng số: {k.weight}% • Mục tiêu: {k.target}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontWeight: 700, color: k.progress >= 90 ? '#166534' : (k.progress >= 70 ? '#1D4ED8' : '#C2410C') }}>
                            {k.progress}%
                          </span>
                          <div style={{ fontSize: '0.7rem', color: '#64748B' }}>Đạt: {k.rawAchieved} {k.unit}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Cơ cấu 2 cấu phần tính điểm chuẩn Doanh nghiệp */}
              <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div style={{ backgroundColor: '#F8FAFC', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>1. KPI Định Lượng ({kpiWeight}%)</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1D4ED8', marginTop: '2px' }}>
                    {empWeightedScore !== null ? `${empWeightedScore}đ` : '80đ'}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#64748B' }}>Tự động tính từ tiến độ thực tế</div>
                </div>

                <div style={{ backgroundColor: '#F8FAFC', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', fontWeight: 600 }}>2. Năng Lực & Thái Độ ({competencyWeight}%)</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                    <input 
                      type="number"
                      min="0"
                      max="100"
                      disabled={selectedReview.status === 'COMPLETED'}
                      className="form-input"
                      style={{ width: '80px', height: '32px', fontSize: '1rem', fontWeight: 800, color: '#059669' }}
                      value={competencyScore}
                      onChange={e => {
                        const raw = e.target.value;
                        const val = raw === '' ? 0 : Math.min(100, Math.max(0, Number(raw)));
                        setCompetencyScore(val);
                        const autoKpi = empWeightedScore !== null ? empWeightedScore : 80;
                        setScore(Math.min(100, Math.round((autoKpi * (kpiWeight / 100)) + (val * (competencyWeight / 100)))));
                      }}
                    />
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748B' }}>/ 100đ</span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#64748B' }}>Quản lý trực tiếp nghiệm thu</div>
                </div>
              </div>

              <div>
                {(() => {
                  const computedPreview = empWeightedScore !== null
                    ? Math.min(100, Math.round((empWeightedScore * (kpiWeight / 100)) + ((Number(competencyScore) || 0) * (competencyWeight / 100))))
                    : (score === '' ? 0 : Math.min(100, Number(score) || 0));
                  const numericScore = score === '' ? null : Number(score);
                  return (
                    <>
                      <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0F172A', display: 'block', marginBottom: '6px' }}>
                        Điểm tổng kết cuối cùng (Hệ thống tính: {computedPreview}đ) <span style={{ color: '#EF4444' }}>*</span>
                      </label>
                      <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <input 
                          type="number" 
                          disabled={selectedReview.status === 'COMPLETED'}
                          className="form-input" 
                          value={score} 
                          onChange={e => setScore(e.target.value)} 
                          min="0" max="100" 
                          style={{ width: '120px', fontSize: '1.1rem', fontWeight: 700 }}
                        />
                        <span style={{ fontSize: '0.85rem', color: '#64748B' }}>
                          Xếp loại: {numericScore === null || Number.isNaN(numericScore) ? (
                            <strong style={{ color: '#94A3B8' }}>Chưa nhập điểm</strong>
                          ) : numericScore >= ratingThresholds.gradeAMin ? (
                            <strong style={{ color: '#059669' }}>Hạng A (Xuất sắc ≥ {ratingThresholds.gradeAMin}đ)</strong>
                          ) : numericScore >= ratingThresholds.gradeBMin ? (
                            <strong style={{ color: '#2563eb' }}>Hạng B (Đạt yêu cầu ≥ {ratingThresholds.gradeBMin}đ)</strong>
                          ) : numericScore >= ratingThresholds.gradeCMin ? (
                            <strong style={{ color: '#d97706' }}>Hạng C (Cần cải thiện ≥ {ratingThresholds.gradeCMin}đ)</strong>
                          ) : (
                            <strong style={{ color: '#dc2626' }}>Hạng D (Không đạt &lt; {ratingThresholds.gradeCMin}đ)</strong>
                          )}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>

              <div>
                <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0F172A', display: 'block', marginBottom: '6px' }}>
                  Nhận xét chi tiết của Quản lý trực tiếp
                </label>
                <textarea 
                  disabled={selectedReview.status === 'COMPLETED'}
                  className="form-input" 
                  style={{ minHeight: '100px', resize: 'vertical' }} 
                  value={comments} 
                  onChange={e => setComments(e.target.value)} 
                  placeholder="Ghi nhận điểm mạnh, các chỉ tiêu hoàn thành và định hướng phát triển sắp tới..." 
                />
              </div>
            </div>

            <div className="resp-modal-footer" style={{
              padding: '1rem 1.5rem', backgroundColor: '#F8FAFC', borderTop: '1px solid #E2E8F0',
              display: 'flex', justifyContent: 'flex-end', gap: '0.75rem'
            }}>
              <button onClick={() => setIsReviewModalOpen(false)} className="btn btn-outline" style={{ fontSize: '0.85rem' }}>
                {selectedReview.status === 'COMPLETED' ? 'Đóng' : 'Hủy bỏ'}
              </button>
              {selectedReview.status !== 'COMPLETED' && (
                <button onClick={handleSubmitReview} disabled={submittingReview} className="btn btn-primary" style={{ fontSize: '0.85rem', padding: '6px 20px', fontWeight: 700, opacity: submittingReview ? 0.7 : 1 }}>
                  {submittingReview ? 'Đang lưu...' : 'Lưu kết quả chấm'}
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
