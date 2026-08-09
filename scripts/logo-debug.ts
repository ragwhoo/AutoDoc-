import { renderDocument } from "../src/server/renderer/renderer";

const doc = {
  version: 1,
  page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: true, pageNumbers: false, logo: { src: "https://placehold.co/60x12", align: "left", x: 20, y: 2 } },
  footer: { enabled: false, pageNumbers: false },
  elements: [],
};

const html = renderDocument(doc as any);
console.log(html);
