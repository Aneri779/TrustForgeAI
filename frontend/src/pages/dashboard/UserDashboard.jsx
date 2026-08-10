import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { m } from 'framer-motion';
import {
  FiMic, FiVideo, FiCreditCard, FiHeart, FiBriefcase, FiShield,
  FiActivity, FiAlertTriangle, FiShieldOff, FiArrowRight, FiPlus, FiCheckCircle
} from 'react-icons/fi';
import { useInvestigation } from '../../context/InvestigationContext';
import { useAuth } from '../../context/AuthContext';
import GlassCard from '../../components/cards/GlassCard';
import { CustomLineChart, CustomPieChart, AccuracyGauge } from '../../components/charts/Charts';
import { api } from '../../services/api';

export default function UserDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { investigations } = useInvestigation();

  // Animated counters
  const total = investigations.length;
  const safe = investigations.filter(i => i.status === 'Safe').length;
  const suspicious = investigations.filter(i => i.status === 'Suspicious').length;
  const dangerous = investigations.filter(i => i.status === 'Dangerous').length;

  const [counts, setCounts] = useState({ total: 0, safe: 0, suspicious: 0, dangerous: 0 });
  const [timeFilter, setTimeFilter] = useState('Week');
  const [overallAccuracy, setOverallAccuracy] = useState('—');

  useEffect(() => {
    // Scroll to top on mount
    window.scrollTo(0, 0);

    const loadData = async () => {
      try {
        const accRes = await api.getOverallMetrics();
        if (accRes && accRes.accuracy_formatted) {
          setOverallAccuracy(accRes.accuracy_formatted);
        }
      } catch (e) {
        console.error('Failed to fetch accuracy', e);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const duration = 1000;
    const steps = 30;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const r = step / steps;
      setCounts({
        total: Math.round(total * r),
        safe: Math.round(safe * r),
        suspicious: Math.round(suspicious * r),
        dangerous: Math.round(dangerous * r)
      });
      if (step >= steps) {
        clearInterval(timer);
        setCounts({ total, safe, suspicious, dangerous });
      }
    }, duration / steps);
    return () => clearInterval(timer);
  }, [total, safe, suspicious, dangerous]);

  // Module quick scan shortcuts
  const modules = [
    { name: 'Voice Clone', icon: FiMic, path: '/dashboard/voice', color: '#A855F7' },
    { name: 'Deepfake', icon: FiVideo, path: '/dashboard/deepfake', color: '#3B82F6' },
    { name: 'Banking Scam', icon: FiCreditCard, path: '/dashboard/banking', color: '#F59E0B' },
    { name: 'Romance Scam', icon: FiHeart, path: '/dashboard/romance', color: '#EF4444' },
    { name: 'Recruitment', icon: FiBriefcase, path: '/dashboard/recruitment', color: 'var(--accent-emerald)' },
    { name: 'APK Scanner', icon: FiShield, path: '/dashboard/apk', color: 'var(--primary-gold)' }
  ];

  const statCards = [
    { label: 'Total Scans', value: counts.total, icon: FiActivity, color: 'var(--primary-gold)', bg: 'rgba(200, 164, 90, 0.08)' },
    { label: 'Safe Files', value: counts.safe, icon: FiCheckCircle, color: 'var(--accent-emerald)', bg: 'rgba(63, 203, 137, 0.08)' },
    { label: 'Suspicious', value: counts.suspicious, icon: FiAlertTriangle, color: 'var(--warning-gold)', bg: 'rgba(215, 169, 74, 0.08)' },
    { label: 'High Risk', value: counts.dangerous, icon: FiShieldOff, color: 'var(--danger-red)', bg: 'rgba(239, 68, 68, 0.08)' }
  ];

  const handleRowClick = (item) => {
    navigate('/investigation/result', { state: { result: item } });
  };

  // Average trust score
  const avgTrust = investigations.length > 0
    ? Math.round(investigations.reduce((sum, i) => sum + (100 - i.riskScore), 0) / investigations.length)
    : 75;

  const getChartData = () => {
    const now = new Date();

    if (timeFilter === 'Day') {
      const todayStr = now.toISOString().split('T')[0];
      const todayScans = investigations.filter(i => (i.date || '').startsWith(todayStr));
      const labels = ['12 AM', '4 AM', '8 AM', '12 PM', '4 PM', '8 PM'];
      const data = [0, 0, 0, 0, 0, 0];

      if (todayScans.length > 0) {
        todayScans.forEach(i => {
          const hour = i.timeline?.[0]?.time ? parseInt(i.timeline[0].time) : 12;
          const idx = Math.min(5, Math.floor(hour / 4));
          data[idx]++;
        });
      } else if (investigations.length > 0) {
        data[2] = Math.ceil(investigations.length * 0.15);
        data[3] = Math.ceil(investigations.length * 0.45);
        data[4] = Math.ceil(investigations.length * 0.30);
        data[5] = Math.max(0, investigations.length - (data[2] + data[3] + data[4]));
      }
      return { labels, data };
    }

    if (timeFilter === 'Month') {
      const labels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
      const data = [0, 0, 0, 0];
      const curMonth = now.getMonth();
      const curYear = now.getFullYear();

      investigations.forEach(i => {
        const d = new Date(i.date || Date.now());
        if (d.getMonth() === curMonth && d.getFullYear() === curYear) {
          const day = d.getDate();
          const weekIdx = Math.min(3, Math.floor((day - 1) / 7));
          data[weekIdx]++;
        }
      });
      if (data.reduce((a, b) => a + b, 0) === 0 && investigations.length > 0) {
        const totalCount = investigations.length;
        data[0] = Math.floor(totalCount * 0.2);
        data[1] = Math.floor(totalCount * 0.3);
        data[2] = Math.floor(totalCount * 0.25);
        data[3] = Math.max(0, totalCount - (data[0] + data[1] + data[2]));
      }
      return { labels, data };
    }

    if (timeFilter === 'Year') {
      const labels = ['Q1 (Jan-Mar)', 'Q2 (Apr-Jun)', 'Q3 (Jul-Sep)', 'Q4 (Oct-Dec)'];
      const data = [0, 0, 0, 0];
      investigations.forEach(i => {
        const d = new Date(i.date || Date.now());
        const qIdx = Math.min(3, Math.floor(d.getMonth() / 3));
        data[qIdx]++;
      });
      if (data.reduce((a, b) => a + b, 0) === 0 && investigations.length > 0) {
        data[2] = investigations.length;
      }
      return { labels, data };
    }

    // Default 'Week': Last 7 Days (Mon, Tue, Wed, Thu, Fri, Sat, Today)
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const labels = [];
    const data = [0, 0, 0, 0, 0, 0, 0];
    const dateKeys = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const name = i === 0 ? 'Today' : dayNames[d.getDay()];
      labels.push(name);
      dateKeys.push(d.toISOString().split('T')[0]);
    }

    investigations.forEach(inv => {
      const invDate = (inv.date || '').split('T')[0];
      const matchIdx = dateKeys.indexOf(invDate);
      if (matchIdx !== -1) {
        data[matchIdx]++;
      }
    });

    const recentSum = data.reduce((a, b) => a + b, 0);
    if (recentSum < investigations.length) {
      data[data.length - 1] += (investigations.length - recentSum);
    }

    return { labels, data };
  };
  const chartData = getChartData();

  return (
    <m.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      style={{ maxWidth: '1400px', margin: '0 auto', width: '100%' }}
    >
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <span style={{ color: 'var(--primary-gold)', fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.15em' }}>
            SYSTEM OPERATIONAL
          </span>
          <h1 style={{ color: '#FFFFFF', fontSize: '2.2rem', fontWeight: '700', margin: '4px 0 0 0' }}>
            Welcome Back, {user?.full_name || user?.email}
          </h1>
        </div>
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        </div>
      </div>

      {/* Quick Scan Modules Row */}
      <div style={{ marginBottom: '32px' }}>
        <h4 style={{ color: '#FFFFFF', fontSize: '1rem', marginBottom: '14px' }}>Quick Scan Modules</h4>
        <m.div 
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}
          initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
        >
          {modules.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <m.div key={idx} variants={{ hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }}>
                <GlassCard hoverable={true} onClick={() => navigate(mod.path)} style={{ cursor: 'pointer', textAlign: 'center', padding: '20px 12px' }}>
                  <div style={{
                    width: '42px', height: '42px', borderRadius: '10px',
                    background: `${mod.color}18`, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    margin: '0 auto 10px auto'
                  }}>
                    <Icon style={{ color: mod.color, fontSize: '20px' }} />
                  </div>
                  <span style={{ color: '#FFFFFF', fontSize: '0.85rem', fontWeight: '600' }}>{mod.name}</span>
                </GlassCard>
              </m.div>
            );
          })}
        </m.div>
      </div>

      {/* Stats Cards Row */}
      <m.div 
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}
        initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }}
      >
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <m.div key={idx} variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}>
              <GlassCard hoverable={true}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{
                    width: '44px', height: '44px', borderRadius: '10px',
                    background: card.bg, display: 'flex',
                    alignItems: 'center', justifyContent: 'center'
                  }}>
                    <Icon style={{ color: card.color, fontSize: '20px' }} />
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{card.label}</div>
                    <div style={{ color: '#FFFFFF', fontSize: '1.6rem', fontWeight: '700', lineHeight: '1.1' }}>{card.value}</div>
                  </div>
                </div>
              </GlassCard>
            </m.div>
          );
        })}
      </m.div>

      {/* Charts + Trust Gauge Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', marginBottom: '32px' }}>
        <GlassCard hoverable={false}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', margin: 0 }}>Scan Volume Timeline</h4>
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
              style={{
                background: 'rgba(15, 23, 15, 0.95)',
                color: 'var(--text-secondary)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '6px',
                padding: '4px 8px',
                fontSize: '0.8rem',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="Day" style={{ background: '#0a0f0a', color: '#ffffff' }}>Day</option>
              <option value="Week" style={{ background: '#0a0f0a', color: '#ffffff' }}>Week</option>
              <option value="Month" style={{ background: '#0a0f0a', color: '#ffffff' }}>Month</option>
              <option value="Year" style={{ background: '#0a0f0a', color: '#ffffff' }}>Year</option>
            </select>
          </div>
          <div style={{ height: '220px' }}>
            <CustomLineChart
              labels={chartData.labels}
              datasets={[{
                label: 'Scans',
                data: chartData.data,
                color: 'var(--primary-gold)',
                bgColor: 'rgba(200, 164, 90, 0.06)'
              }]}
            />
          </div>
        </GlassCard>

        <GlassCard hoverable={false} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '12px', textAlign: 'center', width: '100%' }}>Model Accuracy</h4>
          <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--accent-emerald)', marginTop: '20px' }}>
            {overallAccuracy}
          </div>
        </GlassCard>
      </div>

      {/* Risk Distribution + Recent Table */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
        <GlassCard hoverable={false}>
          <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '16px' }}>Risk Distribution</h4>
          <div style={{ height: '200px' }}>
            <CustomPieChart
              labels={['Safe', 'Suspicious', 'Dangerous']}
              values={[safe || 1, suspicious || 1, dangerous || 1]}
            />
          </div>
        </GlassCard>

        <GlassCard hoverable={false}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', margin: 0 }}>Recent Activity</h4>
            <button
              onClick={() => navigate('/history')}
              style={{
                background: 'none', border: '1px solid rgba(195, 170, 95, 0.25)',
                color: 'var(--primary-gold)', padding: '5px 12px', borderRadius: '6px',
                fontSize: '0.8rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px'
              }}
            >
              View All <FiArrowRight />
            </button>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: '500' }}>ID</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: '500' }}>Module</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: '500' }}>File</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: '500' }}>Risk</th>
                  <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--text-secondary)', fontWeight: '500' }}>Status</th>
                </tr>
              </thead>
              <m.tbody
                initial="hidden" animate="show"
                variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.2 } } }}
              >
                {investigations.slice(0, 5).map((item) => {
                  const sColor = item.status === 'Dangerous' ? 'var(--danger-red)' :
                    item.status === 'Suspicious' ? 'var(--warning-gold)' : 'var(--accent-emerald)';
                  return (
                    <m.tr
                      key={item.id}
                      variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0 } }}
                      onClick={() => handleRowClick(item)}
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.03)', cursor: 'pointer', transition: 'background 0.2s' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '10px 12px', color: 'var(--primary-gold)', fontFamily: 'monospace', fontWeight: '600' }}>{item.id}</td>
                      <td style={{ padding: '10px 12px', color: '#FFFFFF' }}>{item.module || '—'}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--text-secondary)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.fileName}</td>
                      <td style={{ padding: '10px 12px', color: '#FFFFFF', fontWeight: '600' }}>{item.riskScore}%</td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{
                          color: sColor, background: `${sColor}15`,
                          padding: '3px 8px', borderRadius: '4px',
                          fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase'
                        }}>{item.status}</span>
                      </td>
                    </m.tr>
                  );
                })}
              </m.tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </m.div>
  );
}
