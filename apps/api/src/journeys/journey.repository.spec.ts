import { describe, expect, it } from 'vitest';
import type { PoolClient } from 'pg';
import type { DbService } from '../db/db.service';
import { issueContext, requestContext, AuthorizationContext } from '../authorization/authorization-context';
import { SyntheticFixtureResolver } from '../fixtures/synthetic-fixture.resolver';
import { JourneyRepository } from './journey.repository';
const owner = '10000000-0000-4000-8000-000000000001';
const id = '10000000-0000-4000-8000-000000000003';
function context(mutation = true) { const r = {}; issueContext(r, { ownerId: owner, digest: Buffer.alloc(32, 1), mutation, expiresAt: '2030-01-01T00:01:00.000Z' }); return requestContext(r); }
function fixture(options: { foreign?: boolean; inactive?: boolean; failCommit?: boolean; missingFixture?: boolean } = {}) {
  const queries: { sql: string; values?: unknown[] }[] = []; let released = false;
  const row = { id, entry_path: 'A', input_kind: 'INTENT', input_text: 'meeting', selected_skill_id: null,
    selected_skill_revision: null, target_selection_id: null, product: null, surface: null, method: null,
    created_at: new Date('2030-01-01T00:00:00Z'), updated_at: new Date('2030-01-01T00:00:00Z') };
  const client = { query: async (sql: string, values?: unknown[]) => {
    queries.push({ sql, values });
    if (sql === 'COMMIT' && options.failCommit) throw new Error('sensitive SQL canary');
    if (sql.trim().startsWith('SELECT id FROM skillbot_s0.guest_sessions')) return { rows: [{ id: owner }], rowCount: options.inactive && !sql.includes('FOR UPDATE') ? 0 : 1 };
    if (sql.includes('SELECT j.id FROM')) return { rows: [], rowCount: options.foreign ? 0 : 1 };
    if (sql.includes('INSERT INTO skillbot_s0.journeys') || sql.trim().startsWith('SELECT j.id,j.entry_path')) return { rows: [row], rowCount: 1 };
    if (sql.includes('UPDATE skillbot_s0.journeys') && options.missingFixture) return { rowCount: 0, rows: [] };
    if (sql.includes('UPDATE skillbot_s0.journeys')) return { rowCount: 1, rows: [{ ...row, selected_skill_id: 'fixture:meeting-notes', selected_skill_revision: 'd1-v1',
      target_selection_id: id, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' }] };
    return { rows: [], rowCount: 0 };
  }, release: () => { released = true; } } as unknown as PoolClient;
  const db = { acquire: async () => client } as DbService;
  return { repo: new JourneyRepository(db, new SyntheticFixtureResolver()), queries, released: () => released };
}
describe('D1 closed owner transaction adapter — scripted SQL, NOT PostgreSQL proof / NOT RUN', () => {
  it('creates under server principal, locks digest and validates before commit', async () => {
    const f = fixture(); const journey = await f.repo.execute(context(), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } });
    expect(journey.selectedSkill).toBeNull();
    expect(f.queries.find(q => q.sql.includes('INSERT INTO'))?.values?.[1]).toBe(owner);
    const lock = f.queries.findIndex(q => q.sql.includes('FOR UPDATE'));
    const insert = f.queries.findIndex(q => q.sql.includes('INSERT INTO'));
    expect(lock).toBeGreaterThan(-1); expect(insert).toBeGreaterThan(lock);
    expect(f.queries.at(-1)?.sql).toBe('COMMIT'); expect(f.released()).toBe(true);
  });
  it('foreign and unknown fail404 without selection UPDATE', async () => {
    for (const candidate of [id, '10000000-0000-4000-8000-000000000099']) {
      const f = fixture({ foreign: true });
      await expect(f.repo.execute(context(), { kind: 'read', id: candidate })).rejects.toMatchObject({ status: 404 });
      expect(f.queries.some(q => q.sql.includes('UPDATE skillbot_s0.journeys'))).toBe(false);
      expect(f.queries.at(-1)?.sql).toBe('ROLLBACK');
    }
  });
  it('revoked/expired after guard401 denies before INSERT; fabricated context cannot connect', async () => {
    const f = fixture({ inactive: true });
    await expect(f.repo.execute(context(), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } })).rejects.toMatchObject({ status: 401 });
    expect(f.queries.some(q => q.sql.includes('INSERT INTO'))).toBe(false);
    await expect(f.repo.execute(new AuthorizationContext(), { kind: 'read', id })).rejects.toMatchObject({ status: 401 });
    const safe = fixture(); await expect(safe.repo.execute(context(false), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } })).rejects.toMatchObject({ status: 403 });
    expect(safe.queries).toHaveLength(0);
  });
  it('commit failure rolls back, releases and hides driver details', async () => {
    const f = fixture({ failCommit: true });
    await expect(f.repo.execute(context(), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } })).rejects.toMatchObject({ status: 503, message: 'Journey storage unavailable' });
    expect(f.queries.at(-1)?.sql).toBe('ROLLBACK'); expect(f.released()).toBe(true);
  });
  it('missing fixture selection cannot become fake committed success', async () => {
    const f = fixture({ missingFixture: true }); const choice = new SyntheticFixtureResolver().resolve({ entryPath: 'A', intent: 'meeting' });
    await expect(f.repo.execute(context(), { kind: 'select', id, selectedSkill: choice.selectedSkill, target: choice.target })).rejects.toMatchObject({ status: 503 });
    expect(f.queries.at(-1)?.sql).toBe('ROLLBACK'); expect(f.queries.some(q => q.sql === 'COMMIT')).toBe(false);
  });
  it('selection SQL is owner and active-digest scoped; alternate fixture revision refused', async () => {
    const f = fixture(); const resolver = new SyntheticFixtureResolver(); const choice = resolver.resolve({ entryPath: 'A', intent: 'meeting' });
    expect((await f.repo.execute(context(), { kind: 'select', id, selectedSkill: choice.selectedSkill, target: choice.target })).selectedSkill).toEqual(choice.selectedSkill);
    const update = f.queries.find(q => q.sql.includes('UPDATE skillbot_s0.journeys'))!;
    expect(update.sql).toContain('j.owner_session_id=$2'); expect(update.sql).toContain('g.token_digest=$8');
    expect(update.values?.[1]).toBe(owner);
    const wrong = fixture(); await expect(wrong.repo.execute(context(), { kind: 'select', id, selectedSkill: { ...choice.selectedSkill, revision: 'other' }, target: choice.target })).rejects.toMatchObject({ status: 400 });
    expect(wrong.queries.some(q => q.sql.includes('UPDATE skillbot_s0.journeys'))).toBe(false);
  });
});
