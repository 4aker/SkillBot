import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateJourneyRequestSchema, SelectedSkillRefSchema, SyntheticFixtureChoiceSchema,
  type JourneyIntent, type SyntheticFixtureChoice } from '@skillbot/contracts';

const target = { fixture: true, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' } as const;
const fixtures: readonly SyntheticFixtureChoice[] = [
  { fixture: true,
    selectedSkill: { fixture: true, id: 'fixture:meeting-notes', revision: 'd1-v1' },
    title: 'Synthetic meeting notes', description: 'Test fixture for turning meeting notes into a short summary. No real Skill is searched or installed.',
    target, compatibility: 'UNKNOWN' },
  { fixture: true,
    selectedSkill: { fixture: true, id: 'fixture:table-review', revision: 'd1-v1' },
    title: 'Synthetic table review', description: 'Test fixture for reviewing a spreadsheet or table. No real Skill is searched or installed.',
    target, compatibility: 'UNKNOWN' },
];
const aliases = [
  /\b(meeting|meetings|minutes)\b|встреч|совещан/iu,
  /\b(table|spreadsheet|csv)\b|таблиц/iu,
];

/** Closed deterministic fixture catalogue, not search/AI/URL inspection. No I/O. */
@Injectable()
export class SyntheticFixtureResolver {
  resolve(input: unknown): SyntheticFixtureChoice {
    const parsed = CreateJourneyRequestSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Invalid journey input');
    const intent = parsed.data;
    const matches = fixtures.filter((fixture, index) => {
      if (intent.entryPath === 'A') return aliases[index]!.test(intent.intent.normalize('NFKC'));
      if (intent.knownSkill.kind === 'IDENTITY') return intent.knownSkill.value === fixture.selectedSkill.id;
      // Exact synthetic reserved-domain URL, inert string equality only. Never fetch,
      // follow redirects, inspect metadata or reflect arbitrary supplied URLs.
      return intent.knownSkill.value === `https://fixtures.skillbot.invalid/${fixture.selectedSkill.id.slice(8)}`;
    });
    if (matches.length > 1) throw new BadRequestException('Ambiguous synthetic input; choose one task');
    const result = matches[0];
    if (!result) throw new NotFoundException('No synthetic fixture matches');
    return SyntheticFixtureChoiceSchema.parse(result); // fresh nested copy, no shared mutation
  }

  requireSelection(intent: JourneyIntent, selected: unknown): SyntheticFixtureChoice {
    const choice = this.resolve(intent);
    const parsed = SelectedSkillRefSchema.safeParse(selected);
    if (!parsed.success || parsed.data.id !== choice.selectedSkill.id || parsed.data.revision !== choice.selectedSkill.revision) {
      throw new BadRequestException('Selection does not match resolved fixture');
    }
    return choice;
  }
}
