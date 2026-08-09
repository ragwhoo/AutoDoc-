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
const LABEL_RE = /\b(REPRESENTATIVE\s*NAME|NAME|TITLE|SIGNATURE|DATE)\s*[:.]\s*([^\n;]*?)(?=\s*(?:REPRESENTATIVE\s*NAME|NAME|TITLE|SIGNATURE|DATE)\s*[:.]|[\n;]|$)/gi;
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
      found.push({ term: m[0], sourcePage: page.pageNumber, kind: "amount" });
    }
    for (const m of text.matchAll(DATE_RE)) {
      found.push({ term: m[0], sourcePage: page.pageNumber, kind: "date" });
    }
    for (const m of text.matchAll(LABEL_RE)) {
      const label = m[1].trim().toUpperCase();
      // Dates are extracted separately by DATE_RE; skip the redundant label.
      if (label === "DATE") continue;
      const val = m[2]?.trim();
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

const MIN_PHRASE_WORDS = 5;
const PHRASE_COVERAGE = 0.5;

export function checkFidelity(
  sourcePages: SourcePage[],
  document: DocumentSchema
): FidelityReport {
  const missing: MissingContent[] = [];
  const normDoc = normalizeText(extractAllText(document));

  // Layer 1: critical terms.
  for (const t of extractCriticalTerms(sourcePages)) {
    const normTerm = normalizeText(t.term);
    if (normTerm && !normDoc.includes(normTerm)) {
      missing.push({ term: t.term, sourcePage: t.sourcePage, kind: t.kind });
    }
  }

  // Layer 2: text coverage (substantial phrase drop detection).
  const docTokens = new Set(normDoc.split(" ").filter(Boolean));
  for (const page of sourcePages) {
    const sentences = page.text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
    for (const sentence of sentences) {
      const norm = normalizeText(sentence);
      const words = norm.split(" ").filter(Boolean);
      if (words.length < MIN_PHRASE_WORDS) continue;
      const matched = words.filter((w) => docTokens.has(w)).length;
      const coverage = matched / words.length;
      if (coverage < PHRASE_COVERAGE) {
        missing.push({ term: sentence, sourcePage: page.pageNumber, kind: "phrase" });
      }
    }
  }

  // Page boundaries: N source pages => exactly N-1 top-level pageBreak.
  const breaks = document.elements.filter((e) => e.type === "pageBreak").length;
  const expected = Math.max(0, sourcePages.length - 1);
  if (breaks !== expected) {
    missing.push({
      term: `expected ${expected} pageBreak boundaries, found ${breaks}`,
      sourcePage: null,
      kind: "boundary",
    });
  }

  return { ok: missing.length === 0, missing };
}

export function buildRetryPrompt(
  originalPrompt: string,
  missing: MissingContent[]
): string {
  const list = missing
    .map((m) => `- ${m.kind}: "${m.term}" (page ${m.sourcePage ?? "unknown"})`)
    .join("\n");
  return `${originalPrompt}

RETRY: The previous reconstruction was incomplete. The following source content was NOT preserved. Reconstruct it fully, verbatim where possible:
${list}

Output the complete document again, including ALL of the content above and every section from the original source.`;
}
