# Design: Semantic Text Roles (heading / subheading / body)

Date: 2026-08-10
Status: Approved

## Problem

The editor has two nearly-identical text element types, `heading` (rendered as `<h3>`) and `text` (rendered as `<p>`), with no `subheading` and no semantic way to label a block as heading/subheading/body. Default sizes/weights are hardcoded separately in the preview and the PDF renderer, so they can drift.

## Goal

Let users distinguish a block's role (heading / subheading / body). Each role carries sensible default font size & weight. The defaults are defined in one place and used by **both** the web preview and the PDF export so they always match. Users can manually override size/weight per element; explicit overrides win over role defaults.

## Approach

Unify `heading` and `text` into a single `text` element with a `role` field, and introduce a single source of truth for role defaults shared by preview and renderer.

## Design

### 1. Schema — `src/domain/schema.ts`

Replace `HeadingElement` and `TextElement` with one `TextElement`:

```ts
export const TextRoleSchema = z.enum(["heading", "subheading", "body"]);
export type TextRole = z.infer<typeof TextRoleSchema>;

export const TextElement = z.object({
  id: z.string().min(1),
  type: z.literal("text"),
  role: TextRoleSchema.default("body"),
  content: z.string(),
  ...baseStyle,
});
```

Remove `HeadingElement`. Drop `heading` from the discriminated unions in `ElementSchema` and `DocumentElementSchema` (they keep `text`).

### 2. Migration — `src/domain/validation.ts`

Old docs/presets persisted in localStorage (and saved JSON) use `type:"heading"` or `type:"text"` and would fail the new schema. Add a pre-normalization step inside `parseDocument` (before Zod validation) that rewrites:

- `{ type: "heading", ...rest }` → `{ type: "text", role: "heading", ...rest }`
- `{ type: "text", ...rest }` → `{ type: "text", role: "body", ...rest }`

so existing user documents keep working. Because `role` has a `default("body")`, simply passing an old `text` through is also safe, but the explicit rewrite documents intent and covers the `heading` → `text` type change.

### 3. Role defaults — new `src/domain/typography.ts`

Single source of truth used by both renderers:

```ts
export const TEXT_ROLE_DEFAULTS: Record<TextRole, { fontSize: number; fontWeight: number }> = {
  heading:    { fontSize: 24, fontWeight: 700 },
  subheading: { fontSize: 16, fontWeight: 600 },
  body:       { fontSize: 12, fontWeight: 400 },
};

// Effective style: role defaults overridden by explicit style fields.
export function textFontStyle(el: {
  role: TextRole;
  style?: { fontSize?: number; fontWeight?: number };
}): { fontSize: number; fontWeight: number } {
  const def = TEXT_ROLE_DEFAULTS[el.role];
  return {
    fontSize: el.style?.fontSize ?? def.fontSize,
    fontWeight: el.style?.fontWeight ?? def.fontWeight,
  };
}
```

### 4. Renderers use the shared helper (preview === PDF)

- **Preview** — `src/components/document/ElementView.tsx`: `case "text"` renders a semantic tag using `textFontStyle(el)`, merged with `style.fontFamily`, `style.color`, `style.align`.
- **PDF** — `src/server/renderer/renderer.ts`: replace the removed `heading` case; `case "text"` emits the same semantic tag and inlines the same `font-size`/`font-weight` from `textFontStyle(el)` plus the existing style fields. This makes the PDF font size/weight explicit (previously heading relied on browser defaults), so preview and PDF match exactly.

**HTML tag mapping per role** (semantic, consistent in preview and PDF):
- `heading` → `<h3>`
- `subheading` → `<h4>`
- `body` → `<p>`

Section titles remain `<h2>`. Update the CSS block in `renderer.ts` (heading `h1..h4` rules) so margins/break-avoidance apply to `h4` too.

### 5. UI

**ComponentsPanel.tsx** — replace the "Heading"/"Text" items with three insertable blocks:
- "Heading" → `{ type:"text", role:"heading", content:"New Heading" }`
- "Subheading" → `{ type:"text", role:"subheading", content:"New Subheading" }`
- "Body" → `{ type:"text", role:"body", content:"Paragraph text" }`

Each created with `style` pre-filled from `TEXT_ROLE_DEFAULTS[role]`.

**PropertiesPanel.tsx** — for `text` elements show:
- a **Role** `<select>` (Heading / Subheading / Body)
- the **Content** textarea (existing)
- **Font size** and **Font weight** number inputs for manual override

Changing Role resets `style.fontSize`/`style.fontWeight` to that role's defaults. Editing the size/weight inputs afterward overrides.

### 6. Behavior rule

Selecting a role writes that role's default `fontSize`/`fontWeight` into `element.style`. Manual edits to those fields win via `textFontStyle`. Switching role replaces the size/weight with the new role's defaults.

### 7. Other consumers (update all `heading` references)

Two server-side consumers produce or read `heading` elements and must be updated so the unified model stays valid end-to-end:

- **`src/server/ai/gemini.ts`** — the JSON schema used to constrain AI output defines a separate `HEADING_SCHEMA` and `TEXT_SCHEMA`, both included in `LEAF_SCHEMA` and `ELEMENT_SCHEMA`. Replace them with a single `TEXT_SCHEMA` whose `type` enum is `["text"]` and which includes an optional `role` property (`enum: ["heading","subheading","body"]`). Update the system prompt text (the "HEADINGS:" guidance) to instruct the model to use `role: "heading"` for major sections/titles, `role: "subheading"` for subsections, and `role: "body"` (or omit `role`) for prose paragraphs. Remove `HEADING_SCHEMA` from both `anyOf` lists.
- **`src/server/import/fidelity.ts`** — `collectElementText` has `case "heading": case "text":`. Collapse to a single `case "text":` (subheading text is still prose content that counts toward fidelity). The rest of fidelity logic (`extractCriticalTerms`, `checkFidelity`) is role-agnostic and unchanged.

### 8. Demo & smoke tests

- **`src/lib/demo.ts`** — update to unified `text` + roles so the showcase exercises all three: title = heading, subtitle = subheading, paragraphs = body.
- **`scripts/font-render-smoke.ts` / `font-demo-smoke.ts`** — update element shapes; assert heading/subheading/body resolve to the correct default sizes and that the preview style matches the renderer style for the same element.
- Add a **migration smoke** asserting an old-shaped doc (`{ type:"heading", ... }`) parses via `parseDocument` to `text` + `role:"heading"`.
- Update any import-fidelity fixtures/tests that reference the `heading` type.

## Verification

- `npx tsc --noEmit`
- Smoke scripts run via `npx tsx scripts/<name>.ts` (console.assert convention, no test framework).
- Update the smoke scripts that build elements with `type:"heading"` — `scripts/domain-smoke.ts`, `scripts/renderer-smoke.ts`, `scripts/font-render-smoke.ts`, `scripts/schema-smoke.ts`, `scripts/normalize-document-smoke.ts`, `scripts/layout-smoke.ts`, `scripts/fidelity-extract-smoke.ts`, `scripts/font-demo-smoke.ts` — to use the unified `text` + `role` shape, or to assert the migration path.
- Manual: reload app, click New (clears old stored doc), insert Heading/Subheading/Body, verify distinct sizes; change Role and confirm defaults reset; export PDF and confirm it matches the preview.
