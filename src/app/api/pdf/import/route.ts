import { NextResponse } from "next/server";
import { importPdf, MAX_PDF_BYTES } from "@/server/import/pdf";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    const url = form.get("url");

    let buffer: Uint8Array;

    if (file instanceof File) {
      if (file.size > MAX_PDF_BYTES) {
        return NextResponse.json(
          { ok: false, error: "File exceeds the 20MB upload limit." },
          { status: 413 }
        );
      }
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json(
          { ok: false, error: "Only PDF files are supported." },
          { status: 400 }
        );
      }
      buffer = new Uint8Array(await file.arrayBuffer());
    } else if (typeof url === "string" && url.trim()) {
      const res = await fetch(url.trim());
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: "Could not fetch the PDF URL." },
          { status: 400 }
        );
      }
      const body = await res.arrayBuffer();
      if (body.byteLength > MAX_PDF_BYTES) {
        return NextResponse.json(
          { ok: false, error: "Remote PDF exceeds the 20MB upload limit." },
          { status: 413 }
        );
      }
      buffer = new Uint8Array(body);
    } else {
      return NextResponse.json(
        { ok: false, error: "Provide a PDF file or a URL." },
        { status: 400 }
      );
    }

    const result = await importPdf(buffer);
    if (result.status === "ok") {
      return NextResponse.json({ ok: true, document: result.document });
    }
    return NextResponse.json({
      ok: true,
      status: "fidelity_failed",
      document: result.document,
      missing: result.missing,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "PDF import failed.";
    const status = message.includes("scanned or image-only") ? 422 : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
