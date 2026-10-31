import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import * as c from '../dist/index.js';
import { examples,scope,attempt,evidence,id,time } from './examples.mjs';
const clone = value => JSON.parse(JSON.stringify(value));
for(const [name,schema] of Object.entries(c.contractSchemas)) {
  test(`${name}: positive JSON round-trip and strict unknown fields`,()=>{
    const value=clone(examples[name]); assert.deepEqual(schema.parse(value),value);
    if(typeof value==='object'&&!Array.isArray(value))assert.equal(schema.safeParse({...value,owner_session_id:id}).success,false);
  });
}
test('all snapshots match runtime definitions and examples', async()=>{
  assert.deepEqual(JSON.parse(await readFile(new URL('../snapshots/api-v1.json',import.meta.url),'utf8')),c.contractSnapshot());
  assert.deepEqual(JSON.parse(await readFile(new URL('../snapshots/examples-v1.json',import.meta.url),'utf8')),examples);
});
test('package consumed from ESM and Node22 CommonJS without Web framework',()=>{
  const required=createRequire(import.meta.url)('@skillbot/contracts');
  assert.equal(required.HEALTH_ENDPOINT,'/api/v1/health');
  assert.deepEqual(required.AttemptResponseSchema.parse(attempt),attempt);
});
test('both A/B entry paths and inert URL rules',()=>{
  for(const v of [{entryPath:'A',intent:'example'},{entryPath:'B',knownSkill:{kind:'IDENTITY',value:'example'}},{entryPath:'B',knownSkill:{kind:'URL',value:'http://example.invalid/fixture'}}])assert(c.JourneyIntentSchema.safeParse(v).success);
  for(const value of ['file:///secret','https://user:pass@example.invalid','javascript:alert(1)','not-url'])assert(!c.JourneyIntentSchema.safeParse({entryPath:'B',knownSkill:{kind:'URL',value}}).success);
  for(const v of [{entryPath:'C',intent:'x'},{entryPath:'A',intent:' '},{entryPath:'A',intent:'x',owner:id},{entryPath:'B',knownSkill:{kind:'ZIP',value:'x'}}])assert(!c.JourneyIntentSchema.safeParse(v).success);
});
test('malicious or incomplete scope, revisions, principal and headers rejected',()=>{
  for(const value of [{...scope.selectedSkill,fixture:false},{...scope.selectedSkill,id:'real:skill'},{...scope.selectedSkill,revision:''},{fixture:true,id:'fixture:x'}])assert(!c.SelectedSkillRefSchema.safeParse(value).success);
  for(const value of [{...scope,actor:'USER'},{...scope,action:'INSTALL'},{...scope,target:{...scope.target,method:'REMOTE'}},{...scope,owner:id}])assert(!c.ActionScopeSchema.safeParse(value).success);
  assert(c.SelectedSkillRefSchema.safeParse({...scope.selectedSkill,revision:'unknown-shape-valid'}).success); // D/E authoritative lookup, not B parser.
  for(const value of [{},{'Idempotency-Key':''},{'Idempotency-Key':'with space'},{'Idempotency-Key':'x'.repeat(129)}])assert(!c.AttemptHeadersSchema.safeParse(value).success);
  assert(!c.SubmitConsentRequestSchema.safeParse({...examples.SubmitConsentRequest,accepted:false}).success);
  assert(!c.SubmitConsentRequestSchema.safeParse({...examples.SubmitConsentRequest,expiresAt:time}).success);
});
test('bounded evidence never implies complete history or verified installation',()=>{
  assert(c.AttemptResponseSchema.safeParse(attempt).success);
  const page=Array.from({length:20},(_,i)=>({...evidence,id:`10000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,claim:'ATTEMPT_RECORDED'}));
  assert(c.AttemptResponseSchema.safeParse({...attempt,evidence:page}).success);
  assert(c.AttemptResponseSchema.safeParse({...attempt,operationState:'FINISHED',evidence:[evidence]}).success);
  for(const value of [{...attempt,operationState:'UNVERIFIED'},{...attempt,operationState:'INSTALLED'},{...attempt,evidenceQualification:'VERIFIED'},{...attempt,evidence:[{...evidence,claim:'INSTALLED'}]},{...attempt,evidence:[{...evidence,qualification:'VERIFIED'}]},{...attempt,evidence:[...page,evidence]},{...attempt,evidence:[page[1],page[0]]}])assert(!c.AttemptResponseSchema.safeParse(value).success);
});
test('version-1 fingerprint input golden tuple (test specification only, no handler)',()=>{
  const tuple = (journeyId,request) => JSON.stringify([1,journeyId,request.consentReceiptId,request.scope.selectedSkill.fixture,request.scope.selectedSkill.id,request.scope.selectedSkill.revision,request.scope.target.fixture,request.scope.target.product,request.scope.target.surface,request.scope.target.method,request.scope.actor,request.scope.action]);
  const request=examples.SubmitAttemptRequest;
  const golden='[1,"10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000001",true,"fixture:example","1",true,"S0_MOCK","TEST_SURFACE","MOCK","MOCK","MOCK_CONNECT"]';
  assert.equal(tuple(id,request),golden);
  assert.equal(tuple(id,{scope:request.scope,consentReceiptId:request.consentReceiptId}),golden);
  for(const value of [{...request,consentReceiptId:'10000000-0000-4000-8000-000000000002'},{...request,scope:{...scope,selectedSkill:{...scope.selectedSkill,revision:'2'}}},{...request,scope:{...scope,target:{...scope.target,surface:'FUTURE_SCOPE'}}}])assert.notEqual(tuple(id,value),golden);
  assert.notEqual(tuple('10000000-0000-4000-8000-000000000002',request),golden);
});
test('time, pagination, errors and existing health compatibility',()=>{
  for(const status of ['ok','degraded'])assert(c.HealthResponseSchema.safeParse({...examples.HealthResponse,status,db:status==='ok'?'up':'down'}).success);
  for(const value of ['infinity','2026-02-30T00:00:00.000Z',42,new Date()])assert(!c.TimestampSchema.safeParse(value).success);
  assert(!c.ConsentReceiptResponseSchema.safeParse({...examples.ConsentReceiptResponse,expiresAt:time}).success);
  assert(!c.EvidenceRecordSchema.safeParse({...evidence,occurredAt:'2026-11-01T00:00:00.000Z'}).success);
  assert.deepEqual(c.EvidenceQuerySchema.parse({}),{limit:20});
  for(const value of [{limit:'20'},{limit:0},{limit:101},{cursor:'x'.repeat(257)}])assert(!c.EvidenceQuerySchema.safeParse(value).success);
  assert(!c.ErrorResponseSchema.safeParse({error:{...examples.ErrorResponse.error,code:'SQL_FAILURE',stack:'private'}}).success);
});
