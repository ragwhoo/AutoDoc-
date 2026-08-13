# Inline Section Editing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make text-like document elements (section titles, headings, body, field values, list items, table cells) editable inline on the A4 page, and add a floating toolbar on a selected section with Add Paragraph / Add List / Add Table / Delete Section.

**Architecture:** Add a reusable `InlineText` content-editable component and thread two new props (`onChange` for content mutations, `onAddChild`/`onDelete` for section structure) from `EditorApp` down through `DocumentElementView` into `ElementView`/`SectionView`. All mutations flow through the existing `updateDoc` → history → debounced-autosave pipeline so undo/redo and save keep working.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind. No new dependencies.

**Verification note:** No unit-test runner is configured in this repo. Each task's verification is a manual checklist plus `npm run lint` and `npm run build`. Run `npm run build` at the end of Task 6 to confirm everything compiles.

---

## Task 1: Add mutation handlers and thread props from EditorApp

**Files:**
- Modify: `src/components/editor/EditorApp.tsx`
- Modify: `src/components/document/DocumentElementView.tsx`

- [ ] **Step 1: Add handlers in EditorApp**

In `src/components/editor/EditorApp.tsx`, add `Element` to the type import (line 4):

```ts
import type { DocumentSchema, DocumentElement, Element } from "@/domain/schema";
```

Add three `useCallback` handlers after `resetTo` (after line 171). They build on the existing `updateDoc`, `replaceElement`, and `removeElement`:

```ts
const handleElementChange = useCallback(
  (el: DocumentElement) =>
    updateDoc({ ...docRef.current, elements: replaceElement(docRef.current.elements, el) }),
  [updateDoc]
);

const handleAddChild = useCallback(
  (sectionId: string, leaf: Element) => {
    const next = docRef.current.elements.map((e) =>
      e.type === "section" && e.id === sectionId
        ? { ...e, children: [...e.children, leaf] }
        : e
    );
    updateDoc({ ...docRef.current, elements: next });
  },
  [updateDoc]
);

const handleDelete = useCallback(
  (id: string) => {
    if (selectedId === id) setSelectedId(null);
    updateDoc({ ...docRef.current, elements: removeElement(docRef.current.elements, id) });
  },
  [updateDoc, selectedId]
);
```

- [ ] **Step 2: Pass props to the element render path**

In `EditorApp.tsx`, update the canvas children block (currently lines 253-257) to pass the new props:

```tsx
{doc.elements.map((el) => (
  <div key={el.id}>
    <DocumentElementView
      el={el}
      theme={doc.theme}
      onSelect={setSelectedId}
      selectedId={selectedId}
      onChange={handleElementChange}
      onAddChild={handleAddChild}
      onDelete={handleDelete}
    />
  </div>
))}
```

- [ ] **Step 3: Forward the new props in DocumentElementView**

Replace `src/components/document/DocumentElementView.tsx` entirely:

```tsx
import type { DocumentElement, Element, Theme } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { SectionView } from "./SectionView";

export function DocumentElementView({
  el,
  theme,
  onSelect,
  selectedId,
  onChange,
  onAddChild,
  onDelete,
}: {
  el: DocumentElement;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  onChange?: (el: DocumentElement) => void;
  onAddChild?: (sectionId: string, leaf: Element) => void;
  onDelete?: (id: string) => void;
}) {
  if (el.type === "section")
    return (
      <SectionView
        el={el}
        theme={theme}
        onSelect={onSelect}
        selectedId={selectedId}
        onChange={onChange}
        onAddChild={onAddChild}
        onDelete={onDelete}
      />
    );
  return <ElementView el={el} theme={theme} onSelect={onSelect} selectedId={selectedId} onChange={onChange} />;
}
```

- [ ] **Step 4: Verify it compiles (expect type errors only for the not-yet-updated views)**

Run: `npm run build`
Expected: Current code references `onChange`/`onAddChild` props that `ElementView`/`SectionView` do not yet accept — the build WILL fail here. That failure is expected and is resolved in Tasks 4 and 5. Continue to Task 2.

---

## Task 2: Create the InlineText content-editable component

**Files:**
- Create: `src/components/document/InlineText.tsx`

- [ ] **Step 1: Write the component**

Create `src/components/document/InlineText.tsx`:

```tsx
"use client";
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";

type TagName = "span" | "h2" | "h3" | "h4" | "p" | "li";

export function InlineText({
  as = "span",
  editable,
  value,
  onCommit,
  onSelect,
  style,
}: {
  as?: TagName;
  editable: boolean;
  value: string;
  onCommit: (v: string) => void;
  onSelect?: () => void;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (editable && ref.current) {
      const node = ref.current;
      node.focus();
      const range = document.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editable]);

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") e.currentTarget.blur();
  };

  const handleClick = (e: MouseEvent<HTMLElement>) => {
    if (!editable) onSelect?.();
  };

  const Tag = as as any;
  return (
    <Tag
      ref={ref}
      contentEditable={editable || undefined}
      suppressContentEditableWarning
      spellCheck={false}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onBlur={(e: React.FocusEvent<HTMLElement>) => onCommit(e.currentTarget.textContent ?? "")}
      style={editable ? { ...style, outline: "2px solid #a3a3a3", cursor: "text" } : style}
    >
      {value}
    </Tag>
  );
}
```

- [ ] **Step 2: Verify no syntax errors**

Run: `npx tsc --noEmit`
Expected: Type errors may appear because `DocumentElementView` (Task 1) already references the `onChange`/`onAddChild`/`onDelete` props that `ElementView`/`SectionView` do not accept yet. Ignore those specific errors for now; they are resolved in Tasks 3-5. The `InlineText` file itself should contain no standalone errors.

---

## Task 3: Inline editing for leaf elements in ElementView

**Files:**
- Modify: `src/components/document/ElementView.tsx`

- [ ] **Step 1: Replace ElementView with inline-editing support**

Replace `src/components/document/ElementView.tsx` entirely:

```tsx
import type { ReactNode } from "react";
import type { Element, TextRole, Theme } from "@/domain/schema";
import { textStyle, textFontFamily } from "@/domain/typography";
import { InlineText } from "./InlineText";

const ROLE_TAG: Record<TextRole, "h3" | "h4" | "p"> = {
  heading: "h3",
  subheading: "h4",
  body: "p",
};

export function ElementView({
  el,
  theme,
  onSelect,
  selectedId,
  onChange,
}: {
  el: Element;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  onChange?: (el: Element) => void;
}) {
  const isSelected = selectedId === el.id;
  const editable = !!onChange && isSelected;
  const select = () => onSelect?.(el.id);
  const wrap = (node: ReactNode) =>
    onSelect ? (
      <div
        onClick={select}
        style={{ cursor: "pointer", outline: isSelected ? "2px solid #a3a3a3" : "none" }}
      >
        {node}
      </div>
    ) : (
      node
    );

  switch (el.type) {
    case "text": {
      const st = textStyle(el, theme);
      const Tag = ROLE_TAG[el.role];
      return wrap(
        <InlineText
          as={Tag}
          editable={editable}
          value={el.content}
          onCommit={(v) => onChange?.({ ...el, content: v })}
          style={{
            fontFamily: textFontFamily(el, theme),
            fontSize: st.fontSize,
            fontWeight: st.fontWeight,
            color: st.color,
            lineHeight: st.lineHeight,
            letterSpacing: st.letterSpacing ? `${st.letterSpacing}px` : undefined,
            textAlign: st.align,
            textTransform: st.transform === "none" ? undefined : st.transform,
            margin: "0 0 3mm",
            display: "block",
          }}
        />
      );
    }
    case "field": {
      const v = el.value ?? el.label;
      return wrap(
        <InlineText
          as="p"
          editable={editable}
          value={v}
          onCommit={(nv) => onChange?.({ ...el, value: nv })}
          style={{ fontSize: el.style?.fontSize, margin: "0 0 3mm", display: "block" }}
        />
      );
    }
    case "image":
      return wrap(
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
      return wrap(
        <hr
          data-el={el.id}
          style={{ width: "100%", border: "0", borderTop: "1px solid #999", margin: "2mm 0" }}
        />
      );
    case "bulletList": {
      const st = textStyle({ role: "body", style: el.style }, theme);
      return wrap(
        <ul
          data-el={el.id}
          style={{
            margin: "1mm 0 3mm",
            paddingLeft: "6mm",
            fontFamily: textFontFamily(el, theme),
            fontSize: st.fontSize,
            fontWeight: st.fontWeight,
            color: st.color,
            lineHeight: st.lineHeight,
            listStyle: "disc",
          }}
        >
          {el.items.map((item, i) => (
            <li key={i}>
              <InlineText
                as="span"
                editable={editable}
                value={item}
                onCommit={(v) =>
                  onChange?.({
                    ...el,
                    items: el.items.map((it, idx) => (idx === i ? v : it)),
                  })
                }
              />
            </li>
          ))}
        </ul>
      );
    }
    case "table": {
      const st = textStyle({ role: "body", style: el.style }, theme);
      const cellStyle = {
        border: "1px solid #999",
        padding: "4px 8px",
        textAlign: st.align,
        fontFamily: textFontFamily(el, theme),
        fontSize: st.fontSize,
        fontWeight: st.fontWeight,
        color: st.color,
        lineHeight: st.lineHeight,
        verticalAlign: "top",
      } as const;
      const commitCell = (ri: number, ci: number, v: string) =>
        onChange?.({
          ...el,
          rows: el.rows.map((r, i) => (i === ri ? r.map((c, j) => (j === ci ? v : c)) : r)),
        });
      return wrap(
        <table
          data-el={el.id}
          style={{ width: "100%", borderCollapse: "collapse", margin: "1mm 0 3mm" }}
        >
          <thead>
            {el.rows[0] ? (
              <tr>
                {el.rows[0].map((cell, ci) => (
                  <th key={ci} style={{ ...cellStyle, background: "#f3f3f3" }}>
                    <InlineText as="span" editable={editable} value={cell} onCommit={(v) => commitCell(0, ci, v)} />
                  </th>
                ))}
              </tr>
            ) : null}
          </thead>
          <tbody>
            {el.rows.slice(1).map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={cellStyle}>
                    <InlineText as="span" editable={editable} value={cell} onCommit={(v) => commitCell(ri + 1, ci, v)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
  }
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npm run build`
Expected: still may fail only because `SectionView`/`DocumentElementView` reference props not yet accepted. That is resolved in Tasks 4 and 5. If the only errors are the SectionView-related types, this task is complete.

---

## Task 4: Inline-editable section title in SectionView

**Files:**
- Modify: `src/components/document/SectionView.tsx`

- [ ] **Step 1: Add inline title editing**

Replace `src/components/document/SectionView.tsx` with the version below. It adds inline title editing, passes `onChange` down to children, and adds a `relative` wrapper so the floating toolbar (Task 5) can anchor absolutely. The toolbar tag renders `null` until `SectionToolbar` exists in Task 5 — keep the `onAddParagraph`/`onAddList`/`onAddTable`/`onDeleteSection` handlers stubbed as no-ops for now.

```tsx
import type { SectionElement, Theme, Element, DocumentElement } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { textStyle } from "@/domain/typography";
import { InlineText } from "./InlineText";

export function SectionView({
  el,
  theme,
  onSelect,
  selectedId,
  onChange,
  onAddChild,
  onDelete,
}: {
  el: SectionElement;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  onChange?: (el: DocumentElement) => void;
  onAddChild?: (sectionId: string, leaf: Element) => void;
  onDelete?: (id: string) => void;
}) {
  const titleSelected = selectedId === el.id;
  const title = textStyle({ role: "heading" }, theme);
  return (
    <section data-section={el.id} style={{ margin: "0 0 6mm", position: "relative" }}>
      <InlineText
        as="h2"
        editable={!!onChange && titleSelected}
        value={el.title}
        onSelect={() => onSelect?.(el.id)}
        onCommit={(v) => onChange?.({ ...el, title: v })}
        style={{
          fontFamily: theme.headingFont || theme.fontFamily,
          fontSize: title.fontSize,
          fontWeight: title.fontWeight,
          color: title.color,
          lineHeight: title.lineHeight,
          letterSpacing: title.letterSpacing ? `${title.letterSpacing}px` : undefined,
          textAlign: title.align,
          textTransform: title.transform === "none" ? undefined : title.transform,
          margin: "0 0 3mm",
          breakAfter: "avoid",
          cursor: onSelect ? "pointer" : undefined,
        }}
      />
      {el.children.map((child) => (
        <ElementView key={child.id} el={child} theme={theme} onSelect={onSelect} selectedId={selectedId} onChange={onChange} />
      ))}
    </section>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npm run build`
Expected: Compiles. (`onAddChild`/`onDelete` are now accepted but unused — fix the unused-arg lint by wiring them in Task 5. If `eslint` flags them here, note it; they're used next task.)

---

## Task 5: Floating section toolbar

**Files:**
- Create: `src/components/document/SectionToolbar.tsx`
- Modify: `src/components/document/SectionView.tsx`

- [ ] **Step 1: Create SectionToolbar**

Create `src/components/document/SectionToolbar.tsx`:

```tsx
"use client";

export function SectionToolbar({
  onAddParagraph,
  onAddList,
  onAddTable,
  onDeleteSection,
}: {
  onAddParagraph: () => void;
  onAddList: () => void;
  onAddTable: () => void;
  onDeleteSection: () => void;
}) {
  const btn =
    "text-xs font-medium px-2.5 py-1 rounded-full hover:bg-[var(--color-surface-hover)] transition-colors";
  return (
    <div className="absolute -top-9 left-0 z-30 flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-1 shadow-md">
      <button type="button" className={btn} onClick={onAddParagraph}>
        Paragraph
      </button>
      <button type="button" className={btn} onClick={onAddList}>
        List
      </button>
      <button type="button" className={btn} onClick={onAddTable}>
        Table
      </button>
      <div className="w-px h-4 bg-[var(--color-border-subtle)] mx-1" />
      <button
        type="button"
        className={`${btn} text-[var(--color-error)] hover:bg-red-50`}
        onClick={onDeleteSection}
      >
        Delete section
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Wire SectionToolbar into SectionView**

In `src/components/document/SectionView.tsx`:
- Add the import `import { SectionToolbar } from "./SectionToolbar";`
- Render the toolbar conditionally for the selected section, right after the opening `<section>` tag:

```tsx
<section data-section={el.id} style={{ margin: "0 0 6mm", position: "relative" }}>
  {titleSelected && onAddChild && onDelete && (
    <SectionToolbar
      onAddParagraph={() => onAddChild(el.id, { type: "text", role: "body", content: "", id: crypto.randomUUID() })}
      onAddList={() => onAddChild(el.id, { type: "bulletList", items: [""], id: crypto.randomUUID() })}
      onAddTable={() => onAddChild(el.id, { type: "table", rows: [["Column", "Value"], ["", ""]], id: crypto.randomUUID() })}
      onDeleteSection={() => onDelete(el.id)}
    />
  )}
```

- [ ] **Step 3: Verify type-check and lint pass**

Run: `npm run lint`
Run: `npm run build`
Expected: both pass.

---

## Task 6: Manual verification and final commit

**Files:** none changed.

- [ ] **Step 1: Run the dev server**

Run: `npm run dev`
Expected: dev server starts.

- [ ] **Step 2: Manual checklist**

Open a project in the editor and verify each item:

1. Click a section title → it is highlighted, becomes editable, and the floating toolbar appears above it. Type to change the title; blur (click elsewhere) — the title updates and the right-panel reflects it.
2. Click the selected title again and press `Escape` → the title commits without other action.
3. Click a body paragraph, heading, or subheading → type → blur → content updates and persists after a page refresh (autosave reaches "saved").
4. Click a bullet list → edit an item → blur → item updates.
5. Click a table → edit a header cell and a body cell → blur → each updates.
6. With a section selected, click **Paragraph** → a new empty body paragraph appears inside the section. Do the same for **List** and **Table**.
7. With a section selected, click **Delete section** → the whole section (title + children) is removed.
8. After any edit, click Undo (Ctrl+Z) → reverts to the prior state; Redo re-applies. Autosave status reaches "saved".

- [ ] **Step 3: Confirm build passes cleanly**

Run: `npm run build`
Expected: success with no type errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/editor/EditorApp.tsx src/components/document/DocumentElementView.tsx src/components/document/ElementView.tsx src/components/document/SectionView.tsx src/components/document/InlineText.tsx src/components/document/SectionToolbar.tsx
git commit -m "feat(editor): inline editing of text elements and section toolbar"
```