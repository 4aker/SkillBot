import {
  ForbiddenException, HttpException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DbService } from '../db/db.service';
import { type AuthorizationContext, contextState } from './authorization-context';
import { OwnedResourceRepository, type PrivateResource } from './owned-resource.repository';

export type AuthorizedOperation = {
  /** C2 has no domain mutation. write-check serializes authorization with C1 lifecycle. */
  kind: 'inspect' | 'write-check';
  resource: PrivateResource;
};

/** Closed C2 authorization operations. Never returns a connection or SQL capability. */
@Injectable()
export class AuthorizedResourceService {
  constructor(private readonly db: DbService, private readonly owners: OwnedResourceRepository) {}

  async execute(context: AuthorizationContext, operation: AuthorizedOperation): Promise<{ authorized: true }> {
    const principal = contextState(context);
    // Reject legacy callback/SQL/owner/table parameters even from untyped callers.
    if (arguments.length !== 2 || !operation || typeof operation !== 'object' ||
        Object.keys(operation).sort().join(',') !== 'kind,resource' ||
        !['inspect', 'write-check'].includes(operation.kind)) throw new NotFoundException('Resource not found');
    const mode = operation.kind === 'write-check' ? 'write' : 'read';
    if (mode === 'write' && !principal.mutation) throw new ForbiddenException('Request forbidden');
    const resource = this.owners.snapshot(operation.resource);
    let client: PoolClient | undefined;
    let discard = false;
    let open = false;
    try {
      client = await this.db.acquire();
      await client.query(mode === 'read'
        ? 'BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY'
        : 'BEGIN ISOLATION LEVEL READ COMMITTED');
      open = true;
      await client.query("SET LOCAL lock_timeout = '250ms'");
      await client.query("SET LOCAL statement_timeout = '1s'");
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '2s'");
      if (mode === 'write') {
        const locked = await client.query('SELECT id FROM skillbot_s0.guest_sessions WHERE token_digest=$1 FOR UPDATE', [principal.digest]);
        if (locked.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      }
      const active = async () => {
        const result = await client!.query(`SELECT id FROM skillbot_s0.guest_sessions
          WHERE token_digest=$1 AND id=$2 AND revoked_at IS NULL AND expires_at > clock_timestamp()`,
        [principal.digest, principal.ownerId]);
        if (result.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      };
      await active();
      // This fixed owner+resource-predicated SELECT IS the authorized operation.
      // No callback can swap in B's id, another table, SQL or a guest_sessions write.
      await this.owners.requireOwned(client, principal.ownerId, resource);
      await active();
      await client.query('COMMIT');
      open = false;
      return { authorized: true };
    } catch (error) {
      if (client && open) {
        try { await client.query('ROLLBACK'); } catch { discard = true; }
      }
      if (error instanceof HttpException && [401, 403, 404].includes(error.getStatus())) throw error;
      throw new ServiceUnavailableException('Private storage unavailable');
    } finally { client?.release(discard); }
  }
}
