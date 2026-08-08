# AutoDoc — V1 Design Spec

**Date:** 2026-08-08
**Status:** Approved

## 1. Product Goal

AutoDoc is an AI-powered SaaS for creating, managing, filling, and generating professional
documents. V1 proves the **complete document-generation loop** end to end:

```
Create Workspace → Create/Import Template → AI understands Template →
Template JSON → Edit Template → Enter Natural-Language Context →
AI produces Data JSON → Validate → Populate Template → A4 Preview → Download PDF
```

**Critical architectural principle:** AI does **NOT** control document layout during document
generation. AI produces structured data; the template controls layout; the renderer controls
final output.

## 2. Tech Stack

- **Frontend:** Next.js 15 (App Router), React, TypeScript, Tailwind CSS
- **Backend:** Next.js Server Actions / Route Handlers (full-stack, single codebase)
- **Database:** Neon PostgreSQL via Prisma ORM
- **AI:** OpenRouter (configurable model), behind an `AIProvider` abstraction
- **Storage:** Vercel Blob (logos/assets)
- **PDF:** Playwright/Chromium (server-side HTML/CSS → PDF)
- **Deployment:** Vercel

### Env vars (never exposed to client, never logged)
```
AI_PROVIDER=openrouter
OPENROUTER_API_KEY=...
OPENROUTER_MODEL=...
DATABASE_URL=...
BLOB_READ_WRITE_TOKEN=...
```

## 3. Repository Layout

Single Next.js app, domain-organized:

```
autodoc/
  prisma/schema.prisma
  src/
    app/            # App Router pages & route handlers
    components/     # React components
    domain/         # shared template schema types + Zod validation (client+server)
    lib/            # shared utilities (server env, blob, etc.)
    server/         # server-only services (templates, documents, ai, renderer, pdf)
  docs/architecture.md
```

## 4. Core Domain Model (Prisma)

```
Workspace { id, name, slug, createdAt, updatedAt }
  └── BrandKit { id, workspaceId, logoUrl, primaryColor, secondaryColor,
                 accentColor, fontFamily, companyName }
  └── Template { id, workspaceId, name, description, schema (Json), status,
                 createdAt, updatedAt }
        └── TemplateVersion { id, templateId, versionNumber, schema (Json), createdAt }
        └── TemplateField { id, templateId, key, label, type, required, description }
  └── Document { id, workspaceId, templateId, templateVersionId, data (Json),
                 status, pdfUrl, rendererVersion, createdAt, updatedAt }
```

### Versioning model
- **Autosave ≠ version.** The editor autosaves to a mutable **draft** (the Template's live
  `schema`). Only an explicit **Publish / Save Version** creates a new `TemplateVersion`
  snapshot. V1 keeps versioning linear — no branching.
- A generated `Document` stores `templateVersionId` + `rendererVersion` + `data`, making it an
  **immutable, reproducible artifact**. Later renderer/layout changes never alter old documents.

### Conceptual equation
```
Template + Data + Renderer Version = Document
```

## 5. Template JSON (canonical, schema-driven)

Versioned, extensible, validated by Zod in `src/domain/template-schema.ts` (shared, independent
of React and DB).

```json
{
  "version": 1,
  "page": { "size": "A4", "orientation": "portrait", "margins": { "top": 40, "right": 40, "bottom": 40, "left": 40 } },
  "theme": { "fontFamily": "Inter", "primaryColor": "#111111", "secondaryColor": "#666666" },
  "header": { "enabled": true },
  "footer": { "enabled": true, "pageNumbers": true },
  "fields": [
    {
      "key": "employee.name",
      "label": "Employee Name",
      "type": "text",
      "required": true,
      "description": "Full legal name of the employee"
    }
  ],
  "elements": [
    {
      "id": "title",
      "type": "heading",
      "content": "EMPLOYEE ONBOARDING",
      "position": { "unit": "mm", "x": 40, "y": 100 },
      "style": { "fontSize": 24, "fontWeight": 700 }
    }
  ]
}
```

### Field types (MVP)
`text`, `number`, `date`, `boolean`. Schema designed for future types.

### Element types (MVP)
`heading`, `text`, `field`, `image`, `divider`. Schema supports future `table`, `checkbox`,
`signature`, `date`, `repeatedSection`, `conditionalSection` via a discriminated union — not
built in V1.

### Coordinates
Positions use an explicit `unit` (default `mm`) with `x`/`y`. Renderer converts mm → CSS.
Portable across A4 targets.

## 6. Template Field System

Fields are declared in the schema JSON (source of truth). The relational `TemplateField`
rows are a **queryable projection** for dashboards/field lists.

```json
{
  "key": "employee.joiningDate",
  "label": "Joining Date",
  "type": "date",
  "required": true,
  "description": "The employee's official first working day"
}
```

`description` is included to materially improve AI extraction accuracy.

## 7. AI Provider Abstraction

```ts
interface AIProvider {
  generateTemplate(prompt: string): Promise<TemplateSchema>;

  analyzeDocument(
    pdfText: string,
    geometry: DocumentGeometry,
    images: DocumentImage[]
  ): Promise<TemplateSchema>;

  extractDocumentData(
    context: string,
    schema: TemplateSchema
  ): Promise<ExtractionResult>;
}
```

- `OpenRouterProvider` implements the interface; model is configurable via env.
- Provider factory reads `AI_PROVIDER`. Provider selection and model selection are separated:
  `AI_PROVIDER` → provider; `OPENROUTER_MODEL` → model.
- All AI calls are server-side. API keys never reach the frontend and are never logged.

### ExtractionResult (explicit)
```ts
type ExtractionResult =
  | { status: "complete"; data: DocumentData }
  | { status: "incomplete"; data: DocumentData; missingFields: string[] };
```

### Flow
```
Context → OpenRouter → ExtractionResult → Zod → Complete?
   YES → Render
   NO  → Ask user (missing fields), never invent required info
```

### Key boundary — AI never sees layout during fill
`extractDocumentData` receives only the **field schema** (fields/types/descriptions/
required/optional) — NOT element positions. AI is never allowed to modify `templateSchema`
during document generation.

## 8. Template Creation / Import

Two creation paths, both producing validated `TemplateSchema`:
1. **Create from AI:** natural-language prompt → `generateTemplate(prompt)` → Zod validate →
   extract fields → save. The AI generates the full template including fields.
2. **Import existing PDF:** PDF → parser (page size, coordinates, text bounding boxes, fonts,
   image regions) → render pages to images → AI semantic interpretation →
   `analyzeDocument(...)` → Template JSON → Zod validate → review screen.

**Import review:** never trust AI output blindly. Show detected fields with a
`[ Review Template ]` action before saving.

## 9. Visual Editor

Layout: `Components | A4 canvas | Properties`. A4 canvas represents a printed 210mm×297mm sheet.
Actions: add / select / move / resize / edit text / typography / color / add dynamic fields /
delete / save. Autosave to draft; explicit **Publish** creates a version. (Not a Canva clone —
simple and focused.)

## 10. Document Renderer (deterministic compiler)

```
Template JSON + Document Data + rendererVersion
        ↓
    HTML/CSS (print-safe)
        ↓
    A4 Preview (browser)
        ↓
    PDF (Playwright/Chromium)
```

Same rendering logic drives preview and PDF. AI never generates the final HTML.

## 11. Pages / UX

- `/dashboard` — hero + stats + recent documents
- `/templates` — cards (fields count, generated count, Edit/Generate/Duplicate/Delete)
- `/templates/[id]/editor` — A4 visual editor
- `/templates/[id]/generate` — generation flow
- `/documents` — table (Document / Template / Created / Status / Actions)
- `/documents/[id]` — view + download PDF
- `/brand` — brand kit form
- `/settings` — workspace name

### Generation UX
Select template → natural-language context → Generate → progress states (Analyzing / Mapping /
Validating / Preparing) → validation → missing-fields inline form → A4 preview → Download PDF.

### Design language
Linear/Notion/Vercel-inspired: strong typography, whitespace, subtle borders, restrained color,
clear hierarchy. The A4 preview is the centerpiece. No chatbot aesthetics, no cartoon AI imagery.

## 12. REST / Server boundaries

V1 uses Next.js Server Actions + Route Handlers. DTOs used at boundaries; business logic lives
in `src/server/` services, not in controllers/handlers.

## 13. Security

- No API keys to frontend; no hardcoded secrets; never log secrets.
- Every AI response validated by Zod before use.
- Sanitize rendered content. AI output is untrusted input; no arbitrary HTML/JS execution.

## 14. Out of Scope (V1)

MCP, public developer API, billing/Stripe, SSO, team permissions, complex workflow/email
automation, webhooks, mobile app, analytics, multi-provider UI, advanced collaboration,
template marketplace.

## 15. Milestones

1. **M1 Foundation:** Next.js app, Prisma + Neon, single demo workspace, dashboard.
2. **M2 Template system:** Template entity, schema, fields, CRUD.
3. **M3 Visual editor:** A4 canvas, heading/text/field/image/divider, save/load.
4. **M4 AI template creation:** OpenRouter integration, NL → Template JSON, Zod validation.
5. **M5 Existing doc import:** PDF upload, text/coordinate extraction, page rendering, AI
   analysis, review screen.
6. **M6 AI document filling:** context input, schema-aware extraction, Data JSON, validation,
   missing-field handling.
7. **M7 Renderer:** HTML/CSS renderer, A4, page breaks, PDF export, preview.
8. **M8 Polish:** templates page, documents page, brand kit, generation history, error/loading/
   empty states.

### Demo template to validate the loop
**Employee Onboarding.** Fields: `employee.name`, `employee.id`, `employee.role`,
`employee.department`, `employee.joiningDate`, `manager.name`, `emergencyContact.name`,
`emergencyContact.phone`.

Test happy path + a missing-information path (system must report missing fields, never invent
`employee.id` / `manager.name` / `emergencyContact`).

## 16. Engineering Principles

1. Keep AI separate from rendering.
2. Keep templates schema-driven.
3. Keep rendering deterministic.
4. Never fabricate user data.
5. Validate every AI response.
6. Version templates (explicit publish).
7. Keep generated documents immutable + reproducible (templateVersionId + rendererVersion).
8. Keep AI providers abstracted.
9. Keep frontend/backend responsibilities clear.
10. Do not over-engineer the MVP.
11. Prefer reusable components; avoid giant files.
12. Avoid hardcoded template-specific logic.
13. Write meaningful error messages.
14. Test critical backend services and the complete generation flow.
