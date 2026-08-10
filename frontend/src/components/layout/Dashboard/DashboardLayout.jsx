import React from 'react';
import { Outlet } from 'react-router-dom';
import SidebarDashboard from './SidebarDashboard';
import styles from './DashboardLayout.module.css';

/**
 * DashboardLayout – wrapper for all authenticated module dashboards.
 * Renders a persistent glass‑styled sidebar and a main content area where
 * nested routes (module dashboards) are displayed via <Outlet/>.
 */
export default function DashboardLayout() {
  return (
    <div className={styles.container}>
      <SidebarDashboard />
      <main className={styles.mainContent}>
        <Outlet />
      </main>
    </div>
  );
}
