# Import PDF → Editable Document

Date: 2026-08-09

## Goal

Let a user import an existing PDF into AutoDoc and get back a clean, editable
`DocumentSchema` JSON that both the visual editor and AI agents can modify.

## Non-goals (v1)

- OCR for scanned/image-only PDFs (detected and rejected with a clear message;
  Baidu OCR is a future plug-in point).
- Preserving pixel-perfect visual fidelity / layout positions.
- Chunk-and-merge of documents longer than the extracted-text cap.

## Flow

1. User clicks **Import PDF** in the main toolbar.
2. User either uploads a file or pastes a URL.
3. `POST /api/pdf/import` receives the PDF bytes.
4. `pdf.js` extracts all page text.
5. Guards applied: 20MB upload cap, 50k-char extracted-text cap (with a
   truncation note appended), scanned-PDF detection (<50 chars → error).
6. Extracted text is built into a prompt and sent to the existing AI provider
   (`makeProvider().generateDocument(prompt)`).
7. Result is validated with `parseDocument` and returned as `{ ok: true, document }`.
8. Frontend calls `resetTo(result.document)` on success, `setError` on failure.

## Guards

| Guard | Value | Purpose |
|-------|-------|---------|
| Upload size | 20MB max | Memory guard at API boundary |
| Extracted text | 50k char cap | Controls AI token cost / context |
| Truncation note | appended to prompt | AI knows content was cut |
| Scanned detection | <50 chars → error | No garbage sent to AI |

## Components

### 1. `src/server/import/pdf.ts` (new)

- `extractTextFromPdf(buffer): Promise<string>` — pdf.js, all pages joined
  with newlines.
- `buildImportPrompt(text, truncated): string` — instructs AI to convert the
  extracted content into AutoDoc JSON, preserving structure
  (headings → `heading`, paragraphs → `text`, bullets → `bulletList`,
  tables → `table`). Includes truncation note when `truncated` is true.
- `importPdf(buffer): Promise<DocumentSchema>` — extract → apply 50k char cap →
  detect scanned (<50 chars → throw friendly error) →
  `makeProvider().generateDocument(prompt)` → validate.

### 2. `src/app/api/pdf/import/route.ts` (new)

- Accepts `multipart/form-data` with a `file` OR a `url` field.
- Enforces 20MB size limit and PDF content-type.
- For `url`, fetches the remote bytes.
- Calls `importPdf`, returns `{ ok: true, document }` or `{ ok: false, error }`.

### 3. `src/components/editor/Toolbar.tsx`

- Add **Import PDF** button next to "New from AI".
- Opens a small modal with two options: Upload file / Paste URL, plus
  Import and Cancel actions.

### 4. `src/components/editor/EditorApp.tsx`

- `importPdf` handler → `fetch` to `/api/pdf/import` → on success
  `resetTo(result.document)`; on failure `setError`.

## Conventions followed

- Response shape `{ ok, error }` matching `/api/ai/generate`.
- Existing `makeProvider()`, `parseDocument`, and `AiPanel`-style error toast.
- Reuses the AI document-composition rules already in the provider's system prompt.

## Dependencies

- `pdfjs-dist` (add to `package.json` dependencies).

## Error handling

- Non-PDF file → 400.
- File > 20MB → 413/400 with clear message.
- Scanned / no extractable text → 422 with "appears to be a scanned or
  image-only PDF; OCR is not supported yet."
- AI failure / invalid schema → 500 with provider error message.

## Testing

- `scripts/import-smoke.ts`:
  - digital PDF → valid `DocumentSchema`.
  - oversized extracted text → truncated, note appended.
  - scanned (blank text) → scanned-PDF error.
  - non-PDF / missing text → error.
- Manual: upload and URL flows in the editor.

## Out of scope (future)

- Baidu OCR for scanned PDFs (plug-in point: the scanned-detection error site).
- Chunk-and-merge for >50k-char documents.
- Layout / visual-fidelity preservation.
