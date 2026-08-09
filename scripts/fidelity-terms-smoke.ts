import { extractCriticalTerms } from "../src/server/import/fidelity";

function main() {
  const pages = [
    { pageNumber: 8, text: "Total investment Rs 1,00,000 payable on 9 July 2026. Signature: FOUNDER." },
    { pageNumber: 11, text: "REPRESENTATIVE NAME: RAGHU\nDATE: 10 August 2026\nMASTER SERVICE AGREEMENT" },
  ];
  const terms = extractCriticalTerms(pages);

  const has = (needle: string, kind: string, page: number) =>
    terms.some((t) => t.term.toUpperCase().includes(needle) && t.kind === kind && t.sourcePage === page);

  console.assert(has("1,00,000", "amount", 8), "should extract amount 1,00,000 on page 8");
  console.assert(
    terms.some((t) => t.kind === "amount" && t.sourcePage === 8 && t.term.replace(/,/g, "").includes("100000")),
    "should extract normalized amount on page 8"
  );
  console.assert(has("9 JULY 2026", "date", 8), "should extract date 9 July 2026 on page 8");
  console.assert(has("FOUNDER", "name", 8), "should extract FOUNDER after Signature: on page 8");
  console.assert(has("RAGHU", "name", 11), "should extract RAGHU after REPRESENTATIVE NAME on page 11");
  console.assert(has("10 AUGUST 2026", "date", 11), "should extract date 10 August 2026 on page 11");
  console.assert(has("MASTER SERVICE AGREEMENT", "keyword", 11), "should extract MSA keyword on page 11");

  console.log(`extracted ${terms.length} critical terms`);
  console.log("fidelity-terms-smoke OK");
}

main();
