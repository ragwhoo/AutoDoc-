import { chromium } from "@playwright/test";

export interface PdfOptions {
  headerTemplate?: string;
  footerTemplate?: string;
  headerHeight?: string;
  footerHeight?: string;
}

export async function htmlToPdf(html: string, opts: PdfOptions = {}): Promise<Buffer> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.setContent(html, { waitUntil: "networkidle" });
    const headerTemplate = opts.headerTemplate ?? "<span></span>";
    const footerTemplate = opts.footerTemplate ?? '<div style="font-size:8px;width:100%"></div>';
    const bytes = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: opts.headerHeight ?? "0",
        right: "0",
        bottom: opts.footerHeight ?? "0",
        left: "0",
      },
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
    });
    return Buffer.from(bytes);
  } finally {
    await browser.close();
  }
}
