# Inline Section Editing — Design

**Date:** 2026-08-13
**Status:** Approved
**Feature:** Click a section (or any text-like element) in the visual editor to edit it inline on the page, plus actions to add text (paragraph / list / table) and delete a section.

## Goals

- Edit a section's title and any text-like element (headings, subheadings, body paragraphs, field values, bullet list items, table cells) directly on the A4 page by clicking and typing.
- Show a floating toolbar when a section is selected with: Add Paragraph, Add List, Add Table, Delete Section.
- Keep the existing right PropertiesPanel for advanced styling (fonts, weights, colors, role, structured list/table editing).
- Preserve the existing save pipeline: every edit flows through `updateDoc`, which pushes undo history and triggers debounced autosave.

## Non-goals

- No new element types.
- No layout/position editing (no free-form dragging of elements onto the page).
- No Rich Text (bold/italic inline marks). Text editing is plain content.

## Data model

Unchanged. Edits mutate the existing `DocumentSchema`. Elements may live at the top level or nested inside a `section`'s `children`. The existing helpers already handle both:

- `replaceElement(elements, el)` — replace by id at top level or inside a section's children.
- `removeElement(elements, id)` — remove by id at top level or inside a section's children.

## Component / wiring changes (`src/components/editor/EditorApp.tsx`)

Expose one new mutation handler and two helpers, all threading through `updateDoc` (which already does `pushHistory` + `setDoc`):

1. `handleElementChange(el: DocumentElement)` → `updateDoc({ ...doc, elements: replaceElement(doc.elements, el) })`.
2. `handleAddChild(sectionId: string, leaf: Element)` → map `doc.elements`, and for the section with that id, push `leaf` into its `children`.
3. `handleDelete(id: string)` → existing behavior that clears selection then `updateDoc({ ...doc, elements: removeElement(doc.elements, id) })`.

Pass `onChange={handleElementChange}` and `onAddChild` into the canvas render path alongside the existing `onSelect`.

## Rendering changes (`src/components/document/ElementView.tsx`, `SectionView.tsx`)

Every text-like element becomes editable in place when it is the currently selected element:

- Visible text/field value / section title: render `contentEditable` + `suppressContentEditableWarning`, autofocused on becoming selected. On blur, commit `textContent` back through `onChange`.
- Bullet list `<li>` items and table `<td>/<th>` cells: `contentEditable`; on blur, map the edited value back by row/column index for tables and by index for list items, producing the updated `el` and calling `onChange`.
- Keep the existing `2px solid gray` outline while selected/editing so the user sees what is active.

Interaction model (matches the chosen "edit after clicking it" behavior):
- Single click on an element selects it and makes it editable (autofocus), so the user can immediately type.
- `Escape` blurs (commits) without any further action.
- `Delete` key on a selected element triggers `handleDelete` for that element id (undo history is the safety net).

## Floating toolbar (shown when a section is selected)

Anchored near the selected section, above its content. Buttons and the leaf elements they create:

- **Add Paragraph** → `{ type: "text", role: "body", content: "", id: crypto.randomUUID() }`
- **Add List** → `{ type: "bulletList", items: [""], id: crypto.randomUUID() }`
- **Add Table** → `{ type: "table", rows: [["", ""], ["", ""]], id: crypto.randomUUID() }`
- **Delete Section** (danger/red) → `handleDelete(sectionId)`

These use `handleAddChild` so they land inside the selected section's `children`.

## Right panel

Unchanged. Advanced styling remains the source of truth for fonts/colors/weights/role and structured list/table edits. Both inline and panel mutations run through the same `updateDoc` pipeline, so undo/redo and autosave keep working.

## Error handling

- Inline commits are local state changes; no new error surface. Validation errors (if any) surface through the existing toast/error UI.
- Deleting a section is immediate but reversible via Undo.

## Testing

- Manual: select each text-like element, type, blur, verify content persists and renders.
- Manual: select a section, use the floating toolbar to add paragraph/list/table, verify they appear inside the section.
- Manual: Delete key removes selection; Escape commits; Delete Section removes the whole section.
- Manual: Undo/Redo after inline edits; autosave reaches "saved" status.