# AutoDoc — Architecture

## Overview

AutoDoc is an AI-powered SaaS for creating, managing, filling, and generating professional
documents. V1 is a full-stack Next.js application that proves the complete document-generation
loop: workspace → template → AI → validate → render → preview → PDF.

## Stack

| Layer      | Technology                                          |
|------------|-----------------------------------------------------|
| Frontend   | Next.js 15 (App Router), React, TypeScript, Tailwind|
| Backend    | Next.js Server Actions / Route Handlers             |
| Database   | Neon PostgreSQL via Prisma ORM                      |
| AI         | OpenRouter (configurable model) via `AIProvider`    |
| Storage    | Vercel Blob                                         |
| PDF        | Playwright/Chromium (HTML/CSS → PDF)                |
| Deploy     | Vercel                                              |

## Core Architectural Principle

**AI does not control document layout during document generation.**

- AI produces **structured data** (Template JSON, Data JSON).
- The **template** controls layout.
- The **renderer** controls final output.

This separation is mandatory and protected at the AI boundary: `extractDocumentData`
receives only the field schema — never element positions — and can never modify
`templateSchema` during filling.

## Data Flow

```
                    WORKSPACE
                        ↓
                  BRAND SYSTEM
                        ↓
                TEMPLATE CREATION
                  ↙           ↘
         Upload Document     AI Prompt
              ↓                ↓
        AI Analysis           AI
              ↘                ↙
             TEMPLATE JSON
                  ↓
           VISUAL EDITOR
                  ↓
          SAVED TEMPLATE (draft)
                  ↓
          PUBLISH → TEMPLATE VERSION
                  ↓
        USER PROVIDES CONTEXT
                  ↓
                 AI (field schema only)
                  ↓
             DATA JSON
                  ↓
             VALIDATION
                  ↓
       RENDERER (Template + Data + rendererVersion)
                  ↓
            A4 PREVIEW
                  ↓
               PDF
```

## Domain Model

```
Template (logical)
   └── draft schema (autosave) ──Publish──> TemplateVersion (immutable layout snapshot)
        ├── templateSchema (canonical layout definition, Json, Zod-validated)
        └── extractFields → TemplateField (queryable projection)
Document
   ├── templateVersionId (immutable reference)
   ├── data (immutable data snapshot, Json, Zod-validated)
   └── rendererVersion (reproducibility)
```

**Conceptual equation:** `Template + Data + Renderer Version = Document`

## AI Provider Abstraction

```
AIProvider
   └── OpenRouterProvider
        └── configurable model
```

Provider selection (`AI_PROVIDER`) and model selection (`OPENROUTER_MODEL`) are separate.

```ts
interface AIProvider {
  generateTemplate(prompt: string): Promise<TemplateSchema>;
  analyzeDocument(pdfText, geometry, images): Promise<TemplateSchema>;
  extractDocumentData(context: string, schema: TemplateSchema): Promise<ExtractionResult>;
}
```

`ExtractionResult` is explicit:
```ts
type ExtractionResult =
  | { status: "complete"; data: DocumentData }
  | { status: "incomplete"; data: DocumentData; missingFields: string[] };
```

## Renderer

Deterministic compiler. Template JSON + Document Data + rendererVersion → print-safe
HTML/CSS → A4 preview → PDF via Playwright/Chromium. Preview and PDF share rendering logic.
AI never generates the final HTML.

## Security

- No API keys to frontend; no hardcoded secrets; never log secrets.
- Every AI response validated by Zod before use.
- Sanitize rendered content; AI output is untrusted input.

## Boundaries / Conventions

- Business logic lives in `src/server/` services, not in handlers/controllers.
- Shared template schema types + validation live in `src/domain/`.
- Single Next.js app, domain-organized. See repo layout in the design spec.
