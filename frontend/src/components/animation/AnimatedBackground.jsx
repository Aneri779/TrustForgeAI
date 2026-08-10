import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';

export default function AnimatedBackground({ type = 'particles' }) {
  const [nodes, setNodes] = useState([]);

  useEffect(() => {
    // Generate static randomized positions for floating nodes
    const generatedNodes = Array.from({ length: 25 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 3 + 1,
      duration: Math.random() * 20 + 20,
      delay: Math.random() * -20,
      color: Math.random() > 0.6 ? '#C8A45A' : '#3FCB89'
    }));
    setNodes(generatedNodes);
  }, []);

  return (
    <div style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      pointerEvents: 'none',
      zIndex: 0
    }}>
      {/* Aurora overlays */}
      <div className="aurora-container" style={{ opacity: 0.85 }}>
        <div className="aurora-blur aurora-low" />
      </div>

      {/* Render nodes with connections (Network type) */}
      {type === 'network' && (
        <svg style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.15 }}>
          {nodes.slice(0, 10).map((node, i) => {
            const nextNode = nodes[i + 1] || nodes[0];
            return (
              <line
                key={i}
                x1={`${node.x}%`}
                y1={`${node.y}%`}
                x2={`${nextNode.x}%`}
                y2={`${nextNode.y}%`}
                stroke="#3FCB89"
                strokeWidth="0.8"
              />
            );
          })}
        </svg>
      )}

      {/* Floating particles */}
      {nodes.map((node) => (
        <m.div
          key={node.id}
          style={{
            position: 'absolute',
            left: `${node.x}%`,
            top: `${node.y}%`,
            width: `${node.size}px`,
            height: `${node.size}px`,
            borderRadius: '50%',
            backgroundColor: node.color,
            boxShadow: `0 0 8px ${node.color}cc`,
            opacity: 0.25
          }}
          animate={{
            y: [0, -120, 0],
            x: [0, Math.random() * 40 - 20, 0],
            opacity: [0.1, 0.6, 0.1]
          }}
          transition={{
            duration: node.duration,
            repeat: Infinity,
            delay: node.delay,
            ease: 'linear'
          }}
        />
      ))}

      {/* Scanning radar sweep animation */}
      {type === 'radar' && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: '600px',
          height: '600px',
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          border: '1px solid rgba(63, 203, 137, 0.08)',
          background: 'radial-gradient(circle, rgba(26, 107, 82, 0.02) 0%, transparent 70%)',
          overflow: 'hidden'
        }}>
          {/* Concentric rings */}
          <div style={{ position: 'absolute', top: '15%', left: '15%', right: '15%', bottom: '15%', border: '1px solid rgba(63, 203, 137, 0.05)', borderRadius: '50%' }} />
          <div style={{ position: 'absolute', top: '30%', left: '30%', right: '30%', bottom: '30%', border: '1px solid rgba(63, 203, 137, 0.05)', borderRadius: '50%' }} />
          <div style={{ position: 'absolute', top: '45%', left: '45%', right: '45%', bottom: '45%', border: '1px solid rgba(63, 203, 137, 0.05)', borderRadius: '50%' }} />
          
          {/* Sweeping line */}
          <m.div
            style={{
              position: 'absolute',
              top: '0',
              left: '50%',
              width: '50%',
              height: '50%',
              transformOrigin: 'bottom left',
              background: 'linear-gradient(45deg, rgba(63, 203, 137, 0.15) 0%, transparent 100%)',
              borderLeft: '1px solid rgba(63, 203, 137, 0.4)'
            }}
            animate={{ rotate: 360 }}
            transition={{
              duration: 6,
              repeat: Infinity,
              ease: 'linear'
            }}
          />
        </div>
      )}
    </div>
  );
}
