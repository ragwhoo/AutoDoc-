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

const AMOUNT_RE = /(?:₹|Rs\.?|Rs|INR|\$)\s?[\d,]+(?:\.\d+)?|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g;
const DATE_RE = /\b\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}\b/g;
const LABEL_RE = /\b(?:REPRESENTATIVE\s*NAME|NAME|TITLE|SIGNATURE|DATE)\s*[:.]\s*([^\n;]+)/gi;
const KEYWORDS = [
  "SIGNATURE", "SIGNATURES", "EXCLUSION", "EXCLUSIONS", "DELIVERABLE",
  "DELIVERABLES", "PAYMENT", "CARE PLAN", "MASTER SERVICE AGREEMENT",
  "TECHNICAL INFORMATION", "SCOPE",
];

export function extractCriticalTerms(
  sourcePages: SourcePage[]
): Array<{ term: string; sourcePage: number; kind: FidelityKind }> {
  const found: Array<{ term: string; sourcePage: number; kind: FidelityKind }> = [];
  for (const page of sourcePages) {
    const text = page.text;
    for (const m of text.matchAll(AMOUNT_RE)) {
      found.push({ term: m[0].replace(/\s/g, ""), sourcePage: page.pageNumber, kind: "amount" });
    }
    for (const m of text.matchAll(DATE_RE)) {
      found.push({ term: m[0], sourcePage: page.pageNumber, kind: "date" });
    }
    for (const m of text.matchAll(LABEL_RE)) {
      const val = m[1]?.trim();
      if (val) found.push({ term: val, sourcePage: page.pageNumber, kind: "name" });
    }
    const up = text.toUpperCase();
    for (const kw of KEYWORDS) {
      if (up.includes(kw)) {
        found.push({ term: kw, sourcePage: page.pageNumber, kind: "keyword" });
      }
    }
  }
  return dedupe(found);
}

function dedupe(
  items: Array<{ term: string; sourcePage: number; kind: FidelityKind }>
): Array<{ term: string; sourcePage: number; kind: FidelityKind }> {
  const seen = new Set<string>();
  const out: typeof items = [];
  for (const it of items) {
    const key = `${it.kind}|${normalizeText(it.term)}|${it.sourcePage}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}
