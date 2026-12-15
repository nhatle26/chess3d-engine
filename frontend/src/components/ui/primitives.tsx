import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-sky-600 text-white shadow-sm transition-colors hover:bg-sky-700 disabled:bg-sky-800/60 disabled:text-slate-200/80",
  secondary:
    "border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200 disabled:bg-slate-200/70 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:disabled:bg-slate-800/50 dark:disabled:text-slate-400",
  ghost:
    "text-slate-700 hover:bg-slate-200/70 disabled:text-slate-400 dark:text-slate-200 dark:hover:bg-slate-800 dark:disabled:text-slate-500",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1 text-xs",
  md: "px-3.5 py-2 text-sm",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`cursor-pointer rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel,
  className = "",
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex rounded-lg border border-slate-300 bg-slate-100 p-1 dark:border-slate-700/50 dark:bg-slate-800/90 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`flex-1 cursor-pointer rounded-md px-3 py-1 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed ${
              active
                ? "bg-blue-600 font-semibold text-white shadow-sm disabled:bg-blue-600/60 disabled:text-slate-100/90"
                : "font-medium text-slate-600 hover:text-slate-950 disabled:text-slate-400 dark:text-slate-400 dark:hover:text-white dark:disabled:text-slate-500"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900/90 ${className}`}
    >
      {children}
    </div>
  );
}

export type BadgeTone = "neutral" | "sky" | "success" | "warning" | "error";

const BADGE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
  sky: "border border-sky-200 bg-sky-100 text-sky-900 dark:border-sky-700/60 dark:bg-sky-900/70 dark:text-sky-100",
  success: "border border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-900/60 dark:text-emerald-100",
  warning:
    "border border-amber-200 bg-amber-100/80 font-semibold text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200",
  error: "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200",
};

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
