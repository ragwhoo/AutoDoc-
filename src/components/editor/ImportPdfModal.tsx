"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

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
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF import failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-96 p-5">
        <h2 className="text-base font-semibold mb-4">Import PDF</h2>
        <div className="flex gap-2 mb-4">
          <button
            className={`flex-1 py-1.5 rounded text-sm ${mode === "file" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
            onClick={() => setMode("file")}
          >
            Upload file
          </button>
          <button
            className={`flex-1 py-1.5 rounded text-sm ${mode === "url" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
            onClick={() => setMode("url")}
          >
            Paste URL
          </button>
        </div>
        {mode === "file" ? (
          <label className="flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed border-neutral-300 rounded-lg py-8 mb-4 cursor-pointer hover:border-neutral-400 transition-colors">
            <input
              key="file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <span className="text-sm text-neutral-500">
              {file ? file.name : "Click to choose a PDF file"}
            </span>
          </label>
        ) : (
          <input
            key="url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/doc.pdf"
            className="w-full border border-neutral-300 rounded px-3 py-2 text-sm mb-4"
          />
        )}
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleImport} disabled={busy}>
            {busy ? "Importing…" : "Import"}
          </Button>
        </div>
      </div>
    </div>
  );
}
