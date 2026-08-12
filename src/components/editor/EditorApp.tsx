"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { staggerIn } from "@/lib/animation";
import type { DocumentSchema, Element } from "@/domain/schema";
import { parseDocument } from "@/domain/validation";
import { demoDocument } from "@/lib/demo";
import { loadStored, saveStored, clearStored, loadPresets, savePreset, deletePreset, type Preset } from "@/lib/storage";
import { A4Canvas } from "@/components/document/A4Canvas";
import { DocumentElementView } from "@/components/document/DocumentElementView";
import { Toolbar } from "./Toolbar";
import { ComponentsPanel } from "./ComponentsPanel";
import { PropertiesPanel } from "./PropertiesPanel";
import { AiPanel } from "./AiPanel";
import { JsonPanel } from "./JsonPanel";
import { GeneratePanel } from "./GeneratePanel";
import { ToastProvider } from "@/components/ui/Toast";
import { ImportPdfModal } from "./ImportPdfModal";

type View = "visual" | "json";
type Mode = "editor" | "generate";

function findElement(
  elements: DocumentSchema["elements"],
  id: string | null
): DocumentSchema["elements"][number] | null {
  if (!id) return null;
  for (const el of elements) {
    if (el.id === id) return el;
    if (el.type === "section") {
      const found = el.children.find((c) => c.id === id);
      if (found) return found;
    }
  }
  return null;
}

function replaceElement(
  elements: DocumentSchema["elements"],
  el: DocumentSchema["elements"][number]
): DocumentSchema["elements"] {
  return elements.map((e) => {
    if (e.id === el.id) return el;
    if (e.type === "section") {
      return {
        ...e,
        children: e.children.map((c) => (c.id === el.id ? (el as Element) : c)),
      };
    }
    return e;
  });
}

function removeElement(elements: DocumentSchema["elements"], id: string): DocumentSchema["elements"] {
  const removed = elements.filter((e) => e.id !== id);
  const out: DocumentSchema["elements"] = [];
  for (const e of removed) {
    if (e.type === "section") out.push({ ...e, children: e.children.filter((c) => c.id !== id) });
    else out.push(e);
  }
  return out;
}

export default function EditorApp() {
  const [doc, setDoc] = useState<DocumentSchema>(() => demoDocument());
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<Mode>("editor");
  const [history, setHistory] = useState<DocumentSchema[]>([]);
  const [future, setFuture] = useState<DocumentSchema[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>("visual");
  const [showMargins, setShowMargins] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shellRef.current) {
      const panels = shellRef.current.querySelectorAll<HTMLElement>("[data-entrance]");
      staggerIn(Array.from(panels));
    }
  }, [mode]);

  useEffect(() => {
    setPresets(loadPresets());
  }, []);

  // Load persisted document only after hydration to avoid SSR mismatch.
  useEffect(() => {
    const stored = loadStored();
    if (stored) {
      const parsed = parseDocument(stored.document);
      if (parsed.ok) {
        setDoc(parsed.data);
      }
    }
    setHydrated(true);
  }, []);

  const docRef = useRef(doc);
  useEffect(() => {
    docRef.current = doc;
  }, [doc]);
  const historyRef = useRef<DocumentSchema[]>([]);
  const futureRef = useRef<DocumentSchema[]>([]);

  useEffect(() => {
    if (hydrated) saveStored(doc);
  }, [doc, hydrated]);

  const pushHistory = useCallback((prev: DocumentSchema) => {
    historyRef.current = [...historyRef.current, prev];
    futureRef.current = [];
    setHistory(historyRef.current);
    setFuture([]);
  }, []);

  const updateDoc = useCallback(
    (next: DocumentSchema) => {
      pushHistory(docRef.current);
      setDoc(next);
    },
    [pushHistory]
  );

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.length === 0) return;
    const prev = h[h.length - 1];
    historyRef.current = h.slice(0, -1);
    futureRef.current = [doc, ...futureRef.current];
    setHistory(historyRef.current);
    setFuture(futureRef.current);
    setDoc(prev);
  }, [doc]);

  const redo = useCallback(() => {
    const f = futureRef.current;
    if (f.length === 0) return;
    const next = f[0];
    historyRef.current = [...historyRef.current, doc];
    futureRef.current = f.slice(1);
    setHistory(historyRef.current);
    setFuture(futureRef.current);
    setDoc(next);
  }, [doc]);

  const selected = useMemo(
    () => findElement(doc.elements, selectedId) ?? null,
    [doc, selectedId]
  );

  const exportPdf = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: doc }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "PDF generation failed.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "document.pdf";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF generation failed.");
    }
  }, [doc]);

  const resetTo = useCallback(
    (next: DocumentSchema) => {
      setNotice(null);
      historyRef.current = [];
      futureRef.current = [];
      setHistory([]);
      setFuture([]);
      setSelectedId(null);
      setView("visual");
      setDoc(next);
      setMode("editor");
    },
    []
  );

  const handleImported = useCallback(
    (next: unknown, warning?: string) => {
      const parsed = parseDocument(next);
      if (!parsed.ok) {
        setError("Imported PDF did not produce a valid document: " + parsed.errors.join("; "));
        return;
      }
      resetTo(parsed.data);
      setNotice(
        warning
          ? "Some content couldn't be imported and was skipped: " + warning
          : null
      );
    },
    [resetTo]
  );

  const handleSavePreset = useCallback(() => {
    const name = window.prompt("Preset name:", "Untitled");
    if (!name) return;
    const preset = savePreset(name, docRef.current);
    setPresets((p) => [preset, ...p]);
  }, []);

  const handleLoadPreset = useCallback((id: string) => {
    const preset = loadPresets().find((p) => p.id === id);
    if (preset) resetTo(preset.document);
  }, [resetTo]);

  const handleDeletePreset = useCallback((id: string) => {
    setPresets(deletePreset(id));
  }, []);

  const handleNewBlank = useCallback(() => {
    clearStored();
    resetTo(demoDocument());
  }, [resetTo]);

  return (
    <ToastProvider>
      <div ref={shellRef} className="h-screen flex flex-col bg-[var(--color-bg)]">
      <Toolbar
        canUndo={history.length > 0}
        canRedo={future.length > 0}
        onUndo={undo}
        onRedo={redo}
        onNewFromAi={() => setMode("generate")}
        onNewBlank={handleNewBlank}
        onImportPdf={() => setImportOpen(true)}
        view={view}
        onViewChange={setView}
        onExportPdf={exportPdf}
        presets={presets}
        onSavePreset={handleSavePreset}
        onLoadPreset={handleLoadPreset}
        onDeletePreset={handleDeletePreset}
      />
      {mode === "generate" ? (
        <GeneratePanel
          onGenerated={resetTo}
          onCancel={() => setMode("editor")}
        />
      ) : (
        <>
          <div className="flex flex-1 overflow-hidden">
            <ComponentsPanel
              onAdd={(el) => updateDoc({ ...doc, elements: [...doc.elements, el] })}
            />
            <div className="flex-1 overflow-hidden">
              {view === "visual" ? (
                <A4Canvas
                  margins={doc.page.margins}
                  fontFamily={doc.theme.fontFamily}
                  logo={doc.header.enabled ? doc.header.logo : null}
                  showMargins={showMargins}
                  onLogoChange={(l) =>
                    updateDoc({ ...doc, header: { ...doc.header, logo: l } })
                  }
                  onMarginsChange={(m) =>
                    updateDoc({ ...doc, page: { ...doc.page, margins: { ...m, unit: "mm" } } })
                  }
                >
                  {doc.elements.map((el) => (
                    <div key={el.id}>
                      <DocumentElementView el={el} theme={doc.theme} onSelect={setSelectedId} selectedId={selectedId} />
                    </div>
                  ))}
                </A4Canvas>
              ) : (
                <JsonPanel document={doc} />
              )}
            </div>
            <PropertiesPanel
              element={selected}
              onChange={(el) =>
                updateDoc({
                  ...doc,
                  elements: replaceElement(doc.elements, el),
                })
              }
              onDelete={(id) => {
                if (selectedId === id) setSelectedId(null);
                updateDoc({ ...doc, elements: removeElement(doc.elements, id) });
              }}
              margins={doc.page.margins}
              onMarginsChange={(m) =>
                updateDoc({ ...doc, page: { ...doc.page, margins: { ...m, unit: "mm" } } })
              }
              showMargins={showMargins}
              onShowMarginsChange={setShowMargins}
              header={doc.header}
              onHeaderChange={(h) => updateDoc({ ...doc, header: h })}
              theme={doc.theme}
              onThemeChange={(t) => updateDoc({ ...doc, theme: t })}
            />
          </div>
          <AiPanel document={doc} onApplied={updateDoc} onError={setError} />
        </>
      )}
      {importOpen && (
        <ImportPdfModal
          onClose={() => setImportOpen(false)}
          onImported={handleImported}
        />
      )}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-600 text-white text-sm px-4 py-2 rounded-md shadow-lg">
          {error}
          <button className="ml-3 underline" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="fixed bottom-16 right-4 bg-amber-500 text-white text-sm px-4 py-2 rounded-md shadow-lg max-w-sm">
          {notice}
          <button className="ml-3 underline" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}
      </div>
    </ToastProvider>
  );
}
