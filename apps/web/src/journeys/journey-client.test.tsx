import { describe, expect, it, vi } from 'vitest';
import { createJourneyClient } from './journey-client';
const input = { entryPath: 'A', intent: 'meeting' } as const;
describe('D1 typed relative guarded client — NOT RUN', () => {
  it('sends same-origin cookie + volatile CSRF without owner, retry or external URL', async () => {
    const send = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response('{}', { status: 503 }));
    const client = createJourneyClient(send as typeof fetch, () => 'a'.repeat(43));
    await expect(client.create(input)).rejects.toThrow('Хранилище недоступно');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toBe('/api/v1/journeys');
    expect(send.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      headers: { 'X-CSRF-Token': 'a'.repeat(43) }, body: JSON.stringify(input) });
  });
  it('invalid proof cannot send; invalid response cannot become success', async () => {
    const send = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response('{}', { status: 200 }));
    await expect(createJourneyClient(send as typeof fetch, () => '').create(input)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
    await expect(createJourneyClient(send as typeof fetch, () => 'a'.repeat(43)).create(input)).rejects.toThrow('Ответ не соответствует контракту');
  });
});
