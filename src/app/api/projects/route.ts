import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { DocumentSchema } from "@/domain/schema";
import { ensureSchema, query } from "@/lib/db";

async function currentUserId(): Promise<string | null> {
  const session = await auth();
  const id = (session?.user as { id?: string } | undefined)?.id;
  return id ?? null;
}

export async function GET() {
  const userId = await currentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await ensureSchema();
    // Claim ownerless projects for a first-time user.
    await query()`
      UPDATE projects SET user_id = ${userId}
      WHERE user_id IS NULL
    `;
    const rows = (await query()`
      SELECT id, name, document, updated_at FROM projects WHERE user_id = ${userId} ORDER BY updated_at DESC
    `) as unknown as Array<{ id: string; name: string; document: DocumentSchema; updated_at: string }>;
    return NextResponse.json(
      rows.map((r) => ({ id: r.id, name: r.name, document: r.document, updatedAt: r.updated_at }))
    );
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to load projects" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const userId = await currentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as { name?: string; document?: DocumentSchema };
    const name = (body.name ?? "Untitled").trim() || "Untitled";
    if (!body.document) {
      return NextResponse.json({ error: "document is required" }, { status: 400 });
    }
    await ensureSchema();
    const id = `proj_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    await query()`
      INSERT INTO projects (id, name, document, user_id) VALUES (${id}, ${name}, ${JSON.stringify(body.document)}::jsonb, ${userId})
    `;
    return NextResponse.json({ id, name }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to create project" }, { status: 500 });
  }
}
