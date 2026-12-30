import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { clearPageCache } from '../utils/pageCache';

const AuthContext = createContext(null);
const TOKEN_KEY = 'swiftdesk_token';
const CACHE_KEY = 'swiftdesk_session_cache';

function readCachedSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function writeCachedSession(data) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        user: data.user || null,
        restaurant: data.restaurant || null,
        subscription: data.subscription || null,
      })
    );
  } catch (err) {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }) {
  const initialCache = readCachedSession();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(initialCache?.user || null);
  const [restaurant, setRestaurant] = useState(initialCache?.restaurant || null);
  const [subscription, setSubscription] = useState(initialCache?.subscription || null);
  const [loading, setLoading] = useState(() => {
    const saved = localStorage.getItem(TOKEN_KEY);
    if (!saved) return false;
    return !initialCache?.user || !initialCache?.restaurant;
  });

  const applySession = useCallback((data) => {
    clearPageCache();
    if (data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
    }
    if (data.user !== undefined) setUser(data.user);
    if (data.restaurant !== undefined) setRestaurant(data.restaurant);
    if (data.subscription !== undefined) setSubscription(data.subscription);
    writeCachedSession({
      user: data.user,
      restaurant: data.restaurant,
      subscription: data.subscription,
    });
  }, []);

  const clearSession = useCallback(() => {
    clearPageCache();
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(CACHE_KEY);
    setToken('');
    setUser(null);
    setRestaurant(null);
    setSubscription(null);
  }, []);

  const updateRestaurant = useCallback((nextRest) => {
    setRestaurant((prev) => {
      const resolved = typeof nextRest === 'function' ? nextRest(prev) : nextRest;
      const cache = readCachedSession() || {};
      writeCachedSession({ ...cache, restaurant: resolved });
      return resolved;
    });
  }, []);

  const updateSubscription = useCallback((nextSub) => {
    setSubscription((prev) => {
      const resolved = typeof nextSub === 'function' ? nextSub(prev) : nextSub;
      const cache = readCachedSession() || {};
      writeCachedSession({ ...cache, subscription: resolved });
      return resolved;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const saved = localStorage.getItem(TOKEN_KEY);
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
        writeCachedSession(res.data.data);
        return res.data.data;
      }
      return null;
    } catch (err) {
      const status = err.response?.status;
      const code = err.response?.data?.code;
      // Only log out on explicit invalid/expired session or suspended workspace.
      // Never kick the user out on network blips, timeouts, or Render cold starts (5xx)!
      if (status === 401 || (status === 403 && code === 'RESTAURANT_SUSPENDED')) {
        clearSession();
      }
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
      if (res.data.data?.token) {
        applySession(res.data.data);
      }
      return res.data.data;
    },
    [applySession]
  );

  const verifyOtp = useCallback(
    async (email, otp) => {
      const res = await api.post('/auth/verify-otp', { email, otp });
      applySession(res.data.data);
      return res.data.data;
    },
    [applySession]
  );

  const resendOtp = useCallback(async (email) => {
    const res = await api.post('/auth/resend-otp', { email });
    return res.data;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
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
        verifyOtp,
        resendOtp,
        logout,
        refreshProfile,
        setRestaurant: updateRestaurant,
        setSubscription: updateSubscription,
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
