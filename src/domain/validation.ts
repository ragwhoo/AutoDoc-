import { DocumentSchema } from "./schema";

export type ValidationResult =
  | { ok: true; data: DocumentSchema }
  | { ok: false; errors: string[] };

export function parseDocument(input: unknown): ValidationResult {
  const res = DocumentSchema.safeParse(input);
  if (res.success) return { ok: true, data: res.data };
  return { ok: false, errors: res.error.issues.map((i) => i.message) };
}

export function parseJson(raw: string): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ["The AI response was not valid JSON."] };
  }
  return parseDocument(parsed);
}
