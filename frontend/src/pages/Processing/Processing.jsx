import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { m, AnimatePresence } from 'framer-motion';
import { FiCheck, FiCpu, FiShield, FiFileText, FiUploadCloud, FiSearch, FiTarget, FiActivity, FiLayers } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import { LogoSVG } from '../../components/layout/Navbar/Navbar';
import InvestigationErrorPanel from '../../components/error/InvestigationErrorPanel';
import CancelScanButton from '../../components/common/CancelScanButton';
import styles from './Processing.module.css';

const pipelineStages = [
  { id: 1, label: 'Uploading', icon: FiUploadCloud, threshold: 11 },
  { id: 2, label: 'Metadata Extraction', icon: FiLayers, threshold: 22 },
  { id: 3, label: 'Deep AI Analysis', icon: FiCpu, threshold: 33 },
  { id: 4, label: 'Authenticity Detection', icon: FiShield, threshold: 44 },
  { id: 5, label: 'Manipulation Detection', icon: FiSearch, threshold: 55 },
  { id: 6, label: 'Threat Classification', icon: FiTarget, threshold: 66 },
  { id: 7, label: 'Confidence Calculation', icon: FiActivity, threshold: 77 },
  { id: 8, label: 'Report Generation', icon: FiFileText, threshold: 88 },
  { id: 9, label: 'Completed', icon: FiCheck, threshold: 100 },
];

export default function Processing() {
  const navigate = useNavigate();
  const { processingState, currentInvestigation } = useInvestigation();
  const [currentStageIdx, setCurrentStageIdx] = useState(0);

  useEffect(() => {
    // Route to results page on completion
    if (processingState.status === 'completed' && currentInvestigation) {
      const delay = setTimeout(() => {
        navigate('/investigation/result', { state: { result: currentInvestigation } });
      }, 1000);
      return () => clearTimeout(delay);
    }
  }, [processingState.status, currentInvestigation, navigate]);

  useEffect(() => {
    // Determine current stage based on progress
    const progress = processingState.progress || 0;
    const activeStage = pipelineStages.findIndex(s => progress <= s.threshold);
    setCurrentStageIdx(activeStage === -1 ? pipelineStages.length - 1 : activeStage);
  }, [processingState.progress]);

  const currentStage = pipelineStages[currentStageIdx] || pipelineStages[pipelineStages.length - 1];

  if (processingState.status === 'error') {
    return (
      <div className={styles.processingPage}>
        <div className="aurora-container">
          <div className="aurora-blur aurora-low" />
        </div>
        <div className={styles.containerContent} style={{ paddingTop: '64px' }}>
          <InvestigationErrorPanel />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.processingPage} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minHeight: '100vh', padding: '40px 20px', position: 'relative', overflow: 'hidden' }}>
      <div className="aurora-container">
        <div className="aurora-blur aurora-low" />
      </div>

      <div style={{ zIndex: 10, width: '100%', maxWidth: '900px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        
        {/* Animated Processing Cube & Scanning Pulse */}
        <div style={{ position: 'relative', width: '200px', height: '200px', marginBottom: '2rem' }}>
          {/* Scanning pulse */}
          <m.div
            animate={{ scale: [1, 1.5, 2], opacity: [0.8, 0.3, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', borderRadius: '50%', background: 'rgba(0, 255, 128, 0.2)' }}
          />
          {/* Cube container */}
          <m.div
            animate={{ rotateX: 360, rotateY: 360 }}
            transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
            style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', transformStyle: 'preserve-3d' }}
          >
            <LogoSVG size={100} style={{ filter: 'drop-shadow(0 0 20px rgba(0,255,128,0.5))' }} />
          </m.div>
        </div>

        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '2rem', margin: '0 0 10px 0', color: '#fff' }}>AI Engine Processing</h2>
          {/* Status typing animation */}
          <AnimatePresence mode="wait">
            <m.p
              key={currentStage.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              style={{ fontSize: '1.2rem', color: 'var(--primary-gold)', fontFamily: 'monospace' }}
            >
              {`> ${currentStage.label}...`}
            </m.p>
          </AnimatePresence>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '8px' }}>
            Estimated Progress: {processingState.progress}%
          </div>
        </div>

        {/* Vertical Animated AI Pipeline */}
        <div style={{ display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '600px', gap: '0', position: 'relative' }}>
          
          {/* Animated Connecting Line Background */}
          <div style={{ position: 'absolute', left: '23px', top: '24px', bottom: '24px', width: '2px', background: 'rgba(255,255,255,0.05)', zIndex: 0 }} />
          {/* Animated Connecting Line Foreground */}
          <m.div 
            style={{ position: 'absolute', left: '23px', top: '24px', width: '2px', background: 'linear-gradient(to bottom, var(--primary-gold), var(--accent-emerald))', zIndex: 1, originY: 0 }}
            animate={{ height: `${(currentStageIdx / (pipelineStages.length - 1)) * 100}%` }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
          />

          {pipelineStages.map((stage, idx) => {
            const isCompleted = idx < currentStageIdx;
            const isCurrent = idx === currentStageIdx;
            const isPending = idx > currentStageIdx;
            const Icon = stage.icon;

            let color = 'rgba(255,255,255,0.2)'; // pending
            let glow = 'none';
            if (isCompleted) {
              color = 'var(--accent-emerald)';
            } else if (isCurrent) {
              color = 'var(--primary-gold)';
              glow = '0 0 15px rgba(200,164,90,0.5)';
            }

            return (
              <div key={stage.id} style={{ display: 'flex', alignItems: 'center', gap: '20px', padding: '12px 0', zIndex: 2 }}>
                {/* Node */}
                <m.div
                  animate={isCurrent ? { scale: [1, 1.2, 1], boxShadow: [glow, '0 0 30px rgba(200,164,90,0.8)', glow] } : { scale: 1, boxShadow: 'none' }}
                  transition={{ duration: 1.5, repeat: isCurrent ? Infinity : 0 }}
                  style={{
                    width: '48px', height: '48px', borderRadius: '50%',
                    background: isCompleted ? 'rgba(0,255,128,0.1)' : isCurrent ? 'rgba(200,164,90,0.1)' : 'rgba(0,0,0,0.5)',
                    border: `2px solid ${color}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Icon color={color} size={20} />
                </m.div>

                {/* Label */}
                <div style={{ flex: 1, padding: '12px 20px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px', border: `1px solid ${isCurrent ? 'rgba(200,164,90,0.3)' : 'rgba(255,255,255,0.05)'}`, transition: 'all 0.3s' }}>
                  <span style={{ 
                    color: isPending ? 'rgba(255,255,255,0.4)' : '#fff',
                    fontWeight: isCurrent ? 'bold' : 'normal',
                    fontSize: '1rem'
                  }}>
                    {stage.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <CancelScanButton style={{ marginTop: '3rem' }} />
      </div>
    </div>
  );
}
