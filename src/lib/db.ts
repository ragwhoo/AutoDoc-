import { neon, neonConfig, type NeonQueryFunction } from "@neondatabase/serverless";
import type { DocumentSchema } from "@/domain/schema";
import { getServerEnv } from "@/lib/env";

neonConfig.fetchConnectionCache = true;

let cached: NeonQueryFunction<false, false> | null = null;

function getSql(): NeonQueryFunction<false, false> {
  if (!cached) {
    cached = neon(getServerEnv("DATABASE_URL"));
  }
  return cached;
}

export interface ProjectRow {
  id: string;
  name: string;
  document: DocumentSchema;
  created_at: string;
  updated_at: string;
}

export async function ensureSchema(): Promise<void> {
  await getSql()`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      document JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
}

export function query() {
  return getSql();
}
