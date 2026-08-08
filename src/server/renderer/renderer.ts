import type { DocumentSchema, Element } from "@/domain/schema";

const MM = 3.7795; // px per mm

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

function positionStyle(pos: { x: number; y: number; unit: string }): string {
  return `position:absolute;left:${toPx(pos.x)};top:${toPx(pos.y)};`;
}

function styleOf(el: Element): string {
  const s = el.style ?? {};
  const parts: string[] = [];
  if (s.fontSize) parts.push(`font-size:${s.fontSize}px;`);
  if (s.fontWeight) parts.push(`font-weight:${s.fontWeight};`);
  if (s.fontFamily) parts.push(`font-family:'${esc(s.fontFamily)}',sans-serif;`);
  if (s.color) parts.push(`color:${esc(s.color)};`);
  if (s.align) parts.push(`text-align:${s.align};`);
  if (s.width) parts.push(`width:${toPx(s.width)};`);
  if (s.height) parts.push(`height:${toPx(s.height)};`);
  if (s.opacity != null) parts.push(`opacity:${s.opacity};`);
  return parts.join("");
}

function renderElement(el: Element): string {
  const pos = positionStyle(el.position);
  const style = styleOf(el);
  switch (el.type) {
    case "heading":
      return `<div data-el="${esc(el.id)}" style="${pos}${style}">${esc(el.content)}</div>`;
    case "text":
      return `<div data-el="${esc(el.id)}" style="${pos}${style}">${esc(el.content)}</div>`;
    case "field": {
      const v = el.value !== undefined ? el.value : el.label;
      return `<div data-el="${esc(el.id)}" data-key="${esc(el.key)}" style="${pos}${style}">${esc(v)}</div>`;
    }
    case "image":
      return `<img data-el="${esc(el.id)}" src="${esc(el.src)}" alt="${esc(el.alt ?? "")}" style="${pos}${style}" />`;
    case "divider":
      return `<hr data-el="${esc(el.id)}" style="${pos}${style}border:0;border-top:1px solid #999;" />`;
  }
}

export function renderDocument(doc: DocumentSchema): string {
  const p = doc.page;
  const m = p.margins;
  const marginCss = `${toPx(m.top)} ${toPx(m.right)} ${toPx(m.bottom)} ${toPx(m.left)}`;
  const elements = doc.elements.map(renderElement).join("\n");
  const header = doc.header.enabled
    ? `<div class="page-header"></div>`
    : "";
  const footer = doc.footer.enabled
    ? `<div class="page-footer"><span class="page-count"></span></div>`
    : "";

  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: '${esc(doc.theme.fontFamily)}', sans-serif; color: ${esc(doc.theme.primaryColor)}; }
.document-page {
  width: 210mm; min-height: 297mm; position: relative;
  padding: ${marginCss};
  background: white;
}
.page-header { position: fixed; top: 0; left: 0; right: 0; height: 20mm; }
.page-footer { position: fixed; bottom: 0; left: 0; right: 0; height: 20mm; text-align: center; }
.page-footer .page-count::after { content: counter(page); }
</style>
</head><body>
<div class="document-page">
${header}
${elements}
${footer}
</div>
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
    theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      {
        id: "title",
        type: "heading",
        content: "Employee Onboarding",
        position: { x: 20, y: 30, unit: "mm" },
        style: { fontSize: 24, fontWeight: 700 },
      },
      {
        id: "name",
        type: "field",
        label: "Employee Name",
        key: "employee.name",
        value: "John Doe",
        position: { x: 20, y: 60, unit: "mm" },
        style: { fontSize: 12 },
      },
      {
        id: "welcome",
        type: "text",
        content: "Welcome to the team.",
        position: { x: 20, y: 90, unit: "mm" },
        style: { fontSize: 12 },
      },
    ],
  };
}
