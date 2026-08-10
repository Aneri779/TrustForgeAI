import React from 'react';
import { FiCheckCircle, FiAlertTriangle, FiShieldOff } from 'react-icons/fi';
import styles from './Badges.module.css';

export function RiskBadge({ score, label }) {
  let type = 'safe';
  let text = label || 'Safe';
  let Icon = FiCheckCircle;

  const numericScore = typeof score === 'number' ? score : null;

  if (numericScore !== null) {
    if (numericScore >= 75) {
      type = 'dangerous';
      text = `Dangerous (${numericScore}%)`;
      Icon = FiShieldOff;
    } else if (numericScore >= 40) {
      type = 'suspicious';
      text = `Suspicious (${numericScore}%)`;
      Icon = FiAlertTriangle;
    } else {
      type = 'safe';
      text = `Safe (${numericScore}%)`;
      Icon = FiCheckCircle;
    }
  } else if (text) {
    const norm = text.toLowerCase();
    if (norm.includes('danger') || norm.includes('high') || norm.includes('malicious')) {
      type = 'dangerous';
      Icon = FiShieldOff;
    } else if (norm.includes('suspicious') || norm.includes('medium') || norm.includes('warn')) {
      type = 'suspicious';
      Icon = FiAlertTriangle;
    } else {
      type = 'safe';
      Icon = FiCheckCircle;
    }
  }

  return (
    <span className={`${styles.badge} ${styles[type]}`}>
      <Icon className={styles.icon} />
      {text}
    </span>
  );
}

export function StatusBadge({ status }) {
  const norm = (status || '').toLowerCase();
  let type = 'safe';
  let text = status || 'Completed';

  if (norm.includes('danger') || norm.includes('failed') || norm.includes('error')) {
    type = 'dangerous';
  } else if (norm.includes('suspicious') || norm.includes('pending') || norm.includes('process')) {
    type = 'suspicious';
  }

  return (
    <span className={`${styles.statusBadge} ${styles[type]}`}>
      <span className={styles.dot} />
      {text}
    </span>
  );
}
