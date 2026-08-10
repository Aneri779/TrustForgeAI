import React, { useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import styles from './Buttons.module.css';

const buttonVariants = {
  hover: {
    y: -4,
    scale: 1.02,
    boxShadow: '0 12px 30px rgba(200, 164, 90, 0.4)',
    transition: { type: 'spring', stiffness: 400, damping: 25 }
  },
  tap: {
    y: 0,
    scale: 0.95,
    boxShadow: '0 4px 15px rgba(200, 164, 90, 0.2)',
    transition: { type: 'spring', stiffness: 500, damping: 20 }
  }
};

export function PrimaryButton({ children, className = '', onClick, type = 'button', disabled = false, loading = false, icon: Icon, ...props }) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    if (disabled || loading) return;
    
    // Ripple effect calculation
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const newRipple = { x, y, id: Date.now() };
    setRipples(prev => [...prev, newRipple]);
    
    // Clear ripple after animation
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== newRipple.id));
    }, 600);
    
    if (onClick) onClick(e);
  };

  return (
    <m.button
      type={type}
      variants={buttonVariants}
      whileHover={(disabled || loading) ? {} : "hover"}
      whileTap={(disabled || loading) ? {} : "tap"}
      onClick={handleClick}
      disabled={disabled || loading}
      className={`${styles.btn} ${styles.primary} ${className}`}
      {...props}
    >
      <span className={styles.content}>
        {loading ? <span className={styles.spinner} /> : (Icon && <Icon className={styles.icon} />)}
        {children}
      </span>
      {/* Render Ripples */}
      {ripples.map(r => (
        <span 
          key={r.id} 
          className={styles.ripple} 
          style={{ left: r.x, top: r.y, width: 2, height: 2 }} 
        />
      ))}
    </m.button>
  );
}

export function SecondaryButton({ children, className = '', onClick, type = 'button', disabled = false, icon: Icon, ...props }) {
  return (
    <m.button
      type={type}
      variants={buttonVariants}
      whileHover={disabled ? {} : "hover"}
      whileTap={disabled ? {} : "tap"}
      onClick={onClick}
      disabled={disabled}
      className={`${styles.btn} ${styles.secondary} ${className}`}
      {...props}
    >
      <span className={styles.content}>
        {Icon && <Icon className={styles.icon} />}
        {children}
      </span>
    </m.button>
  );
}

export function DangerButton({ children, className = '', onClick, type = 'button', disabled = false, icon: Icon, ...props }) {
  return (
    <m.button
      type={type}
      variants={buttonVariants}
      whileHover={disabled ? {} : "hover"}
      whileTap={disabled ? {} : "tap"}
      onClick={onClick}
      disabled={disabled}
      className={`${styles.btn} ${styles.danger} ${className}`}
      {...props}
    >
      <span className={styles.content}>
        {Icon && <Icon className={styles.icon} />}
        {children}
      </span>
    </m.button>
  );
}
