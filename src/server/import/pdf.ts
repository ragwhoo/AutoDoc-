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
      out +=
        textContent.items
          .map((it) => ("str" in it ? (it as { str: string }).str : ""))
          .join(" ") + "\n";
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
