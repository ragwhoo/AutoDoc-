import { NextResponse } from "next/server";
import type { DocumentSchema } from "@/domain/schema";
import { ensureSchema, query, type ProjectRow } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    await ensureSchema();
    const rows = (await query()`
      SELECT id, name, document, updated_at FROM projects WHERE id = ${id}
    `) as unknown as ProjectRow[];
    if (rows.length === 0) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const r = rows[0];
    return NextResponse.json({ id: r.id, name: r.name, document: r.document, updatedAt: r.updated_at });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to load project" }, { status: 500 });
  }
}

export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    const body = (await req.json()) as { name?: string; document?: DocumentSchema };
    await ensureSchema();

    // Name-only update (rename): do not require a document.
    if (body.document === undefined) {
      if (body.name === undefined) {
        return NextResponse.json({ error: "name or document is required" }, { status: 400 });
      }
      const name = body.name.trim() || "Untitled";
      await query()`
        UPDATE projects SET name = ${name}, updated_at = now() WHERE id = ${id}
      `;
      return NextResponse.json({ id, name });
    }

    // Document update; rename too only when a name is explicitly provided.
    if (body.name !== undefined) {
      const name = body.name.trim() || "Untitled";
      await query()`
        UPDATE projects SET document = ${JSON.stringify(body.document)}::jsonb, name = ${name}, updated_at = now() WHERE id = ${id}
      `;
      return NextResponse.json({ id, name });
    }
    await query()`
      UPDATE projects SET document = ${JSON.stringify(body.document)}::jsonb, updated_at = now() WHERE id = ${id}
    `;
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to save project" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  try {
    await ensureSchema();
    await query()`DELETE FROM projects WHERE id = ${id}`;
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to delete project" }, { status: 500 });
  }
}
