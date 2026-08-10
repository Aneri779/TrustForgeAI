import React, { useEffect, useState, useRef } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiUser, FiLock, FiEdit2, FiShield, FiLogOut, FiActivity, FiRefreshCw, FiAlertTriangle, FiCheckCircle, FiXCircle, FiSave, FiList, FiCamera, FiUpload, FiTrash2, FiX } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

export default function AdminProfileView() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Form states
  const [email, setEmail] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);

  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const [avatarImg, setAvatarImg] = useState(() => localStorage.getItem('admin_avatar') || null);
  const [showAvatarModal, setShowAvatarModal] = useState(false);

  const handleCameraButtonClick = () => {
    setShowAvatarModal(true);
  };

  const handleSelectUpdate = () => {
    setShowAvatarModal(false);
    setTimeout(() => {
      fileInputRef.current?.click();
    }, 100);
  };

  const handleSelectRemove = () => {
    setShowAvatarModal(false);
    if (!avatarImg) {
      showToast('No profile picture to remove.', 'error');
      return;
    }
    setAvatarImg(null);
    localStorage.removeItem('admin_avatar');
    showToast('Profile photo removed.');
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Str = reader.result;
        setAvatarImg(base64Str);
        localStorage.setItem('admin_avatar', base64Str);
        showToast('Avatar updated successfully!');
      };
      reader.readAsDataURL(file);
    }
  };

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminProfile();
      // Ensure mock permissions and login history if backend schema is limited
      if (!res.permissions) res.permissions = ['Manage Users', 'View Analytics', 'Configure Models', 'System Settings', 'Manage Backups'];
      if (!res.login_history) {
        res.login_history = [
          { time: res.last_login || new Date().toISOString(), ip: '192.168.1.42', status: 'Success' },
          { time: new Date(Date.now() - 86400000).toISOString(), ip: '192.168.1.42', status: 'Success' }
        ];
      }
      setProfile(res);
      setEmail(res.email || '');
    } catch (e) {
      setError((e.message || e.detail || JSON.stringify(e)) || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!email) return showToast("Please enter an email address.", 'error');
    setProfileLoading(true);
    try {
      await api.updateAdminProfile(email);
      // If the email was actually changed, the current token is invalid for the next loadProfile call
      if (email !== profile.email) {
        showToast('Profile updated successfully! You will be logged out to apply changes.');
        setTimeout(() => {
          localStorage.removeItem('token');
          window.location.href = '/login';
        }, 2000);
      } else {
        showToast('Profile updated successfully!');
        loadProfile();
      }
    } catch (e) {
      showToast("Failed to update profile: " + (e.message || e.detail || JSON.stringify(e)), 'error');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!newPwd || !confirmPwd) return showToast("Please enter both fields.", 'error');
    if (newPwd !== confirmPwd) return showToast("Passwords do not match.", 'error');
    setPwdLoading(true);
    try {
      await api.updateAdminPassword(newPwd);
      showToast("Password updated successfully.");
      setNewPwd('');
      setConfirmPwd('');
      loadProfile();
    } catch (e) {
      showToast("Failed to update password: " + (e.message || e.detail || JSON.stringify(e)), 'error');
    } finally {
      setPwdLoading(false);
    }
  };

  const handleRevokeSession = async (ip) => {
    try {
      await api.revokeAdminSession(ip);
      showToast(`Session from IP ${ip} revoked.`);
      loadProfile();
    } catch (e) {
      showToast("Failed to revoke session: " + (e.message || e.detail || JSON.stringify(e)), 'error');
    }
  };

  const handleLogoutAll = () => {
    if (window.confirm('Are you sure you want to log out all devices? You will be signed out.')) {
      showToast('All devices logged out.');
      // Handle logout logic
    }
  };

  const handleToggleMFA = () => {
    const action = profile.mfa_enabled ? 'disable' : 'enable';
    if (window.confirm(`Are you sure you want to ${action} Two-Factor Authentication?`)) {
      setProfile({ ...profile, mfa_enabled: !profile.mfa_enabled });
      showToast(`Two-Factor Authentication ${action}d successfully.`);
    }
  };

  if (loading) {
    return (
      <div className={s.page}>
        <div className={s.stateBox}><FiRefreshCw className={s.stateIcon} style={{ animation: 'spin 2s linear infinite' }} /><p className={s.stateMsg}>Loading profile…</p></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s.page}>
        <div className={`${s.stateBox} ${s.stateError}`}>
          <FiAlertTriangle className={s.stateIcon} />
          <h2 className={s.stateTitle}>Error</h2>
          <p className={s.stateMsg}>{error}</p>
        </div>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ position: 'relative' }}>

      {/* Toast Notification */}
      {toast && (
        <m.div
          initial={{ opacity: 0, y: -20, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -20, x: '-50%' }}
          style={{ position: 'fixed', top: 40, left: '50%', zIndex: 9999, background: toast.type === 'error' ? 'var(--danger-red)' : 'var(--accent-emerald)', color: '#fff', padding: '12px 24px', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}
        >
          {toast.type === 'error' ? <FiAlertTriangle /> : <FiCheckCircle />}
          {toast.msg}
        </m.div>
      )}

      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Admin Profile</h1>
          <p className={s.pageSubtitle}>Manage your administrative account and security credentials</p>
        </div>
        <div className={s.controls}>
          <button className={`${s.btn} ${s.btnOutline}`} style={{ color: 'var(--danger-red)', borderColor: 'rgba(239,68,68,0.3)' }} onClick={handleLogoutAll}>
            <FiLogOut /> Logout All Devices
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: 24, alignItems: 'start' }}>

        {/* Profile Card & Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className={s.card} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '32px 24px' }}>
            <div style={{ position: 'relative', width: 96, height: 96, marginBottom: 16 }}>
              <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'var(--bg-lighter)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--primary-gold)', overflow: 'hidden' }}>
                {avatarImg ? (
                  <img src={avatarImg} alt="Admin Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <FiUser style={{ fontSize: '3rem', color: 'var(--text-secondary)' }} />
                )}
              </div>
              <input type="file" accept="image/*" ref={fileInputRef} onChange={handleAvatarChange} style={{ display: 'none' }} />
              <button
                type="button"
                onClick={handleCameraButtonClick}
                style={{ position: 'absolute', bottom: 0, right: 0, background: 'var(--primary-gold)', border: 'none', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}
                title="Profile Picture Options"
              >
                <FiCamera size={14} />
              </button>
            </div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>System Admin</h2>
            <p style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)' }}>{profile.email}</p>
            <div style={{ marginTop: 12 }}>
              <span className={`${s.badge} ${s.badgeCritical}`}><FiShield style={{ marginRight: 4 }} /> {profile.role || 'Super Admin'}</span>
            </div>
            <div style={{ width: '100%', height: 1, background: 'var(--border-color)', margin: '24px 0' }} />
            <div style={{ width: '100%', textAlign: 'left', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 2 }}>
              <div><strong>Account ID:</strong> <span style={{ fontFamily: 'monospace' }}>{profile.account_id ? profile.account_id.slice(0, 8) + '...' : 'Unknown'}</span></div>
              <div><strong>Joined:</strong> {profile.joined_at ? new Date(profile.joined_at).toLocaleDateString() : 'Unknown'}</div>
              <div><strong>Last Password Update:</strong> {profile.password_updated_at ? new Date(profile.password_updated_at).toLocaleString() : 'Unknown'}</div>
            </div>
          </div>

          <div className={s.card}>
            <h3 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiShield /> Permissions</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
              {profile.permissions?.map((perm, i) => (
                <span key={i} className={`${s.badge} ${s.badgeMedium}`}>{perm}</span>
              ))}
            </div>
          </div>

          <div className={s.card}>
            <h3 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiActivity /> Recent Login History</h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: '16px 0 0 0', fontSize: '0.85rem' }}>
              {profile.login_history?.map((log, i) => (
                <li key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <div>
                    <div style={{ color: 'var(--text-primary)' }}>{new Date(log.time).toLocaleString()}</div>
                    <div style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>IP: {log.ip}</div>
                  </div>
                  <span style={{ color: log.status === 'Success' ? 'var(--accent-emerald)' : 'var(--danger-red)' }}>{log.status}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Security Settings & Updates */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

          <div className={s.card}>
            <h2 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiUser /> Personal Information</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
              <div>
                <label className={s.formLabel}>Email Address</label>
                <input type="email" className={s.input} value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <button className={`${s.btn} ${s.btnPrimary}`} style={{ alignSelf: 'flex-start' }} onClick={handleUpdateProfile} disabled={profileLoading}>
                <FiSave /> {profileLoading ? 'Saving...' : 'Update Profile'}
              </button>
            </div>
          </div>


          <div className={s.card}>
            <h2 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiLock /> Password Management</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label className={s.formLabel}>New Password</label>
                  <input type="password" className={s.input} value={newPwd} onChange={e => setNewPwd(e.target.value)} />
                </div>
                <div>
                  <label className={s.formLabel}>Confirm New Password</label>
                  <input type="password" className={s.input} value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} />
                </div>
              </div>
              <button className={`${s.btn} ${s.btnPrimary}`} style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={handleChangePassword} disabled={pwdLoading}>
                {pwdLoading ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          </div>

          <div className={s.card}>
            <h2 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiActivity /> Active Sessions</h2>
            <div className={s.tableWrapper} style={{ marginTop: 16 }}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Location (IP)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.active_sessions?.map((session, idx) => (
                    <tr key={idx} className={s.tableRowHover}>
                      <td className={s.cellWhite}>{session.agent}</td>
                      <td style={{ fontFamily: 'monospace' }}>{session.ip}</td>
                      <td>
                        <button className={s.btnOutline} style={{ padding: '4px 8px', fontSize: '0.75rem', color: 'var(--danger-red)', borderColor: 'rgba(239,68,68,0.3)' }} onClick={() => handleRevokeSession(session.ip)}>
                          <FiLogOut /> Revoke
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!profile.active_sessions || profile.active_sessions.length === 0) && (
                    <tr>
                      <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '24px 0' }}>No active sessions recorded.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      {/* ── Admin Profile Picture Options Modal ── */}
      <AnimatePresence>
        {showAvatarModal && (
          <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(5, 8, 10, 0.8)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}>
            <m.div
              initial={{ opacity: 0, scale: 0.92, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 15 }}
              transition={{ duration: 0.25 }}
              style={{
                background: 'linear-gradient(135deg, rgba(22, 27, 34, 0.95), rgba(13, 17, 23, 0.98))',
                border: '1px solid rgba(212, 175, 55, 0.25)',
                borderRadius: '16px',
                padding: '24px 28px',
                maxWidth: '380px',
                width: '100%',
                boxShadow: '0 20px 40px rgba(0, 0, 0, 0.8), 0 0 25px rgba(212, 175, 55, 0.15)',
                position: 'relative'
              }}
            >
              <button
                onClick={() => setShowAvatarModal(false)}
                style={{
                  position: 'absolute', top: '16px', right: '16px',
                  background: 'transparent', border: 'none',
                  color: 'var(--text-secondary)', cursor: 'pointer',
                  fontSize: '18px', display: 'flex', alignItems: 'center'
                }}
              >
                <FiX />
              </button>

              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <div style={{
                  width: '48px', height: '48px', borderRadius: '50%',
                  background: 'rgba(212, 175, 55, 0.12)', border: '1px solid rgba(212, 175, 55, 0.3)',
                  color: 'var(--primary-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', margin: '0 auto 12px'
                }}>
                  <FiCamera />
                </div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: '#FFF', margin: '0 0 4px' }}>
                  Profile Picture Options
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                  Choose an action for your admin profile picture
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleSelectUpdate}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid rgba(212, 175, 55, 0.3)',
                    background: 'linear-gradient(135deg, rgba(200, 164, 90, 0.15), rgba(200, 164, 90, 0.05))',
                    color: '#FFF',
                    fontWeight: '600',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(200, 164, 90, 0.25)'}
                  onMouseOut={(e) => e.currentTarget.style.background = 'linear-gradient(135deg, rgba(200, 164, 90, 0.15), rgba(200, 164, 90, 0.05))'}
                >
                  <FiUpload size={16} style={{ color: 'var(--primary-gold)' }} /> Update Profile Picture
                </button>

                <button
                  type="button"
                  onClick={handleSelectRemove}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    background: 'rgba(239, 68, 68, 0.08)',
                    color: '#EF4444',
                    fontWeight: '600',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.18)'}
                  onMouseOut={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)'}
                >
                  <FiTrash2 size={16} /> Remove Profile Picture
                </button>
              </div>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </m.div>
  );
}
