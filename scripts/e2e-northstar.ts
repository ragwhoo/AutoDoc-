import { config as dotenvConfig } from "dotenv";
import { resolve } from "path";
dotenvConfig({ path: resolve(process.cwd(), ".env.local") });
import { makeProvider } from "../src/server/ai/provider";
import { renderDocument } from "../src/server/renderer/renderer";
import { htmlToPdf } from "../src/server/renderer/pdf";
import { chromium } from "@playwright/test";

async function main() {
  const prompt = `
Northstar Robotics is an engineering firm that designs and builds advanced automation systems for manufacturing.
Create a comprehensive web design and development proposal covering strategy, UX, design, build, and launch.
The proposal should be approximately 8-12 A4 pages.`;

  console.log("Generating Northstar proposal via AI...");
  const doc = await makeProvider().generateDocument(prompt);

  const sectionCount = doc.elements.filter((e) => e.type === "section").length;
  console.log("Generated sections:", sectionCount);
  if (sectionCount < 20) {
    throw new Error(`Expected ~25 sections, got ${sectionCount}`);
  }

  const html = renderDocument(doc);
  const bytes = await htmlToPdf(html);
  const txt = bytes.toString("latin1");
  const m = txt.match(/\/Type\s*\/Page[^s]/g);
  const pageCount = m ? m.length : 0;
  console.log("PDF bytes:", bytes.length, "pages:", pageCount);
  if (pageCount < 2) throw new Error(`Expected multi-page PDF, got ${pageCount}`);

  // Measure element boxes to confirm no overlap in the real output.
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const boxes = await page.evaluate(() => {
      const out: { id: string; top: number; bottom: number }[] = [];
      document.querySelectorAll("[data-el]").forEach((n) => {
        const r = n.getBoundingClientRect();
        out.push({ id: (n as HTMLElement).dataset.el ?? "?", top: r.top, bottom: r.bottom });
      });
      return out;
    });
    for (let i = 0; i < boxes.length - 1; i++) {
      if (boxes[i + 1].top < boxes[i].bottom - 0.5) {
        throw new Error(
          `Overlap: "${boxes[i].id}" (bottom ${boxes[i].bottom}) overlaps "${boxes[i + 1].id}" (top ${boxes[i + 1].top})`
        );
      }
    }
    console.log("No element overlap. Elements measured:", boxes.length);
  } finally {
    await browser.close();
  }

  // Persist the PDF for manual inspection.
  const fs = await import("fs");
  const path = await import("path");
  const outPath = path.resolve(process.cwd(), "northstar-proposal.pdf");
  fs.writeFileSync(outPath, bytes);
  console.log("Saved PDF:", outPath);

  console.log("e2e-northstar OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
