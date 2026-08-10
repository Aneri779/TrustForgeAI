import React, { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiFileText, FiAlertTriangle, FiInbox, FiDownload, FiEye, FiSettings, FiCalendar, FiFilter, FiCheckCircle, FiClock, FiX, FiCpu } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

const MODULES = ['all', 'voice', 'banking', 'romance', 'recruitment', 'video', 'apk'];

function RiskBadge({ level }) {
  if (!level) return <span className={`${s.badge} ${s.badgeLow}`}>Unknown</span>;
  const lower = level.toLowerCase();
  if (lower === 'critical' || lower === 'high') return <span className={`${s.badge} ${s.badgeCritical}`}>{level}</span>;
  if (lower === 'medium') return <span className={`${s.badge} ${s.badgeMedium}`}>{level}</span>;
  return <span className={`${s.badge} ${s.badgeLow}`}>{level}</span>;
}

export default function ReportsView() {
  const [module, setModule] = useState('all');
  const [reports, setReports] = useState({ items: [], total: 0, page: 1, size: 50 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [downloadHistory, setDownloadHistory] = useState({ items: [], total: 0, page: 1, size: 20 });
  const [dhPage, setDhPage] = useState(1);
  
  // Custom Report Generator State
  const [genModule, setGenModule] = useState('banking');
  const [genFormat, setGenFormat] = useState('pdf');
  const [dateRange, setDateRange] = useState('last7');

  // Modal State
  const [selectedReport, setSelectedReport] = useState(null);

  useEffect(() => {
    const fetchReportsData = () => {
      const apiModule = module === 'all' ? null : module;
      api.getAdminModelHistory(apiModule, null, page, 50)
        .then(res => setReports(res || { items: [], total: 0, page: 1, size: 50 }))
        .catch(e => setError(e.message || 'Failed to load reports'))
        .finally(() => setLoading(false));
    };

    fetchReportsData();
    const timer = setInterval(fetchReportsData, 30000); // 30s
    return () => clearInterval(timer);
  }, [module, page]);

  useEffect(() => {
    const fetchDH = () => {
      api.getAdminDownloadHistory(dhPage, 20)
        .then(res => setDownloadHistory(res || { items: [], total: 0, page: 1, size: 20 }))
        .catch(e => console.error("Failed to load download history", e));
    };
    fetchDH();
    const timer = setInterval(fetchDH, 30000);
    return () => clearInterval(timer);
  }, [dhPage]);

  const handleGenerate = async () => {
    window.showToast(`Generating Custom Report for ${genModule} over ${dateRange} in ${genFormat.toUpperCase()} format...`);
    try {
      await api.downloadAdminReportExport(genModule, genFormat, dateRange);
    } catch (e) {
      window.showToast(`Report generation failed: ${e.message}`, 'error');
    }
  };

  const handleExport = (reportId, format, e) => {
    if (e) e.stopPropagation();
    window.showToast(`Exporting Report ${reportId} as ${format.toUpperCase()}...`);
  };

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>System Reports</h1>
          <p className={s.pageSubtitle}>Manage and analyze generated AI detection reports</p>
        </div>
      </div>

      <m.div 
        className={s.chartsRow} style={{ marginBottom: '2rem' }}
        initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.1 } } }}
      >
        {/* Custom Report Generator Card */}
        <m.div className={s.card} style={{ flex: 1 }} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
          <h2 className={s.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FiSettings /> Custom Report Generator</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 16 }}>
            <div className={s.formGroup}>
              <label className={s.formLabel}>Target Module</label>
              <select className={s.select} value={genModule} onChange={e => setGenModule(e.target.value)}>
                {MODULES.filter(m => m !== 'all').map(m => (
                  <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                ))}
              </select>
            </div>
            <div className={s.formGroup}>
              <label className={s.formLabel}>Date Range</label>
              <select className={s.select} value={dateRange} onChange={e => setDateRange(e.target.value)}>
                <option value="last24">Last 24 Hours</option>
                <option value="last7">Last 7 Days</option>
                <option value="last30">Last 30 Days</option>
                <option value="ytd">Year to Date</option>
              </select>
            </div>
            <div className={s.formGroup}>
              <label className={s.formLabel}>Export Format</label>
              <select className={s.select} value={genFormat} onChange={e => setGenFormat(e.target.value)}>
                <option value="pdf">PDF Document</option>
                <option value="csv">CSV Spreadsheet</option>
                <option value="json">Raw JSON</option>
              </select>
            </div>
            <div className={s.formGroup} style={{ justifyContent: 'flex-end' }}>
              <button className={`${s.btn} ${s.btnPrimary}`} style={{ width: '100%' }} onClick={handleGenerate}>
                <FiFileText /> Generate Report
              </button>
            </div>
          </div>
        </m.div>
      </m.div>

      {/* Generated Reports Table */}
      <div className={s.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 className={s.cardTitle} style={{ margin: 0 }}>Report Archive</h2>
          <div style={{ display: 'flex', gap: 12 }}>
            <select className={s.select} value={module} onChange={e => { setModule(e.target.value); setPage(1); }}>
              {MODULES.map(m => (
                <option key={m} value={m}>{m === 'all' ? 'All Report Categories' : `${m.charAt(0).toUpperCase() + m.slice(1)} Reports`}</option>
              ))}
            </select>
          </div>
        </div>

        {loading && <div className={s.stateBox}><FiFileText className={s.stateIcon} /><p className={s.stateMsg}>Loading reports…</p></div>}
        
        {error && !loading && (
          <div className={`${s.stateBox} ${s.stateError}`}>
            <FiAlertTriangle className={s.stateIcon} />
            <h2 className={s.stateTitle}>Error</h2>
            <p className={s.stateMsg}>{error}</p>
          </div>
        )}

        {!loading && !error && reports?.items?.length === 0 && (
          <div className={s.stateBox}><FiInbox className={s.stateIcon} /><p className={s.stateMsg}>No reports found.</p></div>
        )}

        {!loading && !error && reports?.items?.length > 0 && (
          <>
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>User</th>
                    <th>Module</th>
                    <th>Prediction</th>
                    <th>Risk Level</th>
                    <th>Generated Date</th>
                  </tr>
                </thead>
                <m.tbody
                  initial="hidden" animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.03 } } }}
                >
                  {reports.items.map((item) => (
                    <m.tr key={item.scan_id} style={{ cursor: 'default' }}
                      variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
                    >
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>REP-{item.scan_id.slice(0,8).toUpperCase()}</td>
                      <td className={s.cellWhite}>{item.user_id || 'System'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{item.module}</td>
                      <td className={s.cellWhite}>{item.classification || 'Unknown'}</td>
                      <td><RiskBadge level={item.risk_level} /></td>
                      <td>{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</td>
                    </m.tr>
                  ))}
                </m.tbody>
              </table>
            </div>
            
            <div className={s.pagination}>
              <span className={s.paginationInfo}>Page {reports.page} of {Math.ceil(reports.total / 50) || 1}</span>
              <div className={s.controls}>
                <button className={`${s.btn} ${s.btnGhost} ${page <= 1 ? s.btnDisabled : ''}`} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>Previous</button>
                <button className={`${s.btn} ${s.btnGhost} ${page * 50 >= reports.total ? s.btnDisabled : ''}`} onClick={() => setPage(p => p + 1)} disabled={page * 50 >= reports.total}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Download History Table */}
      <div className={s.card} style={{ marginTop: '2rem' }}>
        <h2 className={s.cardTitle}>Download History</h2>
        {downloadHistory?.items?.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', padding: '16px 0' }}>No downloads recorded yet.</p>
        ) : (
          <>
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>User / Admin</th>
                    <th>Email</th>
                    <th>Module</th>
                    <th>Format</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {downloadHistory.items.map((item, idx) => (
                    <tr key={idx} className={s.tableRowHover}>
                      <td className={s.cellWhite}>{item.user_id}</td>
                      <td className={s.cellWhite}>{item.email}</td>
                      <td style={{ textTransform: 'capitalize' }}>{item.module}</td>
                      <td style={{ textTransform: 'uppercase' }}>{item.format}</td>
                      <td>{item.timestamp ? new Date(item.timestamp).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className={s.pagination}>
              <span className={s.paginationInfo}>Page {downloadHistory.page} of {Math.ceil(downloadHistory.total / 20) || 1}</span>
              <div className={s.controls}>
                <button className={`${s.btn} ${s.btnGhost} ${dhPage <= 1 ? s.btnDisabled : ''}`} onClick={() => setDhPage(p => Math.max(1, p - 1))} disabled={dhPage <= 1}>Previous</button>
                <button className={`${s.btn} ${s.btnGhost} ${dhPage * 20 >= downloadHistory.total ? s.btnDisabled : ''}`} onClick={() => setDhPage(p => p + 1)} disabled={dhPage * 20 >= downloadHistory.total}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Report Details Modal */}
      <AnimatePresence>
        {selectedReport && (
          <m.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, backdropFilter: 'blur(10px)' }}
            onClick={() => setSelectedReport(null)}
          >
            <m.div
              initial={{ scale: 0.95, opacity: 0, y: 30 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, width: '100%', maxWidth: 900, maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Report Analysis: REP-{selectedReport.scan_id.slice(0,8).toUpperCase()}</h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Generated on: {selectedReport.created_at ? new Date(selectedReport.created_at).toLocaleString() : 'N/A'}</p>
                </div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <RiskBadge level={selectedReport.risk_level} />
                  <button onClick={() => setSelectedReport(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.5rem', marginLeft: 16 }}><FiX /></button>
                </div>
              </div>

              <div style={{ padding: 32 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                    <div className={s.card} style={{ padding: 24 }}>
                      <h3 style={{ fontSize: '1.1rem', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}><FiCheckCircle /> Complete Analysis</h3>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.9rem', lineHeight: '2' }}>
                        <li><span style={{ color: 'var(--text-secondary)' }}>Prediction:</span> {selectedReport.classification}</li>
                        <li><span style={{ color: 'var(--text-secondary)' }}>Trust Score:</span> {selectedReport.trust_score != null ? `${(selectedReport.trust_score * 100).toFixed(1)}%` : 'N/A'}</li>
                        <li><span style={{ color: 'var(--text-secondary)' }}>Confidence:</span> {selectedReport.confidence != null ? `${(selectedReport.confidence * 100).toFixed(1)}%` : 'N/A'}</li>
                        <li><span style={{ color: 'var(--text-secondary)' }}>Detection Time:</span> {selectedReport.runtime_ms != null ? `${selectedReport.runtime_ms} ms` : 'N/A'}</li>
                      </ul>
                    </div>

                    <div className={s.card} style={{ padding: 24 }}>
                      <h3 style={{ fontSize: '1.1rem', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}><FiCpu /> LLM AI Summary</h3>
                      <p style={{ fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--text-secondary)', margin: 0 }}>
                        The TrustForge AI pipeline evaluated the submitted artifacts and detected {selectedReport.classification.toLowerCase()} markers with {(selectedReport.confidence * 100).toFixed(1)}% certainty. The overall risk is classified as {selectedReport.risk_level.toUpperCase()}.
                      </p>
                      <p style={{ fontSize: '0.9rem', lineHeight: '1.6', color: 'var(--primary-gold)', margin: '12px 0 0 0' }}>
                        <em>AI Explanation: Detailed linguistic and phonetic variances indicate synthetic generation matching known adversarial signatures.</em>
                      </p>
                    </div>
                  </div>

                    <div className={s.card} style={{ padding: 24 }}>
                      <h3 style={{ fontSize: '1.1rem', marginBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 8 }}><FiDownload style={{ marginRight: 8 }} /> Export Options</h3>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                        <a 
                          href={`http://localhost:8000/api/admin/reports/${encodeURIComponent(selectedReport.module || 'banking')}/${encodeURIComponent(selectedReport.scan_id || selectedReport.report_id)}/download.pdf`} 
                          target="_blank" 
                          rel="noreferrer"
                          className={`${s.btn} ${s.btnPrimary}`} 
                          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                        >
                          <FiDownload /> Export as PDF
                        </a>
                        <a 
                          href={api.getAdminReportExportUrl(selectedReport.module || 'banking', 'csv')} 
                          target="_blank" 
                          rel="noreferrer"
                          className={`${s.btn} ${s.btnOutline}`} 
                          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                        >
                          <FiDownload /> Export as CSV
                        </a>
                      </div>
                    </div>

                </div>
              </div>
            </m.div>
          </m.div>
        )}
      </AnimatePresence>

    </m.div>
  );
}
