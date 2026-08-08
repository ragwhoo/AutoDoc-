import { getServerEnv } from "@/lib/env";
import { parseJson } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";
import type { AIProvider } from "./provider";

const SYSTEM_PROMPT = `You are AutoDoc, a document engine.
You produce and edit structured documents ONLY, as raw JSON conforming to the provided schema.
RULES:
- "unit" MUST always be "mm".
- font sizes are plain NUMBERS, not strings.
- Return the document object directly (top-level keys: version, page, theme, header, footer, elements). Do NOT wrap it in an envelope.
- No markdown fences, no commentary, no HTML, no CSS.`;

// Gemini structured-output schema (OpenAPI subset). Do NOT use additionalProperties.
const STYLE_SCHEMA = {
  type: "object",
  properties: {
    fontSize: { type: "number" },
    fontWeight: { type: "number" },
    fontFamily: { type: "string" },
    color: { type: "string" },
    align: { type: "string", enum: ["left", "center", "right"] },
    width: { type: "number" },
    height: { type: "number" },
    opacity: { type: "number" },
  },
};

const POSITION_SCHEMA = {
  type: "object",
  properties: {
    x: { type: "number" },
    y: { type: "number" },
    unit: { type: "string", enum: ["mm"] },
  },
  required: ["x", "y", "unit"],
};

const HEADING_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["heading"] },
    content: { type: "string" },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "content", "position"],
};

const TEXT_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["text"] },
    content: { type: "string" },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "content", "position"],
};

const FIELD_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["field"] },
    label: { type: "string" },
    key: { type: "string" },
    value: { type: "string" },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "label", "key", "position"],
};

const IMAGE_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["image"] },
    src: { type: "string" },
    alt: { type: "string" },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "src", "position"],
};

const DIVIDER_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["divider"] },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "position"],
};

const ELEMENT_SCHEMA = {
  anyOf: [HEADING_SCHEMA, TEXT_SCHEMA, FIELD_SCHEMA, IMAGE_SCHEMA, DIVIDER_SCHEMA],
};

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    version: { type: "number" },
    page: {
      type: "object",
      properties: {
        size: { type: "string", enum: ["A4"] },
        orientation: { type: "string", enum: ["portrait", "landscape"] },
        margins: {
          type: "object",
          properties: {
            top: { type: "number" },
            right: { type: "number" },
            bottom: { type: "number" },
            left: { type: "number" },
            unit: { type: "string", enum: ["mm"] },
          },
          required: ["top", "right", "bottom", "left", "unit"],
        },
      },
      required: ["size", "orientation", "margins"],
    },
    theme: {
      type: "object",
      properties: {
        fontFamily: { type: "string" },
        primaryColor: { type: "string" },
        secondaryColor: { type: "string" },
      },
      required: ["fontFamily", "primaryColor", "secondaryColor"],
    },
    header: {
      type: "object",
      properties: {
        enabled: { type: "boolean" },
        pageNumbers: { type: "boolean" },
      },
      required: ["enabled", "pageNumbers"],
    },
    footer: {
      type: "object",
      properties: {
        enabled: { type: "boolean" },
        pageNumbers: { type: "boolean" },
      },
      required: ["enabled", "pageNumbers"],
    },
    elements: {
      type: "array",
      items: ELEMENT_SCHEMA,
    },
  },
  required: ["version", "page", "theme", "header", "footer", "elements"],
};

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
          parts: [{ text: `${user}\n\nRespond with ONLY the JSON document.` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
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
    const validated = parseJson(raw);
    if (validated.ok) return validated.data;
    if (attempts > 0) return this.callModel(system, user, attempts - 1);
    throw new Error(`AI returned invalid document: ${validated.errors.join("; ")}`);
  }

  async generateDocument(prompt: string): Promise<DocumentSchema> {
    return this.callModel(
      SYSTEM_PROMPT,
      `Create a document. Use only the element types heading, text, field, image, divider. Prompt:\n\n${prompt}`
    );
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
