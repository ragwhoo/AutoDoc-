"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { staggerIn } from "@/lib/animation";
import type { DocumentSchema, DocumentElement, Element } from "@/domain/schema";
import { parseDocument } from "@/domain/validation";
import { emptyDocument } from "@/lib/demo";
import { useProject } from "@/lib/useProject";
import { A4Canvas } from "@/components/document/A4Canvas";
import { DocumentElementView } from "@/components/document/DocumentElementView";
import { Toolbar } from "./Toolbar";
import { ComponentsPanel } from "./ComponentsPanel";
import { PropertiesPanel } from "./PropertiesPanel";
import { AiPanel } from "./AiPanel";
import { JsonPanel } from "./JsonPanel";
import { GeneratePanel } from "./GeneratePanel";
import { ToastProvider } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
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

export default function EditorApp({ projectId }: { projectId: string }) {
  const { doc, setDoc, status, retry } = useProject(projectId);
  const [mode, setMode] = useState<Mode>("editor");
  const [history, setHistory] = useState<DocumentSchema[]>([]);
  const [future, setFuture] = useState<DocumentSchema[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>("visual");
  const [showMargins, setShowMargins] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shellRef.current) {
      const panels = shellRef.current.querySelectorAll<HTMLElement>("[data-entrance]");
      staggerIn(Array.from(panels));
    }
  }, [mode]);

  const docRef = useRef<DocumentSchema>(doc as DocumentSchema);
  useEffect(() => {
    if (doc) docRef.current = doc;
  }, [doc]);
  const historyRef = useRef<DocumentSchema[]>([]);
  const futureRef = useRef<DocumentSchema[]>([]);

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
    futureRef.current = [docRef.current, ...futureRef.current];
    setHistory(historyRef.current);
    setFuture(futureRef.current);
    setDoc(prev);
  }, []);

  const redo = useCallback(() => {
    const f = futureRef.current;
    if (f.length === 0) return;
    const next = f[0];
    historyRef.current = [...historyRef.current, docRef.current];
    futureRef.current = f.slice(1);
    setHistory(historyRef.current);
    setFuture(futureRef.current);
    setDoc(next);
  }, []);

  const selected = useMemo(() => {
    if (!doc) return null;
    return findElement(doc.elements, selectedId) ?? null;
  }, [doc, selectedId]);

  const exportPdf = useCallback(async () => {
    if (!doc) return;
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

  const handleElementChange = useCallback(
    (el: DocumentElement) =>
      updateDoc({ ...docRef.current, elements: replaceElement(docRef.current.elements, el) }),
    [updateDoc]
  );

  const handleAddChild = useCallback(
    (sectionId: string, leaf: Element) => {
      const next = docRef.current.elements.map((e) =>
        e.type === "section" && e.id === sectionId
          ? { ...e, children: [...e.children, leaf] }
          : e
      );
      updateDoc({ ...docRef.current, elements: next });
    },
    [updateDoc]
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (selectedId === id) setSelectedId(null);
      updateDoc({ ...docRef.current, elements: removeElement(docRef.current.elements, id) });
    },
    [updateDoc, selectedId]
  );

  const handleNewBlank = useCallback(() => {
    resetTo(emptyDocument());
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
        saveStatus={status}
        onRetrySave={retry}
      />
      {!doc ? (
        <div className="flex-1 flex items-center justify-center">
          {status === "error" ? (
            <div className="text-center">
              <p className="text-sm text-[var(--color-text-secondary)] mb-3">{error ?? "Failed to load project"}</p>
              <Button variant="primary" size="sm" onClick={retry}>Retry</Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <span className="text-sm">Loading project…</span>
            </div>
          )}
        </div>
      ) : mode === "generate" ? (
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
                      <DocumentElementView
                        el={el}
                        theme={doc.theme}
                        onSelect={setSelectedId}
                        selectedId={selectedId}
                        onChange={handleElementChange}
                        onAddChild={handleAddChild}
                        onDelete={handleDelete}
                      />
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
