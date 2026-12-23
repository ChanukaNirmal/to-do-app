"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AlertCircle, BellRing, CheckCircle2, Info, Sparkles } from "lucide-react";

export type ToastKind = "success" | "info" | "error" | "reminder" | "celebrate";

export interface ToastOptions {
  kind?: ToastKind;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  toast: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS = {
  success: CheckCircle2,
  info: Info,
  error: AlertCircle,
  reminder: BellRing,
  celebrate: Sparkles,
} as const;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [mounted, setMounted] = useState(false);
  const nextId = useRef(1);
  const timers = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    setMounted(true);
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current.clear();
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const toast = useCallback(
    (message: string, options: ToastOptions = {}) => {
      const id = nextId.current++;
      const item: ToastItem = {
        id,
        message,
        kind: options.kind ?? "success",
        actionLabel: options.actionLabel,
        onAction: options.onAction,
      };
      setToasts((prev) => [...prev.slice(-2), item]);
      const timer = window.setTimeout(
        () => dismiss(id),
        options.duration ?? (item.kind === "reminder" ? 9000 : item.kind === "error" ? 6500 : 4200),
      );
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div className="pointer-events-none fixed inset-x-0 bottom-[calc(88px+env(safe-area-inset-bottom))] z-[130] flex flex-col items-center gap-2 px-3 lg:bottom-6">
              {toasts.map((t) => {
                const Icon = ICONS[t.kind];
                return (
                  <div
                    key={t.id}
                    role="status"
                    className="toast pointer-events-auto flex w-full max-w-[440px] items-start gap-3 rounded-2xl px-4 py-3 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.45)]"
                  >
                    <span className={`mt-0.5 shrink-0 ${t.kind === "celebrate" ? "text-[var(--accent)]" : ""}`}>
                      <Icon size={19} strokeWidth={2.3} />
                    </span>
                    <p className="min-w-0 flex-1 text-[0.88rem] font-semibold leading-relaxed">{t.message}</p>
                    {t.actionLabel && t.onAction ? (
                      <button
                        type="button"
                        onClick={() => {
                          t.onAction?.();
                          dismiss(t.id);
                        }}
                        className="shrink-0 self-center rounded-full bg-white/15 px-3 py-1.5 text-[0.75rem] font-bold text-white transition hover:bg-white/25"
                      >
                        {t.actionLabel}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      aria-label="වසන්න"
                      onClick={() => dismiss(t.id)}
                      className="-mr-1 shrink-0 self-start rounded-full p-1 text-current opacity-55 transition hover:opacity-100"
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                        <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
