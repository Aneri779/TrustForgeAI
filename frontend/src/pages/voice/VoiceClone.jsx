import React, { useState } from 'react';
import { api } from '../../services/api';
import { m, AnimatePresence } from 'framer-motion';
import { FiMic, FiPlay, FiPause, FiSquare } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import UploadZone from '../../components/upload/UploadZone';
import ResultCard from '../../components/cards/ResultCard';
import InvestigationErrorPanel from '../../components/error/InvestigationErrorPanel';
import CancelScanButton from '../../components/common/CancelScanButton';

export default function VoiceClone() {
  const [quotaAvailable, setQuotaAvailable] = useState(true);

  useEffect(() => {
    api.getQuotaStatus().then(status => {
      setQuotaAvailable(status.voice !== false);
    }).catch(err => console.error("Failed to check quota", err));
  }, []);

  const { startModuleScan, processingState, currentInvestigation, setCurrentInvestigation, setProcessingState } = useInvestigation();
  const [selectedPayload, setSelectedPayload] = useState(null);
  
  // Audio Playback simulation states
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [recordTimer, setRecordTimer] = useState(null);

  const handlePayloadLoaded = (payload) => {
    setSelectedPayload(payload);
  };

  const handleStartAnalysis = () => {
    if (!selectedPayload) return;
    startModuleScan('Voice Clone', selectedPayload);
  };

  const handleCancelScan = () => {
    setSelectedPayload(null);
  };

  const handleTogglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  // Mock Recording Trigger
  const handleStartRecording = () => {
    setIsRecording(true);
    setRecordDuration(0);
    const interval = setInterval(() => {
      setRecordDuration(prev => prev + 1);
    }, 1000);
    setRecordTimer(interval);
  };

  const handleStopRecording = () => {
    if (recordTimer) clearInterval(recordTimer);
    setIsRecording(false);
    // Mock recorded voice file
    handlePayloadLoaded({
      type: 'file',
      data: new Blob(),
      name: `Live_Voice_Capture_${new Date().toLocaleTimeString().replace(/:/g, '-')}.wav`,
      size: 1024 * 1024 * 1.8 // ~1.8MB
    });
  };

  const handleReset = () => {
    setSelectedPayload(null);
    setCurrentInvestigation(null);
    setIsPlaying(false);
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null });
  };

  const formatDuration = (secs) => {
    const mins = Math.floor(secs / 60);
    const remain = secs % 60;
    return `${mins}:${remain < 10 ? '0' : ''}${remain}`;
  };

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
        }}>Neural Forensic Classifier</span>
        <h1 style={{ color: '#FFFFFF', fontSize: '2.5rem', fontWeight: '700', marginBottom: '8px' }}>Voice Clone Detection</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', maxW: '650px', margin: 0 }}>
          Detect whether an uploaded voice is AI-generated, synthetic, or cloned. Analyzes spectral anomalies and formant frequencies.
        </p>
      </div>

      <AnimatePresence mode="wait">
        {/* Idle and scanning states */}
        {processingState.status === 'idle' && !currentInvestigation && (
          <m.div
            key="input-stage"
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}
          >
            {/* Upload Zone Panel */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <GlassCard hoverable={false}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Select Voice Source</h4>
                <UploadZone
                  onPayloadLoaded={handlePayloadLoaded}
                  acceptedFormats={['.mp3', '.wav', '.ogg', '.m4a']}
                  maxSizeMB={25}
                />
              </GlassCard>

              {/* Recording input alternative */}
              <GlassCard hoverable={false} style={{ textAlign: 'center' }}>
                <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px', textAlign: 'left' }}>Or Record Live Voice</h4>
                <div style={{ padding: '24px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                  {isRecording ? (
                    <m.button
                      type="button"
                      onClick={handleStopRecording}
                      style={{
                        background: 'var(--danger-red)',
                        border: 'none',
                        color: '#FFFFFF',
                        width: '72px',
                        height: '72px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '24px',
                        cursor: 'pointer',
                        boxShadow: '0 0 20px rgba(239, 68, 68, 0.4)'
                      }}
                      animate={{ scale: [1, 1.1, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      <FiSquare />
                    </m.button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      style={{
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid var(--border-gold)',
                        color: 'var(--primary-gold)',
                        width: '72px',
                        height: '72px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '28px',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      <FiMic />
                    </button>
                  )}
                  <div>
                    {isRecording ? (
                      <span style={{ color: 'var(--danger-red)', fontWeight: '600' }}>RECORDING: {formatDuration(recordDuration)}</span>
                    ) : (
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Capture live audio inputs directly</span>
                    )}
                  </div>
                </div>
              </GlassCard>
            </div>

            {/* Preview and action stage */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {selectedPayload ? (
                <m.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <GlassCard hoverable={false}>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Audio Payload Preview</h4>
                    <div style={{
                      background: 'rgba(255, 255, 255, 0.02)',
                      padding: '16px',
                      borderRadius: '8px',
                      marginBottom: '20px',
                      border: '1px solid rgba(255,255,255,0.03)'
                    }}>
                      <h5 style={{ color: 'var(--primary-gold)', fontSize: '0.95rem', margin: '0 0 4px 0', wordBreak: 'break-all' }}>{selectedPayload.name}</h5>
                      <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Type: Audio/Waveform &bull; Ready</span>
                    </div>

                    {/* Waveform Player */}
                    <div style={{ marginBottom: '24px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '12px' }}>
                        <button
                          onClick={handleTogglePlay}
                          style={{
                            background: 'var(--primary-gold)',
                            border: 'none',
                            color: '#060907',
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer'
                          }}
                        >
                          {isPlaying ? <FiPause /> : <FiPlay style={{ marginLeft: '2px' }} />}
                        </button>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Audio Spectrum Telemetry</span>
                      </div>
                      
                      {/* Animated wave bars */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '3px',
                        height: '48px',
                        background: 'rgba(0,0,0,0.15)',
                        borderRadius: '6px',
                        padding: '0 12px'
                      }}>
                        {Array.from({ length: 42 }).map((_, i) => {
                          const heightVal = Math.floor(Math.sin((i + 1) * 0.5) * 15 + 24);
                          return (
                            <m.div
                              key={i}
                              style={{
                                flex: 1,
                                height: `${heightVal}px`,
                                background: isPlaying ? 'var(--primary-gold)' : 'rgba(255,255,255,0.1)',
                                borderRadius: '1.5px',
                                transformOrigin: 'center'
                              }}
                              animate={isPlaying ? {
                                height: [
                                  `${heightVal}px`,
                                  `${Math.max(4, Math.floor(Math.random() * 42))}px`,
                                  `${heightVal}px`
                                ]
                              } : {}}
                              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.015 }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={handleStartAnalysis}
                      disabled={processingState.status === 'processing'}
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
                      {processingState.status === 'processing' ? 'Running AI Models...' : 'Start Neural Analysis'}
                    </button>
                  </GlassCard>
                </m.div>
              ) : (
                <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', minHeight: '220px', textAlign: 'center' }}>
                  <FiMic style={{ fontSize: '36px', color: 'rgba(255,255,255,0.1)', margin: '0 auto 12px auto' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                    Please upload or record an audio snippet to generate waveform analysis telemetry.
                  </p>
                </GlassCard>
              )}
            </div>
          </m.div>
        )}

        {/* Processing loader stage */}
        {processingState.status === 'processing' && (
          <m.div
            key="loader-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ textAlign: 'center', padding: '64px 0' }}
          >
            <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto 24px auto' }}>
              {/* Spinning progress loop */}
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
            <h3 style={{ color: '#FFFFFF', fontSize: '1.4rem', marginBottom: '8px' }}>Executing Voice Forensics Pipeline</h3>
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

        {/* Completed results stage */}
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
