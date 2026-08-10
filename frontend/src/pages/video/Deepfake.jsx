import React, { useState } from 'react';
import { api } from '../../services/api';
import { m, AnimatePresence } from 'framer-motion';
import { FiVideo, FiLink, FiAlertCircle } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import UploadZone from '../../components/upload/UploadZone';
import ResultCard from '../../components/cards/ResultCard';
import InvestigationErrorPanel from '../../components/error/InvestigationErrorPanel';
import CancelScanButton from '../../components/common/CancelScanButton';

export default function Deepfake() {
  const [quotaAvailable, setQuotaAvailable] = useState(true);

  useEffect(() => {
    api.getQuotaStatus().then(status => {
      setQuotaAvailable(status.video !== false);
    }).catch(err => console.error("Failed to check quota", err));
  }, []);

  const { startModuleScan, processingState, currentInvestigation, setCurrentInvestigation, setProcessingState } = useInvestigation();
  const [selectedPayload, setSelectedPayload] = useState(null);

  const handlePayloadLoaded = (payload) => {
    setSelectedPayload(payload);
  };

  const handleStartAnalysis = () => {
    if (!selectedPayload) return;
    startModuleScan('Deepfake', selectedPayload);
  };

  const handleCancelScan = () => {
    setSelectedPayload(null);
  };

  const handleReset = () => {
    setSelectedPayload(null);
    setCurrentInvestigation(null);
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null });
  };

  // Mock extracted facial crops for the landing preview
  const mockFaces = [
    { id: 1, time: '0:01s', fakeProb: 15 },
    { id: 2, time: '0:03s', fakeProb: 44 },
    { id: 3, time: '0:06s', fakeProb: 88 },
    { id: 4, time: '0:08s', fakeProb: 92 },
    { id: 5, time: '0:10s', fakeProb: 76 }
  ];

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
      {/* Page Header */}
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
        }}>Video Forensic Classifier</span>
        <h1 style={{ color: '#FFFFFF', fontSize: '2.5rem', fontWeight: '700', marginBottom: '8px' }}>Deepfake Detection</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', maxW: '650px', margin: 0 }}>
          Detect manipulated, face-swapped, or AI-generated videos. Extracts video frame vectors to analyze anatomical boundaries.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {/* Idle and input */}
        {processingState.status === 'idle' && !currentInvestigation && (
          <m.div
            key="input-stage"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}
          >
            {/* Upload Zone (Files and URLs) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <GlassCard hoverable={false}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Select Video Source</h4>
                <UploadZone
                  onPayloadLoaded={handlePayloadLoaded}
                  acceptedFormats={['.mp4', '.mov', '.avi', '.mkv']}
                  maxSizeMB={200}
                  allowUrl={true}
                  urlPlaceholder="Enter video link URL (e.g. YouTube, Drive, S3)..."
                />
              </GlassCard>

              {/* Informative instructions */}
              <GlassCard hoverable={false}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '12px' }}>Temporal Inconsistencies Check</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.5', margin: '0 0 12px 0' }}>
                  Our visual network extracts facial contours and logs landmarks across a timeline. Face swaps show up as localized boundary noise, especially during eye blinks and head turns.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--primary-gold)', fontSize: '0.8rem', fontWeight: '600' }}>
                  <FiAlertCircle />
                  <span>Recommend high resolution source files</span>
                </div>
              </GlassCard>
            </div>

            {/* Video preview / frames breakdown */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {selectedPayload ? (
                <m.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <GlassCard hoverable={false}>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Video Payload Preview</h4>
                    
                    <div style={{
                      background: 'rgba(255,255,255,0.02)',
                      padding: '16px',
                      borderRadius: '8px',
                      marginBottom: '20px',
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                        <FiVideo style={{ color: 'var(--primary-gold)', fontSize: '20px' }} />
                        <h5 style={{ color: '#FFFFFF', fontSize: '0.95rem', margin: 0, wordBreak: 'break-all' }}>{selectedPayload.name}</h5>
                      </div>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        Payload Type: {selectedPayload.type === 'url' ? 'Network Stream URL' : 'Local Binary'}
                      </span>
                    </div>

                    {/* Frame extraction simulation layout */}
                    <div style={{ marginBottom: '24px' }}>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', display: 'block', marginBottom: '8px' }}>Facial Landmark Grid Coordinates (Simulated Extraction)</span>
                      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px' }}>
                        {mockFaces.map((face) => (
                          <div
                            key={face.id}
                            style={{
                              flex: '0 0 72px',
                              background: 'rgba(0,0,0,0.2)',
                              border: '1px solid var(--border-gold)',
                              borderRadius: '6px',
                              padding: '6px',
                              textAlign: 'center'
                            }}
                          >
                            {/* Mock face visual */}
                            <div style={{
                              width: '100%',
                              height: '48px',
                              background: 'radial-gradient(circle, rgba(168, 85, 247, 0.1) 0%, transparent 80%)',
                              borderRadius: '4px',
                              marginBottom: '4px',
                              border: '1px dashed rgba(255,255,255,0.05)',
                              position: 'relative'
                            }}>
                              <div style={{
                                position: 'absolute',
                                inset: '8px',
                                border: '1px solid var(--accent-emerald)',
                                borderRadius: '50%',
                                opacity: 0.6
                              }} />
                            </div>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{face.time}</span>
                          </div>
                        ))}
                      </div>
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
                        color: '#060907',
                        border: 'none',
                        padding: '12px',
                        borderRadius: 'var(--radius-button)',
                        fontWeight: '700',
                        cursor: 'pointer',
                        fontSize: '1rem'
                      }}
                    >
                      Start Deepfake Scan
                    </button>
                  </GlassCard>
                </m.div>
              ) : (
                <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', minHeight: '220px', textAlign: 'center' }}>
                  <FiVideo style={{ fontSize: '36px', color: 'rgba(255,255,255,0.1)', margin: '0 auto 12px auto' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                    Please select a video file or enter a streaming URL to initiate face alignment trackers.
                  </p>
                </GlassCard>
              )}
            </div>
          </m.div>
        )}

        {/* Processing loader */}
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
            <h3 style={{ color: '#FFFFFF', fontSize: '1.4rem', marginBottom: '8px' }}>Scanning Frames for Pixel Manipulation</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
              Active Process: <strong style={{ color: 'var(--primary-gold)' }}>{processingState.activeStep}</strong>
            </p>
            <CancelScanButton onCancel={handleCancelScan} />
          </m.div>
        )}

        {/* Error panel */}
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

        {/* Results page */}
        {processingState.status === 'completed' && currentInvestigation && (
          <m.div
            key="results-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <ResultCard investigation={currentInvestigation} onReset={handleReset} />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
