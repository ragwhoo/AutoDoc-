import type { TextRole, Element } from "./schema";

export const TEXT_ROLE_DEFAULTS: Record<
  TextRole,
  { fontSize: number; fontWeight: number }
> = {
  heading: { fontSize: 24, fontWeight: 700 },
  subheading: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 12, fontWeight: 400 },
};

export function textFontStyle(el: {
  role: TextRole;
  style?: Pick<NonNullable<Element["style"]>, "fontSize" | "fontWeight">;
}): { fontSize: number; fontWeight: number } {
  const def = TEXT_ROLE_DEFAULTS[el.role];
  return {
    fontSize: el.style?.fontSize ?? def.fontSize,
    fontWeight: el.style?.fontWeight ?? def.fontWeight,
  };
}