import { z } from 'zod';

// Transport shapes only: no authorization, network, persistence or transitions.
const boundedText = (max: number) => z.string().min(1).max(max).refine(v => /\S/u.test(v) && !v.includes('\u0000'), 'Nonblank JSON text required');
export const UuidSchema = z.uuid();
export const TimestampSchema = z.iso.datetime({ precision: 3 }).refine(v => Number.isFinite(Date.parse(v)), 'Finite UTC timestamp required');
export const SelectedSkillRefSchema = z.strictObject({
  fixture: z.literal(true), id: boundedText(128).refine(v => v.startsWith('fixture:') && v.length > 8), revision: boundedText(128),
});
export const TargetSelectionSchema = z.strictObject({ fixture:z.literal(true), product:z.literal('S0_MOCK'), surface:z.literal('TEST_SURFACE'), method:z.literal('MOCK') });
export const ActionScopeSchema = z.strictObject({ selectedSkill:SelectedSkillRefSchema, target:TargetSelectionSchema, actor:z.literal('MOCK'), action:z.literal('MOCK_CONNECT') });
const inertUrl = boundedText(2000).refine(value => {
  try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password && value === value.trim(); }
  catch { return false; }
}, 'Inert absolute HTTP(S) URL without userinfo required');
export const JourneyIntentSchema = z.union([
  z.strictObject({ entryPath:z.literal('A'), intent:boundedText(2000) }),
  z.strictObject({ entryPath:z.literal('B'), knownSkill:z.discriminatedUnion('kind',[
    z.strictObject({kind:z.literal('IDENTITY'),value:boundedText(2000)}),
    z.strictObject({kind:z.literal('URL'),value:inertUrl}),
  ]) }),
]);
export const OperationStateSchema = z.enum(['QUEUED','RUNNING','USER_ACTION_PENDING','FINISHED','FAILED','OUTCOME_UNKNOWN']);
export const EvidenceClaimSchema = z.enum(['ATTEMPT_RECORDED','MOCK_EFFECT_RECORDED','OUTCOME_UNKNOWN']);
export const EvidenceRecordSchema = z.strictObject({
  id:UuidSchema, source:z.literal('MOCK_ADAPTER'), claim:EvidenceClaimSchema, qualification:z.literal('UNVERIFIED'), occurredAt:TimestampSchema, recordedAt:TimestampSchema,
}).refine(v => v.occurredAt <= v.recordedAt, { path:['recordedAt'], message:'Recorded time precedes event' });
const orderedEvidence = (max: number) => z.array(EvidenceRecordSchema).max(max).refine(items => items.every((v,i) => {
  const previous = items[i-1];
  return !previous || previous.recordedAt < v.recordedAt || (previous.recordedAt === v.recordedAt && previous.id < v.id);
}), 'Evidence must be ordered uniquely by recordedAt,id');
export const HealthResponseSchema = z.strictObject({status:z.enum(['ok','degraded']),db:z.enum(['up','down']),service:z.literal('skillbot-api'),checkedAt:TimestampSchema});
export const CreateJourneyRequestSchema = JourneyIntentSchema;
export const SelectJourneyRequestSchema = z.strictObject({selectedSkill:SelectedSkillRefSchema,target:TargetSelectionSchema});
export const JourneyResponseSchema = z.strictObject({
  id:UuidSchema, intent:JourneyIntentSchema, selectedSkill:SelectedSkillRefSchema.nullable(),target:TargetSelectionSchema.nullable(),createdAt:TimestampSchema,updatedAt:TimestampSchema,
}).refine(v=>v.updatedAt>=v.createdAt,{path:['updatedAt'],message:'Update precedes creation'});
export const SubmitConsentRequestSchema = z.strictObject({scope:ActionScopeSchema,policyVersion:boundedText(128),accepted:z.literal(true)});
export const ConsentReceiptResponseSchema = z.strictObject({id:UuidSchema,journeyId:UuidSchema,scope:ActionScopeSchema,policyVersion:boundedText(128),grantedAt:TimestampSchema,expiresAt:TimestampSchema})
  .refine(v=>v.expiresAt>v.grantedAt,{path:['expiresAt'],message:'Expiry must follow grant'});
export const SubmitAttemptRequestSchema = z.strictObject({consentReceiptId:UuidSchema,scope:ActionScopeSchema});
export const IdempotencyKeySchema = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);
// Header *projection*, not a parser of the entire HTTP headers object.
export const AttemptHeadersSchema = z.strictObject({'Idempotency-Key':IdempotencyKeySchema});
export const AttemptResponseSchema = z.strictObject({
  id:UuidSchema,journeyId:UuidSchema,consentReceiptId:UuidSchema,scope:ActionScopeSchema,operationState:OperationStateSchema,evidenceQualification:z.literal('UNVERIFIED'),createdAt:TimestampSchema,updatedAt:TimestampSchema,evidence:orderedEvidence(20),
}).refine(v=>v.updatedAt>=v.createdAt,{path:['updatedAt'],message:'Update precedes creation'});
// No global-history invariant is inferred from the bounded embedded page.
export const SubmitAttemptResponseSchema = z.strictObject({attempt:AttemptResponseSchema,disposition:z.enum(['CREATED','REUSED'])});
export const EvidenceQuerySchema = z.strictObject({cursor:boundedText(256).optional(),limit:z.number().int().min(1).max(100).default(20)});
export const EvidencePageSchema = z.strictObject({attemptId:UuidSchema,scope:ActionScopeSchema,items:orderedEvidence(100),nextCursor:boundedText(256).nullable()});
export const JourneyParamsSchema = z.strictObject({journeyId:UuidSchema});
export const AttemptParamsSchema = z.strictObject({attemptId:UuidSchema});
export const ErrorCodeSchema = z.enum(['VALIDATION_ERROR','SESSION_REQUIRED','REQUEST_FORBIDDEN','RESOURCE_NOT_FOUND','IDEMPOTENCY_CONFLICT','SCOPE_MISMATCH','CONSENT_INVALID','INTERNAL_ERROR','SERVICE_UNAVAILABLE']);
export const ErrorResponseSchema = z.strictObject({error:z.strictObject({
  code:ErrorCodeSchema,message:boundedText(256),requestId:UuidSchema,
  issues:z.array(z.strictObject({path:boundedText(128),code:z.enum(['INVALID_TYPE','INVALID_VALUE','REQUIRED','UNKNOWN_FIELD','OUT_OF_RANGE'])})).max(20).optional(),
})});
export type SelectedSkillRef = z.infer<typeof SelectedSkillRefSchema>;
export type TargetSelection = z.infer<typeof TargetSelectionSchema>;
export type ActionScope = z.infer<typeof ActionScopeSchema>;
export type JourneyIntent = z.infer<typeof JourneyIntentSchema>;
export type OperationState = z.infer<typeof OperationStateSchema>;
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;
export type CreateJourneyRequest = z.infer<typeof CreateJourneyRequestSchema>;
export type SelectJourneyRequest = z.infer<typeof SelectJourneyRequestSchema>;
export type JourneyResponse = z.infer<typeof JourneyResponseSchema>;
export type SubmitConsentRequest = z.infer<typeof SubmitConsentRequestSchema>;
export type ConsentReceiptResponse = z.infer<typeof ConsentReceiptResponseSchema>;
export type SubmitAttemptRequest = z.infer<typeof SubmitAttemptRequestSchema>;
export type AttemptResponse = z.infer<typeof AttemptResponseSchema>;
export type SubmitAttemptResponse = z.infer<typeof SubmitAttemptResponseSchema>;
export type EvidencePage = z.infer<typeof EvidencePageSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
export type AttemptHeaders = z.infer<typeof AttemptHeadersSchema>;
export type EvidenceQuery = z.infer<typeof EvidenceQuerySchema>;
export type JourneyParams = z.infer<typeof JourneyParamsSchema>;
export type AttemptParams = z.infer<typeof AttemptParamsSchema>;

export const contractSchemas = {SelectedSkillRef:SelectedSkillRefSchema,TargetSelection:TargetSelectionSchema,ActionScope:ActionScopeSchema,JourneyIntent:JourneyIntentSchema,OperationState:OperationStateSchema,EvidenceRecord:EvidenceRecordSchema,HealthResponse:HealthResponseSchema,CreateJourneyRequest:CreateJourneyRequestSchema,SelectJourneyRequest:SelectJourneyRequestSchema,JourneyResponse:JourneyResponseSchema,SubmitConsentRequest:SubmitConsentRequestSchema,ConsentReceiptResponse:ConsentReceiptResponseSchema,SubmitAttemptRequest:SubmitAttemptRequestSchema,AttemptHeaders:AttemptHeadersSchema,AttemptResponse:AttemptResponseSchema,SubmitAttemptResponse:SubmitAttemptResponseSchema,EvidenceQuery:EvidenceQuerySchema,EvidencePage:EvidencePageSchema,JourneyParams:JourneyParamsSchema,AttemptParams:AttemptParamsSchema,ErrorResponse:ErrorResponseSchema};
export function contractSnapshot() {
  return {apiVersion:'/api/v1',schemas:Object.fromEntries(Object.entries(contractSchemas).map(([name,schema])=>[name,z.toJSONSchema(schema)])),refinements:['UTC millisecond timestamps','expiry > grant; updatedAt >= createdAt','evidence occurredAt <= recordedAt; pages ordered by recordedAt,id','nonblank/no NUL bounded strings; synthetic fixture ID prefix','inert HTTP(S) URL without userinfo','bounded evidence is not global history; no verified S0 claims']};
}
