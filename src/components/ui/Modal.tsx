"use client";
import { useEffect, type ReactNode } from "react";

export function Modal({
  open,
  onClose,
  title,
  children,
  width = "w-96",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className={`relative bg-[var(--color-surface)] rounded-[var(--radius-lg)] shadow-xl p-5 ${width}`}
        role="dialog"
        aria-modal="true"
      >
        <h2 className="text-base font-semibold mb-4 text-[var(--color-text-primary)]">{title}</h2>
        {children}
      </div>
    </div>
  );
}
