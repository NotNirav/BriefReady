"use client";

import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calculator,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Compass,
  CopyCheck,
  FileText,
  Flame,
  FolderOpen,
  HelpCircle,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Undo2,
  Upload,
  User,
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/landing/BrandMark";
import { AuditList } from "@/components/studio/AuditList";
import {
  ChangeOrderBanner,
  ChangeOrderModal,
} from "@/components/studio/ChangeOrderModal";
import { ClientQuestionsPanel } from "@/components/studio/ClientQuestionsPanel";
import { ContradictionsBanner } from "@/components/studio/ContradictionsBanner";
import { DeliverablesChecklist } from "@/components/studio/DeliverablesChecklist";
import { DraftBriefEditor } from "@/components/studio/DraftBriefEditor";
import { EstimatePanel } from "@/components/studio/EstimatePanel";
import { ExportToolbar } from "@/components/studio/ExportToolbar";
import { GrillModeModal } from "@/components/studio/GrillModeModal";
import { GuidedTour, type TourStep } from "@/components/studio/GuidedTour";
import { IntegrationsModal } from "@/components/studio/IntegrationsModal";
import { JudgeSpotlightRow } from "@/components/studio/JudgeSpotlightRow";
import {
  type AuditStageFilter,
  ReadinessMeter,
} from "@/components/studio/ReadinessMeter";
import { ReplyReconcileBar } from "@/components/studio/ReplyReconcileBar";
import { SignOffModal } from "@/components/studio/SignOffModal";
import { SourcePanel } from "@/components/studio/SourcePanel";
import { WorkspaceHistoryDrawer } from "@/components/studio/WorkspaceHistoryDrawer";
import {
  CATEGORY_LABELS,
  DOMAIN_LABELS,
  RiskBadge,
} from "@/components/ui/StatusBadges";
import { useBriefState, type WorkspaceTab } from "@/hooks/useBriefState";
import { MAX_MESSAGE_LENGTH } from "@/lib/core/apiContracts";
import {
  buildDeterministicEstimates,
  calculateEstimateTotals,
  DEFAULT_ESTIMATE_CONFIG,
  formatCurrencyRange,
  formatHourRange,
} from "@/lib/core/estimator";
import type { ChangeOrderDraft, ProjectDomain } from "@/lib/core/schemas";
import {
  decodeSignOffReceiptHash,
  SIGNOFF_RECEIPT_HASH_PREFIX,
} from "@/lib/core/signoff";
import { AttachmentDropzone } from "@/components/studio/AttachmentDropzone";
import { composeMessage, useAttachment } from "@/hooks/useAttachment";
import {
  getSamplePresetById,
  SAMPLE_PRESETS,
  STRESS_DEMO_PRESET,
  type SamplePreset,
} from "@/lib/data/samplePresets";
import { consumePendingAudit } from "@/lib/utils/pendingAudit";
import {
  decodeSnapshotHash,
  parseImportedBriefJson,
  SNAPSHOT_HASH_PREFIX,
} from "@/lib/utils/snapshot";

const DOMAIN_OPTIONS: Array<{ value: ProjectDomain; label: string }> = [
  { value: "web_dev", label: "Web Development" },
  { value: "ui_ux", label: "UI/UX Design" },
  { value: "content", label: "Content & Copywriting" },
  { value: "general", label: "General" },
];

const PRESET_DOTS: Record<string, string> = {
  "whatsapp-web-dev": "#eab308",
  "saas-ui-ux-email": "#ec4899",
  "coffee-landing-chat": "#2563eb",
};

const PRESET_META: Record<
  string,
  { shortLabel: string; projectTitle: string; clientName: string }
> = {
  "whatsapp-web-dev": {
    shortLabel: "Bakery Web Dev",
    projectTitle: "Artisan Bakery Website",
    clientName: "Local Artisan Bakery Owner",
  },
  "saas-ui-ux-email": {
    shortLabel: "SaaS UI/UX Email",
    projectTitle: "Analytics Dashboard Redesign",
    clientName: "B2B Analytics Product Lead",
  },
  "coffee-landing-chat": {
    shortLabel: "Coffee Launch",
    projectTitle: "Specialty Coffee Subscription",
    clientName: "DTC Specialty Coffee Founder",
  },
  [STRESS_DEMO_PRESET.id]: {
    shortLabel: "Contradiction Stress",
    projectTitle: "Contradiction Stress Brief",
    clientName: "Enterprise Scope Stress Test",
  },
};

const DASHBOARD_TOUR_STEPS: TourStep[] = [
  {
    id: "brief-switcher",
    target: "brief-switcher",
    title: "Your active brief & brief library",
    description:
      "Always see which client brief you are working on. Click here to switch, search, rename, or delete saved briefs, or click + New brief to start a fresh audit.",
  },
  {
    id: "source-panel",
    target: "source-panel",
    title: "Locked client source X-ray",
    description:
      "Your client's exact original words stay read-only here. Amber highlights mark vague scope traps and green highlights mark verified facts. Paste follow-up replies at the bottom to reconcile answers live.",
  },
  {
    id: "workspace-tabs",
    target: "workspace-tabs",
    title: "Five connected studio views",
    description:
      "Switch cleanly between the Fact Audit, editable Draft Brief, Deliverables Checklist, Client Questions, and Effort Estimates. Everything updates immediately right inside this workspace.",
  },
  {
    id: "readiness-strip",
    target: "readiness-strip",
    title: "Scope readiness & optional analytics",
    description:
      "Track readiness percentage and filter by Confirmed, Unclear, or Missing requirements in one click. Toggle Analytics & charts anytime to inspect visual pipeline bars and the coverage matrix.",
  },
  {
    id: "grill-btn",
    target: "grill-btn",
    title: "Triage open gaps in Grill Mode",
    description:
      "Step through unresolved high-risk gaps one by one. Confirm answers you already know as Freelancer-clarified, or queue sharp questions for your client.",
  },
  {
    id: "signoff-btn",
    target: "signoff-btn",
    title: "Send for client sign-off (core step)",
    description:
      "Generate a clean client-safe review link protected by a SHA-256 scope seal. Your client confirms open questions and signs off before you start building.",
  },
  {
    id: "export-actions",
    target: "export-actions",
    title: "Sync to tools & export",
    description:
      "Push confirmed deliverables directly into Notion, Linear, or Slack, or export your brief as Markdown, JSON snapshot, or a print-ready PDF.",
  },
];

function DashboardStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    state,
    savedBriefs,
    isSharedSnapshot,
    signOffDigestValid,
    canUndo,
    canRedo,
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
    activeChangeOrderId,
    runAudit,
    reconcileReply,
    clearSession,
    undo,
    redo,
    loadImportedState,
    cloneSnapshotToEditable,
    switchSavedBrief,
    deleteSavedBrief,
    renameSavedBrief,
    attachSignOffMetadata,
    applySignedClientReceipt,
    updateAuditItem,
    updateBriefSection,
    toggleChecklistItem,
    updateChecklistItem,
    addChecklistItem,
    deleteChecklistItem,
    resolveViaGrillMode,
    queueViaGrillMode,
    dismissAuditItem,
    updateEstimateConfig,
    updateEstimateItem,
    addEstimateItem,
    deleteEstimateItem,
    lockBaseline,
    unlockBaseline,
    dismissChangeOrder,
  } = useBriefState();

  const [rawInput, setRawInput] = useState("");
  const [newBriefTitle, setNewBriefTitle] = useState("");
  const [newBriefClient, setNewBriefClient] = useState("");
  const upload = useAttachment(rawInput, isLoading);
  const { reset: resetUpload, isOverLimit } = upload;
  const [selectedDomain, setSelectedDomain] =
    useState<ProjectDomain>("web_dev");
  const [auditFilter, setAuditFilter] = useState<AuditStageFilter>("all");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [signOffModalOpen, setSignOffModalOpen] = useState(false);
  const [integrationsModalOpen, setIntegrationsModalOpen] = useState(false);
  const [changeOrderModalOpen, setChangeOrderModalOpen] = useState(false);
  const [selectedChangeOrder, setSelectedChangeOrder] =
    useState<ChangeOrderDraft | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isRenamingHeader, setIsRenamingHeader] = useState(false);
  const [draftHeaderTitle, setDraftHeaderTitle] = useState("");
  const [draftHeaderClient, setDraftHeaderClient] = useState("");
  const [analyticsExpanded, setAnalyticsExpanded] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);

  const autoTriggerRef = useRef<string | null>(null);
  const snapshotLoadedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const demoMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!demoMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        demoMenuRef.current &&
        !demoMenuRef.current.contains(e.target as Node)
      ) {
        setDemoMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDemoMenuOpen(false);
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [demoMenuOpen]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Decode #snapshot= or #signoff-receipt= URL fragment if opened from a link
  useEffect(() => {
    if (!hydrated || snapshotLoadedRef.current) return;
    if (typeof window === "undefined") return;
    const hash = window.location.hash;

    if (hash.startsWith(SIGNOFF_RECEIPT_HASH_PREFIX)) {
      snapshotLoadedRef.current = true;
      const decodedReceipt = decodeSignOffReceiptHash(hash);
      if (decodedReceipt.ok) {
        const r = decodedReceipt.receipt;
        void applySignedClientReceipt(
          r.response,
          {
            token: r.token,
            reviewUrl: `/review/${r.token}`,
            createdAt: r.createdAt,
            expiresAt: r.expiresAt,
          },
          r.briefId
        ).then((res) => {
          window.history.replaceState(null, "", window.location.pathname);
          if (res) {
            showToast(
              `Synced signed client receipt from ${r.response.clientName} (${res.resolvedCount} resolved)`
            );
          } else {
            setImportError(
              "Could not find the matching brief in this browser. Open that brief first, then sync the receipt in Sign-Off."
            );
          }
        });
      } else {
        setImportError(decodedReceipt.error);
      }
      return;
    }

    if (!hash.startsWith(SNAPSHOT_HASH_PREFIX)) return;
    snapshotLoadedRef.current = true;
    const decoded = decodeSnapshotHash(hash);
    if (decoded.ok) {
      loadImportedState(decoded.state, { readOnlySnapshot: true });
      setImportError(null);
    } else {
      setImportError(decoded.error);
    }
  }, [hydrated, loadImportedState, applySignedClientReceipt]);

  // Global Ctrl+Z / Ctrl+Shift+Z Undo/Redo
  useEffect(() => {
    if (!state) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        if (canUndo) {
          e.preventDefault();
          undo();
          showToast("Undid last studio edit");
        }
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        if (canRedo) {
          e.preventDefault();
          redo();
          showToast("Redid studio edit");
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [state, canUndo, canRedo, undo, redo]);

  // Auto-run incoming ?preset=<id> or ?pending=1 payload from the Landing Page
  useEffect(() => {
    if (!hydrated) return;

    const presetParam = searchParams.get("preset");
    const pendingParam = searchParams.get("pending");
    const triggerKey = presetParam
      ? `preset:${presetParam}`
      : pendingParam
        ? `pending:${pendingParam}`
        : null;

    if (!triggerKey || autoTriggerRef.current === triggerKey) return;
    autoTriggerRef.current = triggerKey;

    if (presetParam) {
      const preset = getSamplePresetById(presetParam);
      if (preset) {
        const meta = PRESET_META[preset.id];
        resetUpload();
        setRawInput(preset.rawText);
        setSelectedDomain(preset.domain);
        setAuditFilter("all");
        setAnalyticsExpanded(false);
        void runAudit(preset.rawText, preset.domain, undefined, {
          projectTitle: meta?.projectTitle ?? preset.label,
          clientName: meta?.clientName ?? preset.clientPersona,
        }).then((ok) => {
          if (ok) showToast(`Loaded demo: ${meta?.projectTitle ?? preset.label}`);
          router.replace("/dashboard", { scroll: false });
        });
      }
      return;
    }

    if (pendingParam === "1") {
      const pending = consumePendingAudit();
      if (pending) {
        resetUpload(pending.attachment);
        const message = composeMessage(pending.rawText, pending.attachment);
        setRawInput(pending.rawText);
        setSelectedDomain(pending.domain);
        setAuditFilter("all");
        setAnalyticsExpanded(false);
        void runAudit(message.rawText, pending.domain, message.mediaMetadata).then((ok) => {
          if (ok) showToast("Completed fact-verified scope audit");
          router.replace("/dashboard", { scroll: false });
        });
      } else {
        router.replace("/dashboard", { scroll: false });
      }
    }
  }, [hydrated, searchParams, runAudit, router, resetUpload]);

  const matchingSampleReply = useMemo(() => {
    if (!state) return "";
    const initialRaw = state.messages[0]?.rawText.trim() ?? "";
    const exact = [STRESS_DEMO_PRESET, ...SAMPLE_PRESETS].find(
      (p) => p.rawText.trim() === initialRaw
    );
    if (exact) return exact.sampleFollowUpReply;
    const byDomain = SAMPLE_PRESETS.find((p) => p.domain === state.domain);
    return (
      byDomain?.sampleFollowUpReply ?? SAMPLE_PRESETS[0].sampleFollowUpReply
    );
  }, [state]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedBriefJson(text);
      if (!parsed.ok) {
        setImportError(parsed.error);
        return;
      }
      setImportError(null);
      loadImportedState(parsed.state, { readOnlySnapshot: false });
      if (window.location.hash.startsWith(SNAPSHOT_HASH_PREFIX)) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      showToast(`Imported ${parsed.state.briefSummary.projectTitle}`);
    } catch {
      setImportError("Could not read selected snapshot file.");
    }
  };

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

  const estimatePrintSummary = useMemo(() => {
    if (!state) return null;
    const cfg = state.estimateConfig ?? DEFAULT_ESTIMATE_CONFIG;
    const derived = buildDeterministicEstimates(
      state.auditItems,
      state.checklist,
      state.domain,
      cfg,
      state.estimateItems ?? []
    );
    if (state.estimateItems !== undefined) {
      const totals = calculateEstimateTotals(state.estimateItems, cfg);
      return { ...derived, items: state.estimateItems, ...totals };
    }
    return derived;
  }, [state]);

  const activeChangeOrders = useMemo(
    () => (state?.changeOrders ?? []).filter((co) => !co.dismissed),
    [state]
  );

  const bannerChangeOrder = useMemo(() => {
    if (activeChangeOrders.length === 0) return null;
    if (activeChangeOrderId) {
      return (
        activeChangeOrders.find((co) => co.id === activeChangeOrderId) ??
        activeChangeOrders[0]
      );
    }
    return activeChangeOrders[0];
  }, [activeChangeOrders, activeChangeOrderId]);

  const startNewBriefFlow = () => {
    clearSession();
    resetUpload();
    setRawInput("");
    setNewBriefTitle("");
    setNewBriefClient("");
    setAuditFilter("all");
    setAnalyticsExpanded(false);
    if (
      typeof window !== "undefined" &&
      window.location.hash.startsWith(SNAPSHOT_HASH_PREFIX)
    ) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const handleSubmitAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upload.canSubmit) return;
    setAuditFilter("all");
    setAnalyticsExpanded(false);
    const ok = await runAudit(
      upload.message.rawText,
      selectedDomain,
      upload.message.mediaMetadata,
      {
        projectTitle: newBriefTitle.trim() || undefined,
        clientName: newBriefClient.trim() || undefined,
      }
    );
    if (ok) showToast("Fact-verified audit ready");
  };

  const handleRunPreset = async (preset: SamplePreset) => {
    const meta = PRESET_META[preset.id];
    resetUpload();
    setRawInput(preset.rawText);
    setSelectedDomain(preset.domain);
    setAuditFilter("all");
    setAnalyticsExpanded(false);
    const ok = await runAudit(preset.rawText, preset.domain, undefined, {
      projectTitle: meta?.projectTitle ?? preset.label,
      clientName: meta?.clientName ?? preset.clientPersona,
    });
    if (ok) showToast(`Loaded demo: ${meta?.projectTitle ?? preset.label}`);
  };

  const handleDemoSelect = async (value: string) => {
    if (!value) return;
    const preset = getSamplePresetById(value);
    if (preset) {
      await handleRunPreset(preset);
    }
  };

  const handleSelectPipelineStage = (filter: AuditStageFilter) => {
    setAuditFilter(filter);
    setActiveTab("audit");
  };

  const handleSimulateReply = () => {
    if (!matchingSampleReply || isReconciling) return;
    void reconcileReply(matchingSampleReply).then((summary) => {
      if (summary) {
        showToast(
          `Reply reconciled: ${summary.resolvedCount} ${summary.resolvedCount === 1 ? "gap" : "gaps"} resolved`
        );
      }
    });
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
      label: "Draft brief",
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
      label: "Questions",
      count: stats.openQuestionsCount,
      icon: <HelpCircle className="h-4 w-4" aria-hidden="true" />,
    },
    {
      id: "estimates",
      label: "Estimates",
      count:
        (estimatePrintSummary?.items.length ?? 0) > 0
          ? estimatePrintSummary!.items.length
          : undefined,
      icon: <Calculator className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  const canSimulateFirstReply = Boolean(
    state && state.messages.length === 1 && stats.gapCount > 0
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Clean Single-Line Sticky Studio Header */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/94 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand + Clear Active Brief Switcher + Dedicated New Brief Button */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <div className="shrink-0">
              <BrandMark href="/" />
            </div>

            <span
              className="hidden sm:block h-5 w-px shrink-0 bg-[var(--border-strong)]"
              aria-hidden="true"
            />

            <div
              data-tour="brief-switcher"
              className="flex min-w-0 items-center gap-1.5"
            >
              <button
                type="button"
                onClick={() => setHistoryDrawerOpen(true)}
                aria-label={`Open saved briefs (${savedBriefs.length})`}
                className="inline-flex h-9 min-w-0 max-w-[118px] sm:max-w-[230px] lg:max-w-[280px] items-center gap-1.5 sm:gap-2 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 sm:px-3 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-[border-color] duration-150 hover:border-[var(--accent-primary)]"
              >
                <FolderOpen
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span className="truncate">
                  {state ? state.briefSummary.projectTitle : "Saved briefs"}
                </span>
                <span className="hidden sm:inline-block shrink-0 rounded-full bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11.5px] font-semibold text-[var(--ink-muted)] tabular-nums">
                  {savedBriefs.length}
                </span>
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={startNewBriefFlow}
                title="Create a new brief from a client message"
                aria-label="Create new brief"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-2.5 sm:px-3.5 text-[13px] font-semibold text-white shadow-[var(--shadow-xs)] transition-opacity hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">New brief</span>
              </button>
            </div>
          </div>

          {/* Right: Undo/Redo + Tutorial + Quick Demo Popover Menu */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {state && (
              <div className="hidden xl:inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-white p-0.5 shadow-[var(--shadow-xs)]">
                <button
                  type="button"
                  onClick={() => {
                    undo();
                    showToast("Undid last studio edit");
                  }}
                  disabled={!canUndo}
                  title="Undo (Ctrl+Z)"
                  aria-label="Undo last studio edit"
                  className="rounded-full p-1.5 text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-canvas)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    redo();
                    showToast("Redid studio edit");
                  }}
                  disabled={!canRedo}
                  title="Redo (Ctrl+Shift+Z)"
                  aria-label="Redo last studio edit"
                  className="rounded-full p-1.5 text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-canvas)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {state && (
              <button
                type="button"
                onClick={() => setTourOpen(true)}
                aria-label="Start interactive tutorial"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 sm:px-3 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <Compass
                  className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Tutorial</span>
              </button>
            )}

            {/* Clean Popover Demo Switcher (Zero Native Select Caret Wrapping) */}
            <div ref={demoMenuRef} className="relative hidden md:block">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => setDemoMenuOpen((prev) => !prev)}
                aria-expanded={demoMenuOpen}
                aria-haspopup="menu"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 text-[13px] font-medium text-[var(--ink-secondary)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)] disabled:opacity-50"
              >
                <span>Try demo</span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
              </button>

              {demoMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-[18px] border border-[var(--border-subtle)] bg-white p-1.5 shadow-[var(--shadow-md)] z-50"
                >
                  {[...SAMPLE_PRESETS, STRESS_DEMO_PRESET].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setDemoMenuOpen(false);
                        void handleDemoSelect(preset.id);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13px] font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: PRESET_DOTS[preset.id] ?? "#e11d48",
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {PRESET_META[preset.id]?.shortLabel ?? preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {state && (
              <button
                type="button"
                onClick={startNewBriefFlow}
                title="Close active brief and return to New Brief"
                aria-label="Close active brief"
                className="hidden sm:inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white px-2.5 text-[13px] font-medium text-[var(--ink-muted)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--status-missing-border)] hover:bg-[var(--status-missing-bg)] hover:text-[var(--status-missing-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8 sm:py-6">
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void handleImportFile(e)}
        />

        {/* Error Banner */}
        {(error || importError) && (
          <div
            role="alert"
            className="no-print mb-5 flex items-start justify-between gap-3 rounded-[18px] border border-[var(--status-missing-border)] bg-[var(--status-missing-bg)] px-4 py-3.5 text-[14px] text-[var(--status-missing-text)]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p>{error || importError}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearError();
                setImportError(null);
              }}
              aria-label="Dismiss error"
              className="rounded-full p-1 transition-colors hover:bg-white/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Shared Snapshot Banner */}
        {state && isSharedSnapshot && (
          <div
            role="status"
            className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--status-clarified-border)] bg-[var(--status-clarified-bg)] px-4 py-3 text-[13.5px] text-[var(--status-clarified-text)]"
          >
            <div className="flex items-center gap-2.5">
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                Viewing a read-only shared client snapshot decoded from the URL
                fragment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                cloneSnapshotToEditable();
                if (window.location.hash.startsWith(SNAPSHOT_HASH_PREFIX)) {
                  window.history.replaceState(
                    null,
                    "",
                    window.location.pathname
                  );
                }
                showToast("Cloned snapshot into your editable studio");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <CopyCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clone into my studio</span>
            </button>
          </div>
        )}

        {/* Loading State */}
        {!hydrated || (isLoading && !state) ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-white px-5 py-4 shadow-[var(--shadow-xs)]">
              <Loader2
                className="h-5 w-5 animate-spin text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
                  {isLoading
                    ? "Running fact-verified scope audit..."
                    : "Restoring studio workspace..."}
                </p>
                <p className="text-[13px] text-[var(--ink-muted)]">
                  Verifying verbatim quotes and scanning vague scope traps.
                </p>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4 h-72 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-white" />
              <div className="lg:col-span-8 h-72 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-white" />
            </div>
          </div>
        ) : !state ? (
          /* Clean Direct New Brief Intake */
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-[1.9rem] sm:text-[2.2rem] font-semibold tracking-[-0.035em] leading-tight text-[var(--ink-primary)]">
                  Start a new client brief
                </h1>
                <p className="mt-1 text-[14px] text-[var(--ink-muted)]">
                  Paste your client&apos;s raw message below, or open a
                  pre-loaded demo on the right.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import .briefready.json</span>
                </button>
                <span className="text-[13px] font-medium text-[var(--ink-muted)]">
                  Browser-only stateless session
                </span>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Left 8-col Composer Card */}
              <form
                onSubmit={handleSubmitAudit}
                {...upload.dropProps}
                className="lg:col-span-8 rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 sm:p-7 shadow-[var(--shadow-xs)] space-y-5"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-brief-title"
                      className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                    >
                      Brief title (optional)
                    </label>
                    <input
                      id="new-brief-title"
                      type="text"
                      value={newBriefTitle}
                      onChange={(e) => setNewBriefTitle(e.target.value)}
                      placeholder="e.g. Bakery E-Commerce Site"
                      maxLength={120}
                      className="mt-1.5 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3.5 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-brief-client"
                      className="block text-[13px] font-semibold text-[var(--ink-secondary)]"
                    >
                      Client name (optional)
                    </label>
                    <input
                      id="new-brief-client"
                      type="text"
                      value={newBriefClient}
                      onChange={(e) => setNewBriefClient(e.target.value)}
                      placeholder="e.g. Maya Patel / Sunrise Bakery"
                      maxLength={120}
                      className="mt-1.5 w-full rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3.5 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label
                    htmlFor="studio-message-input"
                    className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
                  >
                    Client message thread
                  </label>

                  <div
                    role="radiogroup"
                    aria-label="Select project domain"
                    className="inline-flex flex-wrap items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
                  >
                    {DOMAIN_OPTIONS.map((opt) => {
                      const active = selectedDomain === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setSelectedDomain(opt.value)}
                          className={`rounded-full px-3 py-1 text-[13px] font-medium transition-[background-color,color] duration-150 ${
                            active
                              ? "bg-[var(--bg-obsidian)] text-white"
                              : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <textarea
                  id="studio-message-input"
                  rows={7}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Paste the client's raw WhatsApp, email, or Slack message here with typos, slang, and contradictions intact..."
                  className="w-full rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 px-4 py-3.5 text-[15px] leading-relaxed text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]/75 transition-[border-color,background-color] duration-150 focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                />

                <AttachmentDropzone upload={upload} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`text-[13px] tabular-nums ${
                      isOverLimit
                        ? "font-semibold text-[var(--status-missing-text)]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    {upload.message.rawText.length.toLocaleString()} /{" "}
                    {MAX_MESSAGE_LENGTH.toLocaleString()} characters
                  </span>

                  <button
                    type="submit"
                    disabled={!upload.canSubmit}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--bg-obsidian)] px-6 py-2.5 text-[14px] font-semibold text-white shadow-[var(--shadow-sm)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Auditing scope...</span>
                      </>
                    ) : (
                      <>
                        <span>Run fact-verified audit</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Right 4-col Quick Demo Presets List */}
              <aside
                aria-label="One-click demo presets"
                className="lg:col-span-4 rounded-[24px] border border-[var(--border-subtle)] bg-white p-6 shadow-[var(--shadow-xs)]"
              >
                <h2 className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                  One-click demo inputs
                </h2>
                <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
                  Load a realistic messy client thread directly into the studio.
                </p>

                <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                  {[...SAMPLE_PRESETS, STRESS_DEMO_PRESET].map((preset) => (
                    <div key={preset.id} className="py-4 first:pt-2 last:pb-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              PRESET_DOTS[preset.id] ?? "#2563eb",
                          }}
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-[15px] font-semibold text-[var(--ink-primary)]">
                          {PRESET_META[preset.id]?.projectTitle ?? preset.label}
                        </h3>
                      </div>
                      <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
                        {preset.channel} · {DOMAIN_LABELS[preset.domain]}
                      </p>
                      <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-secondary)] line-clamp-2">
                        &ldquo;{preset.rawText}&rdquo;
                      </p>
                      <div className="mt-3 flex items-center gap-4">
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => void handleRunPreset(preset)}
                          className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--accent-primary)] transition-colors hover:text-[var(--accent-primary-hover)] disabled:opacity-50"
                        >
                          <span>Load and audit</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() => {
                            const meta = PRESET_META[preset.id];
                            resetUpload();
                            setRawInput(preset.rawText);
                            setSelectedDomain(preset.domain);
                            setNewBriefTitle(meta?.projectTitle ?? preset.label);
                            setNewBriefClient(
                              meta?.clientName ?? preset.clientPersona
                            );
                          }}
                          className="text-[13px] font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
                        >
                          Paste only
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          </div>
        ) : (
          /* Active Workflow-First Studio Dashboard (Workspace IMMEDIATELY Above the Fold) */
          <>
            <div className="no-print space-y-4">
              {/* Row 1: Brief Identity + Core Client Workflow Actions */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  {isRenamingHeader ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        renameSavedBrief(
                          state.id,
                          draftHeaderTitle,
                          draftHeaderClient
                        );
                        setIsRenamingHeader(false);
                        showToast("Updated brief title");
                      }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        value={draftHeaderTitle}
                        onChange={(e) => setDraftHeaderTitle(e.target.value)}
                        aria-label="Edit project title"
                        autoFocus
                        maxLength={120}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setIsRenamingHeader(false);
                        }}
                        className="font-display rounded-[12px] border border-[var(--accent-primary)] bg-white px-3 py-1.5 text-[1.2rem] font-semibold tracking-[-0.02em] text-[var(--ink-primary)] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={draftHeaderClient}
                        onChange={(e) => setDraftHeaderClient(e.target.value)}
                        aria-label="Client name (optional)"
                        placeholder="Client name (optional)"
                        maxLength={120}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setIsRenamingHeader(false);
                        }}
                        className="rounded-[12px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13.5px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsRenamingHeader(false)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[var(--ink-muted)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <h1
                        onClick={() => {
                          setDraftHeaderTitle(state.briefSummary.projectTitle);
                          setDraftHeaderClient(state.clientName ?? "");
                          setIsRenamingHeader(true);
                        }}
                        title="Click to rename brief"
                        className="cursor-pointer font-display text-[1.55rem] sm:text-[1.85rem] font-semibold tracking-[-0.035em] leading-tight text-[var(--ink-primary)] transition-colors hover:text-[var(--accent-primary)]"
                      >
                        {state.briefSummary.projectTitle}
                      </h1>
                      {state.clientName && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-2.5 py-0.5 text-[12px] font-medium text-[var(--ink-secondary)]">
                          <User
                            className="h-3 w-3 text-[var(--ink-muted)]"
                            aria-hidden="true"
                          />
                          <span>{state.clientName}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDraftHeaderTitle(state.briefSummary.projectTitle);
                          setDraftHeaderClient(state.clientName ?? "");
                          setIsRenamingHeader(true);
                        }}
                        aria-label="Rename brief or set client name"
                        className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-1 text-[12px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--border-subtle)] hover:bg-white hover:text-[var(--ink-primary)]"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>Rename</span>
                      </button>
                    </div>
                  )}

                  <p className="text-[13px] text-[var(--ink-muted)] tabular-nums">
                    {DOMAIN_LABELS[state.domain]} · {state.messages.length}{" "}
                    {state.messages.length === 1 ? "message" : "messages"} ·{" "}
                    {state.mode === "mock"
                      ? "Deterministic demo verifier"
                      : "Live Gemini + verifier"}{" "}
                    · Saved in browser
                  </p>
                </div>

                {/* Mandatory Client-Handoff & Studio Workflow Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {stats.gapCount > 0 && (
                    <button
                      type="button"
                      data-tour="grill-btn"
                      onClick={() => setGrillModeOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white shadow-[var(--shadow-pill)] transition-[transform,opacity] duration-150 hover:opacity-90 active:scale-[0.98]"
                    >
                      <Flame
                        className="h-3.5 w-3.5 text-[#ffe81a]"
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">
                        Triage {stats.gapCount}{" "}
                        {stats.gapCount === 1 ? "gap" : "gaps"}
                      </span>
                    </button>
                  )}

                  {/* Promoted Core Required Step: Client Sign-Off */}
                  <button
                    type="button"
                    data-tour="signoff-btn"
                    onClick={() => setSignOffModalOpen(true)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold shadow-[var(--shadow-sm)] transition-[transform,opacity,background-color] duration-150 active:scale-[0.98] ${
                      state.signOff?.status === "approved" && signOffDigestValid
                        ? "bg-[#047857] text-white hover:bg-[#065f46]"
                        : state.signOff && !signOffDigestValid
                          ? "bg-[#b45309] text-white hover:bg-[#92400e]"
                          : "bg-[#2563eb] text-white hover:bg-[#1d4ed8]"
                    }`}
                  >
                    {state.signOff && !signOffDigestValid ? (
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {state.signOff?.status === "approved" &&
                      signOffDigestValid
                        ? `Signed off (${state.signOff.clientName ?? "Client"})`
                        : state.signOff && !signOffDigestValid
                          ? "Re-confirm sign-off"
                          : state.signOff?.status === "pending"
                            ? "Pending client sign-off"
                            : "Send for client sign-off"}
                    </span>
                  </button>

                  <div
                    data-tour="export-actions"
                    className="flex flex-wrap items-center gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => setIntegrationsModalOpen(true)}
                      title="Sync brief and checklist to Notion, Linear, or Slack"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-semibold text-[var(--ink-primary)] shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <Layers
                        className="h-3.5 w-3.5 text-[var(--ink-muted)]"
                        aria-hidden="true"
                      />
                      <span>Sync apps</span>
                    </button>

                    <ExportToolbar
                      state={state}
                      omitModalShortcuts
                      onOpenSignOffModal={() => setSignOffModalOpen(true)}
                      onOpenIntegrationsModal={() =>
                        setIntegrationsModalOpen(true)
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Compact Slim Scope Readiness Strip (Optional Expandable Charts) */}
              <div
                data-tour="readiness-strip"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-white px-4 py-2.5 shadow-[var(--shadow-xs)]"
              >
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-[20px] font-bold tracking-[-0.03em] text-[var(--ink-primary)] tabular-nums">
                      {state.readinessScore.percentage}%
                    </span>
                    <RiskBadge riskLevel={state.readinessScore.riskTier} />
                  </div>

                  {/* Slim Striped Progress Bar */}
                  <div
                    className="hidden sm:block h-2 w-28 overflow-hidden rounded-full bg-[var(--bg-subtle)]"
                    role="progressbar"
                    aria-valuenow={state.readinessScore.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Scope readiness ${state.readinessScore.percentage}%`}
                  >
                    <div
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        state.readinessScore.riskTier === "low"
                          ? "stripe-green"
                          : state.readinessScore.riskTier === "medium"
                            ? "stripe-amber"
                            : "stripe-pink"
                      }`}
                      style={{ width: `${state.readinessScore.percentage}%` }}
                    />
                  </div>

                  {/* Clickable Quick Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] tabular-nums">
                    {(
                      [
                        {
                          key: "confirmed" as const,
                          label: `${state.readinessScore.confirmedCount} Confirmed`,
                          dot: "bg-[#16a34a]",
                        },
                        {
                          key: "unclear" as const,
                          label: `${state.readinessScore.unclearCount} Unclear`,
                          dot: "bg-[#f59e0b]",
                        },
                        {
                          key: "missing" as const,
                          label: `${state.readinessScore.missingCount} Missing`,
                          dot: "bg-[#e11d48]",
                        },
                      ] as const
                    ).map((chip) => {
                      const active =
                        activeTab === "audit" && auditFilter === chip.key;
                      return (
                        <button
                          key={chip.key}
                          type="button"
                          onClick={() =>
                            handleSelectPipelineStage(
                              active ? "all" : chip.key
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition-colors ${
                            active
                              ? "border-[var(--bg-obsidian)] bg-[var(--bg-obsidian)] text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${chip.dot}`}
                            aria-hidden="true"
                          />
                          <span>{chip.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right: 1-Click Simulate Client Reply + Optional Visual Analytics Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  {canSimulateFirstReply && (
                    <button
                      type="button"
                      disabled={isReconciling}
                      onClick={handleSimulateReply}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#bfdbfe] bg-[#eef4ff] px-3 py-1.5 text-[12.5px] font-semibold text-[#1d4ed8] transition-colors hover:bg-[#dbeafe] disabled:opacity-50"
                    >
                      {isReconciling ? (
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <MessageSquarePlus
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isReconciling
                          ? "Reconciling..."
                          : "Simulate client reply"}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setAnalyticsExpanded((prev) => !prev)}
                    aria-expanded={analyticsExpanded}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors ${
                      analyticsExpanded
                        ? "border-[var(--bg-obsidian)] bg-[var(--bg-obsidian)] text-white"
                        : "border-[var(--border-subtle)] bg-white text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {analyticsExpanded ? "Hide charts" : "Analytics & charts"}
                    </span>
                    {analyticsExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Optional On-Demand Analytics & Spotlight Charts (Collapsed by default so work starts above the fold) */}
              {analyticsExpanded && (
                <div className="space-y-5 pt-1">
                  <ReadinessMeter
                    score={state.readinessScore}
                    checklist={state.checklist}
                    openQuestionsCount={stats.openQuestionsCount}
                    activeFilter={auditFilter}
                    onSelectStage={handleSelectPipelineStage}
                    onJumpTab={setActiveTab}
                    onOpenGrillMode={() => setGrillModeOpen(true)}
                  />
                  <JudgeSpotlightRow
                    state={state}
                    highlightedSpan={highlightedSpan}
                    isReconciling={isReconciling}
                    onHighlightQuote={highlightQuote}
                    onOpenGrillMode={() => setGrillModeOpen(true)}
                    onSimulateReply={(replyText) => {
                      void reconcileReply(replyText).then((summary) => {
                        if (summary) {
                          showToast(
                            `Reply reconciled: ${summary.resolvedCount} gaps resolved`
                          );
                        }
                      });
                    }}
                    onJumpTab={setActiveTab}
                  />
                </div>
              )}

              {/* Deterministic Contradiction & Scope-Tension Banner */}
              <ContradictionsBanner
                messages={state.messages}
                onHighlightQuote={(span) =>
                  highlightQuote(span, undefined, "unclear")
                }
              />

              {/* Post-Baseline Scope Diff / Change Order Banner */}
              {bannerChangeOrder && (
                <ChangeOrderBanner
                  state={state}
                  changeOrder={bannerChangeOrder}
                  onOpenModal={() => {
                    setSelectedChangeOrder(bannerChangeOrder);
                    setChangeOrderModalOpen(true);
                  }}
                  onDismiss={() => {
                    dismissChangeOrder(bannerChangeOrder.id, true);
                    showToast("Dismissed change order banner");
                  }}
                />
              )}

              {/* IMMEDIATELY ABOVE THE FOLD: 2-Column Split-Pane Workspace */}
              <div className="grid gap-5 lg:grid-cols-12 items-start">
                {/* Left Column: Locked Client Source X-Ray */}
                <div
                  data-tour="source-panel"
                  className="lg:col-span-5 xl:col-span-4"
                >
                  <SourcePanel
                    messages={state.messages}
                    auditItems={state.auditItems}
                    highlightedSpan={highlightedSpan}
                    onHighlightQuote={highlightQuote}
                    onClearHighlight={() => highlightQuote(null)}
                    replyReconcileSlot={
                      <ReplyReconcileBar
                        key={state.id}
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

                {/* Right Column: Directly Attached Tabs + Live Active Workspace */}
                <div className="lg:col-span-7 xl:col-span-8">
                  <div className="overflow-hidden rounded-[24px] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-xs)]">
                    {/* Attached Workspace Tab Bar — Always Visibly Connected to Panel Below */}
                    <div
                      data-tour="workspace-tabs"
                      role="tablist"
                      aria-label="Brief workspace views"
                      onKeyDown={(e) => {
                        const idx = tabs.findIndex((t) => t.id === activeTab);
                        if (idx === -1) return;
                        if (e.key === "ArrowRight") {
                          e.preventDefault();
                          const next = tabs[(idx + 1) % tabs.length];
                          setActiveTab(next.id);
                          document
                            .getElementById(`workspace-tab-${next.id}`)
                            ?.focus();
                        } else if (e.key === "ArrowLeft") {
                          e.preventDefault();
                          const prev =
                            tabs[(idx - 1 + tabs.length) % tabs.length];
                          setActiveTab(prev.id);
                          document
                            .getElementById(`workspace-tab-${prev.id}`)
                            ?.focus();
                        }
                      }}
                      className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/65 px-4 py-3 sm:px-5"
                    >
                      {tabs.map((tab) => {
                        const selected = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            id={`workspace-tab-${tab.id}`}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            aria-controls={`panel-${tab.id}`}
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13.5px] font-semibold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent-primary)] ${
                              selected
                                ? "bg-[var(--bg-obsidian)] text-white shadow-[var(--shadow-pill)]"
                                : "text-[var(--ink-secondary)] hover:bg-white hover:text-[var(--ink-primary)]"
                            }`}
                          >
                            {tab.icon}
                            <span>{tab.label}</span>
                            {typeof tab.count === "number" && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums leading-none ${
                                  selected
                                    ? "bg-white/20 text-white"
                                    : "bg-white text-[var(--ink-muted)]"
                                }`}
                              >
                                {tab.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Active Tab Panel Content */}
                    <div
                      role="tabpanel"
                      id={`panel-${activeTab}`}
                      aria-labelledby={`workspace-tab-${activeTab}`}
                      className="p-5 sm:p-6"
                    >
                      {isReconciling && (
                        <div
                          aria-live="polite"
                          className="mb-5 flex items-center gap-2.5 rounded-[14px] border border-[var(--status-clarified-border)] bg-[var(--status-clarified-bg)] px-4 py-2.5 text-[13px] font-medium text-[var(--status-clarified-text)]"
                        >
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>
                            Reconciling client reply and verifying new verbatim
                            quotes...
                          </span>
                        </div>
                      )}

                      {activeTab === "audit" && (
                        <AuditList
                          auditItems={state.auditItems}
                          highlightedSpan={highlightedSpan}
                          filter={auditFilter}
                          onFilterChange={setAuditFilter}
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

                      {activeTab === "estimates" && (
                        <EstimatePanel
                          state={state}
                          onUpdateConfig={updateEstimateConfig}
                          onUpdateItem={updateEstimateItem}
                          onAddItem={addEstimateItem}
                          onDeleteItem={deleteEstimateItem}
                          onLockBaseline={() => {
                            lockBaseline();
                            showToast(
                              "Baseline scope locked — future replies auto-diff for change orders"
                            );
                          }}
                          onUnlockBaseline={() => {
                            unlockBaseline();
                            showToast("Baseline scope unlocked");
                          }}
                          onOpenGrillMode={() => setGrillModeOpen(true)}
                          onOpenChangeOrder={(co) => {
                            setSelectedChangeOrder(co);
                            setChangeOrderModalOpen(true);
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Print-Only Ink-Friendly Client Brief */}
            <article className="hidden print-only space-y-6 p-4 text-black">
              <header className="border-b border-gray-300 pb-4">
                <p className="text-xs font-semibold text-gray-600">
                  BriefReady Project Brief · {DOMAIN_LABELS[state.domain]}
                </p>
                <h1 className="mt-1 text-2xl font-bold">
                  {state.briefSummary.projectTitle}
                </h1>
                <p className="mt-1 text-sm text-gray-700">
                  Scope Readiness: {state.readinessScore.percentage}% (
                  {state.readinessScore.riskTier.toUpperCase()} Risk) ·{" "}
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
                        ? ` (BLOCKED: ${item.blockedReason ?? "Pending confirmation"})`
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
                    None. All active requirements are confirmed.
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

              {estimatePrintSummary && estimatePrintSummary.items.length > 0 && (
                <section className="space-y-2 border-t border-gray-300 pt-4">
                  <h2 className="text-lg font-semibold">
                    Effort &amp; Cost Estimate (Freelancer-Estimated)
                  </h2>
                  <p className="text-xs text-gray-600">
                    Rate: {estimatePrintSummary.config.hourlyRate}{" "}
                    {estimatePrintSummary.config.currency}/hr · Contingency:{" "}
                    {estimatePrintSummary.config.contingencyPercent}% · Total:{" "}
                    {formatHourRange(
                      estimatePrintSummary.totalMinHours,
                      estimatePrintSummary.totalMaxHours
                    )}{" "}
                    (
                    {formatCurrencyRange(
                      estimatePrintSummary.totalMinCost,
                      estimatePrintSummary.totalMaxCost,
                      estimatePrintSummary.config.currency
                    )}
                    )
                  </p>
                  <ul className="list-disc pl-5 text-sm space-y-1">
                    {estimatePrintSummary.items.map((item) => (
                      <li key={item.id}>
                        {item.title} (
                        {formatHourRange(item.minHours, item.maxHours)} ·{" "}
                        {formatCurrencyRange(
                          item.minHours *
                            estimatePrintSummary.config.hourlyRate,
                          item.maxHours *
                            estimatePrintSummary.config.hourlyRate,
                          estimatePrintSummary.config.currency
                        )}
                        )
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {activeChangeOrders.length > 0 && (
                <section className="space-y-2 border-t border-gray-300 pt-4">
                  <h2 className="text-lg font-semibold">
                    Change Order Addendums
                  </h2>
                  {activeChangeOrders.map((co) => (
                    <div key={co.id} className="space-y-1 text-sm">
                      <p className="font-semibold">
                        {co.triggeredByMessageLabel} (+
                        {formatHourRange(
                          co.totalDeltaMinHours,
                          co.totalDeltaMaxHours
                        )}
                        {" · +"}
                        {formatCurrencyRange(
                          co.totalDeltaMinCost,
                          co.totalDeltaMaxCost,
                          estimatePrintSummary?.config.currency ?? "USD"
                        )}
                        )
                      </p>
                      <ul className="list-disc pl-5 space-y-0.5">
                        {co.changes.map((c) => (
                          <li key={c.id}>
                            {c.title}: &ldquo;{c.baselineText}&rdquo; → &ldquo;
                            {c.newRequestText}&rdquo;
                            {c.triggerQuote?.verified
                              ? ` [Quote: "${c.triggerQuote.quote}"]`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </section>
              )}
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

            {/* Client Sign-Off Portal Modal */}
            <SignOffModal
              open={signOffModalOpen}
              state={state}
              digestValid={signOffDigestValid}
              onClose={() => setSignOffModalOpen(false)}
              onCreatedLink={(meta) => {
                attachSignOffMetadata(meta);
                showToast("Client sign-off portal link created");
              }}
              onApplyReceipt={applySignedClientReceipt}
            />

            {/* Workspace Integrations Modal (Notion, Linear, Slack) */}
            <IntegrationsModal
              open={integrationsModalOpen}
              state={state}
              onClose={() => setIntegrationsModalOpen(false)}
            />

            {/* Diffed Change-Order Modal */}
            <ChangeOrderModal
              open={changeOrderModalOpen}
              state={state}
              changeOrder={selectedChangeOrder ?? bannerChangeOrder}
              onClose={() => setChangeOrderModalOpen(false)}
              onHighlightQuote={(span) =>
                highlightQuote(span, undefined, "unclear")
              }
              onRelockBaseline={() => {
                lockBaseline();
                showToast("Updated locked baseline to latest scope");
              }}
            />

            {/* Interactive Spotlight Walkthrough Tutorial */}
            <GuidedTour
              open={tourOpen}
              steps={DASHBOARD_TOUR_STEPS}
              onClose={() => setTourOpen(false)}
            />
          </>
        )}
      </main>

      {/* Saved Local Briefs Workspace Drawer */}
      <WorkspaceHistoryDrawer
        open={historyDrawerOpen}
        briefs={savedBriefs}
        activeBriefId={state?.id ?? null}
        onClose={() => setHistoryDrawerOpen(false)}
        onCreateNewBrief={startNewBriefFlow}
        onSelectBrief={(id) => {
          const switched = switchSavedBrief(id);
          if (switched) {
            if (window.location.hash.startsWith(SNAPSHOT_HASH_PREFIX)) {
              window.history.replaceState(null, "", window.location.pathname);
            }
            showToast("Switched active client brief");
          }
        }}
        onRenameBrief={(id, title, client) => {
          renameSavedBrief(id, title, client);
          showToast("Updated brief title");
        }}
        onDeleteBrief={deleteSavedBrief}
        onTriggerImport={() => {
          setHistoryDrawerOpen(false);
          fileInputRef.current?.click();
        }}
      />

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--status-confirmed-text)] shadow-[var(--shadow-sm)]"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-canvas)] p-8">
          <div className="mx-auto max-w-[1440px] h-64 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-white" />
        </div>
      }
    >
      <DashboardStudioInner />
    </Suspense>
  );
}
