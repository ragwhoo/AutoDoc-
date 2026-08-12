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

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string | null;
  image: string | null;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  name: string;
  document: DocumentSchema;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function ensureSchema(): Promise<void> {
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      image TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      document JSONB NOT NULL,
      user_id TEXT REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Migrate existing projects tables that predate the user_id column.
  await sql`
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS user_id TEXT REFERENCES users(id)
  `;
}

export function query() {
  return getSql();
}
