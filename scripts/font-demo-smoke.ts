import { demoDocument } from "../src/server/renderer/renderer";

const d = demoDocument();
console.assert(d.theme.fontFamily === "Montserrat", "demo theme uses Montserrat");
const title = d.elements.find((e) => e.type === "heading");
console.assert(title !== undefined, "demo has a heading");
console.assert(title && title.style?.fontFamily === "Anton", "demo heading uses Anton");
console.log("font-demo-smoke OK");
