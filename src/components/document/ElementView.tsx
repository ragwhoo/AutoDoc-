import type { Element, TextRole } from "@/domain/schema";
import { textFontStyle } from "@/domain/typography";

const ROLE_TAG: Record<TextRole, "h3" | "h4" | "p"> = {
  heading: "h3",
  subheading: "h4",
  body: "p",
};

export function ElementView({ el }: { el: Element }) {
  switch (el.type) {
    case "text": {
      const { fontSize, fontWeight } = textFontStyle(el);
      const Tag = ROLE_TAG[el.role];
      return (
        <Tag
          data-el={el.id}
          style={{
            fontFamily: el.style?.fontFamily,
            fontSize,
            fontWeight,
            margin: "0 0 3mm",
          }}
        >
          {el.content}
        </Tag>
      );
    }
    case "field": {
      const v = el.value ?? el.label;
      return (
        <p data-el={el.id} data-key={el.key} style={{ fontSize: el.style?.fontSize, margin: "0 0 3mm" }}>
          {v}
        </p>
      );
    }
    case "image":
      return (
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
      return (
        <hr
          data-el={el.id}
          style={{ width: "100%", border: "0", borderTop: "1px solid #999", margin: "2mm 0" }}
        />
      );
    case "bulletList":
      return (
        <ul
          data-el={el.id}
          style={{ margin: "1mm 0 3mm", paddingLeft: "6mm", fontSize: el.style?.fontSize, listStyle: "disc" }}
        >
          {el.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case "table":
      return (
        <table
          data-el={el.id}
          style={{ width: "100%", borderCollapse: "collapse", fontSize: el.style?.fontSize, margin: "1mm 0 3mm" }}
        >
          <thead>
            {el.rows[0] ? (
              <tr>
                {el.rows[0].map((cell, ci) => (
                  <th
                    key={ci}
                    style={{ border: "1px solid #999", padding: "4px 8px", textAlign: "left", background: "#f3f3f3" }}
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            ) : null}
          </thead>
          <tbody>
            {el.rows.slice(1).map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td key={ci} style={{ border: "1px solid #999", padding: "4px 8px", textAlign: "left", verticalAlign: "top" }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
  }
}
