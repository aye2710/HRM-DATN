import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Lock, User, LogIn, ArrowLeft, Eye, EyeOff, 
  Users, KeyRound
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { clearInternalAuthStorage } from '../../utils/securityUtils';

export const EmployeeLogin = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Trạng thái bắt buộc đổi mật khẩu lần đầu (First-time / Temporary password setup)
  const [step, setStep] = useState('LOGIN'); // 'LOGIN' | 'FORCE_CHANGE_PASSWORD'
  const [tempAuthData, setTempAuthData] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);

  // Kiểm tra phiên đăng nhập hiện tại
  const currentToken = localStorage.getItem('token');
  const currentRole = localStorage.getItem('role');
  const currentFullName = localStorage.getItem('fullName');

  useEffect(() => {
    document.title = "Cổng Nhân Sự | Đăng Nhập Cán Bộ Nhân Viên";
    return () => {
      document.title = "HRM Pro";
    };
  }, []);

  const handleLogoutCurrent = () => {
    delete axios.defaults.headers.common['Authorization'];
    clearInternalAuthStorage();
    toast.success('Đã đăng xuất tài khoản hiện tại.');
    window.location.reload();
  };

  const executeLogin = async (loginUser, loginPass) => {
    setLoading(true);
    setError('');

    try {
      const res = await axios.post('/api/auth/login', { 
        username: loginUser.trim(), 
        password: loginPass,
        portal: 'EMPLOYEE'
      });
      
      const { token, user, mustChangePassword } = res.data;

      if (user.role !== 'EMPLOYEE' || !user.employeeId) {
        setError('Chỉ tài khoản Nhân viên mới được phép đăng nhập vào Cổng Nhân sự.');
        toast.error('Sai cổng đăng nhập.');
        return;
      }

      // Nếu tài khoản được yêu cầu đổi mật khẩu lần đầu (hoặc vừa được reset mật khẩu tạm)
      if (mustChangePassword) {
        setTempAuthData({ token, user, username: user.username || loginUser.trim() });
        setStep('FORCE_CHANGE_PASSWORD');
        setError('');
        toast('Tài khoản yêu cầu thiết lập mật khẩu mới lần đầu.', { icon: '🔐' });
        return;
      }
      
      // Xóa sạch phiên cũ trước khi lưu phiên của nhân viên hiện tại (tách bạch từng nhân viên)
      delete axios.defaults.headers.common['Authorization'];
      clearInternalAuthStorage();

      localStorage.setItem('token', token);
      localStorage.setItem('role', user.role);
      localStorage.setItem('username', user.username || loginUser.trim());
      localStorage.setItem('fullName', user.fullName || loginUser.trim());
      localStorage.setItem('employeeCode', user.employeeCode || '');
      localStorage.setItem('employeeId', user.employeeId || '');
      localStorage.setItem('mustChangePassword', 'false');

      toast.success(`Chào mừng trở lại, ${user.fullName || loginUser.trim()}!`);
      navigate('/employee');
    } catch (err) {
      const msg = !err.response
        ? 'Không thể kết nối tới máy chủ (lỗi mạng, CORS hoặc server đang khởi động). Vui lòng thử lại sau giây lát.'
        : (err.response?.data?.error || 'Tài khoản hoặc mật khẩu không chính xác.');
      setError(msg);
      toast.error(!err.response ? 'Không thể kết nối máy chủ.' : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleForceChangePassword = async (e) => {
    e.preventDefault();
    const trimmedNew = newPassword.trim();
    if (!trimmedNew || trimmedNew.length < 6) {
      setError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }
    if (trimmedNew === '123456') {
      setError('Vui lòng không sử dụng lại mật khẩu mặc định (123456) để đảm bảo an toàn.');
      return;
    }
    if (trimmedNew !== confirmPassword.trim()) {
      setError('Mật khẩu xác nhận không khớp. Vui lòng nhập lại.');
      return;
    }

    setSubmittingPassword(true);
    setError('');

    try {
      const changeRes = await axios.post(
        '/api/auth/first-time-change-password',
        { newPassword: trimmedNew },
        { headers: { Authorization: `Bearer ${tempAuthData.token}` } }
      );

      const finalToken = changeRes.data?.token || tempAuthData.token;

      // Lưu phiên chính thức sau khi đổi mật khẩu thành công
      delete axios.defaults.headers.common['Authorization'];
      clearInternalAuthStorage();

      localStorage.setItem('token', finalToken);
      localStorage.setItem('role', tempAuthData.user.role);
      localStorage.setItem('username', tempAuthData.user.username || tempAuthData.username);
      localStorage.setItem('fullName', tempAuthData.user.fullName || tempAuthData.username);
      localStorage.setItem('employeeCode', tempAuthData.user.employeeCode || '');
      localStorage.setItem('employeeId', tempAuthData.user.employeeId || '');
      localStorage.setItem('mustChangePassword', 'false');

      toast.success('Thiết lập mật khẩu mới thành công! Chào mừng bạn gia nhập hệ thống.');
      navigate('/employee');
    } catch (err) {
      setError(err.response?.data?.error || 'Lỗi khi thiết lập mật khẩu mới.');
      toast.error('Không thể cập nhật mật khẩu.');
    } finally {
      setSubmittingPassword(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Vui lòng nhập đầy đủ tên tài khoản và mật khẩu.');
      return;
    }
    executeLogin(username, password);
  };

  return (
    <div className="resp-auth-wrap" style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2.5rem 1rem',
      backgroundColor: '#F8FAFC',
      backgroundImage: `
        radial-gradient(at 15% 15%, rgba(37, 99, 235, 0.08) 0px, transparent 50%),
        radial-gradient(at 85% 85%, rgba(99, 102, 241, 0.08) 0px, transparent 50%)
      `,
      fontFamily: 'Inter, sans-serif',
      position: 'relative'
    }}>
      
      {/* Khung Đăng Nhập Căn Giữa Hiện Đại */}
      <div className="resp-auth-card" style={{
        width: '100%',
        maxWidth: '460px',
        backgroundColor: '#FFFFFF',
        borderRadius: '20px',
        boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.1), 0 0 0 1px rgba(226, 232, 240, 0.8)',
        padding: '2.5rem 2.25rem',
        position: 'relative'
      }}>
        
        {/* Top Header Link */}
        <div className="resp-wrap" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button 
            type="button"
            onClick={() => navigate('/')}
            className="resp-touch-btn"
            style={{
              border: 'none',
              background: 'transparent',
              color: '#64748B',
              fontSize: '0.875rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: 0
            }}
          >
            <ArrowLeft size={16} /> Trang chủ Tuyển dụng
          </button>

          <span className="resp-shrink-0" style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#065F46',
            backgroundColor: '#ECFDF5',
            padding: '4px 10px',
            borderRadius: '9999px'
          }}>
            Cổng Nhân Sự LLA
          </span>
        </div>

        {step === 'FORCE_CHANGE_PASSWORD' ? (
          <div>
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ 
                width: 50, height: 50, 
                borderRadius: '0.75rem', 
                backgroundColor: '#EFF6FF', 
                color: '#2563EB', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '1.25rem',
                boxShadow: '0 4px 10px rgba(37, 99, 235, 0.15)'
              }}>
                <KeyRound size={26} />
              </div>
              <h1 className="resp-auth-title" style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0F172A', margin: '0 0 0.5rem 0', letterSpacing: '-0.02em' }}>
                Thiết Lập Mật Khẩu Mới
              </h1>
              <p style={{ margin: 0, color: '#64748B', fontSize: '0.875rem', lineHeight: 1.5 }}>
                Xin chào <strong>{tempAuthData?.user?.fullName || tempAuthData?.username}</strong> ({tempAuthData?.user?.employeeCode}). 
                Đây là lần đầu bạn đăng nhập hoặc mật khẩu tạm vừa được cấp lại. Để bảo mật tài khoản, bạn bắt buộc phải thiết lập mật khẩu mới.
              </p>
            </div>

            {error && (
              <div style={{ 
                padding: '0.85rem 1rem', 
                borderRadius: '0.5rem', 
                backgroundColor: '#FEF2F2', 
                border: '1px solid #FCA5A5', 
                color: '#DC2626', 
                fontSize: '0.875rem', 
                marginBottom: '1.25rem' 
              }}>
                {error}
              </div>
            )}

            <form onSubmit={handleForceChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: '#334155', marginBottom: '0.45rem' }}>
                  Mật khẩu mới *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..."
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={{
                      width: '100%',
                      height: '46px',
                      borderRadius: '0.5rem',
                      border: '1px solid #CBD5E1',
                      padding: '0 2.75rem 0 1rem',
                      fontSize: '0.9rem',
                      color: '#0F172A',
                      backgroundColor: '#F8FAFC',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="resp-icon-btn"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px'
                    }}
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8125rem', fontWeight: 600, color: '#334155', marginBottom: '0.45rem' }}>
                  Xác nhận lại mật khẩu mới *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    placeholder="Nhập lại chính xác mật khẩu mới..."
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{
                      width: '100%',
                      height: '46px',
                      borderRadius: '0.5rem',
                      border: '1px solid #CBD5E1',
                      padding: '0 2.75rem 0 1rem',
                      fontSize: '0.9rem',
                      color: '#0F172A',
                      backgroundColor: '#F8FAFC',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="resp-icon-btn"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px'
                    }}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div style={{
                backgroundColor: '#F8FAFC',
                borderRadius: '0.5rem',
                padding: '0.75rem 0.9rem',
                border: '1px solid #E2E8F0',
                fontSize: '0.78rem',
                color: '#64748B',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}>
                <div style={{ fontWeight: 600, color: '#334155', marginBottom: '2px' }}>Yêu cầu bảo mật:</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: newPassword.trim().length >= 6 ? '#059669' : '#64748B' }}>
                  <span style={{ fontSize: '10px' }}>●</span> Tối thiểu 6 ký tự
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: (newPassword && newPassword.trim() !== '123456') ? '#059669' : '#64748B' }}>
                  <span style={{ fontSize: '10px' }}>●</span> Không sử dụng lại mật khẩu mặc định (123456)
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: (newPassword && newPassword === confirmPassword) ? '#059669' : '#64748B' }}>
                  <span style={{ fontSize: '10px' }}>●</span> Hai mật khẩu phải trùng khớp
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingPassword}
                style={{
                  height: '46px',
                  borderRadius: '0.5rem',
                  border: 'none',
                  backgroundColor: '#2563EB',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  cursor: submittingPassword ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginTop: '0.5rem',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                  opacity: submittingPassword ? 0.7 : 1
                }}
              >
                <KeyRound size={18} />
                {submittingPassword ? 'Đang cập nhật mật khẩu...' : 'Xác nhận & Vào Cổng Nhân sự'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('LOGIN');
                  setTempAuthData(null);
                  setNewPassword('');
                  setConfirmPassword('');
                  setError('');
                }}
                className="resp-touch-btn"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748B',
                  fontSize: '0.825rem',
                  cursor: 'pointer',
                  textAlign: 'center',
                  textDecoration: 'underline',
                  padding: '6px 0'
                }}
              >
                Quay lại màn hình đăng nhập
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Header Tiêu Đề Form */}
            <div style={{ marginBottom: '1.75rem' }}>
              <div style={{ 
                width: 50, height: 50, 
                borderRadius: '0.75rem', 
                backgroundColor: '#ECFDF5', 
                color: '#059669', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                marginBottom: '1.25rem',
                boxShadow: '0 4px 10px rgba(5, 150, 105, 0.15)'
              }}>
                <Users size={26} />
              </div>
              <h1 className="resp-auth-title" style={{ fontSize: '1.85rem', fontWeight: 800, color: '#0F172A', margin: '0 0 0.5rem 0', letterSpacing: '-0.02em' }}>
                Đăng Nhập Cổng Nhân Sự
              </h1>
              <p style={{ margin: 0, color: '#64748B', fontSize: '0.925rem' }}>
                Dành cho Cán bộ & Nhân viên chính thức / thử việc tại LLA
              </p>
            </div>

            {/* Hộp Thông Báo Lỗi */}
            {error && (
              <div style={{ 
                padding: '0.85rem 1rem', 
                borderRadius: '0.5rem', 
                backgroundColor: '#FEF2F2', 
                border: '1px solid #FCA5A5', 
                color: '#DC2626', 
                fontSize: '0.875rem', 
                marginBottom: '1.25rem' 
              }}>
                {error}
              </div>
            )}

            {/* Hộp Thông Báo Phiên Đang Đăng Nhập */}
            {currentToken && (
              <div className="resp-wrap" style={{
                padding: '0.75rem 1rem',
                borderRadius: '0.5rem',
                backgroundColor: '#ECFDF5',
                border: '1px solid #A7F3D0',
                marginBottom: '1.25rem',
                fontSize: '0.8125rem',
                color: '#065F46',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem'
              }}>
                <div className="resp-minw-0 resp-break">
                  Đang có phiên: <strong>{currentFullName || 'Nhân viên'}</strong> ({currentRole})
                </div>
                <div className="resp-wrap" style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    onClick={() => navigate(currentRole === 'EMPLOYEE' ? '/employee' : '/internal')}
                    className="resp-touch-btn"
                    style={{
                      backgroundColor: '#059669',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Vào Cổng {currentRole}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogoutCurrent}
                    className="resp-touch-btn"
                    style={{
                      backgroundColor: '#EF4444',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 10px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Đăng xuất
                  </button>
                </div>
              </div>
            )}

            {/* Form Fields */}
            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Input Tài Khoản */}
              <div>
                <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '0.45rem' }}>
                  Mã nhân viên hoặc Tên tài khoản
                </label>
                <div style={{ position: 'relative', width: '100%' }}>
                  <div style={{ 
                    position: 'absolute', 
                    left: '14px', 
                    top: '50%', 
                    transform: 'translateY(-50%)', 
                    color: '#94A3B8',
                    display: 'flex',
                    alignItems: 'center',
                    pointerEvents: 'none'
                  }}>
                    <User size={18} />
                  </div>
                  <input 
                    type="text" 
                    required
                    style={{ 
                      width: '100%', 
                      height: '46px', 
                      borderRadius: '0.5rem', 
                      border: '1px solid #CBD5E1', 
                      padding: '0 1rem 0 2.6rem', 
                      fontSize: '0.9rem',
                      color: '#0F172A',
                      backgroundColor: '#F8FAFC',
                      outline: 'none',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Ví dụ: emp01 hoặc mã nhân viên..."
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#10B981';
                      e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.15)';
                      e.target.style.backgroundColor = '#FFFFFF';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#CBD5E1';
                      e.target.style.boxShadow = 'none';
                      e.target.style.backgroundColor = '#F8FAFC';
                    }}
                  />
                </div>
              </div>

              {/* Input Mật Khẩu */}
              <div>
                <div className="resp-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#334155' }}>
                    Mật khẩu
                  </label>
                  <span 
                    onClick={() => toast('Vui lòng liên hệ Phòng Hành chính - Nhân sự (HR) để được hỗ trợ đặt lại mật khẩu.', { icon: '🔑', duration: 4500 })}
                    className="resp-touch-btn"
                    style={{ fontSize: '0.78rem', color: '#059669', cursor: 'pointer', fontWeight: 500 }}
                  >
                    Quên mật khẩu?
                  </span>
                </div>
                <div style={{ position: 'relative', width: '100%' }}>
                  <div style={{ 
                    position: 'absolute', 
                    left: '14px', 
                    top: '50%', 
                    transform: 'translateY(-50%)', 
                    color: '#94A3B8',
                    display: 'flex',
                    alignItems: 'center',
                    pointerEvents: 'none'
                  }}>
                    <Lock size={18} />
                  </div>
                  <input 
                    type={showPassword ? "text" : "password"} 
                    required
                    style={{ 
                      width: '100%', 
                      height: '46px', 
                      borderRadius: '0.5rem', 
                      border: '1px solid #CBD5E1', 
                      padding: '0 2.75rem 0 2.6rem', 
                      fontSize: '0.9rem',
                      color: '#0F172A',
                      backgroundColor: '#F8FAFC',
                      outline: 'none',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Nhập mật khẩu..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#10B981';
                      e.target.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.15)';
                      e.target.style.backgroundColor = '#FFFFFF';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#CBD5E1';
                      e.target.style.boxShadow = 'none';
                      e.target.style.backgroundColor = '#F8FAFC';
                    }}
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="resp-icon-btn"
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px'
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {/* Nút Submit Đăng Nhập */}
              <button 
                type="submit" 
                disabled={loading}
                style={{ 
                  height: '46px', 
                  borderRadius: '0.5rem', 
                  backgroundColor: '#059669',
                  color: '#FFFFFF',
                  fontWeight: 600,
                  fontSize: '0.95rem',
                  border: 'none',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 4px 12px rgba(5, 150, 105, 0.25)',
                  transition: 'background-color 0.2s, transform 0.1s',
                  marginTop: '0.5rem'
                }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#047857'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#059669'}
              >
                {loading ? (
                  <>
                    <div className="animate-spin" style={{ width: 18, height: 18, border: '2px solid #FFF', borderTopColor: 'transparent', borderRadius: '50%' }} />
                    Đang xác thực thông tin...
                  </>
                ) : (
                  <>
                    <LogIn size={18} /> Đăng nhập Cổng Nhân sự
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {/* Footer bản quyền */}
        <div style={{
          marginTop: '2rem',
          paddingTop: '1rem',
          borderTop: '1px solid #E2E8F0',
          textAlign: 'center',
          fontSize: '0.75rem',
          color: '#94A3B8'
        }}>
          © 2026 LLA HR Enterprise • Cổng Thông Tin Nhân Viên
        </div>

      </div>

    </div>
  );
};
