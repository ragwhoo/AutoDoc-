# Multi-Page Document Output

Date: 2026-08-09

## Problem

Importing a multi-page PDF (e.g. an 11-page SOW) currently produces a document
that loses page structure and content density. The AI import prompt condenses
the source pages into a short summary that fits a single rendered page.

Investigation showed the renderer already paginates correctly via CSS flow
(`renderer.ts` emits `@page { size: A4 }`; `pdf.ts` calls Playwright
`page.pdf({ format: "A4", preferCSSPageSize: true })`), so overflowing content
already splits onto multiple A4 pages. The failure is therefore **content loss
during import**, not a rendering/pagination defect.

## Goal

Importing a multi-page PDF must preserve the source document's full content
across multiple output pages, with a page break at each source-page boundary.

## Non-goals

- OCR for scanned/image-only PDFs (unchanged; still rejected).
- Pixel-perfect layout / positional fidelity.
- A `pages[]` array schema (breaking change) — rejected in favor of a
  backward-compatible `pageBreak` element.
- Chunk-and-merge of documents exceeding the extracted-text cap (unchanged).

## Approach

Flat `elements` array plus a new **`pageBreak`** element type. Backward
compatible: existing documents without `pageBreak` render unchanged.

## Schema (`src/domain/schema.ts`)

Add a new element to the discriminated unions (`ElementSchema` and
`DocumentElementSchema`):

```ts
export const PageBreakElement = z.object({
  id: z.string().min(1),
  type: z.literal("pageBreak"),
  ...baseStyle,
});
```

`baseStyle` (position/style) is optional and normally omitted; a `pageBreak`
carries no content. `parseDocument` accepts it automatically once registered.

## Renderer (`src/server/renderer/renderer.ts`)

Handle `pageBreak` in `renderElement`:

```ts
case "pageBreak":
  return `<div data-el="${esc(el.id)}" style="break-before:page;page-break-before:always;"></div>`;
```

Forces following content onto a new page. Content continues to flow across pages
as today; breaks occur only where the AI placed them.

## Import — content preservation (`src/server/import/pdf.ts`)

`extractTextFromPdf` already reads every page; keep it. Fix the prompt so the
model transcribes all content instead of summarizing:

- Build a **page-aware prompt**: prefix each page's text with a `----- PAGE N
  -----` marker (N = 1-based).
- Instruct the model to transcribe all content (headings/paragraphs/lists/
  tables) and emit a `pageBreak` element at each page transition.
- Keep the existing 50k-char cap and truncation note, but retain `PAGE N`
  markers for the pages that fit.

## AI providers (`gemini.ts`, `openrouter.ts`)

- `importDocument`: update the prompt text to (a) document the `pageBreak`
  element type and (b) instruct preserving all pages' content with a
  `pageBreak` at each transition.
- Add `pageBreak` to the element-type list in the shared system prompt and to
  the JSON response schema so structured output can emit it.

## Validation

`parseDocument` is zod-based (`domain/validation.ts`); it accepts `pageBreak`
automatically once the schema registers it. No change required (verify).

## Error handling

- Unchanged from the existing import flow (20MB cap, scanned-PDF detection,
  AI/schema failures).
- Truncated import still preserves page markers for pages that fit.

## Testing

- **Unit (schema):** a `DocumentSchema` with a `pageBreak` element validates.
- **Unit (renderer):** `renderElement` emits `break-before:page` for `pageBreak`.
- **Integration (import):** import `sow.pdf` (11 pages) → returned schema
  contains `pageBreak` elements and text from page 11 (`SIGNATURES`) —
  proving no content loss.
- **Render:** a doc containing a `pageBreak` produces a PDF with more than one
  page.

## Conventions followed

- Reuses `makeProvider()`, `parseDocument`, and the existing import/route flow.
- Extends the existing `ElementSchema` discriminated union rather than
  introducing a parallel mechanism.

## Out of scope (future)

- Chunk-and-merge for >50k-char documents.
- Layout / visual-fidelity preservation.
