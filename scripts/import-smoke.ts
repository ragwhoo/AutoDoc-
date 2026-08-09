import { chromium } from "@playwright/test";
import {
  extractPagesFromPdf,
  buildImportPrompt,
  MIN_TEXT_CHARS,
} from "../src/server/import/pdf";

async function makeTextPdf(html: string): Promise<Uint8Array> {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html);
  const bytes = await page.pdf({ format: "A4" });
  await browser.close();
  return new Uint8Array(bytes);
}

async function main() {
  // 1. extractPagesFromPdf returns per-page text with page numbers
  const pdf = await makeTextPdf(
    "<div style='page-break-after:always'>Page one text</div><div>Page two text</div>"
  );
  const pages = await extractPagesFromPdf(pdf);
  console.assert(pages.length === 2, "should extract 2 pages, got " + pages.length);
  console.assert(pages[0].pageNumber === 1 && pages[1].pageNumber === 2, "page numbers should be 1-based");
  const joined = pages.map((p) => p.text).join("|");
  console.assert(joined.includes("Page one"), "page 1 text should be present");
  console.assert(joined.includes("Page two"), "page 2 text should be present");
  console.log("TEST 1 OK (extractPagesFromPdf)");

  // 2. buildImportPrompt labels pages and includes IMPORT MODE instructions
  const prompt = buildImportPrompt(
    [
      { pageNumber: 1, text: "First page content" },
      { pageNumber: 2, text: "Second page content" },
    ],
    false
  );
  console.assert(prompt.includes("IMPORT MODE"), "prompt should include IMPORT MODE");
  console.assert(prompt.includes("----- PAGE 1 -----"), "prompt should label PAGE 1");
  console.assert(prompt.includes("----- PAGE 2 -----"), "prompt should label PAGE 2");
  console.assert(prompt.includes("pageBreak"), "prompt should mention pageBreak");
  console.assert(!prompt.includes("truncated"), "no truncation note when not truncated");
  console.log("TEST 2 OK (buildImportPrompt page labels)");

  // 3. truncation note appears when truncated
  const p2 = buildImportPrompt([{ pageNumber: 1, text: "abc" }], true);
  console.assert(p2.includes("truncated"), "should mention truncation when truncated");
  console.log("TEST 3 OK (buildImportPrompt truncation)");

  // 4. MIN_TEXT_CHARS threshold sane
  console.assert(MIN_TEXT_CHARS === 50, "MIN_TEXT_CHARS should be 50");
  console.log("TEST 4 OK (constants)");

  console.log("import-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
