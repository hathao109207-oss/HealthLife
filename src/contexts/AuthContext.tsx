import React, { createContext, useContext, useEffect, useState } from 'react';

import {
  AuthUser,
  getCurrentSession,
  googleAuthUser,
  loginLocalUser,
  logoutLocalUser,
  registerLocalUser,
  resetLocalPassword,
} from '@/services/authStorage';
import {
  ensureDailyResetForUser,
  getTodayISODate,
} from '@/services/dailyReset';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  registeredCount: number;
  lastEmail: string;
  activeDate: string;
  wasResetToday: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  loginWithGoogle: (payload: {
    idToken?: string;
    accessToken?: string;
    email?: string;
    name?: string;
    googleId?: string;
  }) => Promise<void>;
  resetPassword: (email: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [registeredCount, setRegisteredCount] = useState(0);
  const [lastEmail, setLastEmail] = useState('');
  const [activeDate, setActiveDate] = useState(getTodayISODate());
  const [wasResetToday, setWasResetToday] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const session = await getCurrentSession();
        const today = getTodayISODate();
        setActiveDate(today);
        if (session.user) {
          const resetRes = await ensureDailyResetForUser(session.user.id, today);
          setWasResetToday(resetRes.resetPerformed);
        }
        setUser(session.user);
        setRegisteredCount(session.registeredCount);
        setLastEmail(session.lastEmail);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const loggedIn = await loginLocalUser({ email, password });
    const today = getTodayISODate();
    const resetRes = await ensureDailyResetForUser(loggedIn.id, today);
    setActiveDate(today);
    setWasResetToday(resetRes.resetPerformed);
    setUser(loggedIn);
    setLastEmail(loggedIn.email);
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    phone?: string
  ) => {
    const created = await registerLocalUser({ name, email, phone, password });
    const today = getTodayISODate();
    const resetRes = await ensureDailyResetForUser(created.id, today);
    setActiveDate(today);
    setWasResetToday(resetRes.resetPerformed);
    setUser(created);
    setRegisteredCount((c) => c + 1);
    setLastEmail(created.email);
  };

  const loginWithGoogle = async (payload: {
    idToken?: string;
    accessToken?: string;
    email?: string;
    name?: string;
    googleId?: string;
  }) => {
    const googleUser = await googleAuthUser(payload);
    const today = getTodayISODate();
    const resetRes = await ensureDailyResetForUser(googleUser.id, today);
    setActiveDate(today);
    setWasResetToday(resetRes.resetPerformed);
    setUser(googleUser);
    setLastEmail(googleUser.email);
  };

  const logout = async () => {
    await logoutLocalUser(user?.name);
    setUser(null);
  };

  const resetPassword = async (email: string, newPassword: string) => {
    await resetLocalPassword({ email, newPassword });
    setLastEmail(email.trim().toLowerCase());
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        registeredCount,
        lastEmail,
        activeDate,
        wasResetToday,
        login,
        register,
        loginWithGoogle,
        resetPassword,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider.');
  }
  return ctx;
}
