import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('renders the bootstrap heading', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)));
    render(<App />);
    expect(screen.getByRole('heading', { name: 'SkillBot' })).toBeInTheDocument();
  });

  it('shows a healthy API state after a successful health call', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          status: 'ok',
          db: 'up',
          service: 'skillbot-api',
          checkedAt: new Date().toISOString(),
        }),
      })),
    );

    render(<App />);

    const status = await screen.findByTestId('api-status');
    expect(status).toHaveTextContent(/API\s+ok/);
    expect(status).toHaveTextContent(/PostgreSQL\s+up/);
  });

  it('shows a degraded state when the API reports the database down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({
          status: 'degraded',
          db: 'down',
          service: 'skillbot-api',
          checkedAt: new Date().toISOString(),
        }),
      })),
    );

    render(<App />);

    const status = await screen.findByTestId('api-status');
    expect(status).toHaveTextContent(/degraded/);
    expect(status).toHaveTextContent(/down/);
  });

  it('shows an unavailable state when the API cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Failed to fetch');
      }),
    );

    render(<App />);

    const status = await screen.findByTestId('api-status');
    expect(status).toHaveTextContent(/unavailable/);
  });
});
