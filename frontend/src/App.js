import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { SuperAdminProvider } from './context/SuperAdminContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import SuperAdminRoute from './components/common/SuperAdminRoute';
import StaffAlerts from './components/common/StaffAlerts';
import AppLayout from './components/layout/AppLayout';
import SuperAdminLayout from './components/layout/SuperAdminLayout';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResetPasswordPage from './pages/public/ResetPasswordPage';
import QrMenuPage from './pages/public/QrMenuPage';
import OrderTrackPage from './pages/public/OrderTrackPage';

// Restaurant App Pages
import OnboardingPage from './pages/app/OnboardingPage';
import DashboardPage from './pages/app/DashboardPage';
import PosPage from './pages/app/PosPage';
import OrdersPage from './pages/app/OrdersPage';
import MenuPage from './pages/app/MenuPage';
import TablesPage from './pages/app/TablesPage';
import KdsPage from './pages/app/KdsPage';
import StaffPage from './pages/app/StaffPage';
import ReportsPage from './pages/app/ReportsPage';
import SubscriptionPage from './pages/app/SubscriptionPage';
import MobileAppPage from './pages/app/MobileAppPage';
import NotificationsPage from './pages/app/NotificationsPage';
import SettingsPage from './pages/app/SettingsPage';
import ActivityPage from './pages/app/ActivityPage';

// Super Admin Pages
import SuperAdminLoginPage from './pages/superadmin/SuperAdminLoginPage';
import SuperAdminDashboardPage from './pages/superadmin/SuperAdminDashboardPage';
import SuperAdminRestaurantsPage from './pages/superadmin/SuperAdminRestaurantsPage';
import SuperAdminPlansPage from './pages/superadmin/SuperAdminPlansPage';
import SuperAdminSupportPage from './pages/superadmin/SuperAdminSupportPage';
import SuperAdminActivityPage from './pages/superadmin/SuperAdminActivityPage';

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <SuperAdminProvider>
              <StaffAlerts />
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/m/:qrToken" element={<QrMenuPage />} />
                <Route path="/track/:trackingToken" element={<OrderTrackPage />} />

                {/* Onboarding */}
                <Route
                  path="/app/onboarding"
                  element={
                    <ProtectedRoute roles={['owner']} allowIncompleteOnboarding>
                      <OnboardingPage />
                    </ProtectedRoute>
                  }
                />

                {/* Tenant Workspace Routes */}
                <Route
                  path="/app/dashboard"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier']}>
                      <AppLayout><DashboardPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/pos"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier']}>
                      <AppLayout><PosPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/orders"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier', 'kitchen']}>
                      <AppLayout><OrdersPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/kds"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier', 'kitchen']}>
                      <AppLayout><KdsPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/tables"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier']}>
                      <AppLayout><TablesPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/menu"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']} permission="manageMenu">
                      <AppLayout><MenuPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/staff"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']}>
                      <AppLayout><StaffPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/reports"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']} permission="viewReports">
                      <AppLayout><ReportsPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/subscription"
                  element={
                    <ProtectedRoute roles={['owner']} allowIncompleteOnboarding>
                      <AppLayout><SubscriptionPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/mobile-app"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']}>
                      <AppLayout><MobileAppPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/notifications"
                  element={
                    <ProtectedRoute roles={['owner', 'manager', 'cashier', 'kitchen']}>
                      <AppLayout><NotificationsPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/settings"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']}>
                      <AppLayout><SettingsPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/activity"
                  element={
                    <ProtectedRoute roles={['owner', 'manager']}>
                      <AppLayout><ActivityPage /></AppLayout>
                    </ProtectedRoute>
                  }
                />
                <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />

                {/* Super Admin Routes */}
                <Route path="/super-admin/login" element={<SuperAdminLoginPage />} />
                <Route
                  path="/super-admin/dashboard"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminLayout><SuperAdminDashboardPage /></SuperAdminLayout>
                    </SuperAdminRoute>
                  }
                />
                <Route
                  path="/super-admin/restaurants"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminLayout><SuperAdminRestaurantsPage /></SuperAdminLayout>
                    </SuperAdminRoute>
                  }
                />
                <Route
                  path="/super-admin/plans"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminLayout><SuperAdminPlansPage /></SuperAdminLayout>
                    </SuperAdminRoute>
                  }
                />
                <Route
                  path="/super-admin/support"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminLayout><SuperAdminSupportPage /></SuperAdminLayout>
                    </SuperAdminRoute>
                  }
                />
                <Route
                  path="/super-admin/activity"
                  element={
                    <SuperAdminRoute>
                      <SuperAdminLayout><SuperAdminActivityPage /></SuperAdminLayout>
                    </SuperAdminRoute>
                  }
                />
                <Route path="/super-admin" element={<Navigate to="/super-admin/dashboard" replace />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </SuperAdminProvider>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
