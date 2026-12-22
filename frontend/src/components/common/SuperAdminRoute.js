import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSuperAdmin } from '../../context/SuperAdminContext';
import LoadingScreen from './LoadingScreen';

function SuperAdminRoute({ children }) {
  const { isAuthenticated, loading } = useSuperAdmin();

  if (loading) {
    return <LoadingScreen label="Verifying platform admin session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/super-admin/login" replace />;
  }

  return children;
}

export default SuperAdminRoute;
