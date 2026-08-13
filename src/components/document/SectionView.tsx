import type { SectionElement, Theme, Element, DocumentElement } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { textStyle } from "@/domain/typography";
import { InlineText } from "./InlineText";
import { SectionToolbar } from "./SectionToolbar";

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
      {titleSelected && onAddChild && onDelete && (
        <SectionToolbar
          onAddParagraph={() => onAddChild(el.id, { type: "text", role: "body", content: "", id: crypto.randomUUID() })}
          onAddList={() => onAddChild(el.id, { type: "bulletList", items: [""], id: crypto.randomUUID() })}
          onAddTable={() => onAddChild(el.id, { type: "table", rows: [["Column", "Value"], ["", ""]], id: crypto.randomUUID() })}
          onDeleteSection={() => onDelete(el.id)}
        />
      )}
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