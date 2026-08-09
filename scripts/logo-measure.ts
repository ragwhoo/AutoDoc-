import { chromium } from "@playwright/test";
import { renderDocument, renderHeaderTemplate } from "../src/server/renderer/renderer";
import { htmlToPdf } from "../src/server/renderer/pdf";

const doc: any = {
  version: 1,
  page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: true, pageNumbers: false, logo: { src: "https://placehold.co/60x12", align: "left", x: 20, y: 2 } },
  footer: { enabled: false, pageNumbers: false },
  elements: [],
};

async function main() {
  const html = renderDocument(doc);

  // Screen context (A4 page px @96dpi = 794x1123)
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await page.setContent(html, { waitUntil: "load" });
  console.log("20mm in px =", (20 * 96) / 25.4);

  const headerTemplate = renderHeaderTemplate(doc);
  const bytes = await htmlToPdf(html, {
    headerTemplate,
    headerHeight: `${doc.page.margins.top}mm`,
    footerHeight: `${doc.page.margins.bottom}mm`,
  });
  const txt = bytes.toString("latin1");
  console.log("PDF header contains logo img:", headerTemplate.includes("<img"));
  console.log("PDF bytes:", bytes.length);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
