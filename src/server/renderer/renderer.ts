import type { DocumentSchema, Element, DocumentElement } from "@/domain/schema";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fontAssetsFor } from "@/lib/fonts";

const MM = 3.7795; // px per mm

const FONT_DIR = join(process.cwd(), "public", "fonts");

export function fontFaceCss(family: string): string {
  const assets = fontAssetsFor(family);
  const blocks: string[] = [];
  for (const a of assets) {
    const file = join(FONT_DIR, a.file);
    if (!existsSync(file)) continue;
    const b64 = readFileSync(file).toString("base64");
    blocks.push(
      `@font-face{font-family:'${a.family}';font-style:${a.style};font-weight:${a.weight};` +
        `src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }
  return blocks.join("\n");
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toPx(mm: number): string {
  return `${(mm * MM).toFixed(2)}px`;
}

type FlowElement = Exclude<Element, { type: "pageBreak" }>;

// Flow typography from an element's style. Position is ignored for flow content.
function flowStyle(el: FlowElement): string {
  const s = el.style ?? {};
  const parts: string[] = [];
  if (s.fontSize) parts.push(`font-size:${s.fontSize}px;`);
  if (s.fontWeight) parts.push(`font-weight:${s.fontWeight};`);
  if (s.fontFamily) parts.push(`font-family:'${esc(s.fontFamily)}',sans-serif;`);
  if (s.color) parts.push(`color:${esc(s.color)};`);
  if (s.align) parts.push(`text-align:${s.align};`);
  if (s.opacity != null) parts.push(`opacity:${s.opacity};`);
  return parts.join("");
}

function renderElement(el: Element): string {
  const style = el.type === "pageBreak" ? "" : flowStyle(el);
  switch (el.type) {
    case "heading":
      return `<h3 data-el="${esc(el.id)}" style="${style}">${esc(el.content)}</h3>`;
    case "text":
      return `<p data-el="${esc(el.id)}" style="${style}">${esc(el.content)}</p>`;
    case "field": {
      const v = el.value !== undefined ? el.value : el.label;
      return `<p data-el="${esc(el.id)}" data-key="${esc(el.key)}" style="${style}">${esc(v)}</p>`;
    }
    case "image":
      return `<img data-el="${esc(el.id)}" src="${esc(el.src)}" alt="${esc(el.alt ?? "")}" style="${style}" />`;
    case "divider":
      return `<hr data-el="${esc(el.id)}" style="${style}border:0;border-top:1px solid #999;margin:2mm 0;" />`;
    case "bulletList": {
      const items = el.items.map((i) => `<li>${esc(i)}</li>`).join("");
      return `<ul data-el="${esc(el.id)}" style="${style};margin:1mm 0;padding-left:6mm;list-style:disc;">${items}</ul>`;
    }
    case "table": {
      const rows = el.rows
        .map(
          (r, ri) =>
            `<tr>${r
              .map(
                (c) =>
                  `<${ri === 0 ? "th" : "td"} style="border:1px solid #999;padding:1.5mm 2mm;text-align:left;vertical-align:top;">${esc(c)}</${
                    ri === 0 ? "th" : "td"
                  }>`
              )
              .join("")}</tr>`
        )
        .join("");
      return `<table data-el="${esc(el.id)}" style="${style};border-collapse:collapse;margin:1mm 0;width:100%;"><thead>${
        el.rows[0] ? `<tr>${el.rows[0].map((c) => `<th style="border:1px solid #999;padding:1.5mm 2mm;text-align:left;background:#f3f3f3;">${esc(c)}</th>`).join("")}</tr>` : ""
      }</thead><tbody>${el.rows.slice(1).map((r) => `<tr>${r.map((c) => `<td style="border:1px solid #999;padding:1.5mm 2mm;text-align:left;vertical-align:top;">${esc(c)}</td>`).join("")}</tr>`).join("")      }</tbody></table>`;
    }
    case "pageBreak":
      return `<div data-el="${esc(el.id)}" style="break-before:page;"></div>`;
  }
}

function collectFontFamilies(doc: DocumentSchema): string[] {
  const found = new Set<string>();
  if (doc.theme.fontFamily) found.add(doc.theme.fontFamily);
  const walk = (els: readonly DocumentElement[]): void => {
    for (const el of els) {
      if (el.type === "section") {
        walk(el.children);
      } else if (el.type !== "pageBreak") {
        const f = el.style?.fontFamily;
        if (f) found.add(f);
      }
    }
  };
  walk(doc.elements);
  return [...found];
}

function renderDocumentElement(el: DocumentElement): string {
  if (el.type === "section") {
    const children = el.children.map(renderElement).join("\n");
    return `<section data-section="${esc(el.id)}"><h2 data-el="${esc(el.id)}-title" style="font-size:16px;font-weight:700;">${esc(el.title)}</h2>\n${children}</section>`;
  }
  return renderElement(el);
}

export function renderHeaderTemplate(doc: DocumentSchema): string {
  const m = doc.page.margins;
  const l = doc.header.logo;
  if (!doc.header.enabled || !l) return '<div style="width:100%"></div>';
  const lx = l.x ?? (l.align === "right" ? 210 - (l.width ?? 30) - m.right : m.left);
  const ly = l.y ?? 2;
  const w = l.width ? `width:${l.width}mm;` : "";
  return `<div style="width:100%;height:${m.top}mm"><img src="${esc(l.src)}" alt="logo" style="position:absolute;left:${lx}mm;top:${ly}mm;height:12mm;width:auto;max-width:60mm;object-fit:contain;${w}" /></div>`;
}

export function renderFooterTemplate(doc: DocumentSchema): string {
  if (!doc.footer.enabled) return '<div style="font-size:8px;width:100%"></div>';
  const num = doc.footer.pageNumbers
    ? '<span class="pageNumber"></span>'
    : "";
  return `<div style="font-size:8px;width:100%;text-align:center;">${num}</div>`;
}

export function renderDocument(doc: DocumentSchema): string {
  const p = doc.page;
  const m = p.margins;
  const elements = doc.elements.map(renderDocumentElement).join("\n");
  const fontCss = collectFontFamilies(doc)
    .map((f) => fontFaceCss(f))
    .filter(Boolean)
    .join("\n");

  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<style>
${fontCss}
@page {
  size: A4 portrait;
  margin: ${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  font-family: '${esc(doc.theme.fontFamily)}', sans-serif;
  color: ${esc(doc.theme.primaryColor)};
  font-size: 12px;
  line-height: 1.5;
}
h1, h2, h3, p, ul, table, hr { margin: 0; }

/* Sections establish semantic structure + spacing, not visual cards. */
section { margin: 0 0 6mm 0; }
section h2 { font-size: 16px; font-weight: 700; margin: 0 0 3mm 0; break-after: avoid; page-break-after: avoid; }

/* Headings stay with following content when avoidable. */
h1, h2, h3 { break-after: avoid; page-break-after: avoid; }

/* Paragraphs behave like real prose with sensible orphan/widow control. */
p { margin: 0 0 3mm 0; orphans: 3; widows: 3; text-align: left; }
h3 { margin: 2mm 0 1mm 0; }

/* Lists flow naturally. */
ul { margin: 1mm 0 3mm 0; padding-left: 6mm; }

/* Divider consumes a little vertical space. */
hr { margin: 2mm 0 2mm 0; }

/* Tables flow, avoid splitting rows, repeat headers across pages. */
table { width: 100%; border-collapse: collapse; margin: 1mm 0 3mm 0; }
thead { display: table-header-group; }
tr { break-inside: avoid; page-break-inside: avoid; }

/* Images flow; keep sizing from style but no arbitrary overlap. */
img { max-width: 100%; height: auto; }
</style>
</head><body>
${elements}
</body></html>`;
}

export function demoDocument(): DocumentSchema {
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Montserrat", primaryColor: "#111111", secondaryColor: "#666666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      {
        id: "title",
        type: "heading",
        content: "Employee Onboarding",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
      },
      {
        id: "welcome",
        type: "text",
        content: "Welcome to the team. This paragraph introduces the onboarding program and what to expect in the coming days.",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 12 },
      },
    ],
  };
}
