import { FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, FileText, MapPin, PartyPopper, Plus, Tag, Wallet, X } from 'lucide-react';
import { api } from './api';
import { Art, TYPES } from './types';
import AdvertisementCard from './AdvertisementCard';
import type { PublicAd } from './AdvertisementCard';
const ICONS: Record<string, string> = { ganesh: '🌺', navratri: '🪔', college: '🎓', birthday: '🎂', wedding: '💍', corporate: '💼', cultural: '🎭', community: '🤝', charity: '💛', custom: '📒' };
const CATEGORIES = ['ganesh','navratri','college','birthday','wedding','corporate','cultural','community','charity','custom'];
const POSITIONS = ['admin','treasurer','president','vice_president','secretary','joint_secretary','member'];
type EventItem = { _id: string; name: string; category: string; scope?: string; status: string; startDate?: string; endDate?: string; venue?: string; myRole?: string; canInviteMembers?: boolean };

export default function Events() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>();
  const [myEventsAd, setMyEventsAd] = useState<PublicAd | null>(null);
  const [page, setPage] = useState(1);
  const [searchParams] = useSearchParams();
  const preset = searchParams.get('type');
  const openLedger = searchParams.get('tab') === 'ledger';
  const openTeam = searchParams.get('tab') === 'team';
  const [category, setCategory] = useState(preset ?? 'ganesh');
  const [open, setOpen] = useState(!!preset);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = () => { setError(''); setEvents(undefined); api(`/events?page=${page}`).then(setEvents).catch(() => setError('UNKNOWN')); };
  useEffect(load, [page]);
  useEffect(() => {
    if (openLedger && events?.length) navigate(`/events/${events[0]._id}?tab=ledger`, { replace: true });
  }, [openLedger, events, navigate]);
  useEffect(() => {
    const teamEvent = events?.find(ev => ev.scope !== 'personal' && ev.category !== 'birthday' && (ev.myRole === 'owner' || ev.myRole === 'admin' || ev.canInviteMembers));
    if (openTeam && teamEvent) navigate(`/events/${teamEvent._id}?tab=team`, { replace: true });
  }, [openTeam, events, navigate]);
  useEffect(() => { api<PublicAd[]>('/public-ad').then(ads => setMyEventsAd(ads?.find(ad => ad._id === 'ad3') ?? null)).catch(() => setMyEventsAd(null)); }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape, true);
    return () => window.removeEventListener('keydown', closeOnEscape, true);
  }, [open]);
  const date = (d: string) => new Intl.DateTimeFormat(`${i18n.language}-IN`, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(d));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f.name.trim()) return setError('required');
    if (f.startDate && f.endDate && f.endDate < f.startDate) return setError('dates');
    if ([f.openingBalance, f.budget].some(v => v && !/^\d{1,10}(\.\d{1,2})?$/.test(v))) return setError('amount');
    setBusy(true); setError('');
    const paise = (v: string) => Math.round(Number(v || 0) * 100);
    try {
      const initialMembers = POSITIONS.flatMap(position => f[`initial_${position}`]?.trim() ? [{ email: f[`initial_${position}`].trim(), position, canInviteMembers: f[`invite_${position}`] === 'on' }] : []);
      await api('/events', 'POST', { ...f, startDate: f.startDate || undefined, endDate: f.endDate || undefined, openingBalance: paise(f.openingBalance), budget: paise(f.budget), initialMembers });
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
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{t('myEvents')}</h1><p className="mt-1 text-sm text-slate-500 sm:text-base">{t('eventsHelp')}</p></div>
        <button className="btn inline-flex min-h-11 w-full items-center justify-center gap-2 sm:w-auto" onClick={() => { setOpen(!open); setError(''); }}>{open ? t('cancel') : <><Plus size={18} />{t('newEvent')}</>}</button>
      </div>
      {myEventsAd && <section aria-label={t('landing.announcement')} className="mb-5"><AdvertisementCard ad={myEventsAd} /></section>}
      {error && !open && <p role="alert" className="mb-3 text-red-700">{t(`errors.${error}`, t('errors.UNKNOWN'))} <button className="underline" onClick={load}>{t('retry')}</button></p>}
      <dialog ref={dialogRef} aria-labelledby="new-event-title" onCancel={e => { e.preventDefault(); setOpen(false); }} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } }} onClick={e => { if (e.target === dialogRef.current) setOpen(false); }} className="m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-4xl overflow-hidden rounded-2xl border-0 bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/55 sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)]">
        <div className="flex max-h-[calc(100dvh-1rem)] flex-col sm:max-h-[calc(100dvh-3rem)]">
          <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex min-w-0 items-center gap-4">
              <img src="/eventkhata-icon.svg" alt="EventKhata" className="size-9 shrink-0 rounded-lg sm:hidden" />
              <img src="/eventkhata-logo.svg" alt="EventKhata" className="hidden h-9 w-auto sm:block" />
              <div className="min-w-0"><h2 id="new-event-title" className="truncate text-lg font-bold sm:text-xl">{t('newEvent')}</h2><p className="text-xs text-slate-500 sm:text-sm">{t('eventsHelp')}</p></div>
            </div>
            <button type="button" className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label={t('cancel')} onClick={() => setOpen(false)}><X size={20} /></button>
          </header>
          <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="grid min-h-0 flex-1 content-start gap-x-4 gap-y-4 overflow-y-auto p-4 sm:grid-cols-2 sm:gap-y-5 sm:p-6">
              <label className="block sm:col-span-2"><span className="mb-1.5 flex items-center gap-2 font-semibold"><span className="text-accent">✦</span>{t('eventName')}</span><input name="name" autoFocus required autoComplete="off" /></label>
              <label className="block"><span className="mb-1.5 flex items-center gap-2 font-semibold"><Tag size={17} className="text-slate-500" />{t('category')}</span><select name="category" value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{t(`cat.${c}`)}</option>)}</select></label>
              <label className="block"><span className="mb-1.5 block font-semibold">{t('scope')}</span><select name="scope"><option value="community">{t('community')}</option><option value="personal">{t('personal')}</option></select></label>
              <label className="block"><span className="mb-1.5 flex items-center gap-2 font-semibold"><CalendarDays size={17} className="text-slate-500" />{t('startDate')}</span><input name="startDate" type="date" /></label>
              <label className="block"><span className="mb-1.5 flex items-center gap-2 font-semibold"><CalendarDays size={17} className="text-slate-500" />{t('endDate')}</span><input name="endDate" type="date" /></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 flex items-center gap-2 font-semibold"><MapPin size={17} className="text-slate-500" />{t('venue')}</span><input name="venue" /></label>
              <label className="block"><span className="mb-1.5 flex items-center gap-2 font-semibold"><Wallet size={17} className="text-slate-500" />{t('opening')}</span><input name="openingBalance" inputMode="decimal" /></label>
              <label className="block"><span className="mb-1.5 flex items-center gap-2 font-semibold"><Wallet size={17} className="text-slate-500" />{t('budget')}</span><input name="budget" inputMode="decimal" /></label>
              <label className="block sm:col-span-2"><span className="mb-1.5 flex items-center gap-2 font-semibold"><FileText size={17} className="text-slate-500" />{t('descriptionLabel')}<span className="ml-auto text-xs font-normal text-slate-500">{t('optional')}</span></span><textarea name="description" rows={3} maxLength={2000} placeholder={t('descriptionPlaceholder')} className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2" /></label>
              {category !== 'birthday' && <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2"><summary className="cursor-pointer font-semibold">{t('eventUi.setupTeamAtCreation')}</summary><p className="mb-3 mt-1 text-sm text-slate-500">{t('eventUi.setupTeamHelp')}</p><div className="grid gap-3 sm:grid-cols-2">{POSITIONS.map(position=><label key={position} className="block">{t(`eventUi.memberPositions.${position}`)}<input type="email" name={`initial_${position}`} placeholder={t('eventUi.registeredEmailPlaceholder')} /><span className="mt-2 flex items-center gap-2 text-xs font-normal text-slate-600"><input type="checkbox" name={`invite_${position}`} className="size-4 accent-teal-700" />{t('eventUi.grantInvitePermission')}</span></label>)}</div></details>}
              {error && <p role="alert" className="text-sm font-medium text-red-700 sm:col-span-2">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
            </div>
            <footer className="grid shrink-0 grid-cols-[auto_1fr] gap-3 border-t border-slate-200 bg-white p-3 sm:flex sm:justify-end sm:px-6 sm:py-4">
              <button type="button" className="min-h-11 rounded-lg border border-slate-300 px-5 font-semibold text-slate-700 hover:bg-slate-50" onClick={() => setOpen(false)}>{t('cancel')}</button>
              <button className="btn min-h-11 px-5" disabled={busy}>{busy ? t('loading') : t('create')}</button>
            </footer>
          </form>
        </div>
      </dialog>
      {!events ? !error && <p>{t('loading')}</p> : events.length === 0 ? <p className="panel">{t('noEvents')}</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
          {events.map(ev => (
            <li key={ev._id} className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
              <div className="relative">
                {ev.scope === 'personal' ? <div aria-hidden="true" className="flex h-24 items-center justify-center bg-gradient-to-br from-violet-500 via-fuchsia-500 to-orange-400 text-white sm:h-32 lg:h-36"><PartyPopper className="size-12 drop-shadow sm:size-16" strokeWidth={1.6} /></div> : TYPES[ev.category] ? <Art k={ev.category} className="h-24 sm:h-32 lg:h-36" /> : <div className="flex h-24 items-center justify-center bg-slate-200 text-4xl sm:h-32 sm:text-6xl">{ICONS[ev.category]}</div>}
                <span className="absolute right-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-700 shadow-sm sm:text-xs">{t(`status.${ev.status}`)}</span>
              </div>
              <div className="min-w-0 p-2.5 sm:p-4">
                <h2 className="truncate text-sm font-bold sm:text-lg"><Link className="text-ink hover:text-accent" to={`/events/${ev._id}`}>{ev.name}</Link></h2>
                <p className="truncate text-[11px] text-slate-500 sm:text-sm">{t(`cat.${ev.category}`)} · {ev.scope === 'personal' ? t('personal') : t('community')}</p>
                {(ev.startDate || ev.endDate) && <p className="mt-2 flex min-w-0 items-start gap-1.5 text-[10px] leading-4 text-slate-600 sm:text-xs"><CalendarDays size={13} className="mt-0.5 shrink-0" /><span className="line-clamp-2">{[ev.startDate, ev.endDate].map(d => d ? date(d) : '…').join(' – ')}</span></p>}
                {ev.venue && <p className="mt-1 truncate text-[10px] text-slate-600 sm:text-xs">{ev.venue}</p>}
                <Link to={`/events/${ev._id}`} className="mt-2 block truncate rounded-md border border-slate-200 px-1 py-2 text-center text-[11px] font-semibold text-accent sm:mt-3 sm:text-sm">{t('openEvent')} →</Link>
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
