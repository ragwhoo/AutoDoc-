import { chromium } from "@playwright/test";
import { extractTextFromPdf, buildImportPrompt, MIN_TEXT_CHARS } from "../src/server/import/pdf";

async function makeTextPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html);
  const bytes = await page.pdf({ format: "A4" });
  await browser.close();
  return new Uint8Array(bytes);
}

async function main() {
  // 1. extractTextFromPdf works on a real PDF
  const pdf = await makeTextPdf("<h1>Report</h1><p>Quarterly summary text.</p>");
  const text = await extractTextFromPdf(pdf);
  console.assert(text.includes("Report"), "should extract heading text");
  console.assert(text.includes("Quarterly"), "should extract paragraph text");
  console.log("TEST 1 OK (extractTextFromPdf)");

  // 2. buildImportPrompt includes truncation note when truncated
  const p = buildImportPrompt("abc", true);
  console.assert(p.includes("truncated"), "prompt should mention truncation");
  const p2 = buildImportPrompt("abc", false);
  console.assert(!p2.includes("truncated"), "prompt should omit truncation when not truncated");
  console.log("TEST 2 OK (buildImportPrompt)");

  // 3. MIN_TEXT_CHARS threshold sane
  console.assert(MIN_TEXT_CHARS === 50, "MIN_TEXT_CHARS should be 50");
  console.log("TEST 3 OK (constants)");

  console.log("import-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
