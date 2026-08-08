import type { DocumentSchema } from "@/domain/schema";

const KEY = "autodoc-document";

export function loadStored(): { document: DocumentSchema; updatedAt: string } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.document) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStored(document: DocumentSchema): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ document, updatedAt: new Date().toISOString() })
    );
  } catch {
    /* ignore quota/private-mode errors */
  }
}

export function clearStored(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
