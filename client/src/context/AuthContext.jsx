import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('fixora_token'));
  const [user, setUser] = useState(null);
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('fixora_token')));

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    api('/auth/me', { token })
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setProvider(data.provider || null);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('fixora_token');
        setToken(null);
        setUser(null);
        setProvider(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const login = (data) => {
    localStorage.setItem('fixora_token', data.token);
    setToken(data.token);
    setUser(data.user);
    setProvider(data.provider || null);
  };

  const logout = () => {
    localStorage.removeItem('fixora_token');
    setToken(null);
    setUser(null);
    setProvider(null);
  };

  const updateSession = (nextUser, nextProvider) => {
    if (nextUser) setUser(nextUser);
    if (nextProvider !== undefined) setProvider(nextProvider);
  };

  return (
    <AuthContext.Provider value={{ user, provider, token, loading, login, logout, updateSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}