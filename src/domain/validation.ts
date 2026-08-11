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
  const theme = { ...input.theme };
  const base = theme.fontFamily || "Inter";
  if (!theme.headingFont) theme.headingFont = base;
  if (!theme.subheadingFont) theme.subheadingFont = base;
  if (!theme.bodyFont) theme.bodyFont = base;
  theme.typography = theme.typography ?? {};
  for (const role of ["heading", "subheading", "body"] as const) {
    theme.typography[role] = theme.typography[role] ?? {};
  }
  return {
    ...input,
    theme,
    elements: input.elements.map((el) =>
      el.type === "section"
        ? { ...el, children: el.children.map(normalizeElementPosition) }
        : normalizeElementPosition(el)
    ),
  };
}

function migrateTextRoles(input: unknown): unknown {
  if (input == null || typeof input !== "object") return input;
  const root = input as { elements?: unknown };
  if (!Array.isArray(root.elements)) return input;
  const migrateEl = (el: unknown): Record<string, unknown> => {
    if (el && typeof el === "object" && !Array.isArray(el)) {
      const obj = el as Record<string, unknown>;
      if (obj.type === "heading") {
        return { ...obj, type: "text", role: "heading" };
      }
      if (obj.type === "text" && obj.role === undefined) {
        return { ...obj, role: "body" };
      }
      if (obj.type === "section" && Array.isArray(obj.children)) {
        return { ...obj, children: obj.children.map(migrateEl) };
      }
    }
    return el as Record<string, unknown>;
  };
  return { ...root, elements: root.elements.map(migrateEl) };
}

export function parseDocument(input: unknown): ValidationResult {
  const migrated = migrateTextRoles(input);
  const res = DocumentSchema.safeParse(migrated);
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
