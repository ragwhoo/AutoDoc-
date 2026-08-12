import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Segmented } from "@/components/ui/Segmented";
import { Tooltip } from "@/components/ui/Tooltip";
import Link from "next/link";
import type { SaveStatus } from "@/lib/useProject";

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
  saveStatus,
  onRetrySave,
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
  saveStatus?: SaveStatus;
  onRetrySave?: () => void;
}) {
  return (
    <header className="flex items-center justify-between px-4 py-2 bg-[var(--color-surface)] border-b border-[var(--color-border-subtle)]">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex items-center gap-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors" title="Back to projects">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15,18 9,12 15,6" />
          </svg>
        </Link>
        <Link href="/" className="flex items-center gap-2">
          <img src="/autodoc_without_text.svg" alt="AutoDoc logo" className="h-10 w-10 object-contain" />
          <div className="text-base font-semibold text-[var(--color-text-primary)]">AutoDoc</div>
        </Link>
        <div className="h-5 w-px bg-[var(--color-border)]" />
        <div className="flex items-center gap-1">
          <Tooltip content="Undo (Ctrl+Z)" side="bottom">
            <IconButton icon={<UndoIcon />} label="Undo" onClick={onUndo} disabled={!canUndo} />
          </Tooltip>
          <Tooltip content="Redo (Ctrl+Y)" side="bottom">
            <IconButton icon={<RedoIcon />} label="Redo" onClick={onRedo} disabled={!canRedo} />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          <Tooltip content="New from AI" side="bottom">
            <IconButton icon={<SparklesIcon />} label="New from AI" onClick={onNewFromAi} />
          </Tooltip>
          <Tooltip content="New blank" side="bottom">
            <IconButton icon={<DocumentIcon />} label="New blank" onClick={onNewBlank} />
          </Tooltip>
          <Tooltip content="Import PDF" side="bottom">
            <IconButton icon={<UploadIcon />} label="Import PDF" onClick={onImportPdf} />
          </Tooltip>
        </div>

        <div className="h-5 w-px bg-[var(--color-border)]" />

        {saveStatus ? (
          <div className="flex items-center gap-2">
            <SaveIndicator status={saveStatus} onRetry={onRetrySave} />
          </div>
        ) : null}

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

function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry?: () => void }) {
  if (status === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
        <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        Saving…
      </span>
    );
  }
  if (status === "saved") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-[var(--color-success)]">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6L9 17l-5-5" />
        </svg>
        Saved
      </span>
    );
  }
  if (status === "unsaved") {
    return <span className="text-xs text-[var(--color-text-muted)]">Unsaved changes</span>;
  }
  if (status === "error") {
    return (
      <button onClick={onRetry} className="flex items-center gap-1.5 text-xs text-[var(--color-error)] hover:underline">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        Save failed — Retry
      </button>
    );
  }
  return null;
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


