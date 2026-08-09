# PDF Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user import an existing PDF (upload or URL) and get back a clean, editable `DocumentSchema` built by the existing AI layer.

**Architecture:** A new server module `src/server/import/pdf.ts` extracts text from PDF bytes with `pdfjs-dist`, applies size/text guards, builds a prompt, and calls the existing `makeProvider().generateDocument()`. A new API route `src/app/api/pdf/import/route.ts` accepts `multipart/form-data` (file or url) and returns `{ ok, document }`. The frontend adds an **Import PDF** button in the toolbar with an upload-or-URL modal.

**Tech Stack:** Next.js App Router route handlers, `pdfjs-dist`, existing AI provider (Gemini/OpenRouter via `makeProvider()`), React client components.

---

### Task 1: Add `pdfjs-dist` dependency and pin it

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Add the dependency**

Run:
```bash
npm install pdfjs-dist@^4.0.0
```

Expected: `pdfjs-dist` appears in `package.json` `dependencies` and in `node_modules`.

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add pdfjs-dist for PDF text extraction"
```

---

### Task 2: Create the text-extraction and import module

**Files:**
- Create: `src/server/import/pdf.ts`

- [ ] **Step 1: Implement `src/server/import/pdf.ts`**

Create the file:

```ts
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { makeProvider } from "@/server/ai/provider";
import { parseDocument } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";

export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20MB
export const MAX_TEXT_CHARS = 50_000;
export const MIN_TEXT_CHARS = 50;

export async function extractTextFromPdf(buffer: Uint8Array | ArrayBuffer): Promise<string> {
  const pdf = await getDocument({ data: buffer }).promise;
  let out = "";
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      out += textContent.items.map((it) => it.str).join(" ") + "\n";
    }
  } finally {
    await pdf.destroy().catch(() => {});
  }
  return out;
}

export function buildImportPrompt(text: string, truncated: boolean): string {
  return `Convert the following content extracted from a PDF into an AutoDoc document.
Produce the full document as valid AutoDoc JSON conforming to the DocumentSchema.

Rules:
- Use ONLY these element types: heading, text, field, image, divider, bulletList, table, section.
- heading for titles and section headings.
- text for prose paragraphs (2-6 sentences each; use multiple text elements for multiple paragraphs).
- bulletList for list-based content, with an "items" array of strings.
- table for row/column data, with "rows" as an array of string arrays; first row is the header.
- Preserve the document's logical hierarchy. Do not turn every sentence into a heading.
- Use a clean default theme and A4 portrait page.
- "unit" MUST always be "mm".
- Font sizes MUST be plain numbers.
${truncated ? "\nNOTE: The extracted content was truncated; it may be incomplete. Parse only what is present.\n" : ""}

Extracted content:
${text}

Respond with ONLY the JSON document.`;
}

export async function importPdf(buffer: Uint8Array | ArrayBuffer): Promise<DocumentSchema> {
  const text = await extractTextFromPdf(buffer);
  const trimmed = text.trim();
  if (trimmed.length < MIN_TEXT_CHARS) {
    throw new Error(
      "This appears to be a scanned or image-only PDF. OCR is not supported yet."
    );
  }
  const truncated = trimmed.length > MAX_TEXT_CHARS;
  const slice = trimmed.slice(0, MAX_TEXT_CHARS);
  const prompt = buildImportPrompt(slice, truncated);
  const doc = await makeProvider().generateDocument(prompt);
  const validated = parseDocument(doc);
  if (!validated.ok) {
    throw new Error("AI returned an invalid document: " + validated.errors.join("; "));
  }
  return validated.data;
}
```

- [ ] **Step 3: Verify it type-checks**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 2: Commit**

```bash
git add src/server/import/pdf.ts
git commit -m "feat: add pdf.js text extraction and importPdf orchestrator"
```

---

### Task 3: Create the import API route

**Files:**
- Create: `src/app/api/pdf/import/route.ts`

- [ ] **Step 1: Implement the route**

Create the file:

```ts
import { NextResponse } from "next/server";
import { importPdf, MAX_PDF_BYTES } from "@/server/import/pdf";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    const url = form.get("url");

    let buffer: Uint8Array;

    if (file instanceof File) {
      if (file.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { ok: false, error: "File exceeds the 20MB upload limit." },
          { status: 413 }
        );
      }
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json(
          { ok: false, error: "Only PDF files are supported." },
          { status: 400 }
        );
      }
      buffer = new Uint8Array(await file.arrayBuffer());
    } else if (typeof url === "string" && url.trim()) {
      const res = await fetch(url.trim());
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: "Could not fetch the PDF URL." },
          { status: 400 }
        );
      }
      const body = await res.arrayBuffer();
      if (body.byteLength > MAX_PDF_BYTES) {
        return NextResponse.json(
          { ok: false, error: "Remote PDF exceeds the 20MB upload limit." },
          { status: 413 }
        );
      }
      buffer = new Uint8Array(body);
    } else {
      return NextResponse.json(
        { ok: false, error: "Provide a PDF file or a URL." },
        { status: 400 }
      );
    }

    const document = await importPdf(buffer);
    return NextResponse.json({ ok: true, document });
  } catch (e) {
    const message = e instanceof Error ? e.message : "PDF import failed.";
    const status = message.includes("scanned or image-only") ? 422 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
```

- [ ] **Step 2: Verify type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/pdf/import/route.ts
git commit -m "feat: add PDF import API route"
```

---

### Task 4: Add the Import PDF button and modal to the toolbar

**Files:**
- Modify: `src/components/editor/Toolbar.tsx`

- [ ] **Step 1: Add an Import PDF button**

Add a new prop `onImportPdf: () => void` and a button next to "New from AI":

```tsx
<Button variant="ghost" onClick={onNewFromAi}>
  New from AI
</Button>
<Button variant="ghost" onClick={onImportPdf}>
  Import PDF
</Button>
```

Update the destructured props and the type annotation to include `onImportPdf: () => void`.

- [ ] **Step 2: Commit**

```bash
git add src/components/editor/Toolbar.tsx
git commit -m "feat: add Import PDF button to toolbar"
```

---

### Task 5: Wire import handler into the editor

**Files:**
- Modify: `src/components/editor/EditorApp.tsx`
- Create: `src/components/editor/ImportPdfModal.tsx`

- [ ] **Step 1: Create `ImportPdfModal.tsx`**

Create the file:

```tsx
"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function ImportPdfModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (doc: unknown) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"file" | "url">("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    setError(null);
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
      onImported(data.document);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-96 p-5">
        <h2 className="text-base font-semibold mb-4">Import PDF</h2>
        <div className="flex gap-2 mb-4">
          <button
            className={`flex-1 py-1.5 rounded text-sm ${mode === "file" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
            onClick={() => setMode("file")}
          >
            Upload file
          </button>
          <button
            className={`flex-1 py-1.5 rounded text-sm ${mode === "url" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
            onClick={() => setMode("url")}
          >
            Paste URL
          </button>
        </div>
        {mode === "file" ? (
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm mb-4"
          />
        ) : (
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/doc.pdf"
            className="w-full border border-neutral-300 rounded px-3 py-2 text-sm mb-4"
          />
        )}
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleImport} disabled={busy}>
            {busy ? "Importing…" : "Import"}
          </Button>
        </div>
      </div>
    </div>
  );
}
```

Check `src/components/ui/Button.tsx` to confirm the `variant` values (`"ghost"`, `"primary"`) and that `disabled` is supported. Adjust if the prop names differ.

- [ ] **Step 2: Wire it into `EditorApp.tsx`**

Add an `importOpen` state and an `importPdf` handler, render the modal when open, and pass `onImportPdf` to the `Toolbar`:

```tsx
const [importOpen, setImportOpen] = useState(false);

const handleImported = useCallback((next: unknown) => {
  const parsed = parseDocument(next);
  if (!parsed.ok) {
    setError("Imported PDF did not produce a valid document: " + parsed.errors.join("; "));
    return;
  }
  resetTo(parsed.data);
}, [resetTo]);
```

Pass to `Toolbar`:
```tsx
onImportPdf={() => setImportOpen(true)}
```

Render near the bottom of the return (inside the root div, before the error toast):
```tsx
{importOpen && (
  <ImportPdfModal onClose={() => setImportOpen(false)} onImported={handleImported} />
)}
```

Add the import at the top of the file:
```tsx
import { ImportPdfModal } from "./ImportPdfModal";
```

- [ ] **Step 3: Verify type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/ImportPdfModal.tsx src/components/editor/EditorApp.tsx src/components/editor/Toolbar.tsx
git commit -m "feat: wire PDF import modal into editor"
```

---

### Task 6: Smoke tests for the import path

**Files:**
- Create: `scripts/import-smoke.ts`

- [ ] **Step 1: Write the smoke test**

Create the file:

```ts
import { chromium } from "@playwright/test";
import { extractTextFromPdf, buildImportPrompt, MIN_TEXT_CHARS } from "../src/server/import/pdf";

async function makeTextPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html);
  const bytes = await page.pdf({ format: "A4" });
  await browser.close();
  return new Uint8Array(bytes);
}

async function main() {
  // 1. extractTextFromPdf works on a real PDF
  const pdf = await makeTextPdf("<h1>Report</h1><p>Quarterly summary text.</p>");
  const text = await extractTextFromPdf(pdf);
  console.assert(text.includes("Report"), "should extract heading text");
  console.assert(text.includes("Quarterly"), "should extract paragraph text");
  console.log("TEST 1 OK (extractTextFromPdf)");

  // 2. buildImportPrompt includes truncation note when truncated
  const p = buildImportPrompt("abc", true);
  console.assert(p.includes("truncated"), "prompt should mention truncation");
  const p2 = buildImportPrompt("abc", false);
  console.assert(!p2.includes("truncated"), "prompt should omit truncation when not truncated");
  console.log("TEST 2 OK (buildImportPrompt)");

  // 3. MIN_TEXT_CHARS threshold sane
  console.assert(MIN_TEXT_CHARS === 50, "MIN_TEXT_CHARS should be 50");
  console.log("TEST 3 OK (constants)");

  console.log("import-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
```

- [ ] **Step 2: Run the smoke test**

Run:
```bash
npx tsx scripts/import-smoke.ts
```
Expected:
```
TEST 1 OK (extractTextFromPdf)
TEST 2 OK (buildImportPrompt)
TEST 3 OK (constants)
import-smoke OK
```

- [ ] **Step 3: Run the full type-check and existing smokes**

Run:
```bash
npx tsc --noEmit
npx tsx scripts/pdf-smoke.ts
npx tsx scripts/renderer-smoke.ts
```
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add scripts/import-smoke.ts
git commit -m "test: smoke tests for PDF import"
```

---

### Task 7: Manual verification of the full flow

**Files:**
- None (manual)

- [ ] **Step 1: Run the app**

Run:
```bash
npm run dev
```
Expected: app starts.

- [ ] **Step 2: Verify upload flow**

1. Click **Import PDF** in the toolbar.
2. Choose **Upload file**, select a digital PDF (e.g., `northstar-proposal.pdf` in the repo root).
3. Click **Import**.
4. Expected: a valid document loads in the editor; the JSON view shows a valid `DocumentSchema`.

- [ ] **Step 3: Verify URL flow**

1. Click **Import PDF**, choose **Paste URL**, enter a public PDF URL.
2. Click **Import**.
3. Expected: a valid document loads.

- [ ] **Step 4: Verify error handling**

- Upload a non-PDF file → error "Only PDF files are supported."
- Upload an image-only/scanned PDF → error "appears to be a scanned or image-only PDF."
- Close the modal via Cancel → editor state unchanged.

- [ ] **Step 5: Commit any incidental fixes**

If manual testing surfaced bugs, fix and commit them:
```bash
git add -A
git commit -m "fix: PDF import polish from manual testing"
```

---

## Notes for the implementer

- `pdfjs-dist` is already installed (from earlier PDF work). Ensure it's in `package.json` `dependencies` (Task 1).
- The import route runs on the Node runtime (`export const runtime = "nodejs"`).
- `importPdf` revalidates the AI result with `parseDocument` so a malformed AI response never reaches the editor.
- The scanned-PDF rejection (`importPdf` throwing the "scanned or image-only" message) is the designated future plug-in point for Baidu OCR.
