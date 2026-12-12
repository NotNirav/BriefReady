# Improvement 3: Interactive Client Sign-Off Links & Workspace Integrations

## 1. Feature Summary

Currently, BriefReady exports read-only `#snapshot=` URL fragments, Markdown, Email, and WhatsApp text for manual copy-pasting. Clients still reply via fragmented threads, and freelancers must manually copy confirmed deliverables into their project trackers.

**Improvement 3** upgrades BriefReady's sharing and handoff workflow in two coordinated parts:
1. **Interactive Client Sign-Off Portal (`/review/[token]`):** Generates a short-lived, tamper-evident review link where the client sees the locked brief, answers remaining `"To be confirmed"` questions directly in structured inputs, and records a timestamped scope sign-off. Those answers feed straight back into the freelancer's studio through `verifyAuditItems` and `reconcile`.
2. **Workspace Integrations (Notion, Linear, Slack):** One-click export/sync pushing the confirmed brief, blocked/ready deliverables checklist, and open client questions directly to a Notion page, Linear project/issues, or Slack channel.

---

## 2. Current Codebase Structure & Touchpoints

BriefReady currently handles stateless sharing, exporting, and security across these files:

```text
src/
├── app/
│   ├── api/
│   │   ├── audit/route.ts                # Stateless audit API
│   │   └── reconcile/route.ts            # Stateless reconciliation API
│   └── dashboard/page.tsx                # Studio workspace + #snapshot= hash reader
├── components/studio/
│   ├── ExportToolbar.tsx                 # Copy review link (#snapshot=), JSON, MD, TXT, Print
│   └── ClientQuestionsPanel.tsx          # Email / WhatsApp formatted client questions
├── hooks/useBriefState.ts                # loadImportedState(), cloneSnapshotToEditable(), history
├── lib/
│   ├── core/
│   │   ├── schemas.ts                    # BriefStateSchema, AuditItemSchema
│   │   └── apiContracts.ts               # API_ROUTES, error response contracts
│   └── utils/
│       ├── snapshot.ts                   # Base64url #snapshot= encode/decode + .briefready.json
│       └── exporters.ts                  # Pure Markdown / Email / WhatsApp formatters
├── next.config.ts                        # CSP, HSTS, X-Frame-Options, nosniff headers
└── tests/
    ├── unit/snapshot-history.test.ts
    └── security/security.test.ts
```

### Existing Touchpoints We Will Extend
- `src/lib/utils/snapshot.ts`: Already validates portable `BriefState` payloads with Zod.
- `src/components/studio/ExportToolbar.tsx`: Houses share and export menu actions.
- `src/app/dashboard/page.tsx` & `src/hooks/useBriefState.ts`: Already handle hash-based snapshot loading and cloning into local state.
- `next.config.ts`: Enforces strict `Content-Security-Policy` (`connect-src 'self'`), requiring all third-party Notion/Linear/Slack API requests to run cleanly through server-side API routes.

---

## 3. What We Are Adding & Architecture Integration

### Flow Overview

```mermaid
flowchart LR
    FR["Freelancer Studio (/dashboard)"] -->|"Create Sign-Off Link"| API1["POST /api/signoff (TTL Store + SHA-256 Digest)"]
    API1 --> URL["/review/[token] (Client Portal)"]
    URL -->|"Client answers open gaps & signs off"| API2["POST /api/signoff/[token]"]
    API2 --> VER["verifyAuditItems + Audit Provenance (client_confirmed)"]
    FR -->|"Sync Confirmed Scope"| INT["POST /api/integrations/export (Notion / Linear / Slack)"]
    INT --> EXT["Allowlisted External APIs (api.notion.com, api.linear.app, slack.com)"]
```

### New Modules to Add
1. **Sign-Off Contracts & Store**
   - `src/lib/core/signoff.ts`: Defines `SignOffStatusSchema` (`"pending" | "changes_requested" | "approved"`), `ClientAnswerSchema`, `SignOffSessionSchema`, and deterministic SHA-256 canonical brief digest helpers (detecting if a brief changed after client sign-off).
   - `src/lib/storage/signoffStore.ts`: Storage adapter interface (`createSession`, `getSession`, `submitClientResponse`) backed by a configurable ephemeral/KV store (Upstash Redis / Vercel KV via REST in production, in-memory TTL store for local dev & Vitest) with strict automatic expiry (e.g., 7-day TTL) to preserve minimal-retention privacy.
2. **Client Sign-Off API & Portal Route**
   - `src/app/api/signoff/route.ts`: `POST /api/signoff` creates a high-entropy unguessable review token (`crypto.randomBytes(24).toString("base64url")`) and returns `{ token, reviewUrl, expiresAt }`.
   - `src/app/api/signoff/[token]/route.ts`: `GET` fetches sanitized review payload (omitting private `freelancerNote` fields); `POST` validates client answers & sign-off confirmation with Zod, updates session digest, and returns confirmation receipt.
   - `src/app/review/[token]/page.tsx`: Clean client-facing portal displaying the Brief Summary, Deliverables Checklist, inline answer boxes for remaining `"To be confirmed"` questions, and a timestamped **Approve & Sign Off Scope** action.
3. **Workspace Connectors (Notion, Linear, Slack)**
   - `src/lib/integrations/notion.ts`: Maps `BriefState` into Notion Page + Checklist To-Do blocks via Notion REST API.
   - `src/lib/integrations/linear.ts`: Maps ready vs. blocked `ChecklistItem[]` into Linear GraphQL issues (setting blocked items with `[Blocked: To be confirmed]` labels).
   - `src/lib/integrations/slack.ts`: Formats Block Kit summary + open client questions for Slack webhook / `chat.postMessage`.
   - `src/app/api/integrations/export/route.ts`: Server-side export endpoint validating connector credentials/targets, enforcing strict outbound host allowlists (`api.notion.com`, `api.linear.app`, `hooks.slack.com` / `slack.com`), returning structured `ApiErrorResponse` codes, and never logging API tokens or client messages.
   - `src/components/studio/IntegrationsModal.tsx`: Clean modal for selecting target workspace (Notion / Linear / Slack), previewing the exact payload before send, and displaying created page/issue/message links.

### Existing Files to Update
- **`src/lib/core/schemas.ts` & `src/lib/core/apiContracts.ts`**:
  - Add optional `signOff` metadata (`token`, `status`, `approvedBy`, `approvedAt`, `briefDigest`) to `BriefStateSchema` and export new route constants (`API_ROUTES.SIGNOFF`, `API_ROUTES.INTEGRATIONS_EXPORT`).
- **`src/components/studio/ExportToolbar.tsx`**:
  - Add **Create interactive sign-off link** and **Sync to Notion / Linear / Slack** menu actions alongside existing `#snapshot=` and file exports.
- **`src/app/dashboard/page.tsx` & `src/hooks/useBriefState.ts`**:
  - Add **Check client sign-off status / Import client answers** polling/refresh button when a sign-off token is attached, merging client-submitted answers cleanly as verified `client_quoted` entries and displaying an **Approved Scope Seal** badge.

---

## 4. Rough Implementation Map

1. **Phase 1 — Sign-Off Contracts, Digest & TTL Store (`src/lib/core/`, `src/lib/storage/`)**
   - Implement `signoff.ts` (Zod schemas + SHA-256 brief digest) and `signoffStore.ts` (ephemeral KV/in-memory TTL adapter).
   - Add optional `signOff` field on `BriefStateSchema` in `schemas.ts`.
2. **Phase 2 — Client Portal API & `/review/[token]` UI (`src/app/api/signoff/`, `src/app/review/`, `src/components/studio/`)**
   - Implement `POST /api/signoff` and `GET`/`POST /api/signoff/[token]` ensuring `freelancerNote` is stripped from client responses.
   - Build `/review/[token]/page.tsx` and wire **Create interactive sign-off link** + **Sync client answers** into `ExportToolbar.tsx`, `useBriefState.ts`, and `dashboard/page.tsx`.
3. **Phase 3 — Notion, Linear & Slack Connectors (`src/lib/integrations/`, `src/app/api/integrations/`)**
   - Build pure payload mappers and API clients in `notion.ts`, `linear.ts`, and `slack.ts` (with deterministic dry-run/mock mode for testing).
   - Add `POST /api/integrations/export` and `IntegrationsModal.tsx` with payload preview before sending.
4. **Phase 4 — Automated Tests & Security Checks (`tests/`)**
   - Add `tests/unit/signoff.test.ts`: token generation entropy, SHA-256 digest verification, tamper detection, and TTL expiration.
   - Add `tests/integration/integrations.test.ts`: mocked Notion/Linear/Slack payload generation, SSRF host allowlist enforcement, and client answer reconciliation round-trip.
   - Extend `tests/security/security.test.ts`: verify unauthenticated token brute-force/invalid-token handling (`404`), `freelancerNote` redaction in `GET /api/signoff/[token]`, and zero token logging.

---

## 5. Security & Privacy Guardrails

- **SSRF & Host Allowlisting:** `POST /api/integrations/export` validates Slack webhook URLs strictly against `https://hooks.slack.com/` and pins Notion/Linear requests to fixed official HTTPS origins.
- **No Credential Persistence or Logging:** User-supplied integration tokens are used strictly in-memory for the single export request (or server env vars for team workspaces) and never stored in `localStorage` or logged.
- **Data Minimization on Client Portals:** Private freelancer notes (`freelancerNote`) and internal risk rationales can be redacted from `/review/[token]` responses, exposing only the client brief, checklist, and open questions.
- **Digest Integrity:** Any post-approval edit to `BriefSummary` or `AuditItems` invalidates the SHA-256 `briefDigest`, visibly clearing the **Approved Scope Seal** until re-approved.
