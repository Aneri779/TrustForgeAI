import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiAlertTriangle, FiRefreshCw, FiLogIn, FiChevronDown, FiChevronUp, FiAlertCircle, FiArrowLeft } from 'react-icons/fi';
import GlassCard from '../cards/GlassCard';
import { useInvestigation } from '../../context/InvestigationContext';
import { m, AnimatePresence } from 'framer-motion';

export default function InvestigationErrorPanel() {
  const navigate = useNavigate();
  const { processingState, setProcessingState, setCurrentInvestigation } = useInvestigation();
  const [showDebug, setShowDebug] = React.useState(false);

  const handleReset = () => {
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null, validationError: null });
    setCurrentInvestigation(null);
  };

  const handleLogin = () => {
    handleReset();
    navigate('/login');
  };

  const isAuthError = processingState.errorStatus === 401;
  const validationError = processingState.validationError;

  // Validation errors (wrong input type) get their own compact amber panel
  if (validationError) {
    return (
      <m.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.3 }}
        style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}
      >
        <GlassCard
          hoverable={false}
          style={{
            border: '1px solid rgba(200, 164, 90, 0.4)',
            background: 'linear-gradient(145deg, rgba(200, 164, 90, 0.08) 0%, rgba(20, 20, 20, 0.85) 100%)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '40px 24px',
            gap: '12px'
          }}
        >
          <div style={{
            width: '64px', height: '64px', borderRadius: '50%',
            background: 'rgba(200, 164, 90, 0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '4px'
          }}>
            <FiAlertCircle style={{ fontSize: '32px', color: 'var(--primary-gold)' }} />
          </div>
          <h3 style={{ color: '#ffffff', fontSize: '1.4rem', margin: 0 }}>Wrong Input Type</h3>
          <p style={{ color: 'var(--primary-gold)', fontSize: '1.05rem', fontWeight: '600', margin: 0 }}>
            {validationError.message}
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '480px', margin: 0 }}>
            Please go back, select the correct input type, and try again.
          </p>
          <button
            onClick={handleReset}
            style={{
              marginTop: '12px',
              background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
              color: '#060907', border: 'none', padding: '12px 28px',
              borderRadius: 'var(--radius-button)', fontWeight: '700',
              cursor: 'pointer', fontSize: '1rem',
              display: 'flex', alignItems: 'center', gap: '8px'
            }}
          >
            <FiArrowLeft /> Try Again
          </button>
        </GlassCard>
      </m.div>
    );
  }

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.3 }}
      style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}
    >
      <GlassCard
        hoverable={false}
        style={{
          border: '1px solid rgba(239, 68, 68, 0.3)',
          background: 'linear-gradient(145deg, rgba(239, 68, 68, 0.05) 0%, rgba(20, 20, 20, 0.8) 100%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          padding: '40px 24px',
          gap: '16px'
        }}
      >
        <div style={{
          width: '64px',
          height: '64px',
          borderRadius: '50%',
          background: 'rgba(239, 68, 68, 0.1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '8px'
        }}>
          <FiAlertTriangle style={{ fontSize: '32px', color: '#ef4444' }} />
        </div>

        <h3 style={{ color: '#ffffff', fontSize: '1.5rem', margin: 0 }}>
          {isAuthError ? 'Authentication Required' : 'Investigation Failed'}
        </h3>

        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', margin: 0, maxWidth: '500px' }}>
          {isAuthError
            ? 'Your session has expired or you are not logged in. Please log in to continue the analysis.'
            : 'An error occurred while processing the investigation. Please try again or contact support.'}
        </p>

        <div style={{ display: 'flex', gap: '16px', marginTop: '24px' }}>
          {isAuthError ? (
            <button
              onClick={handleLogin}
              style={{
                background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                color: '#060907',
                border: 'none',
                padding: '12px 24px',
                borderRadius: 'var(--radius-button)',
                fontWeight: '700',
                cursor: 'pointer',
                fontSize: '1rem',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <FiLogIn /> Go to Login
            </button>
          ) : null}

          <button
            onClick={handleReset}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '12px 24px',
              borderRadius: 'var(--radius-button)',
              fontWeight: '600',
              cursor: 'pointer',
              fontSize: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
            onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
          >
            <FiRefreshCw /> Reset
          </button>
        </div>

        <div style={{ width: '100%', marginTop: '24px', borderTop: '1px solid rgba(255, 255, 255, 0.1)', paddingTop: '16px' }}>
          <button
            onClick={() => setShowDebug(!showDebug)}
            style={{
              background: 'transparent',
              color: 'var(--text-secondary)',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              width: '100%'
            }}
          >
            {showDebug ? <FiChevronUp /> : <FiChevronDown />}
            Debug Information
          </button>

          <AnimatePresence>
            {showDebug && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ overflow: 'hidden' }}
              >
                <div style={{
                  background: 'rgba(0,0,0,0.3)',
                  padding: '16px',
                  borderRadius: '8px',
                  marginTop: '16px',
                  textAlign: 'left',
                  fontFamily: 'monospace',
                  fontSize: '0.85rem',
                  color: '#ef4444',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all'
                }}>
                  {processingState.errorStatus && `Status: ${processingState.errorStatus}\n`}
                  Error: {processingState.error}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </GlassCard>
    </m.div>
  );
}
