import type { DocumentElement, Theme } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { SectionView } from "./SectionView";

export function DocumentElementView({
  el,
  theme,
  onSelect,
  selectedId,
}: {
  el: DocumentElement;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}) {
  if (el.type === "section")
    return <SectionView el={el} theme={theme} onSelect={onSelect} selectedId={selectedId} />;
  return <ElementView el={el} theme={theme} onSelect={onSelect} selectedId={selectedId} />;
}
