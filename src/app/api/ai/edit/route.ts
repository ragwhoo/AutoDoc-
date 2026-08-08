import { NextResponse } from "next/server";
import { makeProvider } from "@/server/ai/provider";
import { parseDocument } from "@/domain/validation";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const instruction =
    typeof body?.instruction === "string" ? body.instruction.trim() : "";
  if (!instruction) {
    return NextResponse.json({ error: "Instruction is required." }, { status: 400 });
  }
  const current = parseDocument(body?.document);
  if (!current.ok) {
    return NextResponse.json({ error: "Current document is invalid." }, { status: 400 });
  }
  try {
    const updated = await makeProvider().editDocument(current.data, instruction);
    return NextResponse.json({ ok: true, document: updated });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error:
          e instanceof Error ? e.message : "AI edit failed. The document was not changed.",
      },
      { status: 500 }
    );
  }
}
