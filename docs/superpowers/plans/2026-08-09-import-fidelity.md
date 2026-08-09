# Import Fidelity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make PDF import trustworthy by (a) fixing output-token truncation so the AI has budget to preserve all content, and (b) adding a deterministic, page-aware fidelity check with a strict targeted-retry contract that never silently saves a lossy import.

**Architecture:** Two independent parts. (1) Provider fix: remove `position` from the `required` arrays of flow elements in Gemini's `RESPONSE_SCHEMA` (the renderer ignores flow positions) and make output-token limits env-configurable. (2) A new `src/server/import/fidelity.ts` module that extracts all textual content from a document **recursively** (sections, tables, bullet lists, fields, headings, text), extracts critical terms from source pages via regex heuristics, and checks page-boundary invariants. `importPdf` runs the check, and on failure retries once with a targeted prompt naming the exact misses; if the retry still fails, it returns `{ status: "fidelity_failed", document, missing }` instead of a success.

**Tech Stack:** TypeScript, zod (`src/domain/schema.ts`), pdfjs-dist (`src/server/import/pdf.ts`), Next.js API route (`src/app/api/pdf/import/route.ts`), Gemini/OpenRouter providers (`src/server/ai/gemini.ts`, `src/server/ai/openrouter.ts`). No unit framework — tests are `tsx` smoke scripts using `console.assert`, run via `npx tsx scripts/<name>.ts`.

**Spec:** `docs/superpowers/specs/2026-08-09-import-fidelity-design.md`

**Test fixture:** `C:\Users\raghu\Desktop\sow.pdf` (11 pages, page 8 = commercial terms/₹ amounts, page 11 = `SIGNATURES` / `REPRESENTATIVE NAME` values `RAGHU`, `FOUNDER`).

---

### Task 1: Recursive text extraction (`extractAllText`)

**Files:**
- Create: `src/server/import/fidelity.ts`
- Create: `scripts/fidelity-extract-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/fidelity-extract-smoke.ts`:

```ts
import { extractAllText } from "../src/server/import/fidelity";

function main() {
  const doc = {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "sec", type: "section", title: "Commercial Terms", children: [
        { id: "h", type: "heading", content: "Payment Schedule" },
        { id: "t", type: "text", content: "Northstar invoices monthly." },
        { id: "f", type: "field", label: "Representative Name", key: "rep", value: "Raghu" },
        { id: "b", type: "bulletList", items: ["Deliverable A", "Deliverable B"] },
        { id: "tab", type: "table", rows: [["Item", "Amount"], ["MSA", "Rs 100000"]] },
      ]},
      { id: "pb", type: "pageBreak" },
      { id: "sec2", type: "section", title: "Signature", children: [
        { id: "f2", type: "field", label: "SIGNATURE", key: "sig", value: "FOUNDER" },
      ]},
    ],
  } as any;

  const text = extractAllText(doc);
  const up = text.toUpperCase();
  const expected = [
    "COMMERCIAL TERMS", "PAYMENT SCHEDULE", "NORTHSTAR INVOICES MONTHLY",
    "REPRESENTATIVE NAME", "RAGHU", "DELIVERABLE A", "DELIVERABLE B",
    "ITEM", "AMOUNT", "MSA", "RS 100000", "SIGNATURE", "FOUNDER",
  ];
  for (const e of expected) {
    console.assert(up.includes(e), `extractAllText should include "${e}", got:\n${text}`);
  }
  // pageBreak carries no text and must contribute nothing.
  console.assert(!up.includes("PAGEBREAK"), "pageBreak should contribute no text");
  console.log("fidelity-extract-smoke OK");
}

main();
```

This proves extraction reaches nested content inside sections, tables, bullet lists, and fields — not just top-level `text` elements.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/fidelity-extract-smoke.ts`
Expected: FAIL — `extractAllText` is not exported from `fidelity.ts` (module does not exist).

- [ ] **Step 3: Implement `fidelity.ts` with `extractAllText`**

Create `src/server/import/fidelity.ts`:

```ts
import type { DocumentSchema, DocumentElement } from "@/domain/schema";

export interface SourcePage {
  pageNumber: number;
  text: string;
}

export type FidelityKind =
  | "amount"
  | "date"
  | "name"
  | "label"
  | "keyword"
  | "phrase"
  | "boundary";

export interface MissingContent {
  term: string;
  sourcePage: number | null;
  kind: FidelityKind;
}

export interface FidelityReport {
  ok: boolean;
  missing: MissingContent[];
}

export function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function extractAllText(document: DocumentSchema): string {
  const parts: string[] = [];
  for (const el of document.elements) {
    collectElementText(el, parts);
  }
  return parts.join(" ");
}

function collectElementText(el: DocumentElement, parts: string[]): void {
  switch (el.type) {
    case "heading":
    case "text":
      parts.push(el.content);
      break;
    case "field":
      parts.push(el.label);
      if (el.value) parts.push(el.value);
      break;
    case "bulletList":
      parts.push(...el.items);
      break;
    case "table":
      for (const row of el.rows) parts.push(...row);
      break;
    case "section":
      parts.push(el.title);
      for (const child of el.children) collectElementText(child, parts);
      break;
    default:
      break;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/fidelity-extract-smoke.ts`
Expected: PASS — `fidelity-extract-smoke OK`.

- [ ] **Step 5: Commit**

```bash
git add src/server/import/fidelity.ts scripts/fidelity-extract-smoke.ts
git commit -m "feat(import): recursive text extraction for fidelity"
```

---

### Task 2: Critical-term extraction (Layer 1)

**Files:**
- Modify: `src/server/import/fidelity.ts`
- Create: `scripts/fidelity-terms-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/fidelity-terms-smoke.ts`:

```ts
import { extractCriticalTerms } from "../src/server/import/fidelity";

function main() {
  const pages = [
    { pageNumber: 8, text: "Total investment Rs 1,00,000 payable on 9 July 2026. Signature: FOUNDER." },
    { pageNumber: 11, text: "REPRESENTATIVE NAME: RAGHU\nDATE: 10 August 2026\nMASTER SERVICE AGREEMENT" },
  ];
  const terms = extractCriticalTerms(pages);

  const has = (needle: string, kind: string, page: number) =>
    terms.some((t) => t.term.toUpperCase().includes(needle) && t.kind === kind && t.sourcePage === page);

  console.assert(has("1,00,000", "amount", 8), "should extract amount 1,00,000 on page 8");
  console.assert(has("100000", "amount", 8), "should extract normalized amount on page 8");
  console.assert(has("9 JULY 2026", "date", 8), "should extract date 9 July 2026 on page 8");
  console.assert(has("FOUNDER", "name", 8), "should extract FOUNDER after Signature: on page 8");
  console.assert(has("RAGHU", "name", 11), "should extract RAGHU after REPRESENTATIVE NAME on page 11");
  console.assert(has("10 AUGUST 2026", "date", 11), "should extract date 10 August 2026 on page 11");
  console.assert(has("MASTER SERVICE AGREEMENT", "keyword", 11), "should extract MSA keyword on page 11");

  console.log(`extracted ${terms.length} critical terms`);
  console.log("fidelity-terms-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/fidelity-terms-smoke.ts`
Expected: FAIL — `extractCriticalTerms` is not exported.

- [ ] **Step 3: Implement `extractCriticalTerms`**

Append to `src/server/import/fidelity.ts`:

```ts
const AMOUNT_RE = /(?:₹|Rs\.?|Rs|INR|\$)\s?[\d,]+(?:\.\d+)?|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g;
const DATE_RE = /\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b/g;
const LABEL_RE = /\b(?:REPRESENTATIVE\s*NAME|NAME|TITLE|SIGNATURE|DATE)\s*[:.]\s*([^\n;]+)/gi;
const KEYWORDS = [
  "SIGNATURE", "SIGNATURES", "EXCLUSION", "EXCLUSIONS", "DELIVERABLE",
  "DELIVERABLES", "PAYMENT", "CARE PLAN", "MASTER SERVICE AGREEMENT",
  "TECHNICAL INFORMATION", "SCOPE",
];

export function extractCriticalTerms(
  sourcePages: SourcePage[]
): Array<{ term: string; sourcePage: number; kind: FidelityKind }> {
  const found: Array<{ term: string; sourcePage: number; kind: FidelityKind }> = [];
  for (const page of sourcePages) {
    const text = page.text;
    for (const m of text.matchAll(AMOUNT_RE)) {
      found.push({ term: m[0].replace(/\s/g, ""), sourcePage: page.pageNumber, kind: "amount" });
    }
    for (const m of text.matchAll(DATE_RE)) {
      found.push({ term: m[0], sourcePage: page.pageNumber, kind: "date" });
    }
    for (const m of text.matchAll(LABEL_RE)) {
      const val = m[1]?.trim();
      if (val) found.push({ term: val, sourcePage: page.pageNumber, kind: "name" });
    }
    const up = text.toUpperCase();
    for (const kw of KEYWORDS) {
      if (up.includes(kw)) {
        found.push({ term: kw, sourcePage: page.pageNumber, kind: "keyword" });
      }
    }
  }
  return dedupe(found);
}

function dedupe(
  items: Array<{ term: string; sourcePage: number; kind: FidelityKind }>
): Array<{ term: string; sourcePage: number; kind: FidelityKind }> {
  const seen = new Set<string>();
  const out: typeof items = [];
  for (const it of items) {
    const key = `${it.kind}|${normalizeText(it.term)}|${it.sourcePage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}
```

Note: `NAME` is a broad regex; on the real `sow.pdf` it will also match "STREET NAME", "COMPANY NAME" etc. That is fine — those become extra terms the doc must contain, and dedupe keys on normalized text so identical terms collapse.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/fidelity-terms-smoke.ts`
Expected: PASS — `fidelity-terms-smoke OK`.

- [ ] **Step 5: Commit**

```bash
git add src/server/import/fidelity.ts scripts/fidelity-terms-smoke.ts
git commit -m "feat(import): critical-term extraction (Layer 1 fidelity)"
```

---

### Task 3: `checkFidelity` — text coverage, boundaries, and combined report

**Files:**
- Modify: `src/server/import/fidelity.ts`
- Create: `scripts/fidelity-check-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/fidelity-check-smoke.ts`:

```ts
import { checkFidelity } from "../src/server/import/fidelity";

const PAGES = [
  { pageNumber: 1, text: "Northstar Robotics signed an agreement. Total amount Rs 1,00,000. The client shall provide all required brand assets before development begins." },
  { pageNumber: 2, text: "Signature: FOUNDER" },
];

function makeDoc(overrides: { dropPhrase?: boolean; wrongBreaks?: boolean; dropFounder?: boolean } = {}) {
  const paragraphs: string[] = [
    "Northstar Robotics signed an agreement.",
    "Total amount Rs 1,00,000.",
  ];
  if (!overrides.dropPhrase) {
    paragraphs.push("The client shall provide all required brand assets before development begins.");
  }
  const els: any[] = paragraphs.map((c, i) => ({
    id: `t${i}`, type: "text", content: c, position: { x: 0, y: 0, unit: "mm" },
  }));
  els.push({
    id: "tab", type: "table",
    rows: [["Item", "Amount"], ["Agreement", "Rs 1,00,000"]],
    position: { x: 0, y: 0, unit: "mm" },
  });
  if (!overrides.dropFounder) {
    els.push({ id: "f", type: "field", label: "Signature", key: "sig", value: "FOUNDER" });
  }
  if (overrides.wrongBreaks) {
    els.push({ id: "pb", type: "pageBreak" }, { id: "pb2", type: "pageBreak" });
  }
  return {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: els,
  } as any;
}

function main() {
  // 1. Complete doc passes.
  const okReport = checkFidelity(PAGES, makeDoc());
  console.assert(okReport.ok, "complete doc should pass, missing: " + JSON.stringify(okReport.missing));

  // 2. Dropped substantive phrase -> flagged as phrase.
  const phraseDoc = makeDoc({ dropPhrase: true });
  const phraseReport = checkFidelity(PAGES, phraseDoc);
  console.assert(!phraseReport.ok, "doc dropping a phrase should fail");
  console.assert(
    phraseReport.missing.some((m) => m.kind === "phrase" && m.term.includes("brand assets")),
    "missing should include the dropped phrase, got " + JSON.stringify(phraseReport.missing)
  );

  // 3. Dropped FOUNDER name -> flagged as name.
  const founderDoc = makeDoc({ dropFounder: true });
  const founderReport = checkFidelity(PAGES, founderDoc);
  console.assert(!founderReport.ok, "doc dropping FOUNDER should fail");
  console.assert(
    founderReport.missing.some((m) => m.kind === "name" && m.term.toUpperCase().includes("FOUNDER")),
    "missing should include FOUNDER, got " + JSON.stringify(founderReport.missing)
  );

  // 4. Wrong pageBreak count -> flagged as boundary.
  const breakDoc = makeDoc({ wrongBreaks: true });
  const breakReport = checkFidelity(PAGES, breakDoc);
  console.assert(
    breakReport.missing.some((m) => m.kind === "boundary"),
    "wrong pageBreak count should produce a boundary miss, got " + JSON.stringify(breakReport.missing)
  );

  // 5. Table value preserved as text (representation change) -> does NOT fail on row count.
  const tableDoc = makeDoc();
  const text = "Northstar Robotics signed an agreement. Total amount Rs 1,00,000. The client shall provide all required brand assets before development begins. Signature FOUNDER";
  tableDoc.elements = [
    { id: "t", type: "text", content: text, position: { x: 0, y: 0, unit: "mm" } },
  ];
  const tableReport = checkFidelity(PAGES, tableDoc);
  console.assert(tableReport.ok, "same values as prose (not table) should pass, got " + JSON.stringify(tableReport.missing));

  console.log("fidelity-check-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/fidelity-check-smoke.ts`
Expected: FAIL — `checkFidelity` is not exported.

- [ ] **Step 3: Implement `checkFidelity`**

Append to `src/server/import/fidelity.ts`:

```ts
const MIN_PHRASE_WORDS = 5;
const PHRASE_COVERAGE = 0.5;

export function checkFidelity(
  sourcePages: SourcePage[],
  document: DocumentSchema
): FidelityReport {
  const missing: MissingContent[] = [];
  const normDoc = normalizeText(extractAllText(document));

  // Layer 1: critical terms.
  for (const t of extractCriticalTerms(sourcePages)) {
    const normTerm = normalizeText(t.term);
    if (normTerm && !normDoc.includes(normTerm)) {
      missing.push({ term: t.term, sourcePage: t.sourcePage, kind: t.kind });
    }
  }

  // Layer 2: text coverage (substantial phrase drop detection).
  const docTokens = new Set(normDoc.split(" ").filter(Boolean));
  for (const page of sourcePages) {
    const sentences = page.text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      const norm = normalizeText(sentence);
      const words = norm.split(" ").filter(Boolean);
      if (words.length < MIN_PHRASE_WORDS) continue;
      const matched = words.filter((w) => docTokens.has(w)).length;
      const coverage = matched / words.length;
      if (coverage < PHRASE_COVERAGE) {
        missing.push({ term: sentence, sourcePage: page.pageNumber, kind: "phrase" });
      }
    }
  }

  // Page boundaries: N source pages => exactly N-1 top-level pageBreak.
  const breaks = document.elements.filter((e) => e.type === "pageBreak").length;
  const expected = Math.max(0, sourcePages.length - 1);
  if (breaks !== expected) {
    missing.push({
      term: `expected ${expected} pageBreak boundaries, found ${breaks}`,
      sourcePage: null,
      kind: "boundary",
    });
  }

  return { ok: missing.length === 0, missing };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/fidelity-check-smoke.ts`
Expected: PASS — `fidelity-check-smoke OK` (all 5 assertions pass).

- [ ] **Step 5: Commit**

```bash
git add src/server/import/fidelity.ts scripts/fidelity-check-smoke.ts
git commit -m "feat(import): checkFidelity with text coverage and boundary checks"
```

---

### Task 4: Gemini provider — drop required `position`, add configurable `maxOutputTokens`

**Files:**
- Modify: `src/server/ai/gemini.ts`

- [ ] **Step 1: Remove `position` from flow-element `required` arrays**

Edit `src/server/ai/gemini.ts`. For each flow element schema, remove `position` from its `required` array while **keeping** `position` in `properties`:

- `HEADING_SCHEMA` (line 309): `required: ["id", "type", "content", "position"]` → `["id", "type", "content"]`
- `TEXT_SCHEMA` (line 321): `required: ["id", "type", "content", "position"]` → `["id", "type", "content"]`
- `FIELD_SCHEMA` (line 335): `required: ["id", "type", "label", "key", "position"]` → `["id", "type", "label", "key"]`
- `IMAGE_SCHEMA` (line 348): `required: ["id", "type", "src", "position"]` → `["id", "type", "src"]`
- `DIVIDER_SCHEMA` (line 359): `required: ["id", "type", "position"]` → `["id", "type"]`
- `BULLETLIST_SCHEMA` (line 380): `required: ["id", "type", "items", "position"]` → `["id", "type", "items"]`
- `TABLE_SCHEMA` (line 392): `required: ["id", "type", "rows", "position"]` → `["id", "type", "rows"]`

Leave `SECTION_SCHEMA`, `PAGEBREAK_SCHEMA`, and the container schemas unchanged. `position` stays in `properties` so documents that still carry it validate.

- [ ] **Step 2: Add configurable `maxOutputTokens` to `generationConfig`**

Edit `src/server/ai/gemini.ts`. Inside the `callModel` method, before building `payload`, read the env value:

```ts
    const maxOutputTokens = Number(
      process.env.GEMINI_IMPORT_MAX_OUTPUT_TOKENS ?? 16384
    );
```

Then in `generationConfig` add the field:

```ts
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        maxOutputTokens,
      },
```

- [ ] **Step 3: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 4: Commit**

```bash
git add src/server/ai/gemini.ts
git commit -m "fix(ai): drop required flow position, configurable max output tokens"
```

---

### Task 4b: Zod `position` optional + `normalizeDocument` (schema boundary)

The Gemini response schema now allows omitting `position` (Task 4). For that to work safely, the zod schema must also accept elements without `position`, and the app must normalize missing positions to a default before documents reach the editor. The editor (`PropertiesPanel.tsx`) reads `element.position.x` unconditionally, so the **internal** model must guarantee `position` while the **input** model is permissive.

**Files:**
- Modify: `src/domain/schema.ts`
- Modify: `src/domain/validation.ts`
- Modify: `src/components/editor/PropertiesPanel.tsx` (defensive `position?` reads — required because making `position` optional propagates `position?` into the shared `DocumentElement` type)
- Create: `scripts/normalize-document-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/normalize-document-smoke.ts`:

```ts
import { normalizeDocument } from "../src/domain/validation";

function main() {
  const doc = {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      // No position: should get default.
      { id: "t1", type: "text", content: "hello" },
      // Has position: must be preserved unchanged.
      { id: "t2", type: "text", content: "world", position: { x: 12, y: 34, unit: "mm" } },
      // Nested in a section: child without position should get default.
      {
        id: "sec", type: "section", title: "S", children: [
          { id: "h1", type: "heading", content: "Head" },
          { id: "img", type: "image", src: "x.png" },
        ],
      },
      // pageBreak and section carry no position by design.
      { id: "pb", type: "pageBreak" },
    ],
  } as any;

  const out = normalizeDocument(doc);

  const el = (id: string) => out.elements.find((e) => "id" in e && e.id === id) as any;

  const t1 = el("t1");
  console.assert(t1.position && t1.position.x === 0 && t1.position.y === 0 && t1.position.unit === "mm",
    "text without position should be normalized to {x:0,y:0,unit:mm}");

  const t2 = el("t2");
  console.assert(t2.position.x === 12 && t2.position.y === 34,
    "existing position must be preserved unchanged");

  const sec = el("sec");
  console.assert(sec.position === undefined, "section should not get a position");
  const h1 = sec.children.find((c: any) => c.id === "h1");
  console.assert(h1.position && h1.position.x === 0 && h1.position.y === 0,
    "nested heading without position should be normalized");
  const img = sec.children.find((c: any) => c.id === "img");
  console.assert(img.position && img.position.x === 0 && img.position.y === 0,
    "image without position should get default so editor works");

  const pb = el("pb");
  console.assert(pb.position === undefined, "pageBreak should not get a position");

  console.log("normalize-document-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/normalize-document-smoke.ts`
Expected: FAIL — `normalizeDocument` is not exported from `validation.ts`.

- [ ] **Step 3: Make zod `position` optional**

Edit `src/domain/schema.ts`. Replace `const baseStyle = { position: PositionSchema, style: StyleSchema.optional() };` with:

```ts
const baseStyle = { position: PositionSchema.optional(), style: StyleSchema.optional() };
```

This makes `position` optional for heading, text, field, image, divider, bulletList, and table. `section` and `pageBreak` already have no position.

- [ ] **Step 4: Implement `normalizeDocument`**

Edit `src/domain/validation.ts`. Add an import for the element types and the function:

```ts
import { DocumentSchema } from "./schema";
import type { DocumentElement } from "./schema";
```

Append:

```ts
const DEFAULT_POSITION = { x: 0, y: 0, unit: "mm" as const };

function normalizeElementPosition<T extends DocumentElement>(el: T): T {
  if (el.type === "pageBreak" || el.type === "section") return el;
  if (!el.position) {
    return { ...el, position: { ...DEFAULT_POSITION } } as T;
  }
  return el;
}

export function normalizeDocument(input: DocumentSchema): DocumentSchema {
  return {
    ...input,
    elements: input.elements.map((el) =>
      el.type === "section"
        ? { ...el, children: el.children.map(normalizeElementPosition) }
        : normalizeElementPosition(el)
    ),
  };
}
```

`normalizeDocument` walks top-level elements and section children. It only fills `position` where it is missing; existing positions are left untouched. `pageBreak` and `section` are never given a position. The internal `DocumentSchema` returned guarantees every flow element (heading/text/field/image/divider/bulletList/table) has a `position`.

- [ ] **Step 5: Wire normalization into `parseDocument`**

Edit `src/domain/validation.ts`. Update `parseDocument` so that every accepted document is normalized before being returned:

```ts
export function parseDocument(input: unknown): ValidationResult {
  const res = DocumentSchema.safeParse(input);
  if (!res.success) return { ok: false, errors: res.error.issues.map((i) => i.message) };
  return { ok: true, data: normalizeDocument(res.data) };
}
```

This guarantees the app and editor always receive documents with `position` on flow elements, regardless of whether the AI/generated input carried it. Because `position` is now optional in zod, imports that omit it still validate and are normalized rather than rejected.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx tsx scripts/normalize-document-smoke.ts`
Expected: PASS — `normalize-document-smoke OK`.

- [ ] **Step 7: Verify no downstream regression**

Run: `npx tsc --noEmit`
Expected: no type errors. Making `position` optional in zod propagates `position?` into the shared `DocumentElement` type, so `PropertiesPanel.tsx` (lines 240/251) needs a defensive fallback. Update the X/Y reads and the change handler:

```tsx
value={element.position?.x ?? 0}
onChange={(e) =>
  onChange({ ...element, position: { ...(element.position ?? { x: 0, y: 0, unit: "mm" }), x: Number(e.target.value) } })
}
```

(repeat for Y at line 251). This is required for type correctness; the runtime guarantee that `position` exists is still enforced by `normalizeDocument` at the parse boundary.

- [ ] **Step 8: Commit**

```bash
git add src/domain/schema.ts src/domain/validation.ts scripts/normalize-document-smoke.ts
git commit -m "feat(domain): optional position input, normalize to default internally"
```

---

### Task 5: OpenRouter provider — configurable `max_tokens`

**Files:**
- Modify: `src/server/ai/openrouter.ts`

- [ ] **Step 1: Read `max_tokens` from env**

Edit `src/server/ai/openrouter.ts`. Replace line 30 `max_tokens: 8000,` with:

```ts
        max_tokens: Number(
          process.env.OPENROUTER_IMPORT_MAX_TOKENS ?? 16384
        ),
```

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/server/ai/openrouter.ts
git commit -m "fix(ai): configurable OpenRouter max_tokens for import"
```

---

### Task 6: `importPdf` retry contract + observability

**Files:**
- Modify: `src/server/import/fidelity.ts` (add `buildRetryPrompt`)
- Modify: `src/server/import/pdf.ts`
- Create: `scripts/import-retry-smoke.ts`

- [ ] **Step 1: Write the failing test**

Create `scripts/import-retry-smoke.ts`:

```ts
import { buildRetryPrompt } from "../src/server/import/fidelity";

function main() {
  const missing = [
    { term: "RAGHU", sourcePage: 11, kind: "name" },
    { term: "Total amount Rs 1,00,000 payable by the client before project commencement.", sourcePage: 8, kind: "phrase" },
  ];
  const retry = buildRetryPrompt("IMPORT MODE ... source pages ...", missing);

  console.assert(retry.includes("RETRY"), "retry prompt should be marked RETRY");
  console.assert(retry.includes('name: "RAGHU"'), "retry should name the RAGHU miss");
  console.assert(retry.includes("(page 11)"), "retry should include source page 11");
  console.assert(retry.includes("page 8"), "retry should include source page 8");
  console.assert(retry.includes("Reconstruct it fully"), "retry should instruct full reconstruction");
  console.log("import-retry-smoke OK");
}

main();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/import-retry-smoke.ts`
Expected: FAIL — `buildRetryPrompt` is not exported.

- [ ] **Step 3: Implement `buildRetryPrompt`**

Append to `src/server/import/fidelity.ts`:

```ts
export function buildRetryPrompt(
  originalPrompt: string,
  missing: MissingContent[]
): string {
  const list = missing
    .map((m) => `- ${m.kind}: "${m.term}" (page ${m.sourcePage ?? "unknown"})`)
    .join("\n");
  return `${originalPrompt}

RETRY: The previous reconstruction was incomplete. The following source content was NOT preserved. Reconstruct it fully, verbatim where possible:
${list}

Output the complete document again, including ALL of the content above and every section from the original source.`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/import-retry-smoke.ts`
Expected: PASS — `import-retry-smoke OK`.

- [ ] **Step 5: Rewrite `importPdf` with the retry contract and observability**

Edit `src/server/import/pdf.ts`:

1. Add imports and the new result type at the top:

```ts
import {
  checkFidelity,
  buildRetryPrompt,
  type FidelityReport,
  type MissingContent,
} from "@/server/import/fidelity";
```

2. Add the exported result type after the `PdfPage` interface:

```ts
export type ImportResult =
  | { status: "ok"; document: DocumentSchema }
  | {
      status: "fidelity_failed";
      document: DocumentSchema;
      missing: MissingContent[];
    };
```

3. Replace the `importPdf` function body:

```ts
export async function importPdf(
  buffer: Uint8Array | ArrayBuffer
): Promise<ImportResult> {
  const allPages = await extractPagesFromPdf(buffer);
  const totalChars = allPages.reduce((n, p) => n + p.text.length, 0);
  if (totalChars < MIN_TEXT_CHARS) {
    throw new Error(
      "This appears to be a scanned or image-only PDF. OCR is not supported yet."
    );
  }

  let pages: PdfPage[] = [];
  let used = 0;
  for (const p of allPages) {
    if (used + p.text.length > MAX_TEXT_CHARS && pages.length > 0) break;
    pages.push(p);
    used += p.text.length;
  }
  const truncated = allPages.length > pages.length;

  const prompt = buildImportPrompt(pages, truncated);

  const runImport = async (p: string): Promise<DocumentSchema> => {
    const doc = await makeProvider().importDocument(p);
    const validated = parseDocument(doc);
    if (!validated.ok) {
      throw new Error("AI returned an invalid document: " + validated.errors.join("; "));
    }
    return validated.data;
  };

  let document = await runImport(prompt);
  let report = checkFidelity(pages, document);

  let usedRetry = false;
  if (!report.ok) {
    usedRetry = true;
    const retryPrompt = buildRetryPrompt(prompt, report.missing);
    document = await runImport(retryPrompt);
    report = checkFidelity(pages, document);
  }

  const inputTokens = Math.round(used / 4);
  console.log(
    `[importPdf] sourcePages=${pages.length} sourceChars=${used} ` +
      `estimatedInputTokens=${inputTokens} fidelityStatus=${report.ok ? "ok" : "fidelity_failed"} ` +
      `retry=${usedRetry} missing=${JSON.stringify(report.missing)}`
  );

  if (!report.ok) {
    return { status: "fidelity_failed", document, missing: report.missing };
  }
  return { status: "ok", document };
}
```

- [ ] **Step 6: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 7: Commit**

```bash
git add src/server/import/fidelity.ts src/server/import/pdf.ts scripts/import-retry-smoke.ts
git commit -m "feat(import): fidelity retry contract and observability"
```

---

### Task 7: Update the import API route to the `ImportResult` shape

**Files:**
- Modify: `src/app/api/pdf/import/route.ts`

- [ ] **Step 1: Update the route response**

Edit `src/app/api/pdf/import/route.ts`. Replace line 51-52:

```ts
    const result = await importPdf(buffer);
    if (result.status === "ok") {
      return NextResponse.json({ ok: true, document: result.document });
    }
    return NextResponse.json({
      ok: true,
      status: "fidelity_failed",
      document: result.document,
      missing: result.missing,
    });
```

A `fidelity_failed` result returns HTTP 200 so the document and its missing-content report reach the frontend for review.

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/pdf/import/route.ts
git commit -m "feat(api): return fidelity_failed import result shape"
```

---

### Task 7b: Frontend surfaces the fidelity warning

The API route now returns `{ ok: true, status: "fidelity_failed", document, missing }` (HTTP 200). But the only client consumer, `src/components/editor/ImportPdfModal.tsx`, checks `if (!res.ok || !data?.ok) throw` and then calls `onImported(data.document)` — so a `fidelity_failed` result is silently treated as a full success and the `missing` report is discarded. The design spec requires the frontend to present the missing-content report. This task closes that gap.

**Files:**
- Modify: `src/components/editor/ImportPdfModal.tsx`
- Modify: `src/components/editor/EditorApp.tsx` (if needed to pass a warning through)

- [ ] **Step 1: Update `handleImport` to detect `fidelity_failed`**

Edit `src/components/editor/ImportPdfModal.tsx`. Change the state and handler:

```tsx
const [warning, setWarning] = useState<string | null>(null);

const handleImport = async () => {
  setError(null);
  setWarning(null);
  setBusy(true);
  try {
    const form = new FormData();
    if (mode === "file") {
      if (!file) throw new Error("Choose a PDF file first.");
      form.append("file", file);
    } else {
      if (!url.trim()) throw new Error("Enter a PDF URL.");
      form.append("url", url.trim());
    }
    const res = await fetch("/api/pdf/import", { method: "POST", body: form });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error ?? "PDF import failed.");
    }
    if (data.status === "fidelity_failed") {
      setWarning(
        "Imported, but some content may be missing: " +
          (data.missing ?? []).map((m: any) => `${m.kind} "${m.term}"`).join("; ")
      );
    }
    onImported(data.document);
    onClose();
  } catch (e) {
    setError(e instanceof Error ? e.message : "PDF import failed.");
  } finally {
    setBusy(false);
  }
};
```

- [ ] **Step 2: Render the warning**

Edit the JSX to show the warning (place it next to the existing `error` line ~85):

```tsx
        {warning && <p className="text-amber-600 text-sm mb-3">{warning}</p>}
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
```

Note: the warning is set and then `onClose()` fires immediately, so the warning may flash before the modal unmounts. If `EditorApp` passes the warning through, show it there instead; otherwise a brief inline warning before close is acceptable. If `onClose` unmounts too quickly to be seen, pass the warning up via `onImported`'s caller instead (see Step 3 if needed).

- [ ] **Step 3 (only if the inline warning isn't visible): pass warning through `EditorApp`**

Read `src/components/editor/EditorApp.tsx` to see how `onImported` is handled. If the modal closes immediately and the warning is never seen, change `onImported` to also deliver a warning, or render the warning in `EditorApp` after import. Choose the minimal approach that makes the warning visible to the user. Document your choice.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/components/editor/ImportPdfModal.tsx src/components/editor/EditorApp.tsx
git commit -m "feat(ui): surface fidelity_failed warning on PDF import"
```

---

### Task 8: Integration test — `sow.pdf` fidelity invariant

**Files:**
- Create: `scripts/import-fidelity-smoke.ts`

- [ ] **Step 1: Write the integration test**

Create `scripts/import-fidelity-smoke.ts`:

```ts
import { readFileSync } from "node:fs";
import { checkFidelity } from "../src/server/import/fidelity";
import { extractPagesFromPdf } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const pages = await extractPagesFromPdf(buf);
  console.assert(pages.length === 11, "sow.pdf should have 11 pages, got " + pages.length);

  // Page 8 and 11 must expose the content the AI historically dropped.
  const page8 = pages[7].text.toUpperCase();
  const page11 = pages[10].text.toUpperCase();
  console.assert(page8.includes("₹") || page8.includes("RS") || page8.includes("PAYMENT"),
    "page 8 should contain commercial/amount content");
  console.assert(page11.includes("SIGNATURE") && (page11.includes("RAGHU") || page11.includes("FOUNDER")),
    "page 11 should contain signature values");

  // The deterministic check must run against these source pages without erroring.
  const report = checkFidelity(pages, {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [],
  } as any);
  console.assert(Array.isArray(report.missing), "checkFidelity should return a missing array");

  console.log(`pages=${pages.length}`);
  console.log("page8 preview:", JSON.stringify(page8.trim().slice(0, 120)));
  console.log("page11 preview:", JSON.stringify(page11.trim().slice(0, 120)));
  console.log("import-fidelity-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

This guards the deterministic pipeline (extraction, critical-term sources, boundary bookkeeping) without needing a live AI key. The real end-to-end import is Task 9.

- [ ] **Step 2: Run test to verify it passes**

Run: `npx tsx scripts/import-fidelity-smoke.ts`
Expected: PASS — prints `pages=11` and page previews, then `import-fidelity-smoke OK`.

- [ ] **Step 3: Commit**

```bash
git add scripts/import-fidelity-smoke.ts
git commit -m "test(import): sow.pdf fidelity sources invariant"
```

---

### Task 9: End-to-end import with fidelity (needs AI key, optional)

**Files:**
- Create: `scripts/import-fidelity-e2e.ts`

- [ ] **Step 1: Write the end-to-end test**

Create `scripts/import-fidelity-e2e.ts`:

```ts
import "dotenv/config";
import { readFileSync } from "node:fs";
import { importPdf } from "../src/server/import/pdf";
import { extractAllText } from "../src/server/import/fidelity";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const result = await importPdf(buf);

  console.log("status:", result.status);

  if (result.status === "fidelity_failed") {
    console.log("missing:", JSON.stringify(result.missing, null, 2));
    console.error("FAIL: import did not achieve fidelity");
    process.exit(1);
  }

  const text = extractAllText(result.document).toUpperCase();
  console.assert(text.includes("RAGHU") || text.includes("FOUNDER"),
    "signature values should be present, got:\n" + text.slice(0, 400));
  const breaks = result.document.elements.filter((e) => e.type === "pageBreak").length;
  console.assert(breaks === 10, `expected 10 pageBreak, got ${breaks}`);
  console.log(`e2e OK: status=ok, elements=${result.document.elements.length}, pageBreak=${breaks}`);
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

- [ ] **Step 2: Run the test (requires GEMINI_API_KEY or OPENROUTER_API_KEY)**

Run: `npx tsx scripts/import-fidelity-e2e.ts`
Expected: PASS — prints `status: ok`, then `e2e OK: status=ok, ... pageBreak=10`.

If no AI key is configured, skip this task and rely on Task 8's deterministic test plus a manual run.

- [ ] **Step 3: Commit (only if the test file is kept)**

```bash
git add scripts/import-fidelity-e2e.ts
git commit -m "test(import): end-to-end fidelity with retry"
```

---

## Self-Review

**Spec coverage:**
- Output-token root cause: required `position` dropped + configurable output limits → Tasks 4, 5 ✓
- `fidelity.ts` deterministic, page-aware check → Tasks 1, 2, 3 ✓
- **Recursive text extraction** (text inside section, table, bulletList, field, heading) → Task 1 `collectElementText` ✓
- Layer 1 critical terms (amount/date/name/label/keyword) → Task 2 ✓
- Layer 2 text coverage (substantial phrase drop) → Task 3 `checkFidelity` ✓
- Table/list counts are signals, not requirements; values preserved via prose passes → Task 3 assertion 5 ✓
- Page boundaries: N pages → N−1 breaks → Task 3 + Task 9 ✓
- Strict retry contract, never silent success → Task 6 ✓
- Targeted retry prompt names exact `{term, sourcePage, kind}` misses → Task 6 `buildRetryPrompt` ✓
- `ImportResult` API shape → Tasks 6, 7 ✓
- `fidelity_failed` returned (200) for review, not an exception → Task 7 ✓
- Observability logging → Task 6 `console.log` ✓
- Unit/integration/e2e tests → Tasks 1, 2, 3, 8, 9 ✓

**Placeholder scan:** No TODOs/TBDs. Every code step shows the complete code and expected output.

**Type consistency:**
- `checkFidelity(sourcePages, document): FidelityReport` defined Task 3, used in Tasks 6 and 8 ✓
- `extractCriticalTerms(sourcePages): {term, sourcePage, kind}[]` defined Task 2, used in Task 3 ✓
- `MissingContent {term, sourcePage, kind}` defined Task 1, used across Tasks 3, 6, 7, 9 ✓
- `buildRetryPrompt(originalPrompt, missing)` defined Task 6, used Task 6 ✓
- `ImportResult` defined Task 6, consumed Task 7 and Task 9 ✓
- `sourcePage` on `MissingContent` is `number | null` (null for boundary); retry prompt handles `?? "unknown"` ✓
- The `checkFidelity` return from Task 3 uses the same `FidelityReport` shape that Task 6 destructures as `report.ok` / `report.missing` ✓
