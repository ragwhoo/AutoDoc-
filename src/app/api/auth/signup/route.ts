import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { ensureSchema, query, type UserRow } from "@/lib/db";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { name?: string; email?: string; password?: string } | null;
  const name = (body?.name ?? "").trim();
  const email = (body?.email ?? "").trim().toLowerCase();
  const password = body?.password ?? "";

  if (!name || !email || password.length < 8) {
    return NextResponse.json(
      { error: "Name, valid email, and a password of at least 8 characters are required." },
      { status: 400 }
    );
  }

  try {
    await ensureSchema();
    const existing = (await query()`
      SELECT id FROM users WHERE email = ${email}
    `) as unknown as UserRow[];
    if (existing.length > 0) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const hash = await bcrypt.hash(password, 10);
    const id = `usr_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    await query()`
      INSERT INTO users (id, name, email, password_hash) VALUES (${id}, ${name}, ${email}, ${hash})
    `;
    return NextResponse.json({ id, name, email }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to create account" }, { status: 500 });
  }
}
