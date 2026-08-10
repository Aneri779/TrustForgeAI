import React from 'react';
import { FiCheck, FiX } from 'react-icons/fi';

export function validatePassword(password, confirm) {
  const rules = {
    length: password.length >= 8,
    special: /[!@#$%]/.test(password),
    ascii: /^[\x00-\x7F]*$/.test(password) && password.length > 0,
    nospace: password === password.trim() && password.length > 0,
    match: password === confirm && password.length > 0
  };
  const allValid = Object.values(rules).every(Boolean);
  return { rules, allValid };
}

export default function PasswordChecklist({ password, confirm }) {
  const { rules } = validatePassword(password, confirm);

  const CheckItem = ({ valid, label }) => (
    <div 
      style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '8px', 
        fontSize: '0.85rem', 
        marginTop: '6px',
        color: valid ? '#10B981' : '#EF4444',
        transition: 'color 0.2s ease, transform 0.2s ease',
        transform: valid ? 'translateX(4px)' : 'translateX(0px)'
      }}
    >
      {valid ? <FiCheck size={16} /> : <FiX size={16} />}
      <span>{label}</span>
    </div>
  );

  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      marginTop: '8px', 
      marginBottom: '16px', 
      padding: '12px', 
      background: 'rgba(255, 255, 255, 0.03)', 
      borderRadius: '8px', 
      border: '1px solid rgba(255, 255, 255, 0.05)' 
    }}>
      <CheckItem valid={rules.length} label="At least 8 characters" />
      <CheckItem valid={rules.special} label="Contains one of ! @ # $ %" />
      <CheckItem valid={rules.ascii} label="No accented characters" />
      <CheckItem valid={rules.nospace} label="No leading/trailing spaces" />
      <CheckItem valid={rules.match} label="Passwords match" />
    </div>
  );
}
