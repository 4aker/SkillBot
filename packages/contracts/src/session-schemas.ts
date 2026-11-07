import { z } from 'zod';
import { ErrorCodeSchema, ErrorResponseSchema, TimestampSchema } from './schemas.js';

/** Additive C v1 contracts. Existing S0-B schemas/snapshots remain unchanged. */
export const EmptySessionRequestSchema = z.strictObject({});
export const PublicSessionResponseSchema = z.strictObject({ active: z.literal(true), expiresAt: TimestampSchema });
export const CurrentSessionResponseSchema = PublicSessionResponseSchema.extend({
  csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/).refine(value => /[AEIMQUYcgkosw048]$/.test(value), 'Canonical 32-byte base64url required'),
});
export const SessionErrorCodeSchema = z.enum([
  ...ErrorCodeSchema.options, 'SESSION_ALREADY_ACTIVE', 'BOOTSTRAP_LIMITED',
  'PAYLOAD_TOO_LARGE', 'UNSUPPORTED_MEDIA_TYPE', 'METHOD_NOT_ALLOWED',
]);
export const SessionErrorResponseSchema = z.strictObject({
  error: ErrorResponseSchema.shape.error.extend({ code: SessionErrorCodeSchema }),
});
/** Separate C v1 snapshot input; never added to S0-B contractSchemas. */
export const sessionContractSchemas = {
  EmptySessionRequest: EmptySessionRequestSchema, PublicSessionResponse: PublicSessionResponseSchema,
  CurrentSessionResponse: CurrentSessionResponseSchema, SessionErrorResponse: SessionErrorResponseSchema,
};
export function sessionContractSnapshot(): Record<string, unknown> {
  return Object.fromEntries(Object.entries(sessionContractSchemas).map(([name, schema]) => [name, z.toJSONSchema(schema)]));
}
export type PublicSessionResponse = z.infer<typeof PublicSessionResponseSchema>;
export type CurrentSessionResponse = z.infer<typeof CurrentSessionResponseSchema>;
export type SessionErrorResponse = z.infer<typeof SessionErrorResponseSchema>;
