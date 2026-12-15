"use client";

import { useEffect } from "react";

export type ToastTone = "error" | "info" | "success";

export interface ToastBannerProps {
  message: string | null;
  tone?: ToastTone;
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

const TONE_STYLES: Record<
  ToastTone,
  { border: string; dot: string; titleColor: string; title: string }
> = {
  error: {
    border: "border-rose-500/60",
    dot: "bg-rose-500",
    titleColor: "text-rose-600 dark:text-rose-300",
    title: "Lỗi",
  },
  info: {
    border: "border-sky-500/60",
    dot: "bg-sky-500",
    titleColor: "text-sky-600 dark:text-sky-300",
    title: "Thông báo",
  },
  success: {
    border: "border-emerald-500/60",
    dot: "bg-emerald-500",
    titleColor: "text-emerald-600 dark:text-emerald-300",
    title: "Thành công",
  },
};

export function ToastBanner({
  message,
  tone = "error",
  onDismiss,
  durationMs = 3500,
}: ToastBannerProps) {
  useEffect(() => {
    if (!message || tone === "error") {
      return;
    }
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, tone, durationMs, onDismiss]);

  if (!message) {
    return null;
  }

  const style = TONE_STYLES[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`fixed top-4 right-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border bg-white/95 px-4 py-3 text-sm text-slate-900 shadow-2xl backdrop-blur dark:bg-slate-900/95 dark:text-slate-100 ${style.border}`}
    >
      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
      <div className="flex-1">
        <p className={`font-semibold ${style.titleColor}`}>{style.title}</p>
        <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
          {tone === "error" ? formatFriendlyError(message) : message}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Đóng thông báo"
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        ✕
      </button>
    </div>
  );
}
