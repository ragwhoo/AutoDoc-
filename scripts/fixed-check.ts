import { chromium } from "@playwright/test";

const html = `<!DOCTYPE html><html><head><style>
@page { size: A4; margin: 20mm; }
.page-header { position: fixed; top: 0; left: 0; right: 0; height: 15mm; background: #eee; }
</style></head><body>
<div class="page-header">HEADER</div>
<p>content</p>
</body></html>`;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.setContent(html, { waitUntil: "load" });
  const headerBox = await page.evaluate(() => {
    const el = document.querySelector(".page-header") as HTMLElement;
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });
  console.log("Screen: fixed header top =", headerBox.top, "px");
  console.log("20mm margin =", (20 * 96) / 25.4, "px");
  console.log("If header top ~= 0 => anchored to page top (in margin band)");
  console.log("If header top ~= 75.6 => inside content area (after margin)");
  await browser.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
