<div align="center">

# BriefReady

**Turn messy WhatsApp, Slack, and email client chats into fact-verified, editable project briefs in seconds. Zero invented specs.**

[![Live on Vercel](https://img.shields.io/badge/Live%20Demo-Vercel-14151a?style=for-the-badge&logo=vercel)](https://brief-ready-three-mocha.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-2563eb?style=for-the-badge&logo=nextdotjs)](https://nextjs.org/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-3.5%20Flash-16a34a?style=for-the-badge&logo=google)](https://ai.google.dev/)
[![Zero Storage](https://img.shields.io/badge/Privacy-Zero%20DB%20Required-b45309?style=for-the-badge)](#security-and-zero-storage-privacy)

**[Open Live App](https://brief-ready-three-mocha.vercel.app)** · **[Launch Studio Workspace](https://brief-ready-three-mocha.vercel.app/dashboard)** · **[1-Click Contradiction Demo](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web)** · **[`llms.txt`](https://brief-ready-three-mocha.vercel.app/llms.txt)**

</div>

---

## Live Links (Try Immediately, No Sign-In Required)

| Experience | Direct URL | What It Shows |
| :--- | :--- | :--- |
| **Landing & Intake** | [brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app) | Product overview, live interactive feature preview, preset deck, and message composer |
| **Bento Studio Workspace** | [/dashboard](https://brief-ready-three-mocha.vercel.app/dashboard) | Full split-pane workspace with locked source thread, audit cards, sign-off portal, and workspace sync |
| **Bakery WhatsApp Audit** | [/dashboard?preset=whatsapp-web-dev](https://brief-ready-three-mocha.vercel.app/dashboard?preset=whatsapp-web-dev) | Catches 8 vague traps (`modern`, `ASAP`, `clean`, `simple`, `similar to`, `etc.`, `lightweight`, `fast`) |
| **SaaS UI/UX Email Audit** | [/dashboard?preset=saas-ui-ux-email](https://brief-ready-three-mocha.vercel.app/dashboard?preset=saas-ui-ux-email) | Surfaces missing breakpoints, user roles, design handoff format, and board demo deadline |
| **Contradiction & Hinglish Stress Demo** | [/dashboard?preset=contradictory-hinglish-web](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web) | Detects conflicting dates (`next Friday` vs. `28 June`), tight budget vs. Stripe e-commerce tension, and Hinglish phrasing |
| **Agent-Readable Spec** | [/llms.txt](https://brief-ready-three-mocha.vercel.app/llms.txt) | Clean Markdown specification for LLMs and developer tools |

---

## Why BriefReady? (Before vs. After)

Freelancers lose hours and margin when vague client messages turn into silent assumptions. Standard AI summarizers make this worse by guessing missing tech stacks, deadlines, or deliverables. **BriefReady** pairs Gemini with a deterministic TypeScript verification layer so nothing enters a brief without proof.

| What the Client Sends | Typical AI Summarizer | BriefReady |
| :--- | :--- | :--- |
| *"Need a modern bakery site ASAP, similar to Blue Bottle, online ordering etc."* | Invents React/Next.js stack, 5 pages, and a 2-week timeline | Marks unstated specs **`To be confirmed`** and flags 8 vague traps |
| *"Launch next Friday, wait actually 28 June... budget is tight"* | Picks one date silently and ignores the cost tension | Flags **`Conflicting Dates`** and **`Tight Budget vs. Complex Scope`** with dual quote jumps |
| *"We need 4 pages, Stripe pickup checkout, launch June 20"* (Follow-up reply) | Rewrites everything from scratch | Verifies new quotes against `Client Reply #1`, unblocks checklist tasks, and raises Readiness % live |

---

## Key Features

### 1. Zero-Hallucination Verbatim Quote Engine & Auto-Demotion
- Every `Confirmed` requirement must pass deterministic substring and normalized-offset verification (`src/lib/core/verifier.ts`), proving `rawText.slice(start, end) === quote`.
- **Auto-Demotion Guardrail:** If the LLM ever cites a quote that does not exist verbatim in the client's message, deterministic TypeScript automatically demotes it from `Confirmed` to `Unclear` (`To be confirmed`, `quoteSpan: null`).

### 2. 15-Term Deterministic Vague-Trap Scanner & Interactive Spotlight
- Guaranteed detection across 15 high-risk subjective terms (`modern`, `simple`, `clean`, `quickly`, `ASAP`, `fast`, `soon`, `user-friendly`, `professional`, `etc.`, `similar to`, `nice`, `good-looking`, `lightweight`, `tight`) in `src/lib/core/vagueLexicon.ts`.
- Click any highlighted trap pill in the **Vague Traps Spotlight** or any Audit card to jump straight to its exact `[start, end]` span inside the locked **Client Messages** panel.

### 3. Automatic Contradiction & Scope-Tension Detector
- Deterministic cross-message analyzer (`src/lib/core/contradictions.ts`) catches competing calendar deadlines, tight-budget vs. complex-feature mismatches, rush timelines vs. multi-part deliverables, and cross-message quantity or pricing reversals.
- Displays clickable dual quote pills (`Initial Request: "next Friday"` vs. `Initial Request: "28 June"`) in `ContradictionsBanner`.

### 4. Interactive `/grill-me` Triage & Explicit Provenance Mode
- One-click **Start Grill Mode** launches a keyboard-accessible (`Tab`, `Enter`, `Esc`) 60-second interview sorted from **High** to **Low** delivery risk.
- Every brief section and audit item carries an explicit provenance badge (`Client-quoted`, `Freelancer-clarified`, or `To be confirmed`).

### 5. Interactive Client Sign-Off Portal (`/review/[token]`) & SHA-256 Scope Seal
- Click **Send for sign-off** in the studio to create a client-safe `/review/[token]` portal link (with optional Upstash Redis / Vercel KV TTL persistence plus a portable `#payload=` fallback).
- Private `freelancerNote` fields are stripped automatically before sharing.
- Clients can answer remaining `"To be confirmed"` questions directly in the portal and click **Approve & Sign Off Scope**, generating a verifiable SHA-256 scope digest and a portable `#signoff-receipt=` link or `.json` receipt that merges answers cleanly back into your studio.
- Any post-approval edit to the brief automatically flags **`Edited since sign-off`** until re-approved.

### 6. One-Click Sync to Notion, Linear & Slack
- Click **Sync** in the studio header (or open via **Export brief**) to export confirmed briefs, ready vs. blocked deliverables checklists, and open client questions straight to **Notion** pages, **Linear** issues, or **Slack** Block Kit webhooks (`POST /api/integrations/export`).
- Includes a **Preview Dry-Run Payload** mode that generates and inspects exact Notion, Linear, and Slack API payloads with zero credentials required, plus strict HTTPS host allowlisting (`hooks.slack.com/services/...`) and zero token logging.

### 7. Multi-Turn Reconciliation, Multi-Brief Local History & Undo/Redo
- Paste follow-up replies (`POST /api/reconcile`) to verify new quotes strictly against `Client Reply #N`, unblock checklist tasks, and update Scope Readiness % live.
- Automatically stores up to 10 recent client briefs in browser `localStorage` (`briefready_history_v1`) with 30-step `Ctrl+Z` / `Ctrl+Shift+Z` studio undo/redo, `#snapshot=` read-only links, `.briefready.json` backups, Markdown/TXT, Email/WhatsApp exports, and Print/PDF.

---

## Voice notes, screenshots and PDF intake

Choose **Record voice note** on the landing page, dashboard or expanded reply form. Allow microphone access over HTTPS or localhost. Press **Stop** or record for up to two minutes. Review the audio locally, then choose **Use recording** to send it for transcription or **Discard** to start over.

Use **Attach file** or drag and drop for PNG, JPEG, WebP and PDF files. Each message supports one recording or file up to 4,000,000 bytes and optional typed text.

Review the extracted text and warnings before submitting. Click an audit quote to jump to its transcript timestamp, PDF page or screenshot excerpt. Verification checks the quote against the extraction. Gemini can misread the original, so check important details against the file. Visual observations are displayed separately and cannot serve as quotes.

- `POST /api/ingest` takes one multipart `file`, checks the MIME type and signature, and returns `rawText`, `mediaKind`, `mediaAnchors`, `mediaMetadata` and `warnings`. Send the text and optional `mediaMetadata` to `/api/audit` or use the text as `replyText` with `/api/reconcile`. The combined message limit is 20,000 characters.
- Live extraction sends the file to Gemini. BriefReady handles the bytes in memory. Browser history and snapshots can include the filename, text, observations, warnings and locations. They exclude the original file.
- With `USE_MOCK_AI=true` or no API key, extraction returns labeled sample content for the file type. Set `USE_MOCK_AI=false` and configure `GEMINI_API_KEY` for real transcription and OCR.

## 60-Second Live Demo Walkthrough

Run this directly on **[brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)** (or run `npm run demo https://brief-ready-three-mocha.vercel.app` from your terminal):

1. Open **[Contradiction & Hinglish Stress Demo](https://brief-ready-three-mocha.vercel.app/dashboard?preset=contradictory-hinglish-web)** and click the conflict pills in the red **Scope Contradictions & Tensions** banner to jump to exact quotes inside the locked message thread.
2. Click **Start Grill Mode** to resolve 1 or 2 gaps with quick options, or click **Reconcile sample reply** in the spotlight card to watch **Client Reply #1** verify new quotes and raise Scope Readiness live.
3. Click **Send for sign-off -> Create sign-off link -> Open client portal**, answer an open question as the client, submit **Approve & Sign Off Scope**, then sync the signed receipt back into the studio to see the green **Approved** SHA-256 seal.
4. Click **Sync** in the studio header to preview live dry-run payloads for **Notion**, **Linear**, and **Slack**.

---

## Hybrid Architecture (Gemini + Deterministic Guardrails)

```mermaid
flowchart LR
    F["Voice note, screenshot or PDF"] --> ING["POST /api/ingest"]
    ING -->|"Extracted text + locations"| U
    U["Client Message + Domain"] --> API["POST /api/audit (Zod + 100 KB Cap)"]
    API -->|"Live Gemini Mode"| GEM["geminiClient.ts (gemini-3.5-flash-lite + 1-retry repair)"]
    API -->|"Deterministic Offline Mode"| MOCK["mockResponses.ts"]
    GEM --> ZOD["Strict Zod Validation"]
    ZOD --> VER["verifier.ts (Exact/Normalized Offsets + Auto-Demotion)"]
    MOCK --> VER
    VER --> LEX["vagueLexicon.ts (15 Trap Terms)"]
    LEX --> CON["contradictions.ts (Dates, Budget/Urgency, Reversals)"]
    CON --> RDY["readiness.ts (Weighted % + Risk Tier)"]
    RDY --> OUT["Studio (/dashboard) -> Sign-Off Portal (/review/[token]) & Notion/Linear/Slack"]
```

---

## Security & Zero-Storage Privacy

- **Zero Client-Text Logging:** Verified via static scan (`0` `console.*` calls across `src/`) and canary privacy tests.
- **Minimal Ephemeral Retention:** Core audits/reconciliations are 100% stateless; optional `/review/[token]` sign-off sessions enforce automatic 7-day TTL expiry, strip private `freelancerNote` fields, and verify canonical SHA-256 scope digests.
- **Hardened HTTP & API Boundaries:** `next.config.ts` enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. All API routes enforce pre-parse byte limits (`100 KB` / `400 KB` -> HTTP `413`), return `Cache-Control: no-store`, allowlist outbound integration hosts against SSRF, and never persist or log user tokens.

---

## Repository Structure

```text
BriefReady/
├── demos/                              # Judge demo guide, curated scenarios & automated CLI runner
│   ├── README.md
│   ├── demo-scenarios.json
│   └── run-demo.mjs
├── docs/                               # Architecture plan, Round 2 & Round 3 improvement specs, stress corpus
│   ├── implementation-plan.md
│   ├── improvement-1.md                # Multimodal Voice Note, Screenshot & PDF Ingestion spec
│   ├── improvement-2.md                # Scope-to-Estimate & Diffed Change-Order spec
│   ├── improvement-3.md                # Client Sign-Off Portal & Workspace Integrations spec
│   ├── round2-submission.md
│   ├── stress-test-cases.json
│   └── usability-testing.md
├── public/
│   ├── llms.txt                        # Served at /llms.txt
│   └── visuals/                        # Custom 3D hero & floating landing visuals
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── audit/route.ts          # POST /api/audit (stateless, Zod + byte-capped)
│   │   │   ├── reconcile/route.ts      # POST /api/reconcile (stateless, Zod + byte-capped)
│   │   │   ├── signoff/                # POST /api/signoff & GET/POST /api/signoff/[token]
│   │   │   └── integrations/export/    # GET/POST /api/integrations/export (Notion, Linear, Slack)
│   │   ├── dashboard/page.tsx          # Split-pane Bento Studio workspace
│   │   ├── review/[token]/page.tsx     # Interactive Client Sign-Off Portal
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx                    # Landing page
│   ├── components/
│   │   ├── landing/                    # LandingPage, BrandMark
│   │   ├── studio/                     # Split-pane panels, SignOffModal, IntegrationsModal, GrillMode, Exports
│   │   └── ui/                         # StatusBadges, ProvenanceBadge, RiskBadge
│   ├── hooks/
│   │   └── useBriefState.ts            # Session, history, undo/redo, sign-off digest tracking
│   └── lib/
│       ├── core/                       # schemas, apiContracts, verifier, vagueLexicon, contradictions, readiness, signoff
│       ├── ai/                         # geminiClient (with 1-retry repair pass), mockResponses
│       ├── data/                       # domainTemplates, samplePresets
│       ├── integrations/               # notion, linear, slack mappers & HTTPS clients
│       ├── storage/                    # signoffStore (Upstash/KV REST + TTL in-memory fallback)
│       └── utils/                      # exporters, snapshot (#snapshot= & JSON), pendingAudit
├── tests/
│   ├── unit/                           # verifier, vagueLexicon, contradictions, readiness, exporters, snapshot, signoff
│   ├── integration/                    # smoke, backend-demo, frontend-demo, integrations
│   └── security/                       # security headers/HTTP 413/SSRF/static scan, 7-case stress-corpus
├── eslint.config.mjs
├── llms.txt
├── next.config.ts
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

---

## Local Development & Verification

BriefReady is live on Vercel at **[https://brief-ready-three-mocha.vercel.app](https://brief-ready-three-mocha.vercel.app)**. To run locally:

```bash
npm install
cp .env.example .env.local   # Set GEMINI_API_KEY (or USE_MOCK_AI=true for offline deterministic mode)
npm run dev                  # http://localhost:3000
```

Verification & demo commands:

```bash
npm run typecheck            # TypeScript strict check (tsc --noEmit)
npm run lint                 # ESLint flat config (0 errors, 0 warnings)
npm test                     # Full Vitest suite
npm run build                # Production Next.js build
node demos/run-demo.mjs https://brief-ready-three-mocha.vercel.app
```

---

## Coming Next

1. **Scope-to-Estimate Breakdown & Diffed Change-Order Generator** ([`docs/improvement-2.md`](docs/improvement-2.md)): Turn confirmed deliverables into milestone effort/cost ranges (`Freelancer-estimated`) and auto-generate Change Order addenda whenever client replies alter locked scope.

---

## Team & Tech Disclosure

- **Built By:** Nirav Neve (Backend, Verification & Sign-Off/Integration Architecture), Khushi Kolhe (UI & Interactive Studio), Sanika Shinde (Domain Intelligence, Exporters & Automated QA)
- **AI & Models:** Google Gemini API (`@google/genai` SDK, `gemini-3.5-flash-lite` default with `gemini-3.5-flash` fallback and 1-retry repair pass)
- **Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Zod, Vitest, Lucide React
