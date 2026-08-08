import { chromium } from "@playwright/test";

export async function htmlToPdf(html: string): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(html, { waitUntil: "networkidle" });
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      displayHeaderFooter: true,
      footerTemplate:
        '<div style="font-size:8px;width:100%;text-align:center;"><span class="pageNumber"></span></div>',
      headerTemplate: "<span></span>",
    });
    return Buffer.from(bytes);
  } finally {
    await browser.close();
  }
}
