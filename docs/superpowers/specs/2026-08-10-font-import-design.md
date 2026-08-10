# Font Import Utility + Anton & Montserrat Showcase

Date: 2026-08-10
Status: Design (approved)

## Problem

AutoDoc lets a document declare a `theme.fontFamily` (and per-element
`style.fontFamily`), but no bundled fonts are actually loaded in either render
context:

- **Web editor preview** (`src/components/document/A4Canvas.tsx`) hardcodes
  `fontFamily: "Inter, sans-serif"` on the A4 sheet and ignores
  `doc.theme.fontFamily` entirely.
- **PDF export** (`src/server/renderer/renderer.ts`) emits
  `font-family: '<family>', sans-serif` and Playwright launches a fresh headless
  Chromium (`src/server/renderer/pdf.ts`) that has no bundled fonts available.

The result: selecting a custom family like Anton or Montserrat has no visible
effect in either the editor or the exported PDF.

## Goal

Add a production-ready font import utility that guarantees Anton and Montserrat
render correctly and identically in BOTH the web preview and the PDF export, and
expose them in the editor so they can be showcased. The app is online, but font
rendering must not depend on a network round-trip at export time.

## Approach

Self-hosted woff2 files, base64-inlined `@font-face` in the PDF renderer, and the
same local files loaded via `@font-face` in the web preview. Deterministic,
offline-capable, byte-identical output between contexts.

## Design

### 1. Font registry — `src/lib/fonts.ts` (new, shared)

A single source of truth mapping each supported family to its bundled weights:

```ts
export interface FontAsset {
  family: string;
  weight: number;
  style: string;
  file: string; // filename in public/fonts/
}

export const FONT_REGISTRY: FontAsset[] = [
  { family: "Anton", weight: 400, style: "normal", file: "anton-400.woff2" },
  { family: "Montserrat", weight: 400, style: "normal", file: "montserrat-400.woff2" },
  { family: "Montserrat", weight: 700, style: "normal", file: "montserrat-700.woff2" },
];

export function isSupportedFontFamily(family: string): boolean;
export function fontAssetsFor(family: string): FontAsset[];
```

- Matching is exact on the `family` string (the value stored in
  `theme.fontFamily` / `style.fontFamily`).
- `isSupportedFontFamily`/`fontAssetsFor` return empty/`false` for unregistered
  families; existing `sans-serif` fallback behavior is preserved.

### 2. Self-hosted font files — `public/fonts/*.woff2`

Commit three woff2 files (variable-weight Montserrat and single-weight Anton):

- `public/fonts/anton-400.woff2`
- `public/fonts/montserrat-400.woff2`
- `public/fonts/montserrat-700.woff2`

Served statically by Next.js under `/fonts/...`.

### 3. PDF renderer embedding — `src/server/renderer/renderer.ts`

Add a server-side helper that reads the woff2 files from `public/fonts/` and
emits `@font-face` rules with the font data base64-inlined:

```ts
export function fontFaceCss(family: string): string;
```

- Looks up `fontAssetsFor(family)`. For each asset, reads
  `public/fonts/<file>` via `fs.readFileSync` and emits:
  `@font-face { font-family:'<family>'; font-style:<style>; font-weight:<weight>; src:url(data:font/woff2;base64,<...>) format('woff2'); }`
- `renderDocument(doc)` injects `fontFaceCss(doc.theme.fontFamily)` into the
  `<head>`. Per-element `style.fontFamily` already flows through `flowStyle`
  (emits `font-family:...`); the `@font-face` makes those names resolve too.
- Guarantees the headless Chromium has the glyphs with no network dependency.

### 4. Web preview — `globals.css` + `A4Canvas.tsx`

- Add `@font-face` blocks in `src/app/globals.css` referencing
  `/fonts/anton-400.woff2`, `/fonts/montserrat-400.woff2`,
  `/fonts/montserrat-700.woff2` (browser-cached static files).
- Fix `A4Canvas.tsx` to apply `doc.theme.fontFamily` on the A4 sheet instead of
  hardcoded `Inter`, falling back to `Inter, sans-serif`:
  `fontFamily: "${themeFont}, Inter, sans-serif"`. Pass the theme font into
  `A4Canvas` via a new optional `fontFamily` prop (defaults to `"Inter"`).

### 5. Font picker — `PropertiesPanel.tsx` (+ EditorApp wiring)

- Add a **Theme > Font** dropdown listing: **Anton**, **Montserrat**, **Inter**,
  **Arial**.
- Selecting one sets `doc.theme.fontFamily`, which re-renders the canvas and is
  used on PDF export.
- Wire `doc.theme.fontFamily` + `onThemeFontChange` into `PropertiesPanel` from
  `EditorApp` (mirroring the existing `margins`/`header` prop pattern).

### 6. Showcase in the demo document — `src/server/renderer/renderer.ts`

Update `demoDocument()` so Anton/Montserrat are visibly showcased on load:

- `theme.fontFamily: "Montserrat"`.
- Title heading `style.fontFamily: "Anton"` (display font) at a large size.
- Body text keeps default Montserrat.

### 7. Error handling

- If a font file is missing/unreadable at export, `fontFaceCss` returns `""`
  (falls back to the `sans-serif` stack). Export never fails due to fonts.

## Data flow

```
user selects Font in PropertiesPanel
  -> updateDoc({ ...doc, theme: { ...doc.theme, fontFamily } })
  -> A4Canvas re-renders with fontFamily (web @font-face)  [immediate]
  -> POST /api/pdf -> renderDocument(doc) -> fontFaceCss() base64-inlines woff2
     -> htmlToPdf (headless Chromium) renders identical typography
```

## Testing

- `tsc --noEmit`.
- Smoke script: build `renderDocument` for a doc using Anton + Montserrat and
  assert the `@font-face` base64 data URI is present in the HTML.
- Manual: export a PDF and confirm Anton heading + Montserrat body render; confirm
  the canvas preview matches; confirm the font dropdown updates both.

## Out of scope

- Custom font upload by users (only bundled Anton/Montserrat + system fonts).
- Per-element font picker UI (only the theme-level dropdown now; element styles
  still work via existing `style.fontFamily` passthrough).
