import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ResolvedJourneyResponseSchema, SyntheticFixtureChoiceSchema,
  CreateJourneyRequestSchema, SelectJourneyRequestSchema } from '../dist/index.js';
const choice = { fixture: true, selectedSkill: { fixture: true, id: 'fixture:meeting-notes', revision: 'd1-v1' },
  title: 'Synthetic meeting notes', description: 'Synthetic only, no installation.',
  target: { fixture: true, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' }, compatibility: 'UNKNOWN' };
const journey = { id: '10000000-0000-4000-8000-000000000001', intent: { entryPath: 'A', intent: 'meeting' },
  selectedSkill: null, target: null, createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z' };
test('D1 additive response validates A and B unselected/selected without owner leakage — NOT RUN', () => {
  for (const intent of [journey.intent, { entryPath: 'B', knownSkill: { kind: 'URL', value: 'https://fixtures.skillbot.invalid/meeting-notes' } }]) {
    CreateJourneyRequestSchema.parse(intent);
    ResolvedJourneyResponseSchema.parse({ journey: { ...journey, intent }, choice });
    ResolvedJourneyResponseSchema.parse({ journey: { ...journey, intent, selectedSkill: choice.selectedSkill, target: choice.target }, choice });
  }
  SelectJourneyRequestSchema.parse({ selectedSkill: choice.selectedSkill, target: choice.target });
});
test('D1 rejects real/verified target or fixture and inconsistent selected revision — NOT RUN', () => {
  assert.equal(SyntheticFixtureChoiceSchema.safeParse({ ...choice, compatibility: 'SUPPORTED' }).success, false);
  assert.equal(SyntheticFixtureChoiceSchema.safeParse({ ...choice, fixture: false }).success, false);
  assert.equal(ResolvedJourneyResponseSchema.safeParse({ journey: { ...journey, ownerId: journey.id }, choice }).success, false);
  assert.equal(ResolvedJourneyResponseSchema.safeParse({ journey: { ...journey, selectedSkill: { ...choice.selectedSkill, revision: 'wrong' }, target: choice.target }, choice }).success, false);
  assert.equal(ResolvedJourneyResponseSchema.safeParse({ journey: { ...journey, selectedSkill: choice.selectedSkill }, choice }).success, false);
});
