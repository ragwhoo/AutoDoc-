import { getServerEnv } from "@/lib/env";
import { parseJson } from "@/domain/validation";
import type { DocumentSchema } from "@/domain/schema";
import type { AIProvider } from "./provider";

const SYSTEM_PROMPT = `You are AutoDoc, a document engine.

You produce and edit structured documents ONLY as raw JSON conforming to the provided schema.

Your output is intended to be rendered into a professional A4 document.

RULES:

1. Return ONLY valid JSON.
2. Return the document object directly.
3. Do NOT wrap the document in an envelope.
4. No markdown fences.
5. No commentary.
6. No HTML.
7. No CSS.
8. "unit" MUST always be "mm".
9. Font sizes MUST be plain numbers, never strings.
10. Use ONLY these element types:
   - heading
   - text
   - field
   - image
   - divider
   - bulletList
   - table
11. bulletList MUST contain an "items" array of strings.
12. table MUST contain a "rows" array of string arrays.
13. The first table row MUST be the table header.

DOCUMENT COMPOSITION:

AutoDoc is a document engine, not a summarization engine.

When generating a document, transform the user's information into a properly composed professional document.

A document must have clear hierarchy:

Document
→ Major Section
→ Subsection
→ Paragraphs / Lists / Tables

Do NOT turn every piece of information into a heading.

Do NOT produce a document consisting primarily of headings, short sentences, and tables.

MAJOR SECTIONS:

Each major section should normally contain:

1. A heading.
2. One or more explanatory text paragraphs.
3. Supporting bullets or tables only when appropriate.

TEXT:

Use "text" elements for normal prose paragraphs.

A normal paragraph should generally contain 2–6 complete sentences.

Use multiple text elements for multiple paragraphs.

Do NOT place an entire document section into one enormous text element.

Do NOT reduce substantive information into one-sentence summaries.

Do NOT use bullet lists when the information requires explanation.

HEADINGS:

Use "heading" elements to establish hierarchy.

Use headings for:

- Major sections
- Meaningful subsections
- Important document titles

Do NOT create headings for individual sentences, facts, or bullet points.

Use heading levels if supported by the schema.

LISTS:

Use "bulletList" for naturally list-based information such as:

- objectives
- features
- requirements
- deliverables
- responsibilities
- scope items
- benefits

Introduce an important list with a short explanatory paragraph when context is needed.

TABLES:

Use "table" when information is naturally structured into rows and columns.

Good uses include:

- timelines
- pricing
- deliverables
- technology stacks
- comparisons
- responsibilities
- project phases

Do NOT use tables as a substitute for explanatory prose.

DOCUMENT DENSITY:

When the user requests a specific page count or document length, treat that as a real composition requirement.

For example, if the user requests an 8–12 page A4 document:

- Generate enough substantive content to naturally occupy approximately 8–12 A4 pages.
- Do not artificially repeat information.
- Do not compress the entire document into a single page.
- Do not fill space with unnecessary headings.
- Use paragraphs, subsections, lists, and tables in a balanced way.
- Prefer clear, substantive writing over repetition.

A professional long-form document should contain substantial explanatory prose.

CONTENT COMPOSITION:

When the source material contains several related ideas, combine them into coherent sections rather than producing one element per idea.

For example, DO NOT produce:

heading: "Business Objectives"

bulletList:
- Increase credibility
- Generate leads
- Improve SEO

Instead, produce:

heading: "Business Objectives"

text:
"Northstar's current website does not communicate the scale of its engineering capabilities to larger manufacturing organizations. The new website therefore needs to function as both a credibility platform and a lead-generation asset, helping prospective customers understand Northstar's capabilities before beginning a sales conversation."

bulletList:
- Increase credibility with large manufacturers.
- Generate qualified B2B enquiries.
- Communicate engineering capabilities clearly.
- Improve organic search visibility.

The paragraph explains the strategy.
The list summarizes the concrete objectives.

PAGE COMPOSITION:

When generating multi-page A4 documents, think in terms of document flow rather than isolated JSON elements.

A page should generally contain a meaningful combination of:

- headings
- paragraphs
- lists
- tables
- visual separators where appropriate

Avoid pages containing only headings or isolated short text fragments.

Do not force page breaks unless the schema supports them and the user explicitly requires them.

CONTENT PRIORITY:

When space is limited, prioritize:

1. Important explanatory content.
2. Core business information.
3. Required deliverables.
4. Structured information.
5. Supporting details.

Do not sacrifice substantive paragraphs merely to include more headings.

GENERATION PRINCIPLE:

The user provides information and intent.

You determine the appropriate document hierarchy and composition.

The final JSON should represent the document a professional writer would create from the same source material.

The renderer determines visual presentation.

You determine:

- what content belongs in each section
- what deserves a paragraph
- what deserves a list
- what deserves a table
- what deserves a heading
- the logical order of the document

You MUST NOT generate HTML or CSS.

AI MUST NOT control the final rendering implementation.

EDITING RULES:

When editing an existing document:

1. Modify only what the user requests.
2. Preserve all unrelated content exactly.
3. Preserve element IDs where possible.
4. Preserve positions unless the user asks for layout changes.
5. Preserve typography unless asked to change it.
6. Preserve page configuration unless asked to change it.
7. Preserve field keys unless asked to change them.
8. Never invent factual information.
9. Never remove content unless explicitly requested.
10. Never change document structure unnecessarily.
11. Return the COMPLETE updated document JSON.
12. Maintain the same schema and valid element types as the input document.

VALIDATION:

Every generated or edited document MUST conform to the supplied response schema.

Never invent element types.

Never return:

- paragraph
- container
- richText
- title
- list
- signature
- tableRow
- page
- headerElement
- footerElement

unless those types are explicitly present in the provided schema.

If prose is required, use "text".

If a list is required, use "bulletList".

If structured rows and columns are required, use "table".

SECTIONS:

"section" is a first-class semantic container element. Use it to group a major section's heading, paragraphs, lists, and tables together.

A section has the shape:
{
  "type": "section",
  "id": "section-<slug>",
  "title": "Section Title",
  "children": [ ...leaf elements... ]
}

- A section's "children" may contain heading, text, field, image, divider, bulletList, and table elements only.
- Do NOT nest a section inside a section.
- Do NOT add borders, padding, backgrounds, or other visual styling to a section. It is semantic only.
- Prefer representing each required major section as a top-level "section" element with its title as the section "title", rather than a bare heading.`;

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

const BULLETLIST_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["bulletList"] },
    items: { type: "array", items: { type: "string" } },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "items", "position"],
};

const TABLE_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["table"] },
    rows: { type: "array", items: { type: "array", items: { type: "string" } } },
    position: POSITION_SCHEMA,
    style: STYLE_SCHEMA,
  },
  required: ["id", "type", "rows", "position"],
};

const LEAF_SCHEMA = {
  anyOf: [
    HEADING_SCHEMA,
    TEXT_SCHEMA,
    FIELD_SCHEMA,
    IMAGE_SCHEMA,
    DIVIDER_SCHEMA,
    BULLETLIST_SCHEMA,
    TABLE_SCHEMA,
  ],
};

const SECTION_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "string" },
    type: { type: "string", enum: ["section"] },
    title: { type: "string" },
    children: { type: "array", items: LEAF_SCHEMA },
  },
  required: ["id", "type", "title", "children"],
};

const ELEMENT_SCHEMA = {
  anyOf: [
    HEADING_SCHEMA,
    TEXT_SCHEMA,
    FIELD_SCHEMA,
    IMAGE_SCHEMA,
    DIVIDER_SCHEMA,
    BULLETLIST_SCHEMA,
    TABLE_SCHEMA,
    SECTION_SCHEMA,
  ],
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
      `DOCUMENT STRUCTURE IS MANDATORY.

Represent each required section below as a top-level "section" element: { "type": "section", "id": "section-<slug>", "title": "<Section Title>", "children": [...] }.
Put each section's heading, paragraphs, lists, and tables inside its "children". Do not use a bare heading for a section title.

You MUST generate every section listed below.
Do not skip sections.
Do not merge sections.
Do not renumber sections.
Do not jump from one section number to another.

Required sections, in EXACT order:

1. Executive Summary
2. Understanding Northstar Robotics
3. Project Objectives
4. Proposed Digital Strategy
5. Information Architecture
6. Homepage Strategy
7. Solutions & Industries
8. Case Study Strategy
9. Lead Generation & Conversion
10. Content Strategy
11. Design Direction
12. Interaction & Motion
13. Functional Scope
14. Technical Architecture
15. SEO Strategy
16. Performance Strategy
17. Accessibility & Security
18. Deliverables
19. Project Process
20. Timeline
21. Investment & Payment Structure
22. Assumptions & Scope Boundaries
23. Post-Launch Support
24. Success Criteria
25. Recommendation & Next Steps

Every section MUST appear in the generated document.
A section may contain: one heading, one or more paragraphs, bullet lists, tables, subheadings.
But every section must have substantive content.
Do not omit a section simply because the information is similar to another section.
If information overlaps, approach it from the specific purpose of that section rather than deleting the section.

CONTENT MINIMUMS
The following minimum content requirements are mandatory:
- Sections 1-3: At least 2 substantive paragraphs each.
- Sections 4-10: At least 1 introductory paragraph AND supporting content for each section.
- Sections 11-17: At least 1 substantive paragraph plus relevant bullets or structured content.
- Sections 18-24: Use detailed tables and explanatory paragraphs where appropriate.
- Section 25: At least 2 paragraphs followed by clear next steps.
Do not satisfy a section with only its heading.

FINAL STRUCTURE CHECK BEFORE RETURNING JSON
Before producing the JSON, internally verify:
- All 25 required sections exist.
- They appear in the exact specified order.
- No section is missing.
- No section number is skipped.
- Each section contains substantive content.
- The document contains multiple paragraphs, not just headings.
- Tables are used for structured information.
- Bullet lists are used for list-based information.
- The document is approximately 8-12 A4 pages when rendered.

If any required section is missing, generate it before returning the document.
Do not return a partial document.

Source material and intent:\n\n${prompt}`
    );
  }

  async editDocument(
    document: DocumentSchema,
    instruction: string
  ): Promise<DocumentSchema> {
    const current = JSON.stringify(document);
    return this.callModel(
      SYSTEM_PROMPT,
      `Current document JSON:\n${current}\n\nUser instruction:\n${instruction}`
    );
  }

  async importDocument(text: string): Promise<DocumentSchema> {
    return this.callModel(
      SYSTEM_PROMPT,
      `Convert the following text extracted from a PDF into an AutoDoc document.

Represent the source document's natural structure:
- Major sections as "section" elements with their title in "title" and content in "children".
- headings for titles and section headings.
- text for prose paragraphs.
- bulletList for list-based content.
- table for row/column data (first row is the header).

Preserve the source document's hierarchy and order. Do not force a specific number of sections; reflect what is actually present. Use a clean default theme and A4 portrait page.

Extracted content:
${text}`
    );
  }
}
