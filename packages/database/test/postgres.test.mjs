import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { connectDisposable, migrate, schemaSnapshot, loadMigration, LOCK_KEY } from '../src/runner.mjs';

// Explicitly invoked only in isolated CI, never by `npm test`.
const time='2026-10-31T00:00:00.000Z';
const later='2026-10-31T01:00:00.000Z';
const fixed = n => `10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const ids={owner:fixed(1),other:fixed(2),target:fixed(3),journey:fixed(4),otherJourney:fixed(5),consent:fixed(6),otherConsent:fixed(7),attempt:fixed(8),outbox:fixed(9)};
async function insert(client,table,values){
  const keys=Object.keys(values);
  return client.query(`INSERT INTO skillbot_s0.${table} (${keys.join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')})`,Object.values(values));
}
const attemptRow=(overrides={})=>({id:randomUUID(),journey_id:ids.journey,owner_session_id:ids.owner,consent_receipt_id:ids.consent,action:'MOCK_CONNECT',idempotency_key:randomUUID(),request_fingerprint:Buffer.alloc(32,1),operation_state:'QUEUED',created_at:time,updated_at:time,...overrides});
const receiptRow=(overrides={})=>({id:randomUUID(),journey_id:ids.journey,owner_session_id:ids.owner,selected_skill_id:'fixture:example',selected_skill_revision:'1',target_selection_id:ids.target,actor:'MOCK',action:'MOCK_CONNECT',policy_version:'test-1',granted_at:time,expires_at:later,...overrides});
async function seed(c){
  for(const owner of [ids.owner,ids.other])await insert(c,'guest_sessions',{id:owner,token_digest:Buffer.from(owner.replaceAll('-','').repeat(2),'hex'),created_at:time,updated_at:time,expires_at:later});
  await insert(c,'selected_skill_refs',{id:'fixture:example',revision:'1',fixture:true,origin:'SYNTHETIC_FIXTURE',created_at:time});
  await insert(c,'target_selections',{id:ids.target,fixture:true,product:'S0_MOCK',surface:'TEST_SURFACE',method:'MOCK',created_at:time});
  for(const [journey,owner,entry,kind] of [[ids.journey,ids.owner,'A','INTENT'],[ids.otherJourney,ids.other,'B','KNOWN_URL']])await insert(c,'journeys',{id:journey,owner_session_id:owner,entry_path:entry,input_kind:kind,input_text:'Synthetic fixture only',selected_skill_id:'fixture:example',selected_skill_revision:'1',target_selection_id:ids.target,created_at:time,updated_at:time});
  await insert(c,'consent_receipts',receiptRow({id:ids.consent}));
  await insert(c,'consent_receipts',receiptRow({id:ids.otherConsent,journey_id:ids.otherJourney,owner_session_id:ids.other}));
  await insert(c,'attempts',attemptRow({id:ids.attempt}));
  await insert(c,'outbox_events',{id:ids.outbox,attempt_id:ids.attempt,event_type:'MOCK_ATTEMPT_REQUESTED',delivery_state:'PENDING',delivery_count:0,available_at:time,created_at:time,updated_at:time});
}
async function expectSqlState(fn,code){await assert.rejects(fn,error=>error.code===code);}

test('PostgreSQL17 restricted migration and data-integrity suite', async(t)=>{
  const c=await connectDisposable();
  try {
    const privileges=(await c.query(`SELECT current_user AS identity,has_database_privilege(current_user,current_database(),'CREATE') AS create_schema,has_schema_privilege(current_user,'public','CREATE') AS public_create,rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user`)).rows[0];
    assert.equal(privileges.create_schema,true); assert.equal(privileges.public_create,false); assert.equal(privileges.rolsuper,false); assert.equal(privileges.rolcreatedb,false); assert.equal(privileges.rolcreaterole,false);
    assert.equal(await migrate(c,'up'),'applied');
    assert.equal(await migrate(c,'status'),'current');
    assert.equal(await migrate(c,'up'),'current');
    const initialSnapshot=await schemaSnapshot(c);
    await mkdir(new URL('../../../test-results/',import.meta.url),{recursive:true});
    await writeFile(new URL('../../../test-results/schema-postgres17.json',import.meta.url),JSON.stringify(initialSnapshot,null,2)+'\n');
    await writeFile(new URL('../../../test-results/migration-privileges.json',import.meta.url),JSON.stringify(privileges,null,2)+'\n');
    assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.target_selections')).rows[0].n,0);
    assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.selected_skill_refs')).rows[0].n,0);
    await seed(c);
    await t.test('shared static fixture tuple, A/B and nonblank/synthetic constraints',async()=>{
      assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.journeys WHERE target_selection_id=$1',[ids.target])).rows[0].n,2);
      await expectSqlState(()=>insert(c,'target_selections',{id:randomUUID(),fixture:true,product:'S0_MOCK',surface:'TEST_SURFACE',method:'MOCK',created_at:time}),'23505');
      for(const overrides of [{fixture:false},{revision:''},{id:'real:skill'}])await expectSqlState(()=>insert(c,'selected_skill_refs',{id:'fixture:negative',revision:'2',fixture:true,origin:'SYNTHETIC_FIXTURE',created_at:time,...overrides}),'23514');
      for(const override of [{selected_skill_revision:null},{selected_skill_revision:'missing'},{target_selection_id:randomUUID()},{entry_path:'C'},{input_text:' '},{created_at:'infinity'}]){
        const row={id:randomUUID(),owner_session_id:ids.owner,entry_path:'A',input_kind:'INTENT',input_text:'synthetic',selected_skill_id:'fixture:example',selected_skill_revision:'1',created_at:time,updated_at:time,...override};
        await assert.rejects(insert(c,'journeys',row));
      }
      await expectSqlState(()=>insert(c,'guest_sessions',{id:randomUUID(),token_digest:Buffer.alloc(3),created_at:time,updated_at:time,expires_at:later}),'23514');
    });
    await t.test('cross-owner composite foreign keys and invalid scope reject',async()=>{
      await expectSqlState(()=>insert(c,'consent_receipts',receiptRow({owner_session_id:ids.other})),'23503');
      await expectSqlState(()=>insert(c,'attempts',attemptRow({consent_receipt_id:ids.otherConsent})),'23503');
      await expectSqlState(()=>insert(c,'consent_receipts',receiptRow({expires_at:time})),'23514');
      await expectSqlState(()=>insert(c,'consent_receipts',receiptRow({actor:'USER'})),'23514');
      await expectSqlState(()=>insert(c,'attempts',attemptRow({request_fingerprint:Buffer.alloc(1)})),'23514');
      await expectSqlState(()=>insert(c,'attempts',attemptRow({idempotency_key:'bad key'})),'23514');
      await expectSqlState(()=>insert(c,'attempts',attemptRow({operation_state:'INSTALLED'})),'23514');
      await expectSqlState(()=>insert(c,'attempts',attemptRow({action:null})),'23502');
    });
    await t.test('immutable records, changed journey selection does not rewrite consent',async()=>{
      for(const [table,key,value] of [['selected_skill_refs','revision','2'],['target_selections','surface','OTHER'],['consent_receipts','policy_version','changed']]){
        await expectSqlState(()=>c.query(`UPDATE skillbot_s0.${table} SET ${key}=$1`,[value]),'23514');
        await expectSqlState(()=>c.query(`DELETE FROM skillbot_s0.${table}`),'23514');
      }
      await c.query('UPDATE skillbot_s0.journeys SET selected_skill_id=NULL,selected_skill_revision=NULL WHERE id=$1',[ids.journey]);
      assert.equal((await c.query('SELECT selected_skill_revision FROM skillbot_s0.consent_receipts WHERE id=$1',[ids.consent])).rows[0].selected_skill_revision,'1');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.attempts SET request_fingerprint=$1 WHERE id=$2',[Buffer.alloc(32,2),ids.attempt]),'23514');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.journeys SET owner_session_id=$1 WHERE id=$2',[ids.other,ids.journey]),'23514');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.guest_sessions SET id=$1 WHERE id=$2',[randomUUID(),ids.owner]),'23514');
      await c.query('UPDATE skillbot_s0.attempts SET mock_effect_recorded_at=$1 WHERE id=$2',[time,ids.attempt]);
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.attempts SET mock_effect_recorded_at=NULL WHERE id=$1',[ids.attempt]),'23514');
    });
    await t.test('lease start anchor, nullability and mutable updated_at',async()=>{
      const token=randomUUID();
      await c.query("UPDATE skillbot_s0.outbox_events SET delivery_state='LEASED',lease_token=$1,leased_at=$2,lease_expires_at=$3 WHERE id=$4",[token,time,later,ids.outbox]);
      await c.query("UPDATE skillbot_s0.outbox_events SET updated_at='2026-11-01T00:00:00Z' WHERE id=$1",[ids.outbox]);
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.outbox_events SET leased_at=$1 WHERE id=$2',[later,ids.outbox]),'23514');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.outbox_events SET lease_expires_at=$1 WHERE id=$2',[time,ids.outbox]),'23514');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.outbox_events SET lease_token=NULL WHERE id=$1',[ids.outbox]),'23514');
      await expectSqlState(()=>c.query("UPDATE skillbot_s0.outbox_events SET delivery_state='HELD_UNKNOWN' WHERE id=$1",[ids.outbox]),'23514');
      await c.query("UPDATE skillbot_s0.outbox_events SET delivery_state='HELD_UNKNOWN',lease_token=NULL,leased_at=NULL,lease_expires_at=NULL WHERE id=$1",[ids.outbox]);
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.outbox_events SET lease_token=$1 WHERE id=$2',[randomUUID(),ids.outbox]),'23514');
    });
    await t.test('truthful evidence and append-only invariants',async()=>{
      const row={id:randomUUID(),attempt_id:ids.attempt,source:'MOCK_ADAPTER',claim:'OUTCOME_UNKNOWN',qualification:'UNVERIFIED',occurred_at:time,recorded_at:time};
      await insert(c,'evidence_records',row);
      for(const override of [{qualification:'VERIFIED'},{claim:'INSTALLED'},{source:'VENDOR'},{occurred_at:later}])await expectSqlState(()=>insert(c,'evidence_records',{...row,id:randomUUID(),...override}),'23514');
      await expectSqlState(()=>c.query('UPDATE skillbot_s0.evidence_records SET recorded_at=$1',[later]),'23514');
      await expectSqlState(()=>c.query('DELETE FROM skillbot_s0.evidence_records'),'23514');
      await expectSqlState(()=>c.query('DELETE FROM skillbot_s0.attempts WHERE id=$1',[ids.attempt]),'23503');
    });
    await t.test('two independent transactions, one owner/action/key commits once',async()=>{
      const a=await connectDisposable(),b=await connectDisposable();
      const key='concurrent-constraint';
      try {
        await a.query('BEGIN'); await b.query('BEGIN');
        await insert(a,'attempts',attemptRow({idempotency_key:key}));
        const pid=(await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        const competing=insert(b,'attempts',attemptRow({idempotency_key:key})).then(()=>({ok:true}),error=>({error}));
        // Observe actual server lock contention, not a sleep-based race.
        let waiting=false;
        for(let i=0;i<200;i++){
          const state=(await c.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1',[pid])).rows[0];
          if(state?.wait_event_type==='Lock'){waiting=true;break;}
        }
        assert(waiting,'second transaction must contend before first commit');
        await a.query('COMMIT');
        assert.equal((await competing).error?.code,'23505'); await b.query('ROLLBACK');
        assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.attempts WHERE owner_session_id=$1 AND idempotency_key=$2',[ids.owner,key])).rows[0].n,1);
        await expectSqlState(()=>insert(c,'attempts',attemptRow({idempotency_key:key,request_fingerprint:Buffer.alloc(32,3)})),'23505');
        await insert(c,'attempts',attemptRow({journey_id:ids.otherJourney,owner_session_id:ids.other,consent_receipt_id:ids.otherConsent,idempotency_key:key}));
      } finally {await a.query('ROLLBACK');await b.query('ROLLBACK');await a.end();await b.end();}
    });
    await t.test('history, checksum, unknown version and structural drift fail closed',async()=>{
      const m=await loadMigration();
      await assert.rejects(migrate(c,'up',{...m,checksum:'0'.repeat(64)}),/checksum/);
      await c.query("UPDATE skillbot_s0.migration_history SET version='unexpected'");
      await assert.rejects(migrate(c,'status'),/history/);
      await c.query("UPDATE skillbot_s0.migration_history SET version='001_s0'");
      await c.query('ALTER TABLE skillbot_s0.attempts ADD COLUMN unexpected text');
      await assert.rejects(migrate(c,'down'),/drift/);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.attempts')).rows[0].n,3);
      await c.query('ALTER TABLE skillbot_s0.attempts DROP COLUMN unexpected');
      assert.equal(await migrate(c,'status'),'current');
    });
    await t.test('up/down/up preserves unrelated sentinel; transactional DDL failure leaves no schema',async()=>{
      const sentinel=(await c.query('SELECT value FROM public.unrelated_sentinel')).rows;
      assert.equal(await migrate(c,'down'),'removed');
      assert.deepEqual((await c.query('SELECT value FROM public.unrelated_sentinel')).rows,sentinel);
      const m=await loadMigration();
      await assert.rejects(migrate(c,'up',{...m,up:m.up+'\nSELECT s0_deliberately_missing_function();'}));
      assert.equal((await c.query("SELECT count(*)::int AS n FROM pg_namespace WHERE nspname='skillbot_s0'")).rows[0].n,0);
      await c.query('CREATE SCHEMA skillbot_s0');
      await assert.rejects(migrate(c,'up')); // pre-existing unrelated schema not adopted
      await c.query('DROP SCHEMA skillbot_s0');
      assert.equal(await migrate(c,'up'),'applied');
      assert.equal((await c.query('SELECT count(*)::int AS n FROM skillbot_s0.target_selections')).rows[0].n,0);
      assert.deepEqual(await schemaSnapshot(c),initialSnapshot);
      await seed(c);
    });
    await t.test('migration advisory lock serializes independent runners',async()=>{
      const a=await connectDisposable(),b=await connectDisposable();
      try{
        await a.query('BEGIN');await a.query('SELECT pg_advisory_xact_lock($1)',[LOCK_KEY]);
        const pid=(await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        const pending=migrate(b,'status');
        let waiting=false;
        for(let i=0;i<200;i++)if((await c.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1',[pid])).rows[0]?.wait_event_type==='Lock'){waiting=true;break;}
        await a.query('COMMIT');assert(waiting);assert.equal(await pending,'current');
      }finally{await a.query('ROLLBACK');await a.end();await b.end();}
    });
    assert.deepEqual((await c.query('SELECT value FROM public.unrelated_sentinel')).rows,[{value:'preserve-me'}]);
  } finally { await c.end(); }
});
