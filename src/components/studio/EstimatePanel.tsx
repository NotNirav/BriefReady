"use client";

import {
  AlertTriangle,
  Calculator,
  FileDiff,
  Flame,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
} from "lucide-react";
import { useMemo, useState } from "react";
import { CATEGORY_LABELS, ProvenanceBadge } from "@/components/ui/StatusBadges";
import {
  buildDeterministicEstimates,
  calculateEstimateTotals,
  DEFAULT_ESTIMATE_CONFIG,
  formatCurrencyRange,
  formatHourRange,
} from "@/lib/core/estimator";
import type {
  BriefState,
  ChangeOrderDraft,
  EstimateConfig,
  EstimateCurrency,
  EstimateItem,
  RequirementCategory,
} from "@/lib/core/schemas";

const CURRENCIES: EstimateCurrency[] = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"];

interface EstimatePanelProps {
  state: BriefState;
  onUpdateConfig: (patch: Partial<EstimateConfig>) => void;
  onUpdateItem: (
    itemId: string,
    patch: Partial<
      Pick<EstimateItem, "title" | "minHours" | "maxHours" | "rationale" | "category">
    >
  ) => void;
  onAddItem: (input: {
    title: string;
    category: RequirementCategory;
    minHours: number;
    maxHours: number;
    rationale?: string;
  }) => void;
  onDeleteItem: (itemId: string) => void;
  onLockBaseline: () => void;
  onUnlockBaseline: () => void;
  onOpenGrillMode?: () => void;
  onOpenChangeOrder?: (changeOrder: ChangeOrderDraft) => void;
}

export function EstimatePanel({
  state,
  onUpdateConfig,
  onUpdateItem,
  onAddItem,
  onDeleteItem,
  onLockBaseline,
  onUnlockBaseline,
  onOpenGrillMode,
  onOpenChangeOrder,
}: EstimatePanelProps) {
  const config = state.estimateConfig ?? DEFAULT_ESTIMATE_CONFIG;

  const summary = useMemo(() => {
    const base = buildDeterministicEstimates(
      state.auditItems,
      state.checklist,
      state.domain,
      config,
      state.estimateItems ?? []
    );
    if (state.estimateItems !== undefined) {
      const totals = calculateEstimateTotals(state.estimateItems, config);
      return {
        ...base,
        items: state.estimateItems,
        ...totals,
      };
    }
    return base;
  }, [
    state.auditItems,
    state.checklist,
    state.domain,
    state.estimateItems,
    config,
  ]);

  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] =
    useState<RequirementCategory>("deliverables");
  const [newMinHours, setNewMinHours] = useState("4");
  const [newMaxHours, setNewMaxHours] = useState("6");

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const min = Math.max(0, Number(newMinHours) || 0);
    const max = Math.max(min, Number(newMaxHours) || min);
    onAddItem({
      title: newTitle.trim(),
      category: newCategory,
      minHours: min,
      maxHours: max,
    });
    setNewTitle("");
    setNewMinHours("4");
    setNewMaxHours("6");
  };

  const baseline = state.baselineSnapshot;
  const activeChangeOrders = (state.changeOrders ?? []).filter(
    (co) => !co.dismissed
  );

  return (
    <section
      aria-label="Scope-to-Estimate Breakdown & Baseline Lock"
      className="space-y-6"
    >
      {/* Header & Baseline Lock Card */}
      <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                Milestone effort & cost estimate
              </h2>
              <ProvenanceBadge provenance="freelancer_estimated" />
            </div>
            <p className="max-w-2xl text-[13px] leading-relaxed text-[var(--ink-muted)]">
              Calculated strictly from confirmed requirements and domain
              complexity signals. Open &ldquo;To be confirmed&rdquo; gaps are
              excluded until verified so prices are never fabricated.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {baseline ? (
              <>
                <button
                  type="button"
                  onClick={onLockBaseline}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white shadow-[var(--shadow-pill)] transition-opacity hover:opacity-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-lock baseline</span>
                </button>
                <button
                  type="button"
                  onClick={onUnlockBaseline}
                  title="Clear locked baseline"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--status-missing-border)] hover:text-[var(--status-missing-text)]"
                >
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unlock</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onLockBaseline}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white shadow-[var(--shadow-pill)] transition-opacity hover:opacity-90"
              >
                <Lock className="h-3.5 w-3.5 text-[#79eca8]" aria-hidden="true" />
                <span>Lock baseline scope</span>
              </button>
            )}
          </div>
        </div>

        {/* Baseline Status Pill */}
        {baseline && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-confirmed-text)]">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Baseline locked</strong> at message #
                {baseline.maxMessageIndex + 1} ·{" "}
                <span className="tabular-nums font-semibold">
                  {formatHourRange(
                    baseline.totalMinHours,
                    baseline.totalMaxHours
                  )}{" "}
                  (
                  {formatCurrencyRange(
                    baseline.totalMinCost,
                    baseline.totalMaxCost,
                    baseline.estimateConfig.currency
                  )}
                  )
                </span>
              </span>
            </div>
            <span className="text-[12px] opacity-85">
              Future client replies in Source Panel will auto-diff against this
              snapshot
            </span>
          </div>
        )}
      </div>

      {/* Rate, Currency & Totals Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-white p-3.5">
          <label
            htmlFor="estimate-hourly-rate"
            className="block text-[12px] font-semibold text-[var(--ink-muted)]"
          >
            Hourly rate ({config.currency})
          </label>
          <input
            id="estimate-hourly-rate"
            type="number"
            min={0}
            max={10000}
            step={5}
            value={config.hourlyRate}
            onChange={(e) =>
              onUpdateConfig({
                hourlyRate: Math.max(0, Number(e.target.value) || 0),
              })
            }
            className="mt-1.5 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3 py-1.5 text-[15px] font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-white p-3.5">
          <label
            htmlFor="estimate-currency"
            className="block text-[12px] font-semibold text-[var(--ink-muted)]"
          >
            Currency
          </label>
          <select
            id="estimate-currency"
            value={config.currency}
            onChange={(e) =>
              onUpdateConfig({
                currency: e.target.value as EstimateCurrency,
              })
            }
            className="mt-1.5 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3 py-1.5 text-[15px] font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
          >
            {CURRENCIES.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-[16px] border border-[var(--border-subtle)] bg-white p-3.5">
          <label
            htmlFor="estimate-contingency"
            className="block text-[12px] font-semibold text-[var(--ink-muted)]"
          >
            Contingency buffer (%)
          </label>
          <input
            id="estimate-contingency"
            type="number"
            min={0}
            max={100}
            step={5}
            value={config.contingencyPercent}
            onChange={(e) =>
              onUpdateConfig({
                contingencyPercent: Math.min(
                  100,
                  Math.max(0, Number(e.target.value) || 0)
                ),
              })
            }
            className="mt-1.5 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-3 py-1.5 text-[15px] font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="rounded-[16px] border border-[var(--status-estimated-border)] bg-[var(--status-estimated-bg)] p-3.5">
          <p className="text-[12px] font-semibold text-[var(--status-estimated-text)]">
            Total estimated range
          </p>
          <p className="mt-1 font-display text-[20px] font-bold tabular-nums text-[var(--ink-primary)]">
            {formatCurrencyRange(
              summary.totalMinCost,
              summary.totalMaxCost,
              config.currency
            )}
          </p>
          <p className="text-[12px] font-medium tabular-nums text-[var(--status-estimated-text)]">
            {formatHourRange(summary.totalMinHours, summary.totalMaxHours)} incl.{" "}
            {config.contingencyPercent}% buffer
          </p>
        </div>
      </div>

      {/* Milestone Estimate Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-[16px] font-semibold text-[var(--ink-primary)]">
            Confirmed scope breakdown ({summary.items.length})
          </h3>
          <span className="text-[12px] text-[var(--ink-muted)] tabular-nums">
            Subtotal:{" "}
            {formatHourRange(summary.subtotalMinHours, summary.subtotalMaxHours)}
          </span>
        </div>

        {summary.items.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]/50 p-6 text-center">
            <Calculator
              className="mx-auto h-6 w-6 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <p className="mt-2 text-[14px] font-semibold text-[var(--ink-primary)]">
              No confirmed deliverables to estimate yet
            </p>
            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              Confirm open requirements in Audit or Grill Mode, or add a custom
              milestone below.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-[18px] border border-[var(--border-subtle)] bg-white">
            {summary.items.map((item) => {
              const rowMinCost = item.minHours * config.hourlyRate;
              const rowMaxCost = item.maxHours * config.hourlyRate;
              return (
                <div
                  key={item.id}
                  className="grid gap-3 p-4 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-6 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={item.title}
                        aria-label={`Milestone title for ${item.title}`}
                        onChange={(e) =>
                          onUpdateItem(item.id, { title: e.target.value })
                        }
                        className="min-w-[180px] flex-1 rounded-[8px] border border-transparent px-1.5 py-0.5 text-[14px] font-semibold text-[var(--ink-primary)] hover:border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:bg-[var(--bg-canvas)]/40 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 px-1.5">
                      <span className="rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <ProvenanceBadge provenance="freelancer_estimated" />
                      {item.customOverride && (
                        <span className="text-[11px] font-medium text-[var(--accent-primary)]">
                          Edited
                        </span>
                      )}
                    </div>
                    <p className="px-1.5 text-[12px] text-[var(--ink-muted)]">
                      {item.rationale}
                    </p>
                  </div>

                  <div className="sm:col-span-4 flex items-center gap-2">
                    <div className="flex-1">
                      <label
                        htmlFor={`min-hrs-${item.id}`}
                        className="block text-[11px] font-medium text-[var(--ink-muted)]"
                      >
                        Min hrs
                      </label>
                      <input
                        id={`min-hrs-${item.id}`}
                        type="number"
                        min={0}
                        max={10000}
                        step={0.5}
                        value={item.minHours}
                        onChange={(e) =>
                          onUpdateItem(item.id, {
                            minHours: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-0.5 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex-1">
                      <label
                        htmlFor={`max-hrs-${item.id}`}
                        className="block text-[11px] font-medium text-[var(--ink-muted)]"
                      >
                        Max hrs
                      </label>
                      <input
                        id={`max-hrs-${item.id}`}
                        type="number"
                        min={item.minHours}
                        max={10000}
                        step={0.5}
                        value={item.maxHours}
                        onChange={(e) =>
                          onUpdateItem(item.id, {
                            maxHours: Math.max(
                              item.minHours,
                              Number(e.target.value) || item.minHours
                            ),
                          })
                        }
                        className="mt-0.5 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-2.5 py-1 text-[13px] font-semibold tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
                    <span className="text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]">
                      {formatCurrencyRange(
                        rowMinCost,
                        rowMaxCost,
                        config.currency
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="rounded-full p-1.5 text-[var(--ink-muted)] transition-colors hover:bg-[var(--status-missing-bg)] hover:text-[var(--status-missing-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Custom Milestone Estimate */}
        <form
          onSubmit={handleAddRow}
          className="flex flex-wrap items-end gap-2.5 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-3.5"
        >
          <div className="flex-1 min-w-[200px]">
            <label
              htmlFor="add-est-title"
              className="block text-[11.5px] font-semibold text-[var(--ink-muted)]"
            >
              Add milestone line item
            </label>
            <input
              id="add-est-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Staging QA & client walkthrough"
              className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="w-36">
            <label
              htmlFor="add-est-category"
              className="block text-[11.5px] font-semibold text-[var(--ink-muted)]"
            >
              Category
            </label>
            <select
              id="add-est-category"
              value={newCategory}
              onChange={(e) =>
                setNewCategory(e.target.value as RequirementCategory)
              }
              className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[13px] text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {(Object.keys(CATEGORY_LABELS) as RequirementCategory[]).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="w-20">
            <label
              htmlFor="add-est-min"
              className="block text-[11.5px] font-semibold text-[var(--ink-muted)]"
            >
              Min hrs
            </label>
            <input
              id="add-est-min"
              type="number"
              min={0}
              step={0.5}
              value={newMinHours}
              onChange={(e) => setNewMinHours(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[13px] tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="w-20">
            <label
              htmlFor="add-est-max"
              className="block text-[11.5px] font-semibold text-[var(--ink-muted)]"
            >
              Max hrs
            </label>
            <input
              id="add-est-max"
              type="number"
              min={0}
              step={0.5}
              value={newMaxHours}
              onChange={(e) => setNewMaxHours(e.target.value)}
              className="mt-1 w-full rounded-[10px] border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-[13px] tabular-nums text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </form>
      </div>

      {/* Excluded Open Gaps Alert */}
      {summary.excludedOpenItems.length > 0 && (
        <div
          role="region"
          aria-label="Excluded unconfirmed scope"
          className="rounded-[18px] border border-[var(--status-unclear-border)] bg-[var(--status-unclear-bg)] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-unclear-text)]"
                aria-hidden="true"
              />
              <div>
                <p className="text-[13.5px] font-semibold text-[var(--status-unclear-text)]">
                  {summary.excludedOpenItems.length} open{" "}
                  {summary.excludedOpenItems.length === 1
                    ? "item is"
                    : "items are"}{" "}
                  excluded (&ldquo;To be confirmed&rdquo;)
                </p>
                <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                  These unconfirmed items carry zero estimated hours until the
                  client confirms specifics:
                </p>
                <ul className="mt-2 list-disc pl-4 text-[12.5px] text-[var(--ink-primary)] space-y-0.5">
                  {summary.excludedOpenItems.slice(0, 6).map((item) => (
                    <li key={item.id}>
                      <span className="font-medium">{item.title}</span> (
                      {item.status})
                    </li>
                  ))}
                  {summary.excludedOpenItems.length > 6 && (
                    <li>
                      +{summary.excludedOpenItems.length - 6} more open items
                    </li>
                  )}
                </ul>
              </div>
            </div>
            {onOpenGrillMode && (
              <button
                type="button"
                onClick={onOpenGrillMode}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-obsidian)] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                <Flame className="h-3.5 w-3.5 text-[#ffe81a]" aria-hidden="true" />
                <span>Resolve in Grill Mode</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Post-Baseline Change Orders Log */}
      {activeChangeOrders.length > 0 && (
        <div className="space-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-[var(--ink-primary)]">
              <FileDiff
                className="h-4 w-4 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Generated change orders ({activeChangeOrders.length})</span>
            </h3>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {activeChangeOrders.map((co) => (
              <div
                key={co.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div>
                  <p className="text-[13.5px] font-semibold text-[var(--ink-primary)]">
                    {co.triggeredByMessageLabel} · {co.changes.length}{" "}
                    {co.changes.length === 1 ? "change" : "changes"}
                  </p>
                  <p className="text-[12.5px] text-[var(--ink-muted)] tabular-nums">
                    {co.totalDeltaMaxHours > 0
                      ? `+${formatHourRange(co.totalDeltaMinHours, co.totalDeltaMaxHours)} · +${formatCurrencyRange(co.totalDeltaMinCost, co.totalDeltaMaxCost, config.currency)}`
                      : co.timelineImpactSummary}
                  </p>
                </div>
                {onOpenChangeOrder && (
                  <button
                    type="button"
                    onClick={() => onOpenChangeOrder(co)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                  >
                    <span>Review &amp; export addendum</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
