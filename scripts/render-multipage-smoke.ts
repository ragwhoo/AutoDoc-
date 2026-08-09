import { renderDocument } from "../src/server/renderer/renderer";
import { htmlToPdf } from "../src/server/renderer/pdf";

function makeDoc() {
  const els: any[] = [];
  for (let i = 0; i < 3; i++) {
    if (i > 0) els.push({ id: `pb-${i}`, type: "pageBreak" });
    for (let j = 0; j < 10; j++) {
      els.push({
        id: `p${i}-${j}`,
        type: "text",
        content: `Page ${i + 1} paragraph ${j + 1}. `.repeat(15),
        position: { x: 0, y: 0, unit: "mm" },
      });
    }
  }
  return {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: els,
  } as any;
}

async function main() {
  const doc = makeDoc();
  const html = renderDocument(doc);
  const pdf = await htmlToPdf(html);
  const count = pdf.toString("latin1").split("/Type /Page").length - 1;
  console.assert(count >= 3, "should render at least 3 pages, got " + count);
  console.log("PDF page count:", count);
  console.log("render-multipage-smoke OK");
}

main().catch((e) => {
  console.error("FAIL:", e.message);
  process.exit(1);
});
