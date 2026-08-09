import type { DocumentSchema, DocumentElement } from "@/domain/schema";

export interface SourcePage {
  pageNumber: number;
  text: string;
}

export type FidelityKind =
  | "amount"
  | "date"
  | "name"
  | "label"
  | "keyword"
  | "phrase"
  | "boundary";

export interface MissingContent {
  term: string;
  sourcePage: number | null;
  kind: FidelityKind;
}

export interface FidelityReport {
  ok: boolean;
  missing: MissingContent[];
}

export function normalizeText(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function extractAllText(document: DocumentSchema): string {
  const parts: string[] = [];
  for (const el of document.elements) {
    collectElementText(el, parts);
  }
  return parts.join(" ");
}

function collectElementText(el: DocumentElement, parts: string[]): void {
  switch (el.type) {
    case "heading":
    case "text":
      parts.push(el.content);
      break;
    case "field":
      parts.push(el.label);
      if (el.value) parts.push(el.value);
      break;
    case "bulletList":
      parts.push(...el.items);
      break;
    case "table":
      for (const row of el.rows) parts.push(...row);
      break;
    case "section":
      parts.push(el.title);
      for (const child of el.children) collectElementText(child, parts);
      break;
    default:
      break;
  }
}
