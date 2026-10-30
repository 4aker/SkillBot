import { useEffect, useState } from 'react';
import type { HealthResponse } from '@skillbot/contracts';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

type ApiState =
  | { kind: 'loading' }
  | { kind: 'ok'; health: HealthResponse }
  | { kind: 'degraded'; health: HealthResponse }
  | { kind: 'unavailable'; message: string };

export function App() {
  const [state, setState] = useState<ApiState>({ kind: 'loading' });

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function load(): Promise<void> {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/health`, {
          signal: controller.signal,
        });
        const health = (await response.json()) as HealthResponse;
        if (cancelled) {
          return;
        }
        setState(
          health.status === 'ok'
            ? { kind: 'ok', health }
            : { kind: 'degraded', health },
        );
      } catch (error) {
        if (cancelled || controller.signal.aborted) {
          return;
        }
        setState({
          kind: 'unavailable',
          message: error instanceof Error ? error.message : 'unknown error',
        });
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', margin: '3rem auto', maxWidth: '40rem' }}>
      <h1 style={{ marginBottom: '0.25rem' }}>SkillBot</h1>
      <p style={{ marginTop: 0, color: '#555' }}>
        S0-A bootstrap — React + Vite Web with a real API health check.
      </p>

      <section
        aria-live="polite"
        data-testid="api-status"
        style={{
          border: '1px solid #ddd',
          borderRadius: '0.5rem',
          padding: '1rem',
          marginTop: '1.5rem',
        }}
      >
        {state.kind === 'loading' && <span>Checking API…</span>}

        {state.kind === 'ok' && (
          <span>
            API <strong>ok</strong> · PostgreSQL <strong>{state.health.db}</strong>
          </span>
        )}

        {state.kind === 'degraded' && (
          <span>
            API <strong>degraded</strong> · PostgreSQL <strong>{state.health.db}</strong> — database is
            not reachable from the API.
          </span>
        )}

        {state.kind === 'unavailable' && (
          <span>
            API <strong>unavailable</strong> — {state.message}
          </span>
        )}
      </section>
    </main>
  );
}
