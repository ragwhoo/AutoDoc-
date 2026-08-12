import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Segmented } from "@/components/ui/Segmented";
import { Tooltip } from "@/components/ui/Tooltip";
import { popIn } from "@/lib/animation";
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
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && menuRef.current) popIn(menuRef.current);
  }, [open]);

  return (
    <header className="flex items-center justify-between px-4 py-2 bg-[var(--color-surface)] border-b border-[var(--color-border-subtle)]">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <img src="/forme.svg" alt="Forme logo" className="h-14 w-14 -ml-2 object-contain" />
          <div className="text-base font-semibold text-[var(--color-text-primary)]">Forme</div>
        </div>
        <div className="h-5 w-px bg-[var(--color-border)]" />
        <div className="flex items-center gap-1">
          <Tooltip content="Undo (Ctrl+Z)">
            <IconButton icon={<UndoIcon />} label="Undo" onClick={onUndo} disabled={!canUndo} />
          </Tooltip>
          <Tooltip content="Redo (Ctrl+Y)">
            <IconButton icon={<RedoIcon />} label="Redo" onClick={onRedo} disabled={!canRedo} />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Tooltip content="New from AI">
            <IconButton icon={<SparklesIcon />} label="New from AI" onClick={onNewFromAi} />
          </Tooltip>
          <Tooltip content="New blank">
            <IconButton icon={<DocumentIcon />} label="New blank" onClick={onNewBlank} />
          </Tooltip>
          <Tooltip content="Import PDF">
            <IconButton icon={<UploadIcon />} label="Import PDF" onClick={onImportPdf} />
          </Tooltip>
        </div>

        <div className="h-5 w-px bg-[var(--color-border)]" />

        <div className="relative">
          <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)}>
            Presets
          </Button>
          {open && (
            <div ref={menuRef} className="absolute right-0 top-full mt-2 w-56 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius)] shadow-lg z-20 p-1">
              <button
                className="w-full text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-hover)] transition-colors"
                onClick={() => {
                  onSavePreset();
                  setOpen(false);
                }}
              >
                + Save current as preset
              </button>
              <div className="border-t border-[var(--color-border-subtle)] my-1" />
              {presets.length === 0 ? (
                <div className="text-xs text-[var(--color-text-muted)] px-3 py-2">No presets saved</div>
              ) : (
                presets.map((p) => (
                  <div key={p.id} className="flex items-center gap-1">
                    <button
                      className="flex-1 text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-hover)] truncate transition-colors"
                      title={p.name}
                      onClick={() => {
                        onLoadPreset(p.id);
                        setOpen(false);
                      }}
                    >
                      {p.name}
                    </button>
                    <button
                      className="text-[var(--color-error)] text-sm px-2 hover:bg-red-50 rounded-[var(--radius-sm)] transition-colors"
                      title="Delete preset"
                      onClick={() => onDeletePreset(p.id)}
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-[var(--color-border)]" />

        <Segmented<View>
          value={view}
          onChange={onViewChange}
          options={[
            { value: "visual", label: "Visual" },
            { value: "json", label: "JSON" },
          ]}
        />

        <div className="h-5 w-px bg-[var(--color-border)]" />

        <Button variant="primary" size="sm" onClick={onExportPdf}>
          Export PDF
        </Button>
      </div>
    </header>
  );
}

function UndoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7v6h6" />
      <path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 7v6h-6" />
      <path d="M3 17a9 9 0 019-9 9 9 0 016 2.3L21 13" />
    </svg>
  );
}

function SparklesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.9 5.8a2 2 0 001.3 1.3L21 12l-5.8 1.9a2 2 0 00-1.3 1.3L12 21l-1.9-5.8a2 2 0 00-1.3-1.3L3 12l5.8-1.9a2 2 0 001.3-1.3L12 3z" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <polyline points="14,2 14,8 20,8" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <polyline points="17,8 12,3 7,8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}
