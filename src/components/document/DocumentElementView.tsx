import type { DocumentElement } from "@/domain/schema";
import { ElementView } from "./ElementView";
import { SectionView } from "./SectionView";

export function DocumentElementView({ el }: { el: DocumentElement }) {
  if (el.type === "section") return <SectionView el={el} />;
  return <ElementView el={el} />;
}
