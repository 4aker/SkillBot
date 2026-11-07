import { describe, expect, it, vi, afterEach } from 'vitest';
import { SyntheticFixtureResolver } from './synthetic-fixture.resolver';

const resolver = new SyntheticFixtureResolver();
afterEach(() => vi.unstubAllGlobals());
describe('D1 synthetic deterministic A/B resolution — source only, NOT RUN', () => {
  it.each([
    ['Summarize meeting notes', 'fixture:meeting-notes'],
    ['Подготовь резюме встречи', 'fixture:meeting-notes'],
    ['Review a CSV spreadsheet', 'fixture:table-review'],
    ['Проверь таблицу', 'fixture:table-review'],
  ])('A resolves supported natural-language task %s', (intent, id) => {
    const result = resolver.resolve({ entryPath: 'A', intent });
    expect(result.selectedSkill).toEqual({ fixture: true, id, revision: 'd1-v1' });
    expect(result.compatibility).toBe('UNKNOWN');
    expect(result.title).toMatch(/Synthetic/);
  });
  it.each(['meeting-notes', 'table-review'])('B identity/URL and A use same immutable fixture %s', name => {
    const send = vi.fn(() => { throw new Error('Network forbidden'); }); vi.stubGlobal('fetch', send);
    const identity = resolver.resolve({ entryPath: 'B', knownSkill: { kind: 'IDENTITY', value: `fixture:${name}` } });
    const url = resolver.resolve({ entryPath: 'B', knownSkill: { kind: 'URL', value: `https://fixtures.skillbot.invalid/${name}` } });
    expect(identity).toEqual(url); expect(send).not.toHaveBeenCalled();
    identity.selectedSkill.revision = 'tampered';
    expect(resolver.resolve({ entryPath: 'B', knownSkill: { kind: 'IDENTITY', value: `fixture:${name}` } }).selectedSkill.revision).toBe('d1-v1');
  });
  it.each(['nothing matching', 'meeting and spreadsheet', '   ', 'x'.repeat(2001)])('unknown ambiguous or invalid A refuses %s', intent => {
    expect(() => resolver.resolve({ entryPath: 'A', intent })).toThrow();
  });
  it.each(['https://example.com/meeting-notes', 'https://fixtures.skillbot.invalid/meeting-notes?x=1',
    'http://127.0.0.1/private', 'file:///secret', 'https://user:password@fixtures.skillbot.invalid/meeting-notes'])('inert B refuses unsupported/forged URL %s', value => {
    expect(() => resolver.resolve({ entryPath: 'B', knownSkill: { kind: 'URL', value } })).toThrow();
  });
  it('rejects owner/body injection and inconsistent selected revision', () => {
    expect(() => resolver.resolve({ entryPath: 'A', intent: 'meeting', ownerId: 'forged' })).toThrow();
    expect(() => resolver.requireSelection({ entryPath: 'A', intent: 'meeting' },
      { fixture: true, id: 'fixture:meeting-notes', revision: 'future' })).toThrow();
  });
});
