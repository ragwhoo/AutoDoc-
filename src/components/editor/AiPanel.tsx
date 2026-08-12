"use client";
import { useState } from "react";
import type { DocumentSchema } from "@/domain/schema";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function AiPanel({
  document,
  onApplied,
  onError,
}: {
  document: DocumentSchema;
  onApplied: (d: DocumentSchema) => void;
  onError: (msg: string) => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string[] | null>(null);
  const { toast } = useToast();

  const apply = async () => {
    if (!instruction.trim()) return;
    setBusy(true);
    setSummary(null);
    try {
      const res = await fetch("/api/ai/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document, instruction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Edit failed.");
      onApplied(data.document);
      setSummary(diffSummary(document, data.document));
      setInstruction("");
      toast("success", "AI changes applied");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "AI edit failed.";
      onError(msg);
      toast("error", msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 w-full max-w-xl px-4">
      <div className="ai-pill w-full flex items-center gap-2 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-full shadow-lg pl-4 pr-2 py-1.5 transition-all">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" strokeWidth="2" className="shrink-0">
          <path d="M12 3l1.9 5.8a2 2 0 001.3 1.3L21 12l-5.8 1.9a2 2 0 00-1.3 1.3L12 21l-1.9-5.8a2 2 0 00-1.3-1.3L3 12l5.8-1.9a2 2 0 001.3-1.3L12 3z" />
        </svg>
        <input
          type="text"
          className="flex-1 bg-transparent outline-none text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] py-1.5"
          style={{ boxShadow: 'none' }}
          onFocus={(e) => (e.target.style.boxShadow = 'none')}
          placeholder="Ask AI to edit… (Ctrl+Enter)"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) apply();
          }}
        />
        <Button
          variant="primary"
          size="sm"
          onClick={apply}
          disabled={busy || !instruction.trim()}
          loading={busy}
          className="rounded-full shrink-0"
        >
          {busy ? "Working…" : "Apply"}
        </Button>
      </div>
      {summary && summary.length > 0 && (
        <div className="text-xs text-[var(--color-text-secondary)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius)] shadow-lg px-4 py-3 max-w-md">
          <div className="font-medium mb-1">AI changed:</div>
          <ul className="list-disc pl-4 space-y-0.5">
            {summary.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function diffSummary(oldDoc: DocumentSchema, newDoc: DocumentSchema): string[] {
  const changed: string[] = [];
  const byId = new Map(newDoc.elements.map((e) => [e.id, e]));
  for (const el of oldDoc.elements) {
    const next = byId.get(el.id);
    if (!next) {
      changed.push(`Removed: ${el.type} "${label(el)}"`);
      continue;
    }
    const prevKey = contentKey(el);
    const nextKey = contentKey(next);
    if (prevKey !== nextKey) {
      changed.push(`${el.type} "${label(el)}"`);
    }
  }
  const newIds = new Set(newDoc.elements.map((e) => e.id));
  for (const el of newDoc.elements) {
    if (!newIds.has(el.id) || !oldDoc.elements.some((o) => o.id === el.id)) {
      if (!oldDoc.elements.some((o) => o.id === el.id)) {
        changed.push(`Added: ${el.type} "${label(el)}"`);
      }
    }
  }
  return changed.length > 0 ? changed : ["Nothing changed"];
}

function label(el: { type: string; content?: string; label?: string; key?: string }): string {
  return el.content ?? el.label ?? el.key ?? el.type;
}

function contentKey(el: {
  type: string;
  content?: string;
  value?: string;
  label?: string;
  key?: string;
}): string {
  return [el.type, el.content ?? "", el.value ?? "", el.label ?? "", el.key ?? ""].join("|");
}
