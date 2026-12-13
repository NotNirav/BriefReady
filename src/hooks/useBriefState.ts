"use client";

import { useCallback, useEffect, useState } from "react";
import {
  API_ROUTES,
  ApiErrorResponseSchema,
  TO_BE_CONFIRMED,
} from "@/lib/core/apiContracts";
import {
  buildDeterministicEstimates,
  DEFAULT_ESTIMATE_CONFIG,
} from "@/lib/core/estimator";
import { calculateReadiness } from "@/lib/core/readiness";
import {
  type AuditItem,
  type BriefState,
  BriefStateSchema,
  type BriefSummary,
  type ChangeOrderDraft,
  type ChecklistItem,
  type EstimateConfig,
  type EstimateItem,
  type MediaMetadata,
  type ProjectDomain,
  type QuoteSpan,
  ReconcileResponseSchema,
  type ReconciliationSummary,
  type RequirementCategory,
  type RequirementStatus,
  type SignOffMetadata,
} from "@/lib/core/schemas";
import {
  computeScopeDiff,
  createBaselineSnapshot,
} from "@/lib/core/scopeDiff";
import {
  applyClientSignOffToState,
  type ClientRecordedResponse,
  computeBriefDigest,
} from "@/lib/core/signoff";

export const BRIEFREADY_STORAGE_KEY = "briefready_session_v1";
export const BRIEFREADY_HISTORY_KEY = "briefready_history_v1";
export const MAX_SAVED_BRIEFS = 30;
export const MAX_UNDO_STEPS = 30;

export function applyBriefRename(
  brief: BriefState,
  projectTitle: string,
  clientName?: string
): BriefState {
  const cleanTitle = projectTitle.trim();
  const cleanClient = clientName?.trim();
  const nextTitle = cleanTitle || brief.briefSummary.projectTitle;
  return {
    ...brief,
    clientName: cleanClient || undefined,
    updatedAt: new Date().toISOString(),
    briefSummary: {
      ...brief.briefSummary,
      projectTitle: nextTitle,
    },
  };
}

export function upsertSavedBrief(
  history: BriefState[],
  next: BriefState,
  maxItems: number = MAX_SAVED_BRIEFS
): BriefState[] {
  const filtered = history.filter((item) => item.id !== next.id);
  const sorted = [next, ...filtered].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  return sorted.slice(0, maxItems);
}

export function removeSavedBrief(
  history: BriefState[],
  id: string
): BriefState[] {
  return history.filter((item) => item.id !== id);
}

export type WorkspaceTab =
  | "audit"
  | "brief"
  | "checklist"
  | "questions"
  | "estimates";

export interface HighlightedSpan extends QuoteSpan {
  itemId?: string;
  status?: RequirementStatus;
  nonce?: number;
}

const CATEGORY_TO_SUMMARY_KEY: Record<
  RequirementCategory,
  Exclude<keyof BriefSummary, "projectTitle">
> = {
  deliverables: "deliverables",
  features: "features",
  constraints: "constraints",
  timeline: "timeline",
  responsibilities: "responsibilities",
  definition_of_done: "definitionOfDone",
};

function mergeSummaryValue(current: string, addition: string): string {
  const cleanAddition = addition.trim();
  if (!cleanAddition) {
    return current;
  }
  const trimmed = current.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === TO_BE_CONFIRMED.toLowerCase()
  ) {
    return cleanAddition;
  }
  if (trimmed.toLowerCase().includes(cleanAddition.toLowerCase())) {
    return current;
  }
  return `${trimmed}; ${cleanAddition}`;
}

function recomputeChecklistBlockers(
  checklist: ChecklistItem[],
  auditItems: AuditItem[],
  clarifiedByFreelancerIds: Set<string> = new Set()
): ChecklistItem[] {
  const byId = new Map(auditItems.map((item) => [item.id, item]));

  return checklist.map((chk) => {
    if (chk.blockedByAuditItemIds.length === 0) {
      return chk;
    }

    const remainingBlockers = chk.blockedByAuditItemIds.filter((blockerId) => {
      const target = byId.get(blockerId);
      return target ? !target.dismissed && target.status !== "confirmed" : false;
    });

    const newlyUnblocked = chk.blocked && remainingBlockers.length === 0;
    const resolvedByFreelancer = chk.blockedByAuditItemIds.some((id) =>
      clarifiedByFreelancerIds.has(id)
    );

    return {
      ...chk,
      blocked: remainingBlockers.length > 0,
      blockedByAuditItemIds: remainingBlockers,
      blockedReason: remainingBlockers.length > 0 ? chk.blockedReason : null,
      provenance:
        newlyUnblocked && chk.provenance === "to_be_confirmed"
          ? resolvedByFreelancer
            ? "freelancer_clarified"
            : "client_quoted"
          : chk.provenance,
    };
  });
}

export function applyAuditItemUpdate(
  state: BriefState,
  itemId: string,
  patch: Partial<
    Pick<
      AuditItem,
      | "title"
      | "detail"
      | "status"
      | "provenance"
      | "riskLevel"
      | "riskRationale"
      | "clarifyingQuestion"
      | "freelancerNote"
      | "dismissed"
    >
  >
): BriefState {
  const updatedItems = state.auditItems.map((item) => {
    if (item.id !== itemId) return item;
    const nextStatus = patch.status ?? item.status;
    let nextProvenance = patch.provenance ?? item.provenance;
    if (
      patch.detail !== undefined &&
      patch.detail !== item.detail &&
      patch.provenance === undefined &&
      item.provenance === "to_be_confirmed" &&
      nextStatus === "confirmed"
    ) {
      nextProvenance = "freelancer_clarified";
    }
    return {
      ...item,
      ...patch,
      status: nextStatus,
      provenance: nextProvenance,
    };
  });

  const updatedChecklist = recomputeChecklistBlockers(
    state.checklist,
    updatedItems
  );

  const next: BriefState = {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
  };
  return state.estimateItems !== undefined ? syncStateEstimates(next) : next;
}

export function syncStateEstimates(state: BriefState): BriefState {
  const config = state.estimateConfig ?? DEFAULT_ESTIMATE_CONFIG;
  const summary = buildDeterministicEstimates(
    state.auditItems,
    state.checklist,
    state.domain,
    config,
    state.estimateItems ?? []
  );
  return {
    ...state,
    estimateConfig: config,
    estimateItems: summary.items,
  };
}

export function applyEstimateConfigUpdate(
  state: BriefState,
  patch: Partial<EstimateConfig>
): BriefState {
  const prevConfig = state.estimateConfig ?? DEFAULT_ESTIMATE_CONFIG;
  const nextConfig: EstimateConfig = {
    hourlyRate:
      patch.hourlyRate !== undefined
        ? Math.min(10000, Math.max(0, Number(patch.hourlyRate) || 0))
        : prevConfig.hourlyRate,
    currency: patch.currency ?? prevConfig.currency,
    contingencyPercent:
      patch.contingencyPercent !== undefined
        ? Math.min(100, Math.max(0, Number(patch.contingencyPercent) || 0))
        : prevConfig.contingencyPercent,
  };

  const summary = buildDeterministicEstimates(
    state.auditItems,
    state.checklist,
    state.domain,
    nextConfig,
    state.estimateItems ?? []
  );

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    estimateConfig: nextConfig,
    estimateItems: summary.items,
  };
}

export function applyEstimateItemUpdate(
  state: BriefState,
  itemId: string,
  patch: Partial<
    Pick<EstimateItem, "title" | "minHours" | "maxHours" | "rationale" | "category">
  >
): BriefState {
  const synced = syncStateEstimates(state);
  const currentItems = synced.estimateItems ?? [];
  const nextItems = currentItems.map((item) => {
    if (item.id !== itemId) return item;
    const nextMin =
      patch.minHours !== undefined
        ? Math.min(10000, Math.max(0, Number(patch.minHours) || 0))
        : item.minHours;
    const rawMax =
      patch.maxHours !== undefined
        ? Math.min(10000, Math.max(0, Number(patch.maxHours) || 0))
        : item.maxHours;
    const nextMax = Math.max(nextMin, rawMax);

    return {
      ...item,
      ...patch,
      title: patch.title !== undefined ? patch.title.trim() || item.title : item.title,
      rationale:
        patch.rationale !== undefined
          ? patch.rationale.trim() || item.rationale
          : item.rationale,
      minHours: nextMin,
      maxHours: nextMax,
      provenance: "freelancer_estimated" as const,
      customOverride: true,
    };
  });

  return {
    ...synced,
    updatedAt: new Date().toISOString(),
    estimateItems: nextItems,
  };
}

export function applyEstimateItemAdd(
  state: BriefState,
  input: {
    title: string;
    category: RequirementCategory;
    minHours: number;
    maxHours: number;
    rationale?: string;
  }
): BriefState {
  const cleanTitle = input.title.trim();
  if (!cleanTitle) return state;

  const synced = syncStateEstimates(state);
  const minHours = Math.min(10000, Math.max(0, Number(input.minHours) || 0));
  const maxHours = Math.min(
    10000,
    Math.max(minHours, Number(input.maxHours) || minHours)
  );

  const newItem: EstimateItem = {
    id: `est-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceAuditItemId: null,
    title: cleanTitle,
    category: input.category,
    rationale: input.rationale?.trim() || "Custom freelancer milestone estimate",
    minHours,
    maxHours,
    provenance: "freelancer_estimated",
    customOverride: true,
  };

  return {
    ...synced,
    updatedAt: new Date().toISOString(),
    estimateItems: [...(synced.estimateItems ?? []), newItem],
  };
}

export function applyEstimateItemDelete(
  state: BriefState,
  itemId: string
): BriefState {
  const synced = syncStateEstimates(state);
  return {
    ...synced,
    updatedAt: new Date().toISOString(),
    estimateItems: (synced.estimateItems ?? []).filter(
      (item) => item.id !== itemId
    ),
  };
}

export function applyLockBaseline(state: BriefState): BriefState {
  const synced = syncStateEstimates(state);
  const snapshot = createBaselineSnapshot(synced);
  return {
    ...synced,
    updatedAt: new Date().toISOString(),
    baselineSnapshot: snapshot,
  };
}

export function applyUnlockBaseline(state: BriefState): BriefState {
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    baselineSnapshot: null,
  };
}

export function applyPostReconcileDiff(updatedState: BriefState): {
  state: BriefState;
  latestChangeOrder: ChangeOrderDraft | null;
} {
  const synced = syncStateEstimates(updatedState);
  if (!synced.baselineSnapshot) {
    return { state: synced, latestChangeOrder: null };
  }

  const diff = computeScopeDiff(synced.baselineSnapshot, synced);
  if (!diff) {
    return { state: synced, latestChangeOrder: null };
  }

  const existing = synced.changeOrders ?? [];
  const filtered = existing.filter((co) => co.id !== diff.id);
  const nextOrders = [diff, ...filtered];

  return {
    state: {
      ...synced,
      changeOrders: nextOrders,
    },
    latestChangeOrder: diff,
  };
}

export function applyDismissChangeOrder(
  state: BriefState,
  changeOrderId: string,
  dismissed = true
): BriefState {
  const current = state.changeOrders ?? [];
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    changeOrders: current.map((co) =>
      co.id === changeOrderId ? { ...co, dismissed } : co
    ),
  };
}

export function applyBriefSectionUpdate(
  state: BriefState,
  section: keyof BriefSummary,
  value: string
): BriefState {
  const nextVal = value.trim() || TO_BE_CONFIRMED;
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    briefSummary: {
      ...state.briefSummary,
      [section]: nextVal,
    },
  };
}

export function applyChecklistToggle(
  state: BriefState,
  checklistId: string
): BriefState {
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    checklist: state.checklist.map((item) =>
      item.id === checklistId ? { ...item, completed: !item.completed } : item
    ),
  };
}

export function applyChecklistUpdate(
  state: BriefState,
  checklistId: string,
  patch: Partial<Pick<ChecklistItem, "title" | "category" | "blocked">>
): BriefState {
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    checklist: state.checklist.map((item) => {
      if (item.id !== checklistId) return item;
      const nextBlocked = patch.blocked ?? item.blocked;
      return {
        ...item,
        ...patch,
        blocked: nextBlocked,
        blockedReason: nextBlocked ? item.blockedReason : null,
      };
    }),
  };
}

export function applyChecklistAdd(
  state: BriefState,
  title: string,
  category: RequirementCategory
): BriefState {
  const trimmed = title.trim();
  if (!trimmed) return state;

  const newItem: ChecklistItem = {
    id: `chk-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: trimmed,
    category,
    completed: false,
    blocked: false,
    blockedByAuditItemIds: [],
    blockedReason: null,
    provenance: "freelancer_clarified",
  };

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    checklist: [...state.checklist, newItem],
  };
}

export function applyChecklistDelete(
  state: BriefState,
  checklistId: string
): BriefState {
  return {
    ...state,
    updatedAt: new Date().toISOString(),
    checklist: state.checklist.filter((item) => item.id !== checklistId),
  };
}

export function applyGrillClarify(
  state: BriefState,
  itemId: string,
  answerText: string
): BriefState {
  const cleanAnswer = answerText.trim();
  if (!cleanAnswer) return state;

  let targetCategory: RequirementCategory | null = null;

  const updatedItems: AuditItem[] = state.auditItems.map((item) => {
    if (item.id !== itemId) return item;
    targetCategory = item.category;
    return {
      ...item,
      detail: cleanAnswer,
      status: "confirmed",
      provenance: "freelancer_clarified",
      freelancerNote: cleanAnswer,
      clarifyingQuestion: null,
      dismissed: false,
    };
  });

  const updatedChecklist = recomputeChecklistBlockers(
    state.checklist,
    updatedItems,
    new Set([itemId])
  );

  let updatedSummary = state.briefSummary;
  if (targetCategory) {
    const summaryKey = CATEGORY_TO_SUMMARY_KEY[targetCategory];
    updatedSummary = {
      ...state.briefSummary,
      [summaryKey]: mergeSummaryValue(state.briefSummary[summaryKey], cleanAnswer),
    };
  }

  const next: BriefState = {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    briefSummary: updatedSummary,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
  };
  return state.estimateItems !== undefined ? syncStateEstimates(next) : next;
}

export function applyGrillQueueQuestion(
  state: BriefState,
  itemId: string,
  customQuestion?: string
): BriefState {
  const updatedItems: AuditItem[] = state.auditItems.map((item) => {
    if (item.id !== itemId) return item;
    const nextQuestion =
      customQuestion?.trim() ||
      item.clarifyingQuestion ||
      `Could you confirm details for "${item.title}"?`;
    return {
      ...item,
      status: item.status === "confirmed" ? "unclear" : item.status,
      provenance: "to_be_confirmed",
      clarifyingQuestion: nextQuestion,
      dismissed: false,
    };
  });

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    readinessScore: calculateReadiness(updatedItems),
  };
}

export function applyAuditItemDismiss(
  state: BriefState,
  itemId: string,
  dismissed = true
): BriefState {
  const updatedItems = state.auditItems.map((item) =>
    item.id === itemId ? { ...item, dismissed } : item
  );
  const updatedChecklist = recomputeChecklistBlockers(
    state.checklist,
    updatedItems
  );

  const next: BriefState = {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
  };
  return state.estimateItems !== undefined ? syncStateEstimates(next) : next;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const json = await response.json();
    const parsed = ApiErrorResponseSchema.safeParse(json);
    if (parsed.success) {
      return parsed.data.error;
    }
  } catch {
    // ignore JSON parse failure
  }
  return `Request failed with status ${response.status}.`;
}

export function useBriefState() {
  const [state, setState] = useState<BriefState | null>(null);
  const [savedBriefs, setSavedBriefs] = useState<BriefState[]>([]);
  const [isSharedSnapshot, setIsSharedSnapshot] = useState(false);
  const [past, setPast] = useState<BriefState[]>([]);
  const [future, setFuture] = useState<BriefState[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [highlightedSpan, setHighlightedSpan] =
    useState<HighlightedSpan | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("audit");
  const [isLoading, setIsLoading] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reconciliationSummary, setReconciliationSummary] =
    useState<ReconciliationSummary | null>(null);
  const [grillModeOpen, setGrillModeOpen] = useState(false);
  const [activeChangeOrderId, setActiveChangeOrderId] = useState<string | null>(
    null
  );
  const [signOffDigestValid, setSignOffDigestValid] = useState(true);

  useEffect(() => {
    let active = true;
    if (!state?.signOff) {
      setSignOffDigestValid(true);
      return;
    }
    void computeBriefDigest(state).then((digest) => {
      if (active && state.signOff) {
        setSignOffDigestValid(digest === state.signOff.briefDigest);
      }
    });
    return () => {
      active = false;
    };
  }, [state]);

  // Restore session & saved workspace history from localStorage on client mount
  useEffect(() => {
    try {
      const rawHistory = window.localStorage.getItem(BRIEFREADY_HISTORY_KEY);
      if (rawHistory) {
        const parsedHist = JSON.parse(rawHistory);
        if (Array.isArray(parsedHist)) {
          const validHistory = parsedHist
            .map((entry) => BriefStateSchema.safeParse(entry))
            .filter((res) => res.success)
            .map((res) => res.data)
            .slice(0, MAX_SAVED_BRIEFS);
          setSavedBriefs(validHistory);
        }
      }

      const saved = window.localStorage.getItem(BRIEFREADY_STORAGE_KEY);
      if (saved) {
        const parsedJson = JSON.parse(saved);
        const validated = BriefStateSchema.safeParse(parsedJson);
        if (validated.success) {
          setState(validated.data);
          setSavedBriefs((prev) => upsertSavedBrief(prev, validated.data));
        } else {
          window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
        }
      }
    } catch {
      try {
        window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist session changes automatically to localStorage (unless viewing a read-only shared snapshot)
  useEffect(() => {
    if (!hydrated || isSharedSnapshot) return;
    try {
      if (state) {
        window.localStorage.setItem(
          BRIEFREADY_STORAGE_KEY,
          JSON.stringify(state)
        );
        setSavedBriefs((prev) => {
          const next = upsertSavedBrief(prev, state);
          try {
            window.localStorage.setItem(
              BRIEFREADY_HISTORY_KEY,
              JSON.stringify(next)
            );
          } catch {
            // ignore storage quota errors
          }
          return next;
        });
      } else {
        window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [state, hydrated, isSharedSnapshot]);

  const highlightQuote = useCallback(
    (span: QuoteSpan | null, itemId?: string, status?: RequirementStatus) => {
      if (!span) {
        setHighlightedSpan(null);
        return;
      }
      setHighlightedSpan({
        ...span,
        itemId,
        status,
        nonce: Date.now(),
      });
    },
    []
  );

  const clearError = useCallback(() => setError(null), []);

  const clearSession = useCallback(() => {
    setState(null);
    setPast([]);
    setFuture([]);
    setIsSharedSnapshot(false);
    setHighlightedSpan(null);
    setReconciliationSummary(null);
    setError(null);
    setGrillModeOpen(false);
    setActiveChangeOrderId(null);
    setActiveTab("audit");
    try {
      window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const commitWithHistory = useCallback(
    (updater: (prev: BriefState) => BriefState) => {
      setState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (next === prev) return prev;
        setPast((history) => [...history.slice(-(MAX_UNDO_STEPS - 1)), prev]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0 || !state) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((prevFuture) => [state, ...prevFuture.slice(0, MAX_UNDO_STEPS - 1)]);
      setState(previous);
      setHighlightedSpan(null);
      return prevPast.slice(0, -1);
    });
  }, [state]);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0 || !state) return prevFuture;
      const [next, ...rest] = prevFuture;
      setPast((prevPast) => [...prevPast.slice(-(MAX_UNDO_STEPS - 1)), state]);
      setState(next);
      setHighlightedSpan(null);
      return rest;
    });
  }, [state]);

  const loadImportedState = useCallback(
    (imported: BriefState, options?: { readOnlySnapshot?: boolean }) => {
      setPast([]);
      setFuture([]);
      setError(null);
      setReconciliationSummary(null);
      setHighlightedSpan(null);
      setGrillModeOpen(false);
      setActiveTab("audit");
      setIsSharedSnapshot(Boolean(options?.readOnlySnapshot));
      setState(imported);
    },
    []
  );

  const cloneSnapshotToEditable = useCallback(() => {
    setIsSharedSnapshot(false);
    setState((prev) =>
      prev
        ? {
            ...prev,
            id: `brief_${Date.now()}`,
            updatedAt: new Date().toISOString(),
          }
        : prev
    );
  }, []);

  const switchSavedBrief = useCallback(
    (id: string): boolean => {
      const target = savedBriefs.find((b) => b.id === id);
      if (!target) return false;
      setIsSharedSnapshot(false);
      setPast([]);
      setFuture([]);
      setError(null);
      setReconciliationSummary(null);
      setHighlightedSpan(null);
      setGrillModeOpen(false);
      setActiveTab("audit");
      setState(target);
      return true;
    },
    [savedBriefs]
  );

  const deleteSavedBrief = useCallback(
    (id: string) => {
      setSavedBriefs((prev) => {
        const next = removeSavedBrief(prev, id);
        try {
          window.localStorage.setItem(
            BRIEFREADY_HISTORY_KEY,
            JSON.stringify(next)
          );
        } catch {
          // ignore storage errors
        }
        return next;
      });
      if (state?.id === id) {
        clearSession();
      }
    },
    [state?.id, clearSession]
  );

  const renameSavedBrief = useCallback(
    (id: string, projectTitle: string, clientName?: string) => {
      if (!projectTitle.trim() && !clientName?.trim()) return;
      if (state?.id === id && !isSharedSnapshot) {
        commitWithHistory((prev) =>
          applyBriefRename(prev, projectTitle, clientName)
        );
        return;
      }
      setSavedBriefs((prev) => {
        const next = prev.map((brief) =>
          brief.id === id
            ? applyBriefRename(brief, projectTitle, clientName)
            : brief
        );
        try {
          window.localStorage.setItem(
            BRIEFREADY_HISTORY_KEY,
            JSON.stringify(next)
          );
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [state?.id, isSharedSnapshot, commitWithHistory]
  );

  const runAudit = useCallback(
    async (
      rawText: string,
      domain: ProjectDomain,
      mediaMetadata?: MediaMetadata,
      meta?: { projectTitle?: string; clientName?: string }
    ): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      setReconciliationSummary(null);
      setHighlightedSpan(null);

      try {
        const response = await fetch(API_ROUTES.AUDIT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawText, domain, mediaMetadata }),
        });

        if (!response.ok) {
          const msg = await parseErrorMessage(response);
          setError(msg);
          return false;
        }

        const json = await response.json();
        const validated = BriefStateSchema.safeParse(json);
        if (!validated.success) {
          setError("Received an invalid brief payload from the server.");
          return false;
        }

        let nextState = validated.data;
        if (meta?.projectTitle?.trim() || meta?.clientName?.trim()) {
          nextState = applyBriefRename(
            nextState,
            meta.projectTitle?.trim() || nextState.briefSummary.projectTitle,
            meta.clientName?.trim()
          );
        }

        setIsSharedSnapshot(false);
        setPast([]);
        setFuture([]);
        setState(nextState);
        setActiveTab("audit");
        return true;
      } catch {
        setError("Network error while auditing client message. Please try again.");
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const reconcileReply = useCallback(
    async (replyText: string, mediaMetadata?: MediaMetadata): Promise<ReconciliationSummary | null> => {
      if (!state) return null;
      setIsReconciling(true);
      setError(null);

      try {
        const response = await fetch(API_ROUTES.RECONCILE, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentState: state, replyText, mediaMetadata }),
        });

        if (!response.ok) {
          const msg = await parseErrorMessage(response);
          setError(msg);
          return null;
        }

        const json = await response.json();
        const validated = ReconcileResponseSchema.safeParse(json);
        if (!validated.success) {
          setError("Received an invalid reconciliation payload from the server.");
          return null;
        }

        setPast((prevPast) => [...prevPast.slice(-(MAX_UNDO_STEPS - 1)), state]);
        setFuture([]);
        const diffed = applyPostReconcileDiff(validated.data.updatedState);
        setState(diffed.state);
        if (diffed.latestChangeOrder) {
          setActiveChangeOrderId(diffed.latestChangeOrder.id);
        }
        setReconciliationSummary(validated.data.reconciliationSummary);
        setHighlightedSpan(null);
        return validated.data.reconciliationSummary;
      } catch {
        setError(
          "Network error while reconciling client reply. Please try again."
        );
        return null;
      } finally {
        setIsReconciling(false);
      }
    },
    [state]
  );

  const updateAuditItem = useCallback(
    (
      itemId: string,
      patch: Parameters<typeof applyAuditItemUpdate>[2]
    ) => {
      commitWithHistory((prev) => applyAuditItemUpdate(prev, itemId, patch));
    },
    [commitWithHistory]
  );

  const updateBriefSection = useCallback(
    (section: keyof BriefSummary, value: string) => {
      commitWithHistory((prev) => applyBriefSectionUpdate(prev, section, value));
    },
    [commitWithHistory]
  );

  const toggleChecklistItem = useCallback(
    (checklistId: string) => {
      commitWithHistory((prev) => applyChecklistToggle(prev, checklistId));
    },
    [commitWithHistory]
  );

  const updateChecklistItem = useCallback(
    (
      checklistId: string,
      patch: Parameters<typeof applyChecklistUpdate>[2]
    ) => {
      commitWithHistory((prev) =>
        applyChecklistUpdate(prev, checklistId, patch)
      );
    },
    [commitWithHistory]
  );

  const addChecklistItem = useCallback(
    (title: string, category: RequirementCategory) => {
      commitWithHistory((prev) => applyChecklistAdd(prev, title, category));
    },
    [commitWithHistory]
  );

  const deleteChecklistItem = useCallback(
    (checklistId: string) => {
      commitWithHistory((prev) => applyChecklistDelete(prev, checklistId));
    },
    [commitWithHistory]
  );

  const resolveViaGrillMode = useCallback(
    (itemId: string, answerText: string) => {
      commitWithHistory((prev) => applyGrillClarify(prev, itemId, answerText));
    },
    [commitWithHistory]
  );

  const queueViaGrillMode = useCallback(
    (itemId: string, customQuestion?: string) => {
      commitWithHistory((prev) =>
        applyGrillQueueQuestion(prev, itemId, customQuestion)
      );
    },
    [commitWithHistory]
  );

  const dismissAuditItem = useCallback(
    (itemId: string, dismissed = true) => {
      commitWithHistory((prev) => applyAuditItemDismiss(prev, itemId, dismissed));
    },
    [commitWithHistory]
  );

  const updateEstimateConfig = useCallback(
    (patch: Partial<EstimateConfig>) => {
      commitWithHistory((prev) => applyEstimateConfigUpdate(prev, patch));
    },
    [commitWithHistory]
  );

  const updateEstimateItem = useCallback(
    (
      itemId: string,
      patch: Parameters<typeof applyEstimateItemUpdate>[2]
    ) => {
      commitWithHistory((prev) => applyEstimateItemUpdate(prev, itemId, patch));
    },
    [commitWithHistory]
  );

  const addEstimateItem = useCallback(
    (input: Parameters<typeof applyEstimateItemAdd>[1]) => {
      commitWithHistory((prev) => applyEstimateItemAdd(prev, input));
    },
    [commitWithHistory]
  );

  const deleteEstimateItem = useCallback(
    (itemId: string) => {
      commitWithHistory((prev) => applyEstimateItemDelete(prev, itemId));
    },
    [commitWithHistory]
  );

  const lockBaseline = useCallback(() => {
    commitWithHistory((prev) => applyLockBaseline(prev));
  }, [commitWithHistory]);

  const unlockBaseline = useCallback(() => {
    commitWithHistory((prev) => applyUnlockBaseline(prev));
  }, [commitWithHistory]);

  const dismissChangeOrder = useCallback(
    (changeOrderId: string, dismissed = true) => {
      commitWithHistory((prev) =>
        applyDismissChangeOrder(prev, changeOrderId, dismissed)
      );
      setActiveChangeOrderId((curr) => (curr === changeOrderId ? null : curr));
    },
    [commitWithHistory]
  );

  const attachSignOffMetadata = useCallback((meta: SignOffMetadata) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            signOff: meta,
          }
        : prev
    );
  }, []);

  const applySignedClientReceipt = useCallback(
    async (
      submission: ClientRecordedResponse,
      meta: Pick<SignOffMetadata, "token" | "reviewUrl" | "createdAt" | "expiresAt">,
      targetBriefId?: string
    ): Promise<{ resolvedCount: number; unblockedCount: number } | null> => {
      const target =
        targetBriefId && state?.id !== targetBriefId
          ? savedBriefs.find((b) => b.id === targetBriefId) ?? state
          : state;

      if (!target) return null;

      const result = await applyClientSignOffToState(target, submission, meta);
      setPast((history) => [...history.slice(-(MAX_UNDO_STEPS - 1)), target]);
      setFuture([]);
      setIsSharedSnapshot(false);
      setState(result.updatedState);
      setHighlightedSpan(null);
      return {
        resolvedCount: result.resolvedCount,
        unblockedCount: result.unblockedCount,
      };
    },
    [state, savedBriefs]
  );

  return {
    state,
    savedBriefs,
    isSharedSnapshot,
    signOffDigestValid,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    hydrated,
    highlightedSpan,
    setHighlightedSpan,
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
    setActiveChangeOrderId,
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
  };
}
