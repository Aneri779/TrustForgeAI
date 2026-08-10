import React, { useState } from 'react';
import { m } from 'framer-motion';

export function PrimaryButton({ children, onClick, icon: Icon, type = 'button', disabled = false, className = '', ...props }) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const newRipple = { id: Date.now(), x, y };

    setRipples((prev) => [...prev, newRipple]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== newRipple.id));
    }, 600);

    if (onClick) onClick(e);
  };

  return (
    <m.button
      type={type}
      onClick={handleClick}
      disabled={disabled}
      className={`primary-btn ${className}`}
      whileHover={disabled ? {} : { y: -2, scale: 1.02 }}
      whileTap={disabled ? {} : { scale: 0.98 }}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
        border: 'none',
        borderRadius: 'var(--radius-button)',
        color: '#060907',
        fontFamily: 'var(--font-body)',
        fontWeight: '600',
        height: '46px',
        padding: '0 24px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        boxShadow: '0 4px 15px rgba(200, 164, 90, 0.15)',
        transition: 'all 0.2s ease',
        opacity: disabled ? 0.6 : 1
      }}
      {...props}
    >
      {/* Ripple render */}
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          style={{
            position: 'absolute',
            background: 'rgba(255, 255, 255, 0.4)',
            borderRadius: '50%',
            width: '10px',
            height: '10px',
            transform: 'translate(-50%, -50%)',
            left: ripple.x,
            top: ripple.y,
            animation: 'ripple-anim 0.6s ease-out',
            pointerEvents: 'none'
          }}
        />
      ))}
      {Icon && <Icon style={{ fontSize: '18px' }} />}
      {children}
    </m.button>
  );
}

export function SecondaryButton({ children, onClick, icon: Icon, type = 'button', disabled = false, className = '', ...props }) {
  return (
    <m.button
      type={type}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`secondary-btn ${className}`}
      whileHover={disabled ? {} : { y: -2, background: 'rgba(200, 164, 90, 0.06)', borderColor: 'var(--primary-gold)' }}
      whileTap={disabled ? {} : { scale: 0.98 }}
      style={{
        background: 'transparent',
        border: '1px solid rgba(195, 170, 95, 0.3)',
        borderRadius: 'var(--radius-button)',
        color: 'var(--primary-gold)',
        fontFamily: 'var(--font-body)',
        fontWeight: '600',
        height: '46px',
        padding: '0 24px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        transition: 'all 0.2s ease',
        opacity: disabled ? 0.6 : 1
      }}
      {...props}
    >
      {Icon && <Icon style={{ fontSize: '18px' }} />}
      {children}
    </m.button>
  );
}

export function WarningButton({ children, onClick, icon: Icon, type = 'button', disabled = false, className = '', ...props }) {
  return (
    <m.button
      type={type}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      whileHover={disabled ? {} : { y: -2, scale: 1.02 }}
      whileTap={disabled ? {} : { scale: 0.98 }}
      style={{
        background: 'linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)',
        border: 'none',
        borderRadius: 'var(--radius-button)',
        color: '#FFFFFF',
        fontFamily: 'var(--font-body)',
        fontWeight: '600',
        height: '46px',
        padding: '0 24px',
        cursor: disabled ? 'not-allowed' : 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        boxShadow: '0 4px 15px rgba(239, 68, 68, 0.15)',
        transition: 'all 0.2s ease',
        opacity: disabled ? 0.6 : 1
      }}
      {...props}
    >
      {Icon && <Icon style={{ fontSize: '18px' }} />}
      {children}
    </m.button>
  );
}
