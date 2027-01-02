import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import {
  Target, Award, TrendingUp, Edit, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { createPortal } from 'react-dom';
import { PageHeader } from '../../components/common/PageHeader';

export const EmployeeKPI = () => {
  const [selectedQuarter, setSelectedQuarter] = useState('ALL');
  const employeeId = localStorage.getItem('employeeId');
  const [loading, setLoading] = useState(true);
  const [submittingAchieved, setSubmittingAchieved] = useState(false);
  const [submittingSelfReview, setSubmittingSelfReview] = useState(false);
  const [updatingKpi, setUpdatingKpi] = useState(null);
  const [newAchieved, setNewAchieved] = useState(0);
  const [newEvidenceUrl, setNewEvidenceUrl] = useState('');
  const [reviews, setReviews] = useState([]);
  const [isSelfReviewOpen, setIsSelfReviewOpen] = useState(false);
  const [selfScoreInput, setSelfScoreInput] = useState(80);
  const [selfCommentsInput, setSelfCommentsInput] = useState('');

  const [kpis, setKpis] = useState([]);

  const fetchKpis = useCallback(async () => {
    if (!employeeId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await axios.get(`/api/kpi/employee/${employeeId}`);
      if (res.data?.kpis && Array.isArray(res.data.kpis)) {
        setKpis(res.data.kpis);
      } else {
        setKpis([]);
      }
      if (res.data?.reviews && Array.isArray(res.data.reviews)) {
        setReviews(res.data.reviews);
      } else {
        setReviews([]);
      }
    } catch (err) {
      console.error('Error fetching employee KPIs:', err);
      toast.error(err.response?.data?.error || 'Lỗi khi tải dữ liệu KPI của bạn');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    fetchKpis();
  }, [fetchKpis]);

  const quarterOptions = useMemo(() => {
    const map = new Map();
    reviews.forEach(r => {
      const id = r.reviewCycleId || r.reviewCycle?.id;
      const name = r.reviewCycle?.name || r.cycle?.name;
      if (id && name && !map.has(id)) {
        map.set(id, { id, label: name });
      }
    });
    kpis.forEach(k => {
      const id = k.reviewCycleId || k.period;
      const name = k.cycleName || k.period;
      if (id && name && !map.has(id)) {
        map.set(id, { id, label: name });
      }
    });
    return Array.from(map.values());
  }, [kpis, reviews]);

  const completedCycleIds = useMemo(
    () => new Set(reviews.filter(r => r.status === 'COMPLETED' && r.reviewCycleId).map(r => r.reviewCycleId)),
    [reviews]
  );

  const filteredKpis = useMemo(() => {
    if (selectedQuarter === 'ALL') return kpis;
    return kpis.filter(k => (k.reviewCycleId || k.period) === selectedQuarter);
  }, [kpis, selectedQuarter]);

  const currentReview = useMemo(() => {
    if (selectedQuarter !== 'ALL') {
      return reviews.find(r => (r.reviewCycleId || r.reviewCycle?.id) === selectedQuarter && r.status !== 'COMPLETED') || null;
    }
    return reviews.find(r => r.status !== 'COMPLETED') || null;
  }, [reviews, selectedQuarter]);

  const completedReview = useMemo(() => {
    if (selectedQuarter !== 'ALL') {
      return reviews.find(r => (r.reviewCycleId || r.reviewCycle?.id) === selectedQuarter && r.status === 'COMPLETED') || null;
    }
    return !currentReview ? (reviews.find(r => r.status === 'COMPLETED') || null) : null;
  }, [reviews, selectedQuarter, currentReview]);

  const selectedQuarterLabel = useMemo(() => {
    if (selectedQuarter === 'ALL') return 'Tất cả chu kỳ';
    const found = quarterOptions.find(q => q.id === selectedQuarter);
    return found?.label || selectedQuarter;
  }, [selectedQuarter, quarterOptions]);

  // Tính điểm trung bình theo trọng số cho danh sách đang hiển thị
  const totalScore = useMemo(() => {
    const totalWeight = filteredKpis.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    if (filteredKpis.length === 0 || totalWeight === 0) return '0.0';
    return filteredKpis.reduce((acc, curr) => acc + (Number(curr.selfScore || 0) * Number(curr.weight || 0) / totalWeight), 0).toFixed(1);
  }, [filteredKpis]);

  // Tính điểm tự động RIÊNG cho chu kỳ đang mở tự đánh giá (chặn trộn điểm kỳ cũ & kẹp trần 100)
  const currentReviewAutoScore100 = useMemo(() => {
    const targetCycleId = currentReview?.reviewCycleId || currentReview?.reviewCycle?.id;
    const cycleKpis = targetCycleId
      ? kpis.filter(k => k.reviewCycleId === targetCycleId)
      : filteredKpis;
    const totalWeight = cycleKpis.reduce((acc, curr) => acc + (Number(curr.weight) || 0), 0);
    if (cycleKpis.length === 0 || totalWeight === 0) return 0;
    const raw100 = cycleKpis.reduce((acc, curr) => acc + (Number(curr.progress || 0) * Number(curr.weight || 0) / totalWeight), 0);
    return Math.min(100, Math.max(0, Math.round(raw100)));
  }, [currentReview, kpis, filteredKpis]);

  const avgProgress = useMemo(() => {
    if (filteredKpis.length === 0) return '0.0';
    return (filteredKpis.reduce((acc, curr) => acc + Number(curr.progress || 0), 0) / filteredKpis.length).toFixed(1);
  }, [filteredKpis]);

  const gradeInfo = useMemo(() => {
    const s = Number(totalScore);
    if (s >= 9.0) return { text: 'Xuất sắc (Hạng A ≥ 9.0)', color: '#4ADE80' };
    if (s >= 7.5) return { text: 'Đạt yêu cầu (Hạng B ≥ 7.5)', color: '#60A5FA' };
    if (s >= 6.0) return { text: 'Cần cải thiện (Hạng C ≥ 6.0)', color: '#FBBF24' };
    return { text: 'Không đạt (Hạng D < 6.0)', color: '#F87171' };
  }, [totalScore]);

  const handleSaveAchieved = async (e) => {
    e.preventDefault();
    if (!updatingKpi || submittingAchieved) return;
    const parsedAchieved = Number(newAchieved);
    if (newAchieved === '' || !Number.isFinite(parsedAchieved) || parsedAchieved < 0) {
      return toast.error('Số liệu đạt được phải là số không âm hợp lệ');
    }
    setSubmittingAchieved(true);
    try {
      await axios.put(`/api/kpi/kpi/${updatingKpi.id}`, {
        achieved: parsedAchieved,
        evidenceUrl: newEvidenceUrl
      });
      toast.success('Đã cập nhật số liệu tiến độ của bạn thành công!');
      setUpdatingKpi(null);
      fetchKpis();
    } catch (err) {
      console.error('Error updating KPI:', err);
      toast.error(err.response?.data?.error || 'Lỗi khi cập nhật tiến độ');
    } finally {
      setSubmittingAchieved(false);
    }
  };

  const handleSaveSelfReview = async (e) => {
    e.preventDefault();
    if (submittingSelfReview) return;
    if (!currentReview || currentReview.status === 'COMPLETED') {
      return toast.error('Không có phiếu đánh giá đang mở cho chu kỳ này');
    }
    const parsedScore = Number(selfScoreInput);
    if (selfScoreInput === '' || !Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      return toast.error('Điểm tự đánh giá phải nằm trong thang 0 - 100');
    }
    setSubmittingSelfReview(true);
    try {
      await axios.put(`/api/kpi/reviews/${currentReview.id}/self-review`, {
        selfScore: parsedScore,
        selfComments: selfCommentsInput
      });
      toast.success('Đã gửi tự đánh giá thành công lên Quản lý!');
      setIsSelfReviewOpen(false);
      fetchKpis();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi gửi tự đánh giá');
    } finally {
      setSubmittingSelfReview(false);
    }
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 0.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* 1. Header chuẩn đồng bộ */}
      <PageHeader
        icon={<Target size={20} />}
        title="Mục Tiêu & Hiệu Suất Của Tôi (My KPI)"
        subtitle="Theo dõi tiến độ các chỉ tiêu KPI được giao và cập nhật số liệu thực tế định kỳ."
        actions={
          <div className="resp-wrap resp-full" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {currentReview ? (
              <button
                type="button"
                onClick={() => {
                  const defaultScore = currentReviewAutoScore100;
                  setSelfScoreInput(currentReview.selfScore > 0 ? Math.min(100, Number(currentReview.selfScore)) : defaultScore);
                  setSelfCommentsInput(currentReview.selfComments || '');
                  setIsSelfReviewOpen(true);
                }}
                className="btn btn-primary resp-touch-btn"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem', padding: '7px 14px', fontWeight: 600 }}
              >
                <Award size={15} /> {currentReview.status === 'SELF_EVALUATED' ? 'Đã Tự Đánh Giá (Xem/Sửa)' : 'Gửi Tự Đánh Giá Quý'}
              </button>
            ) : completedReview ? (
              <span className="badge" style={{ backgroundColor: '#DCFCE7', color: '#166534', padding: '6px 12px', fontSize: '0.8rem', fontWeight: 700, border: '1px solid #BBF7D0' }}>
                Đã chốt đánh giá: {completedReview.score ?? completedReview.managerScore ?? 0}đ (Hạng {completedReview.finalGrade || '—'})
              </span>
            ) : null}
            <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#64748B', whiteSpace: 'nowrap' }}>Chu kỳ:</span>
            <select
              className="form-input resp-select-safe"
              value={selectedQuarter}
              onChange={e => setSelectedQuarter(e.target.value)}
              style={{ width: 'auto', height: '38px', backgroundColor: '#F8FAFC', fontWeight: 600, color: '#0F172A' }}
            >
              <option value="ALL">Tất cả chu kỳ hiện có ({kpis.length})</option>
              {quarterOptions.map(q => (
                <option key={q.id} value={q.id}>{q.label}</option>
              ))}
            </select>
          </div>
        }
      />

      {/* 2. Thẻ Tóm Tắt Điểm & Tiến Độ Tổng Thể */}
      <div className="resp-grid-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
        
        <div className="resp-card-pad resp-wrap" style={{
          background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
          color: '#FFFFFF',
          borderRadius: '1rem',
          padding: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 4px 15px rgba(15,23,42,0.15)'
        }}>
          <div className="resp-minw-0">
            <span style={{ fontSize: '0.8125rem', color: '#94A3B8', fontWeight: 600, textTransform: 'uppercase' }}>
              Điểm tự đánh giá (Tạm tính)
            </span>
            <div style={{ fontSize: '2.4rem', fontWeight: 800, color: '#60A5FA', lineHeight: 1.1, marginTop: '0.25rem' }}>
              {totalScore} <span style={{ fontSize: '1rem', color: '#94A3B8' }}>/ 10.0</span>
            </div>
            <span style={{ fontSize: '0.75rem', color: gradeInfo.color, fontWeight: 700 }}>
              Xếp loại dự kiến: {gradeInfo.text}
            </span>
          </div>
          <div className="resp-shrink-0" style={{ width: 50, height: 50, borderRadius: '50%', backgroundColor: 'rgba(37,99,235,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60A5FA' }}>
            <Award size={26} />
          </div>
        </div>

        <div className="resp-card-pad resp-wrap" style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '1rem',
          padding: '1.5rem',
          border: '1px solid #E2E8F0',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div className="resp-minw-0">
            <span style={{ fontSize: '0.8125rem', color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
              Tiến độ hoàn thành trung bình
            </span>
            <div style={{ fontSize: '2.4rem', fontWeight: 800, color: '#0F172A', lineHeight: 1.1, marginTop: '0.25rem' }}>
              {avgProgress}%
            </div>
            <span style={{ fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
              {filteredKpis.filter(k => k.progress >= 70).length} / {filteredKpis.length} mục tiêu đang đạt yêu cầu
            </span>
          </div>
          <div className="resp-shrink-0" style={{ width: 50, height: 50, borderRadius: '50%', backgroundColor: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669' }}>
            <TrendingUp size={26} />
          </div>
        </div>

      </div>

      {/* 3. Danh Sách Các Mục Tiêu KPI Chi Tiết */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0F172A' }}>
          Chi tiết {filteredKpis.length} chỉ tiêu công việc ({selectedQuarterLabel})
        </h3>

        {loading ? (
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '1rem', border: '1px solid #E2E8F0', padding: '2.5rem', textAlign: 'center', color: '#64748B' }}>
            Đang tải dữ liệu KPI của bạn...
          </div>
        ) : filteredKpis.length === 0 ? (
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '1rem', border: '1px solid #E2E8F0', padding: '2.5rem', textAlign: 'center', color: '#94A3B8' }}>
            Chưa có chỉ tiêu KPI nào được giao trong chu kỳ này.
          </div>
        ) : (
        filteredKpis.map((kpi, idx) => (
          <div 
            key={kpi.id}
            className="resp-card-pad"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '1rem',
              border: '1px solid #E2E8F0',
              padding: '1.5rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div className="resp-minw-0">
                <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <span style={{ backgroundColor: '#EFF6FF', color: '#2563EB', padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700 }}>
                    KPI #{idx + 1}
                  </span>
                  <span style={{ backgroundColor: '#F1F5F9', color: '#475569', padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600 }}>
                    Trọng số: {kpi.weight}%
                  </span>
                  <span style={{ backgroundColor: '#F8FAFC', color: '#64748B', border: '1px solid #E2E8F0', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 600 }}>
                    {kpi.category || 'OUTPUT'}
                  </span>
                </div>
                <strong style={{ fontSize: '1.05rem', color: '#0F172A', display: 'block' }}>
                  {kpi.title}
                </strong>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8125rem', color: '#64748B' }}>
                    Mục tiêu (`Target`): <strong>{kpi.target}</strong>
                  </span>
                  {kpi.direction === 'LOWER_IS_BETTER' && (
                    <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#FEF3C7', color: '#B45309', fontWeight: 600 }}>
                      📉 Càng ít lỗi càng tốt
                    </span>
                  )}
                  {kpi.direction === 'BOOLEAN' && (
                    <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '4px', backgroundColor: '#F3E8FF', color: '#7E22CE', fontWeight: 600 }}>
                      ⚖️ Đạt / Không đạt
                    </span>
                  )}
                  {kpi.evidenceUrl && (
                    <a 
                      href={kpi.evidenceUrl.startsWith('http') ? kpi.evidenceUrl : `https://${kpi.evidenceUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '0.72rem', color: '#16A34A', fontWeight: 600, textDecoration: 'none', backgroundColor: '#DCFCE7', padding: '2px 8px', borderRadius: '4px' }}
                    >
                      📎 Minh chứng đính kèm
                    </a>
                  )}
                </div>
              </div>

              <div className="resp-wrap" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="resp-text-left" style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block' }}>Điểm tính theo tiến độ</span>
                  <strong style={{ fontSize: '1.25rem', color: '#2563EB' }}>{kpi.selfScore} / 10</strong>
                </div>

                {kpi.kpiStatus === 'COMPLETED' || (kpi.reviewCycleId && completedCycleIds.has(kpi.reviewCycleId)) ? (
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#15803D', backgroundColor: '#DCFCE7', padding: '5px 10px', borderRadius: '6px' }}>
                    Đã chốt kỳ
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setUpdatingKpi(kpi);
                      setNewAchieved(Number(kpi.rawAchieved ?? 0));
                      setNewEvidenceUrl(kpi.evidenceUrl || '');
                    }}
                    className="btn btn-outline resp-touch-btn"
                    style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', color: '#2563EB' }}
                  >
                    <Edit size={14} /> Cập nhật kết quả
                  </button>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div>
              <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748B', marginBottom: '0.35rem' }}>
                <span>Tiến độ thực hiện: <strong>{kpi.comment || `Đã đạt ${kpi.rawAchieved ?? 0}/${kpi.rawTarget ?? 100} ${kpi.unit || '%'}`}</strong></span>
                <strong style={{ color: kpi.progress >= 90 ? '#16A34A' : (kpi.progress >= 70 ? '#2563EB' : '#EA580C') }}>{kpi.progress}%</strong>
              </div>
              <div style={{ height: '8px', backgroundColor: '#F1F5F9', borderRadius: '9999px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%',
                  width: `${Math.min(100, Math.max(0, Number(kpi.progress || 0)))}%`,
                  backgroundColor: kpi.progress >= 90 ? '#16A34A' : (kpi.progress >= 70 ? '#2563EB' : '#EA580C'),
                  borderRadius: '9999px'
                }} />
              </div>
            </div>

          </div>
        ))
        )}
      </div>

      {/* MODAL CẬP NHẬT KẾT QUẢ ĐẠT ĐƯỢC (ACHIEVED) */}
      {updatingKpi && createPortal(
        <div className="resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)', padding: '1rem' }}>
          <div className="resp-modal-box resp-modal-pad" style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', width: '460px', maxWidth: '95vw', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            
            <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.75rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0F172A' }}>
                Cập Nhật Kết Quả Hoàn Thành
              </h3>
              <button onClick={() => setUpdatingKpi(null)} className="resp-modal-close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveAchieved} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>Chỉ tiêu:</span>
                <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem', marginTop: '2px' }}>
                  {updatingKpi.title}
                </div>
              </div>

              <div className="resp-wrap" style={{ backgroundColor: '#F8FAFC', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: '#475569' }}>Mục tiêu được giao:</span>
                <strong style={{ fontSize: '0.95rem', color: '#047857' }}>
                  {updatingKpi.target}
                </strong>
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A' }}>
                  Số liệu thực tế bạn đã đạt (`Achieved`) *
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input 
                    type="number" 
                    step="any"
                    className="form-input" 
                    required
                    value={newAchieved}
                    onChange={e => setNewAchieved(e.target.value)}
                    style={{ fontSize: '1rem', fontWeight: 800, color: '#2563EB', height: '40px' }}
                  />
                  <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#475569' }}>
                    {updatingKpi.unit || '%'}
                  </span>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 600, color: '#0F172A' }}>
                  Link minh chứng / Báo cáo kết quả
                </label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="VD: https://jira.company.com/browse/PROJ-123 hoặc link Google Drive..." 
                  value={newEvidenceUrl}
                  onChange={e => setNewEvidenceUrl(e.target.value)}
                  style={{ fontSize: '0.82rem', height: '36px' }}
                />
              </div>

              <div className="resp-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px', borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                <button type="button" onClick={() => setUpdatingKpi(null)} className="btn btn-outline" style={{ fontSize: '0.85rem' }}>
                  Hủy
                </button>
                <button type="submit" disabled={submittingAchieved} className="btn btn-primary" style={{ fontSize: '0.85rem', padding: '6px 20px', fontWeight: 700, opacity: submittingAchieved ? 0.7 : 1 }}>
                  {submittingAchieved ? 'Đang lưu...' : 'Xác nhận'}
                </button>
              </div>

            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL TỰ ĐÁNH GIÁ (SELF-REVIEW) */}
      {isSelfReviewOpen && currentReview && createPortal(
        <div className="resp-modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)', padding: '1rem' }}>
          <div className="resp-modal-box resp-modal-pad" style={{ backgroundColor: '#FFFFFF', borderRadius: '14px', width: '520px', maxWidth: '95vw', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}>
            
            <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={20} color="#2563EB" className="resp-shrink-0" />
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>
                  Tự Đánh Giá Hiệu Suất ({currentReview.reviewCycle?.name || currentReview.cycle?.name || 'Hiện hành'})
                </h3>
              </div>
              <button onClick={() => setIsSelfReviewOpen(false)} className="resp-modal-close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveSelfReview} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ backgroundColor: '#EFF6FF', padding: '10px 14px', borderRadius: '8px', border: '1px solid #BFDBFE' }}>
                <div style={{ fontSize: '0.78rem', color: '#1E40AF', fontWeight: 600 }}>Điểm tự động tính từ các mục tiêu KPI trong kỳ này:</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#1D4ED8', marginTop: '2px' }}>
                  {(currentReviewAutoScore100 / 10).toFixed(1)} / 10 <span style={{ fontSize: '0.85rem', color: '#2563EB', fontWeight: 600 }}>(Quy đổi: {currentReviewAutoScore100} / 100)</span>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A' }}>
                  Điểm tự đánh giá của bạn (Thang 0 - 100) *
                </label>
                <input 
                  type="number" 
                  min="0"
                  max="100"
                  className="form-input" 
                  required
                  value={selfScoreInput}
                  onChange={e => setSelfScoreInput(e.target.value)}
                  style={{ fontSize: '1.1rem', fontWeight: 800, color: '#2563EB', height: '42px', width: '120px' }}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A' }}>
                  Ghi chú tự nhận xét / Giải trình thành tích
                </label>
                <textarea 
                  className="form-input" 
                  style={{ minHeight: '90px', resize: 'vertical' }} 
                  value={selfCommentsInput}
                  onChange={e => setSelfCommentsInput(e.target.value)}
                  placeholder="Tự đánh giá các thành tích nổi bật, khó khăn gặp phải trong kỳ và đề xuất hỗ trợ..."
                />
              </div>

              <div className="resp-modal-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px', borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                <button type="button" onClick={() => setIsSelfReviewOpen(false)} className="btn btn-outline" style={{ fontSize: '0.85rem' }}>
                  Hủy
                </button>
                <button type="submit" disabled={submittingSelfReview} className="btn btn-primary" style={{ fontSize: '0.85rem', padding: '6px 20px', fontWeight: 700, opacity: submittingSelfReview ? 0.7 : 1 }}>
                  {submittingSelfReview ? 'Đang gửi...' : 'Gửi Tự Đánh Giá'}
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
