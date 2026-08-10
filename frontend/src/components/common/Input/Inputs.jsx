import React, { useState, useEffect } from 'react';
import { FiSearch, FiEye, FiEyeOff } from 'react-icons/fi';
import { m, useAnimation } from 'framer-motion';
import styles from './Inputs.module.css';

export function Input({ label, type = 'text', value, onChange, placeholder = '', error, success, ...props }) {
  const [focused, setFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const controls = useAnimation();

  useEffect(() => {
    if (error) {
      controls.start({
        x: [0, -8, 8, -6, 6, -3, 3, 0],
        transition: { duration: 0.4, ease: 'easeInOut' }
      });
    }
  }, [error, controls]);

  const handleFocus = () => setFocused(true);
  const handleBlur = () => setFocused(false);

  const inputType = type === 'password' && showPassword ? 'text' : type;

  return (
    <m.div 
      className={`${styles.inputContainer} ${focused ? styles.focused : ''} ${error ? styles.error : ''} ${success ? styles.success : ''}`}
      animate={controls}
    >
      <div className={styles.inputWrapper}>
        <input
          type={inputType}
          value={value}
          onChange={onChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder=" " // required for CSS peer placeholder-shown logic
          className={styles.inputElement}
          {...props}
        />
        <label className={styles.label}>{label || placeholder}</label>
        
        {type === 'password' && (
          <button
            type="button"
            className={styles.toggleBtn}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <FiEyeOff /> : <FiEye />}
          </button>
        )}
      </div>
      {error && <span className={styles.errorMessage}>{error}</span>}
    </m.div>
  );
}

export function SearchBar({ value, onChange, placeholder = 'Search investigations...', ...props }) {
  const [focused, setFocused] = useState(false);

  return (
    <div className={`${styles.searchContainer} ${focused ? styles.searchFocused : ''}`}>
      <FiSearch className={styles.searchIcon} />
      <input
        type="text"
        value={value}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        className={styles.searchInput}
        {...props}
      />
    </div>
  );
}
