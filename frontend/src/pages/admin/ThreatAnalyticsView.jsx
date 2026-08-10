import React, { useEffect, useState } from 'react';
import { m } from 'framer-motion';
import { FiBarChart2, FiMap, FiAlertTriangle, FiDownload, FiTrendingUp, FiCrosshair, FiTarget, FiActivity } from 'react-icons/fi';
import { api } from '../../services/api';
import s from './admin.module.css';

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
  Filler,
} from 'chart.js';
import { Line, Pie, Bar, Doughnut } from 'react-chartjs-2';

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

export default function ThreatAnalyticsView() {
  const [data, setData] = useState(null);
  const [tableData, setTableData] = useState([]);
  const [timeframe, setTimeframe] = useState('daily');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData(true);
    const timer = setInterval(() => loadData(false), 30000); // 30s — was 5s (caused continuous API flood)
    return () => clearInterval(timer);
  }, [timeframe]);

  const loadData = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const days = timeframe === 'yearly' ? 365 : timeframe === 'monthly' ? 30 : 7;
      const res = await api.getAdminThreatAnalytics(days);
      
      const safeData = {
        threat_distribution: res?.threat_distribution || {},
        module_detections: res?.module_detections || {},
        risk_breakdown: res?.risk_breakdown || {},
        daily_trends: res?.daily_trends || [],
        monthly_trends: res?.monthly_trends || [],
        avg_threat_score: res?.avg_threat_score || 0,
        most_targeted_module: res?.most_targeted_module || "",
        false_positives: res?.false_positives || 0,
        false_negatives: res?.false_negatives || 0,
        confidence_distribution: res?.confidence_distribution || {}
      };

      setData(safeData);
      
      // Fetch recent high/critical threats to construct an aggregated table
      const scanRes = await api.getAdminModelHistory(null, null, 1, 100).catch(() => ({ items: [] }));
      const threats = (scanRes?.items || []).filter(i => i.risk_level === 'high' || i.risk_level === 'critical');
      
      // Aggregate into requested Analytics Table format: Module, Threat Type, Detection Count, Average Risk Score, Average Confidence, Last Detection
      const grouped = {};
      threats.forEach(t => {
        const key = `${t.module}-${t.classification}`;
        if (!grouped[key]) {
          grouped[key] = {
            module: t.module,
            threatType: t.classification,
            count: 0,
            riskSum: 0,
            confSum: 0,
            lastDetection: new Date(0)
          };
        }
        grouped[key].count += 1;
        grouped[key].riskSum += t.trust_score != null ? Math.max(0, 100 - t.trust_score) : 0;
        grouped[key].confSum += t.confidence || 0;
        
        const tDate = new Date(t.created_at);
        if (tDate > grouped[key].lastDetection) {
          grouped[key].lastDetection = tDate;
        }
      });
      
      const aggTable = Object.values(grouped).map(g => ({
        ...g,
        avgRiskScore: g.count > 0 ? (g.riskSum / g.count) : 0,
        avgConfidence: g.count > 0 ? (g.confSum / g.count) : 0
      })).sort((a, b) => b.count - a.count);
      
      setTableData(aggTable);
      
    } catch (e) {
      console.warn("Failed to load threat analytics:", e);
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  const handleExport = async (format) => {
    window.showToast(`Exporting Threat Analytics as ${format.toUpperCase()}...`);
    try {
      await api.downloadAdminAnalyticsExport(format);
    } catch (e) {
      window.showToast(`Export failed: ${e.message}`, 'error');
    }
  };

  if (loading) {
    return (
      <div className={s.page}>
        <div className={s.stateBox}><FiBarChart2 className={s.stateIcon} /><p className={s.stateMsg}>Loading analytics data…</p></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s.page}>
        <div className={`${s.stateBox} ${s.stateError}`}>
          <FiAlertTriangle className={s.stateIcon} />
          <h2 className={s.stateTitle}>Error</h2>
          <p className={s.stateMsg}>{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  // Chart Configuration
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#ccc' } } },
    scales: {
      x: { ticks: { color: '#888' }, grid: { color: '#333' } },
      y: { ticks: { color: '#888' }, grid: { color: '#333' } }
    }
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'right', labels: { color: '#ccc' } } }
  };

  // 1. Daily Threat Trend
  const dailyTrendData = {
    labels: data.daily_trends.map(d => d.date.slice(-5)),
    datasets: [
      {
        label: 'Threats Detected',
        data: data.daily_trends.map(d => d.threats),
        borderColor: 'var(--danger-red)',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  // 2. Monthly Threat Trend
  const monthlyTrendData = {
    labels: data.monthly_trends?.map(d => d.month) || ['Jan', 'Feb', 'Mar'],
    datasets: [
      {
        label: 'Monthly Threats',
        data: data.monthly_trends?.map(d => d.threats) || [10, 20, 15],
        borderColor: 'var(--warning-gold)',
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  // 3. Module-wise Detection
  const moduleKeys = Object.keys(data.module_detections);
  const moduleValues = Object.values(data.module_detections);
  const bgColors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'];

  const moduleData = {
    labels: moduleKeys.map(k => k.charAt(0).toUpperCase() + k.slice(1)),
    datasets: [{
      data: moduleValues,
      backgroundColor: bgColors.slice(0, moduleKeys.length),
      borderWidth: 1,
      borderColor: '#1e1e2e'
    }]
  };

  // 4. Threat Distribution
  const threatDistKeys = Object.keys(data.threat_distribution);
  const threatDistValues = Object.values(data.threat_distribution);
  const threatDistData = {
    labels: threatDistKeys,
    datasets: [{
      data: threatDistValues,
      backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#eab308'],
      borderWidth: 1,
      borderColor: '#1e1e2e'
    }]
  };

  // 5. Risk Level Distribution
  const riskKeys = Object.keys(data.risk_breakdown);
  const riskValues = Object.values(data.risk_breakdown);
  const riskData = {
    labels: riskKeys.map(k => k.toUpperCase()),
    datasets: [{
      label: 'Risk Levels',
      data: riskValues,
      backgroundColor: ['#ef4444', '#f59e0b', '#3b82f6', '#10b981'],
    }]
  };

  // 6. Confidence Distribution
  const confKeys = Object.keys(data.confidence_distribution);
  const confValues = Object.values(data.confidence_distribution);
  const confidenceData = {
    labels: confKeys,
    datasets: [{
      label: 'Scans by Confidence Level',
      data: confValues,
      backgroundColor: 'var(--primary-gold)',
    }]
  };

  // Compute stats for Dashboard Cards
  const threatsToday = data.daily_trends.length > 0 ? data.daily_trends[data.daily_trends.length - 1].threats : 0;
  const threatsThisWeek = data.daily_trends.slice(-7).reduce((acc, d) => acc + d.threats, 0);
  const threatsThisMonth = data.monthly_trends?.length > 0 ? data.monthly_trends[data.monthly_trends.length - 1].threats : (data.daily_trends.reduce((acc, d) => acc + d.threats, 0));
  
  // Calculate Avg Confidence from Table Data, fallback to arbitrary if no recent threats
  const avgConf = tableData.length > 0 ? (tableData.reduce((acc, t) => acc + t.avgConfidence, 0) / tableData.length) : 0;

  return (
    <m.div className={s.page} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Threat Analytics</h1>
          <p className={s.pageSubtitle}>Analyze threats detected across all modules</p>
        </div>
        <div className={s.controls} style={{ display: 'flex', gap: 12 }}>
          <select 
            className={s.select} 
            value={timeframe} 
            onChange={e => setTimeframe(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="daily">Timeframe: Daily</option>
            <option value="monthly">Timeframe: Monthly</option>
            <option value="yearly">Timeframe: Yearly</option>
          </select>
          <button className={`${s.btn} ${s.btnOutline}`} onClick={() => handleExport('csv')}><FiDownload /> Export CSV</button>
        </div>
      </div>

      {/* Dashboard Cards */}
      <m.div 
        className={s.statsGrid} 
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', marginBottom: '2rem' }}
        initial="hidden"
        animate="show"
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.05 } }
        }}
      >
        {[
          { label: 'Threats Today', value: threatsToday, color: 'var(--danger-red)' },
          { label: 'Threats This Week', value: threatsThisWeek, color: 'var(--warning-gold)' },
          { label: 'Threats This Month', value: threatsThisMonth, color: '#f97316' },
          { label: 'Avg Threat Score', value: `${(data.avg_threat_score).toFixed(1)}%`, color: 'var(--danger-red)' },
          { label: 'False Positives', value: data.false_positives, color: 'var(--accent-emerald)' },
          { label: 'False Negatives', value: data.false_negatives, color: 'var(--warning-gold)' },
          { label: 'Avg Confidence', value: `${(avgConf * 100).toFixed(1)}%`, color: 'var(--primary-gold)' },
        ].map((card, i) => (
          <m.div 
            key={i} 
            className={s.statCard}
            variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
            whileHover={{ y: -3, boxShadow: '0 8px 30px rgba(0,0,0,0.3)' }}
          >
            <div className={s.statLabel}>{card.label}</div>
            <div className={s.statValue} style={{ color: card.color, textTransform: 'capitalize' }}>{card.value}</div>
          </m.div>
        ))}
      </m.div>

      {/* Analytics (Display) Charts */}
      <div className={s.chartsRow}>
        <div className={s.card} style={{ flex: 1, minWidth: '400px' }}>
          <h2 className={s.cardTitle}><FiTrendingUp /> Daily Threat Trend</h2>
          <div style={{ height: 250 }}>
            <Line data={dailyTrendData} options={chartOptions} />
          </div>
        </div>
        <div className={s.card} style={{ flex: 1, minWidth: '400px' }}>
          <h2 className={s.cardTitle}><FiTrendingUp /> Monthly Threat Trend</h2>
          <div style={{ height: 250 }}>
            <Line data={monthlyTrendData} options={chartOptions} />
          </div>
        </div>
      </div>

      <div className={s.chartsRow}>
        <div className={s.card} style={{ flex: 1, minWidth: '300px' }}>
          <h2 className={s.cardTitle}><FiTarget /> Module-wise Detection</h2>
          <div style={{ height: 220 }}>
            <Doughnut data={moduleData} options={pieOptions} />
          </div>
          <p style={{ textAlign: 'center', marginTop: 16, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Most Targeted Module: <strong style={{ color: 'var(--accent-emerald)', textTransform: 'capitalize' }}>{data.most_targeted_module || 'None'}</strong>
          </p>
        </div>
        <div className={s.card} style={{ flex: 1, minWidth: '300px' }}>
          <h2 className={s.cardTitle}><FiCrosshair /> Threat Distribution</h2>
          <div style={{ height: 220 }}>
            <Pie data={threatDistData} options={pieOptions} />
          </div>
        </div>
      </div>

      <div className={s.chartsRow}>
        <div className={s.card} style={{ flex: 1, minWidth: '300px' }}>
          <h2 className={s.cardTitle}><FiBarChart2 /> Risk Level Distribution</h2>
          <div style={{ height: 250 }}>
            <Bar data={riskData} options={chartOptions} />
          </div>
        </div>
        <div className={s.card} style={{ flex: 1, minWidth: '300px' }}>
          <h2 className={s.cardTitle}><FiActivity /> Confidence Distribution</h2>
          <div style={{ height: 250 }}>
            <Bar data={confidenceData} options={chartOptions} />
          </div>
        </div>
      </div>

      {/* Analytics Table */}
      <div className={s.card} style={{ marginTop: 0 }}>
        <h2 className={s.cardTitle}>Threat Analytics Data Table</h2>
        {tableData.length > 0 ? (
          <div className={s.tableWrapper}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Threat Type</th>
                  <th>Detection Count</th>
                  <th>Average Risk Score</th>
                  <th>Average Confidence</th>
                  <th>Last Detection</th>
                </tr>
              </thead>
              <m.tbody
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.04 } }
                }}
              >
                {tableData.map((row, i) => (
                  <m.tr 
                    key={i} 
                    className={s.tableRowHover}
                    variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
                  >
                    <td style={{ textTransform: 'capitalize', color: 'var(--text-white)' }}>{row.module}</td>
                    <td style={{ textTransform: 'capitalize' }}>{row.threatType}</td>
                    <td className={s.cellWhite}>{row.count.toLocaleString()}</td>
                    <td style={{ color: 'var(--danger-red)' }}>{(row.avgRiskScore).toFixed(1)}%</td>
                    <td>{(row.avgConfidence * 100).toFixed(1)}%</td>
                    <td>{row.lastDetection.toLocaleString()}</td>
                  </m.tr>
                ))}
              </m.tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: 'var(--text-secondary)', textAlign: 'center', margin: '32px 0' }}>No aggregated threat data available.</p>
        )}
      </div>

    </m.div>
  );
}
