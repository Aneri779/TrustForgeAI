import React from 'react';
import { m } from 'framer-motion';
import styles from './GlassCard.module.css';

export default function GlassCard({ children, className = '', hoverable = false, onClick, ...props }) {
  const CardComponent = hoverable ? motion.div : 'div';
  const motionProps = hoverable
    ? {
        whileHover: { y: -6, scale: 1.02, transition: { duration: 0.2, ease: 'easeOut' } },
        whileTap: onClick ? { scale: 0.98 } : undefined,
      }
    : {};

  return (
    <CardComponent
      className={`${styles.card} ${hoverable ? styles.hoverable : ''} ${className}`}
      onClick={onClick}
      {...motionProps}
      {...props}
    >
      {children}
    </CardComponent>
  );
}
