import React from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiHome } from 'react-icons/fi';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton } from '../../components/common/Button/Buttons';
import { LogoSVG } from '../../components/layout/Navbar/Navbar';
import styles from './NotFound.module.css';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className="aurora-container">
        <div className="aurora-blur aurora-low" />
      </div>

      <m.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <GlassCard className={styles.card}>
          <div className={styles.artWrapper}>
            <div className={styles.glowingBackground} />
            <LogoSVG size={100} className={styles.pulseLogo} />
          </div>

          <h1 className={styles.errorCode}>404</h1>
          <h2 className={styles.title}>Secure Endpoint Not Found</h2>
          <p className={styles.description}>
            The node or investigation address you are trying to access does not exist or has been archived under security protocols.
          </p>

          <PrimaryButton onClick={() => navigate('/')} icon={FiHome}>
            Return Home
          </PrimaryButton>
        </GlassCard>
      </m.div>
    </div>
  );
}
