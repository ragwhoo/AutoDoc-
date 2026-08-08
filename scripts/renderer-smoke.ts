import { renderDocument } from "../src/server/renderer/renderer";
import { parseDocument } from "../src/domain/validation";

const doc = parseDocument({
  version: 1,
  page: {
    size: "A4",
    orientation: "portrait",
    margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
  },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    {
      id: "title",
      type: "heading",
      content: "Onboarding",
      position: { x: 20, y: 30, unit: "mm" },
      style: { fontSize: 24, fontWeight: 700 },
    },
    {
      id: "name",
      type: "field",
      label: "Name",
      key: "employee.name",
      value: "Rahul Kumar",
      position: { x: 20, y: 80, unit: "mm" },
      style: { fontSize: 12 },
    },
  ],
});

if (!doc.ok) throw new Error("setup doc invalid");
const html = renderDocument(doc.data);
console.assert(html.includes("Onboarding"), "should contain heading content");
console.assert(html.includes("Rahul Kumar"), "should contain field value");
console.assert(html.includes("210mm"), "should include A4 width");
console.log("renderer-smoke OK");
