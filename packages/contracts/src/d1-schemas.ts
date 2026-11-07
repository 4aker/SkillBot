import { z } from 'zod';
import { JourneyResponseSchema, SelectedSkillRefSchema, TargetSelectionSchema } from './schemas.js';

// Additive D1 presentation DTO. Existing S0-B/C schemas/snapshots remain unchanged.
// Needed so the Web never guesses a resolver result or invents fixture metadata.
export const SyntheticFixtureChoiceSchema = z.strictObject({
  fixture: z.literal(true), selectedSkill: SelectedSkillRefSchema,
  title: z.string().min(1).max(128), description: z.string().min(1).max(256),
  target: TargetSelectionSchema, compatibility: z.literal('UNKNOWN'),
});
export const ResolvedJourneyResponseSchema = z.strictObject({
  journey: JourneyResponseSchema, choice: SyntheticFixtureChoiceSchema,
}).refine(({ journey, choice }) => {
  const selected = journey.selectedSkill;
  return (selected === null && journey.target === null) ||
    (selected !== null && selected.id === choice.selectedSkill.id && selected.revision === choice.selectedSkill.revision &&
      journey.target !== null && journey.target.product === choice.target.product &&
      journey.target.surface === choice.target.surface && journey.target.method === choice.target.method);
}, 'Journey selection must match the synthetic fixture');
export type SyntheticFixtureChoice = z.infer<typeof SyntheticFixtureChoiceSchema>;
export type ResolvedJourneyResponse = z.infer<typeof ResolvedJourneyResponseSchema>;
