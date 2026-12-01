import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (user: User, token: string) => void;
  logout: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  refreshUser: () => Promise<void>;
  switchRole: (targetRole: 'MERCHANT' | 'BUYER') => Promise<void>;
  ensureMerchant: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('agentic_rail_token'));
  const [loading, setLoading] = useState<boolean>(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const refreshUser = async () => {
    try {
      if (!token) {
        setUser(null);
        return;
      }
      const data = await api.getMe();
      setUser(data.user);
    } catch (err) {
      console.error('Failed to restore session:', err);
      logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, [token]);

  const setSession = (newUser: User, newToken: string) => {
    localStorage.setItem('agentic_rail_token', newToken);
    setToken(newToken);
    setUser(newUser);
    setIsAuthModalOpen(false);
  };

  const logout = () => {
    localStorage.removeItem('agentic_rail_token');
    setToken(null);
    setUser(null);
  };

  const switchRole = async (targetRole: 'MERCHANT' | 'BUYER') => {
    const res = await api.switchRole(targetRole);
    setSession(res.user, res.token);
  };

  const ensureMerchant = async (): Promise<boolean> => {
    if (!token) {
      setIsAuthModalOpen(true);
      return false;
    }
    if (user?.role === 'MERCHANT') {
      return true;
    }
    try {
      const res = await api.switchRole('MERCHANT');
      setSession(res.user, res.token);
      return true;
    } catch (e) {
      console.error('Failed to auto-upgrade to merchant:', e);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        setSession,
        logout,
        isAuthModalOpen,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        refreshUser,
        switchRole,
        ensureMerchant,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
