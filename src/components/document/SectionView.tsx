import type { SectionElement, Theme } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { textStyle } from "@/domain/typography";

export function SectionView({
  el,
  theme,
  onSelect,
  selectedId,
}: {
  el: SectionElement;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}) {
  const titleSelected = selectedId === el.id;
  const title = textStyle({ role: "heading" }, theme);
  return (
    <section data-section={el.id} style={{ margin: "0 0 6mm" }}>
      <h2
        data-el={`${el.id}-title`}
        onClick={() => onSelect?.(el.id)}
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
          outline: titleSelected ? "2px solid #a3a3a3" : "none",
        }}
      >
        {el.title}
      </h2>
      {el.children.map((child) => (
        <ElementView key={child.id} el={child} theme={theme} onSelect={onSelect} selectedId={selectedId} />
      ))}
    </section>
  );
}
