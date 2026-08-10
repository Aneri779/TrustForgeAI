import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiPlus, FiAlertCircle, FiCheck, FiInfo, FiBriefcase, FiMic, FiVideo, FiCpu, FiLayers } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton, SecondaryButton } from '../../components/common/Button/Buttons';
import UploadZone from '../../components/common/Upload/UploadZone';
import styles from './NewInvestigation.module.css';

const modelsList = [
  { id: 1, name: 'Fake Recruiter', desc: 'Identifies commission schemes, job phishing structures, and prepayment text triggers.', icon: FiBriefcase },
  { id: 2, name: 'Voice Clone', desc: 'Cross-examines audio spectrums for voice synthesis frequency variations.', icon: FiMic },
  { id: 3, name: 'Deepfake Video', desc: 'Checks anatomical pixel mapping inconsistencies in video tracks.', icon: FiVideo },
  { id: 4, name: 'Banking Scam', desc: 'Cross-checks money redirection patterns, invoice alterations, and fake routing headers.', icon: FiCpu },
  { id: 5, name: 'Image Analysis', desc: 'Detects Photoshop manipulation stamps, metadata variations, and pixel tampering.', icon: FiLayers }
];

export default function NewInvestigation() {
  const navigate = useNavigate();
  const { startInvestigation, investigations, addToast } = useInvestigation();
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileSelect = (file) => {
    setSelectedFile(file);
    addToast(`Payload loaded: ${file.name}`, 'info');
  };

  const handleStart = () => {
    if (!selectedFile) return;
    startInvestigation(selectedFile);
    navigate('/investigation/processing');
  };

  const handleCancel = () => {
    setSelectedFile(null);
  };

  return (
    <m.div
      className={styles.container}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45 }}
    >
      <div className={styles.header}>
        <span className={styles.label}>OPERATIONAL COMMAND</span>
        <h1 className={styles.title}>Start New Investigation</h1>
        <p className={styles.desc}>
          Upload a payload below. The digital forensics engine will decompile the item and execute our five security models in isolation.
        </p>
      </div>

      <div className={styles.layoutGrid}>
        {/* Left Side: Upload zone */}
        <div className={styles.uploadCol}>
          {!selectedFile ? (
            <UploadZone onFileSelect={handleFileSelect} />
          ) : (
            <m.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 100, damping: 15 }}
            >
              <GlassCard className={styles.selectedFileCard}>
                <div className={styles.fileDetailRow}>
                  <m.div 
                    className={styles.checkGlow}
                    initial={{ scale: 0, rotate: -45 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 200, delay: 0.15 }}
                  >
                    <FiCheck />
                  </m.div>
                  <div className={styles.fileMeta}>
                    <h3>{selectedFile.name}</h3>
                    <p>{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; {selectedFile.type || 'Binary Payload'}</p>
                  </div>
                </div>
                <div className={styles.actionBtns}>
                  <SecondaryButton onClick={handleCancel}>
                    Cancel
                  </SecondaryButton>
                  <PrimaryButton onClick={handleStart}>
                    Start Analysis
                  </PrimaryButton>
                </div>
              </GlassCard>
            </m.div>
          )}

          {/* Model Selector display */}
          <div className={styles.modelsContainer}>
            <h4 className={styles.sectionHeading}>Active Analysis Agents</h4>
            <div className={styles.modelsGrid}>
              {modelsList.map((model) => {
                const Icon = model.icon;
                return (
                  <GlassCard key={model.id} className={styles.modelCard}>
                    <Icon className={styles.modelIcon} />
                    <h5>{model.name}</h5>
                    <p>{model.desc}</p>
                  </GlassCard>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Side: Tips and Recents */}
        <div className={styles.sideCol}>
          {/* Tips Panel */}
          <GlassCard className={styles.tipsPanel}>
            <div className={styles.tipsHeader}>
              <FiInfo className={styles.infoIcon} />
              <h4>Investigation Tips</h4>
            </div>
            <ul className={styles.tipsList}>
              <li>Ensure images or screenshots are high-resolution to enable OCR scanners.</li>
              <li>Voice clones need at least 5 seconds of clear, uncompressed audio.</li>
              <li>Avoid modifying files or metadata headers prior to upload.</li>
              <li>Processing handles video recordings up to 500MB directly.</li>
            </ul>
          </GlassCard>

          {/* Recent list summary */}
          <GlassCard className={styles.recentPanel}>
            <h4>Recent Runs</h4>
            <div className={styles.recentList}>
              {investigations.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className={styles.recentItem}
                  onClick={() => navigate('/investigation/result', { state: { result: item } })}
                >
                  <div className={styles.recentMeta}>
                    <span className={styles.recentId}>{item.id}</span>
                    <span className={styles.recentName}>{item.fileName}</span>
                  </div>
                  <span className={`${styles.recentStatus} ${styles[item.status.toLowerCase()]}`}>
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </m.div>
  );
}
