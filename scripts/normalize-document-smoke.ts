import { normalizeDocument } from "../src/domain/validation";

function main() {
  const doc = {
    version: 1,
    page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
    theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
    header: { enabled: false, pageNumbers: false },
    footer: { enabled: false, pageNumbers: false },
    elements: [
      { id: "t1", type: "text", content: "hello" },
      { id: "t2", type: "text", content: "world", position: { x: 12, y: 34, unit: "mm" } },
      {
        id: "sec", type: "section", title: "S", children: [
          { id: "h1", type: "text", role: "heading", content: "Head" },
          { id: "img", type: "image", src: "x.png" },
        ],
      },
      { id: "pb", type: "pageBreak" },
    ],
  } as any;

  const out = normalizeDocument(doc);

  const el = (id: string) => out.elements.find((e) => "id" in e && e.id === id) as any;

  const t1 = el("t1");
  console.assert(t1.position && t1.position.x === 0 && t1.position.y === 0 && t1.position.unit === "mm",
    "text without position should be normalized to {x:0,y:0,unit:mm}");

  const t2 = el("t2");
  console.assert(t2.position.x === 12 && t2.position.y === 34,
    "existing position must be preserved unchanged");

  const sec = el("sec");
  console.assert(sec.position === undefined, "section should not get a position");
  const h1 = sec.children.find((c: any) => c.id === "h1");
  console.assert(h1.position && h1.position.x === 0 && h1.position.y === 0,
    "nested text without position should be normalized");
  const img = sec.children.find((c: any) => c.id === "img");
  console.assert(img.position && img.position.x === 0 && img.position.y === 0,
    "image without position should get default so editor works");

  const pb = el("pb");
  console.assert(pb.position === undefined, "pageBreak should not get a position");

  console.log("normalize-document-smoke OK");
}

main();
