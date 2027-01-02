import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Building2,
  Phone,
  Mail,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CreditCard,
  HeartHandshake,
  Sparkles,
  ExternalLink
} from 'lucide-react';
import { DateInput } from '../../components/common/DateInput';
import { BrandLogo } from '../../components/common/BrandLogo';
import { API_BASE_URL as ROOT_API_URL } from '../../services/api';
import './CandidateMagicResponse.css';

const API_BASE_URL = `${ROOT_API_URL}/api`;

export const CandidateMagicResponse = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Trạng thái thao tác Interview
  const [interviewSubmitting, setInterviewSubmitting] = useState(false);
  const [interviewNotes, setInterviewNotes] = useState('');
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleData, setRescheduleData] = useState({
    proposedDate: '',
    proposedTimeSlot: 'AFTERNOON',
    reason: 'Trùng lịch làm việc / công tác đột xuất',
    notes: ''
  });
  const [showDecline, setShowDecline] = useState(false);
  const [declineReason, setDeclineReason] = useState('Đã nhận được offer phù hợp từ công ty khác');

  // Trạng thái thao tác Offer
  const [offerStep, setOfferStep] = useState(1);
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [showOfferReject, setShowOfferReject] = useState(false);
  const [offerRejectReason, setOfferRejectReason] = useState('Đã nhận được lời mời làm việc phù hợp hơn');
  const [offerRejectNotes, setOfferRejectNotes] = useState('');

  const [preOnboardingForm, setPreOnboardingForm] = useState({
    cccd: '',
    gender: 'MALE',
    dateOfBirth: '',
    address: '',
    nationality: 'Việt Nam',
    maritalStatus: 'SINGLE',
    taxCode: '',
    bankName: 'Vietcombank',
    bankAccount: '',
    socialInsurance: '',
    healthInsurance: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: 'Bố/Mẹ',
    dataConsent: true
  });

  // Tải dữ liệu từ Magic Token
  const fetchMagicData = async () => {
    if (!token) {
      setErrorMsg('Thiếu mã phản hồi bảo mật (Token). Vui lòng nhấp vào liên kết gửi trong email của bạn.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.get(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`);
      setData(res.data);
      // Điền sẵn form nếu đã có dữ liệu preOnboarding trước đó (chỉ khi Offer chưa ACCEPTED)
      if (res.data?.preOnboarding && res.data?.offer?.status !== 'ACCEPTED') {
        const po = res.data.preOnboarding;
        setPreOnboardingForm(prev => ({
          ...prev,
          cccd: po.cccd || '',
          gender: po.gender || 'MALE',
          dateOfBirth: po.dateOfBirth ? po.dateOfBirth.split('T')[0] : '',
          address: po.address || '',
          nationality: po.nationality || 'Việt Nam',
          maritalStatus: po.maritalStatus || 'SINGLE',
          taxCode: po.taxCode || '',
          bankName: po.bankName || 'Vietcombank',
          bankAccount: po.bankAccount || '',
          socialInsurance: po.socialInsurance || '',
          healthInsurance: po.healthInsurance || '',
          emergencyContactName: po.emergencyContactName || '',
          emergencyContactPhone: po.emergencyContactPhone || '',
          emergencyContactRelation: po.emergencyContactRelation || 'Bố/Mẹ'
        }));
      }
    } catch (err) {
      console.error('Fetch magic response error:', err);
      const msg = err.response?.data?.error || 'Liên kết phản hồi đã hết hạn hoặc không hợp lệ.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMagicData();
  }, [token]);

  // Tính thời gian còn lại & nhãn SLA chính xác theo loại thư (Phỏng vấn: 24h | Offer: theo expiresAt)
  const { remainingTimeStr, slaLabel } = useMemo(() => {
    const targetExpiresAt = data?.interview?.expiresAt || data?.offer?.expiresAt;
    if (!targetExpiresAt) return { remainingTimeStr: null, slaLabel: '' };

    const expiresMs = new Date(targetExpiresAt).getTime();
    const diff = expiresMs - Date.now();

    let label = 'SLA: 24 Giờ';
    if (data?.type === 'OFFER') {
      const createdMs = data?.offer?.createdAt ? new Date(data.offer.createdAt).getTime() : NaN;
      if (!isNaN(createdMs) && expiresMs > createdMs) {
        const totalHours = Math.max(1, Math.round((expiresMs - createdMs) / (1000 * 60 * 60)));
        label = totalHours % 24 === 0 ? `SLA: ${totalHours / 24} Ngày` : `SLA: ${totalHours} Giờ`;
      } else {
        label = 'SLA: 3 Ngày';
      }
    }

    if (diff <= 0) return { remainingTimeStr: 'Đã hết hạn', slaLabel: label };

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return { remainingTimeStr: `${hours} giờ ${minutes} phút`, slaLabel: label };
  }, [data]);

  // Format ngày giờ hiển thị
  const formatDateTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  const formatDateOnly = (dateStr) => {
    if (!dateStr) return '';
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  // 1. Phản hồi Lịch phỏng vấn: XÁC NHẬN
  const handleConfirmInterview = async () => {
    setInterviewSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`, {
        action: 'CONFIRM',
        candidateNotes: interviewNotes || 'Ứng viên xác nhận tham gia đúng giờ qua email'
      });
      toast.success(res.data.message || 'Xác nhận tham gia thành công!');
      setSuccessMsg(res.data.message || 'Xác nhận tham gia thành công!');
      fetchMagicData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Có lỗi xảy ra khi xác nhận.');
    } finally {
      setInterviewSubmitting(false);
    }
  };

  // 2. Phản hồi Lịch phỏng vấn: ĐỔI LỊCH
  const handleSubmitReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleData.proposedDate) {
      return toast.error('Vui lòng chọn ngày mong muốn dời lịch.');
    }

    setInterviewSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`, {
        action: 'RESCHEDULE',
        reason: rescheduleData.reason,
        proposedDate: rescheduleData.proposedDate,
        proposedTimeSlot: rescheduleData.proposedTimeSlot,
        candidateNotes: rescheduleData.notes
      });
      toast.success(res.data.message || 'Đã gửi đề xuất dời lịch đến HR!');
      setSuccessMsg(res.data.message || 'Đã gửi đề xuất dời lịch thành công!');
      setShowReschedule(false);
      fetchMagicData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi gửi đề xuất.');
    } finally {
      setInterviewSubmitting(false);
    }
  };

  // 3. Phản hồi Lịch phỏng vấn: TỪ CHỐI
  const handleSubmitDecline = async (e) => {
    e.preventDefault();
    setInterviewSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`, {
        action: 'DECLINE',
        reason: declineReason,
        candidateNotes: interviewNotes
      });
      toast.success(res.data.message || 'Đã ghi nhận phản hồi từ chối.');
      setSuccessMsg(res.data.message || 'Đã ghi nhận phản hồi từ chối lịch phỏng vấn.');
      setShowDecline(false);
      fetchMagicData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi từ chối lịch phỏng vấn.');
    } finally {
      setInterviewSubmitting(false);
    }
  };

  // 4. Phản hồi Offer: ĐỒNG Ý & NỘP HỒ SƠ PRE-ONBOARDING
  const handleSubmitAcceptOffer = async (e) => {
    e.preventDefault();

    const cleanCccd = String(preOnboardingForm.cccd || '').trim();
    if (!/^\d{9}(\d{3})?$/.test(cleanCccd)) {
      return toast.error('Số CMND/CCCD không hợp lệ. Vui lòng nhập chính xác 9 hoặc 12 chữ số.');
    }

    if (!preOnboardingForm.dateOfBirth || !preOnboardingForm.address?.trim()) {
      return toast.error('Vui lòng điền ngày sinh và địa chỉ thường trú.');
    }

    if (!preOnboardingForm.bankName?.trim() || !preOnboardingForm.bankAccount?.trim()) {
      return toast.error('Vui lòng điền tên ngân hàng và số tài khoản chính chủ để nhận lương.');
    }

    if (!preOnboardingForm.emergencyContactName?.trim() || !preOnboardingForm.emergencyContactPhone?.trim()) {
      return toast.error('Vui lòng điền thông tin người liên hệ khẩn cấp.');
    }

    if (!preOnboardingForm.dataConsent) {
      return toast.error('Vui lòng xác nhận đồng ý xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP.');
    }

    setOfferSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`, {
        action: 'ACCEPT',
        ...preOnboardingForm
      });
      toast.success(res.data.message || 'Chúc mừng bạn đã đồng ý nhận việc!');
      setSuccessMsg(res.data.message || 'Chúc mừng bạn đã đồng ý Offer và hoàn tất hồ sơ tiếp nhận!');
      fetchMagicData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi chấp nhận Offer.');
    } finally {
      setOfferSubmitting(false);
    }
  };

  // 5. Phản hồi Offer: TỪ CHỐI
  const handleSubmitRejectOffer = async (e) => {
    e.preventDefault();
    const finalReason = `Lý do: ${offerRejectReason}. Lời nhắn: ${offerRejectNotes}`.trim();
    setOfferSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/candidate-auth/magic-respond/${token}`, {
        action: 'REJECT',
        declineReason: finalReason
      });
      toast.success(res.data.message || 'Đã ghi nhận phản hồi từ chối Offer.');
      setSuccessMsg(res.data.message || 'Bạn đã từ chối Thư mời nhận việc này.');
      setShowOfferReject(false);
      fetchMagicData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Lỗi khi từ chối Offer.');
    } finally {
      setOfferSubmitting(false);
    }
  };

  // Loading View
  if (loading) {
    return (
      <div className="cmr-center-screen">
        <div className="cmr-spinner" />
        <p className="cmr-loading-title">Đang tải thông tin phản hồi từ hệ thống LLA...</p>
        <p className="cmr-loading-sub">Xác thực mã bảo mật một chạm (One-click token)</p>
      </div>
    );
  }

  // Error / Expired View
  if (errorMsg) {
    return (
      <div className="cmr-center-screen">
        <div className="cmr-error-card">
          <div className="cmr-error-icon">
            <XCircle size={34} />
          </div>
          <h2 className="cmr-error-title">Liên kết không khả dụng</h2>
          <p className="cmr-error-desc">{errorMsg}</p>
          <div className="cmr-error-actions">
            <Link to="/" className="cmr-btn cmr-btn--primary cmr-btn--full">
              Về Trang chủ Tuyển dụng
            </Link>
            <Link to="/candidate/login" className="cmr-btn cmr-btn--outline cmr-btn--full">
              Đăng nhập Cổng Ứng viên LLA
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { type, expired, interview, offer, candidate } = data || {};
  const isAwaitingResponse =
    (type === 'INTERVIEW' && interview?.status === 'PENDING_CONFIRMATION') ||
    (type === 'OFFER' && offer?.status === 'PENDING');
  const isExpiredState = Boolean(expired || (isAwaitingResponse && remainingTimeStr === 'Đã hết hạn'));
  const showSlaBanner = Boolean(remainingTimeStr && (isAwaitingResponse || isExpiredState));

  return (
    <div className="cmr-page">
      <div className="cmr-container">
        {/* Top Header Card */}
        <div className="cmr-card cmr-topbar">
          <div className="cmr-brand">
            <BrandLogo size={44} />
            <div>
              <h1 className="cmr-brand-name">CÔNG TY TNHH LLA</h1>
              <p className="cmr-brand-sub">Hệ thống Phản hồi Tuyển dụng Trực tuyến (One-Click Response)</p>
            </div>
          </div>

          <div className="cmr-nav-links">
            <Link to="/" className="cmr-nav-link">
              <ExternalLink size={14} /> Trang tin Tuyển dụng
            </Link>
            <span className="cmr-nav-divider">|</span>
            <Link to="/candidate/login" className="cmr-nav-link cmr-nav-link--primary">
              Đăng nhập Cổng hồ sơ
            </Link>
          </div>
        </div>

        {/* Success Alert Banner */}
        {successMsg && (
          <div className="cmr-banner cmr-banner--success">
            <div className="cmr-banner-left">
              <CheckCircle2 size={18} style={{ color: '#059669', flexShrink: 0 }} />
              <span>{successMsg}</span>
            </div>
          </div>
        )}

        {/* SLA / Expiration Banner */}
        {showSlaBanner && (
          <div className={`cmr-banner ${isExpiredState ? 'cmr-banner--danger' : 'cmr-banner--warning'}`}>
            <div className="cmr-banner-left">
              <Clock size={18} style={{ color: isExpiredState ? '#dc2626' : '#d97706', flexShrink: 0 }} />
              <span>
                {isExpiredState
                  ? 'Liên kết này đã quá thời hạn phản hồi.'
                  : 'Thời hạn phản hồi tự động còn lại: '}
                {!isExpiredState && <strong>{remainingTimeStr}</strong>}
              </span>
            </div>
            <span className="cmr-sla-pill">{slaLabel}</span>
          </div>
        )}

        {/* Candidate Info Overview */}
        <div className="cmr-card cmr-candidate-card">
          <div className="cmr-candidate-head">
            <div>
              <span className="cmr-kicker">Ứng viên nhận thư</span>
              <h2 className="cmr-candidate-name">{candidate?.name}</h2>
            </div>
            <div className="cmr-candidate-role">
              <span className="cmr-role-label">Vị trí ứng tuyển</span>
              <p className="cmr-role-value">{candidate?.jobTitle}</p>
            </div>
          </div>

          <div className="cmr-info-chips">
            <div className="cmr-info-chip">
              <Mail size={15} style={{ color: '#2563eb', flexShrink: 0 }} />
              <span title={candidate?.email}>{candidate?.email}</span>
            </div>
            <div className="cmr-info-chip">
              <Phone size={15} style={{ color: '#059669', flexShrink: 0 }} />
              <span>{candidate?.phone || 'Chưa cập nhật'}</span>
            </div>
            <div className="cmr-info-chip">
              <Building2 size={15} style={{ color: '#7c3aed', flexShrink: 0 }} />
              <span title={candidate?.department}>{candidate?.department || 'Công ty TNHH LLA'}</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CASE 1: THƯ MỜI PHỎNG VẤN (INTERVIEW RESPONSE) */}
        {/* ========================================================================= */}
        {type === 'INTERVIEW' && interview && (
          <div className="cmr-card cmr-hero-card">
            <div className="cmr-hero cmr-hero--interview">
              <div className="cmr-hero-meta">
                <span className="cmr-hero-badge">
                  <Calendar size={14} /> {interview.roundName || 'Vòng phỏng vấn'}
                </span>
                <span className="cmr-hero-code">Mã lịch hẹn: #{interview.id?.slice(0, 8)}</span>
              </div>
              <h3 className="cmr-hero-title">Thư Mời Tham Dự Phỏng Vấn</h3>
              <p className="cmr-hero-sub">
                Kính mời bạn xác nhận tham dự buổi phỏng vấn trực tiếp hoặc đề xuất đổi lịch phù hợp.
              </p>
            </div>

            <div className="cmr-body">
              {/* Chi tiết lịch hẹn */}
              <div className="cmr-grid-2">
                <div className="cmr-detail-box cmr-detail-box--blue">
                  <div className="cmr-detail-label cmr-detail-label--blue">
                    <Clock size={15} /> Thời gian phỏng vấn
                  </div>
                  <div className="cmr-detail-value">
                    {formatDateTime(interview.scheduledAt)}
                  </div>
                </div>

                <div className="cmr-detail-box cmr-detail-box--emerald">
                  <div className="cmr-detail-label cmr-detail-label--emerald">
                    <MapPin size={15} /> Địa điểm / Hình thức
                  </div>
                  <div className="cmr-detail-value">
                    {interview.location || 'Trực tuyến (Google Meet / Zoom)'}
                  </div>
                </div>
              </div>

              {/* TRẠNG THÁI HIỆN TẠI NẾU ĐÃ PHẢN HỒI HOẶC BỊ HỦY */}
              {interview.status === 'CONFIRMED' && (
                <div className="cmr-status-box cmr-status-box--success">
                  <CheckCircle2 size={22} style={{ color: '#059669', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Bạn đã xác nhận tham gia phỏng vấn</h4>
                    <p className="cmr-status-text">
                      {interview.candidateResponse || 'Ứng viên đã xác nhận tham gia đúng giờ.'}
                    </p>
                    <p className="cmr-status-time">
                      Đã ghi nhận lúc: {formatDateTime(interview.respondedAt)}
                    </p>
                  </div>
                </div>
              )}

              {interview.status === 'COMPLETED' && (
                <div className="cmr-status-box cmr-status-box--success">
                  <CheckCircle2 size={22} style={{ color: '#059669', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Buổi phỏng vấn đã hoàn thành</h4>
                    <p className="cmr-status-text">
                      {interview.candidateResponse || 'Cảm ơn bạn đã tham dự buổi phỏng vấn. Bộ phận Tuyển dụng sẽ thông báo kết quả tới bạn trong thời gian sớm nhất.'}
                    </p>
                    {interview.respondedAt && (
                      <p className="cmr-status-time">
                        Đã ghi nhận lúc: {formatDateTime(interview.respondedAt)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {interview.status === 'DECLINED' && (
                <div className="cmr-status-box cmr-status-box--warning">
                  <AlertTriangle size={22} style={{ color: '#d97706', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Bạn đã gửi phản hồi đổi lịch / báo bận</h4>
                    <p className="cmr-status-text">
                      {interview.candidateResponse || 'Ứng viên báo bận / xin đổi lịch.'}
                    </p>
                    <p className="cmr-status-time">
                      Đã ghi nhận lúc: {formatDateTime(interview.respondedAt)}
                    </p>
                  </div>
                </div>
              )}

              {interview.status === 'CANCELLED' && (
                <div className="cmr-status-box cmr-status-box--danger">
                  <XCircle size={22} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Lịch hẹn đã bị hủy</h4>
                    <p className="cmr-status-text">
                      {interview.candidateResponse || 'Lịch phỏng vấn này đã bị hủy hoặc quá hạn 24 giờ phản hồi.'}
                    </p>
                  </div>
                </div>
              )}

              {/* NẾU ĐANG CHỜ PHẢN HỒI (PENDING_CONFIRMATION) */}
              {interview.status === 'PENDING_CONFIRMATION' && !expired && (
                <div className="cmr-form-stack">
                  <div className="cmr-note-box">
                    <label className="cmr-label--upper">
                      Lời nhắn gửi Bộ phận Tuyển dụng (Tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={interviewNotes}
                      onChange={(e) => setInterviewNotes(e.target.value)}
                      placeholder="VD: Em xin phép tham gia đúng giờ và đã chuẩn bị đầy đủ thiết bị..."
                      className="cmr-input"
                    />
                  </div>

                  {/* Nút hành động */}
                  <div className="cmr-grid-3">
                    <button
                      type="button"
                      disabled={interviewSubmitting}
                      onClick={handleConfirmInterview}
                      className="cmr-btn cmr-btn--emerald"
                    >
                      <CheckCircle2 size={17} />
                      {interviewSubmitting ? 'Đang lưu...' : 'Xác nhận tham gia'}
                    </button>

                    <button
                      type="button"
                      disabled={interviewSubmitting}
                      onClick={() => {
                        setShowDecline(false);
                        setShowReschedule(true);
                      }}
                      className="cmr-btn cmr-btn--primary"
                    >
                      <Calendar size={17} /> Đề xuất dời lịch
                    </button>

                    <button
                      type="button"
                      disabled={interviewSubmitting}
                      onClick={() => {
                        setShowReschedule(false);
                        setShowDecline(true);
                      }}
                      className="cmr-btn cmr-btn--outline-danger"
                    >
                      <XCircle size={17} /> Từ chối
                    </button>
                  </div>
                </div>
              )}

              {/* Form Đề xuất dời lịch */}
              {showReschedule && (
                <div className="cmr-subpanel cmr-subpanel--blue">
                  <h4 className="cmr-subpanel-title cmr-subpanel-title--blue">
                    <Calendar size={18} style={{ color: '#2563eb' }} /> Đề xuất thời gian phỏng vấn mới
                  </h4>
                  <form onSubmit={handleSubmitReschedule} className="cmr-form-stack">
                    <div className="cmr-grid-2">
                      <div className="cmr-field">
                        <label className="cmr-label">
                          Ngày bạn mong muốn <span className="cmr-required">*</span>
                        </label>
                        <DateInput
                          className="cmr-input"
                          value={rescheduleData.proposedDate}
                          min={new Date().toLocaleDateString('en-CA')}
                          onChange={(e) => setRescheduleData(prev => ({ ...prev, proposedDate: e?.target ? e.target.value : e }))}
                          required
                        />
                      </div>
                      <div className="cmr-field">
                        <label className="cmr-label">Khung giờ thuận tiện</label>
                        <select
                          value={rescheduleData.proposedTimeSlot}
                          onChange={(e) => setRescheduleData(prev => ({ ...prev, proposedTimeSlot: e.target.value }))}
                          className="cmr-select"
                        >
                          <option value="MORNING">Buổi sáng (09:00 - 11:30)</option>
                          <option value="AFTERNOON">Buổi chiều (14:00 - 17:30)</option>
                          <option value="AFTER_HOURS">Sau giờ hành chính (Sau 17:30)</option>
                          <option value="ANY">Linh hoạt theo lịch sắp xếp của HR</option>
                        </select>
                      </div>
                    </div>

                    <div className="cmr-field">
                      <label className="cmr-label">Lý do xin đổi lịch</label>
                      <select
                        value={rescheduleData.reason}
                        onChange={(e) => setRescheduleData(prev => ({ ...prev, reason: e.target.value }))}
                        className="cmr-select"
                      >
                        <option value="Trùng lịch làm việc / công tác đột xuất">Trùng lịch làm việc / công tác đột xuất</option>
                        <option value="Có bài thi / lịch học tại trường">Có bài thi / lịch học tại trường</option>
                        <option value="Vấn đề sức khỏe cá nhân">Vấn đề sức khỏe cá nhân</option>
                        <option value="Lý do cá nhân khác">Lý do cá nhân khác</option>
                      </select>
                    </div>

                    <div className="cmr-field">
                      <label className="cmr-label">Lời nhắn gửi HR</label>
                      <textarea
                        rows={2}
                        value={rescheduleData.notes}
                        onChange={(e) => setRescheduleData(prev => ({ ...prev, notes: e.target.value }))}
                        placeholder="Em xin phép được dời lịch và rất mong được Quý công ty hỗ trợ sắp xếp..."
                        className="cmr-textarea"
                      />
                    </div>

                    <div className="cmr-btn-row-end">
                      <button
                        type="button"
                        onClick={() => setShowReschedule(false)}
                        className="cmr-btn cmr-btn--outline cmr-btn--sm"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={interviewSubmitting}
                        className="cmr-btn cmr-btn--primary cmr-btn--sm"
                      >
                        {interviewSubmitting ? 'Đang gửi...' : 'Gửi Đề Xuất Dời Lịch'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Form Từ chối phỏng vấn */}
              {showDecline && (
                <div className="cmr-subpanel cmr-subpanel--danger">
                  <h4 className="cmr-subpanel-title cmr-subpanel-title--danger">
                    <XCircle size={18} style={{ color: '#dc2626' }} /> Xác nhận từ chối buổi phỏng vấn
                  </h4>
                  <form onSubmit={handleSubmitDecline} className="cmr-form-stack">
                    <div className="cmr-field">
                      <label className="cmr-label">Lý do từ chối</label>
                      <select
                        value={declineReason}
                        onChange={(e) => setDeclineReason(e.target.value)}
                        className="cmr-select"
                      >
                        <option value="Đã nhận được offer phù hợp từ công ty khác">Đã nhận được offer phù hợp từ công ty khác</option>
                        <option value="Định hướng công việc thay đổi">Định hướng công việc thay đổi</option>
                        <option value="Không còn nhu cầu tìm việc ở thời điểm hiện tại">Không còn nhu cầu tìm việc ở thời điểm hiện tại</option>
                        <option value="Lý do cá nhân khác">Lý do cá nhân khác</option>
                      </select>
                    </div>

                    <div className="cmr-btn-row-end">
                      <button
                        type="button"
                        onClick={() => setShowDecline(false)}
                        className="cmr-btn cmr-btn--outline cmr-btn--sm"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={interviewSubmitting}
                        className="cmr-btn cmr-btn--danger cmr-btn--sm"
                      >
                        {interviewSubmitting ? 'Đang gửi...' : 'Xác Nhận Từ Chối'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* CASE 2: THƯ MỜI NHẬN VIỆC (JOB OFFER & PRE-ONBOARDING) */}
        {/* ========================================================================= */}
        {type === 'OFFER' && offer && (
          <div className="cmr-card cmr-hero-card cmr-hero--offer-scope">
            <div className="cmr-hero cmr-hero--offer">
              <div className="cmr-hero-meta">
                <span className="cmr-hero-badge">
                  <Sparkles size={14} /> Thư Mời Nhận Việc (Job Offer Letter)
                </span>
                <span className="cmr-hero-code">Mã Offer: #{offer.id?.slice(0, 8)}</span>
              </div>
              <h3 className="cmr-hero-title">Chào mừng bạn gia nhập LLA!</h3>
              <p className="cmr-hero-sub">
                Chúng tôi rất vui mừng kính gửi đến bạn thư mời nhận việc với các chế độ đãi ngộ bên dưới.
              </p>
            </div>

            <div className="cmr-body">
              {/* Chi tiết Offer */}
              <div className="cmr-offer-summary">
                <div className="cmr-offer-pos-row">
                  <span className="cmr-offer-pos-label">Vị trí đảm nhận</span>
                  <span className="cmr-offer-pos-value">{candidate?.jobTitle}</span>
                </div>

                <div className="cmr-grid-2">
                  <div>
                    <span className="cmr-offer-metric-label">Mức lương chính thức</span>
                    <p className="cmr-offer-salary-main">
                      {new Intl.NumberFormat('vi-VN').format(offer.baseSalary)} VNĐ/tháng
                    </p>
                  </div>
                  <div>
                    <span className="cmr-offer-metric-label">Mức lương thử việc ({offer.probationRate}%)</span>
                    <p className="cmr-offer-salary-prob">
                      {new Intl.NumberFormat('vi-VN').format(Math.round((offer.baseSalary * offer.probationRate) / 100))} VNĐ/tháng
                    </p>
                  </div>
                  <div>
                    <span className="cmr-offer-metric-label">Loại hợp đồng</span>
                    <p className="cmr-offer-metric-value">
                      {{
                        INTERNSHIP: 'Hợp đồng Thực tập sinh',
                        PROBATION: 'Hợp đồng Thử việc',
                        OFFICIAL_1Y: 'Hợp đồng Xác định thời hạn (1 năm)',
                        INDEFINITE: 'Hợp đồng Không xác định thời hạn'
                      }[offer.contractType] || offer.contractType || 'Hợp đồng Thử việc'}
                    </p>
                  </div>
                  <div>
                    <span className="cmr-offer-metric-label">Ngày dự kiến nhận việc</span>
                    <p className="cmr-offer-metric-value">{formatDateOnly(offer.startDate)}</p>
                  </div>
                </div>

                {offer.notes && (
                  <div className="cmr-offer-notes">
                    <strong style={{ color: '#065f46' }}>Ghi chú từ HR: </strong>
                    <em>{offer.notes}</em>
                  </div>
                )}
              </div>

              {/* TRẠNG THÁI HIỆN TẠI CỦA OFFER */}
              {offer.status === 'ACCEPTED' && (
                <div className="cmr-status-box cmr-status-box--success">
                  <CheckCircle2 size={22} style={{ color: '#059669', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Bạn đã đồng ý nhận việc thành công!</h4>
                    <p className="cmr-status-text">
                      Hồ sơ tiếp nhận (Pre-onboarding) của bạn đã được chuyển tới Phòng Nhân sự. Chúng tôi sẽ đón tiếp và bàn giao trang thiết bị vào ngày nhận việc ({formatDateOnly(offer.startDate)}).
                    </p>
                    <p className="cmr-status-time">
                      Đã xác nhận lúc: {formatDateTime(offer.respondedAt)}
                    </p>
                  </div>
                </div>
              )}

              {offer.status === 'REJECTED' && (
                <div className="cmr-status-box cmr-status-box--danger">
                  <XCircle size={22} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <h4 className="cmr-status-title">Thư mời nhận việc đã bị từ chối</h4>
                    <p className="cmr-status-text">
                      {offer.declineReason || 'Ứng viên đã từ chối Offer này.'}
                    </p>
                  </div>
                </div>
              )}

              {/* FORM XÁC NHẬN ĐỒNG Ý & ĐIỀN HỒ SƠ TIẾP NHẬN (PRE-ONBOARDING) */}
              {offer.status === 'PENDING' && !expired && (
                <div className="cmr-section-divider">
                  <div className="cmr-section-header">
                    <div>
                      <h4 className="cmr-section-title">
                        <HeartHandshake size={20} style={{ color: '#059669' }} />
                        Hoàn tất Hồ sơ Tiếp nhận Nhân sự mới
                      </h4>
                      <p className="cmr-section-sub">
                        Vui lòng cung cấp CCCD và số tài khoản chính chủ để HR hoàn tất thủ tục hợp đồng và chi trả lương.
                      </p>
                    </div>

                    {/* Step Indicator */}
                    <div className="cmr-stepper" aria-label={`Bước ${offerStep} trên 2`}>
                      <span className={`cmr-step-dot ${offerStep === 1 ? 'cmr-step-dot--active' : 'cmr-step-dot--done'}`}>1</span>
                      <span className="cmr-step-line" />
                      <span className={`cmr-step-dot ${offerStep === 2 ? 'cmr-step-dot--active' : ''}`}>2</span>
                    </div>
                  </div>

                  <form onSubmit={handleSubmitAcceptOffer} className="cmr-form-stack">
                    {/* BƯỚC 1: THÔNG TIN NHÂN THÂN */}
                    {offerStep === 1 && (
                      <div className="cmr-form-stack animate-fade-in">
                        <div className="cmr-step-banner">
                          <ShieldCheck size={18} style={{ color: '#059669', flexShrink: 0 }} />
                          <span>Bước 1/2: Thông tin định danh &amp; Căn cước công dân gắn chip (Bảo mật tuyệt đối).</span>
                        </div>

                        <div className="cmr-grid-2">
                          <div className="cmr-field">
                            <label className="cmr-label">
                              Số CMND / CCCD (9 hoặc 12 chữ số) <span className="cmr-required">*</span>
                            </label>
                            <input
                              type="text"
                              maxLength={12}
                              required
                              value={preOnboardingForm.cccd}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, cccd: e.target.value.replace(/\D/g, '') }))}
                              placeholder="00120400xxxx"
                              className="cmr-input cmr-input--mono"
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">
                              Ngày sinh <span className="cmr-required">*</span>
                            </label>
                            <DateInput
                              className="cmr-input"
                              value={preOnboardingForm.dateOfBirth}
                              max={new Date().toLocaleDateString('en-CA')}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, dateOfBirth: e?.target ? e.target.value : e }))}
                              required
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">Giới tính</label>
                            <select
                              value={preOnboardingForm.gender}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, gender: e.target.value }))}
                              className="cmr-select"
                            >
                              <option value="MALE">Nam</option>
                              <option value="FEMALE">Nữ</option>
                              <option value="OTHER">Khác</option>
                            </select>
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">Tình trạng hôn nhân</label>
                            <select
                              value={preOnboardingForm.maritalStatus}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, maritalStatus: e.target.value }))}
                              className="cmr-select"
                            >
                              <option value="SINGLE">Độc thân</option>
                              <option value="MARRIED">Đã kết hôn</option>
                              <option value="DIVORCED">Ly hôn</option>
                            </select>
                          </div>
                        </div>

                        <div className="cmr-field">
                          <label className="cmr-label">
                            Địa chỉ thường trú / Nơi ở hiện tại <span className="cmr-required">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={preOnboardingForm.address}
                            onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, address: e.target.value }))}
                            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
                            className="cmr-input"
                          />
                        </div>

                        <div className="cmr-form-footer">
                          <button
                            type="button"
                            onClick={() => setShowOfferReject(true)}
                            className="cmr-btn cmr-btn--ghost-danger"
                          >
                            Từ chối Thư mời nhận việc
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const cleanCccd = String(preOnboardingForm.cccd || '').trim();
                              if (!/^\d{9}(\d{3})?$/.test(cleanCccd)) {
                                return toast.error('Số CMND/CCCD phải có đúng 9 hoặc 12 chữ số.');
                              }
                              if (!preOnboardingForm.dateOfBirth || !preOnboardingForm.address?.trim()) {
                                return toast.error('Vui lòng điền ngày sinh và địa chỉ.');
                              }
                              setOfferStep(2);
                            }}
                            className="cmr-btn cmr-btn--emerald"
                          >
                            Tiếp theo: Ngân hàng &amp; Liên hệ khẩn cấp <ArrowRight size={16} />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* BƯỚC 2: TÀI KHOẢN NGÂN HÀNG & LIÊN HỆ KHẨN CẤP */}
                    {offerStep === 2 && (
                      <div className="cmr-form-stack animate-fade-in">
                        <div className="cmr-step-banner">
                          <CreditCard size={18} style={{ color: '#2563eb', flexShrink: 0 }} />
                          <span>Bước 2/2: Thông tin nhận lương &amp; Liên hệ người thân trong trường hợp khẩn cấp.</span>
                        </div>

                        <div className="cmr-grid-2">
                          <div className="cmr-field">
                            <label className="cmr-label">
                              Tên Ngân Hàng <span className="cmr-required">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={preOnboardingForm.bankName}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, bankName: e.target.value }))}
                              placeholder="Vietcombank, MB Bank, Techcombank..."
                              className="cmr-input"
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">
                              Số Tài Khoản Chính Chủ <span className="cmr-required">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={preOnboardingForm.bankAccount}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, bankAccount: e.target.value }))}
                              placeholder="0123456789"
                              className="cmr-input cmr-input--mono"
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">
                              Người liên hệ khẩn cấp (Họ tên) <span className="cmr-required">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={preOnboardingForm.emergencyContactName}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, emergencyContactName: e.target.value }))}
                              placeholder="Nguyễn Văn A"
                              className="cmr-input"
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">
                              Số điện thoại người liên hệ <span className="cmr-required">*</span>
                            </label>
                            <input
                              type="tel"
                              required
                              value={preOnboardingForm.emergencyContactPhone}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, emergencyContactPhone: e.target.value }))}
                              placeholder="0987654321"
                              className="cmr-input"
                            />
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">Mối quan hệ</label>
                            <select
                              value={preOnboardingForm.emergencyContactRelation}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, emergencyContactRelation: e.target.value }))}
                              className="cmr-select"
                            >
                              <option value="Bố/Mẹ">Bố/Mẹ</option>
                              <option value="Vợ/Chồng">Vợ/Chồng</option>
                              <option value="Anh/Chị/Em">Anh/Chị/Em</option>
                              <option value="Người thân/Bạn bè">Người thân/Bạn bè</option>
                            </select>
                          </div>

                          <div className="cmr-field">
                            <label className="cmr-label">Mã số thuế cá nhân (Tùy chọn)</label>
                            <input
                              type="text"
                              value={preOnboardingForm.taxCode}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, taxCode: e.target.value }))}
                              placeholder="8012345678"
                              className="cmr-input cmr-input--mono"
                            />
                          </div>
                        </div>

                        <div className="cmr-consent-box">
                          <label className="cmr-consent-label">
                            <input
                              type="checkbox"
                              checked={Boolean(preOnboardingForm.dataConsent)}
                              onChange={(e) => setPreOnboardingForm(prev => ({ ...prev, dataConsent: e.target.checked }))}
                              required
                            />
                            <span>
                              <strong>Đồng ý xử lý dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP &amp; Luật 91/2025/QH15):</strong> Tôi đồng ý cho Công ty TNHH LLA thu thập và lưu trữ thông tin cá nhân (CMND/CCCD, tài khoản ngân hàng, MST, BHXH) phục vụ ký hợp đồng lao động và chi trả lương.
                            </span>
                          </label>
                        </div>

                        <div className="cmr-form-footer">
                          <button
                            type="button"
                            onClick={() => setOfferStep(1)}
                            className="cmr-btn cmr-btn--outline"
                          >
                            <ArrowLeft size={16} /> Quay lại Bước 1
                          </button>

                          <button
                            type="submit"
                            disabled={offerSubmitting}
                            className="cmr-btn cmr-btn--emerald cmr-btn--lg"
                          >
                            <CheckCircle2 size={18} />
                            {offerSubmitting ? 'Đang nộp hồ sơ...' : 'Đồng Ý Nhận Việc & Gửi Hồ Sơ'}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
              )}

              {/* Form Từ chối Offer */}
              {showOfferReject && (
                <div className="cmr-subpanel cmr-subpanel--danger">
                  <h4 className="cmr-subpanel-title cmr-subpanel-title--danger">
                    <XCircle size={18} style={{ color: '#dc2626' }} /> Xác nhận từ chối Thư mời nhận việc (Offer)
                  </h4>
                  <form onSubmit={handleSubmitRejectOffer} className="cmr-form-stack">
                    <div className="cmr-field">
                      <label className="cmr-label">Lý do từ chối</label>
                      <select
                        value={offerRejectReason}
                        onChange={(e) => setOfferRejectReason(e.target.value)}
                        className="cmr-select"
                      >
                        <option value="Đã nhận được lời mời làm việc phù hợp hơn">Đã nhận được lời mời làm việc phù hợp hơn</option>
                        <option value="Mức đãi ngộ chưa đạt kỳ vọng cá nhân">Mức đãi ngộ chưa đạt kỳ vọng cá nhân</option>
                        <option value="Khoảng cách địa lý / đi lại không thuận tiện">Khoảng cách địa lý / đi lại không thuận tiện</option>
                        <option value="Kế hoạch cá nhân thay đổi">Kế hoạch cá nhân thay đổi</option>
                      </select>
                    </div>

                    <div className="cmr-field">
                      <label className="cmr-label">Lời nhắn gửi Ban Tuyển dụng</label>
                      <textarea
                        rows={2}
                        value={offerRejectNotes}
                        onChange={(e) => setOfferRejectNotes(e.target.value)}
                        placeholder="Em chân thành cảm ơn cơ hội và thư mời của Quý công ty..."
                        className="cmr-textarea"
                      />
                    </div>

                    <div className="cmr-btn-row-end">
                      <button
                        type="button"
                        onClick={() => setShowOfferReject(false)}
                        className="cmr-btn cmr-btn--outline cmr-btn--sm"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={offerSubmitting}
                        className="cmr-btn cmr-btn--danger cmr-btn--sm"
                      >
                        {offerSubmitting ? 'Đang gửi...' : 'Xác Nhận Từ Chối Offer'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="cmr-footer">
          © 2026 Công ty TNHH LLA. Hệ thống Quản trị Nhân sự &amp; Tuyển dụng LLA HRM.
        </div>
      </div>
    </div>
  );
};
