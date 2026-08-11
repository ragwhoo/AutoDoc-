import { parseDocument } from "../src/domain/validation";

function main() {
  const ok = parseDocument({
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
      { id: "h1", type: "text", role: "heading", content: "Title", position: { x: 0, y: 0, unit: "mm" } },
      { id: "pb", type: "pageBreak" },
      { id: "h2", type: "text", role: "heading", content: "Page 2", position: { x: 0, y: 0, unit: "mm" } },
    ],
  });
  console.assert(ok.ok, "document with pageBreak should validate");
  if (ok.ok) {
    const pb = ok.data.elements.find((e) => e.type === "pageBreak");
    console.assert(pb !== undefined, "pageBreak element should be present");
    if (pb) {
      console.assert(JSON.stringify(pb) === '{"id":"pb","type":"pageBreak"}',
        "pageBreak should carry ONLY id and type, got " + JSON.stringify(pb));
    }
  }
  console.log("schema-smoke OK");
}

main();
