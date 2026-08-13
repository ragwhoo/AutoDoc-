"use client";
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";

type TagName = "span" | "h2" | "h3" | "h4" | "p" | "li";

export function InlineText({
  as = "span",
  editable,
  value,
  onCommit,
  onSelect,
  style,
}: {
  as?: TagName;
  editable: boolean;
  value: string;
  onCommit: (v: string) => void;
  onSelect?: () => void;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (editable && ref.current) {
      const node = ref.current;
      node.focus();
      const range = document.createRange();
      range.selectNodeContents(node);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [editable]);

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") e.currentTarget.blur();
  };

  const handleClick = () => {
    if (!editable) onSelect?.();
  };

  const Tag = as as React.ElementType;
  return (
    <Tag
      ref={ref}
      contentEditable={editable || undefined}
      suppressContentEditableWarning
      spellCheck={false}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const next = e.currentTarget.textContent ?? "";
        if (next !== value) onCommit(next);
      }}
      style={editable ? { ...style, outline: "2px solid #a3a3a3", cursor: "text" } : style}
    >
      {value}
    </Tag>
  );
}