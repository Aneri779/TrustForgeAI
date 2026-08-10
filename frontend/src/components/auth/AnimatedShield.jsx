import React from 'react';
import { m } from 'framer-motion';
import { FiLock, FiShield, FiUser, FiCpu, FiKey } from 'react-icons/fi';
import { MdFingerprint } from 'react-icons/md';

export default function AnimatedShield() {
  return (
    <div style={{
      position: 'relative',
      width: '100%',
      height: '100%',
      minHeight: '400px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}>
      {/* ── Holographic Layered Drop Shadows & Glows ── */}
      <m.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.15, 0.4, 0.15] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ position: 'absolute', width: '300px', height: '300px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(63,203,137,0.2) 0%, transparent 70%)' }}
      />
      <m.div
        animate={{ scale: [1, 1.4, 1], opacity: [0.1, 0.3, 0.1] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        style={{ position: 'absolute', width: '450px', height: '450px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(200,164,90,0.15) 0%, transparent 70%)' }}
      />

      {/* ── Cascading Encrypted Particles (Binary streams) ── */}
      {[...Array(12)].map((_, i) => (
        <m.div
          key={`bin-${i}`}
          initial={{ y: -200, opacity: 0 }}
          animate={{ y: 200, opacity: [0, 0.8, 0] }}
          transition={{
            duration: 4 + Math.random() * 3,
            repeat: Infinity,
            delay: Math.random() * 5,
            ease: 'linear'
          }}
          style={{
            position: 'absolute',
            left: `${10 + (i * 8)}%`,
            color: 'rgba(63,203,137,0.4)',
            fontFamily: 'monospace',
            fontSize: '0.75rem',
            fontWeight: 'bold',
            zIndex: 1,
            pointerEvents: 'none'
          }}
        >
          {Math.random() > 0.5 ? '01' : '10'}
        </m.div>
      ))}

      {/* ── Rotating Rings with Complex Dashes & Counter-Rotations ── */}
      <m.div
        animate={{ rotate: 360 }}
        transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
        style={{ 
          position: 'absolute', 
          width: '280px', 
          height: '280px', 
          borderRadius: '50%', 
          border: '2px dashed rgba(63, 203, 137, 0.25)',
          borderTopColor: 'rgba(63, 203, 137, 0.6)'
        }}
      />
      <m.div
        animate={{ rotate: -360 }}
        transition={{ duration: 35, repeat: Infinity, ease: 'linear' }}
        style={{ 
          position: 'absolute', 
          width: '360px', 
          height: '360px', 
          borderRadius: '50%', 
          border: '1px solid rgba(200, 164, 90, 0.15)', 
          borderBottom: '3px solid rgba(200, 164, 90, 0.4)',
          borderLeft: '3px solid transparent'
        }}
      />
      {/* Outer slow ring */}
      <m.div
        animate={{ rotate: 360 }}
        transition={{ duration: 50, repeat: Infinity, ease: 'linear' }}
        style={{ 
          position: 'absolute', 
          width: '420px', 
          height: '420px', 
          borderRadius: '50%', 
          border: '1px dotted rgba(255, 255, 255, 0.1)', 
        }}
      />

      {/* ── Cyber Hexagons & Floating Nodes ── */}
      {[...Array(6)].map((_, i) => {
        const Icon = [FiCpu, FiLock, FiKey][i % 3];
        const color = i % 2 === 0 ? '#3FCB89' : '#C8A45A';
        return (
          <m.div
            key={`hex-${i}`}
            animate={{
              y: [0, -15, 0],
              opacity: [0.3, 0.9, 0.3],
              rotate: [0, 45, 0]
            }}
            transition={{
              duration: 4 + i,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: i * 0.4
            }}
            style={{
              position: 'absolute',
              left: `${20 + (i * 12)}%`,
              top: `${15 + (i * 12)}%`,
              width: '28px',
              height: '28px',
              border: `1px solid ${color}66`,
              clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
              background: 'rgba(6,9,7,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 0 10px ${color}40`,
              zIndex: 2
            }}
          >
            <Icon color={color} size={12} />
          </m.div>
        );
      })}

      {/* ── Neural Network SVG Paths (AI Pulse) ── */}
      <svg style={{ position: 'absolute', width: '100%', height: '100%', zIndex: 1 }}>
        <m.path
          d="M 20,80 L 120,180 L 250,250"
          stroke="rgba(63,203,137,0.3)"
          strokeWidth="1.5"
          fill="none"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
        />
        <m.path
          d="M 380,120 L 300,200 L 250,250"
          stroke="rgba(200,164,90,0.3)"
          strokeWidth="1.5"
          fill="none"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: [0, 1, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'linear', delay: 1.5 }}
        />
      </svg>

      <m.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ position: 'absolute', left: '10%', top: '50%', color: 'var(--primary-gold)', zIndex: 10, filter: 'drop-shadow(0 0 10px rgba(200,164,90,0.6))' }}
      >
        <svg width="60" height="70" viewBox="0 0 100 115" fill="none">
          <path d="M50 5 L95 25 L95 60 C95 90 50 110 50 110 C50 110 5 90 5 60 L5 25 Z" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" fill="rgba(200,164,90,0.05)" />
        </svg>
        <FiUser size={24} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'var(--primary-gold)' }} />
      </m.div>

      <m.div
        animate={{ y: [0, 15, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        style={{ position: 'absolute', right: '15%', top: '35%', color: 'var(--primary-gold)', zIndex: 10, filter: 'drop-shadow(0 0 10px rgba(200,164,90,0.6))' }}
      >
        <svg width="50" height="60" viewBox="0 0 100 115" fill="none">
          <path d="M50 5 L95 25 L95 60 C95 90 50 110 50 110 C50 110 5 90 5 60 L5 25 Z" stroke="currentColor" strokeWidth="2" fill="rgba(200,164,90,0.1)" />
        </svg>
        <FiLock size={20} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'var(--primary-gold)' }} />
      </m.div>

      <m.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        style={{ position: 'absolute', right: '20%', bottom: '25%', color: 'var(--primary-gold)', zIndex: 10, filter: 'drop-shadow(0 0 10px rgba(200,164,90,0.6))' }}
      >
        <svg width="40" height="50" viewBox="0 0 100 115" fill="none">
          <path d="M50 5 L95 25 L95 60 C95 90 50 110 50 110 C50 110 5 90 5 60 L5 25 Z" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" fill="rgba(200,164,90,0.05)" />
        </svg>
        <FiShield size={16} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: 'var(--primary-gold)' }} />
      </m.div>

      <m.div
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        style={{ 
          position: 'relative', 
          zIndex: 10, 
          filter: 'drop-shadow(0 15px 35px rgba(63,203,137, 0.4)) drop-shadow(0 0 15px rgba(63,203,137,0.2))'
        }}
      >
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* Outer glowing shield SVG */}
          <svg width="240" height="280" viewBox="0 0 100 115" fill="none" style={{ filter: 'drop-shadow(0 0 10px rgba(63,203,137,0.8))' }}>
            <path d="M50 5 L95 25 L95 60 C95 90 50 110 50 110 C50 110 5 90 5 60 L5 25 Z" stroke="var(--accent-emerald)" strokeWidth="1" fill="rgba(63,203,137,0.05)" />
            <path d="M50 10 L88 28 L88 58 C88 85 50 103 50 103 C50 103 12 85 12 58 L12 28 Z" stroke="var(--primary-gold)" strokeWidth="0.5" strokeDasharray="2 2" fill="none" opacity="0.5" />
          </svg>
          
          {/* Inner Fingerprint */}
          <MdFingerprint size={120} color="var(--primary-gold)" style={{ position: 'absolute', zIndex: 12, opacity: 0.9, filter: 'drop-shadow(0 0 15px rgba(200, 164, 90, 0.8))' }} />
        </div>
        
        {/* ── Scanning Beam Inside the Shield ── */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden', borderRadius: '12px' }}>
          <m.div
            animate={{ top: ['-20%', '120%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
            style={{ 
              position: 'absolute', 
              left: 0, 
              right: 0, 
              height: '3px', 
              background: 'linear-gradient(90deg, transparent, rgba(63,203,137,0.9), transparent)', 
              boxShadow: '0 0 15px rgba(63,203,137,0.8)' 
            }}
          />
        </div>
      </m.div>

    </div>
  );
}
