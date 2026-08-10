import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiUserPlus, FiArrowRight, FiHome } from 'react-icons/fi';
import { FcGoogle } from 'react-icons/fc';
import GlassCard from '../../../components/cards/GlassCard';
import { Input } from '../../../components/common/Input/Inputs';
import { PrimaryButton } from '../../../components/common/Button/Buttons';
import { LogoSVG } from '../../../components/layout/Navbar/Navbar';
import AnimatedShield from '../../../components/auth/AnimatedShield';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../services/api';
import PasswordChecklist, { validatePassword } from '../../../components/auth/PasswordChecklist';
import styles from './Signup.module.css';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const location = useLocation();
  const [error, setError] = useState(location.state?.error || '');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { register } = useAuth();
  
  const { allValid } = validatePassword(password, confirm);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password || !confirm) {
      setError('Please fill in all details.');
      return;
    }
    if (!allValid) {
      setError('Please ensure your password meets all requirements.');
      return;
    }
    if (!terms) {
      setError('You must accept the terms of service.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.register(email, password, name);
      navigate('/login', { state: { message: 'Account created successfully! Please sign in.' } });
    } catch (err) {
      if (err.message && err.message.toLowerCase().includes('already exists')) {
        setError(
          <span>
            An account with this email already exists.{' '}
            <Link to={`/login?email=${encodeURIComponent(email)}`} className={styles.loginLink} style={{textDecoration: 'underline'}}>Sign in here</Link>
          </span>
        );
      } else {
        setError(err.message || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.signupPage}>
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
        <GlassCard className={styles.signupCard}>
          <div className={styles.logoHeader}>
            <LogoSVG size={50} className={styles.logo} />
            <h2 className={styles.title}>Create Account</h2>
            <p className={styles.subtitle}>Onboard to TrustForge AI forensics platform</p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <Input
              label="Full Name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              error={error && !name ? 'Required' : null}
            />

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

            <Input
              label="Confirm Password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              error={error && !confirm ? 'Required' : null}
            />
            
            <PasswordChecklist password={password} confirm={confirm} />

            <div className={styles.checkboxLine}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={terms}
                  onChange={(e) => setTerms(e.target.checked)}
                  className={styles.checkbox}
                />
                <span className={styles.customCheck} />
                I agree to the Terms of Service & Privacy Policy
              </label>
            </div>

            {error && <span className={styles.errorText}>{error}</span>}

            <PrimaryButton type="submit" className={styles.submitBtn} icon={FiArrowRight} disabled={loading || !allValid || !name || !email} loading={loading}>
              {loading ? 'Creating Account...' : 'Sign Up'}
            </PrimaryButton>
          </form>

          <p className={styles.signupPrompt}>
            Already have an account? <Link to="/login" className={styles.loginLink}>Sign In</Link>
          </p>
        </GlassCard>
      </m.div>
      </div>
    </div>
  );
}
