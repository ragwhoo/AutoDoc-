import { chromium } from "@playwright/test";
import { renderDocument } from "../src/server/renderer/renderer";

async function renderAndMeasure(html: string) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const boxes = await page.evaluate(() => {
      const out: { id: string; top: number; bottom: number; left: number; right: number }[] = [];
      document.querySelectorAll("[data-el]").forEach((n) => {
        const r = n.getBoundingClientRect();
        out.push({
          id: (n as HTMLElement).dataset.el ?? "?",
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
        });
      });
      return { boxes: out, bodyHeight: document.body.scrollHeight };
    });
    return boxes;
  } finally {
    await browser.close();
  }
}

function assertNoOverlap(
  boxes: { id: string; top: number; bottom: number; left: number; right: number }[]
) {
  // Sort by vertical order; each element must start at/after the previous one ends.
  for (let i = 0; i < boxes.length - 1; i++) {
    const a = boxes[i];
    const b = boxes[i + 1];
    if (b.top < a.bottom - 0.5) {
      throw new Error(`Overlap: "${a.id}" (bottom ${a.bottom}) overlaps "${b.id}" (top ${b.top})`);
    }
  }
}

const base = {
  version: 1,
  page: {
    size: "A4" as const,
    orientation: "portrait" as const,
    margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" as const },
  },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
};

function sec(id: string, title: string, children: unknown[]) {
  return { id, type: "section" as const, title, children };
}
function text(id: string, content: string) {
  return { id, type: "text" as const, content, position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 12 } };
}
function heading(id: string, content: string) {
  return { id, type: "text" as const, role: "heading" as const, content, position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 16, fontWeight: 700 } };
}
function bulletList(id: string, items: string[]) {
  return { id, type: "bulletList" as const, items, position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 12 } };
}
function table(id: string, rows: string[][]) {
  return { id, type: "table" as const, rows, position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 12 } };
}

const lorem =
  "Northstar Robotics delivers advanced engineering and automation capabilities to manufacturing organizations. This paragraph explains the strategy in detail and flows across multiple lines to establish a realistic paragraph height for layout testing purposes. The content is intentionally verbose so that text wrapping and vertical spacing can be verified.";

async function main() {
  // TEST 1: section with 3 paragraphs -> vertical, no overlap
  {
    const doc = { ...base, elements: [sec("s1", "Test One", [text("p1", lorem), text("p2", lorem), text("p3", lorem)])] };
    const { boxes } = await renderAndMeasure(renderDocument(doc as any));
    assertNoOverlap(boxes);
    console.log("TEST 1 OK (3 paragraphs, no overlap)");
  }

  // TEST 2: heading, text, bulletList, table -> all flow vertically
  {
    const doc = {
      ...base,
      elements: [
        sec("s1", "Test Two", [
          heading("h1", "Subheading"),
          text("p1", lorem),
          bulletList("b1", ["First item", "Second item", "Third item"]),
          table("t1", [["Col A", "Col B"], ["1", "2"], ["3", "4"]]),
        ]),
      ],
    };
    const { boxes } = await renderAndMeasure(renderDocument(doc as any));
    assertNoOverlap(boxes);
    console.log("TEST 2 OK (heading+text+list+table, no overlap)");
  }

  // TEST 3: content exceeding one A4 page -> tall body
  {
    const paras = Array.from({ length: 60 }, (_, i) => text(`p${i}`, `${i + 1}. ${lorem}`));
    const doc = { ...base, elements: [sec("s1", "Long", paras)] };
    const { bodyHeight } = await renderAndMeasure(renderDocument(doc as any));
    const pageH = 1123; // A4 in px @96dpi
    if (bodyHeight < pageH) throw new Error(`Expected content taller than one page, got ${bodyHeight}`);
    console.log(`TEST 3 OK (content flows past one page: bodyHeight=${bodyHeight}px)`);
  }

  // TEST 4: large table -> does not overlap; spans naturally
  {
    const rows: string[][] = [["#", "Description"], ...Array.from({ length: 40 }, (_, i) => [`${i + 1}`, `Row content line ${i + 1} of a long table used to verify spacing.`])];
    const doc = { ...base, elements: [sec("s1", "Table", [text("p", lorem), table("t", rows)])] };
    const { boxes, bodyHeight } = await renderAndMeasure(renderDocument(doc as any));
    assertNoOverlap(boxes);
    if (bodyHeight < 1123) throw new Error(`Large table should exceed a page, got ${bodyHeight}`);
    console.log(`TEST 4 OK (large table, no overlap, bodyHeight=${bodyHeight}px)`);
  }

  // TEST 5: 25-section proposal -> all sections render in order
  {
    const sections = Array.from({ length: 25 }, (_, i) =>
      sec(`sec-${i + 1}`, `Section ${i + 1}`, [text(`t${i}-1`, lorem), bulletList(`b${i}`, ["Objective A", "Objective B"])])
    );
    const doc = { ...base, elements: sections };
    const { boxes, bodyHeight } = await renderAndMeasure(renderDocument(doc as any));
    assertNoOverlap(boxes);
    if (bodyHeight < 1123) throw new Error(`25-section doc should exceed one page, got ${bodyHeight}`);
    const titleIds = boxes.filter((b) => b.id.includes("-title")).length;
    if (titleIds < 25) throw new Error(`Expected 25 section titles, got ${titleIds}`);
    console.log(`TEST 5 OK (25 sections, in order, no overlap, bodyHeight=${bodyHeight}px)`);
  }

  // TEST 6: existing headings-only document still renders
  {
    const doc = {
      ...base,
      elements: [
        { id: "t", type: "text" as const, role: "heading" as const, content: "Onboarding", position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 24, fontWeight: 700 } },
        { id: "n", type: "field" as const, label: "Name", key: "name", value: "Rahul", position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 12 } },
        { id: "d", type: "divider" as const, position: { x: 0, y: 0, unit: "mm" as const } },
        { id: "w", type: "text" as const, content: "Welcome to the team.", position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 12 } },
      ],
    };
    const { boxes } = await renderAndMeasure(renderDocument(doc as any));
    assertNoOverlap(boxes);
    console.log("TEST 6 OK (headings-only document still renders, no overlap)");
  }

  console.log("layout-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
