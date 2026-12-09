"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchMe, getStoredToken, loginUser, registerUser, setStoredToken } from "@/lib/api/games";
import type { User } from "@/types/game";

export interface UseAuthResult {
  user: User | null;
  isAuthLoading: boolean;
  authError: string | null;
  login: (username: string, password: string) => Promise<boolean>;
  register: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  clearAuthError: () => void;
}

export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();
    if (!token) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setIsAuthLoading(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    fetchMe()
      .then((me) => {
        if (!cancelled) {
          setUser(me);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoredToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsAuthLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const res = await loginUser(username, password);
      setStoredToken(res.access_token);
      setUser(res.user);
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
      return false;
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  const register = useCallback(async (username: string, password: string): Promise<boolean> => {
    setAuthError(null);
    setIsAuthLoading(true);
    try {
      const res = await registerUser(username, password);
      setStoredToken(res.access_token);
      setUser(res.user);
      return true;
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Đăng ký thất bại.");
      return false;
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  return {
    user,
    isAuthLoading,
    authError,
    login,
    register,
    logout,
    clearAuthError,
  };
}
