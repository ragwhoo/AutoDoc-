import { useState, type ReactNode } from "react";

export function Tooltip({ children, content, side = "top" }: { children: ReactNode; content: string; side?: "top" | "bottom" | "left" | "right" }) {
  const [open, setOpen] = useState(false);

  const positionClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  return (
    <div className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      {children}
      {open && (
        <div className={`absolute ${positionClasses[side]} z-50 px-2 py-1 text-xs font-medium text-white bg-[var(--color-text-primary)] rounded-[var(--radius-sm)] whitespace-nowrap pointer-events-none transition-opacity`}>
          {content}
        </div>
      )}
    </div>
  );
}
