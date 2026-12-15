"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/primitives";
import type { User } from "@/types/game";

export interface AuthBarProps {
  user: User | null;
  isAuthLoading: boolean;
  authError: string | null;
  onLogin: (username: string, password: string) => Promise<boolean>;
  onRegister: (username: string, password: string) => Promise<boolean>;
  onLogout: () => void;
  onClearAuthError: () => void;
}

export function AuthBar({
  user,
  isAuthLoading,
  authError,
  onLogin,
  onRegister,
  onLogout,
  onClearAuthError,
}: AuthBarProps) {
  const [mode, setMode] = useState<"login" | "register" | null>(null);
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok =
      mode === "register"
        ? await onRegister(username, password)
        : await onLogin(username, password);
    if (ok) {
      setMode(null);
      setPassword("");
    }
  };

  if (user) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="rounded-lg bg-slate-200 px-2.5 py-1 text-xs text-slate-800 dark:bg-slate-800/90 dark:text-slate-200">
          Xin chào, <strong className="text-sky-700 dark:text-sky-300">{user.username}</strong>
        </span>
        <Button variant="secondary" size="sm" onClick={onLogout}>
          Đăng xuất
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            onClearAuthError();
            setMode(mode === "login" ? null : "login");
          }}
        >
          Đăng nhập
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onClearAuthError();
            setMode(mode === "register" ? null : "register");
          }}
        >
          Đăng ký
        </Button>
      </div>

      {mode && (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white p-2.5 text-xs shadow-lg dark:border-slate-800 dark:bg-slate-900"
        >
          <label htmlFor="auth-username" className="sr-only">
            Tên đăng nhập
          </label>
          <input
            id="auth-username"
            name="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Tên đăng nhập"
            required
            minLength={3}
            className="w-36 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:w-32 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <label htmlFor="auth-password" className="sr-only">
            Mật khẩu
          </label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu (>=6)"
            required
            minLength={6}
            className="w-36 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 sm:w-32 sm:text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <Button type="submit" variant="primary" size="sm" disabled={isAuthLoading}>
            {mode === "register" ? "Tạo tài khoản" : "Vào"}
          </Button>
          {authError && (
            <span role="alert" className="w-full text-rose-600 dark:text-rose-300">
              {authError}
            </span>
          )}
        </form>
      )}
    </div>
  );
}
