import { renderDocument } from "../src/server/renderer/renderer";
import { parseDocument } from "../src/domain/validation";

const doc = parseDocument({
  version: 1,
  page: {
    size: "A4",
    orientation: "portrait",
    margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
  },
  theme: { fontFamily: "Montserrat", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    {
      id: "title",
      type: "text",
      role: "heading",
      content: "Showcase",
      position: { x: 20, y: 30, unit: "mm" },
      style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
    },
    {
      id: "sec",
      type: "section",
      title: "Section",
      children: [
        {
          id: "t1",
          type: "text",
          content: "Section text",
          position: { x: 20, y: 40, unit: "mm" },
          style: { fontSize: 14, fontFamily: "Anton" },
        },
      ],
    },
  ],
});
if (!doc.ok) throw new Error("setup doc invalid");

const html = renderDocument(doc.data);
console.assert(html.includes("@font-face"), "should include @font-face rules");
console.assert(html.includes("@font-face{font-family:'Anton'"), "should emit a real Anton @font-face rule");
console.assert(html.includes("font-family:'Montserrat'"), "should declare Montserrat face");
console.assert(html.includes("data:font/woff2;base64,"), "should base64-inline woff2 data");
console.assert(html.includes("font-weight:700"), "should declare Montserrat 700 weight");
console.log("font-render-smoke OK");
