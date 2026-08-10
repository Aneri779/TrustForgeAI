import React, { useState } from 'react';
import { api } from '../../services/api';
import { m, AnimatePresence } from 'framer-motion';
import { FiHeart, FiFileText, FiImage, FiLink, FiCamera, FiArrowRight } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import UploadZone from '../../components/upload/UploadZone';
import ResultCard from '../../components/cards/ResultCard';
import InvestigationErrorPanel from '../../components/error/InvestigationErrorPanel';
import CancelScanButton from '../../components/common/CancelScanButton';

export default function RomanceScam() {
  const [quotaAvailable, setQuotaAvailable] = useState(true);

  useEffect(() => {
    api.getQuotaStatus().then(status => {
      setQuotaAvailable(status.romance !== false);
    }).catch(err => console.error("Failed to check quota", err));
  }, []);

  const { startModuleScan, processingState, currentInvestigation, setCurrentInvestigation, setProcessingState } = useInvestigation();
  // Chat text and profile image are tracked SEPARATELY (not as a single
  // selectedPayload that gets overwritten) so a user can provide both a
  // chat log AND a profile image and have them analyzed together, with
  // each input's own individual result shown afterward.
  const [chatPayload, setChatPayload] = useState(null);   // { data: string, name, size } from chat/screenshot text tabs
  const [imagePayload, setImagePayload] = useState(null); // { data: File, name, size } from images/screenshot tabs
  const [activeTab, setActiveTab] = useState('chat');

  const handlePayloadLoaded = (payload) => {
    if (payload.type === 'file') {
      setImagePayload(payload);
    } else {
      // text or url payload -> treated as chat/profile text
      setChatPayload(payload);
    }
  };

  const handleStartAnalysis = () => {
    if (!chatPayload && !imagePayload) return;
    startModuleScan('Romance Scam', {
      type: 'romance_combined',
      chatText: chatPayload ? chatPayload.data : '',
      imageFile: imagePayload ? imagePayload.data : null,
      name: [chatPayload?.name, imagePayload?.name].filter(Boolean).join(' + ') || 'Romance Scan',
      size: (chatPayload?.size || 0) + (imagePayload?.size || 0),
    });
  };

  const handleCancelScan = () => {
    setChatPayload(null);
    setImagePayload(null);
  };

  const handleReset = () => {
    setChatPayload(null);
    setImagePayload(null);
    setCurrentInvestigation(null);
    setProcessingState({ status: 'idle', progress: 0, activeStep: '', module: '', error: null, errorStatus: null });
  };

  const tabs = [
    { id: 'chat', label: 'Chat Export', icon: FiFileText },
    { id: 'images', label: 'Images', icon: FiImage },
    { id: 'social', label: 'Social Profile URL', icon: FiLink },
    { id: 'screenshot', label: 'Dating App Screenshot', icon: FiCamera },
  ];

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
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
        }}>Identity & Emotion Classifier</span>
        <h1 style={{ color: '#FFFFFF', fontSize: '2.5rem', fontWeight: '700', marginBottom: '8px' }}>Romance Scam Detection</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', maxW: '650px', margin: 0 }}>
          Inspects chat logs, dating profiles, and images. Tracks emotional manipulation hooks, wire transfer solicitations, and coercive timelines.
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
                <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '16px', overflowX: 'auto' }}>
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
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
                        {tab.label}
                      </button>
                    )
                  })}
                </div>

                {activeTab === 'chat' && (
                  <div>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Paste or Upload Chat Log</h4>
                    <UploadZone
                      onPayloadLoaded={handlePayloadLoaded}
                      allowText={true}
                      textPlaceholder="Paste the conversation/chat log text here..."
                      inputKind="chat_log"
                    />
                    {chatPayload && (
                      <p style={{ color: 'var(--accent-emerald)', fontSize: '0.8rem', marginTop: '10px' }}>
                        ✓ Chat text captured ({chatPayload.name})
                      </p>
                    )}
                  </div>
                )}
                {activeTab === 'images' && (
                  <div>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Upload Suspicious Photos</h4>
                    <UploadZone
                      onPayloadLoaded={handlePayloadLoaded}
                      acceptedFormats={['.png', '.jpg', '.jpeg']}
                      maxSizeMB={10}
                      inputKind="profile_image"
                    />
                    {imagePayload && (
                      <p style={{ color: 'var(--accent-emerald)', fontSize: '0.8rem', marginTop: '10px' }}>
                        ✓ Image captured ({imagePayload.name})
                      </p>
                    )}
                  </div>
                )}
                {activeTab === 'social' && (
                  <div>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Social Media Profile</h4>
                    <UploadZone
                      onPayloadLoaded={handlePayloadLoaded}
                      allowUrl={true}
                      urlPlaceholder="Enter profile URL (Instagram, Facebook, Tinder)..."
                      inputKind="profile_url"
                    />
                  </div>
                )}
                {activeTab === 'screenshot' && (
                  <div>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Dating App Screenshot</h4>
                    <UploadZone
                      onPayloadLoaded={handlePayloadLoaded}
                      acceptedFormats={['.png', '.jpg', '.jpeg']}
                      maxSizeMB={10}
                      inputKind="profile_image"
                    />
                  </div>
                )}
              </GlassCard>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              {(chatPayload || imagePayload) ? (
                <m.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <GlassCard hoverable={false}>
                    <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', marginBottom: '16px' }}>Identity Payload Mapped</h4>

                    {chatPayload && (
                      <div style={{
                        background: 'rgba(255,255,255,0.02)',
                        padding: '16px',
                        borderRadius: '8px',
                        marginBottom: '12px',
                        border: '1px solid rgba(255,255,255,0.03)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                          <FiFileText style={{ color: 'var(--primary-gold)', fontSize: '18px' }} />
                          <h5 style={{ color: '#FFFFFF', fontSize: '0.95rem', margin: 0, wordBreak: 'break-all' }}>{chatPayload.name}</h5>
                        </div>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Chat / Conversation Text</span>
                      </div>
                    )}

                    {imagePayload && (
                      <div style={{
                        background: 'rgba(255,255,255,0.02)',
                        padding: '16px',
                        borderRadius: '8px',
                        marginBottom: '20px',
                        border: '1px solid rgba(255,255,255,0.03)'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                          <FiHeart style={{ color: 'var(--primary-gold)', fontSize: '20px' }} />
                          <h5 style={{ color: '#FFFFFF', fontSize: '0.95rem', margin: 0, wordBreak: 'break-all' }}>{imagePayload.name}</h5>
                        </div>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Profile Image</span>
                      </div>
                    )}

                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px' }}>
                      {chatPayload && imagePayload
                        ? 'Both inputs will be analyzed independently, then a combined verdict shown.'
                        : 'You can add the other input type (chat text or image) before starting, or analyze this one alone.'}
                    </p>

                    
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
                      Start Deep Sentiment Analysis
                    </button>
                  </GlassCard>
                </m.div>
              ) : (
                <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', minHeight: '220px', textAlign: 'center' }}>
                  <FiHeart style={{ fontSize: '36px', color: 'rgba(255,255,255,0.1)', margin: '0 auto 12px auto' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
                    Please load chat histories, social profile links, or photos to analyze emotion and behavior.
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
            <h3 style={{ color: '#FFFFFF', fontSize: '1.4rem', marginBottom: '8px' }}>Executing Emotion & Behavior Detection</h3>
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
