import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import {
  FiActivity, FiUsers, FiDatabase, FiCpu, FiServer,
  FiShield, FiAlertTriangle, FiFileText, FiLifeBuoy,
  FiBook, FiBell, FiHardDrive, FiSettings, FiUser,
  FiChevronRight, FiLogOut
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { LogoSVG } from '../../components/layout/Navbar/Navbar';
import styles from './AdminDashboard.module.css';

// ── Sidebar navigation structure ────────────────────────────────────────
const NAV_ITEMS = [
  { path: '/admin/dashboard', icon: FiActivity, label: 'Dashboard' },
  { path: '/admin/users', icon: FiUsers, label: 'Users' },
  { path: '/admin/scan-history', icon: FiDatabase, label: 'Scan History' },
  { path: '/admin/models', icon: FiCpu, label: 'AI Models' },
  { path: '/admin/llm-services', icon: FiServer, label: 'LLM & AI Services' },
  { path: '/admin/threat-analytics', icon: FiAlertTriangle, label: 'Threat Analytics' },
  { path: '/admin/reports', icon: FiFileText, label: 'Reports' },
];

const SECURITY_GROUP = {
  label: 'Security',
  icon: FiShield,
  children: [
    { path: '/admin/security/audit-logs', icon: FiBook, label: 'Audit Logs' },
    { path: '/admin/security/center', icon: FiShield, label: 'Security Center' },
    { path: '/admin/security/notifications', icon: FiBell, label: 'Notifications' },
  ],
};

const SYSTEM_GROUP = {
  label: 'System',
  icon: FiSettings,
  children: [
    { path: '/admin/system/backup', icon: FiHardDrive, label: 'Backup & Recovery' },
    { path: '/admin/system/settings', icon: FiSettings, label: 'Settings' },
    { path: '/admin/system/profile', icon: FiUser, label: 'Admin Profile' },
  ],
};

// ── Single nav link ──────────────────────────────────────────────────────
function NavItem({ path, icon: Icon, label }) {
  return (
    <NavLink
      to={path}
      className={({ isActive }) =>
        `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
      }
    >
      <Icon className={styles.navIcon} />
      <span className={styles.navLabel}>{label}</span>
    </NavLink>
  );
}

// ── Collapsible group ────────────────────────────────────────────────────
function NavGroup({ group }) {
  const [open, setOpen] = useState(false);
  const Icon = group.icon;

  return (
    <>
      <button
        className={styles.navItem}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <Icon className={styles.navIcon} />
        <span className={styles.navLabel}>{group.label}</span>
        <FiChevronRight
          className={`${styles.navChevron} ${open ? styles.navChevronOpen : ''}`}
        />
      </button>
      {open && (
        <div className={styles.nestedNav}>
          {group.children.map(item => (
            <NavItem key={item.path} {...item} />
          ))}
        </div>
      )}
    </>
  );
}

// ── AdminDashboard — layout shell with Outlet ────────────────────────────
export default function AdminDashboard() {
  const { requestLogout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    requestLogout();
  };

  return (
    <m.div
      className={styles.layout}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* ── Sidebar ── */}
      <nav className={styles.sidebar}>
        {/* Brand header */}
        <div className={styles.sidebarHeader}>
          <LogoSVG size={32} />
          <div className={styles.sidebarBrand}>
            <span className={styles.brandName}>TrustForge <span style={{ color: 'var(--primary-gold)' }}>AI</span></span>
          </div>
        </div>

        {/* Main nav */}
        <div className={styles.navSection}>
          {NAV_ITEMS.map(item => (
            <NavItem key={item.path} {...item} />
          ))}
        </div>

        <div className={styles.navDivider} />

        {/* Security group */}
        <div className={styles.navSection}>
          <NavGroup group={SECURITY_GROUP} />
        </div>

        {/* System group */}
        <div className={styles.navSection}>
          <NavGroup group={SYSTEM_GROUP} />
        </div>

        <div className={styles.navDivider} />

        {/* Logout */}
        <div className={styles.navSection}>
          <button className={styles.navItem} onClick={handleLogout}>
            <FiLogOut className={styles.navIcon} />
            <span className={styles.navLabel}>Logout</span>
          </button>
        </div>
      </nav>

      {/* ── Main content — React Router Outlet renders child routes here ── */}
      <main className={styles.content} style={{ padding: 0, display: "flex", flexDirection: "column" }}>
        <header style={{ height: 64, flexShrink: 0, display: "flex", justifyContent: "flex-end", alignItems: "center", padding: "0 32px", borderBottom: "1px solid var(--border-gold)", background: "var(--bg-card)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: 500 }}>System Admin</span>
            <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--bg-dark)", border: "1px solid var(--primary-gold)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--primary-gold)", overflow: "hidden" }}>
              {localStorage.getItem('admin_avatar') ? (
                <img src={localStorage.getItem('admin_avatar')} alt="Admin" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <FiUser size={18} />
              )}
            </div>
          </div>
        </header>
        <div style={{ flex: 1, overflow: "auto", padding: "32px" }}>
          <Outlet />
        </div>
      </main>
    </m.div>
  );
}
