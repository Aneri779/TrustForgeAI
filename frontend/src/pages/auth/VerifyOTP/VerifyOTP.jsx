import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import { FiCheck, FiRefreshCw, FiArrowLeft, FiAlertCircle, FiHome, FiMail, FiLoader } from 'react-icons/fi';
import GlassCard from '../../../components/cards/GlassCard';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Button/Buttons';
import { LogoSVG } from '../../../components/layout/Navbar/Navbar';
import AnimatedShield from '../../../components/auth/AnimatedShield';
import { verifyOtp } from '../../../services/api';
import styles from './VerifyOTP.module.css';

const shakeVariants = {
  default: {
    opacity: 1, y: 0, scale: 1
  },
  shake: {
    opacity: 1, y: 0, scale: 1,
    x: [0, -10, 10, -10, 10, -5, 5, 0],
    transition: { duration: 0.5 }
  }
};

const headerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } }
};

export default function VerifyOTP() {
  const [otp, setOtp] = useState(Array(6).fill(''));
  const [timeLeft, setTimeLeft] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [success, setSuccess] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);

  const inputRefs = useRef([]);
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  useEffect(() => {
    if (!email) {
      // If we don't have an email in state, they navigated here directly
      navigate('/forgot-password');
    }
  }, [email, navigate]);

  // Timer logic
  useEffect(() => {
    if (timeLeft <= 0) {
      setCanResend(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleChange = (value, index) => {
    if (isNaN(value)) return; // Allow numbers only
    setError(''); // Clear error on edit
    const newOtp = [...otp];
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);

    // Auto focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1].focus();
      setFocusedIndex(index + 1);
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace') {
      setError('');
      if (!otp[index] && index > 0) {
        // Clear previous input and focus it
        const newOtp = [...otp];
        newOtp[index - 1] = '';
        setOtp(newOtp);
        inputRefs.current[index - 1].focus();
        setFocusedIndex(index - 1);
      } else {
        // Clear current input
        const newOtp = [...otp];
        newOtp[index] = '';
        setOtp(newOtp);
      }
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1].focus();
      setFocusedIndex(index + 1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1].focus();
      setFocusedIndex(index - 1);
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    setError('');
    const data = e.clipboardData.getData('text').trim();
    if (isNaN(data) || data.length !== 6) return;

    const newOtp = data.split('');
    setOtp(newOtp);
    inputRefs.current[5].focus();
    setFocusedIndex(5);
  };

  const handleFocus = (index) => {
    setFocusedIndex(index);
  };

  const handleResend = () => {
    navigate('/forgot-password');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length < 6) {
      setError('Please enter all 6 digits.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await verifyOtp(email, code);
      // Success animation
      setSuccess(true);
      setTimeout(() => {
        navigate('/reset-password', { state: { email, resetToken: response.reset_token } });
      }, 2000);
    } catch (error) {
      setError(error.message || 'Invalid verification code. Please try again.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      setLoading(false);
    }
  };

  const isOtpComplete = otp.join('').length === 6;

  // Calculate circle stroke based on time left (60s total)
  const radius = 9;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (timeLeft / 60) * circumference;

  return (
    <div className={styles.verifyPage}>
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
          variants={shakeVariants}
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={shake ? 'shake' : 'default'}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], type: 'spring', damping: 25 }}
          className={styles.cardWrapper}
          style={{ flex: 1, maxWidth: '450px' }}
        >
          <div className={styles.cardGlowPulse} />

          <GlassCard className={`${styles.verifyCard} ${shake ? styles.shakeRed : ''}`}>
            <m.div className={styles.logoHeader} variants={headerVariants} initial="hidden" animate="visible">
              <m.div variants={itemVariants} className={styles.emailIconWrapper}>
                <FiMail className={styles.emailIcon} />
              </m.div>
              <m.h2 variants={itemVariants} className={styles.title}>Verify Your Identity</m.h2>
              <m.p variants={itemVariants} className={styles.subtitle}>
                Enter the 6-digit verification code sent to {email || 'your email'}.
              </m.p>
            </m.div>

            <form onSubmit={handleSubmit} className={styles.form}>
              <AnimatePresence mode="wait">
                {!success ? (
                  <m.div
                    key="otp-inputs"
                    className={styles.otpGrid}
                    variants={{
                      hidden: {},
                      visible: {
                        transition: {
                          staggerChildren: 0.08
                        }
                      }
                    }}
                    initial="hidden"
                    animate="visible"
                    exit={{ opacity: 0, scale: 0.9, filter: 'blur(5px)' }}
                    transition={{ duration: 0.4 }}
                  >
                    {otp.map((digit, idx) => (
                      <m.div key={idx} className={styles.otpInputContainer}
                        variants={{
                          hidden: { opacity: 0, y: 15, scale: 0.8 },
                          visible: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 200, damping: 15 } }
                        }}
                      >
                        <m.input
                          ref={(el) => (inputRefs.current[idx] = el)}
                          type="text"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleChange(e.target.value, idx)}
                          onKeyDown={(e) => handleKeyDown(e, idx)}
                          onPaste={handlePaste}
                          onFocus={() => handleFocus(idx)}
                          autoFocus={idx === 0}
                          disabled={loading || success}
                          className={`${styles.otpInput} ${error ? styles.hasError : ''}`}
                          animate={digit ? { scale: [1, 1.2, 1] } : {}}
                          transition={{ duration: 0.25, type: 'spring' }}
                        />
                        {focusedIndex === idx && !digit && !loading && !success && (
                          <div className={styles.cursorBlink} />
                        )}
                      </m.div>
                    ))}
                  </m.div>
                ) : (
                  <m.div
                    key="success-badge"
                    className={styles.successContainer}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', damping: 15, stiffness: 200, delay: 0.2 }}
                  >
                    <div className={styles.successBadge}>
                      <div className={styles.successRipple} />
                      <m.div
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.4 }}
                      >
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <m.polyline
                            points="20 6 9 17 4 12"
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 0.6, ease: "easeInOut", delay: 0.5 }}
                          />
                        </svg>
                      </m.div>
                    </div>
                    <m.div
                      className={styles.successText}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.7 }}
                    >
                      Verification Successful
                    </m.div>
                  </m.div>
                )}
              </AnimatePresence>

              {!success && (
                <m.div layout className={styles.actionContainer}>
                  <AnimatePresence>
                    {error && (
                      <m.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className={styles.errorAlert}
                      >
                        <FiAlertCircle className={styles.errorIcon} />
                        <span>{error}</span>
                      </m.div>
                    )}
                  </AnimatePresence>

                  <div className={styles.resendRow}>
                    <span className={styles.resendText}>Didn't receive the code?</span>
                    {canResend ? (
                      <button type="button" onClick={handleResend} className={styles.resendBtn} disabled={loading}>
                        <FiRefreshCw /> Resend OTP
                      </button>
                    ) : (
                      <div className={styles.countdownContainer}>
                        <span>Resend in {timeLeft}s</span>
                        <svg className={styles.circularProgress} viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
                          <circle
                            cx="12"
                            cy="12"
                            r={radius}
                            fill="none"
                            stroke="var(--primary-gold)"
                            strokeWidth="2"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    )}
                  </div>

                  <AnimatePresence>
                    {isOtpComplete && (
                      <m.div
                        initial={{ opacity: 0, height: 0, scale: 0.95 }}
                        animate={{ opacity: 1, height: 'auto', scale: 1 }}
                        exit={{ opacity: 0, height: 0, scale: 0.95 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        style={{ overflow: 'hidden', width: '100%', marginTop: '8px' }}
                      >
                        <PrimaryButton
                          type="submit"
                          className={styles.submitBtn}
                          disabled={loading}
                        >
                          {loading ? (
                            <FiLoader className={styles.loadingSpinner} />
                          ) : (
                            <>
                              <FiCheck style={{ marginRight: '8px' }} /> Verify OTP
                            </>
                          )}
                        </PrimaryButton>
                      </m.div>
                    )}
                  </AnimatePresence>

                  <SecondaryButton
                    type="button"
                    className={styles.backBtn}
                    icon={FiArrowLeft}
                    onClick={() => navigate('/forgot-password')}
                    disabled={loading}
                  >
                    Back
                  </SecondaryButton>
                </m.div>
              )}
            </form>
          </GlassCard>
        </m.div>
      </div>
    </div>
  );
}
