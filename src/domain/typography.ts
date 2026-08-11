import type { TextRole, Theme, RoleTypography } from "./schema";

export const TEXT_ROLE_DEFAULTS: Record<
  TextRole,
  { fontSize: number; fontWeight: number }
> = {
  heading: { fontSize: 24, fontWeight: 700 },
  subheading: { fontSize: 16, fontWeight: 600 },
  body: { fontSize: 12, fontWeight: 400 },
};

export const TEXT_ROLE_FALLBACKS: Record<
  TextRole,
  {
    color: string;
    lineHeight: number;
    letterSpacing: number;
    align: "left" | "center" | "right";
    transform: "none" | "uppercase" | "lowercase" | "capitalize";
  }
> = {
  heading: { color: "#111111", lineHeight: 1.3, letterSpacing: 0, align: "left", transform: "none" },
  subheading: { color: "#333333", lineHeight: 1.4, letterSpacing: 0, align: "left", transform: "none" },
  body: { color: "#111111", lineHeight: 1.5, letterSpacing: 0, align: "left", transform: "none" },
};

export interface TextStyle {
  fontSize: number;
  fontWeight: number;
  color: string;
  lineHeight: number;
  letterSpacing: number;
  align: "left" | "center" | "right";
  transform: "none" | "uppercase" | "lowercase" | "capitalize";
}

export function textFontStyle(el: {
  role?: TextRole;
  style?: { fontSize?: number; fontWeight?: number };
}): { fontSize: number; fontWeight: number } {
  const def = TEXT_ROLE_DEFAULTS[el.role ?? "body"];
  return {
    fontSize: el.style?.fontSize ?? def.fontSize,
    fontWeight: el.style?.fontWeight ?? def.fontWeight,
  };
}

export function textFontFamily(
  el: { role?: TextRole; style?: { fontFamily?: string } },
  theme: Theme
): string {
  if (el.style?.fontFamily) return el.style.fontFamily;
  const role = el.role ?? "body";
  const themeRoleFont = (theme as unknown as Record<string, string | undefined>)[`${role}Font`];
  return themeRoleFont || theme.fontFamily;
}

export function textStyle(
  el: { role?: TextRole; style?: RoleTypography },
  theme: Theme
): TextStyle {
  const role = el.role ?? "body";
  const typo = theme.typography?.[role] ?? {};
  const fallback = TEXT_ROLE_FALLBACKS[role];
  const s = el.style ?? {};
  return {
    fontSize: s.fontSize ?? typo.fontSize ?? TEXT_ROLE_DEFAULTS[role].fontSize,
    fontWeight: s.fontWeight ?? typo.fontWeight ?? TEXT_ROLE_DEFAULTS[role].fontWeight,
    color: s.color ?? typo.color ?? fallback.color,
    lineHeight: s.lineHeight ?? typo.lineHeight ?? fallback.lineHeight,
    letterSpacing: s.letterSpacing ?? typo.letterSpacing ?? fallback.letterSpacing,
    align: s.align ?? typo.align ?? fallback.align,
    transform: s.transform ?? typo.transform ?? fallback.transform,
  };
}