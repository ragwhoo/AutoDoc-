export interface FontAsset {
  family: string;
  weight: number;
  style: string;
  file: string;
}

export const FONT_REGISTRY: FontAsset[] = [
  { family: "Anton", weight: 400, style: "normal", file: "anton-400.woff2" },
  { family: "Montserrat", weight: 400, style: "normal", file: "montserrat-400.woff2" },
  { family: "Montserrat", weight: 700, style: "normal", file: "montserrat-700.woff2" },
];

export function isSupportedFontFamily(family: string): boolean {
  return FONT_REGISTRY.some((a) => a.family === family);
}

export function fontAssetsFor(family: string): FontAsset[] {
  return FONT_REGISTRY.filter((a) => a.family === family);
}
