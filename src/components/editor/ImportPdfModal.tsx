"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Segmented } from "@/components/ui/Segmented";
import { useToast } from "@/components/ui/Toast";

export function ImportPdfModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (doc: unknown, warning?: string) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"file" | "url">("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleImport = async () => {
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      if (mode === "file") {
        if (!file) throw new Error("Choose a PDF file first.");
        form.append("file", file);
      } else {
        if (!url.trim()) throw new Error("Enter a PDF URL.");
        form.append("url", url.trim());
      }
      const res = await fetch("/api/pdf/import", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error ?? "PDF import failed.");
      }
      const missing = data.missing ?? [];
      const warning =
        data.status === "fidelity_failed"
          ? missing
              .map((m: { kind?: string; term?: string }) => `${m.kind} "${m.term}"`)
              .join("; ")
          : undefined;
      onImported(data.document, warning);
      onClose();
      toast("success", "PDF imported");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "PDF import failed.";
      setError(msg);
      toast("error", msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] shadow-xl w-96 p-5">
        <h2 className="text-base font-semibold mb-4 text-[var(--color-text-primary)]">Import PDF</h2>
        <div className="mb-4">
          <Segmented<"file" | "url">
            value={mode}
            onChange={setMode}
            options={[
              { value: "file", label: "Upload file" },
              { value: "url", label: "Paste URL" },
            ]}
          />
        </div>
        {mode === "file" ? (
          <label className="flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed border-[var(--color-border)] rounded-[var(--radius-lg)] py-8 mb-4 cursor-pointer hover:border-[var(--color-accent)] transition-colors">
            <input
              key="file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <span className="text-sm text-[var(--color-text-secondary)]">
              {file ? file.name : "Click to choose a PDF file"}
            </span>
          </label>
        ) : (
          <Input
            key="url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/doc.pdf"
            className="mb-4"
          />
        )}
        {error && <p className="text-[var(--color-error)] text-sm mb-3">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleImport} disabled={busy} loading={busy}>
            {busy ? "Importing…" : "Import"}
          </Button>
        </div>
      </div>
    </div>
  );
}
