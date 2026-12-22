import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('swiftdesk_token') || '');
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('swiftdesk_token')));

  const applySession = useCallback((data) => {
    if (data.token) {
      localStorage.setItem('swiftdesk_token', data.token);
      setToken(data.token);
    }
    if (data.user !== undefined) setUser(data.user);
    if (data.restaurant !== undefined) setRestaurant(data.restaurant);
    if (data.subscription !== undefined) setSubscription(data.subscription);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('swiftdesk_token');
    setToken('');
    setUser(null);
    setRestaurant(null);
    setSubscription(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const saved = localStorage.getItem('swiftdesk_token');
    if (!saved) {
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      if (res.data?.success) {
        setUser(res.data.data.user);
        setRestaurant(res.data.data.restaurant);
        setSubscription(res.data.data.subscription);
        return res.data.data;
      }
      clearSession();
      return null;
    } catch (err) {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(
    async (email, password) => {
      const res = await api.post('/auth/login', { email, password });
      applySession(res.data.data);
      return res.data.data;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const res = await api.post('/auth/register', payload);
      applySession(res.data.data);
      return res.data.data;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('swiftdesk_token')) {
        await api.post('/auth/logout');
      }
    } catch (err) {
      // ignore logout error
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const hasPermission = useCallback(
    (key) => {
      if (!user) return false;
      if (user.role === 'owner' || user.role === 'manager') return true;
      return Boolean(user.permissions?.[key]);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        restaurant,
        subscription,
        loading,
        isAuthenticated: Boolean(user && restaurant),
        login,
        register,
        logout,
        refreshProfile,
        setRestaurant,
        setSubscription,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
