import { z } from "zod";
import { anchorsFit, MediaMetadataSchema, QuoteMediaAnchorSchema } from "./mediaContracts";
export { MediaAnchorSchema, MediaMetadataSchema, type MediaAnchor, type MediaMetadata } from "./mediaContracts";

export const ProjectDomainSchema = z.enum([
  "general",
  "web_dev",
  "ui_ux",
  "content",
]);
export type ProjectDomain = z.infer<typeof ProjectDomainSchema>;

export const RequirementCategorySchema = z.enum([
  "deliverables",
  "features",
  "constraints",
  "timeline",
  "responsibilities",
  "definition_of_done",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const RequirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const ProvenanceSchema = z.enum([
  "client_quoted",
  "freelancer_clarified",
  "freelancer_estimated",
  "to_be_confirmed",
]);
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const RiskLevelSchema = z.enum(["high", "medium", "low"]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const QuoteSpanSchema = z
  .object({
    messageIndex: z.number().int().min(0),
    quote: z.string().min(1),
    start: z.number().int().min(0),
    end: z.number().int().min(0),
    verified: z.boolean(),
    mediaAnchor: QuoteMediaAnchorSchema.optional(),
  })
  .refine((span) => span.end >= span.start, {
    message: "QuoteSpan end offset must be >= start offset.",
  });
export type QuoteSpan = z.infer<typeof QuoteSpanSchema>;

export const ClientMessageSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().min(0),
  label: z.string().min(1),
  rawText: z.string().min(1),
  timestamp: z.string().min(1),
  mediaMetadata: MediaMetadataSchema.optional(),
}).refine(m => anchorsFit(m.rawText, m.mediaMetadata), "Invalid source offsets.");
export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export const AuditItemSchema = z.object({
  id: z.string().min(1),
  category: RequirementCategorySchema,
  title: z.string().min(1),
  detail: z.string().min(1),
  status: RequirementStatusSchema,
  provenance: ProvenanceSchema,
  riskLevel: RiskLevelSchema,
  riskRationale: z.string().min(1),
  quoteSpan: QuoteSpanSchema.nullable(),
  clarifyingQuestion: z.string().nullable(),
  quickOptions: z.array(z.string()).default([]),
  freelancerNote: z.string().nullable().default(null),
  dismissed: z.boolean().default(false),
});
export type AuditItem = z.infer<typeof AuditItemSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: RequirementCategorySchema,
  completed: z.boolean().default(false),
  blocked: z.boolean(),
  blockedByAuditItemIds: z.array(z.string()).default([]),
  blockedReason: z.string().nullable().default(null),
  provenance: ProvenanceSchema,
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const BriefSummarySchema = z.object({
  projectTitle: z.string().min(1),
  deliverables: z.string().min(1),
  features: z.string().min(1),
  constraints: z.string().min(1),
  timeline: z.string().min(1),
  responsibilities: z.string().min(1),
  definitionOfDone: z.string().min(1),
});
export type BriefSummary = z.infer<typeof BriefSummarySchema>;

export const ReadinessScoreSchema = z.object({
  confirmedCount: z.number().int().min(0),
  unclearCount: z.number().int().min(0),
  missingCount: z.number().int().min(0),
  dismissedCount: z.number().int().min(0),
  totalActiveCount: z.number().int().min(0),
  highRiskGapCount: z.number().int().min(0),
  percentage: z.number().int().min(0).max(100),
  riskTier: RiskLevelSchema,
});
export type ReadinessScore = z.infer<typeof ReadinessScoreSchema>;

export const EstimateCurrencySchema = z.enum([
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
]);
export type EstimateCurrency = z.infer<typeof EstimateCurrencySchema>;

export const EstimateConfigSchema = z.object({
  hourlyRate: z.number().min(0).max(10000).default(50),
  currency: EstimateCurrencySchema.default("USD"),
  contingencyPercent: z.number().min(0).max(100).default(15),
});
export type EstimateConfig = z.infer<typeof EstimateConfigSchema>;

export const EstimateItemSchema = z.object({
  id: z.string().min(1),
  sourceAuditItemId: z.string().nullable().default(null),
  title: z.string().min(1),
  category: RequirementCategorySchema,
  rationale: z.string().min(1),
  minHours: z.number().min(0).max(10000),
  maxHours: z.number().min(0).max(10000),
  provenance: z.literal("freelancer_estimated").default("freelancer_estimated"),
  customOverride: z.boolean().default(false),
});
export type EstimateItem = z.infer<typeof EstimateItemSchema>;

export const BaselineAuditItemSnapshotSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  detail: z.string().min(1),
  category: RequirementCategorySchema,
  status: RequirementStatusSchema,
  provenance: ProvenanceSchema,
  quoteSpan: QuoteSpanSchema.nullable(),
});
export type BaselineAuditItemSnapshot = z.infer<
  typeof BaselineAuditItemSnapshotSchema
>;

export const BaselineSnapshotSchema = z.object({
  id: z.string().min(1),
  lockedAt: z.string().min(1),
  maxMessageIndex: z.number().int().min(0),
  briefSummary: BriefSummarySchema,
  confirmedAuditItemIds: z.array(z.string()),
  auditItemsSnapshot: z.array(BaselineAuditItemSnapshotSchema).default([]),
  estimateConfig: EstimateConfigSchema,
  estimateItems: z.array(EstimateItemSchema),
  totalMinHours: z.number().min(0),
  totalMaxHours: z.number().min(0),
  totalMinCost: z.number().min(0),
  totalMaxCost: z.number().min(0),
});
export type BaselineSnapshot = z.infer<typeof BaselineSnapshotSchema>;

export const ScopeDiffChangeKindSchema = z.enum([
  "added_scope",
  "expanded_quantity",
  "timeline_shift",
  "budget_shift",
  "modified_constraint",
]);
export type ScopeDiffChangeKind = z.infer<typeof ScopeDiffChangeKindSchema>;

export const ScopeDiffItemSchema = z.object({
  id: z.string().min(1),
  kind: ScopeDiffChangeKindSchema,
  title: z.string().min(1),
  baselineText: z.string().min(1),
  newRequestText: z.string().min(1),
  deltaMinHours: z.number().min(0),
  deltaMaxHours: z.number().min(0),
  deltaMinCost: z.number().min(0),
  deltaMaxCost: z.number().min(0),
  triggerQuote: QuoteSpanSchema.nullable(),
  triggerMessageLabel: z.string().min(1),
  provenance: z.literal("freelancer_estimated").default("freelancer_estimated"),
});
export type ScopeDiffItem = z.infer<typeof ScopeDiffItemSchema>;

export const ChangeOrderDraftSchema = z.object({
  id: z.string().min(1),
  baselineId: z.string().min(1),
  createdAt: z.string().min(1),
  triggeredByMessageIndex: z.number().int().min(0),
  triggeredByMessageLabel: z.string().min(1),
  changes: z.array(ScopeDiffItemSchema),
  totalDeltaMinHours: z.number().min(0),
  totalDeltaMaxHours: z.number().min(0),
  totalDeltaMinCost: z.number().min(0),
  totalDeltaMaxCost: z.number().min(0),
  timelineImpactSummary: z.string().min(1),
  dismissed: z.boolean().default(false),
});
export type ChangeOrderDraft = z.infer<typeof ChangeOrderDraftSchema>;

export const BriefStateSchema = z.object({
  id: z.string().min(1),
  domain: ProjectDomainSchema,
  clientName: z.string().max(120).optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  mode: z.enum(["live", "mock"]).default("live"),
  messages: z.array(ClientMessageSchema).min(1),
  auditItems: z.array(AuditItemSchema),
  briefSummary: BriefSummarySchema,
  checklist: z.array(ChecklistItemSchema),
  readinessScore: ReadinessScoreSchema,
  signOff: z
    .object({
      token: z.string().min(1),
      reviewUrl: z.string().min(1),
      status: z.enum(["pending", "changes_requested", "approved"]),
      briefDigest: z.string().min(1),
      createdAt: z.string().min(1),
      expiresAt: z.string().min(1),
      clientName: z.string().nullable().default(null),
      clientEmail: z.string().nullable().default(null),
      respondedAt: z.string().nullable().default(null),
      clientNote: z.string().nullable().default(null),
    })
    .nullable()
    .optional(),
  estimateConfig: EstimateConfigSchema.optional(),
  estimateItems: z.array(EstimateItemSchema).optional(),
  baselineSnapshot: BaselineSnapshotSchema.nullable().optional(),
  changeOrders: z.array(ChangeOrderDraftSchema).optional(),
});
export type BriefState = z.infer<typeof BriefStateSchema>;

export const SignOffStatusSchema = z.enum([
  "pending",
  "changes_requested",
  "approved",
]);
export type SignOffStatus = z.infer<typeof SignOffStatusSchema>;

export const SignOffMetadataSchema = BriefStateSchema.shape.signOff.unwrap().unwrap();
export type SignOffMetadata = z.infer<typeof SignOffMetadataSchema>;

export const AuditRequestSchema = z.object({
  rawText: z
    .string()
    .refine((s) => s.trim().length > 0, {
      message: "Client message cannot be empty.",
    })
    .refine((s) => s.length <= 20000, {
      message: "Client message exceeds maximum length of 20,000 characters.",
    }),
  domain: ProjectDomainSchema.default("general"),
  mediaMetadata: MediaMetadataSchema.optional(),
}).refine(m => anchorsFit(m.rawText, m.mediaMetadata), "Invalid source offsets.");
export type AuditRequest = z.infer<typeof AuditRequestSchema>;

export const ReconcileRequestSchema = z.object({
  currentState: BriefStateSchema,
  replyText: z
    .string()
    .refine((s) => s.trim().length > 0, {
      message: "Client reply cannot be empty.",
    })
    .refine((s) => s.length <= 20000, {
      message: "Client reply exceeds maximum length of 20,000 characters.",
    }),
  mediaMetadata: MediaMetadataSchema.optional(),
}).refine(m => anchorsFit(m.replyText, m.mediaMetadata), "Invalid source offsets.");
export type ReconcileRequest = z.infer<typeof ReconcileRequestSchema>;

export const ReconciliationSummarySchema = z.object({
  resolvedCount: z.number().int().min(0),
  resolvedItemIds: z.array(z.string()),
  newlyFlaggedVagueCount: z.number().int().min(0),
  newItemIds: z.array(z.string()),
  unblockedChecklistCount: z.number().int().min(0),
  stillUnresolvedCount: z.number().int().min(0),
  message: z.string().min(1),
});
export type ReconciliationSummary = z.infer<typeof ReconciliationSummarySchema>;

export const ReconcileResponseSchema = z.object({
  updatedState: BriefStateSchema,
  reconciliationSummary: ReconciliationSummarySchema,
});
export type ReconcileResponse = z.infer<typeof ReconcileResponseSchema>;
