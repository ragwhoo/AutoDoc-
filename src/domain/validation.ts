import { DocumentSchema } from "./schema";
import type { DocumentElement } from "./schema";

export type ValidationResult =
  | { ok: true; data: DocumentSchema }
  | { ok: false; errors: string[] };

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

export function parseDocument(input: unknown): ValidationResult {
  const res = DocumentSchema.safeParse(input);
  if (!res.success) return { ok: false, errors: res.error.issues.map((i) => i.message) };
  return { ok: true, data: normalizeDocument(res.data) };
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
