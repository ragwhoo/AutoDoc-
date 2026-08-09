# Import Fidelity

Date: 2026-08-09

## Problem

Pagination now works (11 source pages → 10 `pageBreak` boundaries → 11 rendered
pages), but import fidelity is insufficient. The AI structures the source PDF
into AutoDoc JSON but still summarizes/omits substantive content despite the
IMPORT MODE prompt. Observed losses: page 8's detailed commercial terms
(₹ package amounts, payment obligations) and page 11's execution/signature
values (`RAGHU`, `FOUNDER`, signature/date fields).

## Root Cause

The failure is **output-token truncation**, not pagination:

1. **Wasted output tokens.** `RESPONSE_SCHEMA` (`src/server/ai/gemini.ts`)
   marks `position: {x,y,unit}` as **required** on nearly every element
   (heading, text, field, bulletList, table). The renderer ignores `position`
   for flow content (`flowStyle` in `renderer.ts` reads only typography).
   ~100 elements × ~35 chars = thousands of output tokens spent on unused data,
   leaving less budget for real content.
2. **No/limited output-token budget.** Gemini's `generationConfig` sets no
   `maxOutputTokens`; OpenRouter has a hard `max_tokens: 8000`
   (`openrouter.ts:30`). The verbose JSON output is ~9k+ tokens. When the model
   runs out of output budget it truncates the tail — cutting page-11 values and
   compressing mid-document detail (page 8). This explains run-to-run variance
   and why the *last* page loses content.

The goal is **content preservation + structural reconstruction**, not content
summarization. This feature adds a deterministic guardrail around the
probabilistic AI structuring step.

## Goal

Importing a PDF must produce a complete structured AutoDoc `DocumentSchema`
that preserves all substantive source content, in source order, at source page
boundaries. If fidelity is not achievable, the import must report a
`fidelity_failed` status rather than silently saving a lossy document.

## Non-goals

- OCR for scanned/image-only PDFs (unchanged).
- Pixel-perfect / visual fidelity (the exported PDF need not match the original
  layout yet; its substantive content must).
- An AI-based semantic fidelity judge (non-deterministic, extra cost).
- Changing the renderer or the `pageBreak` implementation.

## Approach

Fix the root cause (reduce output-token waste, raise configurable limits) and
add a deterministic, page-aware fidelity check with a strict targeted-retry
contract.

```
PDF
 → extractPagesFromPdf() → SourcePage[]
 → AI import → Structured DocumentSchema
 → Deterministic Fidelity Check
     ├── critical terms
     ├── text coverage
     ├── important values
     └── page boundaries
 → PASS → Document
 → FAIL → targeted retry
           → Fidelity Check
             ├── PASS → Document
             └── FAIL → { status: "fidelity_failed", document, missing }
```

## Components

### 1. Output-token fix (`src/server/ai/gemini.ts`, `src/server/ai/openrouter.ts`)

- **Gemini `RESPONSE_SCHEMA`:** remove `position` from the `required` arrays of
  flow elements (heading, text, field, bulletList, table). Keep `position` in
  the schema `properties` (optional) for backward compatibility with documents
  that carry it. `pageBreak` already has no position.
- **Configurable output limits** (env, not hard-coded):
  - `GEMINI_IMPORT_MAX_OUTPUT_TOKENS` (default `16384`)
  - `OPENROUTER_IMPORT_MAX_TOKENS` (default `16384`)
- Gemini's `generationConfig` gains `maxOutputTokens`; OpenRouter's `max_tokens`
  reads the env value.

### 2. Fidelity check (`src/server/import/fidelity.ts`, new)

Deterministic and page-aware.

```ts
export interface SourcePage {
  pageNumber: number;
  text: string;
}

export interface MissingContent {
  term: string;
  sourcePage: number | null;
  kind: "amount" | "date" | "name" | "label" | "keyword" | "phrase" | "boundary";
}

export interface FidelityReport {
  ok: boolean;
  missing: MissingContent[];
}

export function checkFidelity(
  sourcePages: SourcePage[],
  document: DocumentSchema
): FidelityReport;
```

**Layer 1 — critical terms** (via regex heuristics over the source text):
- Currency amounts (`₹\d+`, `\$\d+`, `\d+,\d{3}`) and numbers with units.
- Dates (`9 July 2026`, `10 August 2026`, `JULY 2026`).
- Labeled fields: `NAME:` / `REPRESENTATIVE NAME:` / `TITLE:` / `SIGNATURE:` /
  `DATE:` → the value after the label.
- Deliverable / legal keywords (SIGNATURE, EXCLUSION, DELIVERABLE, PAYMENT,
  CARE PLAN, MASTER SERVICE AGREEMENT, etc.).

**Layer 2 — text coverage:** normalize both source text and the concatenated
generated JSON content (lowercase, strip punctuation/whitespace), then diff to
identify substantial missing phrases/chunks (e.g. a dropped clause like
"technical information"). A lightweight phrase-chunk comparison; no AI call.

**Table/list handling:** row/item **counts are signals, not hard requirements**.
Verify critical cell values and important row/item content survive; do not fail
purely on representation changes (a table may legitimately become text + table).

**Page boundaries:** every source page must contribute substantive content to
the output; N source pages → exactly N−1 `pageBreak` boundaries; the final page
(N) content must be present.

### 3. Strict retry contract (`src/server/import/pdf.ts`)

```
First attempt
 → fidelity check
   PASS → accept
   FAIL → targeted retry (prompt names exact {term, sourcePage, kind} misses)
           → fidelity check
             PASS → accept
             FAIL → return { status: "fidelity_failed", document, missing }
```

A failed retry is **never** silently saved as a successful import. The API
returns `{ status: "fidelity_failed", document, missing }` so AutoDoc has a
trustworthy contract and the user can review.

The targeted retry prompt lists the specific missed terms and their source
pages (e.g. `Missing "Raghu" (name) on page 11; reconstruct fully`), so the
reconstruction is focused.

### 4. JSON structuring stays mandatory

The output is always a full structured `DocumentSchema` (section, heading,
text, field, image, divider, bulletList, table, pageBreak). Fidelity runs on
the structured content. Import never bypasses JSON by storing raw PDF text as a
single text block.

### 5. Observability

Log per import:
- source pages, source chars
- estimated input tokens, max output tokens
- actual output tokens (when the provider reports them)
- fidelity status
- whether a retry was used
- final `MissingContent[]` if not ok

## API shape

`importPdf` returns:

```ts
type ImportResult =
  | { status: "ok"; document: DocumentSchema }
  | { status: "fidelity_failed"; document: DocumentSchema; missing: MissingContent[] };
```

The import route (`src/app/api/pdf/import/route.ts`) returns the matching shape.
A `fidelity_failed` result is a 200 with `status` set (the document is still
editable for inspection) — or a configurable failure; default is to return it
for review.

## Error handling

- AI failure / invalid schema → unchanged (500 with provider error).
- Scanned/image-only PDF → unchanged (422).
- `fidelity_failed` after retry → returned as a structured result, not an
  exception, so the frontend can present the missing-content report.

## Testing

- **Unit (`extractCriticalTerms`):** finds amounts/dates/label values/keywords
  from `sow.pdf` source pages 8 and 11.
- **Unit (`checkFidelity`):** flags a document that dropped `RAGHU`, `FOUNDER`,
  amounts, or a substantive phrase; passes a complete document; does NOT fail on
  a table that changed row representation while preserving cell values.
- **Integration:** import `sow.pdf` → fidelity `ok` (RAGHU, FOUNDER, ₹ amounts,
  SIGNATURE present) after retry if needed.
- **E2E (AI key):** full import; final document substantive content matches the
  source.

## Conventions followed

- Reuses `extractPagesFromPdf`, `buildImportPrompt`, `makeProvider`,
  `parseDocument`, and the existing import route.
- Env-based limits read via the existing `getServerEnv`/`process.env` pattern.
- New `fidelity.ts` module keeps a single clear responsibility.

## Out of scope (future)

- Chunk-and-merge for >50k-char documents.
- AI semantic fidelity judging.
- Visual fidelity.
