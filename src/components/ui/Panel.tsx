import type { ReactNode } from "react";

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-[var(--color-surface)] border-l border-[var(--color-border-subtle)] ${className}`}>
      {children}
    </div>
  );
}

export function PanelSection({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`border-b border-[var(--color-border-subtle)] p-4 ${className}`}>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] mb-3">{title}</h3>
      {children}
    </div>
  );
}
