import React, { useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiDownload, FiCheck, FiAlertTriangle, FiInfo, FiChevronDown, FiClock, FiRefreshCw, FiFileText, FiShield } from 'react-icons/fi';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton, SecondaryButton } from '../buttons/Buttons';
import { TrustGauge } from '../charts/Charts';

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

export default function CommonReport({ investigation, onReset }) {
  if (!investigation) return null;

  const { fileName, fileType, fileSize, date, status, riskScore, module, verdict, summary, results, timeline, intention, classification } = investigation;
  const cls = classification || (results && results.classification) || {};
  // Intention: prefer top-level investigation.intention, then cls.intention.
  // Never fall back to 'Not determined' if API returned a real value.
  const displayIntention = intention || cls.intention || results?.intention || 'Not determined';
  const trustScoreValRaw = (results && results.trustScore) ?? cls.trust_score;
  const trustScoreVal = Number.isFinite(trustScoreValRaw) ? trustScoreValRaw : parseFloat(trustScoreValRaw);
  const trustScoreDisplay = Number.isFinite(trustScoreVal) ? trustScoreVal.toFixed(2) : 'N/A';
  const riskScoreValRaw = (results && results.riskScore) ?? cls.risk_score ?? riskScore;
  const riskScoreVal = Number.isFinite(riskScoreValRaw) ? riskScoreValRaw : parseFloat(riskScoreValRaw);
  const riskScoreDisplay = Number.isFinite(riskScoreVal) ? riskScoreVal.toFixed(2) : 'N/A';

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

  const handleExportPDF = () => {
    const now = new Date().toLocaleString();
    const safeStr = (v) => v !== undefined && v !== null ? String(v) : 'N/A';
    const resultsSection = results ? Object.entries(results)
      .filter(([k, v]) => typeof v !== 'object' && v !== undefined && v !== null)
      .map(([k, v]) => `<tr><td style="padding:6px 12px;color:#a0aec0;border-bottom:1px solid #2d3748;">${k.replace(/_/g, ' ')}</td><td style="padding:6px 12px;color:#e2e8f0;border-bottom:1px solid #2d3748;font-weight:600;">${v}</td></tr>`)
      .join('') : '';
    const timelineSection = timeline ? timeline.map((step, i) =>
      `<div style="padding:8px 0;border-bottom:1px solid #2d3748;"><span style="color:#e2e8f0;">${safeStr(step.event)}</span><span style="float:right;color:#c8a45a;font-size:0.8rem;">${safeStr(step.time)}</span></div>`
    ).join('') : '<p style="color:#a0aec0;">No timeline data.</p>';

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TrustForge AI — Forensic Report ${safeStr(investigation.id)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0a0f0a; color: #e2e8f0; padding: 40px; }
    .header { border-bottom: 2px solid #c8a45a; padding-bottom: 24px; margin-bottom: 32px; }
    .logo { font-size: 1.6rem; font-weight: 700; color: #c8a45a; letter-spacing: -0.02em; }
    .logo span { color: #fff; }
    .report-id { font-family: monospace; color: #c8a45a; font-size: 0.85rem; margin-top: 4px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 4px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; margin-left: 12px; }
    .badge-danger { background: rgba(239,68,68,0.15); color: #ef4444; }
    .badge-warn { background: rgba(215,169,74,0.15); color: #d7a94a; }
    .badge-safe { background: rgba(63,203,137,0.15); color: #3fcb89; }
    h1 { font-size: 2rem; color: #fff; margin: 12px 0 8px 0; }
    h2 { font-size: 1.2rem; color: #c8a45a; margin: 0 0 16px 0; font-weight: 600; }
    .section { background: #111b11; border: 1px solid #2d3748; border-radius: 8px; padding: 24px; margin-bottom: 20px; }
    .summary-box { background: #0f1c0f; border-left: 3px solid ${statusColor}; padding: 14px 18px; border-radius: 0 8px 8px 0; margin-top: 16px; line-height: 1.6; color: #e2e8f0; }
    table { width: 100%; border-collapse: collapse; }
    .meta-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2d3748; }
    .meta-label { color: #a0aec0; }
    .meta-val { color: #e2e8f0; font-weight: 600; }
    .footer { margin-top: 40px; border-top: 1px solid #2d3748; padding-top: 16px; font-size: 0.8rem; color: #4a5568; }
    @media print { body { background: #fff; color: #111; } .section { border: 1px solid #ccc; background: #f9f9f9; } h2 { color: #b8860b; } .logo { color: #b8860b; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo"><span>TrustForge</span> AI</div>
    <div class="report-id">Report ID: ${safeStr(investigation.id)} &bull; Generated: ${now}</div>
    <h1>${safeStr(verdict)}
      <span class="badge ${isDangerous ? 'badge-danger' : isSuspicious ? 'badge-warn' : 'badge-safe'}">${statusLabel}</span>
    </h1>
    <p style="color:#a0aec0;">Module: <strong style="color:#fff;">${safeStr(module)} Detection</strong> &bull; Payload: ${safeStr(fileName)} (${safeStr(fileSize)}) &bull; Date: ${safeStr(date)}</p>
  </div>

  <div class="section">
    <h2>Executive Summary</h2>
    <div class="summary-box">${safeStr(summary)}</div>
  </div>

  <div class="section">
    <h2>Risk Assessment</h2>
    <div class="meta-row"><span class="meta-label">Risk Score</span><span class="meta-val" style="color:${isDangerous ? '#ef4444' : isSuspicious ? '#d7a94a' : '#3fcb89'}">${safeStr(riskScore)}%</span></div>
    <div class="meta-row"><span class="meta-label">Trust Score</span><span class="meta-val">${trustScoreDisplay}%</span></div>
    <div class="meta-row"><span class="meta-label">Status</span><span class="meta-val">${safeStr(status)}</span></div>
    <div class="meta-row"><span class="meta-label">Verdict</span><span class="meta-val">${safeStr(verdict)}</span></div>
  </div>

  ${resultsSection ? `<div class="section"><h2>Forensic Telemetry Metrics</h2><table>${resultsSection}</table></div>` : ''}

  <div class="section">
    <h2>Security Recommendations</h2>
    <p style="line-height:1.6;color:#e2e8f0;">${safeStr(results?.recommendations)}</p>
  </div>

  <div class="section">
    <h2>Scanning Chain of Custody</h2>
    ${timelineSection}
  </div>

  <div class="footer">
    TrustForge AI &mdash; Forensic Intelligence Platform &bull; Report generated on ${now} &bull; Confidential
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrustForge_Report_${investigation.id || 'scan'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <m.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, staggerChildren: 0.1 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}
    >
      <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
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
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', margin: '0 0 16px 0' }}>
              Module: <strong style={{ color: '#FFFFFF' }}>{module} Detection</strong> &bull; Payload: {fileName} ({fileSize})
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <PrimaryButton icon={FiDownload} onClick={handleExportPDF}>Export PDF</PrimaryButton>
              {onReset && (
                <SecondaryButton icon={FiRefreshCw} onClick={onReset}>Re-scan</SecondaryButton>
              )}
            </div>
          </div>
        </div>

        {/* Forensic Pipeline Timeline removed for all modules — forensic metrics + recommendations cover this */}
      </GlassCard>
      </m.div>

      <m.div 
        variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '24px'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
          <GlassCard hoverable={false} style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.1rem', margin: 0, textAlign: 'left', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FiInfo style={{ color: 'var(--primary-gold)' }} />
              AI Trust Assessment
            </h4>
            <TrustGauge score={100 - riskScore} />
            {/* Summary paragraph below gauge removed for all modules */}
          </GlassCard>
          </m.div>

          <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
          <ExpandableCard title="Forensic Telemetry Metrics" icon={FiShield} defaultOpen={true} accentColor={statusColor}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {module === 'Voice Clone' && results && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Voice By</span>
                    <span style={{ color: cls.voice_by === 'AI' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.voice_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Voice Authenticity</span>
                    <span style={{ color: (cls.voice_authenticity || '').toString().toLowerCase() === 'fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', textTransform: 'capitalize' }}>{cls.voice_authenticity || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}

              {module === 'Deepfake' && results && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Video By</span>
                    <span style={{ color: cls.video_by === 'AI' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.video_by || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Video Authenticity</span>
                    <span style={{ color: cls.video_authenticity === 'Fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.video_authenticity || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}

              {(module === 'Banking' || module === 'Banking Scam') && results && (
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
                  {/* URL Authenticity: only for URL inputs */}
                  {cls.input_type === 'url' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>URL Authenticity</span>
                      <span style={{ color: cls.url_authenticity === 'Fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                        {cls.url_authenticity || 'Unknown'}
                      </span>
                    </div>
                  )}
                  {/* SMS / Image authenticity (non-URL inputs) */}
                  {cls.input_type !== 'url' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                      <span style={{ color: (cls.sms_authenticity || cls.image_authenticity) === 'Fake' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                        {cls.sms_authenticity || cls.image_authenticity || 'Unknown'}
                      </span>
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}

              {(module === 'Romance' || module === 'Romance Scam') && results && (

                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    {/* Label depends on what was actually scanned */}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {cls.input_type === 'chat_log' ? 'Chat Log By' : cls.input_type === 'profile_image' ? 'Profile Image By' : 'Profile By'}
                    </span>
                    <span style={{ color: ((cls.profile_by || '').toString().toLowerCase() === 'ai' || (cls.case || '').toLowerCase().includes('ai')) ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', textTransform: 'capitalize' }}>
                      {(((cls.profile_by || '').toString().toLowerCase() === 'ai' || (cls.case || '').toLowerCase().includes('ai')) ? 'AI' : 'Human')}
                      {cls.source_band && cls.source_band !== 'high' && (
                        <span style={{ display: 'block', color: 'var(--warning-gold)', fontSize: '0.7rem', fontWeight: '400', textTransform: 'none' }}>
                          {cls.source_band === 'medium' ? 'Moderate confidence' : 'Low confidence'} -- see Extracted Evidence for why
                        </span>
                      )}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                    <span style={{ color: ((cls.authenticity || '').toUpperCase() === 'FAKE' || (cls.case || '').toLowerCase().includes('fake')) ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {(((cls.authenticity || '').toUpperCase() === 'FAKE' || (cls.case || '').toLowerCase().includes('fake')) ? 'Fake' : 'Real')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}

              {(module === 'Recruitment' || module === 'Recruitment Scam') && results && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Input Type</span>
                    <span style={{ color: '#FFFFFF', fontWeight: '600', textTransform: 'capitalize', textAlign: 'right', maxWidth: '60%' }}>
                      {((results?.requestedInputKind && results.requestedInputKind.includes('offer')) ? 'Offer Letter' : (cls.input_type || 'job_description')).replace(/_and_/g, ' + ').replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Content By</span>
                    <span style={{ color: ((cls.content_by || '').toString().toLowerCase() === 'ai' || (cls.case || '').toLowerCase().includes('ai')) ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600', textTransform: 'capitalize' }}>
                      {(((cls.content_by || '').toString().toLowerCase() === 'ai' || (cls.case || '').toLowerCase().includes('ai')) ? 'AI' : 'Human')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Authenticity</span>
                    <span style={{ color: ((cls.authenticity || '').toUpperCase() === 'FAKE' || (cls.case || '').toLowerCase().includes('fake')) ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>
                      {(((cls.authenticity || '').toUpperCase() === 'FAKE' || (cls.case || '').toLowerCase().includes('fake')) ? 'Fake' : 'Real')}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}

              {module === 'APK' && results && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>File Status</span>
                    <span style={{ color: cls.file_status === 'Malware' ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{cls.file_status || 'Unknown'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Intention</span>
                    <span style={{ color: '#FFFFFF', textAlign: 'right', fontSize: '0.85rem', maxWidth: '60%' }}>{displayIntention}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Trust Score</span>
                    <span style={{ color: trustScoreVal > 60 ? 'var(--accent-emerald)' : 'var(--danger-red)', fontWeight: '600' }}>{trustScoreDisplay}%</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Risk Score</span>
                    <span style={{ color: riskScoreVal > 40 ? 'var(--danger-red)' : 'var(--accent-emerald)', fontWeight: '600' }}>{riskScoreDisplay}%</span>
                  </div>
                </>
              )}
            </div>
          </ExpandableCard>
          </m.div>

          <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
            <ExpandableCard title="Extracted Evidence" icon={FiFileText} defaultOpen={false} accentColor="var(--primary-gold)">
              <p style={{ color: 'var(--text-white)', fontSize: '0.9rem', lineHeight: '1.6', margin: 0 }}>
                {results?.evidence}
              </p>
            </ExpandableCard>
          </m.div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
          <ExpandableCard
            title="Security Recommendations"
            icon={FiAlertTriangle}
            defaultOpen={true}
            accentColor={statusColor}
          >
            <p style={{ color: 'var(--text-white)', fontSize: '0.9rem', lineHeight: '1.5', margin: '0 0 16px 0' }}>
              {results?.recommendations}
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
          </ExpandableCard>
          </m.div>

          <m.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
          <ExpandableCard title="Scanning Chain of Custody" icon={FiClock} defaultOpen={true} accentColor="var(--primary-gold)">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', position: 'relative', paddingLeft: '24px' }}>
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
          </m.div>
        </div>
      </m.div>
    </m.div>
  );
}
