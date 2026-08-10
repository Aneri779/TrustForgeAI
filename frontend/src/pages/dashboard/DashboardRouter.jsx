import React from 'react';
import { Route, Routes } from 'react-router-dom';
import VoiceDashboard from './voice/VoiceDashboard';
import DeepfakeDashboard from './deepfake/DeepfakeDashboard';
import BankingDashboard from './banking/BankingDashboard';
import RomanceDashboard from './romance/RomanceDashboard';
import RecruitmentDashboard from './recruitment/RecruitmentDashboard';
import APKDashboard from './apk/APKDashboard';

export default function DashboardRouter() {
  return (
    <Routes>
      <Route path="voice" element={<VoiceDashboard />} />
      <Route path="deepfake" element={<DeepfakeDashboard />} />
      <Route path="banking" element={<BankingDashboard />} />
      <Route path="romance" element={<RomanceDashboard />} />
      <Route path="recruitment" element={<RecruitmentDashboard />} />
      <Route path="apk" element={<APKDashboard />} />
    </Routes>
  );
}
