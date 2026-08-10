import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiDownload, FiArrowLeft, FiShield, FiAlertTriangle, FiCheckCircle } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import { api } from '../../services/api';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton, SecondaryButton } from '../../components/common/Button/Buttons';
import RiskGauge from '../../components/common/Risk/RiskGauge';
import ConfidenceBar from '../../components/common/Risk/ConfidenceBar';
import styles from './Results.module.css';


export default function Results() {
  const location = useLocation();
  const navigate = useNavigate();
  const { investigations, addToast } = useInvestigation();

  // Retrieve result from state, fallback to first item in history
  const result = location.state?.result || investigations[0];

  if (!result) {
    return (
      <div className={styles.container}>
        <GlassCard className={styles.emptyCard}>
          <h3>No investigation records found.</h3>
          <PrimaryButton onClick={() => navigate('/investigation/new')}>
            Start New Scan
          </PrimaryButton>
        </GlassCard>
      </div>
    );
  }

  // Handle PDF report download
  const handleDownload = async () => {
    if (!result) return;
    
    // Log the download event to database
    try {
      await api.logDownloadHistory(result.module || 'Unknown', 'pdf');
    } catch (err) {
      console.error("Failed to log download history", err);
    }

    addToast('Generating forensic scan report...', 'info');
    
    const safeStr = (v) => v !== undefined && v !== null ? String(v) : 'N/A';
    const now = new Date().toLocaleString();
    const isDangerous = result.status === 'Dangerous';
    const isSuspicious = result.status === 'Suspicious';
    const statusColor = isDangerous ? '#ef4444' : isSuspicious ? '#d7a94a' : '#3fcb89';
    const statusLabel = isDangerous ? 'HIGH RISK' : isSuspicious ? 'SUSPICIOUS' : 'SAFE';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TrustForge AI — Forensic Report ${safeStr(result.id)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0a0f0a; color: #e2e8f0; padding: 40px; }
    .header { border-bottom: 2px solid #c8a45a; padding-bottom: 24px; margin-bottom: 32px; }
    .logo { font-size: 1.6rem; font-weight: 700; color: #c8a45a; }
    .logo span { color: #fff; }
    h1 { font-size: 2rem; color: #fff; margin: 12px 0; }
    .section { background: #111b11; border: 1px solid #2d3748; border-radius: 8px; padding: 24px; margin-bottom: 20px; }
    .summary-box { background: #0f1c0f; border-left: 3px solid ${statusColor}; padding: 14px; border-radius: 0 8px 8px 0; line-height: 1.6; }
    .meta-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2d3748; }
    .meta-label { color: #a0aec0; }
    .meta-val { color: #e2e8f0; font-weight: 600; }
    .footer { margin-top: 40px; border-top: 1px solid #2d3748; padding-top: 16px; font-size: 0.8rem; color: #4a5568; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo"><span>TrustForge</span> AI</div>
    <h1>${safeStr(result.verdict || 'Scan Results')} <span style="font-size:0.8rem; padding:4px 10px; border-radius:4px; background:${statusColor}20; color:${statusColor}">${statusLabel}</span></h1>
    <p>Report ID: ${safeStr(result.id)} &bull; Date: ${safeStr(result.date || now)}</p>
  </div>
  <div class="section">
    <h2>Executive Summary</h2>
    <div class="summary-box">${safeStr(result.summary || 'Scan successfully completed by Trust Engine.')}</div>
  </div>
  <div class="section">
    <h2>Risk Analysis</h2>
    <div class="meta-row"><span class="meta-label">Risk Score</span><span class="meta-val" style="color:${statusColor}">${safeStr(result.riskScore)}%</span></div>
    <div class="meta-row"><span class="meta-label">Trust Score</span><span class="meta-val">${100 - result.riskScore}%</span></div>
  </div>
  <div class="footer">
    TrustForge AI &mdash; Forensic Intelligence Platform &bull; Generated on ${now}
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrustForge_Report_${result.id || 'scan'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast('Download complete!', 'success');
  };

  const getRiskColor = (status) => {
    const norm = (status || '').toLowerCase();
    if (norm === 'high' || norm === 'dangerous') return () => `var(--danger-red)`;
    if (norm === 'medium' || norm === 'suspicious') return () => `var(--warning-orange)`;
    return () => `var(--safe-green)`;
  };

  const getStatusIcon = (status) => {
    const norm = (status || '').toLowerCase();
    if (norm === 'dangerous') return <FiAlertTriangle style={{ color: 'var(--danger-red)' }} />;
    if (norm === 'suspicious') return <FiShield style={{ color: 'var(--warning-orange)' }} />;
    return <FiCheckCircle style={{ color: 'var(--safe-green)' }} />;
  };

  return (
    <m.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
    >
      {/* Top Breadcrumb Actions */}
      <div className={styles.header}>
        <button onClick={() => navigate('/history')} className={styles.backBtn}>
          <FiArrowLeft /> Back to History
        </button>
        <div className={styles.headerTitleRow}>
          <div>
            <span className={styles.label}>SCAN ANALYSIS REPORT</span>
            <h1 className={styles.title}>Investigation ID: {result.id}</h1>
          </div>
          <div className={styles.actions}>
            <SecondaryButton onClick={() => navigate('/investigation/new')}>
              Re-scan
            </SecondaryButton>
            <PrimaryButton onClick={handleDownload}>
              <FiDownload style={{ marginRight: '8px' }} /> Download PDF
            </PrimaryButton>
          </div>
        </div>
      </div>

      {/* Main Results Layout Grid */}
      <div className={styles.resultsGrid}>

        {/* Left Side: Risk Gauge and Summary */}
        <div className={styles.mainCol}>
          <GlassCard className={styles.gaugeCard}>
            <h4 className={styles.cardTitle}>Threat Assessment</h4>
            <div className={styles.gaugeFlex}>
              <RiskGauge score={result.riskScore} verdict={result.status} />

              <div className={styles.payloadDetails}>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>File Name</span>
                  <span className={styles.detailVal}>{result.fileName}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Type</span>
                  <span className={styles.detailVal}>{(result.fileType || '').toUpperCase()}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Size</span>
                  <span className={styles.detailVal}>{result.fileSize}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Module</span>
                  <span className={styles.detailVal}>{result.module}</span>
                </div>
                <div className={styles.detailRow}>
                  <span className={styles.detailLabel}>Verdict</span>
                  <span className={styles.detailVal} style={{ color: getRiskColor(result.status)() }}>
                    {result.verdict}
                  </span>
                </div>
              </div>
            </div>

            <hr className={styles.divider} />
            <div className={styles.summaryBox}>
              <h5>ANALYSIS SUMMARY</h5>
              <p>{result.summary}</p>
            </div>
          </GlassCard>

          {/* Scan Results Breakdown */}
          <div className={styles.modelsResultsSection}>
            <h4 className={styles.sectionHeading}>Scan Result Details</h4>
            <div className={styles.modelsGrid}>

              {/* Risk Score */}
              <GlassCard className={styles.modelResultCard}>
                <div className={styles.modelCardHeader}>
                  <h5>Risk Score</h5>
                  <span
                    className={styles.riskMarker}
                    style={{ color: getRiskColor(result.status)() }}
                  >
                    {result.riskScore >= 70 ? 'High' : result.riskScore >= 40 ? 'Medium' : 'Low'} Risk
                  </span>
                </div>
                <p className={styles.reasonText}>
                  Overall risk assessment score: {result.riskScore}/100
                </p>
                <ConfidenceBar
                  value={result.riskScore}
                  risk={result.riskScore >= 70 ? 'High' : result.riskScore >= 40 ? 'Medium' : 'Low'}
                  label="Risk Score"
                />
              </GlassCard>

              {/* Trust Score */}
              <GlassCard className={styles.modelResultCard}>
                <div className={styles.modelCardHeader}>
                  <h5>Trust Score</h5>
                  <span
                    className={styles.riskMarker}
                    style={{ color: (result.results?.trustScore || 0) >= 60 ? 'var(--safe-green)' : 'var(--danger-red)' }}
                  >
                    {(result.results?.trustScore || 0) >= 60 ? 'Trusted' : 'Untrusted'}
                  </span>
                </div>
                <p className={styles.reasonText}>
                  Trust confidence level: {result.results?.trustScore || 0}/100
                </p>
                <ConfidenceBar
                  value={result.results?.trustScore || 0}
                  risk={(result.results?.trustScore || 0) >= 60 ? 'Low' : 'High'}
                  label="Trust Score"
                />
              </GlassCard>



              {/* Intention */}
              <GlassCard className={styles.modelResultCard}>
                <div className={styles.modelCardHeader}>
                  <h5>Model Intention</h5>
                  <span className={styles.riskMarker} style={{ color: 'var(--primary-gold)' }}>
                    {result.intention || 'Analyzed'}
                  </span>
                </div>
                <p className={styles.reasonText}>
                  {result.intention ? `Model derived intent: ${result.intention}` : 'No overt malicious intent detected.'}
                </p>
              </GlassCard>

              {/* Recommendation */}
              <GlassCard className={styles.modelResultCard}>
                <div className={styles.modelCardHeader}>
                  <h5>Recommendation</h5>
                  {getStatusIcon(result.status)}
                </div>
                <p className={styles.reasonText}>
                  {result.results?.recommendations || result.summary || 'Proceed with standard security precautions.'}
                </p>
              </GlassCard>

            </div>
          </div>
        </div>

        {/* Right Side: Timeline and Action suggestions */}
        <div className={styles.sideCol}>

          {/* Analysis Timeline */}
          <GlassCard className={styles.timelineCard}>
            <h4 className={styles.cardTitle}>Analysis Timeline</h4>
            <div className={styles.timeline}>
              <div className={styles.timelineLine} />
              {(result.timeline || []).map((event, idx) => (
                <div key={idx} className={styles.timelineItem}>
                  <div className={styles.timelineDot} />
                  <div className={styles.timelineMeta}>
                    <span className={styles.timelineTime}>{event.time}</span>
                    <p className={styles.timelineText}>{event.event}</p>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Security Recommendations */}
          <GlassCard className={styles.tipsCard}>
            <h4>Security Recommendations</h4>
            <ul className={styles.recommendations}>
              {(() => {
                const recs = result.results?.recommendations;
                if (recs) {
                  if (Array.isArray(recs)) {
                    return recs.map((r, i) => <li key={i}>{r}</li>);
                  } else if (typeof recs === 'string') {
                    // Split by newlines or list dashes if it's a block of text
                    return recs.split('\n').filter(r => r.trim()).map((r, i) => (
                      <li key={i}>{r.replace(/^-\s*/, '')}</li>
                    ));
                  }
                }
                
                // Fallback to generic status-based copy if no specific recommendations from backend
                if (result.status === 'Dangerous') {
                  return (
                    <>
                      <li className={styles.recDanger}>Immediately stop all communication with this entity.</li>
                      <li className={styles.recDanger}>Report this scan result ({result.id}) to relevant authorities.</li>
                      <li className={styles.recDanger}>Block all associated contact channels and domains.</li>
                    </>
                  );
                } else if (result.status === 'Suspicious') {
                  return (
                    <>
                      <li>Verify the identity through a separate trusted channel.</li>
                      <li>Flag this profile on the platform where it was found.</li>
                      <li>Do not share personal or financial information until verified.</li>
                    </>
                  );
                } else {
                  return (
                    <>
                      <li>No threats detected. This content appears safe.</li>
                      <li>Continue with normal interactions under standard precautions.</li>
                    </>
                  );
                }
              })()}
            </ul>
          </GlassCard>
        </div>

      </div>
    </m.div>
  );
}
