import { Injectable, NotFoundException } from '@nestjs/common';
import type { PoolClient } from 'pg';

export type PrivateResource =
  | { kind: 'journey'; id: string }
  | { kind: 'consent'; id: string; journeyId: string }
  | { kind: 'attempt'; id: string; journeyId: string }
  | { kind: 'evidence'; id: string; attemptId: string; journeyId: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Authorization predicates only, not D–G domain behavior or public routes. */
@Injectable()
export class OwnedResourceRepository {
  snapshot(input: PrivateResource): PrivateResource {
    if (!input || typeof input !== 'object') throw new NotFoundException('Resource not found');
    const allowed = input.kind === 'journey' ? ['id', 'kind']
      : input.kind === 'consent' || input.kind === 'attempt' ? ['id', 'journeyId', 'kind']
      : input.kind === 'evidence' ? ['attemptId', 'id', 'journeyId', 'kind'] : null;
    if (!allowed || Object.keys(input).sort().join(',') !== allowed.join(',')) throw new NotFoundException('Resource not found');
    const resource = { ...input };
    const ids = [resource.id];
    if ('journeyId' in resource) ids.push(resource.journeyId);
    if ('attemptId' in resource) ids.push(resource.attemptId);
    if (!ids.every(id => typeof id === 'string' && uuid.test(id))) throw new NotFoundException('Resource not found');
    return Object.freeze(resource);
  }

  async requireOwned(client: PoolClient, ownerId: string, input: PrivateResource): Promise<void> {
    const resource = this.snapshot(input);
    let sql: string;
    let parameters: string[];
    switch (resource.kind) {
      case 'journey':
        sql = `SELECT j.id FROM skillbot_s0.journeys j WHERE j.id=$1 AND j.owner_session_id=$2`;
        parameters = [resource.id, ownerId]; break;
      case 'consent':
        sql = `SELECT c.id FROM skillbot_s0.consent_receipts c
          JOIN skillbot_s0.journeys j ON j.id=c.journey_id AND j.owner_session_id=c.owner_session_id
          WHERE c.id=$1 AND c.owner_session_id=$2 AND j.id=$3 AND j.owner_session_id=$2`;
        parameters = [resource.id, ownerId, resource.journeyId]; break;
      case 'attempt':
        sql = `SELECT a.id FROM skillbot_s0.attempts a
          JOIN skillbot_s0.journeys j ON j.id=a.journey_id AND j.owner_session_id=a.owner_session_id
          WHERE a.id=$1 AND a.owner_session_id=$2 AND j.id=$3 AND j.owner_session_id=$2`;
        parameters = [resource.id, ownerId, resource.journeyId]; break;
      case 'evidence':
        sql = `SELECT e.id FROM skillbot_s0.evidence_records e
          JOIN skillbot_s0.attempts a ON a.id=e.attempt_id
          JOIN skillbot_s0.journeys j ON j.id=a.journey_id AND j.owner_session_id=a.owner_session_id
          WHERE e.id=$1 AND a.owner_session_id=$2 AND a.id=$3 AND j.id=$4 AND j.owner_session_id=$2`;
        parameters = [resource.id, ownerId, resource.attemptId, resource.journeyId]; break;
      default: throw new NotFoundException('Resource not found');
    }
    const result = await client.query(sql, parameters);
    if (result.rowCount !== 1) throw new NotFoundException('Resource not found');
  }
}
