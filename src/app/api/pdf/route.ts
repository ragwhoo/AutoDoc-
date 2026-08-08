import { NextResponse } from "next/server";
import { parseDocument } from "@/domain/validation";
import { renderDocument } from "@/server/renderer/renderer";
import { htmlToPdf } from "@/server/renderer/pdf";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const doc = parseDocument(body?.document);
  if (!doc.ok) {
    return NextResponse.json({ error: "Document is invalid." }, { status: 400 });
  }
  try {
    const html = renderDocument(doc.data);
    const pdf = await htmlToPdf(html);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="document.pdf"',
      },
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "PDF generation failed." },
      { status: 500 }
    );
  }
}
