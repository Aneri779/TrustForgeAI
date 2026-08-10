import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import { FiCheckCircle, FiLock, FiInfo, FiHome } from 'react-icons/fi';
import GlassCard from '../../../components/cards/GlassCard';
import { Input } from '../../../components/common/Input/Inputs';
import { PrimaryButton } from '../../../components/common/Button/Buttons';
import { LogoSVG } from '../../../components/layout/Navbar/Navbar';
import AnimatedShield from '../../../components/auth/AnimatedShield';
import { resetPassword } from '../../../services/api';
import styles from './ResetPassword.module.css';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rules, setRules] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false,
  });
  const [strength, setStrength] = useState({ label: 'Weak', percentage: 25, color: '#EF4444' });
  const [confirmError, setConfirmError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const navigate = useNavigate();
  const location = useLocation();
  const resetToken = location.state?.resetToken || '';

  useEffect(() => {
    if (!resetToken) {
      navigate('/forgot-password');
    }
  }, [resetToken, navigate]);

  // Validate password rules live
  useEffect(() => {
    const checks = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>_]/.test(password),
    };
    setRules(checks);

    // Calculate strength
    const passedCount = Object.values(checks).filter(Boolean).length;
    let label = 'Weak';
    let percentage = 25;
    let color = '#EF4444'; // Red

    if (passedCount >= 5) {
      label = 'Very Strong';
      percentage = 100;
      color = '#1A6B52'; // Safe Green
    } else if (passedCount === 4) {
      label = 'Strong';
      percentage = 75;
      color = '#3FCB89'; // Emerald Accent
    } else if (passedCount >= 2) {
      label = 'Medium';
      percentage = 50;
      color = '#D7A94A'; // Warning Gold
    }

    setStrength({ label, percentage, color });
  }, [password]);

  // Live match check
  useEffect(() => {
    if (confirmPassword && password !== confirmPassword) {
      setConfirmError('Passwords do not match.');
    } else {
      setConfirmError('');
    }
  }, [confirmPassword, password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    
    // Verify all rules passed
    const allPassed = Object.values(rules).every(Boolean);
    if (!allPassed) return;
    if (password !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      return;
    }

    setLoading(true);
    
    try {
      await resetPassword(resetToken, password);
      // Trigger success screen
      setIsSuccess(true);
      setTimeout(() => {
        navigate('/login', { state: { message: 'Password reset successfully. Please login.' } });
      }, 2200);
    } catch (error) {
      setApiError(error.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const isFormValid = Object.values(rules).every(Boolean) && password === confirmPassword && confirmPassword;

  return (
    <div className={styles.resetPage}>
      {/* Top-Right Floating Home Icon */}
      <Link
        to="/"
        title="Go to Landing Page"
        style={{
          position: 'fixed',
          top: '24px',
          right: '24px',
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(200, 164, 90, 0.3)',
          color: 'var(--primary-gold, #D4AF37)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          boxShadow: '0 4px 15px rgba(0, 0, 0, 0.4)',
          transition: 'all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)',
          textDecoration: 'none'
        }}
        onMouseOver={(e) => {
          e.currentTarget.style.transform = 'translateY(-2px) scale(1.05)';
          e.currentTarget.style.background = 'rgba(200, 164, 90, 0.15)';
          e.currentTarget.style.borderColor = 'var(--primary-gold, #D4AF37)';
          e.currentTarget.style.boxShadow = '0 6px 20px rgba(200, 164, 90, 0.3)';
        }}
        onMouseOut={(e) => {
          e.currentTarget.style.transform = 'translateY(0) scale(1)';
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
          e.currentTarget.style.borderColor = 'rgba(200, 164, 90, 0.3)';
          e.currentTarget.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.4)';
        }}
      >
        <FiHome size={20} />
      </Link>

      {/* Top Left Logo/Name */}
      <div style={{ position: 'absolute', top: '24px', left: '32px', zIndex: 100, display: 'flex', alignItems: 'center', gap: '12px' }}>
        <LogoSVG size={36} />
        <span style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.5px' }}>
          TrustForge <span style={{ color: 'var(--primary-gold)' }}>AI</span>
        </span>
      </div>

      <div className="aurora-container">
        <div className="aurora-blur aurora-low" />
      </div>

      {/* AI Face Background */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundImage: 'url(/ai-face-bg.png)',
        backgroundSize: 'cover',
        backgroundPosition: '15% center',
        backgroundRepeat: 'no-repeat',
        opacity: 0.5,
        mixBlendMode: 'screen',
        pointerEvents: 'none',
        zIndex: 0
      }} />

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: '1800px', margin: 'auto auto', zIndex: 2, paddingLeft: '5%', paddingRight: '2%' }}>
        
        {/* Left Side Content (Desktop Only) */}
        <div className={styles.leftContent} style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: '400px', alignItems: 'flex-start', paddingRight: '2rem', paddingLeft: '0' }}>
          <div style={{ transform: 'translateY(25px)', marginBottom: '2rem', textAlign: 'left', width: '100%' }}>
            <h1 style={{ fontSize: '3rem', fontWeight: 700, lineHeight: 1.2, margin: '0 0 1rem 0', textAlign: 'left' }}>
              Building <span style={{ color: 'var(--primary-gold)' }}>Trust.</span><br />
              Detecting <span style={{ color: 'var(--primary-gold)' }}>Deception.</span>
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', maxWidth: '400px', lineHeight: 1.6 }}>
              Advanced AI technology to identify fraud, fakes, and threats across digital platforms.
            </p>
          </div>
          <div className={styles.shieldWrapper} style={{ display: 'flex', justifyContent: 'flex-start', paddingLeft: '0' }}>
            <div style={{ width: '450px', height: '450px' }}>
              <AnimatedShield />
            </div>
          </div>
        </div>

        <m.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.6, ease: 'easeOut', type: 'spring', damping: 25 }}
          className={styles.cardWrapper}
          style={{ flex: 1, maxWidth: '450px' }}
        >
          <GlassCard className={styles.resetCard}>
            <AnimatePresence mode="wait">
              {!isSuccess ? (
                <m.div
                  key="form-view"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className={styles.logoHeader}>
                    <LogoSVG size={50} className={styles.logo} />
                    <h2 className={styles.title}>Create New Password</h2>
                    <p className={styles.subtitle}>
                      Your new password must be secure and different from your previous password.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className={styles.form}>
                    <Input
                      label="New Password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />

                    {/* Password Strength Meter */}
                    <div className={styles.strengthMeter}>
                      <div className={styles.strengthRow}>
                        <span className={styles.strengthLabel}>Password Strength:</span>
                        <span className={styles.strengthValue} style={{ color: strength.color }}>
                          {strength.label}
                        </span>
                      </div>
                      <div className={styles.strengthTrack}>
                        <m.div
                          className={styles.strengthBar}
                          animate={{ width: `${strength.percentage}%`, backgroundColor: strength.color }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                    </div>

                    {/* Password Checklist */}
                    <div className={styles.checklist}>
                      <div className={styles.checkItem}>
                        <m.span 
                          className={`${styles.checkBullet} ${rules.length ? styles.bulletGreen : ''}`}
                          animate={{ color: rules.length ? '#3FCB89' : '#B8BCC8', scale: rules.length ? 1.15 : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {rules.length ? '✓' : '•'}
                        </m.span>
                        <m.span 
                          className={rules.length ? styles.textGreen : ''}
                          animate={{ color: rules.length ? '#3FCB89' : '#B8BCC8' }}
                          transition={{ duration: 0.2 }}
                        >
                          Minimum 8 characters
                        </m.span>
                      </div>
                      <div className={styles.checkItem}>
                        <m.span 
                          className={`${styles.checkBullet} ${rules.uppercase ? styles.bulletGreen : ''}`}
                          animate={{ color: rules.uppercase ? '#3FCB89' : '#B8BCC8', scale: rules.uppercase ? 1.15 : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {rules.uppercase ? '✓' : '•'}
                        </m.span>
                        <m.span 
                          className={rules.uppercase ? styles.textGreen : ''}
                          animate={{ color: rules.uppercase ? '#3FCB89' : '#B8BCC8' }}
                          transition={{ duration: 0.2 }}
                        >
                          One uppercase letter
                        </m.span>
                      </div>
                      <div className={styles.checkItem}>
                        <m.span 
                          className={`${styles.checkBullet} ${rules.lowercase ? styles.bulletGreen : ''}`}
                          animate={{ color: rules.lowercase ? '#3FCB89' : '#B8BCC8', scale: rules.lowercase ? 1.15 : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {rules.lowercase ? '✓' : '•'}
                        </m.span>
                        <m.span 
                          className={rules.lowercase ? styles.textGreen : ''}
                          animate={{ color: rules.lowercase ? '#3FCB89' : '#B8BCC8' }}
                          transition={{ duration: 0.2 }}
                        >
                          One lowercase letter
                        </m.span>
                      </div>
                      <div className={styles.checkItem}>
                        <m.span 
                          className={`${styles.checkBullet} ${rules.number ? styles.bulletGreen : ''}`}
                          animate={{ color: rules.number ? '#3FCB89' : '#B8BCC8', scale: rules.number ? 1.15 : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {rules.number ? '✓' : '•'}
                        </m.span>
                        <m.span 
                          className={rules.number ? styles.textGreen : ''}
                          animate={{ color: rules.number ? '#3FCB89' : '#B8BCC8' }}
                          transition={{ duration: 0.2 }}
                        >
                          One number
                        </m.span>
                      </div>
                      <div className={styles.checkItem}>
                        <m.span 
                          className={`${styles.checkBullet} ${rules.special ? styles.bulletGreen : ''}`}
                          animate={{ color: rules.special ? '#3FCB89' : '#B8BCC8', scale: rules.special ? 1.15 : 1 }}
                          transition={{ duration: 0.2 }}
                        >
                          {rules.special ? '✓' : '•'}
                        </m.span>
                        <m.span 
                          className={rules.special ? styles.textGreen : ''}
                          animate={{ color: rules.special ? '#3FCB89' : '#B8BCC8' }}
                          transition={{ duration: 0.2 }}
                        >
                          One special character
                        </m.span>
                      </div>
                    </div>

                    <Input
                      label="Confirm Password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      error={confirmError}
                      required
                    />

                    {apiError && (
                      <div style={{ color: '#ef4444', marginBottom: '1rem', fontSize: '0.875rem' }}>
                        {apiError}
                      </div>
                    )}

                    <PrimaryButton 
                      type="submit" 
                      className={styles.submitBtn}
                      disabled={!isFormValid || loading}
                    >
                      {loading ? 'Updating...' : 'Update Password'}
                    </PrimaryButton>
                  </form>
                </m.div>
              ) : (
                <m.div
                  key="success-view"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4 }}
                  className={styles.successWrapper}
                >
                  <m.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 150, delay: 0.1 }}
                    className={styles.successIconBox}
                  >
                    <FiCheckCircle className={styles.successIcon} />
                  </m.div>
                  <h2 className={styles.title}>Password Updated!</h2>
                  <p className={styles.subtitle}>Your credentials have been securely refreshed.</p>
                  <p className={styles.redirectText}>Redirecting you to Login...</p>
                </m.div>
              )}
            </AnimatePresence>
          </GlassCard>
        </m.div>
      </div>
    </div>
  );
}

