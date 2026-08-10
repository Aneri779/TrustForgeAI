import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { FiSettings, FiSave, FiAlertTriangle, FiCpu, FiHardDrive, FiMail, FiShield, FiRefreshCw } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

export default function SettingsView() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  
  const [activeTab, setActiveTab] = useState('ai');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminSettings();
      setSettings(res);
    } catch (e) {
      setError(e.message || 'Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (k, v) => setSettings(prev => ({ ...prev, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      // Exclude _singleton and updated_at if they exist
      const { _singleton, updated_at, ...updates } = settings;
      const cleanUpdates = {
        ...updates,
        max_upload_size_mb: parseInt(updates.max_upload_size_mb, 10) || 50,
        storage_retention_days: parseInt(updates.storage_retention_days, 10) || 90,
        confidence_threshold: parseFloat(updates.confidence_threshold) || 0.85,
        risk_threshold: parseFloat(updates.risk_threshold) || 0.70,
        retry_limit: parseInt(updates.retry_limit, 10) || 3,
        timeout_seconds: parseInt(updates.timeout_seconds, 10) || 30,
        max_token_limit: parseInt(updates.max_token_limit, 10) || 1024,
        temperature: parseFloat(updates.temperature) || 0.1
      };
      await api.updateAdminSettings(cleanUpdates);
      window.showToast('Global settings saved successfully.');
      loadSettings(); // refresh
    } catch (e) {
      window.showToast(`Failed to save settings: ${e.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={s.page}>
        <div className={s.stateBox}><FiRefreshCw className={s.stateIcon} style={{ animation: 'spin 2s linear infinite' }} /><p className={s.stateMsg}>Loading system settings…</p></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s.page}>
        <div className={`${s.stateBox} ${s.stateError}`}>
          <FiAlertTriangle className={s.stateIcon} />
          <h2 className={s.stateTitle}>Error</h2>
          <p className={s.stateMsg}>{error}</p>
        </div>
      </div>
    );
  }

  if (!settings) return null;

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>System Settings</h1>
          <p className={s.pageSubtitle}>Global configuration for the TrustForge platform</p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
        
        {/* Settings Navigation */}
        <div className={s.card} style={{ flex: '0 0 250px', padding: '16px 0' }}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {[
              { id: 'ai', icon: FiCpu, label: 'AI & Detection' },
              { id: 'storage', icon: FiHardDrive, label: 'Storage & Backup' },
              { id: 'security', icon: FiShield, label: 'Security & Access' },
            ].map(tab => (
              <li key={tab.id} style={{ padding: '0 16px' }}>
                <button 
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: activeTab === tab.id ? 'rgba(107,170,255,0.1)' : 'transparent',
                    border: 'none',
                    padding: '12px 16px',
                    borderRadius: 8,
                    color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontSize: '0.9rem',
                    fontWeight: activeTab === tab.id ? 500 : 400,
                    transition: 'all 0.2s',
                  }}
                >
                  <tab.icon style={{ fontSize: '1.1rem', color: activeTab === tab.id ? 'var(--primary-blue)' : 'inherit' }} />
                  {tab.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Settings Content */}
        <div className={s.card} style={{ flex: 1 }}>
          <h2 className={s.cardTitle} style={{ marginBottom: 32 }}>
            {activeTab === 'general' && 'General Configuration'}
            {activeTab === 'ai' && 'AI & Detection Rules'}
            {activeTab === 'storage' && 'Storage & Backup Strategies'}
            {activeTab === 'security' && 'Security & Access Control'}
            {activeTab === 'email' && 'System Notifications'}
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            
            {activeTab === 'general' && (
              <>
                <div>
                  <label className={s.formLabel}>Platform Name</label>
                  <input type="text" className={s.input} value={settings.platform_name || ''} onChange={e => handleChange('platform_name', e.target.value)} />
                </div>
                <div>
                  <label className={s.formLabel}>Support Email Address</label>
                  <input type="email" className={s.input} value={settings.support_email || ''} onChange={e => handleChange('support_email', e.target.value)} />
                </div>
              </>
            )}

            {activeTab === 'ai' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  <div>
                    <label className={s.formLabel}>Default AI Model</label>
                    <input type="text" className={s.input} value={settings.default_ai_model || ''} onChange={e => handleChange('default_ai_model', e.target.value)} />
                  </div>
                  <div>
                    <label className={s.formLabel}>Default LLM Provider</label>
                    <select className={s.select} value={settings.default_llm_provider || 'gemini'} onChange={e => handleChange('default_llm_provider', e.target.value)}>
                      <option value="gemini">Google Gemini</option>
                      <option value="groq">Groq</option>
                    </select>
                  </div>
                  <div>
                    <label className={s.formLabel}>Global Confidence Threshold</label>
                    <input type="number" step="0.01" min="0" max="1" className={s.input} value={settings.confidence_threshold ?? 0.7} onChange={e => handleChange('confidence_threshold', parseFloat(e.target.value))} />
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>Minimum confidence required to flag as threat.</p>
                  </div>
                  <div>
                    <label className={s.formLabel}>Global Risk Threshold</label>
                    <input type="number" step="0.01" min="0" max="1" className={s.input} value={settings.risk_threshold ?? 0.5} onChange={e => handleChange('risk_threshold', parseFloat(e.target.value))} />
                  </div>
                  <div>
                    <label className={s.formLabel}>Max Token Limit</label>
                    <input type="number" className={s.input} value={settings.max_token_limit ?? 4096} onChange={e => handleChange('max_token_limit', parseInt(e.target.value))} />
                  </div>
                  <div>
                    <label className={s.formLabel}>Temperature</label>
                    <input type="number" step="0.01" min="0" max="2" className={s.input} value={settings.temperature ?? 0.05} onChange={e => handleChange('temperature', parseFloat(e.target.value))} />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'storage' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                  <div>
                    <label className={s.formLabel}>Max Upload Size (MB)</label>
                    <input type="number" className={s.input} value={settings.max_upload_size_mb ?? 50} onChange={e => handleChange('max_upload_size_mb', parseInt(e.target.value))} />
                  </div>
                  <div>
                    <label className={s.formLabel}>Log Retention (Days)</label>
                    <input type="number" className={s.input} value={settings.storage_retention_days ?? 90} onChange={e => handleChange('storage_retention_days', parseInt(e.target.value))} />
                  </div>
                </div>
                <div>
                  <label className={s.formLabel}>Automated Backup Schedule (Cron)</label>
                  <input type="text" className={s.input} value={settings.backup_schedule || 'daily'} onChange={e => handleChange('backup_schedule', e.target.value)} placeholder="e.g. 0 0 * * *" />
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>System cron expression for database snapshots.</p>
                </div>
              </>
            )}

            {activeTab === 'security' && (
              <>
                <div>
                  <label className={s.formLabel}>Require MFA for Admins</label>
                  <select className={s.select} value={(settings.mfa_enabled ?? true).toString()} onChange={e => handleChange('mfa_enabled', e.target.value === 'true')}>
                    <option value="true">Enabled (Strict Mode)</option>
                    <option value="false">Disabled (Not Recommended)</option>
                  </select>
                </div>
                <div>
                  <label className={s.formLabel}>API Retry Limit</label>
                  <input type="number" className={s.input} value={settings.retry_limit ?? 3} onChange={e => handleChange('retry_limit', parseInt(e.target.value))} />
                </div>
                <div>
                  <label className={s.formLabel}>API Timeout (Seconds)</label>
                  <input type="number" className={s.input} value={settings.timeout_seconds ?? 30} onChange={e => handleChange('timeout_seconds', parseInt(e.target.value))} />
                </div>
              </>
            )}

            {activeTab === 'email' && (
              <>
                <div>
                  <label className={s.formLabel}>Email Notifications</label>
                  <select className={s.select} value={(settings.email_notifications_enabled ?? false).toString()} onChange={e => handleChange('email_notifications_enabled', e.target.value === 'true')}>
                    <option value="true">Enabled</option>
                    <option value="false">Disabled</option>
                  </select>
                </div>
              </>
            )}

          </div>

          <div style={{ marginTop: 32, paddingTop: 24, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
            {settings.updated_at && (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginRight: 'auto' }}>
                Last updated: {new Date(settings.updated_at).toLocaleString()}
              </span>
            )}
            <button className={`${s.btn} ${s.btnPrimary}`} onClick={handleSave} disabled={saving}>
              <FiSave /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>

      </div>
    </m.div>
  );
}
