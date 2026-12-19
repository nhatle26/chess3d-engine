/*
From Uiverse.io by Smit-Prajapati - https://uiverse.io/Smit-Prajapati/swift-liger-76
MIT License, Copyright (c) Smit-Prajapati (Smit Prajapati)
*/

"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/primitives";
import styles from "@/components/ui/SignInForm.module.css";
import type { User } from "@/types/game";

export interface AuthBarProps {
  user: User | null;
  isAuthLoading: boolean;
  authError: string | null;
  onLogin: (username: string, password: string) => Promise<boolean>;
  onRegister: (username: string, password: string) => Promise<boolean>;
  onLogout: () => void;
  onClearAuthError: () => void;
  onClose?: () => void;
}

export function AuthBar({
  user,
  isAuthLoading,
  authError,
  onLogin,
  onRegister,
  onLogout,
  onClearAuthError,
  onClose,
}: AuthBarProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setNotice(null);
    onClearAuthError();
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNotice(null);
    const trimmedUsername = username.trim();
    const ok =
      mode === "register"
        ? await onRegister(trimmedUsername, password)
        : await onLogin(trimmedUsername, password);
    if (ok) {
      setPassword("");
    }
  };

  if (user) {
    return (
      <div className="relative rounded-3xl border border-slate-300/80 bg-white/95 p-5 shadow-2xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
            Tài khoản
          </h2>
          {onClose && (
            <button
              type="button"
              aria-label="Đóng"
              onClick={onClose}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-300 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              ✕
            </button>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950/70">
          <span className="text-xs text-slate-700 dark:text-slate-200">
            Xin chào, <strong className="text-sky-700 dark:text-sky-300">{user.username}</strong>
          </span>
          <Button variant="secondary" size="sm" onClick={onLogout}>
            Đăng xuất
          </Button>
        </div>
      </div>
    );
  }

  const isRegister = mode === "register";

  return (
    <div className={styles.container}>
      {onClose && (
        <button
          type="button"
          aria-label="Đóng"
          onClick={onClose}
          className={styles.closeButton}
        >
          ✕
        </button>
      )}
      <div className={styles.heading}>{isRegister ? "Đăng ký" : "Đăng nhập"}</div>
      <p className={styles.subtitle}>Lưu lịch sử ván đấu &amp; thống kê Elo</p>

      <div className={styles.modeSwitch} role="tablist" aria-label="Chế độ tài khoản">
        <button
          type="button"
          role="tab"
          aria-selected={!isRegister}
          onClick={() => switchMode("login")}
          className={`${styles.modeButton} ${!isRegister ? styles.modeButtonActive : ""}`}
        >
          Đăng nhập
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isRegister}
          onClick={() => switchMode("register")}
          className={`${styles.modeButton} ${isRegister ? styles.modeButtonActive : ""}`}
        >
          Đăng ký
        </button>
      </div>

      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className={styles.form}
      >
        <label htmlFor="auth-username" className="sr-only">
          Tên đăng nhập
        </label>
        <input
          id="auth-username"
          name="username"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Tên đăng nhập (>=3 ký tự)"
          className={styles.input}
        />

        <label htmlFor="auth-password" className="sr-only">
          Mật khẩu
        </label>
        <input
          id="auth-password"
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mật khẩu (>=6 ký tự)"
          className={styles.input}
        />

        <span className={styles.forgotPassword}>
          <button
            type="button"
            onClick={() =>
              setNotice("Tính năng khôi phục mật khẩu hiện chưa được hỗ trợ trên máy chủ.")
            }
            className={styles.forgotPasswordButton}
          >
            Quên mật khẩu?
          </button>
        </span>

        {authError && (
          <p role="alert" className={styles.errorText}>
            {authError}
          </p>
        )}

        {notice && (
          <p role="status" className={styles.infoText}>
            {notice}
          </p>
        )}

        <button type="submit" disabled={isAuthLoading} className={styles.loginButton}>
          {isAuthLoading
            ? "Đang xử lý..."
            : isRegister
              ? "Tạo tài khoản"
              : "Đăng nhập"}
        </button>
      </form>

      <div className={styles.socialAccountContainer}>
        <span className={styles.title}>Hoặc đăng nhập với</span>
        <div className={styles.socialAccounts}>
          <button
            type="button"
            aria-label="Đăng nhập với Google"
            onClick={() => setNotice("Đăng nhập Google chưa được kích hoạt.")}
            className={styles.socialButton}
          >
            <svg
              className={styles.svg}
              xmlns="http://www.w3.org/2000/svg"
              height="1em"
              viewBox="0 0 488 512"
              aria-hidden="true"
            >
              <path d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Đăng nhập với Apple"
            onClick={() => setNotice("Đăng nhập Apple chưa được kích hoạt.")}
            className={styles.socialButton}
          >
            <svg
              className={styles.svg}
              xmlns="http://www.w3.org/2000/svg"
              height="1em"
              viewBox="0 0 384 512"
              aria-hidden="true"
            >
              <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Đăng nhập với X"
            onClick={() => setNotice("Đăng nhập X chưa được kích hoạt.")}
            className={styles.socialButton}
          >
            <svg
              className={styles.svg}
              xmlns="http://www.w3.org/2000/svg"
              height="1em"
              viewBox="0 0 512 512"
              aria-hidden="true"
            >
              <path d="M389.2 48h70.6L305.6 224.2 487 464H345L233.7 318.6 106.5 464H35.8L200.7 275.5 26.8 48H172.4L272.9 180.9 389.2 48zM364.4 421.8h39.1L151.1 88h-42L364.4 421.8z" />
            </svg>
          </button>
        </div>
      </div>

      <span className={styles.agreement}>
        <button
          type="button"
          onClick={() =>
            setNotice("Tài khoản chỉ dùng để lưu lịch sử ván đấu và thống kê Elo cá nhân.")
          }
          className={styles.agreementButton}
        >
          Điều khoản sử dụng tài khoản
        </button>
      </span>
    </div>
  );
}
