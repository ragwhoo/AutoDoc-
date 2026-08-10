# Font Import Utility + Anton & Montserrat Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bundle Anton and Montserrat woff2 fonts so they render identically in both the web editor preview and the exported PDF, and expose a font picker in the editor to showcase them.

**Architecture:** A shared font registry (`src/lib/fonts.ts`) is the single source of truth mapping family → bundled woff2 assets. The PDF renderer base64-inlines those files as `@font-face` rules into the generated HTML so the headless Chromium needs no network; the web preview loads the same files via static `@font-face` in `globals.css` and applies `doc.theme.fontFamily` on the A4 sheet. A Font dropdown in the properties panel sets `theme.fontFamily`.

**Tech Stack:** Next.js 15, React 19, Playwright (PDF render), TypeScript, `tsx` for smoke scripts. Test convention: `console.assert` smoke scripts run via `npx tsx scripts/<name>.ts` (no test framework).

---

## Font asset sources (latin subsets)

Download these woff2 files (confirmed working URLs, Google Fonts static CDN):

| Local file | Source URL |
|---|---|
| `public/fonts/anton-400.woff2` | `https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm3Kz-C8.woff2` |
| `public/fonts/montserrat-400.woff2` | `https://fonts.gstatic.com/s/montserrat/v31/JTUSjIg1_i6t8kCHKm459Wlhyw.woff2` |
| `public/fonts/montserrat-700.woff2` | `https://fonts.gstatic.com/s/montserrat/v31/JTUSjIg1_i6t8kCHKm459Wlhyw.woff2` |

> Montserrat is a variable font; the 400 and 700 latin files are the same bytes. Downloading the same URL to both filenames is intentional and keeps the registry self-describing.

---

### Task 1: Download and commit the font assets

**Files:**
- Create: `public/fonts/anton-400.woff2`
- Create: `public/fonts/montserrat-400.woff2`
- Create: `public/fonts/montserrat-700.woff2`

- [ ] **Step 1: Ensure the target directory exists**

Run:
```powershell
New-Item -ItemType Directory -Force -Path "public\fonts" | Out-Null
Test-Path "public\fonts"
```
Expected: `True`

- [ ] **Step 2: Download the three woff2 files**

Run (PowerShell):
```powershell
Invoke-WebRequest -UseBasicParsing -OutFile "public\fonts\anton-400.woff2" "https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm3Kz-C8.woff2"
Invoke-WebRequest -UseBasicParsing -OutFile "public\fonts\montserrat-400.woff2" "https://fonts.gstatic.com/s/montserrat/v31/JTUSjIg1_i6t8kCHKm459Wlhyw.woff2"
Invoke-WebRequest -UseBasicParsing -OutFile "public\fonts\montserrat-700.woff2" "https://fonts.gstatic.com/s/montserrat/v31/JTUSjIg1_i6t8kCHKm459Wlhyw.woff2"
```

- [ ] **Step 3: Verify files downloaded and are valid woff2 (start with "wOF2")**

Run:
```powershell
Get-ChildItem "public\fonts\*.woff2" | Select-Object Name, Length | Format-Table -AutoSize
$b = [System.IO.File]::ReadAllBytes("C:\Users\raghu\Desktop\AutoDoc\public\fonts\anton-400.woff2")
[System.Text.Encoding]::ASCII.GetString($b[0..3])
```
Expected: three files each non-zero length; `wOF2` magic bytes.

- [ ] **Step 4: Commit**

```bash
git add public/fonts
git commit -m "feat(fonts): add bundled Anton and Montserrat woff2 assets"
```

---

### Task 2: Font registry — `src/lib/fonts.ts`

**Files:**
- Create: `src/lib/fonts.ts`
- Test: `scripts/fonts-smoke.ts`

- [ ] **Step 1: Write the failing smoke test**

Create `scripts/fonts-smoke.ts`:
```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/fonts-smoke.ts`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` for `../src/lib/fonts`.

- [ ] **Step 3: Implement the registry**

Create `src/lib/fonts.ts`:
```ts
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/fonts-smoke.ts`
Expected: `fonts-smoke OK`

- [ ] **Step 5: Commit**

```bash
git add src/lib/fonts.ts scripts/fonts-smoke.ts
git commit -m "feat(fonts): add font registry for Anton and Montserrat"
```

---

### Task 3: PDF renderer — base64-inline `@font-face`

**Files:**
- Modify: `src/server/renderer/renderer.ts` (add `fontFaceCss`, inject into `renderDocument` `<head>`)
- Test: `scripts/font-render-smoke.ts`

- [ ] **Step 1: Write the failing smoke test**

Create `scripts/font-render-smoke.ts`:
```ts
import { renderDocument } from "../src/server/renderer/renderer";
import { parseDocument } from "../src/domain/validation";

const doc = parseDocument({
  version: 1,
  page: {
    size: "A4",
    orientation: "portrait",
    margins: { top: 20, right: 20, bottom: 20, left: 20, unit: "mm" },
  },
  theme: { fontFamily: "Montserrat", primaryColor: "#111111", secondaryColor: "#666666" },
  header: { enabled: false },
  footer: { enabled: false, pageNumbers: false },
  elements: [
    {
      id: "title",
      type: "heading",
      content: "Showcase",
      position: { x: 20, y: 30, unit: "mm" },
      style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
    },
  ],
});
if (!doc.ok) throw new Error("setup doc invalid");

const html = renderDocument(doc.data);
console.assert(html.includes("@font-face"), "should include @font-face rules");
console.assert(html.includes("font-family:'Anton'"), "should declare Anton face");
console.assert(html.includes("font-family:'Montserrat'"), "should declare Montserrat face");
console.assert(html.includes("data:font/woff2;base64,"), "should base64-inline woff2 data");
console.assert(html.includes("font-weight:700"), "should declare Montserrat 700 weight");
console.log("font-render-smoke OK");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/font-render-smoke.ts`
Expected: FAIL — `font-render-smoke OK` not printed; one or more assertions fail.

- [ ] **Step 3: Add `fontFaceCss` helper and inject into the document head**

In `src/server/renderer/renderer.ts`:

Add imports at the top:
```ts
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fontAssetsFor } from "@/lib/fonts";
```

Add this function (place near the top, before `renderDocument`):
```ts
const FONT_DIR = join(process.cwd(), "public", "fonts");

export function fontFaceCss(family: string): string {
  const assets = fontAssetsFor(family);
  const blocks: string[] = [];
  for (const a of assets) {
    const file = join(FONT_DIR, a.file);
    if (!existsSync(file)) continue;
    const b64 = readFileSync(file).toString("base64");
    blocks.push(
      `@font-face{font-family:'${a.family}';font-style:${a.style};font-weight:${a.weight};` +
        `src:url(data:font/woff2;base64,${b64}) format('woff2');}`
    );
  }
  return blocks.join("\n");
}
```

In `renderDocument`, inject the CSS into the `<head>`. Change the `<style>` opening so the `@font-face` rules precede the rest (add right after `<meta charset="utf-8"/>`):
```ts
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<style>
${fontFaceCss(doc.theme.fontFamily)}
@page {
```
(Keep the existing `@page { ... }` block and all subsequent CSS unchanged.)

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/font-render-smoke.ts`
Expected: `font-render-smoke OK`

- [ ] **Step 5: Verify no regression in the existing renderer smoke test**

Run: `npx tsx scripts/renderer-smoke.ts`
Expected: `renderer-smoke OK`

- [ ] **Step 6: Commit**

```bash
git add src/server/renderer/renderer.ts scripts/font-render-smoke.ts
git commit -m "feat(fonts): base64-inline @font-face in PDF renderer"
```

---

### Task 4: Web preview — `@font-face` in globals.css

**Files:**
- Modify: `src/app/globals.css`

- [ ] **Step 1: Add `@font-face` rules**

Append these rules to `src/app/globals.css` (after the `@import "tailwindcss";` line is fine; place them before `:root`):
```css
@font-face {
  font-family: 'Anton';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/anton-400.woff2') format('woff2');
}

@font-face {
  font-family: 'Montserrat';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('/fonts/montserrat-400.woff2') format('woff2');
}

@font-face {
  font-family: 'Montserrat';
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url('/fonts/montserrat-700.woff2') format('woff2');
}
```

- [ ] **Step 2: Verify the static files are served**

Run the dev server if not running: `npm run dev`
Then:
```powershell
$r = Invoke-WebRequest -UseBasicParsing "http://localhost:3000/fonts/anton-400.woff2"
$r.StatusCode
```
Expected: `200` (Playwright/dev server must be running).

- [ ] **Step 3: Commit**

```bash
git add src/app/globals.css
git commit -m "feat(fonts): load Anton and Montserrat via @font-face in web preview"
```

---

### Task 5: Apply theme font to the A4 canvas

**Files:**
- Modify: `src/components/document/A4Canvas.tsx`
- Modify: `src/components/editor/EditorApp.tsx`
- Modify: `src/components/document/ElementView.tsx` (apply element `style.fontFamily`)

- [ ] **Step 1: Add a `fontFamily` prop to `A4Canvas`**

In `src/components/document/A4Canvas.tsx`:

Change the props type:
```tsx
export function A4Canvas({
  children,
  margins,
  onMarginsChange,
  logo,
  onLogoChange,
  fontFamily = "Inter",
}: {
  children: ReactNode;
  margins: Margins;
  onMarginsChange?: (m: Margins) => void;
  logo?: { src: string; align: "left" | "right"; x?: number; y?: number; width?: number } | null;
  onLogoChange?: (l: { src: string; align: "left" | "right"; x?: number; y?: number; width?: number }) => void;
  fontFamily?: string;
}) {
```

Change the sheet `style` to use the prop:
```tsx
          padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
          fontFamily: `${fontFamily}, Inter, sans-serif`,
          fontSize: 12,
```

- [ ] **Step 2: Apply element-level `style.fontFamily` in `ElementView`**

In `src/components/document/ElementView.tsx`, add `fontFamily: el.style?.fontFamily` to the heading `<h3>` and text `<p>` inline styles (the showcase heading uses `style.fontFamily: "Anton"`):

`<h3 data-el={el.id} style={{ fontFamily: el.style?.fontFamily, fontWeight: el.style?.fontWeight, fontSize: el.style?.fontSize, margin: "0 0 3mm" }}>`

`<p data-el={el.id} style={{ fontFamily: el.style?.fontFamily, fontSize: el.style?.fontSize, margin: "0 0 3mm" }}>`

- [ ] **Step 3: Pass the theme font from `EditorApp` to `A4Canvas`**

In `src/components/editor/EditorApp.tsx`, add the `fontFamily` prop to the `<A4Canvas>` usage:
```tsx
                <A4Canvas
                  margins={doc.page.margins}
                  fontFamily={doc.theme.fontFamily}
                  logo={doc.header.enabled ? doc.header.logo : null}
                  onLogoChange={(l) =>
                    updateDoc({ ...doc, header: { ...doc.header, logo: l } })
                  }
                  onMarginsChange={(m) =>
                    updateDoc({ ...doc, page: { ...doc.page, margins: { ...m, unit: "mm" } } })
                  }
                >
```

- [ ] **Step 4: Verify no type errors**

Run: `npx tsc --noEmit`
Expected: no output (clean).

- [ ] **Step 5: Commit**

```bash
git add src/components/document/A4Canvas.tsx src/components/document/ElementView.tsx src/components/editor/EditorApp.tsx
git commit -m "feat(fonts): apply theme and element fontFamily in web preview"
```

---

### Task 6: Font picker in the properties panel

**Files:**
- Modify: `src/components/editor/PropertiesPanel.tsx`
- Modify: `src/components/editor/EditorApp.tsx`

- [ ] **Step 1: Add font props to `PropertiesPanel`**

In `src/components/editor/PropertiesPanel.tsx`:

Add to the destructured props:
```tsx
export function PropertiesPanel({
  element,
  onChange,
  onDelete,
  margins,
  onMarginsChange,
  header,
  onHeaderChange,
  themeFont,
  onThemeFontChange,
}: {
  element: DocumentElement | null;
  onChange: (el: DocumentElement) => void;
  onDelete: (id: string) => void;
  margins: { top: number; right: number; bottom: number; left: number };
  onMarginsChange: (m: { top: number; right: number; bottom: number; left: number }) => void;
  header: HeaderConfig;
  onHeaderChange: (h: HeaderConfig) => void;
  themeFont: string;
  onThemeFontChange: (family: string) => void;
}) {
```

Add a font select control right after the closing of the `Header / Logo` block (before the `{element ? (...) : null}` block). Place it inside the `<aside>`:
```tsx
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide pt-1 border-t border-neutral-200">
        Theme
      </div>
      <label className="flex flex-col gap-1 text-sm">
        Font
        <select
          className="border border-neutral-300 rounded p-1"
          value={themeFont}
          onChange={(e) => onThemeFontChange(e.target.value)}
        >
          <option value="Anton">Anton</option>
          <option value="Montserrat">Montserrat</option>
          <option value="Inter">Inter</option>
          <option value="Arial">Arial</option>
        </select>
      </label>
```

- [ ] **Step 2: Wire the theme font props from `EditorApp`**

In `src/components/editor/EditorApp.tsx`, update the `<PropertiesPanel>` usage:
```tsx
            <PropertiesPanel
              element={selected}
              onChange={(el) =>
                updateDoc({
                  ...doc,
                  elements: doc.elements.map((e) => (e.id === el.id ? el : e)),
                })
              }
              onDelete={(id) => {
                if (selectedId === id) setSelectedId(null);
                updateDoc({ ...doc, elements: doc.elements.filter((e) => e.id !== id) });
              }}
              margins={doc.page.margins}
              onMarginsChange={(m) =>
                updateDoc({ ...doc, page: { ...doc.page, margins: { ...m, unit: "mm" } } })
              }
              header={doc.header}
              onHeaderChange={(h) => updateDoc({ ...doc, header: h })}
              themeFont={doc.theme.fontFamily}
              onThemeFontChange={(family) =>
                updateDoc({ ...doc, theme: { ...doc.theme, fontFamily: family } })
              }
            />
```

- [ ] **Step 3: Verify no type errors**

Run: `npx tsc --noEmit`
Expected: no output (clean).

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/PropertiesPanel.tsx src/components/editor/EditorApp.tsx
git commit -m "feat(fonts): add theme font picker to properties panel"
```

---

### Task 7: Showcase fonts in the demo document

**Files:**
- Modify: `src/server/renderer/renderer.ts` (`demoDocument`)
- Test: `scripts/font-demo-smoke.ts`

- [ ] **Step 1: Write the failing smoke test**

Create `scripts/font-demo-smoke.ts`:
```ts
import { demoDocument } from "../src/server/renderer/renderer";

const d = demoDocument();
console.assert(d.theme.fontFamily === "Montserrat", "demo theme uses Montserrat");
const title = d.elements.find((e) => e.type === "heading");
console.assert(title !== undefined, "demo has a heading");
console.assert(title && title.style?.fontFamily === "Anton", "demo heading uses Anton");
console.log("font-demo-smoke OK");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/font-demo-smoke.ts`
Expected: FAIL — assertions about Montserrat/Anton fail (demo currently uses `Inter`, no per-element fontFamily).

- [ ] **Step 3: Update `demoDocument`**

In `src/server/renderer/renderer.ts`, in `demoDocument()`:

Change the theme:
```ts
    theme: { fontFamily: "Montserrat", primaryColor: "#111111", secondaryColor: "#666666" },
```

Change the title heading style (add `fontFamily: "Anton"`):
```ts
      {
        id: "title",
        type: "heading",
        content: "Employee Onboarding",
        position: { x: 0, y: 0, unit: "mm" },
        style: { fontSize: 32, fontWeight: 400, fontFamily: "Anton" },
      },
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/font-demo-smoke.ts`
Expected: `font-demo-smoke OK`

- [ ] **Step 5: Run the renderer smoke test to confirm no regression**

Run: `npx tsx scripts/renderer-smoke.ts`
Expected: `renderer-smoke OK` (the demo change does not affect that test, which builds its own doc).

- [ ] **Step 6: Commit**

```bash
git add src/server/renderer/renderer.ts scripts/font-demo-smoke.ts
git commit -m "feat(fonts): showcase Anton and Montserrat in demo document"
```

---

### Task 8: Full verification

**Files:** (none — verification only)

- [ ] **Step 1: Type-check the whole project**

Run: `npx tsc --noEmit`
Expected: no output (clean).

- [ ] **Step 2: Run all font + renderer smoke scripts**

Run each and confirm the trailing `OK`:
```
npx tsx scripts/fonts-smoke.ts
npx tsx scripts/font-render-smoke.ts
npx tsx scripts/font-demo-smoke.ts
npx tsx scripts/renderer-smoke.ts
```
Expected: all print `... OK`.

- [ ] **Step 3: Manual web check**

Start dev server (`npm run dev`), open the editor, confirm:
- Demo document loads with Montserrat body and an Anton title heading.
- Changing the Theme > Font dropdown re-renders the canvas immediately.
- Choosing Arial/Inter still renders (system fallback).

- [ ] **Step 4: Manual PDF export check**

With the Montserrat/Anton demo doc, click Export PDF. Open the downloaded PDF and confirm the title renders in Anton and the body in Montserrat (not a generic sans-serif).

---

## Self-review

**Spec coverage:**
- Font registry (`src/lib/fonts.ts`) → Task 2 ✓
- Bundled woff2 files → Task 1 ✓
- PDF base64 `@font-face` → Task 3 ✓
- Web `@font-face` in globals.css → Task 4 ✓
- Apply theme font to A4Canvas + element `style.fontFamily` → Task 5 ✓
- Font picker → Task 6 ✓
- Demo showcase (Anton heading + Montserrat body) → Task 7 ✓
- Error handling (missing file → `fontFaceCss` returns empty, export never fails) → built into Task 3 Step 3 (`existsSync` guard) ✓
- Testing (`tsc`, smoke scripts, manual web + PDF) → Task 8 ✓

**Placeholder scan:** No TBD/TODO/"implement later" placeholders. Every code step includes full code.

**Type consistency:** `fontFaceCss(family: string): string` defined in Task 3 and used in Task 3 only; `isSupportedFontFamily`/`fontAssetsFor` used consistently across Tasks 2 and 3; `A4Canvas` `fontFamily` prop default `"Inter"` consistent with Task 5 usage; `themeFont`/`onThemeFontChange` props consistent between Task 6 Steps 1 and 2.
