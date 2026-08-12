"use client";
import { useEffect, useRef, useState } from "react";
import type { DocumentSchema } from "@/domain/schema";
import { DocumentElementView } from "@/components/document/DocumentElementView";

// A4 in CSS px (96dpi): 210mm x 297mm
const PAGE_W_PX = 793.7;
const PAGE_H_PX = 1122.5;

export function DocumentPreview({ document }: { document: DocumentSchema }) {
  const { theme } = document;
  const m = document.page.margins;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / PAGE_W_PX);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pageCount = document.elements.filter((e) => e.type === "pageBreak").length + 1;

  return (
    <div ref={wrapRef} className="relative w-full h-full overflow-hidden bg-[var(--color-surface-hover)]">
      {/* Centered A4 "page" card that renders the document */}
      <div
        className="absolute left-1/2 top-0 -translate-x-1/2 bg-white shadow-md border border-[var(--color-border-subtle)] overflow-hidden"
        style={{
          width: `${PAGE_W_PX * scale}px`,
          height: `${PAGE_H_PX * scale * 0.5}px`,
        }}
      >
        <div
          style={{
            width: `${PAGE_W_PX}px`,
            height: `${PAGE_H_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            fontFamily: `${theme.fontFamily}, sans-serif`,
            fontSize: 12,
            lineHeight: 1.5,
            color: "#111111",
            padding: `${m.top}mm ${m.right}mm ${m.bottom}mm ${m.left}mm`,
          }}
        >
          {document.elements
            .filter((e) => e.type !== "pageBreak")
            .map((el) => (
              <DocumentElementView key={el.id} el={el} theme={theme} />
            ))}
        </div>
      </div>

      {pageCount > 1 && (
        <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-[10px] font-medium text-white/90 bg-black/50 backdrop-blur-sm">
          {pageCount} {pageCount === 1 ? "page" : "pages"}
        </div>
      )}
    </div>
  );
}
