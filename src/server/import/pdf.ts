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
  const note = truncated
    ? "\nNOTE: The extracted content was truncated; it may be incomplete. Parse only what is present.\n"
    : "";
  return `${note}${text}`;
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
  const doc = await makeProvider().importDocument(prompt);
  const validated = parseDocument(doc);
  if (!validated.ok) {
    throw new Error("AI returned an invalid document: " + validated.errors.join("; "));
  }
  return validated.data;
}
