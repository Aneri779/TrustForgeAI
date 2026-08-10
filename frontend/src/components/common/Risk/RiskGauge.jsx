import React, { useEffect, useState } from 'react';
import { m, useMotionValue, useTransform, animate } from 'framer-motion';
import styles from './RiskGauge.module.css';

export default function RiskGauge({ score = 0, verdict = 'Safe' }) {
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    // Count animation from 0 to score
    const controls = animate(0, score, {
      duration: 1.5,
      ease: 'easeOut',
      onUpdate: (value) => setDisplayScore(Math.round(value))
    });
    return () => controls.stop();
  }, [score]);

  // Calculate needle rotation: 0% maps to -90deg, 100% maps to +90deg (semi-circle range)
  const rotation = ((score / 100) * 180) - 90;

  // Determine risk category classes
  let riskColorClass = styles.safeColor;
  if (score >= 75) {
    riskColorClass = styles.dangerColor;
  } else if (score >= 40) {
    riskColorClass = styles.warningColor;
  }

  return (
    <div className={styles.gaugeContainer}>
      <div className={styles.gaugeWrapper}>
        <svg width="220" height="130" viewBox="0 0 220 130" className={styles.gaugeSvg}>
          <defs>
            {/* Gradient definition for gauge arc */}
            <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EF4444" />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          {/* Track Arc (Background) */}
          <path
            d="M 20 110 A 90 90 0 0 1 200 110"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Active Color Arc */}
          <path
            d="M 20 110 A 90 90 0 0 1 200 110"
            fill="none"
            stroke="url(#gaugeGradient)"
            strokeWidth="14"
            strokeLinecap="round"
            filter="url(#glow)"
          />

          {/* Pivot Center Point */}
          <circle cx="110" cy="110" r="8" fill="#FFFFFF" />
          <circle cx="110" cy="110" r="4" fill="#0D1411" />
        </svg>

        {/* Rotational Needle Pointer */}
        <m.div
          className={styles.needle}
          initial={{ rotate: -90 }}
          animate={{ rotate: rotation }}
          transition={{ duration: 1.5, ease: [0.25, 1, 0.5, 1] }}
        />

        {/* Core numbers display */}
        <div className={styles.textCenter}>
          <span className={`${styles.scoreNumber} ${riskColorClass}`}>{displayScore}%</span>
          <m.span 
            className={styles.verdictLabel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
          >
            {verdict}
          </m.span>
        </div>
      </div>
    </div>
  );
}
