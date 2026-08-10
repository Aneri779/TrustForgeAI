import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import { FiUser, FiMail, FiCheck, FiShield, FiUpload, FiCamera, FiLock, FiTrash2, FiX } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { useInvestigation } from '../../context/InvestigationContext';
import { api } from '../../services/api';
import GlassCard from '../../components/cards/GlassCard';
import { Input } from '../../components/common/Input/Inputs';
import { PrimaryButton } from '../../components/common/Button/Buttons';
import styles from './Profile.module.css';

function getInitials(fullName, email) {
  if (fullName) {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0][0].toUpperCase();
  }
  if (email) return email[0].toUpperCase();
  return '?';
}

export default function Profile() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const { addToast } = useInvestigation();

  const [name, setName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [saving, setSaving] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const fileInputRef = useRef(null);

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
    if (!avatarUrl) {
      addToast('No profile picture to remove.', 'info');
      return;
    }
    setAvatarUrl('');
    addToast('Profile photo removed. Save changes to update.', 'info');
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      addToast('Full Name is required.', 'error');
      return;
    }

    if (phone && !/^\+?[0-9\s\-\(\)]+$/.test(phone)) {
      addToast('Invalid phone number format.', 'error');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateUserProfile({
        full_name: name,
        phone,
        bio,
        avatar_url: avatarUrl
      });
      if (setUser) {
        setUser(prev => ({ ...prev, ...updated }));
      }
      addToast('Profile & preference settings saved successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <m.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
    >
      <div className={styles.header}>
        <span className={styles.label}>IDENTITY & SETTINGS CONTROL</span>
        <h1 className={styles.title}>Account Profile & Preferences</h1>
        <p className={styles.desc}>
          Manage your user profile identity, custom avatar, contact details, and account preferences.
        </p>
      </div>

      <div className={styles.profileGrid}>

        {/* Left Side: Avatar card */}
        <div className={styles.leftCol}>
          <GlassCard className={styles.avatarCard}>
            <div className={styles.avatarWrapper} style={{ position: 'relative', display: 'inline-block' }}>
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="User Avatar"
                  style={{
                    width: '110px', height: '110px', borderRadius: '50%',
                    objectFit: 'cover', border: '2px solid var(--primary-gold)'
                  }}
                />
              ) : (
                <div className={styles.avatar} style={{
                  width: '110px', height: '110px', borderRadius: '50%',
                  background: 'linear-gradient(135deg, var(--primary-gold), var(--dark-gold))',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#060907', fontWeight: '700', fontSize: '2.4rem',
                  letterSpacing: '-0.02em'
                }}>
                  {getInitials(name || user?.full_name, email || user?.email)}
                </div>
              )}

              <button
                type="button"
                onClick={handleCameraButtonClick}
                style={{
                  position: 'absolute', bottom: '0', right: '0',
                  background: 'var(--primary-gold)', color: '#060907',
                  width: '32px', height: '32px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                  border: 'none'
                }}
                title="Profile Picture Options"
              >
                <FiCamera style={{ fontSize: '16px' }} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                style={{ display: 'none' }}
              />
            </div>

            <h3 className={styles.userName} style={{ marginTop: '16px' }}>{name || user?.email}</h3>
            <p className={styles.userRole} style={{ textTransform: 'capitalize' }}>{user?.role || 'User'}</p>

            <div className={styles.metaRow} style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
              <span className={styles.metaLabel} style={{ flexShrink: 0 }}>User ID:</span>
              <span className={styles.metaVal} style={{ fontSize: '0.8rem', fontFamily: 'monospace', wordBreak: 'break-all', textAlign: 'right' }}>{user?.user_id || 'System User'}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaLabel}>Security Role</span>
              <span className={styles.metaVal} style={{ textTransform: 'uppercase', color: 'var(--primary-gold)' }}>{user?.role || 'USER'}</span>
            </div>
          </GlassCard>
        </div>

        {/* Right Side: Account details & preferences Form */}
        <div className={styles.rightCol}>
          <GlassCard className={styles.formCard}>
            <h4 style={{ marginBottom: '20px', fontSize: '1.2rem', color: 'var(--text-primary)' }}>Profile Details & Preferences</h4>
            <form onSubmit={handleSave} className={styles.form}>
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
              />

              <Input
                label="Email Address"
                type="email"
                value={email}
                disabled
                placeholder="Email address"
              />

              <Input
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
              />

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Bio / Notes
                </label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Security notes or investigator bio..."
                  rows={3}
                  style={{
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-input)',
                    padding: '10px 14px',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <PrimaryButton type="submit" className={styles.saveBtn} icon={FiCheck} disabled={saving}>
                {saving ? 'Saving Changes...' : 'Save Profile & Settings'}
              </PrimaryButton>
            </form>
          </GlassCard>
        </div>
      </div>

      {/* ── Profile Picture Options Modal ── */}
      {createPortal(
        <AnimatePresence>
          {showAvatarModal && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              zIndex: 999999,
              background: 'rgba(3, 7, 5, 0.85)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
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
                    Choose an action for your profile picture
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
        </AnimatePresence>,
        document.body
      )}
    </m.div>
  );
}
