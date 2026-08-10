import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { m, AnimatePresence } from 'framer-motion';
import { FiServer, FiAlertTriangle, FiInbox, FiToggleLeft, FiToggleRight, FiSettings, FiActivity, FiX, FiCheckCircle, FiKey, FiTerminal, FiList, FiClock, FiCpu } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

function StatusBadge({ status }) {
  if (status === 'configured') return <span className={`${s.badge} ${s.badgeSuccess}`}>Configured</span>;
  if (status === 'missing') return <span className={`${s.badge} ${s.badgeError}`}>Missing Key</span>;
  return <span className={`${s.badge} ${s.badgeError}`}>{status || 'Unknown'}</span>;
}

const LiveCountdown = () => {
  const [seconds, setSeconds] = useState(60 - new Date().getSeconds());
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(60 - new Date().getSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return <span style={{ color: 'var(--primary-gold)', fontWeight: 'bold' }}>{seconds}s</span>;
};

function QuotaGauge({ label, used, limit }) {
  if (limit === null || limit === undefined) {
    return (
      <div style={{ flex: 1, minWidth: 100, textAlign: 'center', background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8 }}>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{label}</div>
        <div style={{ fontSize: '1.2rem', color: 'var(--text-white)', fontWeight: 600 }}>{used} <span style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>/ ∞</span></div>
        <div style={{ height: 6, background: '#2a3447', borderRadius: 3, marginTop: 4 }}></div>
      </div>
    );
  }
  
  const pct = Math.min(100, Math.round((used / limit) * 100));
  let color = 'var(--accent-emerald)';
  if (pct >= 80) color = 'var(--primary-gold)';
  if (pct >= 100) color = 'var(--danger-red)';

  return (
    <div style={{ flex: 1, minWidth: 100, textAlign: 'center', background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8 }}>
      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{label}</div>
      <div style={{ fontSize: '1.2rem', color: 'var(--text-white)', fontWeight: 600 }}>{used} <span style={{fontSize: '0.8rem', color: 'var(--text-secondary)'}}>/ {limit}</span></div>
      <div style={{ height: 6, background: '#2a3447', borderRadius: 3, marginTop: 4, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, transition: 'width 0.3s ease' }}></div>
      </div>
    </div>
  );
}

export default function LLMServicesView() {
  const [providers, setProviders] = useState([]);
  const [usageLogs, setUsageLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showAllLogs, setShowAllLogs] = useState(false);

  useEffect(() => {
    loadData();

    const intervalId = setInterval(async () => {
      try {
        const quotaStatus = await api.getAdminLLMQuotaStatus();
        setProviders(prevProviders => prevProviders.map(p => {
          const matchingQuotas = quotaStatus.filter(q => q.provider === p.provider_key);
          return { ...p, per_model_quota: matchingQuotas };
        }));
      } catch (err) {
        console.error("Quota polling error", err);
      }
    }, 10000);

    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (selectedProvider) {
      setProviders(prev => {
        const updated = prev.find(p => p.provider_key === selectedProvider.provider_key);
        if (updated && JSON.stringify(updated.per_model_quota) !== JSON.stringify(selectedProvider.per_model_quota)) {
          setSelectedProvider(updated);
        }
        return prev;
      });
    }
  }, [providers, selectedProvider]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [provRes, usageRes] = await Promise.all([
        api.getAdminLLMProviders(),
        api.getAdminLLMUsage(30) // Fetch 30 days of real logs
      ]);
      setProviders(provRes);
      setUsageLogs(usageRes);
    } catch (e) {
      setError(e.message || 'Failed to load LLM providers');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (provider) => {
    try {
      await api.toggleAdminLLMProvider(provider.provider_key, !provider.is_enabled);
      loadData();
    } catch (e) {
      window.showToast(`Toggle failed: ${e.message}`);
    }
  };

  const handleAction = async (action) => {
    if (!selectedProvider) return;
    setModalLoading(true);
    try {
      if (action === 'test') {
        const res = await api.testAdminLLMProvider(selectedProvider.provider_key);
        if (res.success || res.latency_ms > 0) {
          if (window.showToast) window.showToast(`Connection Test Successful! Latency: ${res.latency_ms}ms`);
        } else {
          if (window.showToast) window.showToast(`Connection Test Failed: ${res.error || 'Unknown error'}`);
        }
        
        // Refresh provider data and update currently selected provider live
        const provRes = await api.getAdminLLMProviders();
        setProviders(provRes);
        const updatedSel = provRes.find(p => p.provider_key === selectedProvider.provider_key);
        if (updatedSel) setSelectedProvider(updatedSel);
        
        const usageRes = await api.getAdminLLMUsage(30);
        setUsageLogs(usageRes);
      } else if (action === 'rotate') {
        const pk = selectedProvider.provider_key;
        if (pk === 'gemini' && !/^(AIza[0-9A-Za-z_\-]{35}|AQ\.[0-9A-Za-z_\-]{40,})$/.test(apiKey)) {
          if (window.showToast) window.showToast('Invalid Gemini key format — must start with AIza or AQ.', 'error');
          setModalLoading(false);
          return;
        }
        if (pk === 'groq' && !/^gsk_[A-Za-z0-9]{20,}$/.test(apiKey)) {
          if (window.showToast) window.showToast('Invalid Groq key format — must start with gsk_.', 'error');
          setModalLoading(false);
          return;
        }
        await api.updateAdminLLMProviderAction(selectedProvider.provider_key, action, { api_key: apiKey });
        if (window.showToast) window.showToast(`${action} successful!`);
        setApiKey('');
        loadData();
      } else {
        await api.updateAdminLLMProviderAction(selectedProvider.provider_key, action);
        if (window.showToast) window.showToast(`${action} successful!`);
        loadData();
      }
    } catch (e) {
      if (window.showToast) window.showToast(`Action failed: ${e.message}`, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const activeProviders = providers.filter(p => p.is_enabled).length;
  const errorProviders = providers.filter(p => p.is_enabled && p.key_status !== 'configured').length;
  const totalTokens = providers.reduce((acc, p) => acc + (p.total_requests || 0), 0);

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>LLM & AI Services</h1>
          <p className={s.pageSubtitle}>Manage third-party API providers and monitor usage</p>
        </div>
      </div>

      <div className={s.statsGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '2rem' }}>
        {[
          { label: 'Active Providers', value: activeProviders, color: 'var(--accent-emerald)' },
          { label: 'Configuration Errors', value: errorProviders, color: 'var(--danger-red)' },
          { label: 'Total Supported', value: providers.length, color: '#6baaff' },
          { label: 'Total API Requests', value: totalTokens.toLocaleString(), color: 'var(--primary-gold)' },
        ].map((card, i) => (
          <div key={i} className={s.statCard}>
            <div className={s.statLabel}>{card.label}</div>
            <div className={s.statValue} style={{ color: card.color }}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className={s.card}>
        {loading && <div className={s.stateBox}><FiServer className={s.stateIcon} /><p className={s.stateMsg}>Loading LLM providers…</p></div>}
        {error && !loading && (
          <div className={`${s.stateBox} ${s.stateError}`}>
            <FiAlertTriangle className={s.stateIcon} />
            <h2 className={s.stateTitle}>Error</h2>
            <p className={s.stateMsg}>{error}</p>
          </div>
        )}
        {!loading && !error && providers.length === 0 && (
          <div className={s.stateBox}><FiInbox className={s.stateIcon} /><p className={s.stateMsg}>No providers found.</p></div>
        )}
        {!loading && !error && providers.length > 0 && (
          <div className={s.tableWrapper}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Provider Name</th>
                  <th>Version/Model</th>
                  <th>API Key Status</th>
                  <th>Quota Limit (Req/min)</th>
                  <th>Total Requests</th>
                  <th>Total Errors</th>
                  <th>Success Rate</th>
                  <th>Avg Latency</th>
                  <th>Last Used</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {providers.map(p => (
                  <tr key={p.provider_key} onClick={() => setSelectedProvider(p)} style={{ cursor: 'pointer' }} className={s.tableRowHover}>
                    <td className={s.cellWhite} style={{ fontWeight: 500, fontSize: '1rem' }}>{p.display_name}</td>
                    <td>{p.version || 'N/A'}</td>
                    <td><StatusBadge status={p.key_status} /></td>
                    <td className={s.cellWhite}>{p.quota_limit || 'Unlimited'}</td>
                    <td>{p.total_requests.toLocaleString()}</td>
                    <td style={{ color: p.total_errors > 0 ? 'var(--danger-red)' : 'inherit' }}>{p.total_errors.toLocaleString()}</td>
                    <td>{p.success_rate != null ? `${p.success_rate}%` : '—'}</td>
                    <td>{p.avg_latency_ms ? `${p.avg_latency_ms} ms` : '—'}</td>
                    <td>{p.last_used ? new Date(p.last_used).toLocaleString() : '—'}</td>
                    <td>
                      <button className={s.btnGhost} style={{ fontSize: '1.5rem', color: p.is_enabled ? 'var(--accent-emerald)' : 'var(--text-secondary)' }} onClick={(e) => { e.stopPropagation(); handleToggle(p); }}>
                        {p.is_enabled ? <FiToggleRight /> : <FiToggleLeft />}
                      </button>
                    </td>
                    <td>
                      <button className={s.btnOutline} style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={(e) => { e.stopPropagation(); setSelectedProvider(p); }}>
                        <FiSettings /> Configure
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Provider Details Glass Modal Portal */}
      {createPortal(
        <AnimatePresence>
          {selectedProvider && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100vw',
                height: '100vh',
                background: 'rgba(5, 8, 16, 0.78)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                zIndex: 999999,
                display: 'flex',
                alignItems: 'center',
                justify: 'center',
                padding: '40px 24px',
                boxSizing: 'border-box',
              }}
              onClick={() => { setSelectedProvider(null); setShowAllLogs(false); }}
            >
              <m.div
                initial={{ scale: 0.94, opacity: 0, y: 15 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.94, opacity: 0, y: 15 }}
                transition={{ type: 'spring', damping: 26, stiffness: 320 }}
                style={{
                  position: 'relative',
                  background: 'var(--card-bg, #111622)',
                  border: '1px solid var(--border-gold, #2a3447)',
                  borderRadius: 'var(--radius-card, 16px)',
                  boxShadow: 'var(--shadow-gold-glow, 0 20px 50px rgba(0, 0, 0, 0.7))',
                  width: '100%',
                  maxWidth: 860,
                  maxHeight: 'calc(100vh - 80px)',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  color: 'var(--text-white, #fff)',
                  margin: 'auto',
                }}
                onClick={e => e.stopPropagation()}
              >
                {/* Upper Right Corner Close Button */}
                <button
                  onClick={() => { setSelectedProvider(null); setShowAllLogs(false); }}
                  style={{
                    position: 'absolute',
                    top: 20,
                    right: 20,
                    zIndex: 20,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-gold, rgba(212, 175, 55, 0.2))',
                    color: 'var(--text-white, #fff)',
                    borderRadius: '50%',
                    width: 36,
                    height: 36,
                    padding: 0,
                    margin: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 0,
                    cursor: 'pointer',
                    fontSize: '1.2rem',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.15)';
                    e.currentTarget.style.borderColor = 'var(--primary-gold)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                    e.currentTarget.style.borderColor = 'var(--border-gold, rgba(212, 175, 55, 0.2))';
                  }}
                  title="Close"
                >
                  <FiX style={{ display: 'block' }} />
                </button>

                {/* Modal Header */}
                <div style={{
                  padding: '24px 70px 20px 28px',
                  borderBottom: '1px solid var(--border-gold, rgba(255, 255, 255, 0.08))',
                  background: 'var(--card-secondary, #161c2b)',
                }}>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-white)', display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-heading)' }}>
                    <FiCpu style={{ color: 'var(--primary-gold)' }} />
                    {selectedProvider.display_name} Details
                  </h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Manage API credentials and connectivity for this provider
                  </p>
                </div>

                {/* Scrollable Modal Content */}
                <div style={{ padding: '24px 28px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
                    {/* Connection Status Card */}
                    <div className={s.statCard} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: 20 }}>
                      <h3 style={{ fontSize: '0.95rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-white)' }}>
                        <FiActivity style={{ color: 'var(--accent-emerald)' }} /> Connection Status
                      </h3>
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.88rem', lineHeight: '2.2' }}>
                        <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Status:</span>
                          <StatusBadge status={selectedProvider.key_status} />
                        </li>
                        <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Average Latency:</span>
                          <strong style={{ color: 'var(--text-white)' }}>{selectedProvider.avg_latency_ms ? `${selectedProvider.avg_latency_ms} ms` : 'N/A'}</strong>
                        </li>
                        <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Last Used:</span>
                          <span style={{ color: 'var(--text-white)', fontSize: '0.83rem' }}>{selectedProvider.last_used ? new Date(selectedProvider.last_used).toLocaleString() : 'N/A'}</span>
                        </li>
                        <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Success Rate:</span>
                          <strong style={{ color: 'var(--accent-emerald)' }}>{selectedProvider.success_rate != null ? `${selectedProvider.success_rate}%` : 'N/A'}</strong>
                        </li>
                      </ul>
                      <div style={{ marginTop: 8 }}>
                        <button className={`${s.btn} ${s.btnOutline}`} style={{ width: '100%', justifyContent: 'center' }} onClick={() => handleAction('test')} disabled={modalLoading || !selectedProvider.is_enabled}>
                          <FiActivity style={{ animation: modalLoading ? 'spin 1s linear infinite' : 'none' }} /> {modalLoading ? 'Testing Connection...' : 'Test Connection'}
                        </button>
                      </div>
                    </div>

                    {/* Authentication Card */}
                    <div className={s.statCard} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: 20 }}>
                      <h3 style={{ fontSize: '0.95rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-white)' }}>
                        <FiKey style={{ color: 'var(--primary-gold)' }} /> Authentication
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <label className={s.formLabel} style={{ margin: 0 }}>API KEY ROTATION</label>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                          <input
                            type="password"
                            className={s.input}
                            style={{ flex: 1, minWidth: 160 }}
                            placeholder="Enter new API key to rotate"
                            value={apiKey}
                            onChange={e => setApiKey(e.target.value)}
                          />
                          <button className={`${s.btn} ${s.btnPrimary}`} onClick={() => { handleAction('rotate'); setApiKey(''); }} disabled={modalLoading || !apiKey}>
                            <FiKey /> Rotate Key
                          </button>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: 0 }}>
                          Updating the API key requires a system reload of the worker pool.
                        </p>
                      </div>
                    </div>

                    {/* Per-Model Quota Usage Card */}
                    {selectedProvider.per_model_quota && selectedProvider.per_model_quota.length > 0 && (
                      <div className={s.statCard} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12, padding: 20, gridColumn: '1 / -1' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <h3 style={{ fontSize: '0.95rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-white)' }}>
                            <FiActivity style={{ color: 'var(--primary-gold)' }} /> Live Quota Status
                          </h3>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: 12 }}>
                            <span>RPM Resets in: <LiveCountdown /></span>
                            <span>RPD Resets at: <span style={{ color: 'var(--text-white)' }}>{new Date(selectedProvider.per_model_quota[0].rpd_resets_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', timeZoneName:'short'})}</span></span>
                          </div>
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                          {selectedProvider.per_model_quota.map((mq, idx) => (
                            <div key={idx} style={{ borderTop: idx > 0 ? '1px solid rgba(255,255,255,0.05)' : 'none', paddingTop: idx > 0 ? 16 : 0 }}>
                              <div style={{ marginBottom: 12, fontSize: '0.85rem', fontWeight: 600, color: mq.is_available ? 'var(--accent-emerald)' : 'var(--danger-red)', display: 'flex', alignItems: 'center', gap: 6 }}>
                                {mq.is_available ? <FiCheckCircle /> : <FiAlertTriangle />}
                                {mq.model_name} {mq.is_available ? '(Available)' : '(Exhausted)'}
                              </div>
                              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                                <QuotaGauge label="Reqs / Min (RPM)" used={mq.rpm_used} limit={mq.rpm_limit} />
                                <QuotaGauge label="Reqs / Day (RPD)" used={mq.rpd_used} limit={mq.rpd_limit} />
                                <QuotaGauge label="Tokens / Min (TPM)" used={mq.tpm_used} limit={mq.tpm_limit} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Provider Logs Card */}
                  {(() => {
                    const pLogs = usageLogs.filter(log => log.provider === selectedProvider.provider_key);
                    const displayedLogs = showAllLogs ? pLogs : pLogs.slice(0, 8);

                    return (
                      <div className={s.statCard} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 14, padding: 20 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <h3 style={{ fontSize: '0.95rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-white)' }}>
                            <FiList style={{ color: '#6baaff' }} /> Provider Logs (Last 7 Days)
                          </h3>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            Showing {displayedLogs.length} of {pLogs.length} entries
                          </span>
                        </div>

                        {pLogs.length === 0 ? (
                          <div className={s.stateBox} style={{ padding: '1.5rem 1rem' }}>
                            <FiTerminal className={s.stateIcon} style={{ fontSize: '1.8rem' }} />
                            <p className={s.stateMsg} style={{ fontSize: '0.85rem' }}>No usage logs available for this provider in the last 7 days.</p>
                          </div>
                        ) : (
                          <div className={s.tableWrapper} style={{ maxHeight: 280, overflowY: 'auto' }}>
                            <table className={s.table} style={{ fontSize: '0.85rem' }}>
                              <thead>
                                <tr>
                                  <th>Date</th>
                                  <th>Total Calls</th>
                                  <th>Avg Latency</th>
                                  <th>Error Rate</th>
                                </tr>
                              </thead>
                              <tbody>
                                {displayedLogs.map((log, idx) => (
                                  <tr key={idx}>
                                    <td className={s.cellWhite}>{log.date}</td>
                                    <td>{log.count}</td>
                                    <td>{log.avg_latency} ms</td>
                                    <td style={{ color: log.error_rate > 0 ? 'var(--danger-red)' : 'inherit' }}>{log.error_rate}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
                          <button
                            className={`${s.btn} ${s.btnPrimary}`}
                            onClick={() => setShowAllLogs(!showAllLogs)}
                            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                          >
                            <FiList /> {showAllLogs ? 'Show Less Logs' : pLogs.length > 8 ? `View More Logs (${pLogs.length - 8} more)` : 'View More Logs'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                </div>
              </m.div>
            </m.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </m.div>
  );
}
