"use client";

import React from "react";
import { Modal } from "./Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "ඔව්, කරන්න",
  cancelLabel = "අවලංගු කරන්න",
  danger = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <div className="flex gap-2.5">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn flex-1 ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="pt-1 text-[0.92rem] leading-relaxed text-muted">{message}</div>
    </Modal>
  );
}
