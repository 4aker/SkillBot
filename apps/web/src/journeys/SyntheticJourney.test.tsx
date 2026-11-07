import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedJourneyResponse } from '@skillbot/contracts';
import { SyntheticJourney } from './SyntheticJourney';
import type { JourneyClient } from './journey-client';
const choice: ResolvedJourneyResponse['choice'] = { fixture: true,
  selectedSkill: { fixture: true, id: 'fixture:meeting-notes', revision: 'd1-v1' }, title: 'Synthetic meeting notes',
  description: 'Only a synthetic example.', target: { fixture: true, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' }, compatibility: 'UNKNOWN' };
const data: ResolvedJourneyResponse = { choice, journey: { id: '10000000-0000-4000-8000-000000000001',
  intent: { entryPath: 'A', intent: 'meeting' }, selectedSkill: null, target: null,
  createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z' } };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('D1 unmounted synthetic A/B presentation — NOT RUN', () => {
  it('without injected authorized client shows truthful disconnected state and makes no fetch', () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    render(<SyntheticJourney />);
    expect(screen.getByRole('status')).toHaveTextContent('API D1 не подключён');
    expect(screen.getByRole('button', { name: 'Получить синтетический пример' })).toBeDisabled();
    expect(screen.getByLabelText('Описать задачу')).toBeInTheDocument();
    expect(screen.getByLabelText('Указать известный Skill')).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each(['A', 'B'] as const)('%s resolves then requires explicit Skill and target, no automatic selection', async path => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    const create = vi.fn(async () => data);
    const select = vi.fn(async () => ({ ...data, journey: { ...data.journey, selectedSkill: choice.selectedSkill, target: choice.target } }));
    render(<SyntheticJourney client={{ create, select }} />);
    if (path === 'A') fireEvent.change(screen.getByLabelText('Ваша задача'), { target: { value: 'meeting notes' } });
    else {
      fireEvent.click(screen.getByLabelText('Указать известный Skill'));
      fireEvent.change(screen.getByLabelText('Идентификатор Skill'), { target: { value: 'fixture:meeting-notes' } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Получить синтетический пример' }));
    await screen.findByRole('heading', { name: 'Synthetic meeting notes' });
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Синтетический пример — не реальный Skill' })).toHaveFocus());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(create.mock.calls).toHaveLength(1); expect(select).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Сохранить выбор в Journey' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Выбрать этот синтетический Skill'));
    fireEvent.click(screen.getByLabelText('Выбрать синтетическую тестовую цель'));
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить выбор в Journey' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Выбор сохранён'));
    expect(select).toHaveBeenCalledWith(data.journey.id, { selectedSkill: choice.selectedSkill, target: choice.target });
    expect(screen.getByRole('status')).toHaveTextContent('Установка не выполнялась');
  });
  it('preserves both inputs when switching paths and never renders URL as navigable link', () => {
    render(<SyntheticJourney />);
    fireEvent.change(screen.getByLabelText('Ваша задача'), { target: { value: 'meeting notes' } });
    fireEvent.click(screen.getByLabelText('Указать известный Skill'));
    fireEvent.change(screen.getByLabelText('Тип ссылки на Skill'), { target: { value: 'URL' } });
    fireEvent.change(screen.getByLabelText('URL Skill — не будет открыт'), { target: { value: 'https://fixtures.skillbot.invalid/meeting-notes' } });
    fireEvent.click(screen.getByLabelText('Описать задачу'));
    expect(screen.getByLabelText('Ваша задача')).toHaveValue('meeting notes');
    fireEvent.click(screen.getByLabelText('Указать известный Skill'));
    expect(screen.getByLabelText('URL Skill — не будет открыт')).toHaveValue('https://fixtures.skillbot.invalid/meeting-notes');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('failure leaves no fake result or success and never automatically retries', async () => {
    const create = vi.fn(async () => { throw new Error('raw server credential canary'); });
    const client: JourneyClient = { create, select: vi.fn() };
    render(<SyntheticJourney client={client} />);
    fireEvent.change(screen.getByLabelText('Ваша задача'), { target: { value: 'meeting' } });
    fireEvent.click(screen.getByRole('button', { name: 'Получить синтетический пример' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Сохранение не подтверждено');
    expect(screen.queryByText('raw server credential canary')).not.toBeInTheDocument();
    expect(create).toHaveBeenCalledTimes(1); expect(screen.queryByRole('heading', { name: 'Synthetic meeting notes' })).not.toBeInTheDocument();
  });
});
