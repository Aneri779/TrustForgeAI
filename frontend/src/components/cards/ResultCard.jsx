import React, { useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiDownload, FiCheck, FiAlertTriangle, FiInfo, FiChevronRight, FiChevronDown, FiClock, FiRefreshCw, FiFileText, FiShield } from 'react-icons/fi';
import GlassCard from './GlassCard';
import { PrimaryButton, SecondaryButton } from '../buttons/Buttons';
import { TrustGauge } from '../charts/Charts';

// Reusable Expandable Evidence Card
function ExpandableCard({ title, icon: Icon, defaultOpen = false, accentColor = 'var(--primary-gold)', children }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <GlassCard hoverable={false} style={{
      border: isOpen ? `1px solid ${accentColor}22` : '1px solid rgba(255,255,255,0.04)',
      transition: 'border-color 0.3s ease'
    }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
          color: '#FFFFFF'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {Icon && <Icon style={{ color: accentColor, fontSize: '18px' }} />}
          <h4 style={{ fontSize: '1.05rem', fontWeight: '600', margin: 0, color: '#FFFFFF' }}>{title}</h4>
        </div>
        <m.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.25 }}
          style={{ color: 'var(--text-secondary)', fontSize: '18px', display: 'flex' }}
        >
          <FiChevronDown />
        </m.div>
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
          >
            <div style={{ paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.04)', marginTop: '14px' }}>
              {children}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
}

export default function ResultCard({ investigation, onReset }) {
  if (!investigation) return null;

  const { fileName, fileType, fileSize, date, status, riskScore, module, verdict, summary, results, timeline, intention, classification } = investigation;
  const cls = classification || (results && results.classification) || {};
  const displayIntention = intention || cls.intention || 'Not determined';
  const trustScoreVal = (results && results.trustScore) ?? cls.trust_score;
  const riskScoreVal = (results && results.riskScore) ?? cls.risk_score;

  // ── Voice Clone: derive case-specific recommendation text from the 4-class verdict ──
  const getVoiceRecommendation = () => {
    const vBy = (cls.voice_by || '').toLowerCase();
    const vAuth = (cls.voice_authenticity || '').toLowerCase();
    if (vBy === 'human' && vAuth === 'real') {
      return {
        label: '✅ PROCEED — Authentic Human Voice',
        text: 'This audio is consistent with a genuine, unaltered human voice. No clone indicators were detected. You can proceed with confidence. No further verification is required unless additional context raises concern.',
        color: 'var(--accent-emerald)'
      };
    }
    if (vBy === 'human' && vAuth === 'fake') {
      return {
        label: '⚠️ DO NOT PROCEED — Manipulated Voice',
        text: 'This audio originates from a real human but shows clear signs of tampering, splicing, or pitch manipulation. Do not take any action based on this voice. Verify the caller\'s identity through a completely separate and trusted channel (e.g., call them back on a known number) before acting.',
        color: 'var(--warning-gold)'
      };
    }
    if (vBy === 'ai' && vAuth === 'real') {
      return {
        label: '⚠️ CAUTION — AI-Generated Voice (Non-Clone)',
        text: 'This is an AI-generated or text-to-speech voice with no attempt to impersonate a specific person. It may be an automated system or AI assistant. If this voice claims to represent a real individual or asks for sensitive action, independently verify their identity before trusting the request.',
        color: 'var(--warning-gold)'
      };
    }
    if (vBy === 'ai' && vAuth === 'fake') {
      return {
        label: '🚨 CRITICAL ALERT — AI Voice Clone Detected',
        text: 'This audio is an AI-generated voice clone actively impersonating a real person. This is a high-risk scam pattern commonly used in financial fraud and identity theft. Do NOT proceed. Do NOT transfer money, share passwords, or take any action. Report this clip to the relevant authority or platform immediately.',
        color: 'var(--danger-red)'
      };
    }
    // Fallback
    return {
      label: 'Security Recommendation',
      text: results?.recommendations || summary || 'Verify the identity of the caller through a separate, trusted channel before taking any action.',
      color: 'var(--primary-gold)'
    };
  };
  const voiceRec = module === 'Voice Clone' ? getVoiceRecommendation() : null;

  // ── Voice Clone: parse evidence array into individual bullets ──
  const voiceEvidenceBullets = (() => {
    if (module !== 'Voice Clone') return null;
    const raw = results?.evidence;
    if (!raw) return [];
    // Could be a string joined by '; ' or an actual array
    if (Array.isArray(raw)) return raw;
    return raw.split(/;\s*/).filter(Boolean);
  })();

  const isDangerous = status === 'Dangerous';
  const isSuspicious = status === 'Suspicious';

  let statusColor = 'var(--accent-emerald)';
  let statusBG = 'rgba(63, 203, 137, 0.1)';
  let statusLabel = 'SAFE';
  if (isDangerous) {
    statusColor = 'var(--danger-red)';
    statusBG = 'rgba(239, 68, 68, 0.1)';
    statusLabel = 'HIGH RISK';
  } else if (isSuspicious) {
    statusColor = 'var(--warning-gold)';
    statusBG = 'rgba(215, 169, 74, 0.1)';
    statusLabel = 'SUSPICIOUS';
  }

  // Handle Export Actions (PDF/CSV Mock)
  const handleExportPDF = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(investigation, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `TrustForge_Report_${investigation.id}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}
    >
      {/* ═══ Header Card (Executive Summary removed for Voice Clone) ═══ */}
      <GlassCard hoverable={false}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <span style={{
                color: 'var(--primary-gold)',
                fontSize: '0.8rem',
                fontFamily: 'monospace',
                fontWeight: '600'
              }}>{investigation.id}</span>
              <span style={{
                color: statusColor,
                background: statusBG,
                padding: '3px 10px',
                borderRadius: '4px',
                fontSize: '0.75rem',
                fontWeight: '700',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}>{statusLabel}</span>
            </div>
            <h2 style={{ fontSize: '1.8rem', color: '#FFFFFF', marginBottom: '8px' }}>{verdict}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: 0 }}>
              Module: <strong style={{ color: '#FFFFFF' }}>{module} Detection</strong> &bull; Payload: {fileName} ({fileSize})
            </p>
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <SecondaryButton onClick={onReset} icon={FiRefreshCw}>Re-run Scan</SecondaryButton>
            <PrimaryButton icon={FiDownload} onClick={handleExportPDF}>Export PDF</PrimaryButton>
          </div>
        </div>

        {/* Executive Summary — removed for all modules (forensic metrics + recommendations cover this) */}
      </GlassCard>

      {/* ═══ Main Breakdown Section ═══ */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '24px'
      }}>
        {/* Left Column: Trust index and metrics */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Score Gauges */}
          <GlassCard hoverable={false} style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', margin: 0, textAlign: 'left', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FiInfo style={{ color: 'var(--primary-gold)' }} />
              AI Trust Assessment
            </h4>
            <TrustGauge score={100 - riskScore} />
            {/* Summary paragraph below gauge removed for all modules — forensic metrics cover this */}
          </GlassCard>

          {/* ═══ Expandable Evidence Cards ═══ */}

          {/* Forensic Telemetry Metrics (Expandable) */}
          <ExpandableCard title="Forensic Telemetry Metrics" icon={FiShield} defaultOpen={true} accentColor={statusColor}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Voice specific */}
              {module === 'Voice Clone' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Voice By</span>
                    <span style={{ color: (cls.voice_by || '').toLowerCase() === 'ai' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.voice_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Voice Authenticity</span>
                    <span style={{ color: (cls.voice_authenticity || '').toLowerCase() === 'fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {cls.voice_authenticity ? cls.voice_authenticity.charAt(0).toUpperCase() + cls.voice_authenticity.slice(1).toLowerCase() : 'Unknown'}
                    </span>
                  </div>
                  {/* Intention — full width block so the full sentence is readable */}
                  <div style={{
                    borderBottom: '1px solid rgba(255,255,255,0.03)',
                    paddingBottom: '12px'
                  }}>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', display: 'block', marginBottom: '6px' }}>What This Audio Intends</span>
                    <div style={{
                      padding: '10px 12px',
                      background: 'rgba(255,255,255,0.025)',
                      borderLeft: '3px solid var(--primary-gold)',
                      borderRadius: '0 6px 6px 0',
                      color: '#FFFFFF',
                      fontSize: '0.88rem',
                      lineHeight: '1.55'
                    }}>
                      {displayIntention}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>
                </>
              )}

              {/* Deepfake specific */}
              {module === 'Deepfake' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Video By</span>
                    <span style={{ color: (cls.video_by || '').toLowerCase() === 'ai' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.video_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Video Authenticity</span>
                    <span style={{ color: (cls.video_authenticity || '').toLowerCase() === 'fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {cls.video_authenticity ? cls.video_authenticity.charAt(0).toUpperCase() + cls.video_authenticity.slice(1).toLowerCase() : 'Unknown'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Frames Analyzed</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{cls.frames_analyzed ?? 'N/A'}</span>
                  </div>
                </>
              )}

              {/* Banking specific */}
              {module === 'Banking' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Input Type</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600', textTransform: 'capitalize' }}>{cls.input_type || 'sms'}</span>
                  </div>
                  {/* Content By: SMS and Image inputs (URL doesn't have an author model) */}
                  {cls.input_type !== 'url' && (cls.image_by || cls.sms_by) && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Content By</span>
                      <span style={{ color: ((cls.image_by || cls.sms_by || '').toLowerCase() === 'ai') ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', textTransform: 'capitalize' }}>
                        {cls.image_by || cls.sms_by}
                      </span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                    <span style={{ color: (cls.sms_authenticity || cls.url_authenticity || cls.image_authenticity || '').toLowerCase() === 'fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {cls.sms_authenticity || cls.url_authenticity || cls.image_authenticity || 'Unknown'}
                    </span>
                  </div>
                  {cls.image_by && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Image By</span>
                      <span style={{ color: cls.image_by === 'AI' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.image_by}</span>
                    </div>
                  )}
                  {cls.url_by && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>URL By</span>
                      <span style={{ color: cls.url_by === 'AI' ? 'var(--danger-red)' : cls.url_by === 'Human' ? 'var(--accent-emerald)' : 'var(--text-secondary)', fontWeight: '600' }}>{cls.url_by}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Detected Phishing Domains</span>
                    {results.detectedUrls?.length > 0 ? (
                      results.detectedUrls.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--danger-red)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{url}</a>
                      ))
                    ) : (
                      <span style={{ color: 'var(--accent-emerald)', fontSize: '0.85rem' }}>No blacklisted URLs found</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>
                </>
              )}

              {/* Romance specific */}
              {module === 'Romance' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Profile By</span>
                    <span style={{ color: (cls.profile_by || '').toLowerCase() === 'ai' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.profile_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                    <span style={{ color: (cls.authenticity || '').toUpperCase() === 'FAKE' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {(cls.authenticity || '').toUpperCase() === 'FAKE' ? 'Fake' : (cls.authenticity || '').toUpperCase() === 'REAL' ? 'Real' : 'Unknown'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>

                  {/* Individual per-input results -- shown only for whichever
                      input(s) were actually submitted, each reflecting ONLY
                      that input's own analysis (not the combined verdict). */}
                  {cls.chat_result?.present && (
                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.08)' }}>
                      <h5 style={{ color: 'var(--primary-gold)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>Chat Result (individual)</h5>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Verdict</span>
                        <span style={{ color: cls.chat_result.classification === 'SCAM' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {cls.chat_result.classification || 'Unknown'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Text By</span>
                        <span style={{ color: (cls.chat_result.origin || '').toUpperCase() === 'AI' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {((cls.chat_result.origin || '').toUpperCase() === 'AI' ? 'AI' : 'Human')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Authenticity</span>
                        <span style={{ color: ((cls.chat_result.authenticity || '').toUpperCase() === 'FAKE' || cls.chat_result.classification === 'SCAM') ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {(((cls.chat_result.authenticity || '').toUpperCase() === 'FAKE' || cls.chat_result.classification === 'SCAM') ? 'Fake' : 'Real')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Trust Score</span>
                        <span style={{ color: '#FFFFFF', fontWeight: '600', fontSize: '0.85rem' }}>{cls.chat_result.trust_score ?? 'N/A'}%</span>
                      </div>
                    </div>
                  )}

                  {cls.image_result?.present && (
                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed rgba(255,255,255,0.08)' }}>
                      <h5 style={{ color: 'var(--primary-gold)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>Profile Image Result (individual)</h5>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Verdict</span>
                        <span style={{ color: cls.image_result.classification === 'FAKE' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {cls.image_result.classification || 'Unknown'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Image By</span>
                        <span style={{ color: (cls.image_result.origin || '').toUpperCase() === 'AI' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {((cls.image_result.origin || '').toUpperCase() === 'AI' ? 'AI' : 'Human')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '4px' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Authenticity</span>
                        <span style={{ color: ((cls.image_result.authenticity || '').toUpperCase() === 'FAKE' || cls.image_result.classification === 'FAKE') ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', fontSize: '0.85rem' }}>
                          {(((cls.image_result.authenticity || '').toUpperCase() === 'FAKE' || cls.image_result.classification === 'FAKE') ? 'Fake' : 'Real')}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Trust Score</span>
                        <span style={{ color: '#FFFFFF', fontWeight: '600', fontSize: '0.85rem' }}>{cls.image_result.trust_score ?? 'N/A'}%</span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Recruitment specific */}
              {module === 'Recruitment' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Input Type</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600', textTransform: 'capitalize', textAlign: 'right', maxWidth: '60%' }}>
                      {((results?.requestedInputKind && results.requestedInputKind.includes('offer')) ? 'Offer Letter' : (cls.input_type || 'job_description')).replace(/_and_/g, ' + ').replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Content By</span>
                    <span style={{ color: (cls.content_by || '').toLowerCase() === 'ai' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.content_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                    <span style={{ color: (cls.authenticity || '').toUpperCase() === 'FAKE' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {(cls.authenticity || '').toUpperCase() === 'FAKE' ? 'Fake' : (cls.authenticity || '').toUpperCase() === 'REAL' ? 'Real' : 'Unknown'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>
                </>
              )}

              {/* APK specific */}
              {module === 'APK' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>File Status</span>
                    <span style={{
                      color: (cls.file_status || '').toLowerCase() === 'malware'
                        ? 'var(--danger-red)'
                        : (cls.file_status || '').toLowerCase().includes('failed') || (cls.file_status || '').toLowerCase().includes('unknown')
                          ? 'var(--warning-gold)'
                          : 'var(--accent-emerald)',
                      fontWeight: '600'
                    }}>
                      {cls.file_status || 'Unknown'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Analysis Engine</span>
                    <span style={{ color: 'var(--primary-gold)', fontWeight: '600', fontSize: '0.82rem' }}>Groq LLM (llama-3.3-70b)</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600' }}>{riskScoreVal != null ? `${riskScoreVal}%` : 'N/A'}</span>
                  </div>
                </>
              )}
            </div>
          </ExpandableCard>

          {/* Extracted Evidence (Expandable) */}
          <ExpandableCard title="Extracted Evidence" icon={FiFileText} defaultOpen={module === 'Voice Clone'} accentColor="var(--primary-gold)">
            {module === 'Voice Clone' && voiceEvidenceBullets && voiceEvidenceBullets.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {voiceEvidenceBullets.map((point, i) => (
                  <div key={i} style={{
                    display: 'flex',
                    gap: '10px',
                    alignItems: 'flex-start',
                    padding: '10px 12px',
                    background: 'rgba(255,255,255,0.02)',
                    borderRadius: '6px',
                    borderLeft: '3px solid var(--primary-gold)'
                  }}>
                    <span style={{ color: 'var(--primary-gold)', fontWeight: '700', fontSize: '0.85rem', flexShrink: 0 }}>{i + 1}.</span>
                    <span style={{ color: 'var(--text-white)', fontSize: '0.88rem', lineHeight: '1.55' }}>{point.trim()}</span>
                  </div>
                ))}
              </div>
            ) : module === 'Voice Clone' ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, fontStyle: 'italic' }}>
                No specific acoustic evidence was extracted for this recording.
              </p>
            ) : (
              <p style={{ color: 'var(--text-white)', fontSize: '0.9rem', lineHeight: '1.6', margin: 0 }}>
                {results.evidence}
              </p>
            )}
          </ExpandableCard>
        </div>

        {/* Right Column: Recommendations and Pipeline timeline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Recommendations Box (Expandable) */}
          <ExpandableCard
            title="Security Recommendations"
            icon={FiAlertTriangle}
            defaultOpen={true}
            accentColor={module === 'Voice Clone' ? (voiceRec?.color || statusColor) : statusColor}
          >
            {module === 'Voice Clone' && voiceRec ? (
              <>
                {/* Case verdict label */}
                <div style={{
                  display: 'inline-block',
                  padding: '4px 12px',
                  borderRadius: '4px',
                  background: `${voiceRec.color}18`,
                  border: `1px solid ${voiceRec.color}44`,
                  color: voiceRec.color,
                  fontWeight: '700',
                  fontSize: '0.82rem',
                  letterSpacing: '0.03em',
                  marginBottom: '14px'
                }}>
                  {voiceRec.label}
                </div>
                {/* Plain-language recommendation */}
                <p style={{ color: 'var(--text-white)', fontSize: '0.92rem', lineHeight: '1.65', margin: '0 0 16px 0' }}>
                  {voiceRec.text}
                </p>
                {/* What this means for you */}
                <div style={{
                  background: 'rgba(255,255,255,0.02)',
                  borderLeft: `3px solid ${voiceRec.color}`,
                  padding: '12px 14px',
                  borderRadius: '0 8px 8px 0',
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                  lineHeight: '1.5'
                }}>
                  <strong style={{ color: 'var(--text-white)' }}>What does this mean?</strong><br />
                  Voice By: <strong style={{ color: (cls.voice_by || '').toLowerCase() === 'ai' ? 'var(--danger-red)' : 'var(--accent-emerald)' }}>{cls.voice_by || 'Unknown'}</strong>
                  &nbsp;·&nbsp;
                  Authenticity: <strong style={{ color: (cls.voice_authenticity || '').toLowerCase() === 'fake' ? 'var(--danger-red)' : 'var(--accent-emerald)' }}>{cls.voice_authenticity ? cls.voice_authenticity.charAt(0).toUpperCase() + cls.voice_authenticity.slice(1).toLowerCase() : 'Unknown'}</strong>
                  &nbsp;·&nbsp;
                  Trust Score: <strong style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)' }}>{trustScoreVal != null ? `${trustScoreVal}%` : 'N/A'}</strong>
                </div>
              </>
            ) : (
              <>
                <p style={{ color: 'var(--text-white)', fontSize: '0.9rem', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                  {results.recommendations}
                </p>
                <div style={{
                  background: 'rgba(255, 255, 255, 0.02)',
                  borderLeft: `3px solid ${statusColor}`,
                  padding: '12px',
                  borderRadius: '0 8px 8px 0',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: '1.4'
                }}>
                  <strong>Security Protocol Notice:</strong> File hash has been recorded to TrustForge AI database. Share report files only via cryptographic channels.
                </div>
              </>
            )}
          </ExpandableCard>

          {/* Workflow Scanning Execution Timeline (Expandable) */}
          <ExpandableCard title="Scanning Chain of Custody" icon={FiClock} defaultOpen={true} accentColor="var(--primary-gold)">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative', paddingLeft: '24px' }}>
              {/* Timeline center line */}
              <div style={{
                position: 'absolute',
                left: '7px',
                top: '6px',
                bottom: '6px',
                width: '2px',
                background: 'rgba(255, 255, 255, 0.05)'
              }} />

              {timeline?.map((step, idx) => (
                <div key={idx} style={{ position: 'relative' }}>
                  {/* Timeline circle node */}
                  <div style={{
                    position: 'absolute',
                    left: '-23px',
                    top: '3px',
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    background: idx === timeline.length - 1 ? 'var(--accent-emerald)' : 'rgba(255,255,255,0.1)',
                    border: '3px solid var(--bg-primary)',
                    boxShadow: idx === timeline.length - 1 ? '0 0 8px var(--accent-emerald)' : 'none'
                  }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{
                      color: idx === timeline.length - 1 ? '#FFFFFF' : 'var(--text-secondary)',
                      fontSize: '0.9rem',
                      fontWeight: idx === timeline.length - 1 ? '600' : '400'
                    }}>{step.event}</span>
                    <span style={{ color: 'var(--primary-gold)', fontSize: '0.75rem', fontFamily: 'monospace' }}>{step.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </ExpandableCard>
        </div>
      </div>
    </m.div>
  );
}
