import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import superAdminApi from '../services/superAdminApi';

const SuperAdminContext = createContext(null);

export function SuperAdminProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('swiftdesk_sa_token')));

  const refreshAdmin = useCallback(async () => {
    const token = localStorage.getItem('swiftdesk_sa_token');
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const res = await superAdminApi.get('/me');
      setAdmin(res.data?.data?.admin || null);
    } catch (err) {
      localStorage.removeItem('swiftdesk_sa_token');
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const login = useCallback(async (email, password) => {
    const res = await superAdminApi.post('/login', { email, password });
    localStorage.setItem('swiftdesk_sa_token', res.data.data.token);
    setAdmin(res.data.data.admin);
    return res.data.data.admin;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('swiftdesk_sa_token');
    setAdmin(null);
  }, []);

  return (
    <SuperAdminContext.Provider
      value={{
        admin,
        loading,
        isAuthenticated: Boolean(admin),
        login,
        logout,
      }}
    >
      {children}
    </SuperAdminContext.Provider>
  );
}

export function useSuperAdmin() {
  return useContext(SuperAdminContext);
}

export default SuperAdminContext;
