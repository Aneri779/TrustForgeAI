import React, { useState, useEffect } from 'react';
import { FiInfo, FiX } from 'react-icons/fi';

export default function QuotaNotice({ isAvailable }) {
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissed state if availability changes
  useEffect(() => {
    if (isAvailable) {
      setDismissed(false);
    }
  }, [isAvailable]);

  if (isAvailable || dismissed) {
    return null;
  }

  return (
    <div style={{ 
      padding: '12px 16px', 
      background: 'rgba(255, 200, 0, 0.1)', 
      border: '1px solid var(--primary-gold)', 
      borderRadius: '8px', 
      color: 'var(--primary-gold)', 
      fontSize: '0.9rem', 
      marginBottom: '16px', 
      display: 'flex', 
      alignItems: 'flex-start', 
      gap: '12px',
      position: 'relative'
    }}>
      <FiInfo style={{ fontSize: '1.2rem', flexShrink: 0, marginTop: '2px' }} />
      <div style={{ flex: 1, lineHeight: '1.5' }}>
        High demand right now — this analysis may take a bit longer than usual, or may briefly be unavailable. Please try again in a moment if it fails.
      </div>
      <button 
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--primary-gold)',
          cursor: 'pointer',
          padding: '4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.8
        }}
        title="Dismiss notice"
      >
        <FiX />
      </button>
    </div>
  );
}
