import type { Element } from "@/domain/schema";

export function ElementView({ el }: { el: Element }) {
  const mm = 3.7795;
  const pos = {
    position: "absolute",
    left: `${el.position.x * mm}px`,
    top: `${el.position.y * mm}px`,
  } as const;
  switch (el.type) {
    case "heading":
      return (
        <div
          data-el={el.id}
          style={{
            ...pos,
            fontWeight: el.style?.fontWeight,
            fontSize: el.style?.fontSize,
          }}
        >
          {el.content}
        </div>
      );
    case "text":
      return (
        <div data-el={el.id} style={{ ...pos, fontSize: el.style?.fontSize }}>
          {el.content}
        </div>
      );
    case "field": {
      const v = el.value ?? el.label;
      return (
        <div data-el={el.id} data-key={el.key} style={{ ...pos, fontSize: el.style?.fontSize }}>
          {v}
        </div>
      );
    }
    case "image":
      return (
        <img
          data-el={el.id}
          src={el.src}
          alt={el.alt ?? ""}
          style={{
            ...pos,
            width: el.style?.width ? `${el.style.width * mm}px` : undefined,
          }}
        />
      );
    case "divider":
      return (
        <hr
          data-el={el.id}
          style={{ ...pos, width: "100%", border: "0", borderTop: "1px solid #999" }}
        />
      );
  }
}
