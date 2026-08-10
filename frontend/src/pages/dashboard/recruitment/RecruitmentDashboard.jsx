import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiBriefcase, FiActivity, FiCheckCircle, FiFileText, FiLink, FiImage, FiMail } from 'react-icons/fi';
import { useInvestigation } from '../../../context/InvestigationContext';
import { api } from '../../../services/api';
import GlassCard from '../../../components/cards/GlassCard';
import UploadZone from '../../../components/upload/UploadZone';
import CommonReport from '../../../components/common/CommonReport';
import CancelScanButton from '../../../components/common/CancelScanButton';
import QuotaNotice from '../../../components/common/QuotaNotice';

const MODULE_NAME = 'Recruitment Scam';

export default function RecruitmentDashboard() {
  const [quotaAvailable, setQuotaAvailable] = useState(true);

  useEffect(() => {
    api.getQuotaStatus().then(status => {
      setQuotaAvailable(status.recruitment?.available ?? true);
    }).catch(err => console.error("Failed to check quota", err));
  }, []);

  const { startModuleScan, processingState, currentInvestigation, setCurrentInvestigation, setProcessingState, investigations, addToast } = useInvestigation();
  const [selectedPayload, setSelectedPayload] = useState(null);
  const [accuracy, setAccuracy] = useState('—');

  useEffect(() => {
    if (!currentInvestigation || currentInvestigation.module !== MODULE_NAME) {
      setCurrentInvestigation(null);
    }
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null, validationError: null });
    setSelectedPayload(null);

    api.getModelMetrics('recruitment')
      .then(res => {
        if (res && res.accuracy_formatted) setAccuracy(res.accuracy_formatted);
      })
      .catch(() => setAccuracy('—'));

    const handleResetEvent = () => handleReset();
    const handleScanCancelledEvent = () => {
      setSelectedPayload(null);
      setShowInputForm(true);
    };
    window.addEventListener('resetModuleForm', handleResetEvent);
    window.addEventListener('scanCancelled', handleScanCancelledEvent);
    return () => {
      window.removeEventListener('resetModuleForm', handleResetEvent);
      window.removeEventListener('scanCancelled', handleScanCancelledEvent);
    };
  }, []);

  useEffect(() => {
    if (processingState.status === 'error') {
      setSelectedPayload(null);
      setShowInputForm(false);
      setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null, validationError: null });
    }
  }, [processingState.status]);
  const [showInputForm, setShowInputForm] = useState(false);
  const [activeInputType, setActiveInputType] = useState('job'); // 'job' | 'offer' | 'image'

  const handleCancelScan = () => {
    setSelectedPayload(null);
    setShowInputForm(true);
  };

  const recruitmentInvestigations = investigations.filter(i => i.module === 'Recruitment' || i.module === 'Recruitment Scam');

  const handlePayloadLoaded = (payload) => {
    setSelectedPayload(payload);
  };

  const handleStartAnalysis = () => {
    if (!selectedPayload) return;

    // forward activeInputType to the context layer so it can be passed to backend 
    // as input_kind (so the backend maps it to the proper RecruitmentAnalysisRequest field)
    const payloadWithParams = {
      ...selectedPayload,
      additionalParams: {
        ...(selectedPayload.additionalParams || {}),
        input_kind: activeInputType,
      },
    };

    startModuleScan('Recruitment Scam', payloadWithParams);
  };

  const handleReset = () => {
    if (processingState.status === 'processing') {
      addToast('Please wait, do not leave this page until the scan is complete.', 'warning');
      return;
    }
    setSelectedPayload(null);
    setShowInputForm(false);
    setCurrentInvestigation(null);
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '' });
  };

  const inputTypes = [
    { id: 'job', label: 'Job Description', icon: FiFileText },
    { id: 'offer', label: 'Offer Letter', icon: FiFileText },
    { id: 'ad', label: 'Image Advertisement', icon: FiImage }
  ];

  return (
    <div style={{ width: '100%' }}>
      <div style={{ marginBottom: '32px' }}>
        <span className="sectionBadge" style={{
          color: 'var(--primary-gold)',
          fontSize: '0.75rem',
          fontWeight: '600',
          textTransform: 'uppercase',
          letterSpacing: '0.15em',
          border: '1px solid rgba(195, 170, 95, 0.3)',
          padding: '4px 12px',
          borderRadius: '4px',
          display: 'inline-block',
          marginBottom: '12px',
          background: 'rgba(200, 164, 90, 0.05)'
        }}>Corporate Integrity Classifier</span>
        <h1 
          onClick={handleReset}
          style={{ 
            color: '#FFFFFF', 
            fontSize: '2.5rem', 
            fontWeight: '700', 
            marginBottom: '8px',
            cursor: 'pointer',
            width: 'fit-content'
          }}
          title="Click to return to overview"
        >
          Recruitment Scam Detector
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', maxW: '650px', margin: 0 }}>
          Scan job offer letters, contracts, company domains or emails to verify company registration and identify fraudulent upfront payments.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {processingState.status === 'idle' && !currentInvestigation && !showInputForm && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
              <GlassCard hoverable={false}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <FiActivity style={{ color: 'var(--primary-gold)', fontSize: '24px' }} />
                  <div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Recruitment Scans</div>
                    <div style={{ color: '#FFFFFF', fontSize: '1.4rem', fontWeight: '700' }}>{recruitmentInvestigations.length}</div>
                  </div>
                </div>
              </GlassCard>
              <GlassCard hoverable={false}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <FiCheckCircle style={{ color: 'var(--accent-emerald)', fontSize: '24px' }} />
                  <div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Accuracy</div>
                    <div style={{ color: '#FFFFFF', fontSize: '1.4rem', fontWeight: '700' }}>{accuracy}</div>
                  </div>
                </div>
              </GlassCard>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <button
                onClick={() => setShowInputForm(true)}
                style={{
                  alignSelf: 'flex-start',
                  background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                  color: '#060907',
                  border: 'none',
                  padding: '12px 24px',
                  borderRadius: 'var(--radius-button)',
                  fontWeight: '700',
                  cursor: 'pointer'
                }}
              >
                Scan Recruitment Asset
              </button>

              <GlassCard hoverable={false}>
                <h3 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Recent Recruitment Reports</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)' }}>ID</th>
                        <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)' }}>Job Title / Target</th>
                        <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)' }}>Risk score</th>
                        <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recruitmentInvestigations.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ padding: '16px', textAlignment: 'center', color: 'var(--text-secondary)' }}>No recent recruitment analyses</td>
                        </tr>
                      ) : (
                        recruitmentInvestigations.map(item => (
                          <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '10px 12px', color: 'var(--primary-gold)', fontFamily: 'monospace' }}>{item.id}</td>
                            <td style={{ padding: '10px 12px', color: '#FFFFFF' }}>{item.fileName}</td>
                            <td style={{ padding: '10px 12px', color: 'var(--danger-red)' }}>{item.riskScore}%</td>
                            <td style={{ padding: '10px 12px', color: item.status === 'Dangerous' ? 'var(--danger-red)' : 'var(--accent-emerald)' }}>{item.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </GlassCard>
            </div>
          </m.div>
        )}

        {showInputForm && processingState.status === 'idle' && !currentInvestigation && (
          <m.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <GlassCard hoverable={false}>
                {/* Horizontal Navigation Tab */}
                <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '16px', overflowX: 'auto' }}>
                  {inputTypes.map((type) => {
                    const Icon = type.icon;
                    const isActive = activeInputType === type.id;
                    return (
                      <button
                        key={type.id}
                        onClick={() => {
                          setActiveInputType(type.id);
                          setSelectedPayload(null);
                        }}
                        style={{
                          background: isActive ? 'rgba(200, 164, 90, 0.1)' : 'transparent',
                          color: isActive ? 'var(--primary-gold)' : 'var(--text-secondary)',
                          border: isActive ? '1px solid var(--border-gold)' : '1px solid transparent',
                          padding: '8px 16px',
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          cursor: 'pointer',
                          fontWeight: '600',
                          fontSize: '0.9rem',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.2s'
                        }}
                      >
                        <Icon />
                        {type.label}
                      </button>
                    )
                  })}
                </div>

                <UploadZone
                  onPayloadLoaded={handlePayloadLoaded}
                  allowText={activeInputType === 'job' || activeInputType === 'offer'}
                  allowUrl={false}
                  acceptedFormats={
                    activeInputType === 'ad'
                      ? ['.png', '.jpg', '.jpeg', '.webp']
                      : []
                  }
                  maxSizeMB={15}
                  textPlaceholder={activeInputType === 'job' ? "Paste job description text here..." : "Paste offer letter text here..."}
                />
              </GlassCard>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {selectedPayload ? (
                <GlassCard hoverable={false}>
                  <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Payload Preview</h4>
                  <div style={{
                    background: 'rgba(255, 255, 255, 0.02)',
                    padding: '16px',
                    borderRadius: '8px',
                    marginBottom: '20px',
                    border: '1px solid rgba(255,255,255,0.03)'
                  }}>
                    <h5 style={{ color: 'var(--primary-gold)', fontSize: '0.95rem', margin: '0 0 4px 0', wordBreak: 'break-all' }}>{selectedPayload.name}</h5>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Type: {selectedPayload.type.toUpperCase()} &bull; Ready</span>
                  </div>

                  
                    <QuotaNotice isAvailable={quotaAvailable} />
                    <button
                      disabled={processingState.status === 'processing'}
                      onClick={handleStartAnalysis}
                      style={{
                        width: '100%',
                      background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                      color: '#060907',
                      border: 'none',
                      padding: '12px',
                      borderRadius: 'var(--radius-button)',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontSize: '1rem'
                    }}
                  >
                    {processingState.status === 'processing' ? 'Running Integrity Models...' : 'Run Integrity Analysis'}
                  </button>
                </GlassCard>
              ) : (
                <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', minHeight: '220px', textAlign: 'center' }}>
                  <FiBriefcase style={{ fontSize: '36px', color: 'rgba(255,255,255,0.1)', margin: '0 auto 12px auto' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                    Please load job descriptions, offer letters, emails, or company websites to analyze company structures.
                  </p>
                </GlassCard>
              )}
            </div>
          </m.div>
        )}

        {processingState.status === 'processing' && (
          <m.div
            key="loader-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ textAlign: 'center', padding: '64px 0' }}
          >
            <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 24px auto' }}>
              <svg width="100%" height="100%" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.03)" strokeWidth="6" fill="none" />
                <m.circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="var(--primary-gold)"
                  strokeWidth="6"
                  fill="none"
                  strokeDasharray="251.3"
                  strokeDashoffset="120"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                  style={{ transformOrigin: 'center' }}
                />
              </svg>
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                color: '#FFFFFF',
                fontWeight: '700',
                fontSize: '1.2rem'
              }}>
                {processingState.progress}%
              </div>
            </div>
            <h3 style={{ color: '#FFFFFF', fontSize: '1.4rem', marginBottom: '8px' }}>Verifying Corporate Identities</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
              Active Process: <strong style={{ color: 'var(--primary-gold)' }}>{processingState.activeStep}</strong>
            </p>
            <CancelScanButton onCancel={handleCancelScan} />
          </m.div>
        )}

        {processingState.status === 'completed' && currentInvestigation && (
          <m.div
            key="results-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <CommonReport investigation={currentInvestigation} onReset={handleReset} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
