import React, { useEffect, useState } from 'react';
import { m, animate } from 'framer-motion';
import { Line, Bar, Pie, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

// Register ChartJS elements
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// Global Chart configurations to match dark theme
const chartColors = {
  text: '#B8C2BA',
  grid: 'rgba(255, 255, 255, 0.04)',
  gold: '#C8A45A',
  emerald: '#3FCB89',
  red: '#EF4444',
  warning: '#D7A94A'
};

const commonScales = {
  y: {
    grid: { color: 'rgba(255, 255, 255, 0.05)' },
    ticks: {
      color: '#A0AEC0',
      font: { family: 'Inter, sans-serif', size: 11, weight: '300' },
      padding: 6,
      precision: 0
    },
    border: { display: false }
  },
  x: {
    grid: { color: 'rgba(255, 255, 255, 0.03)' },
    ticks: {
      color: '#A0AEC0',
      font: { family: 'Inter, sans-serif', size: 11, weight: '300' },
      padding: 6
    },
    border: { display: false }
  }
};

const commonPlugins = {
  legend: {
    labels: { color: chartColors.text, font: { family: 'Inter', size: 11 } }
  },
  tooltip: {
    backgroundColor: '#0D1411',
    borderColor: 'rgba(200, 164, 90, 0.3)',
    borderWidth: 1,
    titleColor: '#FFFFFF',
    bodyColor: '#B8C2BA',
    titleFont: { family: 'Space Grotesk' },
    bodyFont: { family: 'Inter' }
  }
};

// 1. Line Chart Component
export function CustomLineChart({ labels, datasets, options = {} }) {
  const data = {
    labels,
    datasets: datasets.map(ds => ({
      fill: true,
      borderColor: ds.color || chartColors.gold,
      backgroundColor: ds.bgColor || 'rgba(200, 164, 90, 0.05)',
      tension: 0.35,
      pointBackgroundColor: ds.color || chartColors.gold,
      pointBorderColor: '#060907',
      pointHoverRadius: 6,
      ...ds
    }))
  };

  const mergedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      ...commonPlugins,
      legend: { display: false }
    },
    scales: commonScales,
    ...options
  };

  return <Line data={data} options={mergedOptions} />;
}

// 2. Bar Chart Component
export function CustomBarChart({ labels, datasets, options = {} }) {
  const data = {
    labels,
    datasets: datasets.map(ds => ({
      backgroundColor: ds.color || 'rgba(63, 203, 137, 0.45)',
      borderColor: ds.color || chartColors.emerald,
      borderWidth: 1,
      borderRadius: 6,
      ...ds
    }))
  };

  const mergedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      ...commonPlugins,
      legend: { display: false }
    },
    scales: commonScales,
    ...options
  };

  return <Bar data={data} options={mergedOptions} />;
}

// 3. Pie/Doughnut Chart Component
export function CustomPieChart({ labels, values, isDoughnut = false, options = {} }) {
  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: [
          'rgba(63, 203, 137, 0.65)', // Safe
          'rgba(215, 169, 74, 0.65)', // Suspicious
          'rgba(239, 68, 68, 0.65)'  // Dangerous
        ],
        borderColor: [
          chartColors.emerald,
          chartColors.warning,
          chartColors.red
        ],
        borderWidth: 1
      }
    ]
  };

  const mergedOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      ...commonPlugins,
      legend: {
        position: 'bottom',
        labels: {
          color: chartColors.text,
          padding: 12,
          font: { family: 'Inter', size: 11 }
        }
      }
    },
    ...options
  };

  return isDoughnut ? <Doughnut data={data} options={mergedOptions} /> : <Pie data={data} options={mergedOptions} />;
}

// 4. Custom Volumetric Gauge (SVG-based Circular Gauge for Trust Score)
export function TrustGauge({ score = 75 }) {
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const numericScore = Number.isFinite(score) ? score : parseFloat(score) || 0;
  
  const [displayScore, setDisplayScore] = useState(0);
  
  useEffect(() => {
    const controls = animate(0, numericScore, {
      duration: 1.5,
      ease: "easeOut",
      onUpdate(value) {
        setDisplayScore(value);
      }
    });
    return () => controls.stop();
  }, [numericScore]);

  const strokeDashoffset = circumference - (numericScore / 100) * circumference;

  let gaugeColor = chartColors.emerald;
  if (numericScore < 40) gaugeColor = chartColors.red;
  else if (numericScore < 75) gaugeColor = chartColors.warning;

  return (
    <m.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', duration: 1 }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        width: '180px',
        height: '180px',
        margin: '0 auto'
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx="50"
          cy="50"
          r={r}
          stroke="rgba(255, 255, 255, 0.05)"
          strokeWidth="8"
          fill="none"
        />
        <m.circle
          cx="50"
          cy="50"
          r={r}
          stroke={gaugeColor}
          strokeWidth="8"
          fill="none"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          strokeLinecap="round"
        />
      </svg>
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        textAlign: 'center',
        fontFamily: 'var(--font-heading)'
      }}>
        <span style={{
          fontSize: '2.5rem',
          fontWeight: '700',
          color: '#FFFFFF',
          display: 'block',
          lineHeight: '1'
        }}>{displayScore.toFixed(2)}</span>
        <span style={{
          fontSize: '0.75rem',
          color: 'var(--text-secondary)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em'
        }}>Trust Index</span>
      </div>
    </m.div>
  );
}

export function AccuracyGauge({ score = 98.4 }) {
  const numericScore = typeof score === 'number' ? score : parseFloat(score) || 98.4;
  
  const [displayScore, setDisplayScore] = useState(0);
  
  useEffect(() => {
    const controls = animate(0, numericScore, {
      duration: 1.5,
      ease: "easeOut",
      onUpdate(value) {
        setDisplayScore(value);
      }
    });
    return () => controls.stop();
  }, [numericScore]);

  const r = 41;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference - (numericScore / 100) * circumference;

  return (
    <m.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', duration: 1 }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        width: '170px',
        height: '170px',
        margin: '0 auto'
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx="50"
          cy="50"
          r={r}
          stroke="rgba(255, 255, 255, 0.05)"
          strokeWidth="4.5"
          fill="none"
        />
        <m.circle
          cx="50"
          cy="50"
          r={r}
          stroke="var(--accent-emerald)"
          strokeWidth="4.5"
          fill="none"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          strokeLinecap="round"
        />
      </svg>
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        textAlign: 'center',
        fontFamily: 'var(--font-heading)'
      }}>
        <span style={{
          fontSize: '1.9rem',
          fontWeight: '700',
          color: '#FFFFFF',
          display: 'block',
          lineHeight: '1.1',
          letterSpacing: '-0.02em'
        }}>{displayScore.toFixed(1)}%</span>
        <span style={{
          fontSize: '0.7rem',
          color: 'var(--accent-emerald)',
          fontWeight: '600',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginTop: '4px',
          display: 'block'
        }}>ACCURACY</span>
      </div>
    </m.div>
  );
}
