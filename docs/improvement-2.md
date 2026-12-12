# Improvement 2: Scope-to-Estimate Breakdown & Diffed Change-Order Generator

## 1. Feature Summary

After clarifying client gaps, freelancers still face two expensive manual steps: converting confirmed requirements into milestone effort/cost ranges, and proving when follow-up client messages expand the original scope.

**Improvement 2** adds a deterministic **Scope-to-Estimate Engine** and a **Diffed Change-Order Generator**. Confirmed deliverables and complexity signals map into transparent milestone hour and cost ranges clearly tagged with `freelancer_estimated` provenance (kept strictly separate from `client_quoted` facts). Freelancers can lock a baseline brief, and whenever a follow-up client reply in `/api/reconcile` adds features or shifts quantities, budgets, or deadlines, BriefReady computes a structured **Scope Diff** and generates a ready-to-send **Change Order Addendum** (Email, Markdown, Print/PDF).

---

## 2. Current Codebase Structure & Touchpoints

BriefReady currently manages requirements, contradictions, readiness, and exports across these modules:

```text
src/
├── app/
│   ├── api/reconcile/route.ts            # Multi-turn reply reconciliation endpoint
│   └── dashboard/page.tsx                # 4-tab studio (Audit, Draft brief, Checklist, Questions)
├── components/
│   ├── studio/
│   │   ├── DeliverablesChecklist.tsx     # Ready vs. Blocked checklist items
│   │   ├── DraftBriefEditor.tsx          # 6-section editable brief with provenance badges
│   │   ├── ExportToolbar.tsx             # Copy/Download MD, TXT, JSON, #snapshot=, Print/PDF
│   │   └── ReplyReconcileBar.tsx         # Triggers POST /api/reconcile
│   └── ui/StatusBadges.tsx               # ProvenanceBadge (client_quoted, freelancer_clarified, to_be_confirmed)
├── hooks/useBriefState.ts                # Studio state, 30-step undo/redo, localStorage history
├── lib/
│   ├── core/
│   │   ├── schemas.ts                    # ProvenanceSchema, ChecklistItemSchema, BriefStateSchema
│   │   ├── contradictions.ts             # Already detects cross-message quantity & price changes
│   │   └── readiness.ts                  # Weighted % + risk tier calculation
│   ├── data/domainTemplates.ts           # Domain expectations for general, web_dev, ui_ux, content
│   └── utils/exporters.ts                # Email, WhatsApp, Markdown, Plain Text formatters
└── tests/
    ├── unit/readiness.test.ts
    ├── unit/contradictions.test.ts
    └── unit/exporters.test.ts
```

### Existing Touchpoints We Will Extend
- `src/lib/core/schemas.ts`: `ProvenanceSchema` currently allows `client_quoted | freelancer_clarified | to_be_confirmed`.
- `src/lib/core/contradictions.ts`: Already detects cross-message reversals (e.g., `4 pages` -> `8 pages`), providing strong signals for scope-change diffs.
- `src/hooks/useBriefState.ts`: Already records undo/redo history and reconciles updated `BriefState` objects.
- `src/app/dashboard/page.tsx` & `src/lib/utils/exporters.ts`: Control workspace tabs and client-facing document exports.

---

## 3. What We Are Adding & Architecture Integration

### Flow Overview

```mermaid
flowchart LR
    CONF["Confirmed Audit Items + Domain"] --> EST["estimator.ts (Deterministic Hour/Cost Ranges)"]
    EST --> TAB["EstimatePanel.tsx (Editable Rate & Milestones, Lock Baseline)"]
    TAB --> BASE["baselineSnapshot stored on BriefState"]
    BASE --> REC["Follow-up Client Reply (POST /api/reconcile)"]
    REC --> DIFF["scopeDiff.ts (Compares Baseline vs. Reconciled State)"]
    DIFF -->|"Net-new scope or changed date/qty"| CO["ChangeOrderModal.tsx + Change Order Exporters"]
    CO --> EXP["Copy Change-Order Email / Download Markdown / Print PDF"]
```

### New Modules to Add
1. **`src/lib/core/estimator.ts`**
   - Pure deterministic estimator taking `(auditItems, checklist, domain, estimateConfig)`:
     - Maps confirmed deliverables/features and domain complexity keywords (e.g., Stripe checkout, auth, Figma component library, multi-email sequence) to suggested baseline hour ranges (`minHours`, `maxHours`).
     - Multiplies hours by the freelancer's configurable `hourlyRate` and `currency` (defaults configurable in UI, e.g., `$50/hr USD`, never fabricated as a client quote).
     - Marks every row with `provenance: "freelancer_estimated"` and clearly separates unestimated `"To be confirmed"` open items so clients and freelancers see what is excluded until gaps close.
2. **`src/lib/core/scopeDiff.ts`**
   - Pure diff engine comparing a locked `BaselineSnapshot` against the current `BriefState`:
     - **Added Scope:** New `confirmed` or `unclear` items introduced in later messages (`messageIndex > baseline.maxMessageIndex`).
     - **Modified Quantities / Constraints / Dates:** Cross-message changes detected via `detectContradictions()` or updated brief sections.
     - **Impact Calculation:** Computes delta hours (`+minHours..+maxHours`), delta cost range, and timeline shift summary into a typed `ChangeOrderDraft`.
3. **`src/components/studio/EstimatePanel.tsx`**
   - New 5th studio tab (**Estimates**) displaying:
     - Rate & currency controls (`hourlyRate`, `currency`, contingency buffer %).
     - Editable milestone estimate table showing `Freelancer-estimated` badges and excluded `To be confirmed` scope alerts.
     - Prominent **Lock Baseline** button (captures current confirmed scope & estimate totals before client changes arrive).
4. **`src/components/studio/ChangeOrderModal.tsx`**
   - Automatically surfaces a notification banner when post-baseline reconciliation triggers a non-empty `ScopeDiff`.
   - Displays side-by-side **Locked Baseline vs. New Client Request** with verbatim quotes from `Client Reply #N`, cost/hour delta, and 1-click **Copy Change-Order Email** / **Download Markdown Addendum**.

### Existing Files to Update
- **`src/lib/core/schemas.ts`**:
  - Extend `ProvenanceSchema` with `"freelancer_estimated"`.
  - Add optional `estimateConfig`, `estimateItems`, `baselineSnapshot`, and `changeOrders` fields to `BriefStateSchema` (all optional with safe defaults so existing sessions and `#snapshot=` URLs remain valid).
- **`src/components/ui/StatusBadges.tsx`**:
  - Add distinct visual styling and icon (`Calculator`) for `Freelancer-estimated` in `ProvenanceBadge`.
- **`src/hooks/useBriefState.ts`**:
  - Add actions: `updateEstimateConfig`, `updateEstimateItem`, `lockBaseline`, `dismissChangeOrder`, plus automatic `computeScopeDiff` check after `reconcileReply`.
- **`src/lib/utils/exporters.ts`**:
  - Add `formatChangeOrderEmail(state, changeOrder)` and `formatChangeOrderMarkdown(state, changeOrder)`.
- **`src/app/dashboard/page.tsx`**:
  - Add the **Estimates** tab, print-view estimate/change-order sections, and trigger banner for `ChangeOrderModal`.

---

## 4. Rough Implementation Map

1. **Phase 1 — Schemas & Deterministic Estimator (`src/lib/core/`)**
   - Extend `schemas.ts` with `"freelancer_estimated"` provenance and optional estimate/baseline schemas.
   - Implement `estimator.ts` with domain-weighted hour heuristics and zero-fabrication exclusions for open `"To be confirmed"` items.
   - Implement `scopeDiff.ts` comparing `baselineSnapshot` vs. updated `BriefState` and linking verbatim quotes from follow-up replies.
2. **Phase 2 — State Hook & Change-Order Exporters (`src/hooks/`, `src/lib/utils/`)**
   - Add estimate mutations, `lockBaseline()`, and automatic diff detection inside `useBriefState.ts` (integrated with undo/redo stacks).
   - Add `formatChangeOrderEmail` and `formatChangeOrderMarkdown` to `exporters.ts`.
3. **Phase 3 — Studio Estimates Tab & Change-Order UI (`src/components/`)**
   - Update `StatusBadges.tsx` for `Freelancer-estimated`.
   - Build `EstimatePanel.tsx` and `ChangeOrderModal.tsx` and integrate into `dashboard/page.tsx` (including `@media print` view).
4. **Phase 4 — Automated Tests (`tests/unit/`)**
   - Add `tests/unit/estimator.test.ts`: deterministic hour/cost math, strict separation from `client_quoted`, open-gap exclusion warnings.
   - Add `tests/unit/scope-diff.test.ts`: baseline locking, net-new item diffing after `POST /api/reconcile`, numeric reversal delta calculation, and Change Order email/Markdown formatting.

---

## 5. Accuracy & Zero-Hallucination Guardrails

- **Strict Provenance Separation:** Estimates never appear as `client_quoted` facts and never overwrite `"To be confirmed"` sections in `DraftBriefEditor`.
- **Transparent Math:** Every estimate line item exposes editable `minHours`, `maxHours`, and `rate` rather than opaque AI-invented prices.
- **Quote-Backed Change Orders:** Every line in a generated Change Order cites the exact verified `Client Reply #N` quote that triggered the scope expansion.
