import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingScreen from './LoadingScreen';

function ProtectedRoute({ children, roles, permission, allowIncompleteOnboarding = false }) {
  const { isAuthenticated, user, restaurant, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingScreen label="Loading your SwiftDesk workspace..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (
    !allowIncompleteOnboarding &&
    user?.role === 'owner' &&
    restaurant &&
    !restaurant.onboardingCompleted &&
    location.pathname !== '/app/onboarding'
  ) {
    return <Navigate to="/app/onboarding" replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const fallback = user.role === 'kitchen' ? '/app/kds' : user.role === 'cashier' ? '/app/pos' : '/app/dashboard';
    return <Navigate to={fallback} replace />;
  }

  if (permission && user.role !== 'owner' && user.role !== 'manager' && !user.permissions?.[permission]) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return children;
}

export default ProtectedRoute;
