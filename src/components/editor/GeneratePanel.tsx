"use client";
import { useState } from "react";
import type { DocumentSchema } from "@/domain/schema";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/TextArea";

export function GeneratePanel({
  onGenerated,
  onCancel,
}: {
  onGenerated: (d: DocumentSchema) => void;
  onCancel: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed.");
      onGenerated(data.document);
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI generation failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-8 bg-neutral-100">
      <div className="w-full max-w-2xl bg-white border border-neutral-200 rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-semibold">Create a document</h1>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
        <TextArea
          rows={5}
          placeholder="Create a professional employee onboarding document for Acme Technologies…"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        {error && <div className="mt-3 text-sm text-red-600">{error}</div>}
        <div className="mt-3 flex gap-2">
          <Button variant="primary" onClick={generate} disabled={busy || !prompt.trim()}>
            {busy ? "Generating…" : "Generate"}
          </Button>
        </div>
      </div>
    </div>
  );
}
