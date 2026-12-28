import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  Menu, ChevronDown, ChevronRight, Shield, LogOut, User, X, KeyRound, Eye, EyeOff
} from 'lucide-react';
import { clearInternalAuthStorage } from '../utils/securityUtils';

const TopHeader = ({ portalName, onToggleSidebar }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isEmployeePortal = location.pathname.startsWith('/employee');
  const fullName = localStorage.getItem('fullName') || 'Quản trị viên';
  const username = localStorage.getItem('username') || (isEmployeePortal ? 'employee' : 'admin');
  const role = localStorage.getItem('role') || 'ADMIN';
  const initial = fullName.charAt(0).toUpperCase();

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [changePwdForm, setChangePwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPwdState, setShowPwdState] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [changePwdLoading, setChangePwdLoading] = useState(false);
  const [changePwdError, setChangePwdError] = useState('');
  const menuRef = useRef(null);

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setChangePwdError('');

    if (!changePwdForm.currentPassword || !changePwdForm.newPassword) {
      setChangePwdError('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.');
      return;
    }

    if (changePwdForm.newPassword.length < 6) {
      setChangePwdError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
      return;
    }

    if (changePwdForm.newPassword !== changePwdForm.confirmPassword) {
      setChangePwdError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setChangePwdLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        '/api/auth/change-password',
        {
          currentPassword: changePwdForm.currentPassword,
          newPassword: changePwdForm.newPassword
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.token) {
        delete axios.defaults.headers.common['Authorization'];
        localStorage.setItem('token', res.data.token);
      }
      toast.success(res.data?.message || 'Đổi mật khẩu thành công!');
      setChangePasswordModalOpen(false);
      setChangePwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setChangePwdError(err.response?.data?.error || 'Lỗi khi đổi mật khẩu.');
    } finally {
      setChangePwdLoading(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = (e) => {
    e.preventDefault();
    const currentRole = localStorage.getItem('role');
    delete axios.defaults.headers.common['Authorization'];
    clearInternalAuthStorage();
    if (currentRole === 'EMPLOYEE') {
      navigate('/employee/login');
    } else {
      navigate('/admin');
    }
  };

  return (
    <div className="top-header" style={{ padding: '0 2rem' }}>
      <div className="flex items-center gap-4">
        <button
          onClick={onToggleSidebar}
          title="Thu gọn / Mở rộng menu"
          className="btn btn-outline"
          style={{ padding: '0.25rem 0.5rem', border: 'none', background: 'transparent', cursor: 'pointer' }}
        >
          <Menu size={20} color="var(--text-main)" />
        </button>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{portalName}</h2>
      </div>
      <div className="flex items-center gap-6" ref={menuRef} style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="flex items-center gap-3"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: '0.5rem' }}
        >
          <div className="avatar" style={{ width: 32, height: 32, fontSize: '0.9rem' }}>{initial}</div>
          <div className="flex-col" style={{ textAlign: 'left' }}>
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>{fullName}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{role}</span>
          </div>
          <ChevronDown size={16} color="var(--text-muted)" />
        </button>

        {menuOpen && (
          <div
            style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: 0,
              width: 240,
              backgroundColor: '#ffffff',
              borderRadius: '0.75rem',
              boxShadow: '0 10px 25px -5px rgba(0,0,0,0.12), 0 4px 10px -2px rgba(0,0,0,0.06)',
              border: '1px solid #e2e8f0',
              zIndex: 50,
              overflow: 'hidden'
            }}
          >
            <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid #f1f5f9', backgroundColor: '#f8fafc' }}>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#0f172a' }}>{fullName}</div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 2 }}>Vai trò: {role}</div>
            </div>
            <div style={{ padding: '0.4rem' }}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAccountModalOpen(true);
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: '#334155',
                  background: 'transparent',
                  border: 'none',
                  borderRadius: '0.5rem',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <User size={16} /> Thông tin tài khoản
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setChangePasswordModalOpen(true);
                  setChangePwdError('');
                  setChangePwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: '#334155',
                  background: 'transparent',
                  border: 'none',
                  borderRadius: '0.5rem',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <KeyRound size={16} color="#2563EB" /> Đổi mật khẩu
              </button>
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  padding: '0.55rem 0.75rem',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#dc2626',
                  background: 'transparent',
                  border: 'none',
                  borderRadius: '0.5rem',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <LogOut size={16} /> Đăng xuất
              </button>
            </div>
          </div>
        )}
      </div>

      {accountModalOpen && (
        <div
          onClick={() => setAccountModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
              border: '1px solid #e2e8f0',
              overflow: 'hidden'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>Thông tin tài khoản</h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.5rem 1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
                <div className="avatar" style={{ width: 52, height: 52, fontSize: '1.35rem', fontWeight: 700 }}>{initial}</div>
                <div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{fullName}</div>
                  <span style={{ display: 'inline-block', marginTop: 4, padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#eff6ff', color: '#1d4ed8' }}>
                    {role}
                  </span>
                </div>
              </div>

              <div style={{ backgroundColor: '#f8fafc', borderRadius: '0.75rem', padding: '0.9rem 1rem', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.875rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Tên đăng nhập:</span>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{username}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Vai trò hệ thống:</span>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{role}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Cổng truy cập:</span>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{isEmployeePortal ? 'Employee Self-Service' : 'Enterprise Admin Portal'}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', padding: '0.9rem 1.25rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  setAccountModalOpen(false);
                  setChangePasswordModalOpen(true);
                  setChangePwdError('');
                  setChangePwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                }}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '0.5rem',
                  border: '1px solid #BFDBFE',
                  backgroundColor: '#EFF6FF',
                  color: '#1D4ED8',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <KeyRound size={15} /> Đổi mật khẩu
              </button>

              {isEmployeePortal && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountModalOpen(false);
                    navigate('/employee/profile');
                  }}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '0.5rem',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Xem hồ sơ nhân sự
                </button>
              )}
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                style={{
                  padding: '0.5rem 1.15rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  backgroundColor: 'var(--primary)',
                  color: '#ffffff',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐỔI MẬT KHẨU TÀI KHOẢN (Cho phép đổi mật khẩu từ bất kỳ trang nào) */}
      {changePasswordModalOpen && (
        <div
          onClick={() => setChangePasswordModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              backgroundColor: '#ffffff',
              borderRadius: '1rem',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.15)',
              border: '1px solid #e2e8f0',
              overflow: 'hidden'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <KeyRound size={18} color="#2563EB" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>Đổi mật khẩu tài khoản</h3>
              </div>
              <button
                type="button"
                onClick={() => setChangePasswordModalOpen(false)}
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b', padding: 4 }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleChangePasswordSubmit}>
              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                {changePwdError && (
                  <div style={{ padding: '0.75rem 0.9rem', borderRadius: '0.5rem', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#DC2626', fontSize: '0.825rem' }}>
                    {changePwdError}
                  </div>
                )}

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    Mật khẩu hiện tại *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPwdState.current ? 'text' : 'password'}
                      required
                      placeholder="Nhập mật khẩu đang dùng..."
                      value={changePwdForm.currentPassword}
                      onChange={(e) => setChangePwdForm({ ...changePwdForm, currentPassword: e.target.value })}
                      style={{ width: '100%', height: '40px', borderRadius: '0.5rem', border: '1px solid #CBD5E1', padding: '0 2.4rem 0 0.85rem', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwdState(prev => ({ ...prev, current: !prev.current }))}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                    >
                      {showPwdState.current ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    Mật khẩu mới *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPwdState.new ? 'text' : 'password'}
                      required
                      placeholder="Tối thiểu 6 ký tự..."
                      value={changePwdForm.newPassword}
                      onChange={(e) => setChangePwdForm({ ...changePwdForm, newPassword: e.target.value })}
                      style={{ width: '100%', height: '40px', borderRadius: '0.5rem', border: '1px solid #CBD5E1', padding: '0 2.4rem 0 0.85rem', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwdState(prev => ({ ...prev, new: !prev.new }))}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                    >
                      {showPwdState.new ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                    Xác nhận lại mật khẩu mới *
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPwdState.confirm ? 'text' : 'password'}
                      required
                      placeholder="Nhập lại mật khẩu mới..."
                      value={changePwdForm.confirmPassword}
                      onChange={(e) => setChangePwdForm({ ...changePwdForm, confirmPassword: e.target.value })}
                      style={{ width: '100%', height: '40px', borderRadius: '0.5rem', border: '1px solid #CBD5E1', padding: '0 2.4rem 0 0.85rem', fontSize: '0.875rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwdState(prev => ({ ...prev, confirm: !prev.confirm }))}
                      style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                    >
                      {showPwdState.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', padding: '0.9rem 1.25rem', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                <button
                  type="button"
                  onClick={() => setChangePasswordModalOpen(false)}
                  style={{ padding: '0.5rem 1rem', borderRadius: '0.5rem', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#334155', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={changePwdLoading}
                  style={{ padding: '0.5rem 1.25rem', borderRadius: '0.5rem', border: 'none', backgroundColor: '#2563EB', color: '#ffffff', fontSize: '0.85rem', fontWeight: 600, cursor: changePwdLoading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  {changePwdLoading ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const DECISION_TYPE_MAP = {
  PROMOTION: '/internal/decisions/promotion',
  DEMOTION: '/internal/decisions/demotion',
  TRANSFER: '/internal/decisions/transfer',
  TERMINATION: '/internal/decisions/termination',
  SALARY_ADJUSTMENT: '/internal/decisions/salary',
  REWARD: '/internal/decisions/reward',
  DISCIPLINE: '/internal/decisions/discipline'
};

const NavItem = ({ item }) => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const typeParam = searchParams.get('type');

  const isActive = location.pathname.startsWith(item.to);
  const [isOpen, setIsOpen] = useState(isActive);

  React.useEffect(() => {
    setIsOpen(isActive);
  }, [isActive]);

  const isChildActive = (childTo, childActive) => {
    if (childActive) return true;
    if (location.pathname.includes('/decisions/create')) {
      if (typeParam && DECISION_TYPE_MAP[typeParam] === childTo) return true;
      if (!typeParam && childTo === '/internal/decisions/all') return true;
    }
    return false;
  };

  if (item.children) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div 
          onClick={() => setIsOpen(!isOpen)}
          className={`nav-link ${isActive ? 'active' : ''}`}
          style={{ justifyContent: 'space-between', cursor: 'pointer' }}
        >
          <div className="flex items-center gap-3">
            {item.icon}
            <span>{item.label}</span>
          </div>
          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </div>
        
        {isOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', marginLeft: '1.35rem', marginTop: '0.15rem', borderLeft: '1px solid rgba(255,255,255,0.1)' }}>
            {item.children.map(child => (
              <NavLink
                key={child.to}
                to={child.to}
                className={({ isActive: childActive }) => `nav-link ${isChildActive(child.to, childActive) ? 'active' : ''}`}
                style={{ padding: '0.32rem 0.85rem', fontSize: '0.82rem' }}
              >
                {child.icon ? child.icon : <div style={{ width: 4, height: 4, borderRadius: '50%', backgroundColor: 'currentColor' }} />}
                <span>{child.label}</span>
              </NavLink>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <NavLink
      to={item.to}
      className={({ isActive: linkActive }) => `nav-link ${linkActive ? 'active' : ''}`}
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  );
};

const Sidebar = ({ links, collapsed }) => {
  if (collapsed) return null;

  return (
    <div className="sidebar">
      <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
        <h1 style={{ margin: 0, color: '#fff', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ width: 30, height: 30, backgroundColor: 'var(--primary)', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 800, fontSize: '0.95rem', flexShrink: 0 }}>
            <Shield size={16} />
          </div>
          <div className="flex-col">
            <span style={{ lineHeight: 1, fontWeight: 800, letterSpacing: '-0.01em' }}>LLA HRM</span>
            <span style={{ fontSize: '0.68rem', color: '#93C5FD', fontWeight: 500 }}>Enterprise Platform</span>
          </div>
        </h1>
      </div>
      
      <nav style={{ padding: '0.65rem 0', display: 'flex', flexDirection: 'column', gap: '0.15rem', flex: 1, overflowY: 'auto' }}>
        {links.map((link) => (
          <NavItem key={link.to} item={link} />
        ))}
      </nav>
    </div>
  );
};

export const AppLayout = ({ portalName, navLinks }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [mustChangePassword, setMustChangePassword] = useState(() => {
    return localStorage.getItem('mustChangePassword') === 'true';
  });
  const [modalNewPwd, setModalNewPwd] = useState('');
  const [modalConfirmPwd, setModalConfirmPwd] = useState('');
  const [modalShowPwd, setModalShowPwd] = useState(false);
  const [modalShowConfirm, setModalShowConfirm] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  // Đồng bộ trạng thái mustChangePassword thật từ /api/auth/me & lắng nghe 403 MUST_CHANGE_PASSWORD
  useEffect(() => {
    let active = true;
    const onMustChange = () => {
      if (active) setMustChangePassword(true);
    };
    window.addEventListener('hrm:must-change-password', onMustChange);

    if (localStorage.getItem('token')) {
      axios.get('/api/auth/me')
        .then((res) => {
          if (!active) return;
          const forced = Boolean(res.data?.mustChangePassword);
          localStorage.setItem('mustChangePassword', forced ? 'true' : 'false');
          setMustChangePassword(forced);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
      window.removeEventListener('hrm:must-change-password', onMustChange);
    };
  }, []);

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    const trimmed = modalNewPwd.trim();
    if (!trimmed || trimmed.length < 6) {
      return setModalError('Mật khẩu mới phải có tối thiểu 6 ký tự.');
    }
    if (trimmed === '123456') {
      return setModalError('Vui lòng không sử dụng lại mật khẩu mặc định (123456) để đảm bảo an toàn.');
    }
    if (trimmed !== modalConfirmPwd.trim()) {
      return setModalError('Mật khẩu xác nhận không khớp. Vui lòng nhập lại.');
    }

    setModalLoading(true);
    setModalError('');
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        '/api/auth/first-time-change-password',
        { newPassword: trimmed },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.token) {
        delete axios.defaults.headers.common['Authorization'];
        localStorage.setItem('token', res.data.token);
      }
      localStorage.setItem('mustChangePassword', 'false');
      setMustChangePassword(false);
      setModalNewPwd('');
      setModalConfirmPwd('');
      toast.success('Thiết lập mật khẩu mới thành công! Chào mừng bạn gia nhập hệ thống.');
    } catch (err) {
      setModalError(err.response?.data?.error || 'Lỗi khi cập nhật mật khẩu.');
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="app-layout">
      <Sidebar links={navLinks} collapsed={sidebarCollapsed} />
      <div className="main-content">
        <TopHeader
          portalName={portalName}
          onToggleSidebar={() => setSidebarCollapsed(prev => !prev)}
        />
        <div className="page-content" style={{ backgroundColor: 'var(--bg-main)' }}>
          {!mustChangePassword && <Outlet />}
        </div>
      </div>

      {/* MODAL BẮT BUỘC ĐỔI MẬT KHẨU LẦN ĐẦU TIÊN (KHÔNG THỂ TẮT HOẶC CLICK RA NGOÀI) */}
      {mustChangePassword && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(6px)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem'
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '460px',
            padding: '2rem',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            border: '1px solid #E2E8F0'
          }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <div style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                backgroundColor: '#EFF6FF',
                color: '#2563EB',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem'
              }}>
                <KeyRound size={26} />
              </div>
              <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: 700, color: '#0F172A' }}>
                Yêu Cầu Đặt Lại Mật Khẩu
              </h3>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#64748B', lineHeight: 1.5 }}>
                Tài khoản Cổng nhân sự của bạn vừa được cấp mới hoặc đặt lại mật khẩu tạm. Để bảo vệ dữ liệu hồ sơ và lương, bạn bắt buộc phải thiết lập mật khẩu mới trước khi tiếp tục.
              </p>
            </div>

            {modalError && (
              <div style={{
                padding: '0.75rem 0.9rem',
                borderRadius: '8px',
                backgroundColor: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#DC2626',
                fontSize: '0.825rem',
                marginBottom: '1rem'
              }}>
                {modalError}
              </div>
            )}

            <form onSubmit={handleModalSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Mật khẩu mới *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={modalShowPwd ? 'text' : 'password'}
                    required
                    placeholder="Nhập tối thiểu 6 ký tự..."
                    value={modalNewPwd}
                    onChange={(e) => setModalNewPwd(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      padding: '0 2.5rem 0 0.85rem',
                      fontSize: '0.88rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setModalShowPwd(!modalShowPwd)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                  >
                    {modalShowPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                  Xác nhận lại mật khẩu mới *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={modalShowConfirm ? 'text' : 'password'}
                    required
                    placeholder="Nhập lại chính xác mật khẩu..."
                    value={modalConfirmPwd}
                    onChange={(e) => setModalConfirmPwd(e.target.value)}
                    style={{
                      width: '100%',
                      height: '42px',
                      borderRadius: '8px',
                      border: '1px solid #CBD5E1',
                      padding: '0 2.5rem 0 0.85rem',
                      fontSize: '0.88rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setModalShowConfirm(!modalShowConfirm)}
                    style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex' }}
                  >
                    {modalShowConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={{
                backgroundColor: '#F8FAFC',
                borderRadius: '8px',
                padding: '0.65rem 0.8rem',
                border: '1px solid #E2E8F0',
                fontSize: '0.75rem',
                color: '#64748B',
                display: 'flex',
                flexDirection: 'column',
                gap: '3px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: modalNewPwd.trim().length >= 6 ? '#059669' : '#64748B' }}>
                  <span>●</span> Tối thiểu 6 ký tự
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: (modalNewPwd && modalNewPwd.trim() !== '123456') ? '#059669' : '#64748B' }}>
                  <span>●</span> Không dùng mật khẩu mặc định (123456)
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: (modalNewPwd && modalNewPwd === modalConfirmPwd) ? '#059669' : '#64748B' }}>
                  <span>●</span> Mật khẩu xác nhận trùng khớp
                </div>
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                style={{
                  height: '44px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: '#2563EB',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: modalLoading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginTop: '0.5rem',
                  boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                  opacity: modalLoading ? 0.7 : 1
                }}
              >
                <KeyRound size={16} />
                {modalLoading ? 'Đang cập nhật...' : 'Xác nhận đổi mật khẩu'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
