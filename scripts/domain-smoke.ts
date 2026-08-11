import { DocumentSchema } from "../src/domain/schema";
import { parseDocument } from "../src/domain/validation";

const doc = {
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
      type: "text",
      role: "heading",
      content: "Employee Onboarding",
      position: { x: 20, y: 30, unit: "mm" },
      style: { fontSize: 24, fontWeight: 700 },
    },
    {
      id: "name",
      type: "field",
      label: "Employee Name",
      key: "employee.name",
      position: { x: 20, y: 80, unit: "mm" },
      style: { fontSize: 12 },
    },
    {
      id: "section-overview",
      type: "section",
      title: "Overview",
      children: [
        {
          id: "overview-p1",
          type: "text",
          content: "A paragraph.",
          position: { x: 20, y: 110, unit: "mm" },
          style: { fontSize: 12 },
        },
        {
          id: "overview-list",
          type: "bulletList",
          items: ["One", "Two"],
          position: { x: 20, y: 130, unit: "mm" },
          style: { fontSize: 12 },
        },
      ],
    },
  ],
};

const valid = parseDocument(doc);
console.assert(valid.ok === true, "valid doc should parse");

const bad = { ...doc, elements: [{ id: "x", type: "nope" }] };
const invalid = parseDocument(bad);
console.assert(invalid.ok === false, "bad element should be rejected");

const nested = {
  ...doc,
  elements: [
    {
      id: "s1",
      type: "section",
      title: "S",
      children: [
        {
          id: "s2",
          type: "section",
          title: "Nested",
          children: [],
        },
      ],
    },
  ],
};
const nestedRes = parseDocument(nested);
console.assert(nestedRes.ok === false, "nested section should be rejected");

console.log("domain-smoke OK");
