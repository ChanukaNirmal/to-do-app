"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  eyebrow?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  dismissible?: boolean;
  headerContent?: React.ReactNode;
  bodyClassName?: string;
}

const SIZE_CLASS = {
  sm: "sm:max-w-[420px]",
  md: "sm:max-w-[540px]",
  lg: "sm:max-w-[680px]",
  xl: "sm:max-w-[840px]",
} as const;

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  size = "md",
  dismissible = true,
  headerContent,
  bodyClassName = "",
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissible) onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement;
      if (active && panel.contains(active)) return;
      panel.focus({ preventScroll: true });
    }, 40);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(focusTimer);
    };
  }, [open, dismissible]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className="modal-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(10,20,17,0.52)] p-0 backdrop-blur-[3px] sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={`modal-panel relative flex max-h-[93dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-line bg-surface text-ink shadow-[0_30px_80px_-20px_rgba(8,24,19,0.45)] outline-none sm:max-h-[88dvh] sm:rounded-[28px] ${SIZE_CLASS[size]}`}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        {headerContent ? (
          headerContent
        ) : title ? (
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              {eyebrow ? (
                <div className="mb-1 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-brand">
                  {eyebrow}
                </div>
              ) : null}
              <h2 className="font-display text-[1.3rem] font-extrabold leading-snug tracking-[-0.01em] text-ink sm:text-[1.45rem]">
                {title}
              </h2>
            </div>
            {dismissible ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="වසන්න"
                className="icon-btn -mr-1 -mt-1 shrink-0"
              >
                <X size={19} />
              </button>
            ) : null}
          </div>
        ) : null}
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6 sm:pb-6 ${bodyClassName}`}>
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t border-line bg-surface-2/70 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
