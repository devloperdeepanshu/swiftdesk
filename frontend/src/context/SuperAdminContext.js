import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import superAdminApi from '../services/superAdminApi';

const SuperAdminContext = createContext(null);
const SA_TOKEN_KEY = 'swiftdesk_sa_token';
const SA_CACHE_KEY = 'swiftdesk_sa_cache';

function readCachedAdmin() {
  try {
    if (!localStorage.getItem(SA_TOKEN_KEY)) return null;
    const raw = localStorage.getItem(SA_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

export function SuperAdminProvider({ children }) {
  const initialAdmin = readCachedAdmin();
  const [admin, setAdmin] = useState(initialAdmin);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(SA_TOKEN_KEY)) && !initialAdmin);

  const clearAdmin = useCallback(() => {
    localStorage.removeItem(SA_TOKEN_KEY);
    localStorage.removeItem(SA_CACHE_KEY);
    setAdmin(null);
  }, []);

  const refreshAdmin = useCallback(async () => {
    const token = localStorage.getItem(SA_TOKEN_KEY);
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    try {
      const res = await superAdminApi.get('/me');
      const nextAdmin = res.data?.data?.admin || null;
      setAdmin(nextAdmin);
      if (nextAdmin) {
        localStorage.setItem(SA_CACHE_KEY, JSON.stringify(nextAdmin));
      }
    } catch (err) {
      if (err.response?.status === 401) {
        clearAdmin();
      }
    } finally {
      setLoading(false);
    }
  }, [clearAdmin]);

  useEffect(() => {
    refreshAdmin();
  }, [refreshAdmin]);

  const login = useCallback(async (email, password) => {
    const res = await superAdminApi.post('/login', { email, password });
    localStorage.setItem(SA_TOKEN_KEY, res.data.data.token);
    localStorage.setItem(SA_CACHE_KEY, JSON.stringify(res.data.data.admin));
    setAdmin(res.data.data.admin);
    return res.data.data.admin;
  }, []);

  const logout = useCallback(() => {
    clearAdmin();
  }, [clearAdmin]);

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
