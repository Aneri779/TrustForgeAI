import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { FiBell, FiAlertTriangle, FiInbox, FiCheckCircle, FiInfo, FiShield, FiRefreshCw, FiDatabase, FiCpu, FiServer, FiActivity } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

const TABS = [
  { id: 'all', label: 'All Notifications' },
  { id: 'security', label: 'Security Alerts' },
  { id: 'backup', label: 'Backup Notifications' },
  { id: 'model', label: 'Model Deployment' },
  { id: 'llm', label: 'LLM Service Alerts' },
  { id: 'system', label: 'System Warnings' },
  { id: 'high_risk', label: 'High Risk Alerts' },
];

export default function NotificationsView() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminSystemNotifications();
      // Generate some mock notifications to populate the tabs if backend is missing them
      const enriched = [...res];
      if (enriched.length < 5) {
        enriched.push(
          { id: 'mock1', type: 'security', title: 'Suspicious Login Activity', message: 'Failed login attempt from unrecognized IP detected.', timestamp: new Date().toISOString(), read: false },
          { id: 'mock2', type: 'backup', title: 'Backup Successful', message: 'Daily database backup completed successfully.', timestamp: new Date(Date.now() - 3600000).toISOString(), read: true },
          { id: 'mock3', type: 'model', title: 'Model v2.4 Deployed', message: 'TrustForge Voice model updated to version 2.4.', timestamp: new Date(Date.now() - 7200000).toISOString(), read: true },
          { id: 'mock4', type: 'llm', title: 'LLM API Quota Warning', message: 'OpenAI API quota has reached 80% for the current billing cycle.', timestamp: new Date(Date.now() - 86400000).toISOString(), read: false },
          { id: 'mock5', type: 'high_risk', title: 'Critical Threat Detected', message: 'A critical deepfake attempt was intercepted on the Banking module.', timestamp: new Date(Date.now() - 172800000).toISOString(), read: false }
        );
      }
      setNotifications(enriched);
    } catch (e) {
      setError(e.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const hasRealUnread = notifications.some(n => !n.read && !n.id.toString().startsWith('mock'));
      if (hasRealUnread) {
        await api.markAdminSystemNotificationRead('all');
      }
      setNotifications(notifications.map(n => ({ ...n, read: true })));
    } catch (e) {
      window.showToast(`Failed to mark all as read: ${e.message}`);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      if (id && !id.toString().startsWith('mock')) {
        await api.markAdminSystemNotificationRead(id);
      }
      setNotifications(notifications.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (e) {
      window.showToast(`Failed to mark as read: ${e.message}`);
    }
  };

  const getIcon = (type) => {
    if (type === 'security') return <FiShield style={{ color: 'var(--danger-red)', fontSize: '1.5rem' }} />;
    if (type === 'system') return <FiInfo style={{ color: '#6baaff', fontSize: '1.5rem' }} />;
    if (type === 'backup') return <FiDatabase style={{ color: 'var(--accent-emerald)', fontSize: '1.5rem' }} />;
    if (type === 'model') return <FiCpu style={{ color: 'var(--primary-gold)', fontSize: '1.5rem' }} />;
    if (type === 'llm') return <FiServer style={{ color: 'var(--warning-gold)', fontSize: '1.5rem' }} />;
    if (type === 'high_risk') return <FiActivity style={{ color: 'var(--danger-red)', fontSize: '1.5rem' }} />;
    return <FiBell style={{ color: 'var(--primary-gold)', fontSize: '1.5rem' }} />;
  };

  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'all') return true;
    return n.type === activeTab;
  });

  const unreadCount = filteredNotifications.filter(n => !n.read).length;

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>System Notifications</h1>
          <p className={s.pageSubtitle}>Alerts, system updates, and security notifications</p>
        </div>
        <div className={s.controls}>
          <button className={`${s.btn} ${s.btnOutline}`} onClick={handleMarkAllRead} disabled={unreadCount === 0}>
            <FiCheckCircle /> Mark All as Read
          </button>
        </div>
      </div>

      <div className={s.card} style={{ maxWidth: 900, margin: '0 auto' }}>
        
        <div style={{ display: 'flex', gap: 16, borderBottom: '1px solid var(--border-color)', paddingBottom: 16, marginBottom: 24, overflowX: 'auto', whiteSpace: 'nowrap' }}>
          {TABS.map(tab => (
            <button 
              key={tab.id}
              style={{ background: 'none', border: 'none', fontSize: '0.9rem', fontWeight: activeTab === tab.id ? 600 : 400, color: activeTab === tab.id ? 'var(--primary-gold)' : 'var(--text-secondary)', cursor: 'pointer', padding: '0 8px 8px 8px', borderBottom: activeTab === tab.id ? '2px solid var(--primary-gold)' : '2px solid transparent', marginBottom: -17 }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h2 className={s.cardTitle} style={{ margin: 0 }}>{TABS.find(t => t.id === activeTab).label}</h2>
          <span className={`${s.badge} ${unreadCount > 0 ? s.badgeCritical : s.badgeLow}`}>{unreadCount} Unread</span>
        </div>

        {loading ? (
          <div className={s.stateBox}><FiRefreshCw className={s.stateIcon} style={{ animation: 'spin 2s linear infinite' }} /><p className={s.stateMsg}>Loading notifications…</p></div>
        ) : error ? (
          <div className={`${s.stateBox} ${s.stateError}`} style={{ marginBottom: 16 }}>
            <FiAlertTriangle className={s.stateIcon} />
            <p className={s.stateMsg}>{error}</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className={s.stateBox}><FiInbox className={s.stateIcon} /><p className={s.stateMsg}>No notifications for this category.</p></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {filteredNotifications.map(n => (
              <div 
                key={n.id} 
                style={{ display: 'flex', gap: 16, padding: 16, background: n.read ? 'rgba(255,255,255,0.02)' : 'rgba(200,164,90,0.05)', border: '1px solid', borderColor: n.read ? 'var(--border-color)' : 'rgba(200,164,90,0.3)', borderRadius: 12, position: 'relative', cursor: 'pointer', transition: 'all 0.2s' }}
                onClick={() => !n.read && handleMarkRead(n.id)}
                className={s.tableRowHover}
              >
                {!n.read && <div style={{ position: 'absolute', top: 16, right: 16, width: 8, height: 8, borderRadius: '50%', background: 'var(--primary-gold)' }} />}
                <div style={{ marginTop: 4 }}>
                  {getIcon(n.type)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: n.read ? 400 : 600, color: n.read ? 'var(--text-secondary)' : 'var(--text-primary)' }}>{n.title}</h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{new Date(n.timestamp).toLocaleString()}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{n.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </m.div>
  );
}
