import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService.js';

const AuthContext = createContext(null);

const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      const storedToken = localStorage.getItem('token');

      if (!storedToken) {
        setToken(null);
        setUser(null);
        setLoading(false);
        return;
      }

      setToken(storedToken);
      try {
        const currentUser = await authService.getMe();
        if (active) setUser(currentUser);
      } catch (error) {
        if (error.response?.status === 401) {
          localStorage.removeItem('token');
          if (active) {
            setToken(null);
            setUser(null);
          }
        } else if (active) {
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const saveSession = useCallback((session) => {
    localStorage.setItem('token', session.token);
    setToken(session.token);
    setUser(session.user);
    return session.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const session = await authService.login(credentials);
    return saveSession(session);
  }, [saveSession]);

  const register = useCallback(async (data) => {
    const session = await authService.register(data);
    return saveSession(session);
  }, [saveSession]);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem('token')) {
        await authService.logout();
      }
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(() => ({
    user,
    token,
    loading,
    login,
    register,
    logout,
  }), [user, token, loading, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
};

export { AuthProvider, useAuth };
