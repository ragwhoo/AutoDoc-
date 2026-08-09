import { readFileSync } from "node:fs";
import { checkFidelity } from "../src/server/import/fidelity";
import { extractPagesFromPdf } from "../src/server/import/pdf";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const pages = await extractPagesFromPdf(buf);
  console.assert(pages.length === 11, "sow.pdf should have 11 pages, got " + pages.length);

  const page8 = pages[7].text.toUpperCase();
  const page11 = pages[10].text.toUpperCase();
  console.assert(page8.includes("₹") || page8.includes("RS") || page8.includes("PAYMENT"),
    "page 8 should contain commercial/amount content");
  console.assert(page11.includes("SIGNATURE") && (page11.includes("RAGHU") || page11.includes("FOUNDER")),
    "page 11 should contain signature values");

  const report = checkFidelity(pages, {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [],
  } as any);
  console.assert(Array.isArray(report.missing), "checkFidelity should return a missing array");

  console.log(`pages=${pages.length}`);
  console.log("page8 preview:", JSON.stringify(page8.trim().slice(0, 120)));
  console.log("page11 preview:", JSON.stringify(page11.trim().slice(0, 120)));
  console.log("import-fidelity-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
