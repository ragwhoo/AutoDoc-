import { useState, type ReactNode } from "react";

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

  return (
    <div className="flex flex-col">
      {items.map((item) => {
        const isOpen = open === item.id;
        return (
          <div key={item.id} className="border-b border-[var(--color-border-subtle)]">
            <button
              onClick={() => setOpen(isOpen ? null : item.id)}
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
            {isOpen && <div className="px-4 pb-4">{children(item.id)}</div>}
          </div>
        );
      })}
    </div>
  );
}
