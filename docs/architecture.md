# AutoDoc — V1 Architecture (Document Intelligence Prototype)

## Overview

AutoDoc V1 is a focused prototype that validates one hypothesis:

> **Can an LLM reliably create a structured document, make targeted edits from
> natural-language instructions, preserve everything not asked to change, and render the
> result as a professional A4 document/PDF?**

V1 is deliberately small, local, fast to iterate on, and easy to deploy. It has **no
database, no auth, no workspaces, no brand system, no billing.** Persistence is
localStorage. The only external service is OpenRouter.

## Core Loop

```
User Prompt
    ↓
OpenRouter
    ↓
Document JSON
    ↓
Zod Validation
    ↓
A4 Renderer
    ↓
Preview
    ↓
User asks for modification
    ↓
OpenRouter
    ↓
Updated Document JSON
    ↓
Zod Validation
    ↓
A4 Renderer
    ↓
PDF
```

## The Single Architectural Principle

> **AI generates and modifies structured JSON. AI does NOT generate the final HTML/CSS and
> does NOT directly control rendering.**

```
             AI
              ↓
       Structured JSON
              ↓
          Zod Schema
              ↓
      Canonical Document
              ↓
      Deterministic Renderer
              ↓
          HTML + CSS
              ↓
       ┌──────┴──────┐
       ↓             ↓
    Browser        Playwright
    Preview           ↓
       │             PDF
       └─────────────┘
```

**Document JSON is the source of truth** — not HTML, not React components. The renderer is
deterministic: given the same valid Document JSON, it produces the same document.

## Stack

| Layer      | Technology                                          |
|------------|-----------------------------------------------------|
| Frontend   | Next.js 15 (App Router), React, TypeScript, Tailwind|
| Validation | Zod                                                  |
| AI         | OpenRouter (configurable model) via `AIProvider`    |
| PDF        | Playwright/Chromium (HTML/CSS → PDF)                |
| Persistence| localStorage (no database)                          |
| Deploy     | Vercel (env: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`) |

## Project Structure

```
autodoc/
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   └── api/
│   │       ├── ai/       # generate / edit route handlers
│   │       └── pdf/      # PDF route handler
│   ├── components/
│   │   ├── editor/
│   │   ├── document/
│   │   └── ui/
│   ├── domain/
│   │   ├── template-schema.ts   # DocumentSchema Zod + types
│   │   └── validation.ts        # JSON parse + validate helpers
│   ├── server/
│   │   ├── ai/
│   │   │   ├── provider.ts      # AIProvider interface
│   │   │   └── openrouter.ts    # OpenRouterProvider
│   │   └── renderer/
│   │       ├── renderer.ts      # Document JSON → HTML/CSS
│   │       └── pdf.ts           # Playwright → PDF
│   └── lib/
├── public/
├── docs/architecture.md
└── package.json
```

## Document Schema (JSON source of truth)

- Canonical document is `DocumentSchema` (Zod-validated), independent of React/DB.
- A4, physical units (`mm`), deterministic rendering.
- Element types: `heading`, `text`, `field`, `image`, `divider` (discriminated union,
  extensible for tables/signatures/etc. later).

## AI Provider

```ts
interface AIProvider {
  generateDocument(prompt: string): Promise<DocumentSchema>;
  editDocument(document: DocumentSchema, instruction: string): Promise<DocumentSchema>;
}
```

`OpenRouterProvider` implements it. Model configurable via `OPENROUTER_MODEL` so multiple
models can be tested without changing the application. API key stays server-side, never
logged, never in the client bundle.

## Editing Rules (enforced via prompt + validation)

AI must: modify only what is requested; preserve all unrelated content, element IDs,
positions, typography, page config, and field keys; never invent facts; never remove content
unless asked; never change structure unnecessarily. **If an edit fails Zod validation, the
previous valid document is preserved.**

## Renderer & PDF

`renderer.ts` converts Document JSON → print-safe HTML/CSS (A4, `@page` margins). `pdf.ts`
wraps Playwright/Chromium. Preview and PDF share the same rendering logic. AI never produces
HTML.

## Security

- OpenRouter key server-side only; never in client bundles; never logged.
- Every AI response parsed and Zod-validated; AI output treated as untrusted.
- Sanitize rendered content; no arbitrary scripts from generated documents.
- Preserve the last valid document if AI output is invalid.

## Out of Scope (V1)

Neon/Prisma/PostgreSQL, auth, user accounts, workspaces, brand management, Vercel Blob,
billing, MCP, public API, template marketplace, team permissions, collaboration, email
automation, webhooks, analytics, admin dashboard, TemplateVersion/TemplateField, complex PDF
import, enterprise features.

## Definition of Done

The loop below works end-to-end; the most important criterion is that AutoDoc **reliably
maintains a structured document across repeated AI edits without corrupting it or changing
things the user didn't ask to change.**
