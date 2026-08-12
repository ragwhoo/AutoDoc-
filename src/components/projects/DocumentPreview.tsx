"use client";
import type { DocumentSchema } from "@/domain/schema";
import { textFontFamily, textStyle } from "@/domain/typography";

export function DocumentPreview({ document }: { document: DocumentSchema }) {
  const { theme } = document;

  // Approximate one A4 page height in mm (minus margins) to cap the preview.
  const PAGE_H_MM = document.page.margins
    ? 297 - document.page.margins.top - document.page.margins.bottom
    : 257;

  // Estimate the rendered height (mm) of a single leaf element.
  const estimateHeight = (el: DocumentSchema["elements"][number]): number => {
    switch (el.type) {
      case "text":
        return (el.style?.fontSize ?? 12) * 1.4;
      case "section":
        return 14 + el.children.reduce((sum, c) => sum + estimateHeight(c), 0);
      case "field":
        return 14;
      case "image":
        return el.style?.height ?? 30;
      case "divider":
        return 6;
      case "bulletList":
        return 14 + el.items.length * 12;
      case "table":
        return 12 + el.rows.length * 14;
      case "pageBreak":
        return PAGE_H_MM;
      default:
        return 12;
    }
  };

  // Collect top-level elements that fit within one page.
  const pageElements: DocumentSchema["elements"] = [];
  let used = 0;
  for (const el of document.elements) {
    if (el.type === "pageBreak") break;
    const h = estimateHeight(el);
    if (used + h > PAGE_H_MM) break;
    used += h;
    pageElements.push(el);
  }

  const renderElement = (el: DocumentSchema["elements"][number], index: number) => {
    if (el.type === "section") {
      return (
        <div key={el.id}>
          <div style={{ fontFamily: theme.headingFont || theme.fontFamily, fontSize: 8, fontWeight: 700, margin: "0 0 2px" }}>
            {el.title}
          </div>
          {el.children.map((c, i) => renderLeaf(c, i))}
        </div>
      );
    }
    return renderLeaf(el as never, index);
  };

  const renderLeaf = (el: DocumentSchema["elements"][number], index: number) => {
    switch (el.type) {
      case "text": {
        const st = textStyle(el, theme);
        return (
          <div
            key={el.id}
            style={{
              fontFamily: textFontFamily(el, theme),
              fontSize: st.fontSize * 0.32,
              fontWeight: st.fontWeight,
              color: st.color,
              lineHeight: 1.3,
              margin: "0 0 2px",
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {el.content}
          </div>
        );
      }
      case "field": {
        const v = el.value ?? el.label;
        return (
          <div key={el.id} style={{ fontSize: 3.5, margin: "0 0 2px", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
            {v}
          </div>
        );
      }
      case "image":
        return (
          <div key={el.id} style={{ width: "100%", height: 6, background: "var(--color-surface-hover)", borderRadius: 2, margin: "0 0 2px" }} />
        );
      case "divider":
        return <div key={el.id} style={{ height: 1, background: "#ccc", margin: "0 0 2px" }} />;
      case "bulletList":
        return (
          <div key={el.id} style={{ fontSize: 3.5, margin: "0 0 2px" }}>
            {el.items.slice(0, 3).map((it, i) => (
              <div key={i} style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                • {it}
              </div>
            ))}
          </div>
        );
      case "table":
        return (
          <div key={el.id} style={{ fontSize: 3.5, margin: "0 0 2px" }}>
            {el.rows.slice(0, 3).map((r, i) => (
              <div key={i}>{r.join(" · ")}</div>
            ))}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="w-full h-full overflow-hidden bg-white"
      style={{
        padding: "4px 5px",
        fontFamily: `${theme.fontFamily}, sans-serif`,
        fontSize: 3.5,
        color: "#111",
      }}
    >
      {pageElements.map((el, i) => renderElement(el, i))}
    </div>
  );
}
