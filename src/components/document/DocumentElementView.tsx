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
