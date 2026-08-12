import type { ReactNode } from "react";
import type { Element, TextRole, Theme } from "@/domain/schema";
import { textStyle, textFontFamily } from "@/domain/typography";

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
}: {
  el: Element;
  theme: Theme;
  onSelect?: (id: string) => void;
  selectedId?: string | null;
}) {
  const isSelected = selectedId === el.id;
  const wrap = (node: ReactNode) =>
    onSelect ? (
      <div
        onClick={() => onSelect(el.id)}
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
        <Tag
          data-el={el.id}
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
          }}
        >
          {el.content}
        </Tag>
      );
    }
    case "field": {
      const v = el.value ?? el.label;
      return wrap(
        <p data-el={el.id} data-key={el.key} style={{ fontSize: el.style?.fontSize, margin: "0 0 3mm" }}>
          {v}
        </p>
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
            <li key={i}>{item}</li>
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
                  <td key={ci} style={cellStyle}>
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
}
