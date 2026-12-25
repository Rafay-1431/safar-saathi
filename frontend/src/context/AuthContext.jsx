import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);
const AUTH_KEY = 'safar_saathi_user';
const TOKEN_KEY = 'safar_auth_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  function saveSession(session) {
    localStorage.setItem(TOKEN_KEY, session.token);
    localStorage.setItem(AUTH_KEY, JSON.stringify(session.user));
    setUser(session.user);
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(AUTH_KEY);
    setUser(null);
  }

  useEffect(() => {
    const onUnauthorized = () => clearSession();
    window.addEventListener('safar:unauthorized', onUnauthorized);
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      clearSession();
      setLoading(false);
      return () => window.removeEventListener('safar:unauthorized', onUnauthorized);
    }

    api.get('/auth/me')
      .then(({ data }) => {
        if (active) {
          saveSession({ token, user: data.data });
        }
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener('safar:unauthorized', onUnauthorized);
    };
  }, []);

  async function loginEmail({ name, email, password, createAccount }) {
    const endpoint = createAccount ? '/auth/register' : '/auth/login';
    const response = await api.post(endpoint, createAccount ? { name, email, password } : { email, password });
    saveSession(response.data.data);
  }

  function logout() {
    clearSession();
  }

  const value = useMemo(() => ({ user, loading, loginEmail, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
