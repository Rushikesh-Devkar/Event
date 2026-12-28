import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from './api';
import { Art, TYPES } from './types';
const ICONS: Record<string, string> = { ganesh: '🌺', navratri: '🪔', college: '🎓', birthday: '🎂', wedding: '💍', corporate: '💼', cultural: '🎭', community: '🤝', charity: '💛', custom: '📒' };
const CATEGORIES = ['ganesh','navratri','college','birthday','wedding','corporate','cultural','community','charity','custom'];
type EventItem = { _id: string; name: string; category: string; scope?: string; status: string; startDate?: string; endDate?: string; venue?: string };

export default function Events() {
  const { t, i18n } = useTranslation();
  const [events, setEvents] = useState<EventItem[]>();
  const [page, setPage] = useState(1);
  const preset = useSearchParams()[0].get('type');
  const [open, setOpen] = useState(!!preset);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = () => { setError(''); setEvents(undefined); api(`/events?page=${page}`).then(setEvents).catch(() => setError('UNKNOWN')); };
  useEffect(load, [page]);
  const date = (d: string) => new Intl.DateTimeFormat(`${i18n.language}-IN`, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(d));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f.name.trim()) return setError('required');
    if (f.startDate && f.endDate && f.endDate < f.startDate) return setError('dates');
    if ([f.openingBalance, f.budget, f.target].some(v => v && !/^\d{1,10}(\.\d{1,2})?$/.test(v))) return setError('amount');
    setBusy(true); setError('');
    const paise = (v: string) => Math.round(Number(v || 0) * 100);
    try {
      await api('/events', 'POST', { ...f, startDate: f.startDate || undefined, endDate: f.endDate || undefined, openingBalance: paise(f.openingBalance), budget: paise(f.budget), target: paise(f.target) });
      setOpen(false);
      if (page === 1) load(); else setPage(1);
    } catch (err: any) { setError(err.code ?? 'UNKNOWN'); }
    setBusy(false);
  }
  const field = (name: string, label: string, type = 'text') => (
    <label className="block">{t(label)}<input name={name} type={type} inputMode={name === 'budget' || name === 'openingBalance' ? 'decimal' : undefined} /></label>
  );
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink p-5 text-white">
        <div><h1 className="text-2xl font-bold">{t('myEvents')}</h1><p className="text-slate-300">{t('eventsHelp')}</p></div>
        <button className="btn !bg-haldi !text-ink" onClick={() => { setOpen(!open); setError(''); }}>{open ? t('cancel') : `+ ${t('newEvent')}`}</button>
      </div>
      {error && <p role="alert" className="mb-3 text-red-700">{t(`errors.${error}`, t('errors.UNKNOWN'))} {!open && <button className="underline" onClick={load}>{t('retry')}</button>}</p>}
      {open && (
        <form noValidate onSubmit={submit} className="panel mb-4 grid gap-3 sm:grid-cols-2">
          {field('name', 'eventName')}
          <label>{t('scope')}<select name="scope"><option value="community">{t('community')}</option><option value="personal">{t('personal')}</option></select></label>
          <label>{t('category')}<select name="category" defaultValue={preset ?? 'ganesh'}>{CATEGORIES.map(c => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}</select></label>
          {field('startDate', 'startDate', 'date')}{field('endDate', 'endDate', 'date')}
          {field('venue', 'venue')}{field('openingBalance', 'opening')}{field('budget', 'budget')}{field('target', 'targetInput')}
          <button className="btn self-end" disabled={busy}>{t('create')}</button>
        </form>
      )}
      {!events ? !error && <p>{t('loading')}</p> : events.length === 0 ? <p className="panel">{t('noEvents')}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {events.map(ev => (
            <li key={ev._id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {TYPES[ev.category] ? <Art k={ev.category} className="h-36" /> : <div className="flex h-36 items-center justify-center bg-slate-200 text-6xl">{ICONS[ev.category]}</div>}
              <div className="min-w-0 p-4">
                <h2 className="truncate text-lg font-bold"><Link className="text-accent underline" to={`/events/${ev._id}`}>{ev.name}</Link></h2>
                <p>{ev.scope === 'personal' ? `🔒 ${t('personal')}` : `👥 ${t('community')}`} · {t(`cat.${ev.category}`)} <span className="ml-1 rounded-full bg-amber-100 px-2 text-sm text-amber-900">{t(`status.${ev.status}`)}</span></p>
                {(ev.startDate || ev.endDate) && <p className="text-slate-600">{[ev.startDate, ev.endDate].map(d => d ? date(d) : '…').join(' – ')}</p>}
                {ev.venue && <p className="text-slate-600">{ev.venue}</p>}
                <Link to={`/events/${ev._id}`} className="mt-3 block rounded-md border border-slate-200 py-2 text-center font-medium text-accent">{t('openEvent')} →</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex justify-between">
        {page > 1 && <button onClick={() => setPage(page - 1)}>{t('prev')}</button>}
        {events?.length === 20 && <button className="ml-auto" onClick={() => setPage(page + 1)}>{t('next')}</button>}
      </div>
    </>
  );
}
