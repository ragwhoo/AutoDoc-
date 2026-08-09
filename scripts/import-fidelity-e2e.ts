import "dotenv/config";
import { readFileSync } from "node:fs";
import { importPdf } from "../src/server/import/pdf";
import { extractAllText } from "../src/server/import/fidelity";

const SOW = "C:/Users/raghu/Desktop/sow.pdf";

async function main() {
  const buf = new Uint8Array(readFileSync(SOW));
  const result = await importPdf(buf);

  console.log("status:", result.status);

  if (result.status === "fidelity_failed") {
    console.log("missing:", JSON.stringify(result.missing, null, 2));
    console.error("FAIL: import did not achieve fidelity");
    process.exit(1);
  }

  const text = extractAllText(result.document).toUpperCase();
  console.assert(text.includes("RAGHU") || text.includes("FOUNDER"),
    "signature values should be present, got:\n" + text.slice(0, 400));
  const breaks = result.document.elements.filter((e) => e.type === "pageBreak").length;
  console.assert(breaks === 10, `expected 10 pageBreak, got ${breaks}`);
  console.log(`e2e OK: status=ok, elements=${result.document.elements.length}, pageBreak=${breaks}`);
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
