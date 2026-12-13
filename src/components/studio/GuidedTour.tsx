"use client";

import { ArrowLeft, ArrowRight, Compass, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

export interface TourStep {
  id: string;
  target: string;
  title: string;
  description: string;
}

interface GuidedTourProps {
  open: boolean;
  steps: TourStep[];
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTour({ open, steps, onClose }: GuidedTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const availableSteps = useMemo(() => {
    if (!open || typeof document === "undefined") return steps;
    const matched = steps.filter((step) =>
      Boolean(document.querySelector(`[data-tour="${step.target}"]`))
    );
    return matched.length > 0 ? matched : steps;
  }, [open, steps]);

  const currentStep = availableSteps[stepIndex] ?? availableSteps[0];

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) return;
    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 8;
    setRect({
      top: Math.max(8, r.top - pad),
      left: Math.max(8, r.left - pad),
      width: Math.min(window.innerWidth - 16, r.width + pad * 2),
      height: r.height + pad * 2,
    });
  }, [open, currentStep]);

  useEffect(() => {
    if (!open || !currentStep) return;

    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );
    if (el) {
      const r = el.getBoundingClientRect();
      const outOfView = r.top < 76 || r.bottom > window.innerHeight - 40;
      if (outOfView) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    measureTarget();
    const t1 = window.setTimeout(measureTarget, 220);
    const t2 = window.setTimeout(measureTarget, 480);

    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, { passive: true });
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget);
    };
  }, [open, currentStep, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIndex((prev) =>
          prev + 1 >= availableSteps.length ? prev : prev + 1
        );
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, availableSteps.length, onClose]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= availableSteps.length - 1;

  // Position tooltip smartly (prefer right/left beside tall panels, else below/above), always strictly inside viewport
  const tooltipWidth = 340;
  const estimatedTooltipHeight = 250;
  let tooltipTop = 100;
  let tooltipLeft = 24;

  if (typeof window !== "undefined") {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect) {
      const spaceBelow = vh - (rect.top + rect.height);
      const spaceAbove = rect.top;
      const spaceRight = vw - (rect.left + rect.width);
      const spaceLeft = rect.left;

      if (rect.height > vh * 0.42 && spaceRight >= tooltipWidth + 28) {
        // Tall left-column target (e.g. Source X-Ray): place cleanly to the right
        tooltipLeft = rect.left + rect.width + 16;
        tooltipTop = Math.min(
          Math.max(16, rect.top + 12),
          vh - estimatedTooltipHeight - 16
        );
      } else if (rect.height > vh * 0.42 && spaceLeft >= tooltipWidth + 28) {
        tooltipLeft = rect.left - tooltipWidth - 16;
        tooltipTop = Math.min(
          Math.max(16, rect.top + 12),
          vh - estimatedTooltipHeight - 16
        );
      } else if (spaceBelow >= estimatedTooltipHeight + 20) {
        tooltipTop = rect.top + rect.height + 14;
        tooltipLeft = Math.min(
          Math.max(16, rect.left),
          vw - tooltipWidth - 16
        );
      } else if (spaceAbove >= estimatedTooltipHeight + 20) {
        tooltipTop = rect.top - estimatedTooltipHeight - 14;
        tooltipLeft = Math.min(
          Math.max(16, rect.left),
          vw - tooltipWidth - 16
        );
      } else {
        // Fallback: anchor neatly near bottom-right inside viewport
        tooltipTop = Math.max(16, vh - estimatedTooltipHeight - 20);
        tooltipLeft = Math.min(
          Math.max(16, rect.left),
          vw - tooltipWidth - 16
        );
      }

      // Final hard viewport clamp so Next/Back buttons are NEVER clipped
      tooltipTop = Math.min(
        Math.max(16, tooltipTop),
        Math.max(16, vh - estimatedTooltipHeight - 16)
      );
      tooltipLeft = Math.min(
        Math.max(16, tooltipLeft),
        Math.max(16, vw - tooltipWidth - 16)
      );
    } else {
      tooltipTop = Math.max(80, vh / 2 - 120);
      tooltipLeft = Math.max(16, vw / 2 - tooltipWidth / 2);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-[70]"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive dashboard tutorial"
    >
      {/* Dimmed Backdrop with Spotlight Cutout */}
      {rect ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed rounded-[18px] ring-2 ring-[#ffe81a] transition-[top,left,width,height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: "0 0 0 9999px rgba(20, 21, 26, 0.62)",
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 bg-[#14151a]/62"
        />
      )}

      {/* Interactive Popover Card */}
      <div
        className="fixed z-[71] w-[calc(100vw-32px)] max-w-[340px] rounded-[22px] border border-[var(--border-subtle)] bg-white p-5 shadow-[0_24px_48px_-14px_rgba(20,21,26,0.38)] transition-[top,left] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ top: tooltipTop, left: tooltipLeft }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--accent-primary)] tabular-nums">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Step {stepIndex + 1} of {availableSteps.length}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tutorial"
            className="rounded-full p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3 className="mt-2 font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
          {currentStep.title}
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
          {currentStep.description}
        </p>

        {/* Progress Dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {availableSteps.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                idx === stepIndex
                  ? "w-5 bg-[var(--accent-primary)]"
                  : idx < stepIndex
                    ? "w-2 bg-[var(--ink-primary)]"
                    : "w-2 bg-[var(--border-strong)]"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="text-[13px] font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-[13px] font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-canvas)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((prev) => prev + 1);
                }
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-obsidian)] px-4 py-1.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              <span>{isLast ? "Done" : "Next"}</span>
              {!isLast && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
