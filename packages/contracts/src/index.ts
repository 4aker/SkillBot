/**
 * Versioned S0-B transport contracts. Shapes only; no endpoints or behaviors.
 * The S0-A health type and endpoint remain backward compatible.
 */

export type HealthStatus = 'ok' | 'degraded';

export type DatabaseStatus = 'up' | 'down';

/** Response body of `GET /api/v1/health`. */
export interface HealthResponse {
  /** Overall service status; `ok` only when the database answered. */
  status: HealthStatus;
  /** Real database connectivity, based on a parameter-free `SELECT 1`. */
  db: DatabaseStatus;
  /** Stable service identifier. */
  service: 'skillbot-api';
  /** ISO-8601 timestamp of the check. */
  checkedAt: string;
}

export const HEALTH_ENDPOINT = '/api/v1/health';

export * from './schemas.js';
export * from './session-schemas.js';
export * from './d1-schemas.js';
