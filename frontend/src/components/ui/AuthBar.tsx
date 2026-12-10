"use client";

import { type FormEvent, useState } from "react";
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
      <div className="flex items-center gap-3 text-sm">
        <span className="rounded-md bg-slate-200 px-2.5 py-1 text-slate-800 dark:bg-slate-800/90 dark:text-slate-200">
          Xin chào, <strong className="text-sky-700 dark:text-sky-300">{user.username}</strong>
        </span>
        <button
          type="button"
          onClick={onLogout}
          className="cursor-pointer rounded-md border border-slate-300 px-2.5 py-1 text-xs text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Đăng xuất
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onClearAuthError();
            setMode(mode === "login" ? null : "login");
          }}
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Đăng nhập
        </button>
        <button
          type="button"
          onClick={() => {
            onClearAuthError();
            setMode(mode === "register" ? null : "register");
          }}
          className="cursor-pointer rounded-md bg-slate-200 px-3 py-1.5 text-xs font-medium text-sky-700 transition hover:bg-slate-300 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
        >
          Đăng ký
        </button>
      </div>

      {mode && (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white p-2.5 text-xs shadow-lg dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Tên đăng nhập"
            required
            minLength={3}
            className="w-32 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mật khẩu (>=6)"
            required
            minLength={6}
            className="w-32 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={isAuthLoading}
            className="cursor-pointer rounded bg-sky-600 px-2.5 py-1 font-medium text-white hover:bg-sky-500 disabled:opacity-50"
          >
            {mode === "register" ? "Tạo tài khoản" : "Vào"}
          </button>
          {authError && <span className="w-full text-rose-600 dark:text-rose-300">{authError}</span>}
        </form>
      )}
    </div>
  );
}
