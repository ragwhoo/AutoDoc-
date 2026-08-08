"use client";
import { useState } from "react";
import type { DocumentSchema } from "@/domain/schema";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/TextArea";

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
    } catch (e) {
      onError(e instanceof Error ? e.message : "AI edit failed. The document was not changed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-neutral-200 bg-white p-3">
      <div className="text-xs font-medium text-neutral-500 uppercase tracking-wide mb-2">
        AI Assistant
      </div>
      <div className="flex gap-2">
        <TextArea
          rows={1}
          placeholder="Change the employee name to Rahul Kumar…"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) apply();
          }}
        />
        <Button variant="primary" onClick={apply} disabled={busy || !instruction.trim()}>
          {busy ? "Working…" : "Apply"}
        </Button>
      </div>
      {summary && summary.length > 0 && (
        <div className="mt-2 text-xs text-neutral-600">
          <div className="font-medium mb-1">AI changed:</div>
          <ul className="list-disc pl-4">
            {summary.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          {summary.length === 1 && summary[0].startsWith("Nothing") && (
            <div className="text-neutral-400">No content changes were detected.</div>
          )}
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
