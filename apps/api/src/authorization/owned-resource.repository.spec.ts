import { describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import { OwnedResourceRepository, type PrivateResource } from './owned-resource.repository';
const id = '10000000-0000-4000-8000-000000000001';
const owner = '10000000-0000-4000-8000-000000000002';
const resources: PrivateResource[] = [
  { kind: 'journey', id }, { kind: 'consent', id, journeyId: id },
  { kind: 'attempt', id, journeyId: id }, { kind: 'evidence', id, attemptId: id, journeyId: id },
];
describe('C2 scoped ownership predicates, not domain behavior', () => {
  it.each(resources)('requires owner and parent predicates for $kind', async resource => {
    const query = vi.fn(async (_sql: string, _params: unknown[]) => ({ rowCount: 1 }));
    const repo = new OwnedResourceRepository();
    await repo.requireOwned({ query } as unknown as PoolClient, owner, resource);
    const [sql, params] = query.mock.calls[0]!;
    expect(sql).toContain('owner_session_id=$2');
    expect(params).toEqual(resource.kind === 'journey' ? [id, owner] : resource.kind === 'evidence'
      ? [id, owner, id, id] : [id, owner, id]);
    expect(query).toHaveBeenCalledOnce();
  });
  it('copied parent/attempt substitutions remain part of the same owner-scoped query', async () => {
    const wrong = '10000000-0000-4000-8000-000000000009';
    const query = vi.fn(async (_sql: string, _params: unknown[]) => ({ rowCount: 0 }));
    const repo = new OwnedResourceRepository();
    for (const resource of resources.filter(r => r.kind !== 'journey')) {
      const altered = { ...resource, journeyId: wrong } as PrivateResource;
      await expect(repo.requireOwned({ query } as unknown as PoolClient, owner, altered)).rejects.toMatchObject({ status: 404 });
      expect(query.mock.calls.at(-1)![1]).toContain(wrong);
    }
  });
  it('foreign and unknown misses have exact same404 without an unscoped fallback', async () => {
    const query = vi.fn(async () => ({ rowCount: 0 }));
    const repo = new OwnedResourceRepository();
    const errors = [];
    for (const resource of resources) {
      try { await repo.requireOwned({ query } as unknown as PoolClient, owner, resource); }
      catch (error) { errors.push(error); }
    }
    for (const error of errors) expect(error).toMatchObject({ status: 404, message: 'Resource not found' });
    expect(query).toHaveBeenCalledTimes(resources.length);
  });
});
