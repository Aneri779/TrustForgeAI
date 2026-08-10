import React from 'react';

export default function LoadingSkeleton({ variant = 'text', width = '100%', height = '16px', className = '', ...props }) {
  let style = {
    width,
    height,
    borderRadius: '8px',
    display: 'block'
  };

  if (variant === 'circle') {
    style.borderRadius = '50%';
    style.width = width === '100%' ? '50px' : width;
    style.height = height === '16px' ? '50px' : height;
  } else if (variant === 'card') {
    style.borderRadius = '22px';
    style.height = height === '16px' ? '180px' : height;
  } else if (variant === 'title') {
    style.height = height === '16px' ? '32px' : height;
    style.borderRadius = '6px';
  }

  return (
    <div
      className={`skeleton-shimmer ${className}`}
      style={{
        ...style,
        background: 'linear-gradient(120deg, rgba(255, 255, 255, 0.04) 30%, rgba(255, 255, 255, 0.08) 38%, rgba(255, 255, 255, 0.08) 40%, rgba(255, 255, 255, 0.04) 48%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s infinite'
      }}
      {...props}
    />
  );
}
