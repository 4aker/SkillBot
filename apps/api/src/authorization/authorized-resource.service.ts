import {
  ForbiddenException, HttpException, Injectable, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import type { PoolClient, QueryResult, QueryResultRow } from 'pg';
import { DbService } from '../db/db.service';
import { type AuthorizationContext, contextState } from './authorization-context';
import { OwnedResourceRepository, type PrivateResource } from './owned-resource.repository';

export interface OwnedTransaction {
  /** Trusted server repository SQL only; never pass raw browser SQL/owner fields. */
  query<Row extends QueryResultRow>(sql: string, values?: unknown[]): Promise<QueryResult<Row>>;
}

/** Reusable owner transaction, NOT a domain mutation or grant to future D–G routes. */
@Injectable()
export class AuthorizedResourceService {
  constructor(private readonly db: DbService, private readonly owners: OwnedResourceRepository) {}

  async access<T>(
    context: AuthorizationContext,
    resource: PrivateResource,
    mode: 'read' | 'write',
    action: (transaction: OwnedTransaction) => Promise<T>,
  ): Promise<T> {
    const principal = contextState(context);
    if (mode === 'write' && !principal.mutation) throw new ForbiddenException('Request forbidden');
    let client: PoolClient | undefined;
    let discard = false;
    let open = false;
    try {
      client = await this.db.acquire();
      const connection = client;
      await connection.query(mode === 'read'
        ? 'BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY'
        : 'BEGIN ISOLATION LEVEL READ COMMITTED');
      open = true;
      await connection.query("SET LOCAL lock_timeout = '250ms'");
      await connection.query("SET LOCAL statement_timeout = '1s'");
      await connection.query("SET LOCAL idle_in_transaction_session_timeout = '2s'");
      // Serialize with C1 rotate/revoke. No cached guard decision/UUID-only fallback.
      if (mode === 'write') {
        const locked = await connection.query('SELECT id FROM skillbot_s0.guest_sessions WHERE token_digest=$1 FOR UPDATE', [principal.digest]);
        if (locked.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      }
      const active = async () => {
        const result = await connection.query(`SELECT id FROM skillbot_s0.guest_sessions
          WHERE token_digest=$1 AND id=$2 AND revoked_at IS NULL AND expires_at > clock_timestamp()`,
        [principal.digest, principal.ownerId]);
        if (result.rowCount !== 1) throw new UnauthorizedException('Authentication required');
      };
      await active(); // clock evaluated after lock, not transaction-start time
      await this.owners.requireOwned(connection, principal.ownerId, resource);
      let usable = true;
      let busy = false;
      let pending: Promise<unknown> | undefined;
      let failed = false;
      const transaction: OwnedTransaction = {
        query: <Row extends QueryResultRow>(sql: string, values?: unknown[]): Promise<QueryResult<Row>> => {
          if (!usable || !open || busy) return Promise.reject(new UnauthorizedException('Authentication required'));
          busy = true;
          const operation = (async () => {
          // Recheck immediately before EVERY trusted repository statement, including
          // after callback delays. End-of-transaction recheck rolls back any work
          // whose session expires during execution; no post-expiry committed write.
          await active();
          await this.owners.requireOwned(connection, principal.ownerId, resource);
          return connection.query<Row>(sql, values);
          })();
          pending = operation;
          // Attach rejection observer immediately; caller still receives the original
          // rejection. Never release/commit while an unawaited callback query is running.
          void operation.then(() => { busy = false; }, () => { busy = false; failed = true; });
          return operation;
        },
      };
      let result: T;
      try {
        result = await action(transaction);
        if (busy) {
          usable = false;
          await pending;
          throw new ForbiddenException('Private operation must be awaited');
        }
      } finally {
        usable = false;
        await pending?.catch(() => undefined);
      }
      if (failed) throw new ForbiddenException('Private operation failed');
      await active(); // expiry during work rolls the entire transaction back
      await connection.query('COMMIT');
      open = false;
      return result;
    } catch (error) {
      if (client && open) {
        try { await client.query('ROLLBACK'); } catch { discard = true; }
      }
      if (error instanceof HttpException && [401, 403, 404].includes(error.getStatus())) throw error;
      throw new ServiceUnavailableException('Private storage unavailable');
    } finally { open = false; client?.release(discard); }
  }
}
