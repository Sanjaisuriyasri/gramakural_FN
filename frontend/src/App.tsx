/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { useDict } from './i18n/translations.ts';
import { AppLayout } from './layouts/AppLayout.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { TrackComplaintPage } from './pages/TrackComplaintPage.tsx';
import { CitizenDashboardPage } from './pages/CitizenDashboardPage.tsx';
import { RegisterComplaintPage } from './pages/RegisterComplaintPage.tsx';
import { ComplaintsListPage } from './pages/ComplaintsListPage.tsx';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage.tsx';
import { WorkerDashboardPage } from './pages/WorkerDashboardPage.tsx';
import { OfficialDashboardPage } from './pages/OfficialDashboardPage.tsx';
import { EscalationsPage } from './pages/EscalationsPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { MapPage } from './pages/MapPage.tsx';
import { AdminSetupPage } from './pages/AdminSetupPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { HelpSupportPage, ProfilePage } from './pages/ProfileAndHelpPages.tsx';
import type { UserRole } from './types/index.ts';

function defaultHomeForRole(role: UserRole): string {
  switch (role) {
    case 'CITIZEN':
      return '/citizen';
    case 'WORKER':
      return '/worker';
    case 'SECRETARY':
      return '/secretary';
    case 'PRESIDENT':
      return '/president';
    case 'BDO':
      return '/bdo';
  }
}

function LoadingScreen() {
  const { language } = useApp();
  const t = useDict(language);
  return (
    <div className="min-h-screen bg-[#F4F7F5] flex items-center justify-center">
      <p className="text-sm font-medium text-[#4A6058]">{t.common.loadingApp}</p>
    </div>
  );
}

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}) {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={defaultHomeForRole(user.role)} replace />;
  }

  return <AppLayout>{children}</AppLayout>;
}

function PublicTrackRoute() {
  const { user, authLoading } = useApp();
  if (authLoading) {
    return <LoadingScreen />;
  }
  return user ? (
    <AppLayout>
      <TrackComplaintPage />
    </AppLayout>
  ) : (
    <div className="min-h-screen bg-[#F4F7F5] py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        <TrackComplaintPage />
      </div>
    </div>
  );
}

function HomeRoute() {
  const { user, authLoading } = useApp();

  if (authLoading) {
    return <LoadingScreen />;
  }

  if (user) {
    return <Navigate to={defaultHomeForRole(user.role)} replace />;
  }

  return <AuthPage />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/track" element={<PublicTrackRoute />} />

      <Route
        path="/citizen"
        element={
          <ProtectedRoute allowedRoles={['CITIZEN']}>
            <CitizenDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/worker"
        element={
          <ProtectedRoute allowedRoles={['WORKER']}>
            <WorkerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/secretary"
        element={
          <ProtectedRoute allowedRoles={['SECRETARY']}>
            <OfficialDashboardPage roleKey="SECRETARY" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/president"
        element={
          <ProtectedRoute allowedRoles={['PRESIDENT']}>
            <OfficialDashboardPage roleKey="PRESIDENT" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bdo"
        element={
          <ProtectedRoute allowedRoles={['BDO']}>
            <OfficialDashboardPage roleKey="BDO" />
          </ProtectedRoute>
        }
      />

      <Route
        path="/register-complaint"
        element={
          <ProtectedRoute allowedRoles={['CITIZEN', 'SECRETARY']}>
            <RegisterComplaintPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/complaints"
        element={
          <ProtectedRoute>
            <ComplaintsListPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/complaints/:id"
        element={
          <ProtectedRoute>
            <ComplaintDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/escalations"
        element={
          <ProtectedRoute allowedRoles={['SECRETARY', 'PRESIDENT', 'BDO']}>
            <EscalationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute allowedRoles={['SECRETARY', 'PRESIDENT', 'BDO']}>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/map"
        element={
          <ProtectedRoute allowedRoles={['WORKER', 'SECRETARY', 'PRESIDENT', 'BDO']}>
            <MapPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-setup"
        element={
          <ProtectedRoute allowedRoles={['SECRETARY']}>
            <AdminSetupPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/help"
        element={
          <ProtectedRoute>
            <HelpSupportPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
        <ToastContainer />
      </AppProvider>
    </BrowserRouter>
  );
}
