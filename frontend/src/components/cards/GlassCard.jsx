import React, { useRef, useState } from 'react';
import { m } from 'framer-motion';

export default function GlassCard({ children, className = '', hoverable = true, onClick, style = {}, ...props }) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e) => {
    if (!hoverable || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Calculate rotation angle (max 8 degrees)
    const rotateX = ((y / rect.height) - 0.5) * -12;
    const rotateY = ((x / rect.width) - 0.5) * 12;

    setTilt({ x: rotateX, y: rotateY });
    setSpotlight({ x, y });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ x: 0, y: 0 });
  };

  const cardStyle = {
    background: 'var(--card-bg)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    border: '1px solid var(--border-gold)',
    borderRadius: 'var(--radius-card)',
    padding: 'var(--space-24)',
    boxShadow: 'var(--shadow-gold-glow)',
    position: 'relative',
    overflow: 'hidden',
    cursor: onClick ? 'pointer' : 'default',
    transformStyle: 'preserve-3d',
    transition: isHovered ? 'border-color 0.2s, box-shadow 0.2s' : 'all 0.5s cubic-bezier(0.23, 1, 0.32, 1)',
    ...style
  };

  const spotlightStyle = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    background: `radial-gradient(circle 120px at ${spotlight.x}px ${spotlight.y}px, rgba(200, 164, 90, 0.12), transparent)`,
    opacity: isHovered ? 1 : 0,
    transition: 'opacity 0.3s ease',
    zIndex: 1
  };

  return (
    <m.div
      ref={cardRef}
      style={cardStyle}
      className={className}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      animate={hoverable ? {
        rotateX: tilt.x,
        rotateY: tilt.y,
        scale: isHovered ? 1.015 : 1,
        boxShadow: isHovered
          ? '0 15px 35px rgba(200, 164, 90, 0.18), 0 0 15px rgba(63, 203, 137, 0.05)'
          : '0 8px 30px rgba(0, 0, 0, 0.3)'
      } : {}}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      onClick={onClick}
      {...props}
    >
      <div style={spotlightStyle} />
      <div style={{ position: 'relative', zIndex: 2 }}>
        {children}
      </div>
    </m.div>
  );
}
