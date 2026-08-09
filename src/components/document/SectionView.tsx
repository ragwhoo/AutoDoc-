import type { SectionElement } from "@/domain/schema";
import { ElementView } from "./ElementView";

export function SectionView({ el }: { el: SectionElement }) {
  return (
    <section data-section={el.id} style={{ margin: "0 0 6mm" }}>
      <h2
        data-el={`${el.id}-title`}
        style={{ fontSize: 16, fontWeight: 700, margin: "0 0 3mm", breakAfter: "avoid" }}
      >
        {el.title}
      </h2>
      {el.children.map((child) => (
        <ElementView key={child.id} el={child} />
      ))}
    </section>
  );
}
