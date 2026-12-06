# BriefReady

**BriefReady** is a stateless Next.js 15 (App Router) + TypeScript + Tailwind CSS application powered by the Google Gemini API and a deterministic anti-hallucination verification engine. It turns messy, informal client messages (WhatsApp, email, Slack) into fact-verified, editable project briefs—**never inventing missing details** (`"To be confirmed"`), enforcing verbatim quote verification in deterministic TypeScript, and surfacing delivery risks before work starts.

---

## Key Capabilities

1. **Fact-Verified Requirement Audit (`POST /api/audit`)**
   - Separates client input into **Confirmed** (`client_quoted`), **Unclear**, and **Missing** (`to_be_confirmed`) items across 6 core dimensions (`deliverables`, `features`, `constraints`, `timeline`, `responsibilities`, `definition_of_done`) and 4 project domains (`general`, `web_dev`, `ui_ux`, `content`).
   - Enforces a deterministic **Auto-Demotion Guardrail**: any `confirmed` item whose quote cannot be verified verbatim in the client's message is automatically demoted to `unclear` (`to_be_confirmed`, `quoteSpan: null`).
2. **Interactive `/grill-me` Triage & Provenance Mode**
   - Tracks explicit provenance across `client_quoted`, `freelancer_clarified`, and `to_be_confirmed`.
3. **Multi-Turn Client Reply Reconciliation (`POST /api/reconcile`)**
   - Appends follow-up client replies (`Client Reply #N`), verifies resolution quotes strictly against the new reply message, flags any newly introduced vague terms, unblocks deliverables checklist items, and recalculates readiness.
4. **Interactive Quote Highlighting & Deterministic Scope-Readiness Score**
   - Returns exact `[start, end]` character offsets (`rawText.slice(start, end) === quote`) and computes a deterministic weighted readiness percentage (`confirmed = 1.0`, `unclear = 0.25`, `missing = 0`, excluding `dismissed` items) and `low` / `medium` / `high` risk tier.

---

## Hybrid Architecture (Gemini + Deterministic Guardrails)

```mermaid
flowchart LR
    U["Client Message + Domain"] --> API["POST /api/audit (Zod Validated)"]
    API -->|"USE_MOCK_AI=true or no key"| MOCK["mockResponses.ts"]
    API -->|"Live mode"| GEM["geminiClient.ts (gemini-3.5-flash-lite + 1-retry repair)"]
    GEM --> ZOD["Strict Zod Validation"]
    ZOD --> VER["verifier.ts (Exact/Normalized Offsets + Auto-Demotion)"]
    MOCK --> VER
    VER --> LEX["vagueLexicon.ts (15 Curated Trap Terms)"]
    LEX --> RDY["readiness.ts (Weighted % + Risk Tier)"]
    RDY --> OUT["Stateless BriefState JSON (Cache-Control: no-store)"]
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
USE_MOCK_AI=false
```

- **Mock Mode (`USE_MOCK_AI=true` or unset `GEMINI_API_KEY`):** Runs deterministically offline while still executing `verifyAuditItems`, `scanVagueTerms`, and `calculateReadiness`.
- **Live Gemini Mode (`USE_MOCK_AI=false` + `GEMINI_API_KEY` set):** Calls the Google Gemini API with structured JSON `responseSchema` and a 1-retry targeted repair pass.
- **Optional Model Override:** Set `GEMINI_MODEL` in `.env.local` to override the default (`gemini-3.5-flash-lite`).

### 3. Run Locally & Verify
```bash
npm run dev        # Start Next.js dev server at http://localhost:3000
npm run typecheck  # Run TypeScript check (tsc --noEmit)
npm test           # Run Vitest suite (tests/smoke.test.ts + tests/backend-demo.test.ts)
npm run build      # Production build check
```

---

## API Contracts

### `POST /api/audit`
- **Request:** `{ "rawText": string (1..20,000 chars), "domain": "general" | "web_dev" | "ui_ux" | "content" }`
- **Response (`200`):** `BriefState` JSON (`Cache-Control: no-store`)

### `POST /api/reconcile`
- **Request:** `{ "currentState": BriefState, "replyText": string (1..20,000 chars) }`
- **Response (`200`):** `{ "updatedState": BriefState, "reconciliationSummary": ReconciliationSummary }` (`Cache-Control: no-store`)

### Structured Error Responses (`ApiErrorResponse`)
| HTTP Status | Error Code | Trigger |
| :--- | :--- | :--- |
| `400` | `INVALID_JSON` | Malformed JSON request body |
| `400` | `INVALID_INPUT` | Empty/whitespace message or Zod schema failure |
| `400` | `INPUT_TOO_LONG` | `rawText` or `replyText` exceeds `20,000` characters |
| `422` | `AI_PARSE_ERROR` | Gemini output failed JSON/Zod validation after 1-retry repair pass |
| `503` | `AI_UNAVAILABLE` | Missing API key in live mode or upstream Gemini service error |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

---

## Backend Module Reference (For Frontend & QA Integration)

All shared types and Zod schemas live in `src/lib/schemas.ts` and `src/lib/apiContracts.ts`.

- **`src/lib/verifier.ts`**
  - `AUTO_DEMOTION_RATIONALE`: Standard rationale suffix appended when an unverified `confirmed` item is demoted.
  - `findVerifiedSpan(rawText: string, quote: string, preferredStart?: number): VerifiedSpanResult`
  - `verifyAuditItems(messages: ClientMessage[], rawItems: AuditItem[], options?: { allowedMessageIndices?: number[] }): VerificationResult`
- **`src/lib/vagueLexicon.ts`**
  - `VAGUE_LEXICON`: 15 curated subjective/unquantified trap terms (`modern`, `simple`, `clean`, `quickly`, `ASAP`, `fast`, `soon`, `user-friendly`, `professional`, `etc.`, `similar to`, `nice`, `good-looking`, `lightweight`, `tight`).
  - `scanVagueTerms(rawText: string, messageIndex: number, existingItems?: AuditItem[]): AuditItem[]`
- **`src/lib/readiness.ts`**
  - `calculateReadiness(auditItems: AuditItem[]): ReadinessScore`
- **`src/lib/geminiClient.ts`**
  - `runGeminiAudit(rawText: string, domain: ProjectDomain, clientOverride?: GeminiGenerateFn): Promise<BriefState>`
  - `runGeminiReconcile(currentState: BriefState, replyText: string, clientOverride?: GeminiGenerateFn): Promise<ReconcileResponse>`
  - `GeminiParseError`, `GeminiUnavailableError`
- **`src/lib/mockResponses.ts`**
  - `buildMockAuditState(rawText: string, domain: ProjectDomain): BriefState`
  - `buildMockReconcileResult(currentState: BriefState, replyText: string): ReconcileResponse`

---

## Team Pipeline & Branch Status

| Branch | Owner | Scope | Status |
| :--- | :--- | :--- | :--- |
| `main` | Shared / Lead | Phase 0 scaffold + merged Backend & AI Engine + `README.md` | Ready |
| `feat/backend-ai` | Nirav Neve | Deterministic verifier, vague lexicon, readiness engine, Gemini client, `/api/audit`, `/api/reconcile`, `tests/backend-demo.test.ts` | Merged to `main` |
| `feat/frontend-ui` | Khushi Kolhe | Split-pane workspace (`src/app/page.tsx`, `src/hooks/useBriefState.ts`, 9 UI components) | Pending |
| `feat/qa-content` | Sanika Shinde | Rich presets, domain templates, exporters, Vitest suites, stress-test cases, usability log | Pending |

---

## Privacy & Zero-Storage Architecture

- **Zero server-side persistence:** No database, file-system writes, or server-side session storage.
- **Zero prompt/client-text logging:** Backend routes and Gemini helpers never log `rawText`, `replyText`, or client messages to `console`.
- **No-cache headers:** All `/api/audit` and `/api/reconcile` responses include `Cache-Control: no-store`.
- **Client-only session continuity:** Session state and **Clear Session** controls live strictly in browser `localStorage`.

---

## Vercel Deployment

1. Import the GitHub repository into Vercel.
2. Add environment variables in Project Settings:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `USE_MOCK_AI` = `false`
3. Deploy from `main` and verify `POST /api/audit` and `POST /api/reconcile`.

---

## AI & Tooling Disclosure

- **LLM Provider & SDK:** Google Gemini API via official `@google/genai` SDK (`^1.0.0`).
- **Models Used:** Default `gemini-3.5-flash-lite` with automatic fallback to `gemini-3.5-flash` when `GEMINI_MODEL` is unset (overridable via `GEMINI_MODEL`; `gemini-2.5-flash` returned `404 NOT_FOUND` on the active API key and was replaced accordingly).
- **Core Frameworks & Libraries:** Next.js 15 (`^15.3.0`), React 19 (`^19.0.0`), TypeScript (`^5.8.0`), Tailwind CSS v4 (`^4.0.0`), Zod (`^3.24.2`), Vitest (`^3.0.0`), `lucide-react`.
