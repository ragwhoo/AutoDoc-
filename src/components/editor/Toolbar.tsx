import { Button } from "@/components/ui/Button";
import { Tabs } from "@/components/ui/Tabs";

type View = "visual" | "json";

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onNewFromAi,
  onNewBlank,
  view,
  onViewChange,
  onExportPdf,
}: {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onNewFromAi: () => void;
  onNewBlank: () => void;
  view: View;
  onViewChange: (v: View) => void;
  onExportPdf: () => void;
}) {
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
        <Button variant="ghost" onClick={onUndo} disabled={!canUndo}>
          Undo
        </Button>
        <Button variant="ghost" onClick={onRedo} disabled={!canRedo}>
          Redo
        </Button>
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
