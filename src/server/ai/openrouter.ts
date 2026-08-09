import { getServerEnv } from "@/lib/env";
import { parseJson } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";
import type { AIProvider } from "./provider";

const SYSTEM_PROMPT = `You are AutoDoc, a document engine.
You produce and edit structured documents ONLY.
The document schema is a JSON object with: version (number), page (A4 portrait/landscape with mm margins), theme (fontFamily, primaryColor, secondaryColor), header/footer (enabled, pageNumbers), and elements (array).
Element types: heading, text, field, image, divider.
Every element has an id, a type, position {x, y, unit:"mm"}, and optional style {fontSize, fontWeight, color, align, width, height}.
field elements also have label, key, and optional value.
Respond with ONLY the document JSON. No markdown, no commentary, no HTML, no CSS.`;

export class OpenRouterProvider implements AIProvider {
  private async callModel(
    system: string,
    user: string,
    attempts = 2
  ): Promise<DocumentSchema> {
    const key = getServerEnv("OPENROUTER_API_KEY");
    const model = process.env.OPENROUTER_MODEL ?? "google/gemini-3.6-flash";
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenRouter request failed: ${res.status} ${await res.text()}`);
    }
    const body = await res.json();
    const raw = body?.choices?.[0]?.message?.content;
    if (typeof raw !== "string") throw new Error("OpenRouter returned no content.");
    const validated = parseJson(raw);
    if (validated.ok) return validated.data;
    if (attempts > 0) return this.callModel(system, user, attempts - 1);
    throw new Error(`AI returned invalid document: ${validated.errors.join("; ")}`);
  }

  async generateDocument(prompt: string): Promise<DocumentSchema> {
    return this.callModel(SYSTEM_PROMPT, `Create a document. Prompt:\n\n${prompt}`);
  }

  async editDocument(
    document: DocumentSchema,
    instruction: string
  ): Promise<DocumentSchema> {
    const current = JSON.stringify(document);
    const rules = `
EDITING RULES:
1. Modify only what the user requests.
2. Preserve all unrelated content exactly.
3. Preserve element ids where possible.
4. Preserve positions unless the user asks for layout changes.
5. Preserve typography, page config, and field keys unless asked to change them.
6. Never invent factual information.
7. Never remove content unless explicitly requested.
8. Never change document structure unnecessarily.
Return the COMPLETE updated document JSON.`;
    return this.callModel(
      `${SYSTEM_PROMPT}\n\n${rules}`,
      `Current document JSON:\n${current}\n\nUser instruction:\n${instruction}`
    );
  }

  async importDocument(text: string): Promise<DocumentSchema> {
    return this.callModel(
      SYSTEM_PROMPT,
      `Convert the following text extracted from a PDF into an AutoDoc document.
Represent the source document's natural structure: major sections as "section" elements, headings for titles, text for prose, bulletList for lists, table for row/column data (first row is the header). Preserve the source hierarchy and order; do not force a fixed number of sections. Use a clean default theme and A4 portrait page.

Extracted content:\n${text}`
    );
  }
}
