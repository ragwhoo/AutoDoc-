import "dotenv/config";
import { readFileSync } from "node:fs";
import { importPdf } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const result = await importPdf(buf);
  const doc = result.document;
  const breaks = doc.elements.filter((e) => e.type === "pageBreak");
  const pages = 11;

  console.assert(breaks.length === pages - 1,
    `expected ${pages - 1} pageBreak elements, got ${breaks.length}`);

  const idx = doc.elements.map((e) => e.type);
  console.assert(idx[0] !== "pageBreak", "no leading pageBreak");
  console.assert(idx[idx.length - 1] !== "pageBreak", "no trailing pageBreak");
  for (let i = 1; i < idx.length; i++) {
    console.assert(!(idx[i] === "pageBreak" && idx[i - 1] === "pageBreak"),
      "no consecutive pageBreak at index " + i);
  }

  const allText = JSON.stringify(doc).toUpperCase();
  console.assert(allText.includes("SIGNATURE"), "page 11 signature content should be present");

  console.log(`e2e OK: ${doc.elements.length} elements, ${breaks.length} pageBreak`);
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
