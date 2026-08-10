import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import {
  FiGrid, FiMic, FiVideo, FiCreditCard, FiHeart, FiBriefcase, FiShield,
  FiClock, FiFileText, FiSettings, FiLogOut, FiChevronLeft, FiChevronRight,
  FiUser, FiBell, FiHelpCircle,
  FiUsers, FiDatabase, FiCpu, FiActivity, FiLock, FiServer, FiGlobe
} from 'react-icons/fi';
import { useAuth } from '../../../context/AuthContext';
import { useInvestigation } from '../../../context/InvestigationContext';
import styles from './Sidebar.module.css';

export default function Sidebar({ collapsed, setCollapsed }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { requestLogout, user } = useAuth();
  const { processingState, addToast } = useInvestigation();

  // Backend uses lowercase roles: "admin" / "user"
  const isAdmin = user?.role === 'admin';

  // User-focused sidebar links
  const userMenuItems = [
    { name: 'Dashboard', path: '/dashboard', icon: FiGrid },
    { divider: true, label: 'SCAN MODULES' },
    { name: 'Voice Clone', path: '/dashboard/voice', icon: FiMic },
    { name: 'Deepfake', path: '/dashboard/deepfake', icon: FiVideo },
    { name: 'Banking Scam', path: '/dashboard/banking', icon: FiCreditCard },
    { name: 'Romance Scam', path: '/dashboard/romance', icon: FiHeart },
    { name: 'Recruitment', path: '/dashboard/recruitment', icon: FiBriefcase },
    { name: 'APK Scanner', path: '/dashboard/apk', icon: FiShield },
    { divider: true, label: 'ACCOUNT' },
    { name: 'Reports', path: '/reports', icon: FiFileText },
    { name: 'Profile', path: '/profile', icon: FiUser },
  ];

  // Admin-focused sidebar links
  const adminMenuItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: FiGrid },
    { divider: true, label: 'MANAGEMENT' },
    { name: 'User Management', path: '/admin/users', icon: FiUsers },
    { name: 'AI Model Management', path: '/admin/models', icon: FiCpu },
    { name: 'Dataset Management', path: '/admin/datasets', icon: FiDatabase },
    { name: 'Threat Analytics', path: '/admin/analytics', icon: FiActivity },
    { divider: true, label: 'SYSTEM' },
    { name: 'Reports', path: '/admin/reports', icon: FiFileText },
    { name: 'Feedback & Support', path: '/admin/support', icon: FiHelpCircle },
    { name: 'Audit Logs', path: '/admin/audit', icon: FiClock },
    { name: 'Security Center', path: '/admin/security', icon: FiShield },
    { name: 'Backup & Recovery', path: '/admin/backup', icon: FiServer },
    { name: 'Settings', path: '/admin/settings', icon: FiSettings },
  ];

  const menuItems = isAdmin ? adminMenuItems : userMenuItems;

  const handleLogout = () => {
    if (processingState.status === 'processing') {
      addToast('Please wait, do not leave this page until the scan is complete.', 'warning');
      return;
    }
    requestLogout();
  };

  return (
    <m.aside
      className={`${styles.sidebar} glass-panel`}
      initial={{ x: -260, opacity: 0 }}
      animate={{ x: 0, opacity: 1, width: collapsed ? '80px' : '260px' }}
      transition={{
        x: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
        opacity: { duration: 0.5, ease: [0.16, 1, 0.3, 1] },
        width: { duration: 0.14, ease: [0.4, 0, 0.2, 1] }
      }}
    >
      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className={styles.toggleBtn}
        aria-label="Toggle Sidebar"
      >
        {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
      </button>

      {/* Navigation Links */}
      <nav className={styles.navMenu}>
        <m.div
          className={styles.navGroup}
          initial="hidden"
          animate="show"
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.04, delayChildren: 0.1 } }
          }}
        >
          {menuItems.map((item, idx) => {
            // Render section dividers
            if (item.divider) {
              if (collapsed) return null;
              return (
                <m.div
                  key={`div-${idx}`}
                  variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}
                  style={{
                    color: 'var(--text-secondary)',
                    fontSize: '0.65rem',
                    fontWeight: '700',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    padding: '16px 16px 6px',
                    opacity: 0.5
                  }}
                >
                  {item.label}
                </m.div>
              );
            }

            const Icon = item.icon;
            const isActive = location.pathname === item.path ||
              (item.path !== '/dashboard' && location.pathname.startsWith(item.path));

            return (
              <m.div
                key={item.name}
                variants={{ hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0 } }}
              >
                <NavLink
                  to={item.path}
                  className={`${styles.menuItem} ${isActive ? styles.active : ''}`}
                  onClick={(e) => {
                    if (processingState.status === 'processing') {
                      e.preventDefault();
                      addToast('Please wait, do not leave this page until the scan is complete.', 'warning');
                      return;
                    }
                    if (isActive) {
                      window.dispatchEvent(new CustomEvent('resetModuleForm'));
                    }
                  }}
                >
                  {isActive && (
                    <m.div
                      className={styles.activeIndicator}
                      layoutId="sidebar-active"
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <div className={styles.itemContent}>
                    <Icon className={styles.itemIcon} />
                    <AnimatePresence initial={false}>
                      {!collapsed && (
                        <m.span
                          className={styles.itemLabel}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -10 }}
                          transition={{ duration: 0.15 }}
                        >
                          {item.name}
                        </m.span>
                      )}
                    </AnimatePresence>
                  </div>
                </NavLink>
              </m.div>
            );
          })}
        </m.div>

        {/* Logout */}
        <button onClick={handleLogout} className={`${styles.menuItem} ${styles.logoutBtn}`}>
          <div className={styles.itemContent}>
            <FiLogOut className={styles.itemIcon} />
            {!collapsed && <span className={styles.itemLabel}>Logout</span>}
          </div>
        </button>
      </nav>
    </m.aside>
  );
}
