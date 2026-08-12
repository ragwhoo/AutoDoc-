import { useRef, useState, type ReactNode } from "react";

export function Tooltip({
  children,
  content,
  side = "top",
}: {
  children: ReactNode;
  content: string;
  side?: "top" | "bottom" | "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(side);

  const show = () => {
    setOpen(true);
    requestAnimationFrame(() => {
      const tip = tipRef.current;
      const wrap = wrapRef.current;
      if (!tip || !wrap) return;
      const r = wrap.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const vw = window.innerWidth;
      // If tooltip extends past the right edge, flip to left-anchored
      if (r.left + t.width > vw - 8) {
        setPos("left");
      } else {
        setPos(side);
      }
    });
  };

  const base =
    "absolute z-50 px-2 py-1 text-xs font-medium text-white bg-[var(--color-text-primary)] rounded-[var(--radius-sm)] whitespace-nowrap pointer-events-none transition-opacity";

  const anchor = (): string => {
    switch (pos) {
      case "top":
        return "bottom-full left-auto right-0 mb-2";
      case "bottom":
        return "top-full left-auto right-0 mt-2";
      case "left":
        return "right-full top-1/2 -translate-y-1/2 mr-2";
      case "right":
        return "left-full top-1/2 -translate-y-1/2 ml-2";
    }
  };

  return (
    <div
      ref={wrapRef}
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open && (
        <div ref={tipRef} className={`${base} ${anchor()}`}>
          {content}
        </div>
      )}
    </div>
  );
}
