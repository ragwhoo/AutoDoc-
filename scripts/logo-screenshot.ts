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
  const headerTemplate = renderHeaderTemplate(doc);
  const bytes = await htmlToPdf(html, {
    headerTemplate,
    headerHeight: `${doc.page.margins.top}mm`,
    footerHeight: `${doc.page.margins.bottom}mm`,
  });

  // Load the PDF in Chromium and screenshot page 1
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const dataUrl = `data:application/pdf;base64,${bytes.toString("base64")}`;
  await page.goto(dataUrl, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const png = await page.screenshot();
  const fs = await import("fs");
  fs.writeFileSync("scripts/logo-pdf-page1.png", png);
  await browser.close();
  console.log("Saved logo-pdf-page1.png, bytes:", png.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
