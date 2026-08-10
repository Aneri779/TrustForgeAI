import React, { useState } from 'react';
import { api } from '../../services/api';
import { m, AnimatePresence } from 'framer-motion';
import { FiShield, FiAlertOctagon, FiLock, FiUnlock, FiWifi, FiSmartphone } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import UploadZone from '../../components/upload/UploadZone';
import ResultCard from '../../components/cards/ResultCard';
import InvestigationErrorPanel from '../../components/error/InvestigationErrorPanel';
import CancelScanButton from '../../components/common/CancelScanButton';

export default function APKScanner() {
  const [quotaAvailable, setQuotaAvailable] = useState(true);

  useEffect(() => {
    api.getQuotaStatus().then(status => {
      setQuotaAvailable(status.apk !== false);
    }).catch(err => console.error("Failed to check quota", err));
  }, []);

  const { startModuleScan, processingState, currentInvestigation, setCurrentInvestigation, setProcessingState } = useInvestigation();
  const [selectedPayload, setSelectedPayload] = useState(null);

  const handlePayloadLoaded = (payload) => {
    setSelectedPayload(payload);
  };

  const handleStartAnalysis = () => {
    if (!selectedPayload) return;
    startModuleScan('APK', selectedPayload);
  };

  const handleCancelScan = () => {
    setSelectedPayload(null);
  };

  const handleReset = () => {
    setSelectedPayload(null);
    setCurrentInvestigation(null);
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null });
  };

  const permissionCategories = [
    { icon: FiWifi, label: 'Network Access', risk: 'Standard' },
    { icon: FiSmartphone, label: 'Device Sensors', risk: 'Standard' },
    { icon: FiLock, label: 'Keystore Access', risk: 'Elevated' },
    { icon: FiUnlock, label: 'Overlay Binding', risk: 'Dangerous' },
    { icon: FiAlertOctagon, label: 'SMS Intercept', risk: 'Critical' },
  ];

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      <div style={{ marginBottom: '32px' }}>
        <span style={{
          color: 'var(--primary-gold)', fontSize: '0.75rem', fontWeight: '600',
          textTransform: 'uppercase', letterSpacing: '0.15em',
          border: '1px solid rgba(195, 170, 95, 0.3)', padding: '4px 12px',
          borderRadius: '4px', display: 'inline-block', marginBottom: '12px',
          background: 'rgba(200, 164, 90, 0.05)'
        }}>Mobile Binary Classifier</span>
        <h1 style={{ color: '#FFFFFF', fontSize: '2.5rem', fontWeight: '700', marginBottom: '8px' }}>APK Scanner</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', margin: 0 }}>
          Upload Android APK binaries for static analysis. Detects overlay trojans, C2 connections, permission escalation, and spyware signatures.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {processingState.status === 'idle' && !currentInvestigation && (
          <m.div
            key="input-stage"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <GlassCard hoverable={false}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Upload APK Binary</h4>
                <UploadZone
                  onPayloadLoaded={handlePayloadLoaded}
                  acceptedFormats={['.apk']}
                  maxSizeMB={150}
                />
              </GlassCard>

              {/* Permission Category Breakdown */}
              <GlassCard hoverable={false}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Permission Risk Categories</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {permissionCategories.map((cat, idx) => {
                    const Icon = cat.icon;
                    const riskColor = cat.risk === 'Critical' ? 'var(--danger-red)' :
                      cat.risk === 'Dangerous' ? '#F59E0B' :
                      cat.risk === 'Elevated' ? 'var(--warning-gold)' : 'var(--accent-emerald)';
                    return (
                      <div key={idx} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '10px 12px', background: 'rgba(255,255,255,0.02)',
                        borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                           <Icon style={{ color: riskColor, fontSize: '16px' }} />
                          <span style={{ color: '#FFFFFF', fontSize: '0.9rem' }}>{cat.label}</span>
                        </div>
                        <span style={{
                          color: riskColor, fontSize: '0.75rem', fontWeight: '600',
                          textTransform: 'uppercase', letterSpacing: '0.05em',
                          background: `${riskColor}15`, padding: '2px 8px', borderRadius: '4px'
                        }}>{cat.risk}</span>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {selectedPayload ? (
                <m.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
                  <GlassCard hoverable={false}>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>APK Binary Loaded</h4>
                    <div style={{
                      background: 'rgba(255,255,255,0.02)', padding: '16px',
                      borderRadius: '8px', marginBottom: '20px',
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                        <FiShield style={{ color: 'var(--primary-gold)', fontSize: '20px' }} />
                        <h5 style={{ color: '#FFFFFF', fontSize: '0.95rem', margin: 0, wordBreak: 'break-all' }}>{selectedPayload.name}</h5>
                      </div>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        Size: {selectedPayload.size ? `${(selectedPayload.size / (1024 * 1024)).toFixed(1)} MB` : 'Unknown'}
                      </span>
                    </div>

                    {/* Mock manifest info */}
                    <div style={{
                      background: 'rgba(0,0,0,0.15)', padding: '12px', borderRadius: '6px',
                      fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-secondary)',
                      marginBottom: '20px', lineHeight: '1.6',
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <span style={{ color: 'var(--primary-gold)' }}>package:</span> com.unknown.app<br/>
                      <span style={{ color: 'var(--primary-gold)' }}>minSdk:</span> 24<br/>
                      <span style={{ color: 'var(--primary-gold)' }}>targetSdk:</span> 34<br/>
                      <span style={{ color: 'var(--primary-gold)' }}>permissions:</span> pending static analysis...
                    </div>

                    
                    {!quotaAvailable && (
                      <div style={{ padding: '12px', background: 'rgba(255, 60, 60, 0.1)', border: '1px solid var(--danger-red)', borderRadius: '8px', color: 'var(--danger-red)', fontSize: '0.9rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                        AI Quota Exhausted: This module is currently unavailable due to API rate limits. Please try again later.
                      </div>
                    )}
                    <button
                      disabled={!quotaAvailable || processingState.status === 'processing'}
                      style={{ opacity: quotaAvailable ? 1 : 0.5,  
                      onClick={handleStartAnalysis}
                      
                        width: '100%',
                        background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                        color: '#060907', border: 'none', padding: '12px',
                        borderRadius: 'var(--radius-button)', fontWeight: '700',
                        cursor: 'pointer', fontSize: '1rem'
                      }}
                    >
                      Execute Static Analysis
                    </button>
                  </GlassCard>
                </m.div>
              ) : (
                <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', minHeight: '220px', textAlign: 'center' }}>
                  <FiShield style={{ fontSize: '36px', color: 'rgba(255,255,255,0.1)', margin: '0 auto 12px auto' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                    Please drop an APK binary package to begin the decompilation and sandbox inspection.
                  </p>
                </GlassCard>
              )}
            </div>
          </m.div>
        )}

        {processingState.status === 'processing' && (
          <m.div key="loader-stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ textAlign: 'center', padding: '64px 0' }}>
            <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 24px auto' }}>
              <svg width="100%" height="100%" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.03)" strokeWidth="6" fill="none" />
                <m.circle cx="50" cy="50" r="40" stroke="var(--primary-gold)" strokeWidth="6" fill="none"
                  strokeDasharray="251.3" strokeDashoffset="120"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                  style={{ transformOrigin: 'center' }} />
              </svg>
              <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#FFFFFF', fontWeight: '700', fontSize: '1.2rem' }}>
                {processingState.progress}%
              </div>
            </div>
            <h3 style={{ color: '#FFFFFF', fontSize: '1.4rem', marginBottom: '8px' }}>Executing DEX Decompilation & Sandbox Probe</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
              Active Process: <strong style={{ color: 'var(--primary-gold)' }}>{processingState.activeStep}</strong>
            </p>
            <CancelScanButton onCancel={handleCancelScan} />
          </m.div>
        )}

        {processingState.status === 'error' && (
          <m.div
            key="error-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ padding: '32px 0' }}
          >
            <InvestigationErrorPanel />
          </m.div>
        )}

        {processingState.status === 'completed' && currentInvestigation && (
          <m.div key="results-stage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ResultCard investigation={currentInvestigation} onReset={handleReset} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
