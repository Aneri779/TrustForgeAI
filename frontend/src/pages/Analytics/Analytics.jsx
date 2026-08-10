import React from 'react';
import { m } from 'framer-motion';
import { FiTrendingUp, FiActivity, FiShieldOff, FiClock } from 'react-icons/fi';
import GlassCard from '../../components/cards/GlassCard';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import styles from './Analytics.module.css';

export default function Analytics() {
  
  // Chart 1: Monthly Investigations volume
  const monthlyData = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'],
    datasets: [
      {
        label: 'Threat Scans',
        data: [65, 78, 52, 95, 110, 85, 120],
        fill: true,
        borderColor: '#A855F7',
        backgroundColor: 'rgba(168, 85, 247, 0.05)',
        tension: 0.4,
      }
    ]
  };

  // Chart 2: Model Accuracy comparison
  const accuracyData = {
    labels: ['Fake Recruiter', 'Voice Clone', 'Deepfake', 'Banking Scam', 'Image Analysis'],
    datasets: [
      {
        label: 'Detection True Positive Rate (%)',
        data: [98.2, 94.6, 91.8, 96.4, 89.9],
        backgroundColor: [
          'rgba(139, 92, 246, 0.5)',
          'rgba(236, 72, 153, 0.5)',
          'rgba(168, 85, 247, 0.5)',
          'rgba(34, 197, 94, 0.5)',
          'rgba(245, 158, 11, 0.5)'
        ],
        borderColor: ['#8B5CF6', '#ec4899', '#A855F7', '#22C55E', '#F59E0B'],
        borderWidth: 1,
      }
    ]
  };

  // Chart 3: Source Threat Origins
  const originData = {
    labels: ['Telegram Apps', 'WhatsApp Chats', 'Email Phish', 'Voice Calls', 'SMS Text'],
    datasets: [
      {
        data: [35, 25, 20, 12, 8],
        backgroundColor: [
          '#8B5CF6',
          '#22C55E',
          '#A855F7',
          '#EF4444',
          '#F59E0B'
        ],
        borderWidth: 0,
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#B8BCC8', font: { family: 'Inter' } }
      }
    },
    scales: {
      y: {
        grid: { color: 'rgba(255,255,255,0.03)' },
        ticks: { color: '#B8BCC8' }
      },
      x: {
        grid: { display: false },
        ticks: { color: '#B8BCC8' }
      }
    }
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
        <span className={styles.label}>FORENSIC TELEMETRY</span>
        <h1 className={styles.title}>System Analytics</h1>
        <p className={styles.desc}>
          Review processing latency, accuracy performance rates, and scam payload origin splits.
        </p>
      </div>

      {/* Stats Cards Row */}
      <div className={styles.grid4}>
        <GlassCard className={styles.statCard}>
          <div className={styles.meta}>
            <span className={styles.cardLabel}>AVERAGE LATENCY</span>
            <h3>14.8s</h3>
            <p className={styles.growthPositive}>-2.4s from last week</p>
          </div>
          <FiClock className={styles.cardIcon} />
        </GlassCard>

        <GlassCard className={styles.statCard}>
          <div className={styles.meta}>
            <span className={styles.cardLabel}>OVERALL ACCURACY</span>
            <h3>95.8%</h3>
            <p className={styles.growthPositive}>+0.4% from last week</p>
          </div>
          <FiTrendingUp className={styles.cardIcon} />
        </GlassCard>

        <GlassCard className={styles.statCard}>
          <div className={styles.meta}>
            <span className={styles.cardLabel}>TOTAL PROTECTED</span>
            <h3>2,481</h3>
            <p className={styles.growthPositive}>+152 new assets verified</p>
          </div>
          <FiActivity className={styles.cardIcon} />
        </GlassCard>

        <GlassCard className={styles.statCard}>
          <div className={styles.meta}>
            <span className={styles.cardLabel}>ATTEMPTED INJECTIONS</span>
            <h3>942</h3>
            <p className={styles.growthNegative}>+4% elevated threats</p>
          </div>
          <FiShieldOff className={styles.cardIcon} />
        </GlassCard>
      </div>

      {/* Main Charts layouts */}
      <div className={styles.chartsGrid}>
        
        {/* Trend Volume */}
        <GlassCard className={`${styles.chartCard} ${styles.col2}`}>
          <h4 className={styles.chartTitle}>Scam Injection Trends (Monthly)</h4>
          <div className={styles.chartWrapper}>
            <Line data={monthlyData} options={chartOptions} />
          </div>
        </GlassCard>

        {/* Source Origin */}
        <GlassCard className={styles.chartCard}>
          <h4 className={styles.chartTitle}>Threat Origin Splitting</h4>
          <div className={styles.chartWrapper}>
            <Doughnut
              data={originData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: { color: '#B8BCC8', font: { size: 10 } }
                  }
                }
              }}
            />
          </div>
        </GlassCard>

        {/* Model Accuracy */}
        <GlassCard className={`${styles.chartCard} ${styles.col3}`}>
          <h4 className={styles.chartTitle}>Investigative Model Accuracy Metrics</h4>
          <div className={styles.chartWrapper}>
            <Bar data={accuracyData} options={chartOptions} />
          </div>
        </GlassCard>

      </div>
    </m.div>
  );
}
