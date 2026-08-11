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
      type: "text",
      role: "heading",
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
    {
      id: "section-overview",
      type: "section",
      title: "Project Overview",
      children: [
        {
          id: "overview-p1",
          type: "text",
          content: "This project delivers a new platform.",
          position: { x: 20, y: 110, unit: "mm" },
          style: { fontSize: 12 },
        },
        {
          id: "overview-table",
          type: "table",
          rows: [
            ["Phase", "Owner"],
            ["Build", "Northstar"],
          ],
          position: { x: 20, y: 130, unit: "mm" },
          style: { fontSize: 12 },
        },
      ],
    },
  ],
});

if (!doc.ok) throw new Error("setup doc invalid");
const html = renderDocument(doc.data);
console.assert(html.includes("Onboarding"), "should contain heading content");
console.assert(html.includes("Rahul Kumar"), "should contain field value");
console.assert(html.includes("@page"), "should include print CSS @page rule");
console.assert(html.includes("size: A4 portrait"), "should specify A4 size");
console.assert(html.includes("Project Overview"), "should contain section title");
console.assert(html.includes('data-section="section-overview"'), "should mark section container");
console.assert(html.includes("<table"), "should render section child table");
console.assert(html.includes("<h2"), "should render section title as heading");
console.assert(html.includes("<p"), "should render text as paragraph");

const rolesDoc = parseDocument({
  version: 1,
  page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    { id: "h", type: "text", role: "heading", content: "H", position: { x: 0, y: 0, unit: "mm" } },
    { id: "sh", type: "text", role: "subheading", content: "SH", position: { x: 0, y: 0, unit: "mm" } },
    { id: "b", type: "text", role: "body", content: "B", position: { x: 0, y: 0, unit: "mm" } },
  ],
});
if (!rolesDoc.ok) throw new Error("roles doc invalid");
const rolesHtml = renderDocument(rolesDoc.data);
console.assert(rolesHtml.includes("<h3"), "heading role renders as h3");
console.assert(rolesHtml.includes("<h4"), "subheading role renders as h4");
console.assert(rolesHtml.includes("font-size:24px"), "heading default size 24px");
console.assert(rolesHtml.includes("font-size:16px"), "subheading default size 16px");
console.assert(rolesHtml.includes("font-size:12px"), "body default size 12px");
console.assert(rolesHtml.includes("font-weight:700"), "heading default weight 700");
console.assert(rolesHtml.includes("font-weight:600"), "subheading default weight 600");
console.log("renderer-smoke OK");
