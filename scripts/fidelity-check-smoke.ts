import { checkFidelity } from "../src/server/import/fidelity";

const PAGES = [
  { pageNumber: 1, text: "Northstar Robotics signed an agreement. Total amount Rs 1,00,000. The client shall provide all required brand assets before development begins." },
  { pageNumber: 2, text: "Signature: FOUNDER" },
];

function makeDoc(overrides: { dropPhrase?: boolean; wrongBreaks?: boolean; dropFounder?: boolean } = {}) {
  const paragraphs: string[] = [
    "Northstar Robotics signed an agreement.",
    "Total amount Rs 1,00,000.",
  ];
  if (!overrides.dropPhrase) {
    paragraphs.push("The client shall provide all required brand assets before development begins.");
  }
  const els: any[] = paragraphs.map((c, i) => ({
    id: `t${i}`, type: "text", content: c, position: { x: 0, y: 0, unit: "mm" },
  }));
  els.push({
    id: "tab", type: "table",
    rows: [["Item", "Amount"], ["Agreement", "Rs 1,00,000"]],
    position: { x: 0, y: 0, unit: "mm" },
  });
  if (!overrides.dropFounder) {
    els.push({ id: "f", type: "field", label: "Signature", key: "sig", value: "FOUNDER" });
  }
  // 2 source pages => exactly 1 expected pageBreak boundary, so include one by default.
  els.push({ id: "pb", type: "pageBreak" });
  if (overrides.wrongBreaks) {
    els.push({ id: "pb2", type: "pageBreak" }, { id: "pb3", type: "pageBreak" });
  }
  return {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: els,
  } as any;
}

function main() {
  // 1. Complete doc passes.
  const okReport = checkFidelity(PAGES, makeDoc());
  console.assert(okReport.ok, "complete doc should pass, missing: " + JSON.stringify(okReport.missing));

  // 2. Dropped substantive phrase -> flagged as phrase.
  const phraseDoc = makeDoc({ dropPhrase: true });
  const phraseReport = checkFidelity(PAGES, phraseDoc);
  console.assert(!phraseReport.ok, "doc dropping a phrase should fail");
  console.assert(
    phraseReport.missing.some((m) => m.kind === "phrase" && m.term.includes("brand assets")),
    "missing should include the dropped phrase, got " + JSON.stringify(phraseReport.missing)
  );

  // 3. Dropped FOUNDER name -> flagged as name.
  const founderDoc = makeDoc({ dropFounder: true });
  const founderReport = checkFidelity(PAGES, founderDoc);
  console.assert(!founderReport.ok, "doc dropping FOUNDER should fail");
  console.assert(
    founderReport.missing.some((m) => m.kind === "name" && m.term.toUpperCase().includes("FOUNDER")),
    "missing should include FOUNDER, got " + JSON.stringify(founderReport.missing)
  );

  // 4. Wrong pageBreak count -> flagged as boundary.
  const breakDoc = makeDoc({ wrongBreaks: true });
  const breakReport = checkFidelity(PAGES, breakDoc);
  console.assert(
    breakReport.missing.some((m) => m.kind === "boundary"),
    "wrong pageBreak count should produce a boundary miss, got " + JSON.stringify(breakReport.missing)
  );

  // 5. Table value preserved as text (representation change) -> does NOT fail on row count.
  //    Note: 2 source pages expect exactly 1 top-level pageBreak, so the prose doc must
  //    include one pageBreak element to honor the boundary invariant while still passing.
  const tableDoc = makeDoc();
  const text = "Northstar Robotics signed an agreement. Total amount Rs 1,00,000. The client shall provide all required brand assets before development begins. Signature FOUNDER";
  tableDoc.elements = [
    { id: "t", type: "text", content: text, position: { x: 0, y: 0, unit: "mm" } },
    { id: "pb", type: "pageBreak" },
  ];
  const tableReport = checkFidelity(PAGES, tableDoc);
  console.assert(tableReport.ok, "same values as prose (not table) should pass, got " + JSON.stringify(tableReport.missing));

  console.log("fidelity-check-smoke OK");
}

main();
