import { FONT_REGISTRY, isSupportedFontFamily, fontAssetsFor } from "../src/lib/fonts";

console.assert(FONT_REGISTRY.some((a) => a.family === "Anton"), "registry has Anton");
console.assert(FONT_REGISTRY.some((a) => a.family === "Montserrat"), "registry has Montserrat");
console.assert(FONT_REGISTRY.some((a) => a.family === "Montserrat" && a.weight === 700), "Montserrat 700 registered");
console.assert(isSupportedFontFamily("Anton"), "Anton supported");
console.assert(isSupportedFontFamily("Montserrat"), "Montserrat supported");
console.assert(!isSupportedFontFamily("Comic Sans"), "Comic Sans NOT supported");
console.assert(fontAssetsFor("Anton").length === 1, "Anton has 1 asset");
console.assert(fontAssetsFor("Montserrat").length === 2, "Montserrat has 2 assets");
console.assert(fontAssetsFor("Unknown").length === 0, "unknown family has 0 assets");
console.log("fonts-smoke OK");
