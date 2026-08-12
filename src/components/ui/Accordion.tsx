import { useRef, useState, type ReactNode } from "react";
import { slideDown, slideUp } from "@/lib/animation";

interface AccordionItem {
  id: string;
  title: string;
  icon?: ReactNode;
}

export function Accordion({
  items,
  children,
  defaultOpen,
}: {
  items: AccordionItem[];
  children: (id: string) => ReactNode;
  defaultOpen?: string;
}) {
  const [open, setOpen] = useState<string | null>(defaultOpen ?? items[0]?.id ?? null);
  const contentRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const toggle = (id: string, isOpen: boolean) => {
    if (isOpen) {
      setOpen(null);
      const el = contentRefs.current[id];
      if (el) slideUp(el);
    } else {
      setOpen(id);
      requestAnimationFrame(() => {
        const el = contentRefs.current[id];
        if (el) slideDown(el);
      });
    }
  };

  return (
    <div className="flex flex-col">
      {items.map((item) => {
        const isOpen = open === item.id;
        return (
          <div key={item.id} className="border-b border-[var(--color-border-subtle)]">
            <button
              onClick={() => toggle(item.id, isOpen)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-hover)] transition-colors"
              aria-expanded={isOpen}
            >
              <span className="flex items-center gap-2">
                {item.icon}
                {item.title}
              </span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={`text-[var(--color-text-muted)] transition-transform ${isOpen ? "rotate-180" : ""}`}
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <div ref={(el) => { contentRefs.current[item.id] = el; }}>
              {isOpen && <div className="px-4 pb-4">{children(item.id)}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
