import { textFontStyle, textFontFamily, textStyle, TEXT_ROLE_DEFAULTS } from "../src/domain/typography";
import { parseDocument } from "../src/domain/validation";

console.assert(TEXT_ROLE_DEFAULTS.heading.fontSize === 24, "heading default 24");
console.assert(TEXT_ROLE_DEFAULTS.subheading.fontSize === 16, "subheading default 16");
console.assert(TEXT_ROLE_DEFAULTS.body.fontSize === 12, "body default 12");
console.assert(TEXT_ROLE_DEFAULTS.heading.fontWeight === 700, "heading weight 700");
console.assert(TEXT_ROLE_DEFAULTS.subheading.fontWeight === 600, "subheading weight 600");

const overridden = textFontStyle({ role: "heading", style: { fontSize: 30, fontWeight: 400 } });
console.assert(overridden.fontSize === 30, "explicit fontSize wins over role default");
console.assert(overridden.fontWeight === 400, "explicit fontWeight wins over role default");

const theme = {
  fontFamily: "Inter",
  headingFont: "Anton",
  subheadingFont: "Montserrat",
  bodyFont: "Montserrat",
  primaryColor: "#111",
  secondaryColor: "#666",
};
console.assert(textFontFamily({ role: "heading" }, theme) === "Anton", "heading uses headingFont");
console.assert(textFontFamily({ role: "subheading" }, theme) === "Montserrat", "subheading uses subheadingFont");
console.assert(textFontFamily({ role: "body" }, theme) === "Montserrat", "body uses bodyFont");
console.assert(
  textFontFamily({ role: "heading", style: { fontFamily: "Arial" } }, theme) === "Arial",
  "per-element fontFamily wins over theme role font"
);
const slimTheme = { ...theme, headingFont: "", subheadingFont: "", bodyFont: "" };
console.assert(textFontFamily({ role: "heading" }, slimTheme) === "Inter", "empty roleFont falls back to fontFamily");

const typoTheme = {
  ...theme,
  headingFont: "Anton",
  subheadingFont: "Montserrat",
  bodyFont: "Montserrat",
  typography: {
    heading: { fontSize: 30, color: "#ff0000", align: "center" as const, transform: "uppercase" as const },
    subheading: { fontSize: 18 },
    body: { lineHeight: 1.8 },
  },
};
const head = textStyle({ role: "heading" }, typoTheme);
console.assert(head.fontSize === 30, "typography fontSize wins over role default");
console.assert(head.color === "#ff0000", "typography color wins over role default");
console.assert(head.align === "center", "typography align wins over role default");
console.assert(head.transform === "uppercase", "typography transform wins over role default");
console.assert(head.fontWeight === 700, "typography missing weight falls back to role default");
const elementOverride = textStyle(
  { role: "heading", style: { fontSize: 40, color: "#00ff00" } },
  typoTheme
);
console.assert(elementOverride.fontSize === 40, "element fontSize wins over typography");
console.assert(elementOverride.color === "#00ff00", "element color wins over typography");
const sub = textStyle({ role: "subheading" }, typoTheme);
console.assert(sub.fontSize === 18, "subheading typography fontSize wins");
console.assert(sub.lineHeight === 1.4, "subheading missing lineHeight falls back to role fallback");
const body = textStyle({ role: "body" }, typoTheme);
console.assert(body.lineHeight === 1.8, "body typography lineHeight wins");
console.assert(body.fontSize === 12, "body missing fontSize falls back to role default");

const migrated = parseDocument({
  version: 1,
  page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
  theme: { fontFamily: "Inter", primaryColor: "#111", secondaryColor: "#666" },
  header: { enabled: false, pageNumbers: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    { id: "h", type: "heading", content: "Old Heading" },
    { id: "t", type: "text", content: "Old text" },
    { id: "sec", type: "section", title: "S", children: [{ id: "sh", type: "heading", content: "Nested" }] },
  ],
});
if (!migrated.ok) throw new Error("migration parse failed");
const h = migrated.data.elements.find((e) => e.type === "text" && e.id === "h");
console.assert(h && h.type === "text" && h.role === "heading", "old heading migrated to role heading");
const t = migrated.data.elements.find((e) => e.type === "text" && e.id === "t");
console.assert(t && t.type === "text" && t.role === "body", "old text migrated to role body");
const sec = migrated.data.elements.find((e) => e.type === "section");
const sh = sec && sec.type === "section" ? sec.children.find((c) => c.type === "text" && c.id === "sh") : undefined;
console.assert(sh && sh.type === "text" && sh.role === "heading", "nested heading migrated to role heading");
console.log("text-roles-smoke OK");