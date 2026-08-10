import React from 'react';
import { FiXCircle } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';

export default function CancelScanButton({ onCancel, style = {} }) {
  const { cancelScan } = useInvestigation();

  const handleCancel = () => {
    cancelScan();
    if (onCancel) {
      onCancel();
    }
  };

  return (
    <div style={{ marginTop: '24px', textAlign: 'center', ...style }}>
      <button
        onClick={handleCancel}
        style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.4)',
          color: '#EF4444',
          padding: '10px 24px',
          borderRadius: '8px',
          fontWeight: '600',
          fontSize: '0.9rem',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          transition: 'all 0.2s ease'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
          e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.7)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
          e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.4)';
        }}
      >
        <FiXCircle style={{ fontSize: '16px' }} />
        Cancel Scan
      </button>
    </div>
  );
}
