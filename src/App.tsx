/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { LandingPage } from './pages/LandingPage';
import { CoupleDashboardPage } from './pages/CoupleDashboardPage';
import { GuestPortalPage } from './pages/GuestPortalPage';
import { ControlTowerPage } from './pages/ControlTowerPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/couple" element={<CoupleDashboardPage />} />
            <Route path="/guest/:token" element={<GuestPortalPage />} />
            <Route path="/guest" element={<Navigate to="/guest/aarav-ananya-2026" replace />} />
            <Route path="/control-tower" element={<ControlTowerPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
