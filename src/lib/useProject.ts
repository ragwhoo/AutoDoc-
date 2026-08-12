"use client";
import { useEffect, useRef, useState } from "react";
import type { DocumentSchema } from "@/domain/schema";
import { parseDocument } from "@/domain/validation";

export type SaveStatus = "loading" | "unsaved" | "saving" | "saved" | "error";

export function useProject(projectId: string | undefined) {
  const [doc, setDoc] = useState<DocumentSchema | null>(null);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load the project once on mount.
  useEffect(() => {
    if (!projectId) {
      setDoc(null);
      setStatus("saved");
      loadedRef.current = false;
      return;
    }
    let cancelled = false;
    setStatus("loading");
    fetch(`/api/projects/${projectId}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Failed to load project");
        if (cancelled) return;
        const parsed = parseDocument(data.document);
        if (!parsed.ok) throw new Error("Project document is invalid");
        setDoc(parsed.data);
        loadedRef.current = true;
        setStatus("saved");
        setError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to load project");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Debounced autosave when the document changes after load.
  useEffect(() => {
    if (!projectId || !doc || !loadedRef.current) return;
    setStatus("unsaved");

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setStatus("saving");
      try {
        const res = await fetch(`/api/projects/${projectId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ document: doc }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Failed to save");
        setStatus("saved");
        setError(null);
      } catch (e) {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Failed to save");
      }
    }, 1000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [doc, projectId]);

  // Manual retry after a failed save.
  const retry = () => {
    if (!projectId || !doc) return;
    setStatus("saving");
    fetch(`/api/projects/${projectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document: doc }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Failed to save");
        setStatus("saved");
        setError(null);
      })
      .catch((e) => {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Failed to save");
      });
  };

  return { doc, setDoc, status, error, retry };
}
