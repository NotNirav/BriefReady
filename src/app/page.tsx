"use client";

import {
  AlertCircle,
  ArrowRight,
  CheckSquare,
  FileText,
  Flame,
  HelpCircle,
  ListChecks,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { AuditList } from "@/components/AuditList";
import { ClientQuestionsPanel } from "@/components/ClientQuestionsPanel";
import { DeliverablesChecklist } from "@/components/DeliverablesChecklist";
import { DraftBriefEditor } from "@/components/DraftBriefEditor";
import { ExportToolbar } from "@/components/ExportToolbar";
import { GrillModeModal } from "@/components/GrillModeModal";
import { ReadinessMeter } from "@/components/ReadinessMeter";
import { ReplyReconcileBar } from "@/components/ReplyReconcileBar";
import { SourcePanel } from "@/components/SourcePanel";
import { CATEGORY_LABELS, DOMAIN_LABELS } from "@/components/StatusBadges";
import { useBriefState, type WorkspaceTab } from "@/hooks/useBriefState";
import { MAX_MESSAGE_LENGTH } from "@/lib/apiContracts";
import { SAMPLE_PRESETS, type SamplePreset } from "@/lib/samplePresets";
import type { ProjectDomain } from "@/lib/schemas";

const DOMAIN_OPTIONS: Array<{
  value: ProjectDomain;
  label: string;
  hint: string;
}> = [
  {
    value: "general",
    label: "General",
    hint: "Balanced freelance scope check",
  },
  {
    value: "web_dev",
    label: "Web Development",
    hint: "Pages, integrations, hosting & QA",
  },
  {
    value: "ui_ux",
    label: "UI/UX Design",
    hint: "Screens, roles, prototype & handoff",
  },
  {
    value: "content",
    label: "Content & Copywriting",
    hint: "Piece counts, tone, offers & SME input",
  },
];

export default function HomePage() {
  const {
    state,
    hydrated,
    highlightedSpan,
    highlightQuote,
    activeTab,
    setActiveTab,
    isLoading,
    isReconciling,
    error,
    clearError,
    reconciliationSummary,
    setReconciliationSummary,
    grillModeOpen,
    setGrillModeOpen,
    runAudit,
    reconcileReply,
    clearSession,
    updateAuditItem,
    updateBriefSection,
    toggleChecklistItem,
    updateChecklistItem,
    addChecklistItem,
    deleteChecklistItem,
    resolveViaGrillMode,
    queueViaGrillMode,
    dismissAuditItem,
  } = useBriefState();

  const [rawInput, setRawInput] = useState("");
  const [selectedDomain, setSelectedDomain] =
    useState<ProjectDomain>("web_dev");

  const stats = useMemo(() => {
    if (!state) {
      return {
        gapCount: 0,
        openQuestionsCount: 0,
        checklistPending: 0,
        openQuestions: [],
      };
    }
    const activeAudit = state.auditItems.filter((item) => !item.dismissed);
    const gapCount = activeAudit.filter(
      (item) => item.status === "unclear" || item.status === "missing"
    ).length;
    const openQuestions = activeAudit.filter(
      (item) =>
        (item.status === "unclear" || item.status === "missing") &&
        Boolean(item.clarifyingQuestion?.trim())
    );
    const checklistPending = state.checklist.filter((c) => !c.completed).length;

    return {
      gapCount,
      openQuestionsCount: openQuestions.length,
      checklistPending,
      openQuestions,
    };
  }, [state]);

  const handleSubmitAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim() || rawInput.length > MAX_MESSAGE_LENGTH) return;
    await runAudit(rawInput, selectedDomain);
  };

  const handleRunPreset = async (preset: SamplePreset) => {
    setRawInput(preset.rawText);
    setSelectedDomain(preset.domain);
    await runAudit(preset.rawText, preset.domain);
  };

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }> = [
    {
      id: "audit",
      label: "Audit",
      count: state?.readinessScore.totalActiveCount,
      icon: <ListChecks className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "brief",
      label: "Draft Brief",
      icon: <FileText className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "checklist",
      label: "Checklist",
      count: stats.checklistPending,
      icon: <CheckSquare className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "questions",
      label: "Client Questions",
      count: stats.openQuestionsCount,
      icon: <HelpCircle className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  const isOverLimit = rawInput.length > MAX_MESSAGE_LENGTH;

  return (
    <div className="min-h-screen bg-cream text-charcoal">
      {/* Top Editorial Bar */}
      <header className="no-print border-b border-warm-border bg-paper/90 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-charcoal text-paper font-semibold text-sm tracking-tight">
              BR
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold tracking-tight text-charcoal">
                  BriefReady
                </span>
                <span className="rounded-full border border-warm-border bg-sand px-2 py-0.5 text-[11px] font-medium text-charcoal-muted">
                  Fact-Verified Scope Studio
                </span>
              </div>
              <p className="text-xs text-charcoal-muted">
                Zero-hallucination requirement auditor for messy client threads
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border bg-confirmed-bg px-3 py-1 text-xs font-medium text-confirmed-text">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stateless • Browser-Only Session</span>
            </span>

            {state && (
              <button
                type="button"
                onClick={clearSession}
                className="inline-flex items-center gap-1.5 rounded-lg border border-warm-border bg-paper px-3 py-1.5 text-xs font-medium text-charcoal-muted transition hover:border-missing-border hover:bg-missing-bg hover:text-missing-text focus-visible:outline-2 focus-visible:outline-bronze"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Session</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {error && (
          <div
            role="alert"
            className="no-print mb-6 flex items-start justify-between gap-3 rounded-xl border border-missing-border bg-missing-bg px-4 py-3 text-sm text-missing-text"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>{error}</p>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-paper/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {!hydrated ? (
          <div className="rounded-2xl border border-warm-border bg-paper p-8">
            <div className="h-5 w-48 animate-pulse rounded bg-sand" />
            <div className="mt-4 h-32 animate-pulse rounded-xl bg-cream" />
          </div>
        ) : !state ? (
          /* Stage 1: Empty / Ingest View */
          <div className="mx-auto max-w-5xl space-y-8">
            <section className="rounded-2xl border border-warm-border bg-paper p-6 shadow-xs sm:p-8">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#96522F]">
                  Stage 1 • Client Message Audit
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-charcoal sm:text-3xl">
                  Turn messy client chats into a fact-verified project brief.
                </h1>
                <p className="text-sm leading-relaxed text-charcoal-muted">
                  BriefReady extracts only what your client explicitly stated,
                  flags vague trap words like &ldquo;modern&rdquo; or
                  &ldquo;ASAP&rdquo;, and keeps every unconfirmed gap marked{" "}
                  <strong className="font-medium text-charcoal">
                    To be confirmed
                  </strong>
                  .
                </p>
              </div>

              <form onSubmit={handleSubmitAudit} className="mt-6 space-y-5">
                {/* Domain Selector */}
                <fieldset>
                  <legend className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted">
                    1. Select Project Domain
                  </legend>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {DOMAIN_OPTIONS.map((opt) => {
                      const active = selectedDomain === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setSelectedDomain(opt.value)}
                          aria-pressed={active}
                          className={`rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-bronze ${
                            active
                              ? "border-bronze bg-sand/70 ring-1 ring-bronze"
                              : "border-warm-border bg-cream/50 hover:border-bronze/60 hover:bg-sand/40"
                          }`}
                        >
                          <div className="text-sm font-semibold text-charcoal">
                            {opt.label}
                          </div>
                          <div className="mt-0.5 text-xs text-charcoal-muted">
                            {opt.hint}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Message Input */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="client-message-input"
                      className="text-xs font-semibold uppercase tracking-wider text-charcoal-muted"
                    >
                      2. Paste Raw Client Message (WhatsApp, Email, Slack)
                    </label>
                    <span
                      className={`text-xs ${
                        isOverLimit
                          ? "font-semibold text-missing-text"
                          : "text-charcoal-muted"
                      }`}
                    >
                      {rawInput.length.toLocaleString()} /{" "}
                      {MAX_MESSAGE_LENGTH.toLocaleString()} chars
                    </span>
                  </div>

                  <textarea
                    id="client-message-input"
                    rows={6}
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    placeholder="Paste the client's raw message here—typos, slang, contradictions, and all..."
                    className="mt-2 w-full rounded-xl border border-warm-border bg-cream/40 px-4 py-3 text-sm leading-relaxed text-charcoal placeholder:text-charcoal-muted/70 focus:border-bronze focus:bg-paper focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-charcoal-muted">
                    Nothing is stored on a server. Your draft stays strictly in
                    your browser.
                  </p>

                  <button
                    type="submit"
                    disabled={isLoading || !rawInput.trim() || isOverLimit}
                    className="inline-flex items-center gap-2 rounded-xl bg-charcoal px-5 py-2.5 text-sm font-semibold text-paper shadow-xs transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Auditing Client Scope...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>Run Fact-Verified Audit</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {isLoading && (
                <div
                  aria-live="polite"
                  className="mt-6 space-y-3 rounded-xl border border-warm-border bg-cream/70 p-4"
                >
                  <p className="text-xs font-semibold text-[#96522F]">
                    Verifying verbatim client quotes &amp; scanning vague
                    scope risks...
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="h-14 animate-pulse rounded-lg bg-sand" />
                    <div className="h-14 animate-pulse rounded-lg bg-sand" />
                    <div className="h-14 animate-pulse rounded-lg bg-sand" />
                  </div>
                </div>
              )}
            </section>

            {/* One-Click Sample Presets */}
            <section aria-label="Sample Client Presets" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-charcoal-muted">
                  Or Try a Realistic Messy Client Preset (1-Click)
                </h2>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {SAMPLE_PRESETS.map((preset) => (
                  <article
                    key={preset.id}
                    className="flex flex-col justify-between rounded-2xl border border-warm-border bg-paper p-5 transition hover:border-bronze/70"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-warm-border bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">
                          {preset.channel}
                        </span>
                        <span className="rounded-full border border-warm-border bg-cream px-2.5 py-0.5 text-[11px] font-medium text-charcoal-muted">
                          {DOMAIN_LABELS[preset.domain]}
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-charcoal">
                        {preset.label}
                      </h3>

                      <p className="text-xs leading-relaxed text-charcoal-muted">
                        {preset.description}
                      </p>

                      <blockquote className="rounded-lg border border-warm-border/70 bg-cream/60 p-3 text-xs italic text-charcoal-muted line-clamp-3">
                        &ldquo;{preset.rawText}&rdquo;
                      </blockquote>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleRunPreset(preset)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#96522F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#7F4324] disabled:opacity-50"
                      >
                        <span>Load &amp; Audit</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => {
                          setRawInput(preset.rawText);
                          setSelectedDomain(preset.domain);
                        }}
                        className="rounded-xl border border-warm-border bg-paper px-3 py-2 text-xs font-medium text-charcoal hover:bg-sand/60"
                      >
                        Paste Only
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : (
          /* Active Split-Pane Workspace */
          <>
            <div className="no-print space-y-5">
              {/* Workspace Sub-header + ReadinessMeter */}
              <div className="space-y-4 rounded-2xl border border-warm-border bg-paper p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-warm-border bg-sand px-2.5 py-0.5 text-[11px] font-semibold text-charcoal">
                        {DOMAIN_LABELS[state.domain]}
                      </span>
                      <span className="rounded-full border border-warm-border bg-cream px-2.5 py-0.5 text-[11px] font-medium text-charcoal-muted">
                        {state.mode === "mock"
                          ? "Deterministic Mock Engine"
                          : "Live Gemini + Verifier"}
                      </span>
                    </div>
                    <h1 className="text-xl font-semibold text-charcoal">
                      {state.briefSummary.projectTitle}
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {stats.gapCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setGrillModeOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#96522F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#7F4324] focus-visible:outline-2 focus-visible:outline-[#96522F]"
                      >
                        <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Start Grill Mode ({stats.gapCount}{" "}
                          {stats.gapCount === 1 ? "gap" : "gaps"})
                        </span>
                      </button>
                    )}
                    <ExportToolbar state={state} />
                  </div>
                </div>

                <ReadinessMeter score={state.readinessScore} />
              </div>

              {/* 2-Column Responsive Split-Pane (38% Source / 62% Workspace) */}
              <div className="grid gap-6 lg:grid-cols-12 items-start">
                <div className="lg:col-span-5 xl:col-span-4">
                  <SourcePanel
                    messages={state.messages}
                    highlightedSpan={highlightedSpan}
                    onClearHighlight={() => highlightQuote(null)}
                    replyReconcileSlot={
                      <ReplyReconcileBar
                        messages={state.messages}
                        domain={state.domain}
                        isReconciling={isReconciling}
                        reconciliationSummary={reconciliationSummary}
                        onDismissSummary={() => setReconciliationSummary(null)}
                        onReconcile={reconcileReply}
                      />
                    }
                  />
                </div>

                <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                  {/* Workspace Tabs */}
                  <div
                    role="tablist"
                    aria-label="Brief workspace views"
                    onKeyDown={(e) => {
                      const idx = tabs.findIndex((t) => t.id === activeTab);
                      if (idx === -1) return;
                      if (e.key === "ArrowRight") {
                        e.preventDefault();
                        const next = tabs[(idx + 1) % tabs.length];
                        setActiveTab(next.id);
                        document.getElementById(`tab-${next.id}`)?.focus();
                      } else if (e.key === "ArrowLeft") {
                        e.preventDefault();
                        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
                        setActiveTab(prev.id);
                        document.getElementById(`tab-${prev.id}`)?.focus();
                      }
                    }}
                    className="flex flex-wrap gap-1.5 rounded-2xl border border-warm-border bg-sand/60 p-1.5"
                  >
                    {tabs.map((tab) => {
                      const selected = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          id={`tab-${tab.id}`}
                          aria-controls={`panel-${tab.id}`}
                          aria-selected={selected}
                          onClick={() => setActiveTab(tab.id)}
                          className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-bronze ${
                            selected
                              ? "bg-paper text-charcoal shadow-xs border border-warm-border"
                              : "text-charcoal-muted hover:text-charcoal"
                          }`}
                        >
                          {tab.icon}
                          <span>{tab.label}</span>
                          {typeof tab.count === "number" && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                                selected
                                  ? "bg-sand text-charcoal"
                                  : "bg-paper/70 text-charcoal-muted"
                              }`}
                            >
                              {tab.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Panels */}
                  <div
                    role="tabpanel"
                    id={`panel-${activeTab}`}
                    aria-labelledby={`tab-${activeTab}`}
                    className="rounded-2xl border border-warm-border bg-paper p-5 shadow-xs"
                  >
                    {isReconciling && (
                      <div
                        aria-live="polite"
                        className="mb-4 flex items-center gap-2.5 rounded-xl border border-warm-border bg-cream px-3.5 py-2.5 text-xs font-medium text-[#96522F]"
                      >
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>
                          Reconciling client reply &amp; verifying new verbatim quotes...
                        </span>
                      </div>
                    )}
                    {activeTab === "audit" && (
                      <AuditList
                        auditItems={state.auditItems}
                        highlightedSpan={highlightedSpan}
                        onHighlightQuote={highlightQuote}
                        onUpdateItem={updateAuditItem}
                        onDismissItem={dismissAuditItem}
                        onOpenGrillMode={() => setGrillModeOpen(true)}
                      />
                    )}

                    {activeTab === "brief" && (
                      <DraftBriefEditor
                        briefSummary={state.briefSummary}
                        auditItems={state.auditItems}
                        onUpdateSection={updateBriefSection}
                      />
                    )}

                    {activeTab === "checklist" && (
                      <DeliverablesChecklist
                        checklist={state.checklist}
                        onToggleItem={toggleChecklistItem}
                        onUpdateItem={updateChecklistItem}
                        onAddItem={addChecklistItem}
                        onDeleteItem={deleteChecklistItem}
                        onOpenGrillMode={() => setGrillModeOpen(true)}
                      />
                    )}

                    {activeTab === "questions" && (
                      <ClientQuestionsPanel
                        state={state}
                        onUpdateQuestion={(itemId, question) =>
                          updateAuditItem(itemId, {
                            clarifyingQuestion: question,
                          })
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Print-Only Ink-Friendly Client Brief */}
            <article className="hidden print-only space-y-6 p-4 text-black">
              <header className="border-b border-gray-300 pb-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-600">
                  BriefReady Project Brief • {DOMAIN_LABELS[state.domain]}
                </p>
                <h1 className="mt-1 text-2xl font-bold">
                  {state.briefSummary.projectTitle}
                </h1>
                <p className="mt-1 text-sm text-gray-700">
                  Scope Readiness: {state.readinessScore.percentage}% (
                  {state.readinessScore.riskTier.toUpperCase()} Risk) •{" "}
                  {state.readinessScore.confirmedCount} Confirmed /{" "}
                  {state.readinessScore.unclearCount} Unclear /{" "}
                  {state.readinessScore.missingCount} Missing
                </p>
              </header>

              <section className="space-y-3">
                <h2 className="text-lg font-semibold">Project Brief</h2>
                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="font-semibold">Deliverables</dt>
                    <dd>{state.briefSummary.deliverables}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Features</dt>
                    <dd>{state.briefSummary.features}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Constraints</dt>
                    <dd>{state.briefSummary.constraints}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Timeline</dt>
                    <dd>{state.briefSummary.timeline}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Responsibilities</dt>
                    <dd>{state.briefSummary.responsibilities}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Definition of Done</dt>
                    <dd>{state.briefSummary.definitionOfDone}</dd>
                  </div>
                </dl>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-semibold">
                  Deliverables Checklist
                </h2>
                <ul className="list-disc pl-5 text-sm space-y-1">
                  {state.checklist.map((item) => (
                    <li key={item.id}>
                      [{item.completed ? "x" : " "}] {item.title} (
                      {CATEGORY_LABELS[item.category]})
                      {item.blocked
                        ? ` — BLOCKED: ${item.blockedReason ?? "Pending confirmation"}`
                        : ""}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-lg font-semibold">
                  Open Client Questions
                </h2>
                {stats.openQuestions.length === 0 ? (
                  <p className="text-sm">
                    None — all active requirements confirmed.
                  </p>
                ) : (
                  <ol className="list-decimal pl-5 text-sm space-y-1">
                    {stats.openQuestions.map((item) => (
                      <li key={item.id}>
                        [{item.riskLevel.toUpperCase()}]{" "}
                        {item.clarifyingQuestion}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </article>

            {/* Interactive Grill Mode Modal */}
            <GrillModeModal
              open={grillModeOpen}
              auditItems={state.auditItems}
              readinessPercentage={state.readinessScore.percentage}
              onClose={() => setGrillModeOpen(false)}
              onClarify={resolveViaGrillMode}
              onQueueForClient={queueViaGrillMode}
              onDismiss={(itemId) => dismissAuditItem(itemId, true)}
            />
          </>
        )}
      </main>
    </div>
  );
}
