import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';

/**
 * Pooled PostgreSQL access for the API.
 *
 * Connection settings come exclusively from environment variables
 * (PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD). Values are never logged
 * and never returned over HTTP.
 */
@Injectable()
export class DbService implements OnModuleDestroy {
  private pool: Pool | undefined;

  private getPool(): Pool {
    if (!this.pool) {
      this.pool = new Pool({
        host: process.env.PGHOST ?? '127.0.0.1',
        port: Number(process.env.PGPORT ?? 5432),
        database: process.env.PGDATABASE ?? 'skillbot_s0_dev',
        user: process.env.PGUSER ?? 'skillbot_s0_app',
        password: process.env.PGPASSWORD ?? '',
        max: 5,
        connectionTimeoutMillis: 3000,
        idleTimeoutMillis: 10000,
        application_name: 'skillbot-api',
      });
      // An error on an idle client must not crash the process; per-query
      // failures are reported through the caller instead.
      this.pool.on('error', () => undefined);
    }
    return this.pool;
  }

  /** Parameter-free round-trip: proves the pool can reach PostgreSQL. */
  async ping(): Promise<void> {
    const client = await this.getPool().connect();
    try {
      await client.query('SELECT 1');
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}
