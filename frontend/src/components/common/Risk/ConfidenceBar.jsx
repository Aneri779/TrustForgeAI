import React from 'react';
import { m } from 'framer-motion';
import styles from './ConfidenceBar.module.css';

export default function ConfidenceBar({ value = 0, risk = 'Safe', label = 'Confidence' }) {
  // Determine color theme based on risk label
  const norm = risk.toLowerCase();
  let colorVar = 'var(--primary-purple)';
  let glowColor = 'rgba(139, 92, 246, 0.4)';

  if (norm.includes('safe') || norm.includes('low')) {
    colorVar = 'var(--safe-green)';
    glowColor = 'rgba(34, 197, 94, 0.4)';
  } else if (norm.includes('suspect') || norm.includes('warn') || norm.includes('medium')) {
    colorVar = 'var(--warning-orange)';
    glowColor = 'rgba(245, 158, 11, 0.4)';
  } else if (norm.includes('danger') || norm.includes('high') || norm.includes('malicious')) {
    colorVar = 'var(--danger-red)';
    glowColor = 'rgba(239, 68, 68, 0.4)';
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.label}>{label}</span>
        <span className={styles.value} style={{ color: colorVar }}>{value}%</span>
      </div>
      <div className={styles.barTrack}>
        <m.div
          className={styles.barFill}
          initial={{ width: '0%' }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{
            backgroundColor: colorVar,
            boxShadow: `0 0 10px ${glowColor}`
          }}
        />
      </div>
    </div>
  );
}
