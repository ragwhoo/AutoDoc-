import { NextResponse } from "next/server";
import { makeProvider } from "@/server/ai/provider";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
  }
  try {
    const doc = await makeProvider().generateDocument(prompt);
    return NextResponse.json({ ok: true, document: doc });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "AI generation failed." },
      { status: 500 }
    );
  }
}
