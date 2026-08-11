import { z } from "zod";

export const PositionSchema = z.object({
  x: z.number(),
  y: z.number(),
  unit: z.enum(["mm"]).default("mm"),
});
export type Position = z.infer<typeof PositionSchema>;

const StyleSchema = z
  .object({
    fontSize: z.number().optional(),
    fontWeight: z.number().optional(),
    fontFamily: z.string().optional(),
    color: z.string().optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    width: z.number().optional(),
    height: z.number().optional(),
    opacity: z.number().min(0).max(1).optional(),
  })
  .passthrough();

const baseStyle = { position: PositionSchema.optional(), style: StyleSchema.optional() };

export const TextRoleSchema = z.enum(["heading", "subheading", "body"]);
export type TextRole = z.infer<typeof TextRoleSchema>;

export const TextElement = z.object({
  id: z.string().min(1),
  type: z.literal("text"),
  role: TextRoleSchema.default("body"),
  content: z.string(),
  ...baseStyle,
});

export const FieldElement = z.object({
  id: z.string().min(1),
  type: z.literal("field"),
  label: z.string(),
  key: z.string(),
  value: z.string().optional(),
  ...baseStyle,
});

export const ImageElement = z.object({
  id: z.string().min(1),
  type: z.literal("image"),
  src: z.string(),
  alt: z.string().optional(),
  ...baseStyle,
});

export const DividerElement = z.object({
  id: z.string().min(1),
  type: z.literal("divider"),
  ...baseStyle,
});

export const BulletListElement = z.object({
  id: z.string().min(1),
  type: z.literal("bulletList"),
  items: z.array(z.string()),
  ...baseStyle,
});

export const TableElement = z.object({
  id: z.string().min(1),
  type: z.literal("table"),
  rows: z.array(z.array(z.string())),
  ...baseStyle,
});

export const PageBreakElement = z.object({
  id: z.string().min(1),
  type: z.literal("pageBreak"),
});

export const ElementSchema = z.discriminatedUnion("type", [
  TextElement,
  FieldElement,
  ImageElement,
  DividerElement,
  BulletListElement,
  TableElement,
  PageBreakElement,
]);
export type Element = z.infer<typeof ElementSchema>;

export const SectionElement = z.object({
  id: z.string().min(1),
  type: z.literal("section"),
  title: z.string(),
  children: z.array(ElementSchema),
});
export type SectionElement = z.infer<typeof SectionElement>;

export const DocumentElementSchema = z.discriminatedUnion("type", [
  TextElement,
  FieldElement,
  ImageElement,
  DividerElement,
  BulletListElement,
  TableElement,
  SectionElement,
  PageBreakElement,
]);
export type DocumentElement = z.infer<typeof DocumentElementSchema>;

export const MarginsSchema = z.object({
  top: z.number(),
  right: z.number(),
  bottom: z.number(),
  left: z.number(),
  unit: z.enum(["mm"]).default("mm"),
});
export type Margins = z.infer<typeof MarginsSchema>;

export const PageSchema = z.object({
  size: z.literal("A4"),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  margins: MarginsSchema.default({
    top: 20,
    right: 20,
    bottom: 20,
    left: 20,
    unit: "mm",
  }),
});
export type PageConfig = z.infer<typeof PageSchema>;

export const RoleTypographySchema = z
  .object({
    fontSize: z.number().optional(),
    fontWeight: z.number().optional(),
    color: z.string().optional(),
    lineHeight: z.number().optional(),
    letterSpacing: z.number().optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    transform: z.enum(["none", "uppercase", "lowercase", "capitalize"]).optional(),
  })
  .passthrough();
export type RoleTypography = z.infer<typeof RoleTypographySchema>;

export const TypographySchema = z.object({
  heading: RoleTypographySchema.optional(),
  subheading: RoleTypographySchema.optional(),
  body: RoleTypographySchema.optional(),
});
export type Typography = z.infer<typeof TypographySchema>;

export const ThemeSchema = z.object({
  fontFamily: z.string().default("Inter"),
  headingFont: z.string().optional(),
  subheadingFont: z.string().optional(),
  bodyFont: z.string().optional(),
  primaryColor: z.string().default("#111111"),
  secondaryColor: z.string().default("#666666"),
  typography: TypographySchema.optional(),
});
export type Theme = z.infer<typeof ThemeSchema>;

export const HeaderFooterSchema = z.object({
  enabled: z.boolean().default(false),
  pageNumbers: z.boolean().default(false),
});

export const LogoConfigSchema = z.object({
  src: z.string(),
  align: z.enum(["left", "right"]).default("left"),
  width: z.number().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export const HeaderSchema = HeaderFooterSchema.extend({
  logo: LogoConfigSchema.nullable().optional(),
});
export type HeaderConfig = z.infer<typeof HeaderSchema>;

export const DocumentSchema = z.object({
  version: z.number().default(1),
  page: PageSchema,
  theme: ThemeSchema,
  header: HeaderSchema,
  footer: HeaderFooterSchema,
  elements: z.array(DocumentElementSchema),
});
export type DocumentSchema = z.infer<typeof DocumentSchema>;
