import React, { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiMessageSquare, FiAlertTriangle, FiInbox, FiX, FiCheckCircle, FiTrash2, FiUserCheck, FiSend, FiClock } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

function StatusBadge({ status }) {
  if (status === 'open') return <span className={`${s.badge} ${s.badgeCritical}`}>Open</span>;
  if (status === 'pending') return <span className={`${s.badge} ${s.badgeMedium}`}>Pending</span>;
  if (status === 'resolved') return <span className={`${s.badge} ${s.badgeSuccess}`}>Resolved</span>;
  if (status === 'closed') return <span className={`${s.badge} ${s.badgeLow}`}>Closed</span>;
  return <span className={`${s.badge} ${s.badgeLow}`}>{status}</span>;
}

export default function SupportCenterView() {
  const [tickets, setTickets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyMsg, setReplyMsg] = useState('');
  const [resolutionMsg, setResolutionMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadTickets();
  }, [page]);

  const loadTickets = () => {
    setLoading(true);
    api.getAdminSupportTickets(page, 50)
      .then(setTickets)
      .catch(e => setError(e.message || 'Failed to load tickets'))
      .finally(() => setLoading(false));
  };

  const handleAction = async (action, assignee = null, message = null) => {
    if (!selectedTicket) return;
    setActionLoading(true);
    try {
      await api.updateAdminSupportTicketAction(selectedTicket.ticket_id, {
        action,
        message: message,
        assignee
      });
      window.showToast(`Ticket successfully updated: ${action}`);
      const updated = await api.getAdminSupportTicket(selectedTicket.ticket_id);
      setSelectedTicket(updated);
      setReplyMsg('');
      loadTickets(); // refresh background list
    } catch (e) {
      window.showToast(`Failed to ${action} ticket: ${e.message}`);
    }
    setActionLoading(false);
  };

  const filteredItems = (tickets?.items || []).filter(t => filter === 'all' || t.status === filter);

  // Compute Dashboard Card metrics
  const openCount = (tickets?.items || []).filter(t => t.status === 'open').length;
  const resolvedCount = (tickets?.items || []).filter(t => t.status === 'resolved').length;
  const pendingCount = (tickets?.items || []).filter(t => t.status === 'pending').length;
  const highPriorityCount = (tickets?.items || []).filter(t => t.priority === 'high' || t.priority === 'urgent').length;

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Support Center</h1>
          <p className={s.pageSubtitle}>Manage user inquiries, issues, and communications</p>
        </div>
        <div className={s.controls}>
          <select className={s.select} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="pending">Pending</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {/* Dashboard KPI Cards */}
      <div className={s.statsGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: '2rem' }}>
        {[
          { label: 'Open Tickets', value: openCount, color: 'var(--danger-red)' },
          { label: 'Resolved Tickets', value: resolvedCount, color: 'var(--accent-emerald)' },
          { label: 'Pending Tickets', value: pendingCount, color: 'var(--warning-gold)' },
          { label: 'High Priority Tickets', value: highPriorityCount, color: 'var(--primary-gold)' },
        ].map((card, i) => (
          <div key={i} className={s.statCard}>
            <div className={s.statLabel}>{card.label}</div>
            <div className={s.statValue} style={{ color: card.color }}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className={s.card}>
        {loading && <div className={s.stateBox}><FiMessageSquare className={s.stateIcon} /><p className={s.stateMsg}>Loading support tickets…</p></div>}
        {error && !loading && (
          <div className={`${s.stateBox} ${s.stateError}`}>
            <FiAlertTriangle className={s.stateIcon} />
            <h2 className={s.stateTitle}>Error</h2>
            <p className={s.stateMsg}>{error}</p>
          </div>
        )}
        {!loading && !error && filteredItems.length === 0 && (
          <div className={s.stateBox}><FiInbox className={s.stateIcon} /><p className={s.stateMsg}>No tickets match current filters.</p></div>
        )}
        {!loading && !error && filteredItems.length > 0 && (
          <div className={s.tableWrapper}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Ticket ID</th>
                  <th>Subject</th>
                  <th>User Email</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Assigned To</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(t => (
                  <tr key={t.ticket_id}>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{t.ticket_id.slice(0, 8)}...</td>
                    <td className={s.cellWhite} style={{ fontWeight: 500, maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.subject}</td>
                    <td>{t.user_email}</td>
                    <td><span className={`${s.badge} ${s['badge' + t.priority.charAt(0).toUpperCase() + t.priority.slice(1)]}`}>{t.priority}</span></td>
                    <td><StatusBadge status={t.status} /></td>
                    <td>{t.assigned_admin || 'Unassigned'}</td>
                    <td>{new Date(t.created_at).toLocaleDateString()}</td>
                    <td>
                      <button className={s.btnOutline} style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => setSelectedTicket(t)}>
                        View Ticket
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Ticket Details Modal */}
      <AnimatePresence>
        {selectedTicket && (
          <m.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
            onClick={() => setSelectedTicket(null)}
          >
            <m.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, width: '100%', maxWidth: 900, maxHeight: '90vh', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>{selectedTicket.subject}</h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ticket ID: {selectedTicket.ticket_id} | Created: {new Date(selectedTicket.created_at).toLocaleString()}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <StatusBadge status={selectedTicket.status} />
                  <button onClick={() => setSelectedTicket(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.5rem' }}><FiX /></button>
                </div>
              </div>

              <div style={{ padding: '32px', display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24 }}>
                
                {/* Chat / Messages Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ flex: 1, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-color)', borderRadius: 8, padding: 16, maxHeight: 400, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {selectedTicket.messages?.map((msg, i) => {
                      const isUser = msg.sender === selectedTicket.user_email;
                      return (
                        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-start' : 'flex-end' }}>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 4 }}>{msg.sender} • {new Date(msg.timestamp).toLocaleString()}</div>
                          <div style={{ background: isUser ? 'rgba(255,255,255,0.05)' : 'rgba(107,170,255,0.15)', color: isUser ? 'var(--text-primary)' : 'var(--text-white)', padding: '12px 16px', borderRadius: 8, maxWidth: '85%', fontSize: '0.9rem', lineHeight: 1.5, border: isUser ? '1px solid var(--border-color)' : '1px solid rgba(107,170,255,0.3)' }}>
                            {msg.message}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', gap: 12 }}>
                    <textarea 
                      className={s.input} 
                      style={{ flex: 1, minHeight: 80, resize: 'vertical' }} 
                      placeholder="Type a reply to the user..."
                      value={replyMsg}
                      onChange={e => setReplyMsg(e.target.value)}
                    />
                    <button className={`${s.btn} ${s.btnPrimary}`} style={{ alignSelf: 'flex-end', height: 40 }} disabled={actionLoading || !replyMsg.trim()} onClick={() => handleAction('reply', null, replyMsg)}>
                      <FiSend /> Send
                    </button>
                  </div>
                  
                  {selectedTicket.resolution_notes && (
                    <div style={{ marginTop: 16, padding: 16, background: 'rgba(63,203,137,0.1)', border: '1px solid var(--accent-emerald)', borderRadius: 8 }}>
                      <h4 style={{ margin: '0 0 8px 0', color: 'var(--accent-emerald)' }}>Resolution Notes</h4>
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{selectedTicket.resolution_notes}</p>
                    </div>
                  )}
                </div>

                {/* Sidebar Info Panel */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className={s.card} style={{ padding: 16 }}>
                    <h3 style={{ fontSize: '0.9rem', marginBottom: 12 }}>User Information</h3>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.85rem', lineHeight: '2' }}>
                      <li><span style={{ color: 'var(--text-secondary)' }}>Email:</span> {selectedTicket.user_email}</li>
                      <li><span style={{ color: 'var(--text-secondary)' }}>Priority:</span> <span style={{ textTransform: 'capitalize' }}>{selectedTicket.priority}</span></li>
                      <li><span style={{ color: 'var(--text-secondary)' }}>Assigned Admin:</span> {selectedTicket.assigned_admin || 'None'}</li>
                    </ul>
                  </div>

                  <div className={s.card} style={{ padding: 16 }}>
                    <h3 style={{ fontSize: '0.9rem', marginBottom: 12 }}>Attachments</h3>
                    {selectedTicket.attachments && selectedTicket.attachments.length > 0 ? (
                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.85rem' }}>
                        {selectedTicket.attachments.map((att, i) => (
                          <li key={i} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                            <a href="#" style={{ color: 'var(--primary-gold)', textDecoration: 'none' }}>{att}</a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>No attachments uploaded.</p>
                    )}
                  </div>

                  <div className={s.card} style={{ padding: 16 }}>
                    <h3 style={{ fontSize: '0.9rem', marginBottom: 12 }}>Ticket Management</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <button className={`${s.btn} ${s.btnOutline}`} style={{ width: '100%', justifyContent: 'center' }} onClick={() => handleAction('assign', 'admin@trustforge.ai')}>
                        <FiUserCheck /> Assign to Me
                      </button>
                      {selectedTicket.status !== 'resolved' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
                          <textarea
                            className={s.input}
                            placeholder="Optional resolution notes..."
                            value={resolutionMsg}
                            onChange={e => setResolutionMsg(e.target.value)}
                            style={{ minHeight: 60, resize: 'vertical' }}
                          />
                          <button className={`${s.btn} ${s.btnOutline}`} style={{ width: '100%', justifyContent: 'center', color: 'var(--accent-emerald)', borderColor: 'rgba(63,203,137,0.3)' }} onClick={() => handleAction('resolve', null, resolutionMsg)}>
                            <FiCheckCircle /> Mark as Resolved
                          </button>
                        </div>
                      )}

                      <button className={`${s.btn} ${s.btnOutline}`} style={{ width: '100%', justifyContent: 'center' }} onClick={() => handleAction('close')}>
                        <FiClock /> Close Ticket
                      </button>
                      <button className={`${s.btn} ${s.btnOutline}`} style={{ width: '100%', justifyContent: 'center', color: 'var(--danger-red)', borderColor: 'rgba(239,68,68,0.3)', marginTop: 16 }} onClick={() => handleAction('delete')}>
                        <FiTrash2 /> Delete Ticket
                      </button>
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
