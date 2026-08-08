import { getServerEnv } from "@/lib/env";
import { parseJson } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";
import type { AIProvider } from "./provider";

const EXAMPLE = `EXAMPLE of the exact document JSON shape you MUST return (top-level keys: version, page, theme, header, footer, elements):
{
  "version": 1,
  "page": {
    "size": "A4",
    "orientation": "portrait",
    "margins": { "top": 20, "right": 20, "bottom": 20, "left": 20, "unit": "mm" }
  },
  "theme": { "fontFamily": "Inter", "primaryColor": "#111111", "secondaryColor": "#666666" },
  "header": { "enabled": false, "pageNumbers": false },
  "footer": { "enabled": false, "pageNumbers": false },
  "elements": [
    { "id": "title", "type": "heading", "content": "Welcome to Acme", "position": { "x": 20, "y": 30, "unit": "mm" }, "style": { "fontSize": 24, "fontWeight": 700 } },
    { "id": "body", "type": "text", "content": "Some paragraph text here.", "position": { "x": 20, "y": 60, "unit": "mm" }, "style": { "fontSize": 12 } }
  ]
}`;

const SYSTEM_PROMPT = `You are AutoDoc, a document engine.
You produce and edit structured documents ONLY, as raw JSON.
RULES:
- "unit" MUST always be "mm" for every position and margin. NEVER use "px".
- font size values are plain NUMBERS (e.g. 24), NOT strings like "24px".
- fontWeight is a NUMBER (400, 700, ...), never "bold".
- Do NOT wrap the result in an envelope object like {document: ...}. Return the document object directly with top-level keys version, page, theme, header, footer, elements.
- field elements have label, key, and optional value (in addition to position/style).
- image elements have src and optional alt.
- Respond with ONLY the JSON document. No markdown fences, no commentary, no HTML, no CSS.

${EXAMPLE}`;

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
  }[];
}

export class GeminiProvider implements AIProvider {
  private async callModel(
    system: string,
    user: string,
    attempts = 2
  ): Promise<DocumentSchema> {
    const key = getServerEnv("GEMINI_API_KEY");
    const model = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    const payload = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [
        {
          parts: [
            {
              text: `${user}\n\nRespond with ONLY the JSON document.`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
      },
    };

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": key,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Gemini request failed: ${res.status} ${await res.text()}`);
    }
    const body = (await res.json()) as GeminiResponse;
    const raw = body?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof raw !== "string" || raw.length === 0) {
      throw new Error("Gemini returned no content.");
    }
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const validated = parseJson(cleaned);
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
Return the COMPLETE updated document JSON (same shape as the input).`;
    return this.callModel(
      `${SYSTEM_PROMPT}\n\n${rules}`,
      `Current document JSON:\n${current}\n\nUser instruction:\n${instruction}`
    );
  }
}
