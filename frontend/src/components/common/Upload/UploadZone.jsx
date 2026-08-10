import React, { useState, useRef } from 'react';
import { m } from 'framer-motion';
import { FiUploadCloud, FiShield, FiFile, FiAlertCircle } from 'react-icons/fi';
import { LogoSVG } from '../../layout/Navbar/Navbar';
import styles from './UploadZone.module.css';

const shakeVariants = {
  shake: {
    x: [0, -10, 10, -10, 10, -5, 5, 0],
    transition: { duration: 0.5 }
  }
};

export default function UploadZone({ onFileSelect }) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const fileInputRef = useRef(null);

  // Accepted Mime Types
  const allowedExtensions = ['png', 'jpg', 'jpeg', 'webp', 'mp3', 'wav', 'ogg', 'm4a', 'mp4', 'mov', 'avi', 'mkv'];

  const validateFile = (file) => {
    if (!file) return false;

    // Check size (500MB limit)
    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      triggerError('File size exceeds the maximum limit of 500MB.');
      return false;
    }

    // Check extension
    const extension = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(extension)) {
      triggerError('Unsupported evidence format. Only Chat Screenshots, Images, Voice, or Video files are accepted.');
      return false;
    }

    setError('');
    return true;
  };

  const triggerError = (msg) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        onFileSelect(file);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        onFileSelect(file);
      }
    }
  };

  const onButtonClick = () => {
    fileInputRef.current.click();
  };

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={shake ? { x: [0, -10, 10, -10, 10, -5, 5, 0], opacity: 1, scale: dragActive ? 1.02 : 1 } : { opacity: 1, scale: dragActive ? 1.02 : 1 }}
      transition={shake ? { duration: 0.5 } : { duration: 0.3, ease: 'easeOut' }}
      className={`${styles.dropZone} ${dragActive ? styles.dragActive : ''} ${error ? styles.hasError : ''} glass-panel`}
      onDragEnter={handleDrag}
      onDragOver={handleDrag}
      onDragLeave={handleDrag}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        className={styles.fileInput}
        onChange={handleFileChange}
        accept=".png,.jpg,.jpeg,.webp,.mp3,.wav,.ogg,.m4a,.mp4,.mov,.avi,.mkv"
      />

      {/* Floating Holographic Scan Beam */}
      {dragActive && <div className={styles.scannerBeam} />}

      <div className={styles.containerContent}>
        <div className={styles.iconWrapper}>
          {dragActive ? (
            <m.div
              animate={{ y: [0, 8, 0] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            >
              <FiUploadCloud className={styles.uploadIconActive} />
            </m.div>
          ) : (
            <LogoSVG size={70} className={styles.fingerprintLogo} />
          )}
        </div>

        <h3 className={styles.heading}>
          {dragActive ? 'Drop evidence payload here' : 'Drag & Drop Digital Evidence'}
        </h3>
        <p className={styles.description}>
          Supported payloads: Chat Screenshots, Images, Voice Memos, or Video recordings (Max 500MB)
        </p>

        <button type="button" className={styles.selectBtn} onClick={onButtonClick}>
          Select File
        </button>
      </div>

      {error && (
        <div className={`${styles.errorAlert} glass-panel`}>
          <FiAlertCircle className={styles.errorIcon} />
          <span>{error}</span>
        </div>
      )}
    </m.div>
  );
}
