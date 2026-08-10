import React, { useState, useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { LogoSVG } from '../layout/Navbar/Navbar';

const steps = [
  "Initializing AI Engine...",
  "Loading AI Models...",
  "Connecting Threat Intelligence...",
  "Preparing Neural Analysis...",
  "Ready"
];

export default function EnterpriseLoader({ fullScreen = false }) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (currentStep < steps.length - 1) {
      const timer = setTimeout(() => {
        setCurrentStep(prev => prev + 1);
      }, 800); // 800ms per step
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: fullScreen ? '100vh' : '400px',
      width: '100%',
      position: 'relative',
      background: fullScreen ? 'var(--bg-main)' : 'transparent',
      overflow: 'hidden'
    }}>
      {/* Background Cyber Grid Glow */}
      <m.div
        animate={{ opacity: [0.1, 0.3, 0.1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(circle at center, rgba(0, 255, 128, 0.05) 0%, transparent 60%)',
          zIndex: 0
        }}
      />

      <div style={{ zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* Animated Shield / Logo */}
        <div style={{ position: 'relative', marginBottom: '2rem' }}>
          <m.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            style={{
              position: 'absolute',
              inset: '-20px',
              borderRadius: '50%',
              border: '1px solid rgba(0, 255, 128, 0.3)',
              boxShadow: '0 0 20px rgba(0, 255, 128, 0.1)',
            }}
          />
          <m.div
            animate={{ rotateY: [0, 360] }}
            transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
            style={{ transformStyle: 'preserve-3d' }}
          >
            <LogoSVG size={80} style={{ filter: 'drop-shadow(0 0 15px rgba(200, 164, 90, 0.5))' }} />
          </m.div>
        </div>

        {/* Text Sequence */}
        <div style={{ height: '30px', position: 'relative', width: '300px', textAlign: 'center' }}>
          <AnimatePresence mode="wait">
            <m.p
              key={currentStep}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              style={{
                margin: 0,
                color: currentStep === steps.length - 1 ? 'var(--accent-emerald)' : 'var(--primary-gold)',
                fontFamily: 'monospace',
                fontSize: '1.1rem',
                fontWeight: currentStep === steps.length - 1 ? 'bold' : 'normal',
                position: 'absolute',
                width: '100%'
              }}
            >
              {`> ${steps[currentStep]}`}
            </m.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
