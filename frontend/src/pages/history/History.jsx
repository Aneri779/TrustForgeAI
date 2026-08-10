import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiSearch, FiSliders, FiEye, FiTrash2, FiFileText, FiDownload } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import { SearchBar } from '../../components/common/Input/Inputs';
import { RiskBadge } from '../../components/common/Badge/Badges';
import styles from './History.module.css';

export default function History() {
  const navigate = useNavigate();
  const { investigations, setInvestigations, addToast } = useInvestigation();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  // Filter logic
  const filtered = investigations.filter((item) => {
    const matchesSearch = item.fileName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
    const matchesType = typeFilter === 'All' || (item.module || '').toLowerCase().replace(' scam', '').replace(' scanner', '') === typeFilter.toLowerCase().replace(' scam', '').replace(' scanner', '');
    return matchesSearch && matchesStatus && matchesType;
  });

  // Pagination calculation
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filtered.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filtered.length / itemsPerPage);

  const handleDelete = (id, e) => {
    e.stopPropagation();
    setInvestigations((prev) => prev.filter((item) => item.id !== id));
    addToast(`Record ${id} removed from workspace`, 'warning');
  };

  const handleRowClick = (item) => {
    navigate('/investigation/result', { state: { result: item } });
  };

  const handleSingleDownload = (id, e) => {
    e.stopPropagation();
    const inv = investigations.find(i => i.id === id);
    if (!inv) {
      addToast('Report data not found.', 'error');
      return;
    }
    addToast(`Generating forensic PDF report for ${id}...`, 'info');
    const safeStr = (v) => v !== undefined && v !== null ? String(v) : 'N/A';
    const now = new Date().toLocaleString();
    const isDangerous = inv.status === 'Dangerous';
    const isSuspicious = inv.status === 'Suspicious';
    const statusColor = isDangerous ? '#ef4444' : isSuspicious ? '#d7a94a' : '#3fcb89';
    const statusLabel = isDangerous ? 'HIGH RISK' : isSuspicious ? 'SUSPICIOUS' : 'SAFE';
    const results = inv.results || {};
    const timeline = inv.timeline || [];
    const cls = inv.classification || {};
    const trustScoreRaw = results.trustScore ?? cls.trust_score;
    const trustScore = Number.isFinite(Number(trustScoreRaw)) ? Number(trustScoreRaw).toFixed(2) : 'N/A';
    const resultsRows = Object.entries(results)
      .filter(([k, v]) => typeof v !== 'object' && v !== undefined && v !== null)
      .map(([k, v]) => `<tr><td style="padding:7px 12px;color:#a0aec0;border-bottom:1px solid #2d3748;">${k.replace(/_/g,' ')}</td><td style="padding:7px 12px;color:#e2e8f0;border-bottom:1px solid #2d3748;font-weight:600;">${v}</td></tr>`)
      .join('');
    const timelineHtml = timeline.length > 0
      ? timeline.map(step => `<div style="padding:8px 0;border-bottom:1px solid #2d3748;"><span style="color:#e2e8f0;">${safeStr(step.event)}</span><span style="float:right;color:#c8a45a;font-size:0.8rem;">${safeStr(step.time)}</span></div>`).join('')
      : '<p style="color:#a0aec0;">No timeline data.</p>';

    const htmlContent = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8" /><title>TrustForge AI — Report ${safeStr(inv.id)}</title>
<style>*{box-sizing:border-box;margin:0;padding:0;}body{font-family:'Segoe UI',Arial,sans-serif;background:#0a0f0a;color:#e2e8f0;padding:40px;}.header{border-bottom:2px solid #c8a45a;padding-bottom:24px;margin-bottom:32px;}.logo{font-size:1.6rem;font-weight:700;color:#c8a45a;}.logo span{color:#fff;}.report-id{font-family:monospace;color:#c8a45a;font-size:0.85rem;margin-top:4px;}.badge{display:inline-block;padding:4px 12px;border-radius:4px;font-size:0.75rem;font-weight:700;text-transform:uppercase;margin-left:12px;}.badge-danger{background:rgba(239,68,68,.15);color:#ef4444;}.badge-warn{background:rgba(215,169,74,.15);color:#d7a94a;}.badge-safe{background:rgba(63,203,137,.15);color:#3fcb89;}h1{font-size:2rem;color:#fff;margin:12px 0 8px 0;}h2{font-size:1.1rem;color:#c8a45a;margin:0 0 16px 0;font-weight:600;}.section{background:#111b11;border:1px solid #2d3748;border-radius:8px;padding:24px;margin-bottom:20px;}.summary-box{background:#0f1c0f;border-left:3px solid ${statusColor};padding:14px 18px;border-radius:0 8px 8px 0;margin-top:16px;line-height:1.6;}table{width:100%;border-collapse:collapse;}.meta-row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #2d3748;}.meta-label{color:#a0aec0;}.meta-val{color:#e2e8f0;font-weight:600;}.footer{margin-top:40px;border-top:1px solid #2d3748;padding-top:16px;font-size:0.8rem;color:#4a5568;}@media print{body{background:#fff;color:#111;}.section{border:1px solid #ccc;background:#f9f9f9;}h2{color:#b8860b;}}</style>
</head><body>
<div class="header"><div class="logo"><span>TrustForge</span> AI</div>
<div class="report-id">Report ID: ${safeStr(inv.id)} &bull; Generated: ${now}</div>
<h1>${safeStr(inv.verdict)} <span class="badge ${isDangerous ? 'badge-danger' : isSuspicious ? 'badge-warn' : 'badge-safe'}">${statusLabel}</span></h1>
<p style="color:#a0aec0;">Module: <strong style="color:#fff;">${safeStr(inv.module)} Detection</strong> &bull; Payload: ${safeStr(inv.fileName)} (${safeStr(inv.fileSize)}) &bull; Date: ${safeStr(inv.date)}</p></div>
<div class="section"><h2>Executive Summary</h2><div class="summary-box">${safeStr(inv.summary)}</div></div>
<div class="section"><h2>Risk Assessment</h2>
<div class="meta-row"><span class="meta-label">Risk Score</span><span class="meta-val" style="color:${statusColor}">${safeStr(inv.riskScore)}%</span></div>
<div class="meta-row"><span class="meta-label">Trust Score</span><span class="meta-val">${trustScore}%</span></div>
<div class="meta-row"><span class="meta-label">Status</span><span class="meta-val">${safeStr(inv.status)}</span></div>
<div class="meta-row"><span class="meta-label">Verdict</span><span class="meta-val">${safeStr(inv.verdict)}</span></div></div>
${resultsRows ? `<div class="section"><h2>Forensic Telemetry Metrics</h2><table>${resultsRows}</table></div>` : ''}
<div class="section"><h2>Security Recommendations</h2><p style="line-height:1.6;">${safeStr(results.recommendations)}</p></div>
<div class="section"><h2>Scanning Chain of Custody</h2>${timelineHtml}</div>
<div class="footer">TrustForge AI &mdash; Forensic Intelligence Platform &bull; Generated: ${now} &bull; Confidential</div>
</body></html>`;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TrustForge_Report_${inv.id}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <m.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
    >
      <div className={styles.header}>
        <div>
          <span className={styles.label}>DATABASE INVENTORY</span>
          <h1 className={styles.title}>Investigation History</h1>
          <p className={styles.desc}>
            Browse, search, and audit past scam payload analyses stored in your browser session.
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <GlassCard className={styles.filtersCard}>
        <div className={styles.filtersFlex}>
          <div className={styles.searchBox}>
            <SearchBar value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          
          <div className={styles.selectorsRow}>
            <div className={styles.selectWrapper}>
              <label>Risk Status</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Risk Levels</option>
                <option value="Safe">Safe</option>
                <option value="Suspicious">Suspicious</option>
                <option value="Dangerous">Dangerous</option>
              </select>
            </div>

            <div className={styles.selectWrapper}>
              <label>Payload Type</label>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="All">All Modules</option>
                <option value="Voice Clone">Voice Clone</option>
                <option value="Deepfake">Deepfake</option>
                <option value="Banking Scam">Banking Scam</option>
                <option value="Romance Scam">Romance Scam</option>
                <option value="Recruitment Scam">Recruitment Scam</option>
                <option value="APK Scanner">APK Scanner</option>
              </select>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Grid of logs */}
      <m.div 
        className={styles.recordsList}
        initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1 } } }}
      >
        {currentItems.length === 0 ? (
          <GlassCard className={styles.emptyState}>
            <FiFileText className={styles.emptyIcon} />
            <h3>No investigation records found</h3>
            <p>Modify your search queries or start a new scanning task.</p>
          </GlassCard>
        ) : (
          currentItems.map((item, idx) => (
            <m.div
              key={item.id}
              variants={{ hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }}
            >
              <GlassCard
                hoverable
                onClick={() => handleRowClick(item)}
                className={styles.recordCard}
              >
                <div className={styles.cardLayout}>
                  <div className={styles.recordMeta}>
                    <div className={styles.idRow}>
                      <span className={styles.recordId}>{item.id}</span>
                      <span className={styles.recordDate}>{item.date}</span>
                    </div>
                    <h3 className={styles.fileName}>{item.fileName}</h3>
                    <div className={styles.specs}>
                      <span className={styles.specTag}>{item.fileType.toUpperCase()}</span>
                      <span className={styles.specDivider}>&bull;</span>
                      <span className={styles.fileSize}>{item.fileSize}</span>
                    </div>
                  </div>

                  <div className={styles.verdictSection}>
                    <p className={styles.verdictText}>{item.verdict}</p>
                    <RiskBadge score={item.riskScore} />
                  </div>

                  <div className={styles.actions}>
                    <button
                      className={styles.deleteBtn}
                      onClick={(e) => handleDelete(item.id, e)}
                      title="Delete record"
                    >
                      <FiTrash2 />
                    </button>
                    <button 
                      className={styles.viewBtn} 
                      onClick={(e) => handleSingleDownload(item.id, e)}
                      title="Download PDF"
                    >
                      <FiDownload />
                    </button>
                    <button className={styles.viewBtn} title="View report details">
                      <FiEye />
                    </button>
                  </div>
                </div>
              </GlassCard>
            </m.div>
          ))
        )}
      </m.div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            className={styles.pageBtn}
          >
            Prev
          </button>
          
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={`${styles.pageBtn} ${currentPage === page ? styles.pageActive : ''}`}
            >
              {page}
            </button>
          ))}

          <button
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            className={styles.pageBtn}
          >
            Next
          </button>
        </div>
      )}
    </m.div>
  );
}
