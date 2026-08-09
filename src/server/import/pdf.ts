import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { makeProvider } from "@/server/ai/provider";
import { parseDocument } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";
import {
  checkFidelity,
  buildRetryPrompt,
  type FidelityReport,
  type MissingContent,
} from "@/server/import/fidelity";

export const MAX_PDF_BYTES = 20 * 1024 * 1024; // 20MB
export const MAX_TEXT_CHARS = 50_000;
export const MIN_TEXT_CHARS = 50;

export interface PdfPage {
  pageNumber: number;
  text: string;
}

export type ImportResult =
  | { status: "ok"; document: DocumentSchema }
  | {
      status: "fidelity_failed";
      document: DocumentSchema;
      missing: MissingContent[];
    };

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
pageBreak elements must be top-level elements, not nested inside a section.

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
