export const id = '10000000-0000-4000-8000-000000000001';
export const time = '2026-10-31T00:00:00.000Z';
export const scope = {selectedSkill:{fixture:true,id:'fixture:example',revision:'1'},target:{fixture:true,product:'S0_MOCK',surface:'TEST_SURFACE',method:'MOCK'},actor:'MOCK',action:'MOCK_CONNECT'};
export const evidence = {id,source:'MOCK_ADAPTER',claim:'OUTCOME_UNKNOWN',qualification:'UNVERIFIED',occurredAt:time,recordedAt:time};
export const attempt = {id,journeyId:id,consentReceiptId:id,scope,operationState:'OUTCOME_UNKNOWN',evidenceQualification:'UNVERIFIED',createdAt:time,updatedAt:time,evidence:[]};
export const examples = {
  SelectedSkillRef:scope.selectedSkill,TargetSelection:scope.target,ActionScope:scope,JourneyIntent:{entryPath:'A',intent:'Synthetic example only'},OperationState:'OUTCOME_UNKNOWN',EvidenceRecord:evidence,
  HealthResponse:{status:'ok',db:'up',service:'skillbot-api',checkedAt:time},CreateJourneyRequest:{entryPath:'B',knownSkill:{kind:'URL',value:'https://example.invalid/fixture'}},SelectJourneyRequest:{selectedSkill:scope.selectedSkill,target:scope.target},
  JourneyResponse:{id,intent:{entryPath:'B',knownSkill:{kind:'IDENTITY',value:'Synthetic example'}},selectedSkill:null,target:null,createdAt:time,updatedAt:time},
  SubmitConsentRequest:{scope,policyVersion:'s0-test-1',accepted:true},ConsentReceiptResponse:{id,journeyId:id,scope,policyVersion:'s0-test-1',grantedAt:time,expiresAt:'2026-10-31T01:00:00.000Z'},
  SubmitAttemptRequest:{consentReceiptId:id,scope},AttemptHeaders:{'Idempotency-Key':'fixture-key_1'},AttemptResponse:attempt,SubmitAttemptResponse:{attempt,disposition:'CREATED'},EvidenceQuery:{limit:20},EvidencePage:{attemptId:id,scope,items:[evidence],nextCursor:null},JourneyParams:{journeyId:id},AttemptParams:{attemptId:id},ErrorResponse:{error:{code:'VALIDATION_ERROR',message:'Invalid request',requestId:id,issues:[{path:'scope.actor',code:'INVALID_VALUE'}]}},
};
