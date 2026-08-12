import { useState } from "react";
import type { DocumentElement, Element } from "@/domain/schema";
import { Input } from "@/components/ui/Input";

export function ComponentsPanel({ onAdd }: { onAdd: (el: DocumentElement) => void }) {
  const [search, setSearch] = useState("");

  const addLeaf = (partial: Omit<Element, "id" | "position">) =>
    onAdd({ ...partial, id: crypto.randomUUID(), position: { x: 20, y: 60, unit: "mm" } } as Element);
  const addSection = () =>
    onAdd({
      type: "section",
      id: crypto.randomUUID(),
      title: "New Section",
      children: [],
    });

  const items: {
    label: string;
    group: "text" | "media" | "structure";
    make: () => Omit<Element, "id" | "position">;
  }[] = [
    {
      label: "Heading",
      group: "text",
      make: () => ({ type: "text", role: "heading", content: "New Heading" }),
    },
    {
      label: "Subheading",
      group: "text",
      make: () => ({ type: "text", role: "subheading", content: "New Subheading" }),
    },
    {
      label: "Body",
      group: "text",
      make: () => ({ type: "text", role: "body", content: "Paragraph text" }),
    },
    {
      label: "Field",
      group: "text",
      make: () => ({ type: "field", label: "Label", key: "field.key", style: { fontSize: 12 } }),
    },
    {
      label: "Image",
      group: "media",
      make: () => ({ type: "image", src: "https://placehold.co/100x100", style: { width: 50, height: 50 } }),
    },
    { label: "Divider", group: "structure", make: () => ({ type: "divider" }) },
    {
      label: "Bullet List",
      group: "structure",
      make: () => ({
        type: "bulletList",
        items: ["First item", "Second item", "Third item"],
        style: { fontSize: 12 },
      }),
    },
    {
      label: "Table",
      group: "structure",
      make: () => ({
        type: "table",
        rows: [
          ["Column A", "Column B"],
          ["Value 1", "Value 2"],
        ],
        style: { fontSize: 12 },
      }),
    },
  ];

  const filtered = items.filter((it) => it.label.toLowerCase().includes(search.toLowerCase()));
  const groups = ["text", "media", "structure"] as const;

  return (
    <aside className="w-56 bg-[var(--color-surface)] border-r border-[var(--color-border-subtle)] flex flex-col overflow-hidden">
      <div className="p-3 border-b border-[var(--color-border-subtle)]">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] mb-2">Insert</h2>
        <Input
          placeholder="Search components…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="flex-1 overflow-auto p-3">
        {groups.map((group) => {
          const groupItems = filtered.filter((it) => it.group === group);
          if (groupItems.length === 0) return null;
          return (
            <div key={group} className="mb-4">
              <h3 className="text-xs font-medium text-[var(--color-text-muted)] mb-2 capitalize">{group}</h3>
              <div className="space-y-1">
                {groupItems.map((it) => (
                  <button
                    key={it.label}
                    onClick={() => addLeaf(it.make())}
                    className="w-full text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border)] transition-all"
                  >
                    {it.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <button
          onClick={addSection}
          className="w-full text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-all mt-2"
        >
          Section
        </button>
      </div>
    </aside>
  );
}
