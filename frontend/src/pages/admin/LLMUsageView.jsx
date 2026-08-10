import React, { useState, useEffect } from 'react';
import GlassCard from '../../components/cards/GlassCard';
import { CustomLineChart } from '../../components/charts/Charts';
import { api } from '../../services/api';

export default function LLMUsageView() {
  const [usage, setUsage] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUsage() {
      try {
        const data = await api.getAdminLLMUsage(14); // Fetch 14 days
        setUsage(data);
      } catch (err) {
        console.error("Failed to load LLM usage", err);
      } finally {
        setLoading(false);
      }
    }
    fetchUsage();
  }, []);

  const prepareChartData = () => {
    if (!usage.length) return null;
    const dates = [...new Set(usage.map(u => u.date))];
    const providers = [...new Set(usage.map(u => u.provider))];
    
    const datasets = providers.map((prov, idx) => {
      const data = dates.map(d => {
        const pt = usage.find(u => u.date === d && u.provider === prov);
        return pt ? pt.count : 0;
      });
      return {
        label: `${prov} Usage`,
        data: data,
        color: idx === 0 ? 'var(--primary-gold)' : 'var(--accent-emerald)',
        bgColor: idx === 0 ? 'rgba(200, 164, 90, 0.05)' : 'rgba(63, 203, 137, 0.05)'
      };
    });

    return { labels: dates, datasets };
  };

  const chartData = prepareChartData();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <h3 style={{ color: '#FFFFFF', fontSize: '1.25rem', margin: 0 }}>LLM Token & Usage Analytics</h3>
      <GlassCard hoverable={false}>
        <h4 style={{ color: '#FFFFFF', fontSize: '1.05rem', marginBottom: '16px' }}>API Calls Volume (Last 14 Days)</h4>
        {loading ? (
          <div style={{ color: 'var(--text-secondary)' }}>Loading chart data...</div>
        ) : chartData ? (
          <div style={{ height: '300px' }}>
            <CustomLineChart labels={chartData.labels} datasets={chartData.datasets} />
          </div>
        ) : (
          <div style={{ color: 'var(--text-secondary)' }}>No usage data available.</div>
        )}
      </GlassCard>
      
      <GlassCard hoverable={false}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Date</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Provider</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Count</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Avg Latency (ms)</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Error Rate (%)</th>
              </tr>
            </thead>
            <tbody>
              {usage.map((u, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <td style={{ padding: '12px 16px', color: '#FFFFFF' }}>{u.date}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--primary-gold)' }}>{u.provider}</td>
                  <td style={{ padding: '12px 16px', color: '#FFFFFF' }}>{u.count}</td>
                  <td style={{ padding: '12px 16px', color: '#FFFFFF' }}>{u.avg_latency}</td>
                  <td style={{ padding: '12px 16px', color: u.error_rate > 5 ? 'var(--danger-red)' : 'var(--accent-emerald)' }}>
                    {u.error_rate.toFixed(2)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
