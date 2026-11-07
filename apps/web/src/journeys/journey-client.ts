import { CreateJourneyRequestSchema, ErrorResponseSchema, JourneyParamsSchema,
  ResolvedJourneyResponseSchema, SelectJourneyRequestSchema,
  type CreateJourneyRequest, type ResolvedJourneyResponse, type SelectJourneyRequest } from '@skillbot/contracts';

export interface JourneyClient {
  create(input: CreateJourneyRequest): Promise<ResolvedJourneyResponse>;
  select(id: string, input: SelectJourneyRequest): Promise<ResolvedJourneyResponse>;
}
export class JourneyClientError extends Error {}
const messages: Record<number, string> = {
  400: 'Уточните запрос: выберите одну синтетическую задачу или проверьте поля.',
  401: 'Гостевая сессия недействительна. Нужен отдельный разрешённый вход.',
  403: 'Запрос отклонён проверкой безопасности.',
  404: 'Синтетический пример или доступный маршрут не найден.',
  413: 'Запрос слишком большой. Сократите текст.',
  415: 'Формат запроса не поддерживается.',
  503: 'Хранилище недоступно. Сохранение не подтверждено.',
};
/** Future authorized composition only. No bootstrap, retries, localStorage, owner
 * fields or default live instance. CSRF is injected from current C3 volatile state.
 */
export function createJourneyClient(send: typeof fetch, csrf: () => string): JourneyClient {
  async function post(path: string, input: unknown): Promise<ResolvedJourneyResponse> {
    const proof = csrf();
    if (!/^[A-Za-z0-9_-]{43}$/.test(proof)) throw new JourneyClientError(messages[401]);
    let response: Response;
    try {
      response = await send(`/api/v1/journeys${path}`, { method: 'POST', credentials: 'same-origin', cache: 'no-store',
        redirect: 'error', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': proof }, body: JSON.stringify(input) });
    } catch { throw new JourneyClientError('Ответ не получен. Результат сохранения неизвестен; автоматического повтора нет.'); }
    if (!response.ok) {
      // Parse strict error for contract compatibility but never render raw server details.
      try { ErrorResponseSchema.parse(await response.json()); } catch { /* fixed safe message below */ }
      throw new JourneyClientError(messages[response.status] ?? 'Запрос не выполнен. Сохранение не подтверждено.');
    }
    try { return ResolvedJourneyResponseSchema.parse(await response.json()); }
    catch { throw new JourneyClientError('Ответ не соответствует контракту. Сохранение не подтверждено.'); }
  }
  return {
    create: input => post('', CreateJourneyRequestSchema.parse(input)),
    select: (id, input) => {
      JourneyParamsSchema.parse({ journeyId: id });
      return post(`/${id}/selection`, SelectJourneyRequestSchema.parse(input));
    },
  };
}
