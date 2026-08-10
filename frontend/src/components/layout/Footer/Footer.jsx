import React from 'react';
import { FiGithub, FiTwitter, FiLinkedin } from 'react-icons/fi';
import { m } from 'framer-motion';
import { LogoSVG } from '../Navbar/Navbar';
import styles from './Footer.module.css';

export default function Footer() {
  const handleScrollTo = (e, id) => {
    e.preventDefault();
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
    } else {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
  };

  return (
    <m.footer
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className={styles.footer}
    >
      <div className={styles.container}>
        <div className={styles.topSection}>
          {/* Left: Logo and Tagline */}
          <div className={styles.brand}>
            <div className={styles.logoRow}>
              <LogoSVG size={32} className={styles.logo} />
              <span className={styles.logoText}>TrustForge <span className={styles.logoHighlight}>AI</span></span>
            </div>
            <p className={styles.description}>
              Handcrafted forensic intelligence engine protecting digital trust, credentials, and detecting advanced scam payloads.
            </p>
          </div>

          {/* Center: Home, Features, How It Works, AI Models, About Us */}
          <div className={styles.centerLinks}>
            <a href="/" onClick={(e) => handleScrollTo(e, 'hero')} className={styles.footerLink}>Home</a>
            <a href="#features" onClick={(e) => handleScrollTo(e, 'features')} className={styles.footerLink}>Features</a>
            <a href="#how-it-works" onClick={(e) => handleScrollTo(e, 'how-it-works')} className={styles.footerLink}>How It Works</a>
            <a href="#models" onClick={(e) => handleScrollTo(e, 'models')} className={styles.footerLink}>AI Models</a>
            <a href="#about-us" onClick={(e) => handleScrollTo(e, 'about-us')} className={styles.footerLink}>About Us</a>
          </div>

          {/* Right: Contact & Socials */}
          <div className={styles.socialsColumn}>
            <h6 className={styles.columnTitle}>Connect</h6>
            <div className={styles.socials}>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
                <FiGithub />
              </a>
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
                <FiTwitter />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
                <FiLinkedin />
              </a>
            </div>
          </div>
        </div>

        <hr className={styles.divider} />

        <div className={styles.bottomSection}>
          <p className={styles.copy}>
            &copy; {new Date().getFullYear()} TrustForge AI Inc. All rights reserved. Built with Aurora Architecture.
          </p>
        </div>
      </div>
    </m.footer>
  );
}
