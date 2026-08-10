import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { FiBell, FiShield, FiUser, FiLogOut, FiMenu, FiX, FiActivity } from 'react-icons/fi';
import { m } from 'framer-motion';
import { useAuth } from '../../../context/AuthContext';
import { useInvestigation } from '../../../context/InvestigationContext';
import styles from './Navbar.module.css';

// Premium Custom Shield Fingerprint Logo SVG
export function LogoSVG({ className = '', size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        {/* Lighter gold for 3D highlights */}
        <linearGradient id="shieldGoldLight" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF1D0" />
          <stop offset="50%" stopColor="#E9C97C" />
          <stop offset="100%" stopColor="#C8A45A" />
        </linearGradient>
        {/* Darker gold for 3D shadows */}
        <linearGradient id="shieldGoldDark" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C8A45A" />
          <stop offset="70%" stopColor="#A67C2D" />
          <stop offset="100%" stopColor="#78561B" />
        </linearGradient>
        <linearGradient id="shieldGreenGrad" x1="50" y1="12" x2="50" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A6B52" />
          <stop offset="60%" stopColor="#0F3E2E" />
          <stop offset="100%" stopColor="#060907" />
        </linearGradient>
        {/* Reduced glow stdDeviation to 1.5 for a very subtle lighting effect */}
        <filter id="premiumLogoGlow" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="1.5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Thick Metallic Shield Outer Crest */}
      <path
        d="M50 12 L80 22 L80 50 C80 70, 62 84, 50 90 C38 84, 20 70, 20 50 L20 22 Z"
        stroke="url(#shieldGoldLight)"
        strokeWidth="4.5"
        fill="url(#shieldGreenGrad)"
        strokeLinejoin="round"
        filter="url(#premiumLogoGlow)"
      />

      {/* Inner shield border accent */}
      <path
        d="M50 17 L75 25 L75 49 C75 66, 60 79, 50 84 C40 79, 25 66, 25 49 L25 25 Z"
        stroke="url(#shieldGoldDark)"
        strokeWidth="1.5"
        fill="none"
        opacity="0.8"
      />

      {/* Left side wing (Stylized Inverted L) */}
      <path
        d="M42 47 L31 51 L31 55 L37 53 L37 66 L42 61 Z"
        fill="url(#shieldGoldLight)"
      />

      {/* Right side wing (Mirrored Inverted L) */}
      <path
        d="M58 47 L69 51 L69 55 L63 53 L63 66 L58 61 Z"
        fill="url(#shieldGoldDark)"
      />

      {/* Central T-pillar: Left side (Light Gold highlight) */}
      <path
        d="M50 31 L31 38 L31 43 L45 41 L45 67 L50 73 Z"
        fill="url(#shieldGoldLight)"
      />

      {/* Central T-pillar: Right side (Dark Gold shadow) */}
      <path
        d="M50 31 L69 38 L69 43 L55 41 L55 67 L50 73 Z"
        fill="url(#shieldGoldDark)"
      />
    </svg>
  );
}

/**
 * Generate initials from a name or email for the avatar placeholder.
 */
function getInitials(fullName, email) {
  if (fullName) {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0][0].toUpperCase();
  }
  if (email) return email[0].toUpperCase();
  return '?';
}

export default function Navbar() {
  const { user, requestLogout } = useAuth();
  const { notifications, toasts, removeToast } = useInvestigation();
  const [scrolled, setScrolled] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLogout = () => {
    if (processingState.status === 'processing') {
      addToast('Please wait, do not leave this page until the scan is complete.', 'warning');
      return;
    }
    requestLogout();
  };

  const { processingState, addToast } = useInvestigation();

  const handleHomeClick = (e) => {
    e.preventDefault();
    if (processingState.status === 'processing') {
      addToast('Please wait, do not leave this page until the scan is complete.', 'warning');
      return;
    }
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: 'hero' } });
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('replay-hero'));
      }, 100);
    } else {
      window.dispatchEvent(new CustomEvent('replay-hero'));
    }
  };

  const handleScrollTo = (e, id) => {
    e.preventDefault();
    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: id } });
      return;
    }
    const element = document.getElementById(id);
    if (element) {
      const offset = 90; // offset for fixed navbar
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth'
      });
    }
  };

  const isInternal = ['/dashboard', '/investigation', '/history', '/analytics', '/reports', '/profile', '/settings']
    .some(path => location.pathname.startsWith(path));

  const unreadCount = notifications.filter(n => !n.read).length;

  // Display name: prefer full_name, fall back to email
  const displayName = user?.full_name || user?.email || 'User';

  return (
    <m.nav
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={`${styles.navbar} ${scrolled ? styles.scrolled : ''} ${isInternal ? styles.internalNavbar : ''}`}
    >
      <div className={styles.container}>
        {/* Logo and Name */}
        <a href="/" onClick={handleHomeClick} className={styles.logoLink}>
          <LogoSVG size={36} className={styles.logo} />
          <span className={styles.logoText}>TrustForge <span className={styles.logoHighlight}>AI</span></span>
        </a>

        {/* Desktop Menu links (if on landing page) */}
        {!isInternal && (
          <div className={styles.navLinks}>
            <a href="/" onClick={handleHomeClick} className={styles.navLink}>Home</a>
            <a href="#features" onClick={(e) => handleScrollTo(e, 'features')} className={styles.navLink}>Features</a>
            <a href="#how-it-works" onClick={(e) => handleScrollTo(e, 'how-it-works')} className={styles.navLink}>How It Works</a>
            <a href="#models" onClick={(e) => handleScrollTo(e, 'models')} className={styles.navLink}>Models</a>
            <a href="#about-us" onClick={(e) => handleScrollTo(e, 'about-us')} className={styles.navLink}>About Us</a>
            <div style={{ display: 'flex', gap: '24px', alignItems: 'center', marginLeft: '8px' }}>
              <Link to="/login" className={styles.navLink}>Login</Link>
              <Link to="/signup" className={styles.dashboardCTA}>Sign Up</Link>
            </div>
          </div>
        )}

        {/* Dashboard Actions (User Profiling + Alert bells) */}
        {isInternal && (
          <div className={styles.dashboardActions}>
            {/* Notifications Bell (Admin Only) — lowercase role check */}
            {user?.role === 'admin' && (
              <div className={styles.actionWrapper}>
                <button
                  className={styles.actionIconBtn}
                  onClick={() => {
                    setShowNotifications(!showNotifications);
                    setShowProfileMenu(false);
                  }}
                >
                  <FiBell />
                  {unreadCount > 0 && <span className={styles.badgeCount}>{unreadCount}</span>}
                </button>

                {showNotifications && (
                  <div className={`${styles.dropdown} ${styles.notificationsDropdown} glass-panel`}>
                    <h5 className={styles.dropdownTitle}>Notifications</h5>
                    <div className={styles.dropdownList}>
                      {notifications.length === 0 ? (
                        <div className={styles.emptyDrop}>No new alerts</div>
                      ) : (
                        notifications.map(n => (
                          <div key={n.id} className={styles.notifItem}>
                            <p className={styles.notifText}>{n.text}</p>
                            <span className={styles.notifTime}>{n.time}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Profile Dropdown */}
            <div className={styles.actionWrapper}>
              <button
                className={styles.profileBtn}
                onClick={() => {
                  setShowProfileMenu(!showProfileMenu);
                  setShowNotifications(false);
                }}
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt="User Avatar"
                    className={styles.avatar}
                    style={{
                      width: '36px', height: '36px', borderRadius: '50%',
                      objectFit: 'cover', border: '1px solid var(--primary-gold)'
                    }}
                  />
                ) : (
                  <div className={styles.avatar} style={{
                    width: '36px', height: '36px', borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--primary-gold), var(--dark-gold))',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#060907', fontWeight: '700', fontSize: '0.85rem',
                    letterSpacing: '-0.02em'
                  }}>
                    {getInitials(user?.full_name, user?.email)}
                  </div>
                )}
              </button>

              {showProfileMenu && (
                <div className={`${styles.dropdown} ${styles.profileDropdown} glass-panel`}>
                  <div className={styles.userInfo}>
                    <p className={styles.userName}>{displayName}</p>
                    <p className={styles.userEmail}>{user?.email}</p>
                  </div>
                  <hr className={styles.divider} />
                  <Link to="/profile" className={styles.dropdownLink} onClick={() => setShowProfileMenu(false)}>
                    <FiUser className={styles.dropIcon} /> My Profile
                  </Link>
                  <button onClick={handleLogout} className={styles.dropdownLinkBtn}>
                    <FiLogOut className={styles.dropIcon} /> Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating Toast Notification Area */}
      <div className={styles.toastArea}>
        {toasts.map((toast) => (
          <div key={toast.id} className={`${styles.toastItem} glass-panel ${styles[toast.type]}`}>
            <span className={styles.toastMsg}>{toast.message}</span>
            <button onClick={() => removeToast(toast.id)} className={styles.toastCloseBtn}>
              <FiX />
            </button>
          </div>
        ))}
      </div>
    </m.nav>
  );
}
