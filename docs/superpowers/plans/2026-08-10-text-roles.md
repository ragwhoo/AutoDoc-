# Semantic Text Roles (heading / subheading / body) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify `heading` and `text` element types into a single `text` element with a `role` field (heading/subheading/body), backed by shared role-default styles used consistently by the web preview and PDF export.

**Architecture:** A single `text` element type carrying `role`. Role defaults (fontSize/fontWeight) live in one module (`src/domain/typography.ts`) consumed by both the preview component and the server renderer so they always match. `parseDocument` migrates old persisted docs (`heading`→`text`+role heading, old `text`→`text`+role body). AI generator and fidelity utilities are updated to the unified model.

**Tech Stack:** TypeScript, Zod (domain schema), React (preview), Node (server renderer), `npx tsx` smoke scripts (console.assert, no test framework).

---

**Spec:** `docs/superpowers/specs/2026-08-10-text-roles-design.md`

## Task 1: Add role defaults module

**Files:**
- Create: `src/domain/typography.ts`

- [ ] **Step 1: Create `src/domain/typography.ts`**

```ts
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
```

Note: This imports `TextRole` and `Element` from `./schema`, which are introduced in Task 2. The file compiles once Task 2 is done; do not typecheck this file in isolation before then.

- [ ] **Step 2: Verify it exists**

Run: `Test-Path src/domain/typography.ts`
Expected: `True`

- [ ] **Step 3: Commit**

```bash
git add src/domain/typography.ts
git commit -m "feat(text-roles): add shared text role defaults module"
```

## Task 2: Unify schema — replace heading/text with one text element

**Files:**
- Modify: `src/domain/schema.ts`

- [ ] **Step 1: Replace `HeadingElement` and `TextElement` with a unified `TextElement`**

In `src/domain/schema.ts`, replace the `HeadingElement` and `TextElement` definitions (currently lines 25-37) with:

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

(Keep `FieldElement`, `ImageElement`, `DividerElement`, etc. unchanged.)

- [ ] **Step 2: Remove `HeadingElement` from the discriminated unions**

In `src/domain/schema.ts`:
- In `ElementSchema` (lines 81-90), remove the `HeadingElement,` line.
- In `DocumentElementSchema` (lines 101-111), remove the `HeadingElement,` line.

Both unions already list `TextElement`, so `text` remains valid.

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: Errors ONLY in files still referencing `type: "heading"` or `HeadingElement` (ComponentsPanel, ElementView, renderer, fidelity, gemini, demo, smoke scripts). `schema.ts` itself should be clean.

- [ ] **Step 4: Commit**

```bash
git add src/domain/schema.ts
git commit -m "feat(text-roles): unify heading/text into single text element with role"
```

## Task 3: Migrate old persisted docs in validation

**Files:**
- Modify: `src/domain/validation.ts`

- [ ] **Step 1: Add migration before Zod validation**

In `src/domain/validation.ts`, add a helper and call it inside `parseDocument` so old `heading`/`text` shapes are rewritten before `DocumentSchema.safeParse`. Replace the existing `parseDocument`:

```ts
function migrateTextRoles(input: unknown): unknown {
  if (input == null || typeof input !== "object") return input;
  const root = input as { elements?: unknown };
  if (!Array.isArray(root.elements)) return input;
  const migrateEl = (el: any): any => {
    if (el && typeof el === "object") {
      if (el.type === "heading") {
        return { ...el, type: "text", role: "heading" };
      }
      if (el.type === "text" && el.role === undefined) {
        return { ...el, role: "body" };
      }
      if (el.type === "section" && Array.isArray(el.children)) {
        return { ...el, children: el.children.map(migrateEl) };
      }
    }
    return el;
  };
  return { ...root, elements: root.elements.map(migrateEl) };
}

export function parseDocument(input: unknown): ValidationResult {
  const migrated = migrateTextRoles(input);
  const res = DocumentSchema.safeParse(migrated);
  if (!res.success) return { ok: false, errors: res.error.issues.map((i) => i.message) };
  return { ok: true, data: normalizeDocument(res.data) };
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: `validation.ts` compiles (remaining errors in consumer files fixed later).

- [ ] **Step 3: Commit**

```bash
git add src/domain/validation.ts
git commit -m "feat(text-roles): migrate legacy heading/text docs on parse"
```

## Task 4: Update preview renderer (ElementView)

**Files:**
- Modify: `src/components/document/ElementView.tsx`

- [ ] **Step 1: Update the text/heading cases**

Replace the `heading` and `text` cases in `ElementView.tsx` (currently lines 4-16) with a single `text` case using `textFontStyle` and a role→tag map. Replace the whole file body after imports:

```tsx
import type { Element, TextRole } from "@/domain/schema";
import { textFontStyle } from "@/domain/typography";

const ROLE_TAG: Record<TextRole, "h3" | "h4" | "p"> = {
  heading: "h3",
  subheading: "h4",
  body: "p",
};

export function ElementView({ el }: { el: Element }) {
  switch (el.type) {
    case "text": {
      const { fontSize, fontWeight } = textFontStyle(el);
      const Tag = ROLE_TAG[el.role];
      return (
        <Tag
          data-el={el.id}
          style={{
            fontFamily: el.style?.fontFamily,
            fontSize,
            fontWeight,
            margin: "0 0 3mm",
          }}
        >
          {el.content}
        </Tag>
      );
    }
    case "field": {
      const v = el.value ?? el.label;
      return (
        <p data-el={el.id} data-key={el.key} style={{ fontSize: el.style?.fontSize, margin: "0 0 3mm" }}>
          {v}
        </p>
      );
    }
    case "image":
      return (
        <img
          data-el={el.id}
          src={el.src}
          alt={el.alt ?? ""}
          style={{
            width: el.style?.width ? `${el.style.width}mm` : "100%",
            height: el.style?.height ? `${el.style.height}mm` : "auto",
            maxWidth: "100%",
          }}
        />
      );
    case "divider":
      return (
        <hr
          data-el={el.id}
          style={{ width: "100%", border: "0", borderTop: "1px solid #999", margin: "2mm 0" }}
        />
      );
    case "bulletList":
      return (
        <ul
          data-el={el.id}
          style={{ margin: "1mm 0 3mm", paddingLeft: "6mm", fontSize: el.style?.fontSize, listStyle: "disc" }}
        >
          {el.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case "table":
      return (
        <table
          data-el={el.id}
          style={{ width: "100%", borderCollapse: "collapse", fontSize: el.style?.fontSize, margin: "1mm 0 3mm" }}
        >
          <thead>
            {el.rows[0] ? (
              <tr>
                {el.rows[0].map((cell, ci) => (
                  <th
                    key={ci}
                    style={{ border: "1px solid #999", padding: "4px 8px", textAlign: "left", background: "#f3f3f3" }}
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            ) : null}
          </thead>
          <tbody>
            {el.rows.slice(1).map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ border: "1px solid #999", padding: "4px 8px", textAlign: "left", verticalAlign: "top" }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `ElementView.tsx`. Note: there may be a pre-existing unused-variable warning for the removed `h3` import path — this file previously had no such issue. Confirm no new errors in this file specifically.

- [ ] **Step 3: Commit**

```bash
git add src/components/document/ElementView.tsx
git commit -m "feat(text-roles): render text roles via shared defaults in preview"
```

## Task 5: Update server renderer (renderer.ts) for PDF parity

**Files:**
- Modify: `src/server/renderer/renderer.ts`

- [ ] **Step 1: Update `flowStyle` import usage and the text/heading cases**

Add the `textFontStyle` import and a role→tag map. Replace the `case "heading":` and `case "text":` in `renderElement` (lines 55-59) with a single `text` case. Also update the `h3` CSS rule to include `h4`.

Import change at top of file:

```ts
import type { DocumentSchema, Element, DocumentElement } from "@/domain/schema";
import { textFontStyle, TEXT_ROLE_DEFAULTS } from "@/domain/typography";
```

Add near the other constants (after `MM`):

```ts
const ROLE_TAG: Record<"heading" | "subheading" | "body", "h3" | "h4" | "p"> = {
  heading: "h3",
  subheading: "h4",
  body: "p",
};
```

Now replace the current `renderElement` opening plus its `heading`/`text` cases (lines 53-59) with the unified version below. Note that `flowStyle(el)` may already emit `font-size`/`font-weight` from `el.style`; appending the role-derived `font-size`/`font-weight` after it is harmless because in CSS the later declaration wins, and `textFontStyle` returns the explicit value when present (identical) or the role default otherwise:

```ts
function renderElement(el: Element): string {
  const base = el.type === "pageBreak" ? "" : flowStyle(el);
  switch (el.type) {
    case "text": {
      const { fontSize, fontWeight } = textFontStyle(el);
      const Tag = ROLE_TAG[el.role];
      return `<${Tag} data-el="${esc(el.id)}" style="${base};font-size:${fontSize}px;font-weight:${fontWeight};">${esc(el.content)}</${Tag}>`;
    }
```

(Keep the rest of `renderElement`'s cases unchanged. The `heading` case is removed. Note: `const style = ...` is now `const base = ...` — there is no separate `style` variable in the new code.)

- [ ] **Step 2: Update the `h3` CSS rule to include `h4`**

In `renderDocument`, change the CSS rule at line 175:

```css
h3 { margin: 2mm 0 1mm 0; }
```

to:

```css
h3, h4 { margin: 2mm 0 1mm 0; }
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `renderer.ts`. The import of `TEXT_ROLE_DEFAULTS` is unused here (only `textFontStyle` and `ROLE_TAG` are used) — drop `TEXT_ROLE_DEFAULTS` from the import to avoid an unused-import warning:

```ts
import { textFontStyle } from "@/domain/typography";
```

- [ ] **Step 4: Commit**

```bash
git add src/server/renderer/renderer.ts
git commit -m "feat(text-roles): render text roles in PDF export matching preview"
```

## Task 6: Update fidelity text extraction

**Files:**
- Modify: `src/server/import/fidelity.ts`

- [ ] **Step 1: Collapse the heading/text cases**

In `collectElementText` (lines 41-45), replace:

```ts
  switch (el.type) {
    case "heading":
    case "text":
      parts.push(el.content);
      break;
```

with:

```ts
  switch (el.type) {
    case "text":
      parts.push(el.content);
      break;
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `fidelity.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/server/import/fidelity.ts
git commit -m "feat(text-roles): update fidelity extraction for unified text element"
```

## Task 7: Update AI generator (gemini.ts)

**Files:**
- Modify: `src/server/ai/gemini.ts`

- [ ] **Step 1: Merge `HEADING_SCHEMA` and `TEXT_SCHEMA` into one `TEXT_SCHEMA`**

Replace the `HEADING_SCHEMA` (lines 300-310) and `TEXT_SCHEMA` (lines 312-322) definitions with a single `TEXT_SCHEMA`:

```ts
const TEXT_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["text"] },
    role: { type: "string", enum: ["heading", "subheading", "body"] },
    content: { type: "string" },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "content"],
};
```

- [ ] **Step 2: Remove `HEADING_SCHEMA` from the `anyOf` lists**

In `LEAF_SCHEMA` (lines 396-405), remove the `HEADING_SCHEMA,` line. In `ELEMENT_SCHEMA` (lines 420-430), remove the `HEADING_SCHEMA,` line.

- [ ] **Step 3: Update the system prompt text**

In the `HEADINGS:` guidance section (lines 75-87), replace:

```
HEADINGS:

Use "heading" elements to establish hierarchy.

Use headings for:

- Major sections
- Meaningful subsections
- Important document titles

Do NOT create headings for individual sentences, facts, or bullet points.

Use heading levels if supported by the schema.
```

with:

```
HEADINGS AND SUBHEADINGS:

Use "text" elements with role "heading" to establish major hierarchy.

Use headings for:

- Major sections
- Important document titles

Use role "subheading" for meaningful subsections.

Use role "body" (or omit the role field) for normal prose paragraphs.

Do NOT create headings for individual sentences, facts, or bullet points.
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `gemini.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/server/ai/gemini.ts
git commit -m "feat(text-roles): emit unified text element with role in AI generation"
```

## Task 8: Update ComponentsPanel to insert three role blocks

**Files:**
- Modify: `src/components/editor/ComponentsPanel.tsx`

- [ ] **Step 1: Replace Heading/Text items with three role items**

In the `items` array (lines 17-24), replace the `Heading` and `Text` entries with:

```ts
    {
      label: "Heading",
      make: () => ({ type: "text", role: "heading", content: "New Heading", style: { fontSize: 24, fontWeight: 700 } }),
    },
    {
      label: "Subheading",
      make: () => ({ type: "text", role: "subheading", content: "New Subheading", style: { fontSize: 16, fontWeight: 600 } }),
    },
    {
      label: "Body",
      make: () => ({ type: "text", role: "body", content: "Paragraph text", style: { fontSize: 12 } }),
    },
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `ComponentsPanel.tsx`.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/ComponentsPanel.tsx
git commit -m "feat(text-roles): add Heading/Subheading/Body insert blocks"
```

## Task 9: Update PropertiesPanel with Role control

**Files:**
- Modify: `src/components/editor/PropertiesPanel.tsx`

- [ ] **Step 1: Add a Role select and update the content condition**

Import `TEXT_ROLE_DEFAULTS` and `TextRole`:

```tsx
import type { DocumentElement, Element, HeaderConfig, TextRole } from "@/domain/schema";
import { TEXT_ROLE_DEFAULTS } from "@/domain/typography";
```

Change the `setContent` helper (line 45) from `Extract<Element, { type: "heading" }>` to the unified text type:

```tsx
  const setContent = (content: string) => onChange({ ...(element as Extract<Element, { type: "text" }>), content });
```

Replace the `heading`/`text` condition block (lines 147-156) with a Role select + content textarea + size/weight overrides. Also update `setRole` helper. Add after `setContent`:

```tsx
  const setRole = (role: TextRole) =>
    onChange({
      ...(element as Extract<Element, { type: "text" }>),
      role,
      style: { ...(element as Extract<Element, { type: "text" }>).style, ...TEXT_ROLE_DEFAULTS[role] },
    });
```

Replace lines 147-156:

```tsx
      {element.type === "text" ? (
        <>
          <label className="flex flex-col gap-1 text-sm">
            Role
            <select
              className="border border-neutral-300 rounded p-1"
              value={element.role}
              onChange={(e) => setRole(e.target.value as TextRole)}
            >
              <option value="heading">Heading</option>
              <option value="subheading">Subheading</option>
              <option value="body">Body</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Content
            <textarea
              className="border border-neutral-300 rounded p-1"
              value={element.content}
              onChange={(e) => setContent(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Font size (px)
            <input
              type="number"
              className="border border-neutral-300 rounded p-1"
              value={element.style?.fontSize ?? TEXT_ROLE_DEFAULTS[element.role].fontSize}
              onChange={(e) =>
                onChange({ ...element, style: { ...element.style, fontSize: Number(e.target.value) } })
              }
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Font weight
            <input
              type="number"
              className="border border-neutral-300 rounded p-1"
              value={element.style?.fontWeight ?? TEXT_ROLE_DEFAULTS[element.role].fontWeight}
              onChange={(e) =>
                onChange({ ...element, style: { ...element.style, fontWeight: Number(e.target.value) } })
              }
            />
          </label>
        </>
      ) : null}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `PropertiesPanel.tsx`.

- [ ] **Step 3: Commit**

```bash
git add src/components/editor/PropertiesPanel.tsx
git commit -m "feat(text-roles): add Role picker and size/weight overrides"
```

## Task 10: Update demo document

**Files:**
- Modify: `src/lib/demo.ts`

- [ ] **Step 1: Use unified text elements with roles**

Replace the `elements` array (lines 14-29) with one that exercises all three roles:

```ts
    elements: [
      {
        id: "title",
        type: "text",
        role: "heading",
        content: "Employee Onboarding",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
      },
      {
        id: "subtitle",
        type: "text",
        role: "subheading",
        content: "Welcome to Northstar",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 16, fontWeight: 600, fontFamily: "Montserrat" },
      },
      {
        id: "welcome",
        type: "text",
        role: "body",
        content: "Welcome to the team. This paragraph introduces the onboarding program and what to expect in the coming days.",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 12 },
      },
    ],
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: No errors in `demo.ts`.

- [ ] **Step 3: Commit**

```bash
git add src/lib/demo.ts
git commit -m "feat(text-roles): showcase heading/subheading/body in demo document"
```

## Task 11: Update and extend smoke tests

**Files:**
- Modify: `scripts/domain-smoke.ts`
- Modify: `scripts/renderer-smoke.ts`
- Modify: `scripts/font-render-smoke.ts`
- Modify: `scripts/font-demo-smoke.ts`
- Modify: `scripts/schema-smoke.ts`
- Modify: `scripts/normalize-document-smoke.ts`
- Modify: `scripts/layout-smoke.ts`
- Modify: `scripts/fidelity-extract-smoke.ts`
- Create: `scripts/text-roles-smoke.ts`

- [ ] **Step 1: Update `scripts/domain-smoke.ts`**

Change the top-level `heading` element (line 17) from `type: "heading"` to `type: "text", role: "heading"`. The section child `text` (line 38) stays as-is (role defaults to body).

- [ ] **Step 2: Update `scripts/renderer-smoke.ts`**

Change the `heading` element (line 17) to `type: "text", role: "heading"`. Add an assertion that the renderer emits an `h3` for a heading-role text and an `h4` for subheading. Append before the final `console.log`:

```ts
const rolesDoc = parseDocument({
  version: 1,
  page: { size: "A4", orientation: "portrait", margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" } },
  theme: { fontFamily: "Inter", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    { id: "h", type: "text", role: "heading", content: "H", position: { x: 0, y: 0, unit: "mm" } },
    { id: "sh", type: "text", role: "subheading", content: "SH", position: { x: 0, y: 0, unit: "mm" } },
    { id: "b", type: "text", role: "body", content: "B", position: { x: 0, y: 0, unit: "mm" } },
  ],
});
if (!rolesDoc.ok) throw new Error("roles doc invalid");
const rolesHtml = renderDocument(rolesDoc.data);
console.assert(rolesHtml.includes("<h3"), "heading role renders as h3");
console.assert(rolesHtml.includes("<h4"), "subheading role renders as h4");
console.assert(rolesHtml.includes("font-size:24px"), "heading default size 24px");
console.assert(rolesHtml.includes("font-size:16px"), "subheading default size 16px");
console.assert(rolesHtml.includes("font-size:12px"), "body default size 12px");
console.assert(rolesHtml.includes("font-weight:700"), "heading default weight 700");
console.assert(rolesHtml.includes("font-weight:600"), "subheading default weight 600");
```

- [ ] **Step 3: Update `scripts/font-render-smoke.ts`**

Change the `heading` element (line 17) to `type: "text", role: "heading"`. Update the `font-demo-smoke` reference: the demo's heading is now a `text` element.

- [ ] **Step 4: Update `scripts/font-demo-smoke.ts`**

Replace lines 5-7 (which look for `type === "heading"`) with:

```ts
const title = d.elements.find((e) => e.type === "text" && e.role === "heading");
console.assert(title !== undefined, "demo has a heading-role text");
console.assert(title && title.style?.fontFamily === "Anton", "demo heading uses Anton");
```

- [ ] **Step 5: Update `scripts/schema-smoke.ts`**

Change the two `heading` elements (lines 15, 17) to `type: "text", role: "heading"`. The pageBreak assertion is unchanged.

- [ ] **Step 6: Update `scripts/normalize-document-smoke.ts`**

Change the nested `heading` element (line 15) to `type: "text", role: "heading"`. Update the assertion comment (line 38) referencing "heading" to "text" (the `h1` id can stay).

- [ ] **Step 7: Update `scripts/layout-smoke.ts`**

Change the `heading()` helper (line 60-62) to return a unified text element:

```ts
function heading(id: string, content: string) {
  return { id, type: "text" as const, role: "heading" as const, content, position: { x: 0, y: 0, unit: "mm" as const }, style: { fontSize: 16, fontWeight: 700 } };
}
```

In TEST 6 (lines 134-148), change the `heading` element (line 139) to `type: "text", role: "heading"`.

- [ ] **Step 8: Update `scripts/fidelity-extract-smoke.ts`**

Change the `heading` element (line 12) to `type: "text", role: "heading"`.

- [ ] **Step 9: Create `scripts/text-roles-smoke.ts`**

```ts
import { textFontStyle, TEXT_ROLE_DEFAULTS } from "../src/domain/typography";
import { parseDocument } from "../src/domain/validation";

// Defaults per role.
console.assert(TEXT_ROLE_DEFAULTS.heading.fontSize === 24, "heading default 24");
console.assert(TEXT_ROLE_DEFAULTS.subheading.fontSize === 16, "subheading default 16");
console.assert(TEXT_ROLE_DEFAULTS.body.fontSize === 12, "body default 12");
console.assert(TEXT_ROLE_DEFAULTS.heading.fontWeight === 700, "heading weight 700");
console.assert(TEXT_ROLE_DEFAULTS.subheading.fontWeight === 600, "subheading weight 600");

// textFontStyle folds explicit overrides over role defaults.
const overridden = textFontStyle({ role: "heading", style: { fontSize: 30, fontWeight: 400 } });
console.assert(overridden.fontSize === 30, "explicit fontSize wins over role default");
console.assert(overridden.fontWeight === 400, "explicit fontWeight wins over role default");

// Migration: old heading shape -> text + role heading.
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
console.assert(h && h.role === "heading", "old heading migrated to role heading");
const t = migrated.data.elements.find((e) => e.type === "text" && e.id === "t");
console.assert(t && t.role === "body", "old text migrated to role body");
const sec = migrated.data.elements.find((e) => e.type === "section");
const sh = sec && sec.type === "section" ? sec.children.find((c) => c.type === "text" && c.id === "sh") : undefined;
console.assert(sh && sh.type === "text" && sh.role === "heading", "nested heading migrated to role heading");
console.log("text-roles-smoke OK");
```

- [ ] **Step 10: Run all smoke scripts**

Run each of the following and confirm "OK":

```bash
npx tsx scripts/text-roles-smoke.ts
npx tsx scripts/domain-smoke.ts
npx tsx scripts/renderer-smoke.ts
npx tsx scripts/font-render-smoke.ts
npx tsx scripts/font-demo-smoke.ts
npx tsx scripts/schema-smoke.ts
npx tsx scripts/normalize-document-smoke.ts
npx tsx scripts/fidelity-extract-smoke.ts
npx tsx scripts/layout-smoke.ts
```

Expected: each prints its `... OK` line.

- [ ] **Step 11: Typecheck**

Run: `npx tsc --noEmit`
Expected: Clean (no errors).

- [ ] **Step 12: Commit**

```bash
git add scripts/
git commit -m "feat(text-roles): update smokes and add text-roles smoke test"
```

## Task 12: Final verification

- [ ] **Step 1: Typecheck**

Run: `npx tsc --noEmit`
Expected: Clean.

- [ ] **Step 2: Run the full smoke suite**

Run each script in Task 11 Step 10 plus `npx tsx scripts/fidelity-check.ts` if present. Confirm all pass.

- [ ] **Step 3: Manual browser check**

Start the dev server (`npm run dev`), click **New** in the toolbar to clear any stored doc, then:
- Insert **Heading**, **Subheading**, **Body** from the Components panel.
- Select each and confirm the preview shows distinct sizes (24/16/12) and weights (700/600/400).
- Change a text element's Role in the Properties panel and confirm its size/weight reset to that role's defaults.
- Manually override font size/weight and confirm the override wins.
- Export to PDF and confirm it matches the preview.

- [ ] **Step 4: Commit any leftover changes**

```bash
git status --short
git add -A
git commit -m "chore: final text-roles verification"
```

