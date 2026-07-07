import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (localStorage.getItem('agentiq_token')) {
      authAPI.me()
        .then(r => { setUser(r.data.user); setCompany(r.data.company); })
        .catch(() => localStorage.removeItem('agentiq_token'))
        .finally(() => setLoading(false));
    } else setLoading(false);
  }, []);

  const login = async (email, password) => {
    const r = await authAPI.login(email, password);
    localStorage.setItem('agentiq_token', r.data.token);
    setUser(r.data.user); setCompany(r.data.company);
    return r.data;
  };

  const logout = () => {
    localStorage.removeItem('agentiq_token');
    setUser(null); setCompany(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, company, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
};
