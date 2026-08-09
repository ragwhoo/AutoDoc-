import { readFileSync } from "node:fs";
import { extractPagesFromPdf, buildImportPrompt } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  extractPagesFromPdf(buf).then((pages) => {
    console.assert(pages.length === 11, "sow.pdf should have 11 pages, got " + pages.length);
    console.assert(pages[0].pageNumber === 1 && pages[10].pageNumber === 11, "page numbers 1..11");

    const prompt = buildImportPrompt(pages, false);
    const markers = (prompt.match(/----- PAGE (\d+) -----/g) || []);
    console.assert(markers.length === 11, "prompt should have 11 PAGE markers, got " + markers.length);

    // IMPORT_MODE instructs the AI to emit pageBreak tokens, so the word legitimately
    // appears in the instruction header. The meaningful invariant is that the extracted
    // page content (the region after the instructions) contains no literal pageBreak tokens.
    const content = prompt.slice(prompt.indexOf("----- PAGE 1 -----"));
    const breakCount = (content.match(/\bpageBreak\b/g) || []).length;
    console.assert(breakCount === 0, "page content should not contain literal pageBreak tokens (the AI emits them), got " + breakCount);

    console.assert(prompt.includes("SIGNATURES") || prompt.includes("REPRESENTATIVE NAME"),
      "page 11 signature content should be present in the prompt");
    console.log("PAGES:", pages.length, "| MARKERS:", markers.length);
    console.log("Page-11 preview:", JSON.stringify(pages[10].text.trim().slice(0, 80)));
    console.log("import-multipage-smoke OK");
  }).catch((e) => {
    console.error("FAIL:", e.message);
    process.exit(1);
  });
}

main();
