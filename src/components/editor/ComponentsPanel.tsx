import type { DocumentElement, Element } from "@/domain/schema";

export function ComponentsPanel({ onAdd }: { onAdd: (el: DocumentElement) => void }) {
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
    make: () => Omit<Element, "id" | "position">;
  }[] = [
    {
      label: "Heading",
      make: () => ({ type: "text", role: "heading", content: "New Heading", style: { fontSize: 24, fontWeight: 700 } }),
    },
    {
      label: "Subheading",
      make: () => ({ type: "text", role: "subheading", content: "New Subheading", style: { fontSize: 16, fontWeight: 600 } }),
    },
    {
      label: "Body",
      make: () => ({ type: "text", role: "body", content: "Paragraph text", style: { fontSize: 12 } }),
    },
    {
      label: "Field",
      make: () => ({ type: "field", label: "Label", key: "field.key", style: { fontSize: 12 } }),
    },
    {
      label: "Image",
      make: () => ({ type: "image", src: "https://placehold.co/100x100", style: { width: 50, height: 50 } }),
    },
    { label: "Divider", make: () => ({ type: "divider" }) },
    {
      label: "Bullet List",
      make: () => ({
        type: "bulletList",
        items: ["First item", "Second item", "Third item"],
        style: { fontSize: 12 },
      }),
    },
    {
      label: "Table",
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
  return (
    <aside className="w-48 border-r border-neutral-200 bg-white p-3 flex flex-col gap-2 overflow-auto">
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
        Components
      </div>
      {items.map((it) => (
        <button
          key={it.label}
          onClick={() => addLeaf(it.make())}
          className="text-left text-sm px-2 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50"
        >
          {it.label}
        </button>
      ))}
      <button
        onClick={addSection}
        className="text-left text-sm px-2 py-1.5 rounded-md border border-neutral-200 hover:bg-neutral-50"
      >
        Section
      </button>
    </aside>
  );
}
