import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";
import type { Preset } from "@/lib/storage";

type View = "visual" | "json";

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onNewFromAi,
  onNewBlank,
  onImportPdf,
  view,
  onViewChange,
  onExportPdf,
  presets,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onNewFromAi: () => void;
  onNewBlank: () => void;
  onImportPdf: () => void;
  view: View;
  onViewChange: (v: View) => void;
  onExportPdf: () => void;
  presets: Preset[];
  onSavePreset: () => void;
  onLoadPreset: (id: string) => void;
  onDeletePreset: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <header className="flex items-center justify-between px-4 py-2 bg-white border-b border-neutral-200">
      <div className="text-sm font-semibold tracking-tight">AutoDoc</div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={onNewFromAi}>
          New from AI
        </Button>
        <Button variant="ghost" onClick={onNewBlank}>
          New blank
        </Button>
        <Button variant="ghost" onClick={onImportPdf}>
          Import PDF
        </Button>
        <Button variant="ghost" onClick={onUndo} disabled={!canUndo}>
          Undo
        </Button>
        <Button variant="ghost" onClick={onRedo} disabled={!canRedo}>
          Redo
        </Button>
        <div className="relative">
          <Button variant="ghost" onClick={() => setOpen((o) => !o)}>
            Presets
          </Button>
          {open ? (
            <div className="absolute right-0 top-full mt-1 w-56 bg-white border border-neutral-200 rounded-md shadow-lg z-20 p-1">
              <button
                className="w-full text-left text-sm px-2 py-1.5 rounded hover:bg-neutral-50"
                onClick={() => {
                  onSavePreset();
                  setOpen(false);
                }}
              >
                + Save current as preset
              </button>
              <div className="border-t border-neutral-200 my-1" />
              {presets.length === 0 ? (
                <div className="text-xs text-neutral-400 px-2 py-1.5">No presets saved</div>
              ) : (
                presets.map((p) => (
                  <div key={p.id} className="flex items-center gap-1">
                    <button
                      className="flex-1 text-left text-sm px-2 py-1.5 rounded hover:bg-neutral-50 truncate"
                      title={p.name}
                      onClick={() => {
                        onLoadPreset(p.id);
                        setOpen(false);
                      }}
                    >
                      {p.name}
                    </button>
                    <button
                      className="text-red-500 text-sm px-1.5 hover:bg-red-50 rounded"
                      title="Delete preset"
                      onClick={() => onDeletePreset(p.id)}
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>
        <Tabs<View>
          value={view}
          onChange={onViewChange}
          options={[
            { value: "visual", label: "Visual" },
            { value: "json", label: "JSON" },
          ]}
        />
        <Button variant="primary" onClick={onExportPdf}>
          Export PDF
        </Button>
      </div>
    </header>
  );
}
