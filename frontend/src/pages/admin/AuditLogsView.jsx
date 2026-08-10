import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { FiList, FiAlertTriangle, FiInbox, FiSearch, FiFilter } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

export default function AuditLogsView() {
  const [logs, setLogs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  
  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [granularity, setGranularity] = useState('daily');

  useEffect(() => {
    setLoading(true);
    api.getAdminAuditLogs(page, 50, actionFilter, granularity)
      .then(setLogs)
      .catch(e => setError(e.message || 'Failed to load audit logs'))
      .finally(() => setLoading(false));
  }, [page, actionFilter, granularity]);

  const filteredItems = (logs?.items || []).filter(item => {
    if (search) {
      const q = search.toLowerCase();
      if (!item.performed_by?.toLowerCase().includes(q) && !item.details?.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Audit Logs</h1>
          <p className={s.pageSubtitle}>Track administrative actions and system modifications</p>
        </div>
      </div>

      <div className={s.card}>
        <div style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <FiSearch style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              placeholder="Search by Admin User or Details..." 
              value={search} 
              onChange={e => setSearch(e.target.value)}
              className={s.input}
              style={{ paddingLeft: 36, width: '100%', boxSizing: 'border-box' }}
            />
          </div>
          <select className={s.select} value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1); }}>
            <option value="all">All Actions</option>
            <option value="login">Logins & Security</option>
            <option value="scan_">AI Model Scans</option>
            <option value="backup_">Backup and Recovery</option>
            <option value="user_">User Management</option>
            <option value="settings_">System Settings</option>
          </select>
          <select className={s.select} value={granularity} onChange={e => setGranularity(e.target.value)}>
            <option value="daily">Timeframe: Daily</option>
            <option value="weekly">Timeframe: Weekly</option>
            <option value="monthly">Timeframe: Monthly</option>
            <option value="yearly">Timeframe: Yearly</option>
          </select>
        </div>

        {loading && <div className={s.stateBox}><FiList className={s.stateIcon} /><p className={s.stateMsg}>Loading audit logs…</p></div>}
        {error && !loading && (
          <div className={`${s.stateBox} ${s.stateError}`}>
            <FiAlertTriangle className={s.stateIcon} />
            <h2 className={s.stateTitle}>Error</h2>
            <p className={s.stateMsg}>{error}</p>
          </div>
        )}
        {!loading && !error && filteredItems.length === 0 && (
          <div className={s.stateBox}><FiInbox className={s.stateIcon} /><p className={s.stateMsg}>No audit logs match your filters.</p></div>
        )}
        {!loading && !error && filteredItems.length > 0 && (
          <>
            <div className={s.tableWrapper}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th>Administrator</th>
                    <th>Action</th>
                    <th>Module</th>
                    <th>Description</th>
                    <th>IP Address</th>
                    <th>Status</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((log, i) => (
                    <tr key={i} className={s.tableRowHover}>
                      <td className={s.cellWhite}>{log.performed_by}</td>
                      <td><span className={`${s.badge} ${s.badgeLow}`}>{log.action}</span></td>
                      <td style={{ textTransform: 'capitalize' }}>{log.target || 'System'}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {log.details || '—'}
                      </td>
                      <td>{log.ip_address || '127.0.0.1'}</td>
                      <td>
                        <span className={log.status?.toLowerCase() === 'failed' ? `${s.badge} ${s.badgeCritical}` : `${s.badge} ${s.badgeSuccess}`}>
                          {log.status || 'SUCCESS'}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{new Date(log.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className={s.pagination}>
              <span className={s.paginationInfo}>Page {logs.page} of {Math.ceil(logs.total / 50) || 1}</span>
              <div className={s.controls}>
                <button className={`${s.btn} ${s.btnGhost} ${page <= 1 ? s.btnDisabled : ''}`} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>Previous</button>
                <button className={`${s.btn} ${s.btnGhost} ${page * 50 >= logs.total ? s.btnDisabled : ''}`} onClick={() => setPage(p => p + 1)} disabled={page * 50 >= logs.total}>Next</button>
              </div>
            </div>
          </>
        )}
      </div>
    </m.div>
  );
}
