import React, { useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { FiUploadCloud, FiFileText, FiLink, FiAlertCircle } from 'react-icons/fi';

export default function UploadZone({
  onPayloadLoaded, // callback that returns { type: 'file'|'text'|'url', data: File | string, name: string, size?: number, inputKind?: string }
  acceptedFormats = [], // e.g. ['.mp3', '.wav', '.ogg'] or ['.apk']
  maxSizeMB = 100,
  allowText = false,
  allowUrl = false,
  textPlaceholder = "Paste content logs or text transcript here...",
  urlPlaceholder = "Enter target scan URL...",
  // Tags the payload with which specific field this text/file represents
  // (e.g. "job_description", "offer_letter_text", "chat_log",
  // "profile_image") so callers building a multi-field module (recruitment,
  // romance) can route it to the right backend field instead of every tab's
  // input landing in the same generic slot.
  inputKind = null,
}) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState('');
  
  const [textVal, setTextVal] = useState('');
  const [urlVal, setUrlVal] = useState('');
  
  const fileInputRef = React.useRef(null);

  // Force-switch default sub-tab behavior based on configurations
  const mode = allowUrl ? 'url' : allowText ? 'text' : 'file';

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const validateFile = (file) => {
    if (!file) return false;
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxSizeMB) {
      setError(`File size exceeds limit (${maxSizeMB}MB max).`);
      return false;
    }
    if (acceptedFormats.length > 0) {
      const fileExt = '.' + file.name.split('.').pop().toLowerCase();
      if (!acceptedFormats.includes(fileExt)) {
        setError(`Unsupported file format. Supported: ${acceptedFormats.join(', ')}`);
        return false;
      }
    }
    setError('');
    return true;
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (validateFile(file)) {
        onPayloadLoaded({
          type: 'file',
          data: file,
          name: file.name,
          size: file.size,
          inputKind
        });
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (validateFile(file)) {
        onPayloadLoaded({
          type: 'file',
          data: file,
          name: file.name,
          size: file.size,
          inputKind
        });
      }
    }
  };

  const triggerFileInput = () => {
    if (fileInputRef.current) fileInputRef.current.click();
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!textVal.trim()) {
      setError('Please input text first.');
      return;
    }
    setError('');
    onPayloadLoaded({
      type: 'text',
      data: textVal,
      name: `Paste_Log_${new Date().toLocaleTimeString().replace(/:/g, '-')}.txt`,
      size: textVal.length,
      inputKind
    });
  };

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (!urlVal.trim()) {
      setError('Please input URL first.');
      return;
    }
    try {
      new URL(urlVal);
    } catch (_) {
      setError('Please enter a valid absolute URL (e.g. https://example.com)');
      return;
    }
    setError('');
    onPayloadLoaded({
      type: 'url',
      data: urlVal,
      name: urlVal.replace(/^https?:\/\//i, '').slice(0, 30) + '...',
      size: urlVal.length,
      inputKind
    });
  };

  return (
    <div style={{ width: '100%' }}>
      <AnimatePresence mode="wait">
        {mode === 'file' && (
          <m.div
            key="file-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0, scale: isDragActive ? 1.02 : 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2, type: 'spring', stiffness: 300, damping: 20 }}
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={triggerFileInput}
            style={{
              border: isDragActive ? '2px dashed var(--accent-emerald)' : '2px dashed var(--border-gold)',
              borderRadius: 'var(--radius-card)',
              background: isDragActive ? 'rgba(63, 203, 137, 0.04)' : 'rgba(13, 20, 17, 0.3)',
              padding: 'var(--space-48) var(--space-24)',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              position: 'relative'
            }}
            whileHover={{ borderColor: 'var(--primary-gold)', background: 'rgba(200, 164, 90, 0.02)', scale: 1.01 }}
          >
            {isDragActive && (
              <m.div
                animate={{ top: ['0%', '100%', '0%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  height: '2px',
                  background: 'var(--accent-emerald)',
                  boxShadow: '0 0 12px var(--accent-emerald)',
                  zIndex: 0
                }}
              />
            )}
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              accept={acceptedFormats.join(',')}
              style={{ display: 'none' }}
            />
            <FiUploadCloud style={{ fontSize: '48px', color: 'var(--primary-gold)', marginBottom: '16px' }} />
            <h4 style={{ color: '#FFFFFF', marginBottom: '8px' }}>Drag & drop file here</h4>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
              or <span style={{ color: 'var(--primary-gold)', fontWeight: '600' }}>browse files</span> on your system
            </p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '12px', opacity: 0.7 }}>
              Max size: {maxSizeMB}MB {acceptedFormats.length > 0 && `• Supported: ${acceptedFormats.join(', ')}`}
            </p>
          </m.div>
        )}

        {mode === 'text' && (
          <m.form
            key="text-tab"
            onSubmit={handleTextSubmit}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            <textarea
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              placeholder={textPlaceholder}
              style={{
                background: 'rgba(13, 20, 17, 0.5)',
                border: '1px solid var(--border-gold)',
                borderRadius: 'var(--radius-input)',
                color: '#FFFFFF',
                padding: '16px',
                minHeight: '160px',
                fontFamily: 'monospace',
                fontSize: '0.9rem',
                resize: 'vertical'
              }}
              required
            />
            <button
              type="submit"
              style={{
                alignSelf: 'flex-end',
                background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                color: '#060907',
                border: 'none',
                padding: '10px 24px',
                borderRadius: 'var(--radius-button)',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Analyze Input Text
            </button>
          </m.form>
        )}

        {mode === 'url' && (
          <m.form
            key="url-tab"
            onSubmit={handleUrlSubmit}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            <div style={{ position: 'relative' }}>
              <FiLink style={{ position: 'absolute', left: '16px', top: '16px', color: 'var(--primary-gold)' }} />
              <input
                type="text"
                value={urlVal}
                onChange={(e) => setUrlVal(e.target.value)}
                placeholder={urlPlaceholder}
                style={{
                  width: '100%',
                  background: 'rgba(13, 20, 17, 0.5)',
                  border: '1px solid var(--border-gold)',
                  borderRadius: 'var(--radius-input)',
                  color: '#FFFFFF',
                  padding: '14px 16px 14px 44px',
                  fontFamily: 'var(--font-body)',
                  fontSize: '0.95rem'
                }}
                required
              />
            </div>
            <button
              type="submit"
              style={{
                alignSelf: 'flex-end',
                background: 'linear-gradient(135deg, var(--dark-gold) 0%, var(--primary-gold) 100%)',
                color: '#060907',
                border: 'none',
                padding: '10px 24px',
                borderRadius: 'var(--radius-button)',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              Scan URL
            </button>
          </m.form>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <m.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: 'var(--danger-red)',
              fontSize: '0.85rem',
              marginTop: '12px'
            }}
          >
            <FiAlertCircle />
            <span>{error}</span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
