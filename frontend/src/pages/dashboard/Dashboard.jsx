import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import { FiPlus, FiArrowRight, FiActivity, FiShield, FiAlertTriangle, FiShieldOff } from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import { useAuth } from '../../context/AuthContext';
import GlassCard from '../../components/cards/GlassCard';
import { PrimaryButton, SecondaryButton } from '../../components/common/Button/Buttons';
import { RiskBadge, StatusBadge } from '../../components/common/Badge/Badges';
import { Line, Pie, Bar } from 'react-chartjs-2';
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
import styles from './Dashboard.module.css';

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

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { investigations } = useInvestigation();
  const [totalCount, setTotalCount] = useState(0);
  const [safeCount, setSafeCount] = useState(0);
  const [suspiciousCount, setSuspiciousCount] = useState(0);
  const [dangerousCount, setDangerousCount] = useState(0);

  // Compute stats counts
  const total = investigations.length;
  const safe = investigations.filter(i => i.status === 'Safe').length;
  const suspicious = investigations.filter(i => i.status === 'Suspicious').length;
  const dangerous = investigations.filter(i => i.status === 'Dangerous').length;

  useEffect(() => {
    // Animating counts on mount
    const duration = 1000; // 1 second
    const steps = 30;
    const intervalTime = duration / steps;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      setTotalCount(Math.round((total / steps) * step));
      setSafeCount(Math.round((safe / steps) * step));
      setSuspiciousCount(Math.round((suspicious / steps) * step));
      setDangerousCount(Math.round((dangerous / steps) * step));

      if (step >= steps) {
        clearInterval(timer);
        setTotalCount(total);
        setSafeCount(safe);
        setSuspiciousCount(suspicious);
        setDangerousCount(dangerous);
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [total, safe, suspicious, dangerous]);

  // Chart 1: Line Chart (Investigation History over dates)
  const lineChartData = {
    labels: ['June 28', 'June 29', 'June 30', 'July 1', 'July 2', 'July 3'],
    datasets: [
      {
        label: 'Scams Processed',
        data: [4, 7, 3, 9, 6, total],
        fill: true,
        borderColor: '#8B5CF6',
        backgroundColor: 'rgba(139, 92, 246, 0.08)',
        tension: 0.4,
        pointBackgroundColor: '#A855F7',
        pointBorderColor: '#FFFFFF',
        pointHoverRadius: 6,
      }
    ]
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0E111B',
        borderColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        titleColor: '#FFFFFF',
        bodyColor: '#B8BCC8',
      }
    },
    scales: {
      y: {
        grid: { color: 'rgba(255,255,255,0.03)' },
        ticks: { color: '#B8BCC8', font: { family: 'Inter' } }
      },
      x: {
        grid: { display: false },
        ticks: { color: '#B8BCC8', font: { family: 'Inter' } }
      }
    }
  };

  // Chart 2: Pie Chart (Risk Distribution)
  const pieChartData = {
    labels: ['Safe', 'Suspicious', 'Dangerous'],
    datasets: [
      {
        data: [safe, suspicious, dangerous],
        backgroundColor: [
          'rgba(34, 197, 94, 0.65)',
          'rgba(245, 158, 11, 0.65)',
          'rgba(239, 68, 68, 0.65)'
        ],
        borderColor: [
          '#22C55E',
          '#F59E0B',
          '#EF4444'
        ],
        borderWidth: 1,
      }
    ]
  };

  const pieChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: '#B8BCC8', font: { family: 'Inter', size: 11 } }
      }
    }
  };

  // Chart 3: Bar Chart (AI Model Usage)
  const barChartData = {
    labels: ['Fake Recruiter', 'Voice Clone', 'Deepfake', 'Banking Scam', 'Image Analysis'],
    datasets: [
      {
        label: 'Executions',
        data: [total, total - 1, total - 2, total, total],
        backgroundColor: 'rgba(168, 85, 247, 0.45)',
        borderColor: '#A855F7',
        borderWidth: 1,
        borderRadius: 8,
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.03)' },
        ticks: { color: '#B8BCC8' }
      },
      x: {
        grid: { display: false },
        ticks: { color: '#B8BCC8', font: { size: 10 } }
      }
    }
  };

  const handleRowClick = (item) => {
    navigate('/investigation/result', { state: { result: item } });
  };

  return (
    <m.div
      className={styles.dashboardContainer}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
    >
      {/* Top Banner Row */}
      <div className={styles.topRow}>
        <div>
          <span className={styles.greeting}>SYSTEM OPERATIONAL</span>
          <h1 className={styles.title}>Welcome Back, {user.name.split(' ')[0]}</h1>
        </div>
        <div className={styles.dateDisplay}>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        </div>
      </div>

      {/* Hero Welcome Card */}
      <GlassCard className={styles.heroCard}>
        <div className={styles.heroCardContent}>
          <h2>Initiate Forensic Threat Scan</h2>
          <p>
            Drop digital assets, chat screengrabs, or audio recordings to process threat telemetry against five isolated AI model clusters.
          </p>
          <PrimaryButton onClick={() => navigate('/investigation/new')} icon={FiPlus}>
            New Investigation
          </PrimaryButton>
        </div>
      </GlassCard>

      {/* Stats Cards Row */}
      <div className={styles.statsRow}>
        <GlassCard className={styles.statCard}>
          <div className={styles.statIconWrapper}>
            <FiActivity className={styles.statIcon} />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Total Investigations</span>
            <span className={styles.statNumber}>{totalCount}</span>
          </div>
        </GlassCard>

        <GlassCard className={`${styles.statCard} ${styles.statSafe}`}>
          <div className={styles.statIconWrapper}>
            <FiShield className={styles.statIcon} />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Safe Resolutions</span>
            <span className={styles.statNumber}>{safeCount}</span>
          </div>
        </GlassCard>

        <GlassCard className={`${styles.statCard} ${styles.statWarning}`}>
          <div className={styles.statIconWrapper}>
            <FiAlertTriangle className={styles.statIcon} />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Suspicious Flags</span>
            <span className={styles.statNumber}>{suspiciousCount}</span>
          </div>
        </GlassCard>

        <GlassCard className={`${styles.statCard} ${styles.statDanger}`}>
          <div className={styles.statIconWrapper}>
            <FiShieldOff className={styles.statIcon} />
          </div>
          <div className={styles.statData}>
            <span className={styles.statLabel}>Dangerous Verdicts</span>
            <span className={styles.statNumber}>{dangerousCount}</span>
          </div>
        </GlassCard>
      </div>

      {/* Charts Grid */}
      <div className={styles.chartsGrid}>
        <m.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.05 }}
        >
          <GlassCard className={styles.chartCard}>
            <h4 className={styles.chartTitle}>Investigation Volume</h4>
            <div className={styles.chartWrapper}>
              <Line data={lineChartData} options={lineChartOptions} />
            </div>
          </GlassCard>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <GlassCard className={styles.chartCard}>
            <h4 className={styles.chartTitle}>Risk Profile Split</h4>
            <div className={styles.chartWrapper}>
              <Pie data={pieChartData} options={pieChartOptions} />
            </div>
          </GlassCard>
        </m.div>

        <m.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.25 }}
        >
          <GlassCard className={styles.chartCard}>
            <h4 className={styles.chartTitle}>Forensic Agent Usage</h4>
            <div className={styles.chartWrapper}>
              <Bar data={barChartData} options={barChartOptions} />
            </div>
          </GlassCard>
        </m.div>
      </div>

      {/* Recent Investigations List Table */}
      <GlassCard className={styles.recentSection}>
        <div className={styles.recentHeader}>
          <h4>Recent Activity Telemetry</h4>
          <SecondaryButton onClick={() => navigate('/history')} icon={FiArrowRight}>
            View Archive
          </SecondaryButton>
        </div>

        <div className={styles.tableResponsive}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Investigation ID</th>
                <th>Evidence Payload</th>
                <th>Format</th>
                <th>Payload Size</th>
                <th>Submission Date</th>
                <th>Status Threat</th>
              </tr>
            </thead>
            <tbody>
              {investigations.map((item, idx) => (
                <m.tr
                  key={item.id}
                  onClick={() => handleRowClick(item)}
                  className={styles.tableRow}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.08, ease: "easeOut" }}
                >
                  <td className={styles.tableId}>{item.id}</td>
                  <td>{item.fileName}</td>
                  <td className={styles.capitalize}>{item.fileType}</td>
                  <td>{item.fileSize}</td>
                  <td>{item.date}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                </m.tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </m.div>
  );
}
