import React, { useState, useEffect } from 'react';
import GlassCard from '../../components/cards/GlassCard';
import { api } from '../../services/api';

const MODULES = ['voice', 'video', 'banking', 'recruitment', 'romance', 'apk'];

export default function ScansView() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedModule, setSelectedModule] = useState('banking');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    async function fetchScans() {
      setLoading(true);
      try {
        const data = await api.getAdminModuleScans(selectedModule, page, 50);
        setScans(data.items);
        setTotalPages(Math.ceil(data.total / data.size) || 1);
      } catch (err) {
        console.error("Failed to load scans", err);
      } finally {
        setLoading(false);
      }
    }
    fetchScans();
  }, [selectedModule, page]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ color: '#FFFFFF', fontSize: '1.25rem', margin: 0 }}>Scan History & Forensics</h3>
      </div>
      
      {/* Module Tabs */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>
        {MODULES.map(m => (
          <button
            key={m}
            onClick={() => { setSelectedModule(m); setPage(1); }}
            style={{
              background: selectedModule === m ? 'rgba(200, 164, 90, 0.15)' : 'transparent',
              color: selectedModule === m ? 'var(--primary-gold)' : 'var(--text-secondary)',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '4px',
              cursor: 'pointer',
              textTransform: 'capitalize',
              fontWeight: selectedModule === m ? '600' : '400'
            }}
          >
            {m}
          </button>
        ))}
      </div>

      <GlassCard hoverable={false}>
        {loading ? (
          <div style={{ color: 'var(--text-secondary)' }}>Loading scans...</div>
        ) : scans.length === 0 ? (
          <div style={{ color: 'var(--text-secondary)' }}>No scans found for this module.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Report ID</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>User Email</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Trust Score</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Risk Level</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Classification</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>Analyzed At</th>
                </tr>
              </thead>
              <tbody>
                {scans.map(scan => (
                  <tr key={scan.report_id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={{ padding: '12px 16px', color: 'var(--primary-gold)', fontFamily: 'monospace' }}>
                      {scan.report_id.split('-')[0]}
                    </td>
                    <td style={{ padding: '12px 16px', color: '#FFFFFF' }}>{scan.user_email}</td>
                    <td style={{ padding: '12px 16px', color: '#FFFFFF', fontWeight: '500' }}>
                      {scan.trust_score.toFixed(2)}%
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        padding: '3px 8px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: '600',
                        textTransform: 'uppercase',
                        background: scan.risk_level === 'low' ? 'rgba(63,203,137,0.1)' : 
                                   scan.risk_level === 'medium' ? 'rgba(215,169,74,0.1)' : 'rgba(239,68,68,0.1)',
                        color: scan.risk_level === 'low' ? 'var(--accent-emerald)' : 
                               scan.risk_level === 'medium' ? 'var(--warning-gold)' : 'var(--danger-red)'
                      }}>
                        {scan.risk_level}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{scan.classification}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                      {new Date(scan.analyzed_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {/* Pagination */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
              <button 
                onClick={() => setPage(p => Math.max(1, p - 1))} 
                disabled={page === 1}
                style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: page === 1 ? 'not-allowed' : 'pointer' }}
              >Previous</button>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Page {page} of {totalPages}</span>
              <button 
                onClick={() => setPage(p => Math.min(totalPages, p + 1))} 
                disabled={page === totalPages}
                style={{ background: 'rgba(255,255,255,0.05)', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: page === totalPages ? 'not-allowed' : 'pointer' }}
              >Next</button>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
