import { useRef, useState, type ReactNode } from "react";
import { useLenis } from "@/lib/useLenis";

const PAGE_W = 210;
const PAGE_H = 297;

export type Margins = { top: number; right: number; bottom: number; left: number };

type DragEdge = "top" | "right" | "bottom" | "left";

export function A4Canvas({
  children,
  margins,
  onMarginsChange,
  logo,
  onLogoChange,
  fontFamily = "Inter",
  showMargins = true,
}: {
  children: ReactNode;
  margins: Margins;
  onMarginsChange?: (m: Margins) => void;
  logo?: { src: string; align: "left" | "right"; x?: number; y?: number; width?: number } | null;
  onLogoChange?: (l: { src: string; align: "left" | "right"; x?: number; y?: number; width?: number }) => void;
  fontFamily?: string;
  showMargins?: boolean;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useLenis<HTMLDivElement>();
  const [drag, setDrag] = useState<DragEdge | null>(null);
  const [logoDrag, setLogoDrag] = useState(false);

  const interactive = typeof onMarginsChange === "function";

  const clamp = (v: number) => Math.max(0, Math.min(100, v));

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag || !sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const mmPerPx = PAGE_W / rect.width;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const mm = (m: number) => m * mmPerPx;
    switch (drag) {
      case "top":
        onMarginsChange?.({ ...margins, top: clamp(mm(py)) });
        break;
      case "bottom":
        onMarginsChange?.({ ...margins, bottom: clamp(mm(rect.height - py)) });
        break;
      case "left":
        onMarginsChange?.({ ...margins, left: clamp(mm(px)) });
        break;
      case "right":
        onMarginsChange?.({ ...margins, right: clamp(mm(rect.width - px)) });
        break;
    }
  };

  const onLogoPointerMove = (e: React.PointerEvent) => {
    if (!logoDrag || !sheetRef.current || !logo) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const mmPerPx = PAGE_W / rect.width;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const lx = Math.max(0, Math.min(210 - (logo.width ?? 30), px * mmPerPx));
    const ly = Math.max(0, Math.min(25, py * mmPerPx));
    onLogoChange?.({ ...logo, x: lx, y: ly });
  };

  const edgeStyle = (edge: DragEdge): React.CSSProperties => {
    const base: React.CSSProperties = { position: "absolute", zIndex: 10, pointerEvents: "auto" };
    const active = drag === edge;
    const lineColor = active ? "var(--color-accent)" : "rgba(232, 93, 78, 0.55)";
    const fillColor = active ? "rgba(232, 93, 78, 0.12)" : "rgba(232, 93, 78, 0.05)";
    switch (edge) {
      case "top":
        return {
          ...base, top: 0, left: 0, right: 0, height: `${margins.top}mm`, cursor: "ns-resize",
          backgroundColor: fillColor, borderBottom: `1.5px dashed ${lineColor}`,
        };
      case "bottom":
        return {
          ...base, bottom: 0, left: 0, right: 0, height: `${margins.bottom}mm`, cursor: "ns-resize",
          backgroundColor: fillColor, borderTop: `1.5px dashed ${lineColor}`,
        };
      case "left":
        return {
          ...base, left: 0, top: 0, bottom: 0, width: `${margins.left}mm`, cursor: "ew-resize",
          backgroundColor: fillColor, borderRight: `1.5px dashed ${lineColor}`,
        };
      case "right":
        return {
          ...base, right: 0, top: 0, bottom: 0, width: `${margins.right}mm`, cursor: "ew-resize",
          backgroundColor: fillColor, borderLeft: `1.5px dashed ${lineColor}`,
        };
    }
  };

  const handlePos = (edge: DragEdge): React.CSSProperties => {
    const common: React.CSSProperties = {
      position: "absolute",
      width: 12,
      height: 12,
      borderRadius: "50%",
      backgroundColor: "var(--color-accent)",
      boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
      zIndex: 11,
      pointerEvents: "auto",
      transform: "translate(-50%, -50%)",
    };
    switch (edge) {
      case "top": return { ...common, top: `${margins.top}mm`, left: "50%" };
      case "bottom": return { ...common, bottom: `${margins.bottom}mm`, left: "50%" };
      case "left": return { ...common, left: `${margins.left}mm`, top: "50%" };
      case "right": return { ...common, right: `${margins.right}mm`, top: "50%" };
    }
  };

  const wrapDrag = (edge: DragEdge) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (!interactive) return;
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      setDrag(edge);
    },
    onPointerMove,
    onPointerUp: () => setDrag(null),
  });

  return (
    <div ref={scrollRef} className="workspace-bg overflow-auto w-full h-full p-8">
      <div
        ref={sheetRef}
        className="relative bg-white shadow-xl mx-auto"
        style={{
          width: `${PAGE_W}mm`,
          minHeight: `${PAGE_H}mm`,
          touchAction: "none",
          padding: `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
          fontFamily: `${fontFamily}, Inter, sans-serif`,
          fontSize: 12,
          lineHeight: 1.5,
          color: "#111111",
        }}
      >
        {logo ? (
          <div
            style={{
              position: "absolute",
              left: `${logo.x ?? (logo.align === "right" ? 210 - (logo.width ?? 30) - (margins.right ?? 20) : (margins.left ?? 20))}mm`,
              top: `${logo.y ?? 2}mm`,
              zIndex: 20,
              cursor: "move",
              touchAction: "none",
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              setLogoDrag(true);
            }}
            onPointerMove={onLogoPointerMove}
            onPointerUp={() => setLogoDrag(false)}
          >
            <img src={logo.src} alt="logo" style={{ height: "12mm", width: "auto", maxWidth: "60mm", objectFit: "contain" }} />
          </div>
        ) : null}
        {children}
        {interactive && showMargins && (
          <div className="absolute inset-0" style={{ pointerEvents: "none" }}>
            {(["top", "right", "bottom", "left"] as DragEdge[]).map((edge) => (
              <div key={edge}>
                <div
                  {...wrapDrag(edge)}
                  style={edgeStyle(edge)}
                  onPointerMove={onPointerMove}
                />
                <div style={handlePos(edge)}>
                  <div
                    {...wrapDrag(edge)}
                    onPointerMove={onPointerMove}
                    className="w-full h-full"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
