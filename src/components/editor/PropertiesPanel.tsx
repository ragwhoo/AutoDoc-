import type { Element } from "@/domain/schema";

export function PropertiesPanel({
  element,
  onChange,
  onDelete,
}: {
  element: Element | null;
  onChange: (el: Element) => void;
  onDelete: (id: string) => void;
}) {
  if (!element) {
    return (
      <aside className="w-60 border-l border-neutral-200 bg-white p-3 text-sm text-neutral-400">
        Select an element
      </aside>
    );
  }
  const setContent = (content: string) => onChange({ ...(element as Extract<Element, { type: "heading" }>), content });
  return (
    <aside className="w-60 border-l border-neutral-200 bg-white p-3 flex flex-col gap-3 overflow-auto">
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
        Properties
      </div>
      {element.type === "heading" || element.type === "text" ? (
        <label className="flex flex-col gap-1 text-sm">
          Content
          <textarea
            className="border border-neutral-300 rounded p-1"
            value={element.content}
            onChange={(e) => setContent(e.target.value)}
          />
        </label>
      ) : null}
      {element.type === "field" ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            Label
            <input
              className="border border-neutral-300 rounded p-1"
              value={element.label}
              onChange={(e) => onChange({ ...element, label: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Key
            <input
              className="border border-neutral-300 rounded p-1"
              value={element.key}
              onChange={(e) => onChange({ ...element, key: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Value
            <input
              className="border border-neutral-300 rounded p-1"
              value={element.value ?? ""}
              onChange={(e) => onChange({ ...element, value: e.target.value })}
            />
          </label>
        </>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        X (mm)
        <input
          type="number"
          className="border border-neutral-300 rounded p-1"
          value={element.position.x}
          onChange={(e) =>
            onChange({ ...element, position: { ...element.position, x: Number(e.target.value) } })
          }
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Y (mm)
        <input
          type="number"
          className="border border-neutral-300 rounded p-1"
          value={element.position.y}
          onChange={(e) =>
            onChange({ ...element, position: { ...element.position, y: Number(e.target.value) } })
          }
        />
      </label>
      <button className="text-sm text-red-600 text-left" onClick={() => onDelete(element.id)}>
        Delete
      </button>
    </aside>
  );
}
