import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiLock, FiMail, FiArrowRight, FiAlertCircle, FiHome } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import GlassCard from '../../../components/cards/GlassCard';
import { Input } from '../../../components/common/Input/Inputs';
import { PrimaryButton } from '../../../components/common/Button/Buttons';
import { LogoSVG } from '../../../components/layout/Navbar/Navbar';
import AnimatedShield from '../../../components/auth/AnimatedShield';
import { useAuth } from '../../../context/AuthContext';
import styles from './Login.module.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [localFailedAttempts, setLocalFailedAttempts] = useState(0);

  const location = useLocation();
  const [successMsg, setSuccessMsg] = useState(location.state?.message || '');

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please fill in all credentials.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      // Navigate based on real backend role (lowercase)
      if (user?.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      if (err.message?.toLowerCase().includes('suspended')) {
        const suspMsg = 'Your account has been suspended. Please contact system administrator.';
        setError(suspMsg);
        if (window.showToast) window.showToast(suspMsg, 'error');
        return;
      }

      const isMaxAttempts = err.message === 'MAX_ATTEMPTS_REACHED';
      const newFails = localFailedAttempts + 1;
      setLocalFailedAttempts(newFails);

      if (isMaxAttempts || newFails >= 3) {
        navigate('/signup', { state: { error: 'Too many failed attempts — please sign up again or use Forgot Password.' } });
        return;
      }

      let errorMsg = err.message || 'Login failed. Please try again.';
      if (newFails === 2) {
        errorMsg += ' Need help? Try Forgot Password below.';
      }
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.loginPage}>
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

      {/* Low Intensity Aurora */}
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
          <GlassCard className={styles.loginCard}>
            <div className={styles.logoHeader}>
              <LogoSVG size={50} className={styles.logo} />
              <h2 className={styles.title}>Welcome Back</h2>
              <p className={styles.subtitle}>Secure Access to TrustForge AI workspace</p>
            </div>

            <form onSubmit={handleSubmit} className={styles.form}>
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                error={error && !email ? 'Required' : null}
              />

              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                error={error && !password ? 'Required' : null}
              />

              <div className={styles.optionsRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className={styles.checkbox}
                  />
                  <span className={styles.customCheck} />
                  Remember me
                </label>
                <Link to="/forgot-password" className={styles.forgotLink}>Forgot Password?</Link>
              </div>

              {successMsg && !error && (
                <m.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className={styles.errorBox} style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', color: 'var(--accent-emerald)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                  <FiLock size={18} />
                  <span>{successMsg}</span>
                </m.div>
              )}

              {error && (
                <m.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className={styles.errorBox}>
                  <FiAlertCircle size={18} />
                  <span>{error}</span>
                </m.div>
              )}

              <PrimaryButton type="submit" className={styles.submitBtn} icon={FiArrowRight} disabled={loading} loading={loading}>
                {loading ? 'Logging In...' : 'Log In'}
              </PrimaryButton>
            </form>

            <p className={styles.signupPrompt}>
              Don't have an account? <Link to="/signup" className={styles.signupLink}>Create Account</Link>
            </p>
          </GlassCard>
        </m.div>
      </div>
    </div>
  );
}
