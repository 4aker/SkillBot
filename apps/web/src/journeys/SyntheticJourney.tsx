import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CreateJourneyRequestSchema, ResolvedJourneyResponseSchema,
  type ResolvedJourneyResponse } from '@skillbot/contracts';
import { JourneyClientError, type JourneyClient } from './journey-client';
import './synthetic-journey.css';

/** Unmounted D1 presentation. App/main unchanged. No prop => no live action.
 * Future authorized integration must supply the guarded typed client, not local persistence.
 */
export function SyntheticJourney({ client }: { client?: JourneyClient }) {
  const [path, setPath] = useState<'A' | 'B'>('A');
  const [intent, setIntent] = useState('');
  const [known, setKnown] = useState('');
  const [knownKind, setKnownKind] = useState<'IDENTITY' | 'URL'>('IDENTITY');
  const [resolved, setResolved] = useState<ResolvedJourneyResponse | null>(null);
  const [skill, setSkill] = useState(false), [target, setTarget] = useState(false);
  const [busy, setBusy] = useState(false), [selected, setSelected] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const resolvedJourneyId = resolved?.journey.id;
  useEffect(() => {
    if (resolvedJourneyId) resultHeading.current?.focus();
  }, [resolvedJourneyId]);
  function reset() { setResolved(null); setSelected(false); setSkill(false); setTarget(false); setError(''); }
  async function resolve(event: FormEvent) {
    event.preventDefault(); if (!client || inFlight.current) return;
    const input = path === 'A' ? { entryPath: 'A', intent } : { entryPath: 'B', knownSkill: { kind: knownKind, value: known } };
    const parsed = CreateJourneyRequestSchema.safeParse(input);
    if (!parsed.success) { setError('Введите непустой текст до 2000 символов или HTTP(S) URL без логина и пароля.'); return; }
    inFlight.current = true; setBusy(true); reset();
    try {
      const result = ResolvedJourneyResponseSchema.parse(await client.create(parsed.data));
      setResolved(result);
    } catch (failure) { setError(failure instanceof JourneyClientError ? failure.message : 'Не удалось получить синтетический пример. Проверьте ввод и доступность разрешённой тестовой композиции. Сохранение не подтверждено; автоматического повтора нет.'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function select(event: FormEvent) {
    event.preventDefault(); if (!client || !resolved || !skill || !target || inFlight.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const result = ResolvedJourneyResponseSchema.parse(await client.select(resolved.journey.id,
        { selectedSkill: resolved.choice.selectedSkill, target: resolved.choice.target }));
      if (result.journey.id !== resolved.journey.id || !result.journey.selectedSkill || !result.journey.target ||
          result.journey.selectedSkill.id !== resolved.choice.selectedSkill.id ||
          result.journey.selectedSkill.revision !== resolved.choice.selectedSkill.revision) throw new Error('Unconfirmed selection');
      setResolved(result); setSelected(true);
    } catch { setError('Выбор не подтверждён. Ответ мог потеряться после сохранения; автоматического повтора нет.'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <main className="d1-workbench">
    <header className="d1-intro">
      <p className="d1-brand">SkillBot / тестовый маршрут</p>
      <h1>От задачи или известного Skill — к одному выбору</h1>
      <p>Только синтетические примеры. Здесь нет поиска реальных Skills, проверки совместимости или установки.</p>
      {!client && <p className="d1-notice" role="status">API D1 не подключён. Это подготовленный интерфейс; отправка и сохранение недоступны.</p>}
    </header>
    <section aria-labelledby="d1-input-title">
      <h2 id="d1-input-title">С чего начнём?</h2>
      <form onSubmit={resolve} aria-busy={busy}>
        <fieldset disabled={busy} className="d1-entry">
          <legend>Два равноправных способа</legend>
          <label><input type="radio" name="entry" checked={path === 'A'} onChange={() => { setPath('A'); reset(); }} />Описать задачу</label>
          <label><input type="radio" name="entry" checked={path === 'B'} onChange={() => { setPath('B'); reset(); }} />Указать известный Skill</label>
        </fieldset>
        {path === 'A' ? <div className="d1-input">
          <label htmlFor="d1-intent">Ваша задача</label>
          <textarea id="d1-intent" maxLength={2000} required disabled={busy} value={intent}
            aria-describedby="d1-help" onChange={e => { setIntent(e.target.value); reset(); }} />
          <p id="d1-help">Тестовые темы: краткое резюме встречи или обзор таблицы. Другие запросы могут не иметь примера.</p>
        </div> : <div className="d1-input">
          <label htmlFor="d1-kind">Тип ссылки на Skill</label>
          <select id="d1-kind" disabled={busy} value={knownKind} onChange={e => { setKnownKind(e.target.value as 'IDENTITY' | 'URL'); reset(); }}>
            <option value="IDENTITY">Идентификатор</option><option value="URL">Инертный URL</option>
          </select>
          <label htmlFor="d1-known">{knownKind === 'IDENTITY' ? 'Идентификатор Skill' : 'URL Skill — не будет открыт'}</label>
          <input id="d1-known" type="text" required maxLength={2000} disabled={busy} value={known} aria-describedby="d1-known-help"
            onChange={e => { setKnown(e.target.value); reset(); }} />
          <p id="d1-known-help">{knownKind === 'IDENTITY' ? 'Пример: fixture:meeting-notes или fixture:table-review.' : 'Пример: https://fixtures.skillbot.invalid/meeting-notes. URL сравнивается как текст, без загрузки.'}</p>
        </div>}
        <button disabled={!client || busy} type="submit">{busy && !resolved ? 'Получаем пример…' : 'Получить синтетический пример'}</button>
      </form>
    </section>
    {error && <p className="d1-error" role="alert">{error}</p>}
    {resolved && <section aria-labelledby="d1-choice-title" className="d1-choice">
      <h2 id="d1-choice-title" tabIndex={-1} ref={resultHeading}>Синтетический пример — не реальный Skill</h2>
      <h3>{resolved.choice.title}</h3><p>{resolved.choice.description}</p>
      <p className="d1-reference">{resolved.choice.selectedSkill.id} / {resolved.choice.selectedSkill.revision}</p>
      <p>Совместимость: неизвестна. Цель S0_MOCK / TEST_SURFACE, метод MOCK.</p>
      <form onSubmit={select} aria-busy={busy}>
        <fieldset disabled={busy || selected}>
          <legend>Подтвердите Skill и тестовую цель</legend>
          <label><input type="checkbox" checked={skill} onChange={e => setSkill(e.target.checked)} />Выбрать этот синтетический Skill</label>
          <label><input type="checkbox" checked={target} onChange={e => setTarget(e.target.checked)} />Выбрать синтетическую тестовую цель</label>
        </fieldset>
        <button type="submit" disabled={!client || busy || !skill || !target || selected}>Сохранить выбор в Journey</button>
      </form>
      <p role="status">{selected ? 'Выбор сохранён в гостевом Journey. Установка не выполнялась.' : 'Пример получен. Выбор Skill и цели ещё не подтверждён.'}</p>
      <p>Согласие, операция и восстановление после перезагрузки — следующие этапы, пока недоступны.</p>
    </section>}
  </main>;
}
