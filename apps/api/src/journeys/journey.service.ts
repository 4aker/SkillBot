import { BadRequestException } from '@nestjs/common';
import { CreateJourneyRequestSchema, JourneyParamsSchema, ResolvedJourneyResponseSchema,
  SelectJourneyRequestSchema, type ResolvedJourneyResponse } from '@skillbot/contracts';
import type { AuthorizationContext } from '../authorization/authorization-context';
import { SyntheticFixtureResolver } from '../fixtures/synthetic-fixture.resolver';
import { JourneyRepository } from './journey.repository';

export class JourneyService {
  constructor(private readonly repository: JourneyRepository, private readonly fixtures: SyntheticFixtureResolver) {}
  async create(context: AuthorizationContext, body: unknown): Promise<ResolvedJourneyResponse> {
    const parsed = CreateJourneyRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid journey request');
    this.fixtures.resolve(parsed.data);
    const journey = await this.repository.execute(context, { kind: 'create', intent: parsed.data });
    return ResolvedJourneyResponseSchema.parse({ journey, choice: this.fixtures.resolve(journey.intent) });
  }
  async read(context: AuthorizationContext, id: string): Promise<ResolvedJourneyResponse> {
    const { journeyId } = this.params(id);
    const journey = await this.repository.execute(context, { kind: 'read', id: journeyId });
    return ResolvedJourneyResponseSchema.parse({ journey, choice: this.fixtures.resolve(journey.intent) });
  }
  async select(context: AuthorizationContext, id: string, body: unknown): Promise<ResolvedJourneyResponse> {
    const { journeyId } = this.params(id);
    const parsed = SelectJourneyRequestSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid selection');
    const journey = await this.repository.execute(context, { kind: 'select', id: journeyId, ...parsed.data });
    return ResolvedJourneyResponseSchema.parse({ journey, choice: this.fixtures.resolve(journey.intent) });
  }
  private params(id: string) {
    const parsed = JourneyParamsSchema.safeParse({ journeyId: id });
    if (!parsed.success) throw new BadRequestException('Invalid journey request');
    return parsed.data;
  }
}
