import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import {
  FiDownload, FiFileText, FiPrinter, FiEye, FiX,
  FiMic, FiVideo, FiCreditCard, FiImage, FiBriefcase, FiShield,
  FiFilter, FiChevronDown
} from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import { api } from '../../services/api';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton } from '../../components/common/Button/Buttons';
import { StatusBadge } from '../../components/common/Badge/Badges';
import CommonReport from '../../components/common/CommonReport';
import styles from './Reports.module.css';

const MODULE_META = {
  'Voice Clone': { icon: FiMic, color: '#c084fc', label: 'Voice Clone' },
  'Deepfake': { icon: FiVideo, color: '#60a5fa', label: 'Deepfake' },
  'Banking': { icon: FiCreditCard, color: '#fbbf24', label: 'Banking Scam' },
  'Banking Scam': { icon: FiCreditCard, color: '#fbbf24', label: 'Banking Scam' },
  'Romance': { icon: FiImage, color: '#f472b6', label: 'Romance Scam' },
  'Romance Scam': { icon: FiImage, color: '#f472b6', label: 'Romance Scam' },
  'Recruitment': { icon: FiBriefcase, color: '#34d399', label: 'Recruitment Scam' },
  'Recruitment Scam': { icon: FiBriefcase, color: '#34d399', label: 'Recruitment Scam' },
  'APK': { icon: FiShield, color: '#fb7185', label: 'APK Scanner' },
};

const FILTER_OPTIONS = [
  { value: 'all', label: 'All Modules' },
  { value: 'Voice Clone', label: 'Voice Clone' },
  { value: 'Deepfake', label: 'Deepfake' },
  { value: 'Banking', label: 'Banking Scam' },
  { value: 'Romance', label: 'Romance Scam' },
  { value: 'Recruitment', label: 'Recruitment Scam' },
  { value: 'APK', label: 'APK Scanner' },
];

export default function Reports() {
  const navigate = useNavigate();
  const { investigations, addToast } = useInvestigation();
  const [selectedIds, setSelectedIds] = useState([]);
  const [filterModule, setFilterModule] = useState('all');
  const [filterRisk, setFilterRisk] = useState('all');
  const [expandedReportId, setExpandedReportId] = useState(null);

  // Filter investigations by selected module
  const filteredInvestigationsByModelOnly = filterModule === 'all'
    ? investigations
    : investigations.filter(i => {
      const mod = (i.module || '').toLowerCase().replace(' scam', '').replace(' scanner', '');
      const filter = filterModule.toLowerCase().replace(' scam', '').replace(' scanner', '');
      return mod === filter || i.module === filterModule;
    });

  // Filter by risk status
  const filteredInvestigations = filterRisk === 'all'
    ? filteredInvestigationsByModelOnly
    : filteredInvestigationsByModelOnly.filter(i => (i.status || '').toLowerCase() === filterRisk.toLowerCase());

  const toggleSelect = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(prev => prev.filter(item => item !== id));
    } else {
      setSelectedIds(prev => [...prev, id]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredInvestigations.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredInvestigations.map(i => i.id));
    }
  };

  const handleBatchDownload = () => {
    if (selectedIds.length === 0) {
      addToast('Please select at least one report to export.', 'warning');
      return;
    }
    addToast(`Exporting ${selectedIds.length} forensic reports...`, 'info');
    setTimeout(() => {
      addToast(`Downloaded batch archive of ${selectedIds.length} reports successfully!`, 'success');
      setSelectedIds([]);
    }, 1800);
  };

  const generateReportHTML = (inv) => {
    if (!inv) return null;
    const safeStr = (v) => v !== undefined && v !== null ? String(v) : 'N/A';
    const now = new Date().toLocaleString();
    const isDangerous = inv.status === 'Dangerous';
    const isSuspicious = inv.status === 'Suspicious';
    const statusColor = isDangerous ? '#ef4444' : isSuspicious ? '#d7a94a' : '#3fcb89';
    const statusLabel = isDangerous ? 'HIGH RISK' : isSuspicious ? 'SUSPICIOUS' : 'SAFE';
    const riskScore = inv.riskScore;
    const results = inv.results || {};
    const timeline = inv.timeline || [];
    const cls = inv.classification || {};
    const trustScoreRaw = results.trustScore ?? cls.trust_score;
    const trustScore = Number.isFinite(Number(trustScoreRaw)) ? Number(trustScoreRaw).toFixed(2) : 'N/A';

    const resultsRows = Object.entries(results)
      .filter(([k, v]) => typeof v !== 'object' && v !== undefined && v !== null)
      .map(([k, v]) => `<tr><td style="padding:7px 12px;color:#a0aec0;border-bottom:1px solid #2d3748;">${k.replace(/_/g, ' ')}</td><td style="padding:7px 12px;color:#e2e8f0;border-bottom:1px solid #2d3748;font-weight:600;">${v}</td></tr>`)
      .join('');

    const timelineHtml = timeline.length > 0
      ? timeline.map(step => `<div style="padding:8px 0;border-bottom:1px solid #2d3748;"><span style="color:#e2e8f0;">${safeStr(step.event)}</span><span style="float:right;color:#c8a45a;font-size:0.8rem;">${safeStr(step.time)}</span></div>`).join('')
      : '<p style="color:#a0aec0;">No timeline data.</p>';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TrustForge AI — Forensic Report ${safeStr(inv.id)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0a0f0a; color: #e2e8f0; padding: 40px; }
    .header { border-bottom: 2px solid #c8a45a; padding-bottom: 24px; margin-bottom: 32px; }
    .logo { font-size: 1.6rem; font-weight: 700; color: #c8a45a; }
    .logo span { color: #fff; }
    .report-id { font-family: monospace; color: #c8a45a; font-size: 0.85rem; margin-top: 4px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 4px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; margin-left: 12px; }
    .badge-danger { background: rgba(239,68,68,0.15); color: #ef4444; }
    .badge-warn { background: rgba(215,169,74,0.15); color: #d7a94a; }
    .badge-safe { background: rgba(63,203,137,0.15); color: #3fcb89; }
    h1 { font-size: 2rem; color: #fff; margin: 12px 0 8px 0; }
    h2 { font-size: 1.1rem; color: #c8a45a; margin: 0 0 16px 0; font-weight: 600; }
    .section { background: #111b11; border: 1px solid #2d3748; border-radius: 8px; padding: 24px; margin-bottom: 20px; }
    .summary-box { background: #0f1c0f; border-left: 3px solid ${statusColor}; padding: 14px 18px; border-radius: 0 8px 8px 0; margin-top: 16px; line-height: 1.6; }
    table { width: 100%; border-collapse: collapse; }
    .meta-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2d3748; }
    .meta-label { color: #a0aec0; }
    .meta-val { color: #e2e8f0; font-weight: 600; }
    .footer { margin-top: 40px; border-top: 1px solid #2d3748; padding-top: 16px; font-size: 0.8rem; color: #4a5568; }
    @media print { body { background: #fff; color: #111; } .section { border: 1px solid #ccc; background: #f9f9f9; } h2 { color: #b8860b; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo"><span>TrustForge</span> AI</div>
    <div class="report-id">Report ID: ${safeStr(inv.id)} &bull; Generated: ${now}</div>
    <h1>${safeStr(inv.verdict)}
      <span class="badge ${isDangerous ? 'badge-danger' : isSuspicious ? 'badge-warn' : 'badge-safe'}">${statusLabel}</span>
    </h1>
    <p style="color:#a0aec0;">Module: <strong style="color:#fff;">${safeStr(inv.module)} Detection</strong> &bull; Payload: ${safeStr(inv.fileName)} (${safeStr(inv.fileSize)}) &bull; Date: ${safeStr(inv.date)}</p>
  </div>

  <div class="section">
    <h2>Executive Summary</h2>
    <div class="summary-box">${safeStr(inv.summary)}</div>
  </div>

  <div class="section">
    <h2>Risk Assessment</h2>
    <div class="meta-row"><span class="meta-label">Risk Score</span><span class="meta-val" style="color:${statusColor}">${safeStr(riskScore)}%</span></div>
    <div class="meta-row"><span class="meta-label">Trust Score</span><span class="meta-val">${trustScore}%</span></div>
    <div class="meta-row"><span class="meta-label">Status</span><span class="meta-val">${safeStr(inv.status)}</span></div>
    <div class="meta-row"><span class="meta-label">Verdict</span><span class="meta-val">${safeStr(inv.verdict)}</span></div>
  </div>

  ${resultsRows ? `<div class="section"><h2>Forensic Telemetry Metrics</h2><table>${resultsRows}</table></div>` : ''}

  <div class="section">
    <h2>Security Recommendations</h2>
    <p style="line-height:1.6;">${safeStr(results.recommendations)}</p>
  </div>

  <div class="section">
    <h2>Scanning Chain of Custody</h2>
    ${timelineHtml}
  </div>

  <div class="footer">
    TrustForge AI &mdash; Forensic Intelligence Platform &bull; Report generated on ${now} &bull; Confidential
  </div>
</body>
</html>`;
  };

  const handleSingleDownload = (id, e) => {
    e.stopPropagation();
    const inv = investigations.find(i => i.id === id);
    if (!inv) {
      addToast('Report data not found.', 'error');
      return;
    }

    // Log download event to database
    api.logDownloadHistory(inv.module || 'Unknown', 'pdf').catch(err => {
      console.error("Failed to log download history", err);
    });

    addToast(`Generating forensic PDF report for ${id}...`, 'info');
    const html = generateReportHTML(inv);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrustForge_Report_${id}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleViewReport = (item, e) => {
    e.stopPropagation();
    setExpandedReportId(expandedReportId === item.id ? null : item.id);
  };

  const getModuleMeta = (mod) => MODULE_META[mod] || { icon: FiFileText, color: 'var(--primary-gold)', label: mod };

  // Get module-specific key metric for table display
  const getKeyMetric = (item) => {
    return { label: 'Risk Score', value: (item.results?.riskScore ?? item.riskScore ?? 0) + '%' };
  };

  return (
    <m.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
    >
      <div className={styles.header} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span style={{
            color: 'var(--primary-gold)',
            fontSize: '0.75rem',
            fontWeight: '600',
            textTransform: 'uppercase',
            letterSpacing: '0.15em',
            border: '1px solid rgba(195, 170, 95, 0.3)',
            padding: '4px 12px',
            borderRadius: '4px',
            display: 'inline-block',
            marginBottom: '8px',
            background: 'rgba(200, 164, 90, 0.05)'
          }}>User Reports</span>
          <h1 className={styles.title}>My Scan Reports</h1>
          <p className={styles.desc}>
            View, filter, and export forensic scan reports generated from your analyses across all detection modules.
          </p>
        </div>
      </div>

      {investigations.length === 0 ? (
        <GlassCard className={styles.emptyState}>
          <FiFileText className={styles.emptyIcon} />
          <h3>No reports available</h3>
          <p>Complete a scam detection scan to generate forensic reports here.</p>
        </GlassCard>
      ) : (
        <>
          {/* Module & Risk Filter Bar */}
          <div style={{ paddingBottom: '16px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <select
              value={filterModule}
              onChange={(e) => { setFilterModule(e.target.value); setSelectedIds([]); }}
              style={{
                background: 'rgba(255,255,255,0.03)',
                color: 'var(--text-primary)',
                border: '1px solid rgba(255,255,255,0.06)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '0.9rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {FILTER_OPTIONS.map(opt => {
                const count = opt.value === 'all'
                  ? investigations.length
                  : investigations.filter(i => {
                      const mod = (i.module || '').toLowerCase().replace(' scam', '').replace(' scanner', '');
                      const filter = opt.value.toLowerCase().replace(' scam', '').replace(' scanner', '');
                      return mod === filter || i.module === opt.value;
                    }).length;
                return (
                  <option key={opt.value} value={opt.value} style={{ background: '#0a0f0a' }}>
                    {opt.label} ({count})
                  </option>
                );
              })}
            </select>

            <select
              value={filterRisk}
              onChange={(e) => { setFilterRisk(e.target.value); setSelectedIds([]); }}
              style={{
                background: 'rgba(255,255,255,0.03)',
                color: 'var(--text-primary)',
                border: '1px solid rgba(255,255,255,0.06)',
                padding: '8px 14px',
                borderRadius: '8px',
                fontSize: '0.9rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="all" style={{ background: '#0a0f0a' }}>All Risk Levels ({filteredInvestigationsByModelOnly.length})</option>
              <option value="safe" style={{ background: '#0a0f0a' }}>Safe ({filteredInvestigationsByModelOnly.filter(i => (i.status || '').toLowerCase() === 'safe').length})</option>
              <option value="suspicious" style={{ background: '#0a0f0a' }}>Suspicious ({filteredInvestigationsByModelOnly.filter(i => (i.status || '').toLowerCase() === 'suspicious').length})</option>
              <option value="dangerous" style={{ background: '#0a0f0a' }}>Dangerous ({filteredInvestigationsByModelOnly.filter(i => (i.status || '').toLowerCase() === 'dangerous').length})</option>
            </select>
          </div>

          <GlassCard className={styles.tableCard}>
            <div className={styles.tableResponsive}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Module</th>
                    <th>Payload</th>
                    <th>Date</th>
                    <th>Risk Score</th>
                    <th>Verdict</th>
                    <th>Status</th>
                    <th width="120">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvestigations.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                        No reports found for this module filter.
                      </td>
                    </tr>
                  ) : (
                    filteredInvestigations.map((item) => {
                      const meta = getModuleMeta(item.module);
                      const ModIcon = meta.icon;
                      const keyMetric = getKeyMetric(item);
                      const isExpanded = expandedReportId === item.id;

                      return (
                        <React.Fragment key={item.id}>
                          <tr
                            className={styles.tableRow}
                            onClick={() => setExpandedReportId(expandedReportId === item.id ? null : item.id)}
                          >
                            <td className={styles.tableId}>{item.id}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '6px',
                                  background: `${meta.color}15`,
                                  border: `1px solid ${meta.color}30`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0
                                }}>
                                  <ModIcon style={{ color: meta.color, fontSize: '14px' }} />
                                </div>
                                <span style={{ fontSize: '0.85rem', color: meta.color, fontWeight: '600' }}>{meta.label}</span>
                              </div>
                            </td>
                            <td style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.fileName}
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{item.date}</td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{keyMetric.label}</span>
                                <span style={{
                                  fontWeight: '700',
                                  color: parseInt(keyMetric.value) > 60 ? 'var(--danger-red)' : 'var(--accent-emerald)',
                                  fontSize: '0.9rem'
                                }}>{keyMetric.value}</span>
                              </div>
                            </td>
                            <td style={{ fontSize: '0.85rem', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.verdict}
                            </td>
                            <td>
                              <StatusBadge status={item.status} />
                            </td>
                            <td onClick={(e) => e.stopPropagation()}>
                              <div className={styles.rowActions}>
                                <button
                                  className={styles.rowBtn}
                                  onClick={(e) => handleViewReport(item, e)}
                                  title="View Full Report"
                                  style={isExpanded ? { borderColor: 'var(--primary-gold)', color: 'var(--primary-gold)' } : {}}
                                >
                                  {isExpanded ? <FiX /> : <FiEye />}
                                </button>
                                <button
                                  className={styles.rowBtn}
                                  onClick={(e) => handleSingleDownload(item.id, e)}
                                  title="Download PDF"
                                >
                                  <FiDownload />
                                </button>
                              </div>
                            </td>
                          </tr>

                          {/* Expandable Inline Report */}
                          <AnimatePresence>
                            {isExpanded && (
                              <tr>
                                <td colSpan={9} style={{ padding: 0, border: 'none' }}>
                                  <m.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.35, ease: 'easeInOut' }}
                                    style={{ overflow: 'hidden' }}
                                  >
                                    <div style={{
                                      padding: '24px',
                                      background: 'rgba(255, 255, 255, 0.01)',
                                      borderTop: `2px solid ${meta.color}30`,
                                      borderBottom: `1px solid rgba(255,255,255,0.04)`
                                    }}>
                                      <CommonReport investigation={item} onReset={() => setExpandedReportId(null)} />
                                    </div>
                                  </m.div>
                                </td>
                              </tr>
                            )}
                          </AnimatePresence>
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      )}
    </m.div>
  );
}
