import type { ReactNode } from "react";

export function A4Canvas({ children }: { children: ReactNode }) {
  return (
    <div className="bg-neutral-200 overflow-auto p-8 flex justify-center">
      <div
        className="relative bg-white shadow-xl"
        style={{ width: "210mm", minHeight: "297mm" }}
      >
        {children}
      </div>
    </div>
  );
}
