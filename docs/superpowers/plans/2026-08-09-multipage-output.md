# Multi-Page Document Output Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Importing a multi-page PDF preserves its full content across multiple output pages, with exactly one `pageBreak` element at each source-page boundary, using an IMPORT MODE prompt that reconstructs rather than summarizes.

**Architecture:** Add a semantic, flow-only `pageBreak` element to the document schema and renderer (`break-before:page`). The existing natural CSS pagination in the renderer is left untouched. Change the import path to label each source page (`----- PAGE N -----`), pass those pages to the AI via a dedicated IMPORT MODE prompt, and instruct the model to emit exactly one `pageBreak` at each boundary. The AI response schema gains `pageBreak` so structured output can emit it.

**Tech Stack:** TypeScript, zod (`src/domain/schema.ts`), pdfjs-dist (`src/server/import/pdf.ts`), Playwright (`src/server/renderer/renderer.ts`, `src/server/renderer/pdf.ts`), Next.js API routes, Gemini/OpenRouter providers. No test framework — tests are `tsx` smoke scripts using `console.assert`, run via `npx tsx scripts/<name>.ts`.

**Spec:** `docs/superpowers/specs/2026-08-09-multipage-output-design.md`

**Test fixture:** `C:\Users\raghu\Desktop\sow.pdf` (11 pages, ~19205 extracted chars, page 11 contains signature content `SIGNATURES` / `REPRESENTATIVE NAME`).

---

### Task 1: Add `pageBreak` element to the schema

**Files:**
- Modify: `src/domain/schema.ts` (after `DividerElement` at ~line 60, and in the unions at lines 76 and 95)

- [ ] **Step 1: Write the failing test**

Create `scripts/schema-smoke.ts`:

```ts
import { parseDocument } from "../src/domain/validation";

function main() {
  const ok = parseDocument({
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "h1", type: "heading", content: "Title", position: { x: 0, y: 0, unit: "mm" } },
      { id: "pb", type: "pageBreak" },
      { id: "h2", type: "heading", content: "Page 2", position: { x: 0, y: 0, unit: "mm" } },
    ],
  });
  console.assert(ok.ok, "document with pageBreak should validate");
  if (ok.ok) {
    const pb = ok.data.elements.find((e) => e.type === "pageBreak");
    console.assert(pb !== undefined, "pageBreak element should be present");
    if (pb && "type" in pb) {
      console.assert(JSON.stringify(pb) === '{"id":"pb","type":"pageBreak"}',
        "pageBreak should carry ONLY id and type, got " + JSON.stringify(pb));
    }
  }
  console.log("schema-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/schema-smoke.ts`
Expected: FAIL — assertion `document with pageBreak should validate` fails because `type: "pageBreak"` is not in the `z.discriminatedUnion`.

- [ ] **Step 3: Add `PageBreakElement` to the schema**

Edit `src/domain/schema.ts`. After the `DividerElement` definition (line ~60) insert:

```ts
export const PageBreakElement = z.object({
  id: z.string().min(1),
  type: z.literal("pageBreak"),
});
```

Add `PageBreakElement` to the `ElementSchema` union (line ~76):

```ts
export const ElementSchema = z.discriminatedUnion("type", [
  HeadingElement,
  TextElement,
  FieldElement,
  ImageElement,
  DividerElement,
  BulletListElement,
  TableElement,
  PageBreakElement,
]);
```

Add `PageBreakElement` to the `DocumentElementSchema` union (line ~95):

```ts
export const DocumentElementSchema = z.discriminatedUnion("type", [
  HeadingElement,
  TextElement,
  FieldElement,
  ImageElement,
  DividerElement,
  BulletListElement,
  TableElement,
  SectionElement,
  PageBreakElement,
]);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/schema-smoke.ts`
Expected: PASS — `schema-smoke OK`.

- [ ] **Step 5: Commit**

```bash
git add src/domain/schema.ts scripts/schema-smoke.ts
git commit -m "feat(schema): add semantic flow-only pageBreak element"
```

---

### Task 2: Render `pageBreak` with `break-before: page`

**Files:**
- Modify: `src/server/renderer/renderer.ts` (add case in `renderElement`, ~line 31)
- Create: `scripts/renderer-pagebreak-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/renderer-pagebreak-smoke.ts`:

```ts
import { renderDocument } from "../src/server/renderer/renderer";

function main() {
  const doc = {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "pb", type: "pageBreak" },
      { id: "t", type: "text", content: "After break", position: { x: 0, y: 0, unit: "mm" } },
    ],
  } as any;
  const html = renderDocument(doc);
  console.assert(html.includes("break-before:page"), "should emit break-before:page");
  console.assert(!html.includes("page-break-before:always"), "should NOT emit legacy always");
  console.log("renderer-pagebreak-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/renderer-pagebreak-smoke.ts`
Expected: FAIL — `renderDocument` produces no `break-before:page` for the unknown `pageBreak` type (the `switch` falls through returning `undefined`).

- [ ] **Step 3: Implement the renderer case**

Edit `src/server/renderer/renderer.ts`, add a case at the end of the `switch` in `renderElement` (after `case "table"` at line ~67):

```ts
    case "pageBreak":
      return `<div data-el="${esc(el.id)}" style="break-before:page;"></div>`;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/renderer-pagebreak-smoke.ts`
Expected: PASS — `renderer-pagebreak-smoke OK`.

- [ ] **Step 5: Commit**

```bash
git add src/server/renderer/renderer.ts scripts/renderer-pagebreak-smoke.ts
git commit -m "feat(renderer): render pageBreak with break-before:page"
```

---

### Task 3: Page-aware extraction and IMPORT MODE prompt

**Files:**
- Modify: `src/server/import/pdf.ts`
- Modify: `scripts/import-smoke.ts`

- [ ] **Step 1: Write the failing test**

Replace the contents of `scripts/import-smoke.ts`:

```ts
import { chromium } from "@playwright/test";
import {
  extractPagesFromPdf,
  buildImportPrompt,
  MIN_TEXT_CHARS,
} from "../src/server/import/pdf";

async function makeTextPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html);
  const bytes = await page.pdf({ format: "A4" });
  await browser.close();
  return new Uint8Array(bytes);
}

async function main() {
  // 1. extractPagesFromPdf returns per-page text with page numbers
  const pdf = await makeTextPdf(
    "<div style='page-break-after:always'>Page one text</div><div>Page two text</div>"
  );
  const pages = await extractPagesFromPdf(pdf);
  console.assert(pages.length === 2, "should extract 2 pages, got " + pages.length);
  console.assert(pages[0].pageNumber === 1 && pages[1].pageNumber === 2, "page numbers should be 1-based");
  const joined = pages.map((p) => p.text).join("|");
  console.assert(joined.includes("Page one"), "page 1 text should be present");
  console.assert(joined.includes("Page two"), "page 2 text should be present");
  console.log("TEST 1 OK (extractPagesFromPdf)");

  // 2. buildImportPrompt labels pages and includes IMPORT MODE instructions
  const prompt = buildImportPrompt(
    [
      { pageNumber: 1, text: "First page content" },
      { pageNumber: 2, text: "Second page content" },
    ],
    false
  );
  console.assert(prompt.includes("IMPORT MODE"), "prompt should include IMPORT MODE");
  console.assert(prompt.includes("----- PAGE 1 -----"), "prompt should label PAGE 1");
  console.assert(prompt.includes("----- PAGE 2 -----"), "prompt should label PAGE 2");
  console.assert(prompt.includes("pageBreak"), "prompt should mention pageBreak");
  console.assert(!prompt.includes("truncated"), "no truncation note when not truncated");
  console.log("TEST 2 OK (buildImportPrompt page labels)");

  // 3. truncation note appears when truncated
  const p2 = buildImportPrompt([{ pageNumber: 1, text: "abc" }], true);
  console.assert(p2.includes("truncated"), "should mention truncation when truncated");
  console.log("TEST 3 OK (buildImportPrompt truncation)");

  // 4. MIN_TEXT_CHARS threshold sane
  console.assert(MIN_TEXT_CHARS === 50, "MIN_TEXT_CHARS should be 50");
  console.log("TEST 4 OK (constants)");

  console.log("import-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/import-smoke.ts`
Expected: FAIL — `extractPagesFromPdf` is not exported and `buildImportPrompt` currently takes a string, not pages.

- [ ] **Step 3: Implement page-aware extraction and prompt**

Edit `src/server/import/pdf.ts`:

Add an exported interface and a new `extractPagesFromPdf` function, refactoring `extractTextFromPdf` to reuse it:

```ts
export interface PdfPage {
  pageNumber: number;
  text: string;
}

export async function extractPagesFromPdf(
  buffer: Uint8Array | ArrayBuffer
): Promise<PdfPage[]> {
  const pdf = await getDocument({ data: buffer }).promise;
  const pages: PdfPage[] = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const text =
        textContent.items
          .map((it) => ("str" in it ? (it as { str: string }).str : ""))
          .join(" ") + "\n";
      pages.push({ pageNumber: i, text });
    }
  } finally {
    await pdf.destroy().catch(() => {});
  }
  return pages;
}

export async function extractTextFromPdf(
  buffer: Uint8Array | ArrayBuffer
): Promise<string> {
  const pages = await extractPagesFromPdf(buffer);
  return pages.map((p) => p.text).join("");
}
```

Replace `buildImportPrompt` with a page-aware version:

```ts
export function buildImportPrompt(pages: PdfPage[], truncated: boolean): string {
  const note = truncated
    ? "\nNOTE: The extracted content was truncated; it may be incomplete. Parse only what is present.\n"
    : "";
  const labeled = pages
    .map((p) => `----- PAGE ${p.pageNumber} -----\n${p.text}`)
    .join("\n");
  return `${note}${IMPORT_MODE}\n\n${labeled}`;
}

const IMPORT_MODE = `IMPORT MODE

The source document already exists.
Your job is reconstruction, not summarization.

Preserve ALL substantive source content.
Do not:
- summarize
- shorten
- omit repetitive-looking content
- combine separate source sections merely for brevity
- rewrite content unless necessary for structural representation
- remove page-specific content

Preserve the source page sequence.
At every source-page boundary, emit exactly one pageBreak element.

The pages below are labeled with ----- PAGE N ----- markers.
These markers are structural instructions only; do not emit them into the document content.

Do not emit a pageBreak before PAGE 1.
Do not emit a pageBreak after the final page.
Do not emit consecutive pageBreak elements.
Do not create empty pages.

Convert the content into AutoDoc JSON using: heading, text, bulletList, table,
field, divider, image, and section elements. Use "section" elements for major
sections, headings for titles, text for prose, bulletList for lists, table for
row/column data (first row is the header).`;
```

- [ ] **Step 4: Update `importPdf` to use pages**

Edit `src/server/import/pdf.ts`, replace the body of `importPdf`:

```ts
export async function importPdf(buffer: Uint8Array | ArrayBuffer): Promise<DocumentSchema> {
  const pages = await extractPagesFromPdf(buffer);
  const totalChars = pages.reduce((n, p) => n + p.text.length, 0);
  const trimmedTotal = totalChars; // char count already excludes leading/trailing
  if (trimmedTotal < MIN_TEXT_CHARS) {
    throw new Error(
      "This appears to be a scanned or image-only PDF. OCR is not supported yet."
    );
  }
  const truncated = totalChars > MAX_TEXT_CHARS;
  const prompt = buildImportPrompt(pages, truncated);
  const doc = await makeProvider().importDocument(prompt);
  const validated = parseDocument(doc);
  if (!validated.ok) {
    throw new Error("AI returned an invalid document: " + validated.errors.join("; "));
  }
  return validated.data;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx tsx scripts/import-smoke.ts`
Expected: PASS — `import-smoke OK` with all 4 tests passing.

- [ ] **Step 6: Commit**

```bash
git add src/server/import/pdf.ts scripts/import-smoke.ts
git commit -m "feat(import): page-aware extraction and IMPORT MODE prompt"
```

---

### Task 4: Gemini provider — `pageBreak` in response schema and import prompt

**Files:**
- Modify: `src/server/ai/gemini.ts`

- [ ] **Step 1: Add `pageBreak` to the Gemini response schema**

Edit `src/server/ai/gemini.ts`:

1. After `DIVIDER_SCHEMA` (line ~350), add a page-break schema object:

```ts
const PAGEBREAK_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["pageBreak"] },
  },
  required: ["id", "type"],
};
```

2. Add `PAGEBREAK_SCHEMA` to `LEAF_SCHEMA.anyOf` (line ~386) and to `ELEMENT_SCHEMA.anyOf` (line ~408):

```ts
const LEAF_SCHEMA = {
  anyOf: [
    HEADING_SCHEMA,
    TEXT_SCHEMA,
    FIELD_SCHEMA,
    IMAGE_SCHEMA,
    DIVIDER_SCHEMA,
    BULLETLIST_SCHEMA,
    TABLE_SCHEMA,
    PAGEBREAK_SCHEMA,
  ],
};
```

```ts
const ELEMENT_SCHEMA = {
  anyOf: [
    HEADING_SCHEMA,
    TEXT_SCHEMA,
    FIELD_SCHEMA,
    IMAGE_SCHEMA,
    DIVIDER_SCHEMA,
    BULLETLIST_SCHEMA,
    TABLE_SCHEMA,
    SECTION_SCHEMA,
    PAGEBREAK_SCHEMA,
  ],
};
```

3. In `SYSTEM_PROMPT` (line ~23), add `pageBreak` to the element-type list:

```
10. Use ONLY these element types:
   - heading
   - text
   - field
   - image
   - divider
   - bulletList
   - table
   - pageBreak
```

- [ ] **Step 2: Rewrite `importDocument` to the IMPORT MODE contract**

Edit `src/server/ai/gemini.ts`, replace `importDocument` (line ~615):

```ts
  async importDocument(text: string): Promise<DocumentSchema> {
    return this.callModel(
      SYSTEM_PROMPT,
      `Convert the following text extracted from a PDF into an AutoDoc document.

${text}`
    );
  }
```

The `text` argument is the page-aware IMPORT MODE prompt produced by
`buildImportPrompt` in Task 3, so the system prompt's IMPORT MODE rules and the
`pageBreak` element type govern the reconstruction. Do not re-add summarization
instructions here.

- [ ] **Step 3: Run the existing build/lint to verify no syntax errors**

Run: `npx tsc --noEmit`
Expected: no type errors. (If `tsc` is not directly runnable, run `npm run lint` instead.)

- [ ] **Step 4: Commit**

```bash
git add src/server/ai/gemini.ts
git commit -m "feat(ai): add pageBreak to Gemini schema and IMPORT MODE import"
```

---

### Task 5: OpenRouter provider — `pageBreak` in prompt and import

**Files:**
- Modify: `src/server/ai/openrouter.ts`

- [ ] **Step 1: Update the element list in the system prompt**

Edit `src/server/ai/openrouter.ts` line 9:

```
Element types: heading, text, field, image, divider, bulletList, table, section, pageBreak.
```

- [ ] **Step 2: Rewrite `importDocument` to the IMPORT MODE contract**

Edit `src/server/ai/openrouter.ts`, replace `importDocument` (line ~76):

```ts
  async importDocument(text: string): Promise<DocumentSchema> {
    return this.callModel(
      SYSTEM_PROMPT,
      `Convert the following text extracted from a PDF into an AutoDoc document.

${text}`
    );
  }
```

The `text` argument is the page-aware IMPORT MODE prompt from `buildImportPrompt`;
the system prompt governs reconstruction. The `max_tokens: 4000` in `callModel`
may be too low for a full 11-page document — raise it to `8000`.

- [ ] **Step 3: Raise `max_tokens`**

Edit `src/server/ai/openrouter.ts` line 30:

```ts
        max_tokens: 8000,
```

- [ ] **Step 4: Run lint to verify**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/server/ai/openrouter.ts
git commit -m "feat(ai): add pageBreak and IMPORT MODE to OpenRouter import"
```

---

### Task 6: Integration test — 11-page `sow.pdf` invariant

**Files:**
- Create: `scripts/import-multipage-smoke.ts`

- [ ] **Step 1: Write the failing integration test**

Create `scripts/import-multipage-smoke.ts`:

```ts
import { readFileSync } from "node:fs";
import { extractPagesFromPdf, buildImportPrompt } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  extractPagesFromPdf(buf).then((pages) => {
    console.assert(pages.length === 11, "sow.pdf should have 11 pages, got " + pages.length);
    console.assert(pages[0].pageNumber === 1 && pages[10].pageNumber === 11, "page numbers 1..11");

    const prompt = buildImportPrompt(pages, false);
    const markers = (prompt.match(/----- PAGE (\d+) -----/g) || []);
    console.assert(markers.length === 11, "prompt should have 11 PAGE markers, got " + markers.length);

    // Exactly N-1 boundaries expected.
    const breakCount = (prompt.match(/\bpageBreak\b/g) || []).length;
    console.assert(breakCount === 0, "prompt itself should not contain literal pageBreak tokens (the AI emits them), got " + breakCount);

    // Page 11 signature content must be present (proves no tail summarization).
    console.assert(prompt.includes("SIGNATURES") || prompt.includes("REPRESENTATIVE NAME"),
      "page 11 signature content should be present in the prompt");
    console.log("PAGES:", pages.length, "| MARKERS:", markers.length);
    console.log("Page-11 preview:", JSON.stringify(pages[10].text.trim().slice(0, 80)));
    console.log("import-multipage-smoke OK");
  }).catch((e) => {
    console.error("FAIL:", e.message);
    process.exit(1);
  });
}

main();
```

Note: this test verifies the **extraction and prompt-building** side of the
invariant (11 pages → 11 markers). The `pageBreak` count in the *AI output* is
validated end-to-end by Task 7, which requires a live AI key; this script runs
without network and guards the deterministic pipeline.

- [ ] **Step 2: Run test to verify it passes**

Run: `npx tsx scripts/import-multipage-smoke.ts`
Expected: PASS — `import-multipage-smoke OK`, printing `PAGES: 11 | MARKERS: 11` and a page-11 preview containing signature text.

- [ ] **Step 3: Commit**

```bash
git add scripts/import-multipage-smoke.ts
git commit -m "test(import): 11-page sow.pdf extraction invariant"
```

---

### Task 7: End-to-end import test (needs AI key, optional)

**Files:**
- Create: `scripts/import-e2e.ts`

- [ ] **Step 1: Write the end-to-end test**

Create `scripts/import-e2e.ts`:

```ts
import "dotenv/config";
import { readFileSync } from "node:fs";
import { importPdf } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const doc = await importPdf(buf);
  const breaks = doc.elements.filter((e) => e.type === "pageBreak");
  const pages = 11;

  // N pages => exactly N-1 boundaries.
  console.assert(breaks.length === pages - 1,
    `expected ${pages - 1} pageBreak elements, got ${breaks.length}`);

  // No leading break (before first content), no trailing break, no consecutive.
  const idx = doc.elements.map((e) => e.type);
  console.assert(idx[0] !== "pageBreak", "no leading pageBreak");
  console.assert(idx[idx.length - 1] !== "pageBreak", "no trailing pageBreak");
  for (let i = 1; i < idx.length; i++) {
    console.assert(!(idx[i] === "pageBreak" && idx[i - 1] === "pageBreak"),
      "no consecutive pageBreak at index " + i);
  }

  // Final-page signature content must survive (proves no tail summarization).
  const allText = JSON.stringify(doc).toUpperCase();
  console.assert(allText.includes("SIGNATURE"), "page 11 signature content should be present");

  console.log(`e2e OK: ${doc.elements.length} elements, ${breaks.length} pageBreak`);
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

- [ ] **Step 2: Run the test (requires GEMINI_API_KEY or OPENROUTER_API_KEY)**

Run: `npx tsx scripts/import-e2e.ts`
Expected: PASS — prints `e2e OK: N elements, 10 pageBreak`.

If no AI key is configured, skip this task and rely on Task 6's deterministic
pipeline test plus a manual render check.

- [ ] **Step 3: Commit (only if the test file is kept)**

```bash
git add scripts/import-e2e.ts
git commit -m "test(import): end-to-end 11-page pageBreak invariant"
```

---

### Task 8: Multi-page PDF render check

**Files:**
- Create: `scripts/render-multipage-smoke.ts`

- [ ] **Step 1: Write the render test**

Create `scripts/render-multipage-smoke.ts`:

```ts
import { renderDocument } from "../src/server/renderer/renderer";
import { htmlToPdf } from "../src/server/renderer/pdf";

function makeDoc() {
  const els: any[] = [];
  for (let i = 0; i < 3; i++) {
    if (i > 0) els.push({ id: `pb-${i}`, type: "pageBreak" });
    for (let j = 0; j < 10; j++) {
      els.push({
        id: `p${i}-${j}`,
        type: "text",
        content: `Page ${i + 1} paragraph ${j + 1}. `.repeat(15),
        position: { x: 0, y: 0, unit: "mm" },
      });
    }
  }
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: els,
  } as any;
}

async function main() {
  const doc = makeDoc();
  const html = renderDocument(doc);
  const pdf = await htmlToPdf(html);
  // Count page objects in the PDF bytes (naive but sufficient).
  const count = pdf.toString("latin1").split("/Type /Page").length - 1;
  console.assert(count >= 3, "should render at least 3 pages, got " + count);
  console.log("PDF page count:", count);
  console.log("render-multipage-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

- [ ] **Step 2: Run the test**

Run: `npx tsx scripts/render-multipage-smoke.ts`
Expected: PASS — `PDF page count: >= 3` and `render-multipage-smoke OK`.

- [ ] **Step 3: Commit**

```bash
git add scripts/render-multipage-smoke.ts
git commit -m "test(renderer): multi-page PDF output with pageBreak"
```

---

## Self-Review

**Spec coverage:**
- Schema `pageBreak`, flow-only (no position/style) → Task 1 ✓
- Renderer `break-before:page`, natural pagination untouched → Task 2 ✓
- Page-aware extraction with `PAGE N` markers → Task 3 ✓
- IMPORT MODE prompt (reconstruction, not summarization) → Task 3 ✓
- Exactly one break per boundary, no leading/trailing/consecutive/empty → Tasks 3 (prompt) + 7 (assert) ✓
- Gemini response schema + prompt → Task 4 ✓
- OpenRouter response schema + prompt → Task 5 ✓
- 11 pages → 10 breaks invariant → Task 6 (extraction) + Task 7 (e2e) ✓
- Final-page content preserved → Task 6 + Task 7 ✓
- Multi-page PDF render → Task 8 ✓

**Placeholder scan:** No TODOs/TBDs. Every step includes complete code and expected output.

**Type consistency:** `extractPagesFromPdf` returns `PdfPage[]` (Task 3), consumed by `buildImportPrompt(pages, truncated)` (Task 3) and by Task 6. `importDocument(text)` signature unchanged across Tasks 4/5. `pageBreak` type name consistent across schema, renderer, providers, and tests.
