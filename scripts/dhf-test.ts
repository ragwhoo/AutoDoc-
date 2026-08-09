import { chromium } from "@playwright/test";

async function test(html: string, opts: any) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.setContent(html, { waitUntil: "load" });
  const bytes = await page.pdf(opts);
  const txt = bytes.toString("latin1");
  await browser.close();
  return txt.includes("page-logo");
}

const base = `<!DOCTYPE html><html><head><style>
@page { size: A4; margin: 20mm; }
.page-header { position: fixed; top: 0; left: 0; right: 0; height: 15mm; }
.page-logo { position: absolute; left:20mm; top:2mm; height:12mm; }
</style></head><body>
<div class="page-header"><img src="https://placehold.co/60x12" alt="logo" class="page-logo" /></div>
<p>hi</p>
</body></html>`;

async function main() {
  const withDhf = await test(base, {
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    footerTemplate: '<div><span class="pageNumber"></span></div>',
    headerTemplate: "<span></span>",
  });
  const withoutDhf = await test(base, {
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
  });
  console.log("with displayHeaderFooter:", withDhf);
  console.log("without displayHeaderFooter:", withoutDhf);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
