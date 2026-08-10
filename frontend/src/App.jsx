import React, { Suspense, lazy, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Outlet, Navigate } from 'react-router-dom';
import { AnimatePresence, LazyMotion, domAnimation, m } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { InvestigationProvider, useInvestigation } from './context/InvestigationContext';
import Navbar from './components/layout/Navbar/Navbar';
import Sidebar from './components/layout/Sidebar/Sidebar';
import CursorGlow from './components/common/CursorGlow';
import LoadingSkeleton from './components/common/LoadingSkeleton';
import EnterpriseLoader from './components/common/EnterpriseLoader';
import './index.css';

// ── Public Pages ──
const Landing = lazy(() => import('./pages/landing/Landing'));
const Login = lazy(() => import('./pages/auth/Login/Login'));
const Signup = lazy(() => import('./pages/auth/Signup/Signup'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword/ForgotPassword'));
const VerifyOTP = lazy(() => import('./pages/auth/VerifyOTP/VerifyOTP'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword/ResetPassword'));

// ── Dashboards ──
const UserDashboard = lazy(() => import('./pages/dashboard/UserDashboard'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const DashboardRouter = lazy(() => import('./pages/dashboard/DashboardRouter'));

// ── Admin Sub-Pages ──
const DashboardView = lazy(() => import('./pages/admin/DashboardView'));
const UsersView = lazy(() => import('./pages/admin/UsersView'));
const ScanHistoryView = lazy(() => import('./pages/admin/ScanHistoryView'));
const AIModelsView = lazy(() => import('./pages/admin/AIModelsView'));
const LLMServicesView = lazy(() => import('./pages/admin/LLMServicesView'));
const ThreatAnalyticsView = lazy(() => import('./pages/admin/ThreatAnalyticsView'));
const ReportsView = lazy(() => import('./pages/admin/ReportsView'));
const SupportCenterView = lazy(() => import('./pages/admin/SupportCenterView'));
const AuditLogsView = lazy(() => import('./pages/admin/AuditLogsView'));
const SecurityCenterView = lazy(() => import('./pages/admin/SecurityCenterView'));
const NotificationsView = lazy(() => import('./pages/admin/NotificationsView'));
const BackupRecoveryView = lazy(() => import('./pages/admin/BackupRecoveryView'));
const SettingsView = lazy(() => import('./pages/admin/SettingsView'));
const AdminProfileView = lazy(() => import('./pages/admin/AdminProfileView'));

// ── Scan Modules ──
const VoiceDashboard = lazy(() => import('./pages/dashboard/voice/VoiceDashboard'));
const DeepfakeDashboard = lazy(() => import('./pages/dashboard/deepfake/DeepfakeDashboard'));
const BankingDashboard = lazy(() => import('./pages/dashboard/banking/BankingDashboard'));
const RomanceDashboard = lazy(() => import('./pages/dashboard/romance/RomanceDashboard'));
const RecruitmentDashboard = lazy(() => import('./pages/dashboard/recruitment/RecruitmentDashboard'));
const APKDashboard = lazy(() => import('./pages/dashboard/apk/APKDashboard'));

// ── Utility Pages ──
const NewInvestigation = lazy(() => import('./pages/NewInvestigation/NewInvestigation'));
const Processing = lazy(() => import('./pages/Processing/Processing'));
const Results = lazy(() => import('./pages/Results/Results'));
const History = lazy(() => import('./pages/history/History'));
const Analytics = lazy(() => import('./pages/Analytics/Analytics'));
const Reports = lazy(() => import('./pages/reports/Reports'));
const Profile = lazy(() => import('./pages/profile/Profile'));
const Settings = lazy(() => import('./pages/settings/Settings'));
const NotFound = lazy(() => import('./pages/NotFound/NotFound'));

// Loading skeleton page used by Suspense
function PageLoader() {
  return <EnterpriseLoader fullScreen={true} />;
}

// Protected Route wrapper component — reads from AuthContext
function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth();
  // Don't redirect while the boot-check is still in flight —
  // otherwise every hard refresh flash-redirects to /login before
  // the GET /api/auth/me resolves
  if (isLoading) {
    return <PageLoader />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

// Admin-only Route wrapper — reads from AuthContext
function AdminRoute({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <PageLoader />;
  }
  if (!user) return <Navigate to="/login" replace />;
  // Backend uses lowercase role: "admin" / "user"
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

// Smart dashboard dispatcher — renders UserDashboard or AdminDashboard based on role
function DashboardDispatcher() {
  const { user } = useAuth();
  if (user?.role === 'admin') return <AdminDashboard />;
  return <UserDashboard />;
}

// Dashboard layout wrapper — adds sidebar, aurora background, and navbar
function DashboardLayout() {
  const { user, isLoading } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (isLoading) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      <div className="aurora-container">
        <div className="aurora-blur aurora-low" />
      </div>
      {!isAdminRoute && <Navbar />}
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <main
        className="mainContent"
        style={{
          marginLeft: collapsed ? '80px' : '260px',
          width: collapsed ? 'calc(100% - 80px)' : 'calc(100% - 260px)',
          paddingTop: isAdminRoute ? '40px' : '120px'
        }}
      >
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}

// PageTransition component for global page transitions
function PageTransition({ children }) {
  return (
    <m.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      style={{ width: '100%', display: 'flex', flexDirection: 'column', flex: 1 }}
    >
      {children}
    </m.div>
  );
}

// Animated routes wrapper
function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>

        {/* ── Public Pages ── */}
        <Route path="/" element={
          <PageTransition>
            <Suspense fallback={<PageLoader />}>
              <Navbar />
              <Landing />
            </Suspense>
          </PageTransition>
        } />
        <Route path="/login" element={
          <PageTransition><Suspense fallback={<PageLoader />}><Login /></Suspense></PageTransition>
        } />
        <Route path="/signup" element={
          <PageTransition><Suspense fallback={<PageLoader />}><Signup /></Suspense></PageTransition>
        } />
        <Route path="/forgot-password" element={
          <PageTransition><Suspense fallback={<PageLoader />}><ForgotPassword /></Suspense></PageTransition>
        } />
        <Route path="/verify-otp" element={
          <PageTransition><Suspense fallback={<PageLoader />}><VerifyOTP /></Suspense></PageTransition>
        } />
        <Route path="/reset-password" element={
          <PageTransition><Suspense fallback={<PageLoader />}><ResetPassword /></Suspense></PageTransition>
        } />

        {/* ── Processing (full-screen, no sidebar) ── */}
        <Route path="/investigation/processing" element={
          <ProtectedRoute>
            <PageTransition><Suspense fallback={<PageLoader />}><Processing /></Suspense></PageTransition>
          </ProtectedRoute>
        } />

        {/* ── Dashboard Layout (with Sidebar + Navbar) ── */}
        <Route element={<DashboardLayout />}>

          {/* Dashboard — dispatches to User or Admin automatically */}
          <Route path="/dashboard" element={<PageTransition><DashboardDispatcher /></PageTransition>} />
          <Route path="/dashboard/voice" element={<PageTransition><Suspense fallback={<PageLoader />}><VoiceDashboard /></Suspense></PageTransition>} />
          <Route path="/dashboard/deepfake" element={<PageTransition><Suspense fallback={<PageLoader />}><DeepfakeDashboard /></Suspense></PageTransition>} />
          <Route path="/dashboard/banking" element={<PageTransition><Suspense fallback={<PageLoader />}><BankingDashboard /></Suspense></PageTransition>} />
          <Route path="/dashboard/romance" element={<PageTransition><Suspense fallback={<PageLoader />}><RomanceDashboard /></Suspense></PageTransition>} />
          <Route path="/dashboard/recruitment" element={<PageTransition><Suspense fallback={<PageLoader />}><RecruitmentDashboard /></Suspense></PageTransition>} />
          <Route path="/dashboard/apk" element={<PageTransition><Suspense fallback={<PageLoader />}><APKDashboard /></Suspense></PageTransition>} />

          {/* Legacy Scan Module Pages (Fallback redirects or handles) */}
          <Route path="/voice-clone" element={<Navigate to="/dashboard/voice" replace />} />
          <Route path="/deepfake" element={<Navigate to="/dashboard/deepfake" replace />} />
          <Route path="/banking-scam" element={<Navigate to="/dashboard/banking" replace />} />
          <Route path="/romance-scam" element={<Navigate to="/dashboard/romance" replace />} />
          <Route path="/recruitment-scam" element={<Navigate to="/dashboard/recruitment" replace />} />
          <Route path="/apk-scanner" element={<Navigate to="/dashboard/apk" replace />} />

          {/* Investigation Flow */}
          <Route path="/investigation/new" element={<PageTransition><NewInvestigation /></PageTransition>} />
          <Route path="/investigation/result" element={<PageTransition><Results /></PageTransition>} />

          {/* Account & Utility Pages */}
          <Route path="/history" element={<Navigate to="/reports" replace />} />
          <Route path="/analytics" element={<PageTransition><Analytics /></PageTransition>} />
          <Route path="/reports" element={<PageTransition><Reports /></PageTransition>} />
          <Route path="/profile" element={<PageTransition><Profile /></PageTransition>} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />

        </Route>

        {/* ── Admin Dashboard Layout (Standalone) ── */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <PageTransition><AdminDashboard /></PageTransition>
            </AdminRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Suspense fallback={<PageLoader />}><DashboardView /></Suspense>} />
          <Route path="users" element={<Suspense fallback={<PageLoader />}><UsersView /></Suspense>} />
          <Route path="scan-history" element={<Suspense fallback={<PageLoader />}><ScanHistoryView /></Suspense>} />
          <Route path="models" element={<Suspense fallback={<PageLoader />}><AIModelsView /></Suspense>} />
          <Route path="llm-services" element={<Suspense fallback={<PageLoader />}><LLMServicesView /></Suspense>} />
          <Route path="threat-analytics" element={<Suspense fallback={<PageLoader />}><ThreatAnalyticsView /></Suspense>} />
          <Route path="reports" element={<Suspense fallback={<PageLoader />}><ReportsView /></Suspense>} />
          <Route path="support" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="security/audit-logs" element={<Suspense fallback={<PageLoader />}><AuditLogsView /></Suspense>} />
          <Route path="security/center" element={<Suspense fallback={<PageLoader />}><SecurityCenterView /></Suspense>} />
          <Route path="security/notifications" element={<Suspense fallback={<PageLoader />}><NotificationsView /></Suspense>} />
          <Route path="system/backup" element={<Suspense fallback={<PageLoader />}><BackupRecoveryView /></Suspense>} />
          <Route path="system/settings" element={<Suspense fallback={<PageLoader />}><SettingsView /></Suspense>} />
          <Route path="system/profile" element={<Suspense fallback={<PageLoader />}><AdminProfileView /></Suspense>} />
          {/* Legacy redirect aliases */}
          <Route path="llm-usage" element={<Navigate to="/admin/llm-services" replace />} />
          <Route path="analytics" element={<Navigate to="/admin/threat-analytics" replace />} />
          <Route path="audit" element={<Navigate to="/admin/security/audit-logs" replace />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>


        {/* ── 404 Catch-all ── */}
        <Route path="*" element={
          <PageTransition><Suspense fallback={<PageLoader />}><NotFound /></Suspense></PageTransition>
        } />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <InvestigationProvider>
          <LazyMotion features={domAnimation}>
            <CursorGlow />
            <AnimatedRoutes />
          </LazyMotion>
        </InvestigationProvider>
      </AuthProvider>
    </Router>
  );
}
