import type { DocumentSchema } from "@/domain/schema";

const KEY = "autodoc-document";

export function loadStored(): { document: DocumentSchema; updatedAt: string } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.document) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStored(document: DocumentSchema): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ document, updatedAt: new Date().toISOString() })
    );
  } catch {
    /* ignore quota/private-mode errors */
  }
}

export function clearStored(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

const PRESET_KEY = "autodoc-presets";

export type Preset = {
  id: string;
  name: string;
  document: DocumentSchema;
  updatedAt: string;
};

export function loadPresets(): Preset[] {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return [];
  } catch {
    return [];
  }
}

export function savePreset(name: string, document: DocumentSchema): Preset {
  const presets = loadPresets();
  const preset: Preset = {
    id: `preset-${Date.now()}`,
    name,
    document,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(PRESET_KEY, JSON.stringify([preset, ...presets]));
  return preset;
}

export function deletePreset(id: string): Preset[] {
  const presets = loadPresets().filter((p) => p.id !== id);
  localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
  return presets;
}
