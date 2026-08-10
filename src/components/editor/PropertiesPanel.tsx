import type { DocumentElement, Element, HeaderConfig } from "@/domain/schema";

export function PropertiesPanel({
  element,
  onChange,
  onDelete,
  margins,
  onMarginsChange,
  header,
  onHeaderChange,
  themeFont,
  onThemeFontChange,
}: {
  element: DocumentElement | null;
  onChange: (el: DocumentElement) => void;
  onDelete: (id: string) => void;
  margins: { top: number; right: number; bottom: number; left: number };
  onMarginsChange: (m: { top: number; right: number; bottom: number; left: number }) => void;
  header: HeaderConfig;
  onHeaderChange: (h: HeaderConfig) => void;
  themeFont: string;
  onThemeFontChange: (family: string) => void;
}) {
  const setMargin = (key: "top" | "right" | "bottom" | "left", v: number) =>
    onMarginsChange({ ...margins, [key]: v });
  const marginFields: Array<["top" | "right" | "bottom" | "left", string]> = [
    ["top", "Top (mm)"],
    ["right", "Right (mm)"],
    ["bottom", "Bottom (mm)"],
    ["left", "Left (mm)"],
  ];
  const onLogoFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () =>
      onHeaderChange({ ...header, logo: { src: String(reader.result), align: header.logo?.align ?? "left" } });
    reader.readAsDataURL(file);
  };
  const setLogoAlign = (align: "left" | "right") =>
    onHeaderChange({
      ...header,
      logo: header.logo ? { ...header.logo, align } : { src: "", align },
    });
  const isLeaf = (el: DocumentElement): el is Element => el.type !== "section";
  const setContent = (content: string) => onChange({ ...(element as Extract<Element, { type: "heading" }>), content });
  return (
    <aside className="w-60 border-l border-neutral-200 bg-white p-3 flex flex-col gap-3 overflow-auto">
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide">
        Page
      </div>
      {marginFields.map(([key, label]) => (
        <label key={key} className="flex flex-col gap-1 text-sm">
          {label}
          <input
            type="number"
            min={0}
            className="border border-neutral-300 rounded p-1"
            value={margins[key]}
            onChange={(e) => setMargin(key, Number(e.target.value))}
          />
        </label>
      ))}
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide pt-1 border-t border-neutral-200">
        Header / Logo
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={header.enabled}
          onChange={(e) => onHeaderChange({ ...header, enabled: e.target.checked })}
        />
        Show header
      </label>
      {header.enabled ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            Logo
            <input
              type="file"
              accept="image/*"
              className="text-xs"
              onChange={(e) => onLogoFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <div className="flex items-center gap-2 text-sm">
            <span>Align:</span>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name="logo-align"
                checked={header.logo?.align === "left"}
                onChange={() => setLogoAlign("left")}
              />
              Left
            </label>
            <label className="flex items-center gap-1">
              <input
                type="radio"
                name="logo-align"
                checked={header.logo?.align === "right"}
                onChange={() => setLogoAlign("right")}
              />
              Right
            </label>
          </div>
          {header.logo?.src ? (
            <button
              className="text-sm text-red-600 text-left"
              onClick={() => onHeaderChange({ ...header, logo: null })}
            >
              Remove logo
            </button>
          ) : null}
        </>
      ) : null}
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide pt-1 border-t border-neutral-200">
        Theme
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Font
        <select
          className="border border-neutral-300 rounded p-1"
          value={themeFont}
          onChange={(e) => onThemeFontChange(e.target.value)}
        >
          <option value="Anton">Anton</option>
          <option value="Montserrat">Montserrat</option>
          <option value="Inter">Inter</option>
          <option value="Arial">Arial</option>
        </select>
      </label>
      {element ? (
        <>
          <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide pt-1 border-t border-neutral-200">
            Properties
          </div>
      {element.type === "section" ? (
        <label className="flex flex-col gap-1 text-sm">
          Title
          <input
            className="border border-neutral-300 rounded p-1"
            value={element.title}
            onChange={(e) => onChange({ ...element, title: e.target.value })}
          />
        </label>
      ) : null}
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
      {element.type === "bulletList" ? (
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-neutral-500">Items</span>
          {element.items.map((item, i) => (
            <div key={i} className="flex gap-1">
              <input
                className="border border-neutral-300 rounded p-1 flex-1"
                value={item}
                onChange={(e) =>
                  onChange({
                    ...element,
                    items: element.items.map((it, idx) => (idx === i ? e.target.value : it)),
                  })
                }
              />
              <button
                className="text-red-600"
                onClick={() =>
                  onChange({ ...element, items: element.items.filter((_, idx) => idx !== i) })
                }
              >
                ×
              </button>
            </div>
          ))}
          <button
            className="text-neutral-600 text-left"
            onClick={() => onChange({ ...element, items: [...element.items, ""] })}
          >
            + Add item
          </button>
        </div>
      ) : null}
      {element.type === "table" ? (
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-neutral-500">Rows (comma-separated cells)</span>
          {element.rows.map((row, ri) => (
            <div key={ri} className="flex gap-1">
              <input
                className="border border-neutral-300 rounded p-1 flex-1"
                defaultValue={row.join(", ")}
                onBlur={(e) =>
                  onChange({
                    ...element,
                    rows: element.rows.map((r, idx) =>
                      idx === ri ? e.target.value.split(",").map((c) => c.trim()) : r
                    ),
                  })
                }
              />
              <button
                className="text-red-600"
                onClick={() =>
                  onChange({ ...element, rows: element.rows.filter((_, idx) => idx !== ri) })
                }
              >
                ×
              </button>
            </div>
          ))}
          <button
            className="text-neutral-600 text-left"
            onClick={() => onChange({ ...element, rows: [...element.rows, [""]] })}
          >
            + Add row
          </button>
        </div>
      ) : null}
      {element.type !== "section" && element.type !== "pageBreak" ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            X (mm)
            <input
              type="number"
              className="border border-neutral-300 rounded p-1"
              value={element.position?.x ?? 0}
              onChange={(e) =>
                onChange({
                  ...element,
                  position: { ...(element.position ?? { x: 0, y: 0, unit: "mm" as const }), x: Number(e.target.value) },
                })
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Y (mm)
            <input
              type="number"
              className="border border-neutral-300 rounded p-1"
              value={element.position?.y ?? 0}
              onChange={(e) =>
                onChange({
                  ...element,
                  position: { ...(element.position ?? { x: 0, y: 0, unit: "mm" as const }), y: Number(e.target.value) },
                })
              }
            />
          </label>
        </>
      ) : null}
      <button className="text-sm text-red-600 text-left" onClick={() => onDelete(element.id)}>
        Delete
      </button>
        </>
      ) : null}
    </aside>
  );
}
