import { z } from "zod";
import type {
  AuditRequest,
  BriefState,
  ReconcileRequest,
  ReconcileResponse,
} from "./schemas";

export const MAX_MESSAGE_LENGTH = 20000;
export const MAX_AUDIT_BODY_BYTES = 100_000;
export const MAX_RECONCILE_BODY_BYTES = 400_000;
export const MAX_SIGNOFF_BODY_BYTES = 400_000;
export const MAX_INTEGRATION_BODY_BYTES = 400_000;
export const TO_BE_CONFIRMED = "To be confirmed";

export const API_ROUTES = {
  INGEST: "/api/ingest",
  AUDIT: "/api/audit",
  RECONCILE: "/api/reconcile",
  SIGNOFF: "/api/signoff",
  INTEGRATIONS_EXPORT: "/api/integrations/export",
} as const;

export const ApiErrorCodeSchema = z.enum([
  "INVALID_JSON",
  "INVALID_INPUT",
  "INPUT_TOO_LONG",
  "NOT_FOUND",
  "EXPIRED",
  "INTEGRATION_ERROR",
  "AI_PARSE_ERROR",
  "AI_UNAVAILABLE",
  "INTERNAL_ERROR",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.string().min(1),
  code: ApiErrorCodeSchema,
  details: z.unknown().optional(),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export type AuditResponse = BriefState;
export type { AuditRequest, ReconcileRequest, ReconcileResponse };
