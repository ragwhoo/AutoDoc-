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

`pageBreak` is a **semantic flow element** — it carries no visual styling and no
geometry. It must NOT allow `position`, `width`, `height`, or style. Add it to
the discriminated unions (`ElementSchema` and `DocumentElementSchema`):

```ts
export const PageBreakElement = z.object({
  id: z.string().min(1),
  type: z.literal("pageBreak"),
});
```

Registered without `baseStyle` so it cannot carry position/styling. Example:

```json
{ "id": "page-break-2", "type": "pageBreak" }
```

`parseDocument` accepts it automatically once registered.

## Renderer (`src/server/renderer/renderer.ts`)

Handle `pageBreak` in `renderElement` — non-visual, flow-based only:

```ts
case "pageBreak":
  return `<div data-el="${esc(el.id)}" style="break-before:page;"></div>`;
```

**The existing natural CSS pagination is left untouched.** The model becomes:

- Normal generated document → natural CSS pagination.
- Imported document → natural CSS pagination + explicit source-page breaks.

## Import — content preservation (`src/server/import/pdf.ts`)

`extractTextFromPdf` already reads every page; keep it. Fix the prompt so the
model transcribes all content instead of summarizing.

**Import mode is explicitly different from generation mode.** There are now two
distinct AI jobs:

- **Generate** ("Create a professional document from this context.") — the AI
  may reorganize, improve, and structure.
- **Import** ("Reconstruct this existing document.") — the AI must NOT summarize.

Build a **page-aware prompt** that labels each source page and instructs
reconstruction:

```
IMPORT MODE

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

Use:

----- PAGE 1 -----
[source content]

----- PAGE 2 -----
[source content]

...

Do not emit PAGE markers into the final document content.
They are structural instructions only.

Do not emit a pageBreak before PAGE 1.
Do not emit a pageBreak after the final page.
Do not emit consecutive pageBreak elements.
Do not create empty pages.
```

**Page-break policy:** Do not blindly add a break after every page. A source
page's content may naturally spill across rendered pages; the `pageBreak`
marks only the *source-page boundary*. Never produce leading, trailing,
duplicate, or consecutive breaks, and never create empty pages.

Keep the existing 50k-char cap and truncation note, but retain `PAGE N` markers
for the pages that fit.

## AI providers (`gemini.ts`, `openrouter.ts`)

- `importDocument`: use the IMPORT MODE prompt above — document the `pageBreak`
  element type and instruct preserving all pages' content with exactly one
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

- **Unit (schema):** a `DocumentSchema` with a `pageBreak` element validates;
  the parsed `pageBreak` type carries only `id` and `type` (no `position`/`style`).
- **Unit (renderer):** `renderElement` emits `break-before:page` for `pageBreak`
  and no other markup.
- **Integration (import invariant):** for an 11-page source PDF →
  11 source page markers → exactly **10** `pageBreak` elements (N pages have
  N-1 boundaries) → all source-page content represented, with no leading,
  trailing, duplicate, or consecutive breaks.
- **Integration (final-page content):** import `sow.pdf`; assert the imported
  document contains page-11 signature content (`SIGNATURES` / representative
  name) and that the pageBreak structure reaches the final section — proving
  the AI did not summarize away the tail end.
- **Render:** a doc containing a `pageBreak` produces a PDF with more than one
  page.

## Conventions followed

- Reuses `makeProvider()`, `parseDocument`, and the existing import/route flow.
- Extends the existing `ElementSchema` discriminated union rather than
  introducing a parallel mechanism.

## Out of scope (future)

- Chunk-and-merge for >50k-char documents.
- Layout / visual-fidelity preservation.
