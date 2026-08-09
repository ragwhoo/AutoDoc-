import { renderDocument } from "../src/server/renderer/renderer";

function main() {
  const doc = {
    version: 1,
    page: {
      size: "A4",
      orientation: "portrait",
      margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
    },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "pb", type: "pageBreak" },
      { id: "t", type: "text", content: "After break", position: { x: 0, y: 0, unit: "mm" } },
    ],
  } as any;
  const html = renderDocument(doc);
  console.assert(html.includes("break-before:page"), "should emit break-before:page");
  console.assert(!html.includes("page-break-before:always"), "should NOT emit legacy always");
  console.log("renderer-pagebreak-smoke OK");
}

main();
