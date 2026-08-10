import React, { useState } from 'react';
import { m } from 'framer-motion';
import { FiBell, FiGlobe, FiLock, FiEye, FiZap, FiTrash2, FiCheck, FiMoon, FiSun } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton, DangerButton } from '../../components/common/Button/Buttons';
import styles from './Settings.module.css';

export default function Settings() {
  const { addToast } = useInvestigation();

  const [notifications, setNotifications] = useState({
    investigationComplete: true,
    threatAlerts: true,
    weeklyReport: false,
    systemUpdates: true,
  });

  const [privacy, setPrivacy] = useState({
    shareAnonymousData: false,
    showOnlineStatus: true,
  });

  const [accessibility, setAccessibility] = useState({
    reducedMotion: false,
    highContrast: false,
  });

  const [language, setLanguage] = useState('en');

  const handleToggle = (section, key) => {
    if (section === 'notifications') {
      setNotifications(prev => ({ ...prev, [key]: !prev[key] }));
    } else if (section === 'privacy') {
      setPrivacy(prev => ({ ...prev, [key]: !prev[key] }));
    } else if (section === 'accessibility') {
      setAccessibility(prev => ({ ...prev, [key]: !prev[key] }));
    }
  };

  const handleSaveSettings = () => {
    addToast('Settings saved successfully.', 'success');
  };

  const handleDeleteAccount = () => {
    addToast('Account deletion request submitted. (Demo mode — no action taken.)', 'warning');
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
        <span className={styles.label}>SYSTEM CONFIGURATION</span>
        <h1 className={styles.title}>Settings</h1>
        <p className={styles.desc}>
          Manage notification rules, accessibility, privacy preferences, and account controls.
        </p>
      </div>

      <div className={styles.settingsGrid}>

        {/* Notifications */}
        <GlassCard className={styles.settingsCard}>
          <div className={styles.cardHeader}>
            <FiBell className={styles.headerIcon} />
            <h4>Notifications</h4>
          </div>
          <div className={styles.toggleList}>
            <ToggleRow
              label="Investigation Complete Alerts"
              description="Receive a push notification when a threat scan finishes."
              checked={notifications.investigationComplete}
              onChange={() => handleToggle('notifications', 'investigationComplete')}
            />
            <ToggleRow
              label="Critical Threat Alerts"
              description="Instant alerts when a Dangerous verdict is detected."
              checked={notifications.threatAlerts}
              onChange={() => handleToggle('notifications', 'threatAlerts')}
            />
            <ToggleRow
              label="Weekly Summary Report"
              description="A digest email of all scans conducted during the week."
              checked={notifications.weeklyReport}
              onChange={() => handleToggle('notifications', 'weeklyReport')}
            />
            <ToggleRow
              label="System Updates"
              description="Notifications about engine upgrades and maintenance."
              checked={notifications.systemUpdates}
              onChange={() => handleToggle('notifications', 'systemUpdates')}
            />
          </div>
        </GlassCard>

        {/* Language Preferences */}
        <GlassCard className={styles.settingsCard}>
          <div className={styles.cardHeader}>
            <FiGlobe className={styles.headerIcon} />
            <h4>Language</h4>
          </div>
          <div className={styles.selectGroup}>
            <label className={styles.selectLabel}>Interface Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className={styles.selectInput}
            >
              <option value="en">English (US)</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
              <option value="ja">日本語</option>
            </select>
          </div>
        </GlassCard>

        {/* Privacy Controls */}
        <GlassCard className={styles.settingsCard}>
          <div className={styles.cardHeader}>
            <FiLock className={styles.headerIcon} />
            <h4>Privacy</h4>
          </div>
          <div className={styles.toggleList}>
            <ToggleRow
              label="Share Anonymous Analytics"
              description="Allow TrustForge to collect usage metrics to improve AI models."
              checked={privacy.shareAnonymousData}
              onChange={() => handleToggle('privacy', 'shareAnonymousData')}
            />
            <ToggleRow
              label="Online Activity Status"
              description="Show your status as online to other team members."
              checked={privacy.showOnlineStatus}
              onChange={() => handleToggle('privacy', 'showOnlineStatus')}
            />
          </div>
        </GlassCard>

        {/* Accessibility */}
        <GlassCard className={styles.settingsCard}>
          <div className={styles.cardHeader}>
            <FiEye className={styles.headerIcon} />
            <h4>Accessibility</h4>
          </div>
          <div className={styles.toggleList}>
            <ToggleRow
              label="Reduced Motion"
              description="Minimize page transitions and hover animations."
              checked={accessibility.reducedMotion}
              onChange={() => handleToggle('accessibility', 'reducedMotion')}
            />
            <ToggleRow
              label="High Contrast Mode"
              description="Increase text and border contrast for readability."
              checked={accessibility.highContrast}
              onChange={() => handleToggle('accessibility', 'highContrast')}
            />
          </div>
        </GlassCard>

        {/* Account Management */}
        <GlassCard className={`${styles.settingsCard} ${styles.dangerZone}`}>
          <div className={styles.cardHeader}>
            <FiTrash2 className={styles.headerIconDanger} />
            <h4>Account</h4>
          </div>
          <p className={styles.dangerText}>
            Permanently delete your TrustForge AI identity node and all associated investigation archives. This action is irreversible.
          </p>
          <DangerButton onClick={handleDeleteAccount} icon={FiTrash2}>
            Delete Account
          </DangerButton>
        </GlassCard>

      </div>

      {/* Global Save */}
      <div className={styles.saveRow}>
        <PrimaryButton onClick={handleSaveSettings} icon={FiCheck}>
          Save All Settings
        </PrimaryButton>
      </div>
    </m.div>
  );
}

/* Internal Toggle Row Component */
function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className={styles.toggleRow}>
      <div className={styles.toggleInfo}>
        <span className={styles.toggleLabel}>{label}</span>
        <span className={styles.toggleDesc}>{description}</span>
      </div>
      <button
        onClick={onChange}
        className={`${styles.toggle} ${checked ? styles.toggleOn : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
      >
        <span className={styles.toggleKnob} />
      </button>
    </div>
  );
}
