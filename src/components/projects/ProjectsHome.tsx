"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PromptDialog } from "@/components/ui/PromptDialog";
import { DocumentPreview } from "./DocumentPreview";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { ParallaxHero } from "@/components/hero/ParallaxHero";
import { useLenisSmoothScroll } from "@/lib/useLenisSmoothScroll";
import type { DocumentSchema } from "@/domain/schema";
import { emptyDocument } from "@/lib/demo";

interface ProjectSummary {
  id: string;
  name: string;
  document: DocumentSchema;
  updatedAt: string;
}

export function ProjectsHome() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [renameTarget, setRenameTarget] = useState<ProjectSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  useLenisSmoothScroll();

  const filtered = projects.filter((p) =>
    p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const load = () => {
    setLoading(true);
    fetch("/api/projects")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Failed to load projects");
        setProjects(data);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load projects"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const createProject = async (document: DocumentSchema, name = "Untitled") => {
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, document }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Failed to create project");
      router.push(`/editor/${data.id}`);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Failed to create project");
      setCreating(false);
    }
  };

  const deleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to delete project");
      }
      setProjects((p) => p.filter((x) => x.id !== id));
      toast("success", "Project deleted");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Failed to delete project");
    }
  };

  const renameProject = async (id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to rename project");
      }
      setProjects((p) => p.map((x) => (x.id === id ? { ...x, name: trimmed } : x)));
      toast("success", "Project renamed");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Failed to rename project");
    }
  };

  const handleNewNamed = () => {
    const count = projects.length + 1;
    createProject(emptyDocument(), `Untitled - ${count}`);
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#fdfcfa" }}>
      <header className="absolute top-0 inset-x-0 z-[300] flex items-center justify-between px-8 py-0 -translate-y-8">
        <div className="flex items-center gap-2 translate-y-0.5">
          <img src="/logowithtext.svg" alt="AutoDoc logo" className="h-44 w-auto object-contain shrink-0 -translate-y-3" />
        </div>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[var(--color-text-secondary)]">
          <a href="#features" className="hover:text-[var(--color-text-primary)] transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-[var(--color-text-primary)] transition-colors">How it works</a>
          <a href="#templates" className="hover:text-[var(--color-text-primary)] transition-colors">Templates</a>
          <a href="#docs" className="hover:text-[var(--color-text-primary)] transition-colors">Docs</a>
          <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--color-text-primary)] transition-colors">GitHub</a>
        </nav>

        <div className="flex items-center gap-3">
          <button
            onClick={handleNewNamed}
            className="text-sm font-semibold text-[var(--color-text-primary)] hover:underline"
          >
            New project
          </button>
          <Button variant="primary" size="sm" onClick={handleNewNamed} disabled={creating} loading={creating}>
            Get Started
          </Button>
          <ProfileMenu />
        </div>
      </header>

        <ParallaxHero>
          <img
            src="/logowithtext.svg"
            alt="AutoDoc"
            className="h-24 md:h-36 w-auto object-contain mb-6"
          />
          <div className="mb-8">
            <h1 className="text-6xl md:text-8xl font-bold tracking-tight text-[var(--color-text-primary)]">
              Your Documents
              <br />
              on Autopilot.
            </h1>
            <p className="mt-4 text-xl md:text-2xl text-[var(--color-text-secondary)]">
              Describe what you need. AutoDoc handles the rest.
            </p>
          </div>
          <div className="max-w-2xl mx-auto relative w-full">
            <div className="p-[2px] rounded-full bg-gradient-to-r from-[#F45B3C] via-[#FF6B45] to-[#FFD0BC] shadow-lg">
              <div className="flex items-center bg-white rounded-full pl-14 pr-4">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth="2"
                  className="absolute left-5"
                >
                  <path d="M12 3l1.9 5.8a2 2 0 001.3 1.3L21 12l-5.8 1.9a2 2 0 00-1.3 1.3L12 21l-1.9-5.8a2 2 0 00-1.3-1.3L3 12l5.8-1.9a2 2 0 001.3-1.3L12 3z" />
                </svg>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search your documents…"
                  className="w-full h-16 text-base bg-transparent focus:outline-none"
                />
              </div>
            </div>
          </div>
        </ParallaxHero>

        <main className="px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-16">
        <ActionBanner
          title="Create a proposal"
          subtitle="From a template"
          onClick={() => createProject(emptyDocument(), "Untitled")}
          backgroundColor="#FFD0BC"
          darkText
        />
        <ActionBanner
          title="Turn a PDF into a document"
          subtitle="Import PDF"
          onClick={handleNewNamed}
          backgroundColor="#F45B3C"
        />
        <ActionBanner
          title="Build a document with AI"
          subtitle="Describe it"
          onClick={handleNewNamed}
          backgroundColor="#97bcc7"
          darkText
        />
        </div>
        {error && (
          <div className="mb-6 flex items-center justify-between bg-red-50 border border-red-200 rounded-[var(--radius)] px-4 py-3">
            <span className="text-sm text-[var(--color-error)]">{error}</span>
            <Button variant="ghost" size="sm" onClick={load}>Retry</Button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center gap-2 text-[var(--color-text-secondary)] py-16 justify-center">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-sm">Loading projects…</span>
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-24">
            <div className="mx-auto w-20 h-20 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl flex items-center justify-center mb-4">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <polyline points="14,2 14,8 20,8" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-1">No projects yet</h2>
            <p className="text-sm text-[var(--color-text-secondary)] mb-5">Create your first document to get started.</p>
            <Button variant="primary" size="sm" onClick={() => createProject(emptyDocument())} disabled={creating} loading={creating}>
              Create project
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)] mb-1">No results</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">No documents match &quot;{search}&quot;.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onRenameRequest={() => setRenameTarget(p)}
                onDeleteRequest={() => setDeleteTarget(p)}
              />
            ))}
          </div>
        )}
        </main>

        <PromptDialog
          open={renameTarget !== null}
          title="Rename project"
          label="Project name"
          defaultValue={renameTarget?.name ?? ""}
          confirmLabel="Rename"
          onConfirm={(name) => {
            if (renameTarget) renameProject(renameTarget.id, name);
            setRenameTarget(null);
          }}
          onCancel={() => setRenameTarget(null)}
        />

        <ConfirmDialog
          open={deleteTarget !== null}
          title="Delete project"
          message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
          onConfirm={() => {
            if (deleteTarget) deleteProject(deleteTarget.id);
            setDeleteTarget(null);
          }}
          onCancel={() => setDeleteTarget(null)}
        />
    </div>
  );
}

function ProjectCard({
  project,
  onRenameRequest,
  onDeleteRequest,
}: {
  project: ProjectSummary;
  onRenameRequest: () => void;
  onDeleteRequest: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleRename = () => {
    setMenuOpen(false);
    onRenameRequest();
  };

  return (
    <div className="group bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[16px] shadow-sm hover:shadow-lg hover:border-[var(--color-border)] transition-all">
      <Link href={`/editor/${project.id}`} className="block">
        <div className="aspect-[210/148.5] bg-white overflow-hidden rounded-t-[16px]">
          {project.document ? (
            <DocumentPreview document={project.document} />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <polyline points="14,2 14,8 20,8" />
              </svg>
            </div>
          )}
        </div>
      </Link>
      <div className="p-3 border-t border-[var(--color-border-subtle)]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium text-[var(--color-text-primary)] truncate">{project.name}</div>
            <div className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {new Date(project.updatedAt).toLocaleString()}
            </div>
          </div>
          <div className="relative shrink-0">
            <button
              onClick={(e) => {
                e.preventDefault();
                setMenuOpen((o) => !o);
              }}
              className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] p-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-hover)] transition-colors"
              title="More"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="12" cy="19" r="1.6" />
              </svg>
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 bottom-full mb-1 z-40 w-40 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius)] shadow-lg p-1">
                  <button
                    onClick={handleRename}
                    className="w-full text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface-hover)] transition-colors"
                  >
                    Rename
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onDeleteRequest();
                    }}
                    className="w-full text-left text-sm px-3 py-2 rounded-[var(--radius-sm)] text-[var(--color-error)] hover:bg-red-50 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ActionBanner({
  title,
  subtitle,
  onClick,
  backgroundColor,
  darkText = false,
}: {
  title: string;
  subtitle: string;
  onClick: () => void;
  backgroundColor: string;
  darkText?: boolean;
}) {
  const cards = [
    { left: "20px", top: "52px", rotate: "-8deg" },
    { left: "70px", top: "44px", rotate: "3deg" },
    { left: "120px", top: "48px", rotate: "10deg" },
  ];
  const fg = darkText ? "#242424" : "#FFFFFF";
  const fgMuted = darkText ? "rgba(36,36,36,0.75)" : "rgba(255,255,255,0.85)";
  return (
    <button
      onClick={onClick}
      className="group w-full rounded-[var(--radius-lg)] overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 flex items-stretch justify-between"
      style={{
        background: `linear-gradient(135deg, ${backgroundColor}, ${backgroundColor}CC)`,
        minHeight: "150px",
      }}
    >
      <div className="p-5 text-left flex-1">
        <h2 className="text-base font-semibold mb-1" style={{ color: fg }}>{title}</h2>
        <span className="inline-flex items-center gap-1.5 text-xs group-hover:underline" style={{ color: fgMuted }}>
          {subtitle}
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12,5 19,12 12,19" />
          </svg>
        </span>
      </div>
      <div className="relative h-32 w-44 shrink-0 overflow-hidden hidden md:block self-end">
        {cards.map((c, i) => (
          <div
            key={i}
            className="absolute bg-white rounded-md shadow-lg overflow-hidden transition-all duration-300 group-hover:-translate-y-3"
            style={{
              width: "90px",
              height: "112px",
              left: c.left,
              top: c.top,
              transform: `rotate(${c.rotate})`,
              transitionDelay: `${i * 50}ms`,
            }}
          >
            <div className="w-full h-full bg-gray-100 flex items-center justify-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.5">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <polyline points="14,2 14,8 20,8" />
              </svg>
            </div>
          </div>
        ))}
      </div>
    </button>
  );
}


