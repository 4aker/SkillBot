import { ForbiddenException, HttpException, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { PoolClient, QueryResultRow } from 'pg';
import { CreateJourneyRequestSchema, JourneyParamsSchema, SelectJourneyRequestSchema, JourneyResponseSchema, type JourneyIntent, type JourneyResponse,
  type SelectedSkillRef, type TargetSelection } from '@skillbot/contracts';
import { contextState, type AuthorizationContext } from '../authorization/authorization-context';
import { OwnedResourceRepository } from '../authorization/owned-resource.repository';
import { DbService } from '../db/db.service';
import { SyntheticFixtureResolver } from '../fixtures/synthetic-fixture.resolver';

interface JourneyRow extends QueryResultRow {
  id: string; entry_path: 'A' | 'B'; input_kind: 'INTENT' | 'KNOWN_IDENTITY' | 'KNOWN_URL'; input_text: string;
  selected_skill_id: string | null; selected_skill_revision: string | null;
  target_selection_id: string | null; product: string | null; surface: string | null; method: string | null;
  created_at: Date; updated_at: Date;
}
const columns = `j.id,j.entry_path,j.input_kind,j.input_text,j.selected_skill_id,j.selected_skill_revision,
  j.target_selection_id,t.product,t.surface,t.method,j.created_at,j.updated_at`;
const from = `FROM skillbot_s0.journeys j LEFT JOIN skillbot_s0.target_selections t ON t.id=j.target_selection_id`;
function response(row: JourneyRow | undefined): JourneyResponse {
  if (!row) throw new NotFoundException('Resource not found');
  if (!((row.entry_path === 'A' && row.input_kind === 'INTENT') ||
        (row.entry_path === 'B' && ['KNOWN_IDENTITY', 'KNOWN_URL'].includes(row.input_kind))) ||
      (row.selected_skill_id === null) !== (row.selected_skill_revision === null) ||
      (row.selected_skill_id === null) !== (row.target_selection_id === null)) {
    throw new ServiceUnavailableException('Journey storage unavailable');
  }
  const intent = row.entry_path === 'A' ? { entryPath: 'A', intent: row.input_text }
    : { entryPath: 'B', knownSkill: { kind: row.input_kind === 'KNOWN_URL' ? 'URL' : 'IDENTITY', value: row.input_text } };
  return JourneyResponseSchema.parse({ id: row.id, intent,
    selectedSkill: row.selected_skill_id === null ? null : { fixture: true, id: row.selected_skill_id, revision: row.selected_skill_revision },
    target: row.target_selection_id === null ? null : { fixture: true, product: row.product, surface: row.surface, method: row.method },
    createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() });
}

/** Closed D1 operations only. No SQL/callback/owner/connection capability escapes.
 * Separate disposable-role/grant approval is REQUIRED before this adapter can run.
 */
export class JourneyRepository {
  constructor(private readonly db: DbService, private readonly fixtures: SyntheticFixtureResolver,
    private readonly owners = new OwnedResourceRepository()) {}

  async execute(context: AuthorizationContext, operation:
    | { kind: 'create'; intent: JourneyIntent }
    | { kind: 'read'; id: string }
    | { kind: 'select'; id: string; selectedSkill: SelectedSkillRef; target: TargetSelection }): Promise<JourneyResponse> {
    const principal = contextState(context);
    if (!operation || typeof operation !== 'object') throw new NotFoundException('Resource not found');
    const mutation = operation.kind !== 'read';
    if (mutation && !principal.mutation) throw new ForbiddenException('Request forbidden');
    const keys = operation.kind === 'create' ? 'intent,kind' : operation.kind === 'read' ? 'id,kind' : 'id,kind,selectedSkill,target';
    if (arguments.length !== 2 || Object.keys(operation).sort().join(',') !== keys ||
        !['create', 'read', 'select'].includes(operation.kind)) throw new NotFoundException('Resource not found');
    // Snapshot the typed request before awaiting. Service validates strict DTOs too.
    const input = structuredClone(operation);
    if (input.kind === 'create') CreateJourneyRequestSchema.parse(input.intent);
    else {
      JourneyParamsSchema.parse({ journeyId: input.id });
      if (input.kind === 'select') SelectJourneyRequestSchema.parse({ selectedSkill: input.selectedSkill, target: input.target });
    }
    let client: PoolClient | undefined, open = false, discard = false;
    try {
      client = await this.db.acquire();
      await client.query(mutation ? 'BEGIN ISOLATION LEVEL READ COMMITTED' : 'BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
      open = true;
      await client.query("SET LOCAL lock_timeout = '250ms'");
      await client.query("SET LOCAL statement_timeout = '1s'");
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '2s'");
      if (mutation) {
        const locked = await client.query('SELECT id FROM skillbot_s0.guest_sessions WHERE token_digest=$1 FOR UPDATE', [principal.digest]);
        if (locked.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      }
      const active = async () => {
        const checked = await client!.query(`SELECT id FROM skillbot_s0.guest_sessions
          WHERE token_digest=$1 AND id=$2 AND revoked_at IS NULL AND expires_at>clock_timestamp()`, [principal.digest, principal.ownerId]);
        if (checked.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      };
      await active(); // fresh server clock AFTER digest lock; stale guard alone never writes
      let result: JourneyResponse;
      if (input.kind === 'create') {
        this.fixtures.resolve(input.intent); // resolve before allocation; unknown/ambiguous never persists
        const kind = input.intent.entryPath === 'A' ? 'INTENT' : input.intent.knownSkill.kind === 'URL' ? 'KNOWN_URL' : 'KNOWN_IDENTITY';
        const text = input.intent.entryPath === 'A' ? input.intent.intent : input.intent.knownSkill.value;
        const inserted = await client.query<JourneyRow>(`WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t)
          INSERT INTO skillbot_s0.journeys (id,owner_session_id,entry_path,input_kind,input_text,created_at,updated_at)
          SELECT $1,$2,$3,$4,$5,clock.t,clock.t FROM clock
          RETURNING *,NULL::text AS product,NULL::text AS surface,NULL::text AS method`,
        [randomUUID(), principal.ownerId, input.intent.entryPath, kind, text]);
        result = response(inserted.rows[0]);
      } else {
        await this.owners.requireOwned(client, principal.ownerId, { kind: 'journey', id: input.id });
        const loaded = await client.query<JourneyRow>(`SELECT ${columns} ${from}
          WHERE j.id=$1 AND j.owner_session_id=$2 ${mutation ? 'FOR UPDATE OF j' : ''}`, [input.id, principal.ownerId]);
        result = response(loaded.rows[0]);
        if (input.kind === 'select') {
          const choice = this.fixtures.requireSelection(result.intent, input.selectedSkill);
          // Existing strict fixture-only target. Never insert/modify catalogue rows at runtime.
          if (input.target.fixture !== true || input.target.product !== choice.target.product ||
              input.target.surface !== choice.target.surface || input.target.method !== choice.target.method) {
            throw new NotFoundException('Resource not found');
          }
          await active();
          const selected = await client.query<JourneyRow>(`WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t), changed AS (
            UPDATE skillbot_s0.journeys j SET selected_skill_id=s.id,selected_skill_revision=s.revision,
              target_selection_id=t.id,updated_at=greatest(j.updated_at,clock.t)
            FROM skillbot_s0.selected_skill_refs s,skillbot_s0.target_selections t,clock
            WHERE j.id=$1 AND j.owner_session_id=$2 AND s.id=$3 AND s.revision=$4 AND s.fixture IS TRUE
              AND s.origin='SYNTHETIC_FIXTURE' AND t.fixture IS TRUE AND t.product=$5 AND t.surface=$6 AND t.method=$7
              AND EXISTS (SELECT 1 FROM skillbot_s0.guest_sessions g WHERE g.id=$2 AND g.token_digest=$8
                AND g.revoked_at IS NULL AND g.expires_at>clock.t)
            RETURNING j.*)
            SELECT ${columns} FROM changed j JOIN skillbot_s0.target_selections t ON t.id=j.target_selection_id`,
          [input.id, principal.ownerId, choice.selectedSkill.id, choice.selectedSkill.revision,
            choice.target.product, choice.target.surface, choice.target.method, principal.digest]);
          // A known catalog fixture absent from DB is fixture setup/storage failure, not fake success.
          if (selected.rowCount !== 1) throw new ServiceUnavailableException('Fixture storage unavailable');
          result = response(selected.rows[0]);
        }
      }
      await active(); // expiry during domain SQL rolls back before COMMIT
      await client.query('COMMIT'); open = false;
      return result;
    } catch (error) {
      if (client && open) { try { await client.query('ROLLBACK'); } catch { discard = true; } }
      if (error instanceof HttpException && [400, 401, 403, 404].includes(error.getStatus())) throw error;
      throw new ServiceUnavailableException('Journey storage unavailable');
    } finally { client?.release(discard); }
  }
}
