"use client";

import { useCallback, useEffect, useState } from "react";
import {
  API_ROUTES,
  ApiErrorResponseSchema,
  TO_BE_CONFIRMED,
} from "@/lib/apiContracts";
import { calculateReadiness } from "@/lib/readiness";
import {
  type AuditItem,
  type BriefState,
  BriefStateSchema,
  type BriefSummary,
  type ChecklistItem,
  type ProjectDomain,
  type QuoteSpan,
  ReconcileResponseSchema,
  type ReconciliationSummary,
  type RequirementCategory,
  type RequirementStatus,
} from "@/lib/schemas";

export const BRIEFREADY_STORAGE_KEY = "briefready_session_v1";

export type WorkspaceTab = "audit" | "brief" | "checklist" | "questions";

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

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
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

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    briefSummary: updatedSummary,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
  };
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

  return {
    ...state,
    updatedAt: new Date().toISOString(),
    auditItems: updatedItems,
    checklist: updatedChecklist,
    readinessScore: calculateReadiness(updatedItems),
  };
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

  // Restore session from localStorage on client mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BRIEFREADY_STORAGE_KEY);
      if (saved) {
        const parsedJson = JSON.parse(saved);
        const validated = BriefStateSchema.safeParse(parsedJson);
        if (validated.success) {
          setState(validated.data);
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

  // Persist session changes automatically to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (state) {
        window.localStorage.setItem(
          BRIEFREADY_STORAGE_KEY,
          JSON.stringify(state)
        );
      } else {
        window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [state, hydrated]);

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
    setHighlightedSpan(null);
    setReconciliationSummary(null);
    setError(null);
    setGrillModeOpen(false);
    setActiveTab("audit");
    try {
      window.localStorage.removeItem(BRIEFREADY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const runAudit = useCallback(
    async (rawText: string, domain: ProjectDomain): Promise<boolean> => {
      setIsLoading(true);
      setError(null);
      setReconciliationSummary(null);
      setHighlightedSpan(null);

      try {
        const response = await fetch(API_ROUTES.AUDIT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rawText, domain }),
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

        setState(validated.data);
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
    async (replyText: string): Promise<ReconciliationSummary | null> => {
      if (!state) return null;
      setIsReconciling(true);
      setError(null);

      try {
        const response = await fetch(API_ROUTES.RECONCILE, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentState: state, replyText }),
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

        setState(validated.data.updatedState);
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
      setState((prev) => (prev ? applyAuditItemUpdate(prev, itemId, patch) : prev));
    },
    []
  );

  const updateBriefSection = useCallback(
    (section: keyof BriefSummary, value: string) => {
      setState((prev) =>
        prev ? applyBriefSectionUpdate(prev, section, value) : prev
      );
    },
    []
  );

  const toggleChecklistItem = useCallback((checklistId: string) => {
    setState((prev) =>
      prev ? applyChecklistToggle(prev, checklistId) : prev
    );
  }, []);

  const updateChecklistItem = useCallback(
    (
      checklistId: string,
      patch: Parameters<typeof applyChecklistUpdate>[2]
    ) => {
      setState((prev) =>
        prev ? applyChecklistUpdate(prev, checklistId, patch) : prev
      );
    },
    []
  );

  const addChecklistItem = useCallback(
    (title: string, category: RequirementCategory) => {
      setState((prev) =>
        prev ? applyChecklistAdd(prev, title, category) : prev
      );
    },
    []
  );

  const deleteChecklistItem = useCallback((checklistId: string) => {
    setState((prev) =>
      prev ? applyChecklistDelete(prev, checklistId) : prev
    );
  }, []);

  const resolveViaGrillMode = useCallback(
    (itemId: string, answerText: string) => {
      setState((prev) =>
        prev ? applyGrillClarify(prev, itemId, answerText) : prev
      );
    },
    []
  );

  const queueViaGrillMode = useCallback(
    (itemId: string, customQuestion?: string) => {
      setState((prev) =>
        prev ? applyGrillQueueQuestion(prev, itemId, customQuestion) : prev
      );
    },
    []
  );

  const dismissAuditItem = useCallback(
    (itemId: string, dismissed = true) => {
      setState((prev) =>
        prev ? applyAuditItemDismiss(prev, itemId, dismissed) : prev
      );
    },
    []
  );

  return {
    state,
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
  };
}
