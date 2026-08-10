import React from 'react';
import { NavLink } from 'react-router-dom';
import { FiMic, FiVideo, FiCreditCard, FiHeart, FiBriefcase, FiShield, FiArrowLeft } from 'react-icons/fi';
import styles from './SidebarDashboard.module.css';

const modules = [
  { name: 'Voice Clone', path: '/dashboard/voice', icon: FiMic },
  { name: 'Deepfake', path: '/dashboard/deepfake', icon: FiVideo },
  { name: 'Banking Scam', path: '/dashboard/banking', icon: FiCreditCard },
  { name: 'Romance Scam', path: '/dashboard/romance', icon: FiHeart },
  { name: 'Recruitment', path: '/dashboard/recruitment', icon: FiBriefcase },
  { name: 'APK Scanner', path: '/dashboard/apk', icon: FiShield },
];

export default function SidebarDashboard() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <span className={styles.logoTitle}>TrustForge <span style={{ color: 'var(--primary-gold)' }}>AI</span></span>
        <span className={styles.subtitle}>Dashboard Router</span>
      </div>
      <nav className={styles.nav}>
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <NavLink
              key={mod.path}
              to={mod.path}
              className={({ isActive }) => isActive ? `${styles.link} ${styles.active}` : styles.link}
            >
              <Icon className={styles.icon} />
              <span className={styles.name}>{mod.name}</span>
            </NavLink>
          );
        })}
      </nav>
      
      <div className={styles.footer}>
        <NavLink to="/dashboard" className={styles.backBtn}>
          <FiArrowLeft /> Back to Main
        </NavLink>
      </div>
    </aside>
  );
}
