"use client";

import { useEffect } from "react";

export interface ToastBannerProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function formatFriendlyError(error: string): string {
  const illegalMatch = error.match(/Illegal move '([a-h][1-8])([a-h][1-8])[qrbn]?'/i);
  if (illegalMatch) {
    return `Nước đi ${illegalMatch[1]} → ${illegalMatch[2]} không đúng luật ở thế cờ hiện tại.`;
  }
  if (error.includes("Malformed UCI move")) {
    return "Định dạng nước đi không hợp lệ.";
  }
  if (error.includes("already finished")) {
    return "Ván đấu đã kết thúc. Hãy bấm Ván mới để chơi tiếp.";
  }
  return error;
}

export function ToastBanner({ message, onDismiss, durationMs = 3500 }: ToastBannerProps) {
  useEffect(() => {
    if (!message) {
      return;
    }
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="fixed top-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-rose-500/50 bg-slate-900/95 px-4 py-3 text-sm text-rose-100 shadow-2xl backdrop-blur"
    >
      <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-rose-400" />
      <div className="flex-1">
        <p className="font-semibold text-rose-200">Thông báo</p>
        <p className="mt-0.5 text-xs text-slate-200">{formatFriendlyError(message)}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        ✕
      </button>
    </div>
  );
}
