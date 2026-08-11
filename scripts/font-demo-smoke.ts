import { demoDocument } from "../src/lib/demo";

const d = demoDocument();
console.assert(d.theme.fontFamily === "Montserrat", "demo theme uses Montserrat");
const title = d.elements.find((e) => e.type === "text" && e.role === "heading");
console.assert(title !== undefined, "demo has a heading-role text");
console.assert(title && title.type === "text" && title.style?.fontFamily === "Anton", "demo heading uses Anton");
console.log("font-demo-smoke OK");