import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ChevronDown, CircleHelp, Clock3, LifeBuoy, MessageSquareText, Search, Send } from 'lucide-react';
import { api } from './api';

type HelpCategory = 'account' | 'events' | 'payments' | 'receipts' | 'team';
type Ticket = { _id: string; category: string; subject: string; message: string; status: 'open' | 'in_progress' | 'resolved'; createdAt: string; eventId?: { name?: string } | null };
type EventOption = { _id: string; name: string };
const faqItems: { id: string; category: HelpCategory }[] = [
  { id: 'createEvent', category: 'events' }, { id: 'eventTypes', category: 'events' },
  { id: 'income', category: 'payments' }, { id: 'expense', category: 'payments' },
  { id: 'pending', category: 'payments' }, { id: 'upiCash', category: 'payments' },
  { id: 'receipt', category: 'receipts' }, { id: 'export', category: 'receipts' },
  { id: 'members', category: 'team' }, { id: 'roles', category: 'team' },
  { id: 'login', category: 'account' }, { id: 'language', category: 'account' },
];
const requestCategories = ['account', 'events', 'payments', 'receipts', 'team', 'other'];

export default function HelpCenter() {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState(false);

  const loadTickets = async () => {
    try { setTickets(await api<Ticket[]>('/support/tickets')); setLoadError(false); }
    catch { setLoadError(true); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    void loadTickets();
    api<EventOption[]>('/events').then(setEvents).catch(() => setEvents([]));
  }, []);

  const visibleFaqs = useMemo(() => faqItems.filter(item => {
    if (category !== 'all' && item.category !== category) return false;
    const text = `${t(`helpCenter.faq.${item.id}.question`)} ${t(`helpCenter.faq.${item.id}.answer`)}`.toLocaleLowerCase();
    return text.includes(query.trim().toLocaleLowerCase());
  }), [category, query, t, i18n.language]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setSending(true); setError(''); setSent(false);
    try {
      await api('/support/tickets', 'POST', { category: values.category, subject: values.subject, message: values.message });
      form.reset(); setSent(true); await loadTickets();
    } catch { setError(t('helpCenter.submitError')); }
    finally { setSending(false); }
  }

  const statusTone = (status: Ticket['status']) => status === 'resolved' ? 'bg-emerald-50 text-emerald-700' : status === 'in_progress' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800';
  const created = (date: string) => new Intl.DateTimeFormat(`${i18n.language}-IN`, { dateStyle: 'medium' }).format(new Date(date));

  return <div className="mx-auto max-w-5xl space-y-6 pb-6">
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#142a2d] via-[#18383a] to-[#0f8b8d] px-5 py-7 text-white shadow-lg sm:px-8 sm:py-9">
      <div className="relative z-10 max-w-2xl"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold"><LifeBuoy size={15}/>{t('helpCenter.eyebrow')}</span><h1 className="mt-4 text-2xl font-bold sm:text-3xl">{t('helpCenter.title')}</h1><p className="mt-2 text-sm leading-6 text-teal-50/85 sm:text-base">{t('helpCenter.subtitle')}</p>
        <label className="mt-5 flex min-h-12 items-center gap-3 rounded-xl bg-white px-4 text-slate-500 shadow-sm"><Search size={19}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('helpCenter.search')} aria-label={t('helpCenter.search')} className="!min-h-12 !border-0 !bg-transparent !p-0 text-sm !shadow-none outline-none placeholder:text-slate-400" /></label>
      </div><CircleHelp aria-hidden="true" className="absolute -bottom-10 -right-5 size-44 rotate-12 text-white/10 sm:-right-2 sm:size-56" strokeWidth={1.1}/>
    </section>

    <section aria-label={t('helpCenter.categories')} className="flex gap-2 overflow-x-auto pb-1">
      {['all', ...requestCategories.slice(0, 5)].map(item => <button key={item} type="button" onClick={() => setCategory(item)} className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${category === item ? 'border-teal-700 bg-teal-700 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:text-teal-800'}`}>{t(`helpCenter.category.${item}`)}</button>)}
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-6"><span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><CircleHelp size={20}/></span><div><h2 className="font-bold text-slate-900">{t('helpCenter.commonQuestions')}</h2><p className="text-xs text-slate-500">{t('helpCenter.faqCount', { count: visibleFaqs.length })}</p></div></header>
      <div className="divide-y divide-slate-100 px-4 sm:px-6">
        {visibleFaqs.map(item => <details key={item.id} className="group py-1">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-semibold text-slate-800 marker:hidden hover:text-teal-800 [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-3"><span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">?</span>{t(`helpCenter.faq.${item.id}.question`)}</span><ChevronDown size={17} className="shrink-0 text-slate-400 transition group-open:rotate-180" /></summary>
          <p className="pb-4 pl-10 pr-2 text-sm leading-6 text-slate-600">{t(`helpCenter.faq.${item.id}.answer`)}</p>
        </details>)}
        {visibleFaqs.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{t('helpCenter.noResults')}</p>}
      </div>
    </section>

    <section className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700"><MessageSquareText size={20}/></span><div><h2 className="font-bold text-slate-900">{t('helpCenter.contactTitle')}</h2><p className="mt-1 text-sm leading-5 text-slate-500">{t('helpCenter.contactText')}</p></div></div>
        <form onSubmit={submitRequest} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">{t('helpCenter.issueCategory')}<select name="category" className="mt-1.5 !w-full" defaultValue="other">{requestCategories.map(item => <option key={item} value={item}>{t(`helpCenter.category.${item}`)}</option>)}</select></label>
          <label className="block text-sm font-semibold text-slate-700">{t('helpCenter.relatedEvent')}<select name="eventId" className="mt-1.5 !w-full" defaultValue=""><option value="">{t('helpCenter.noEvent')}</option>{events.map(item => <option value={item._id} key={item._id}>{item.name}</option>)}</select></label>
          <label className="block text-sm font-semibold text-slate-700">{t('helpCenter.subject')}<input name="subject" required minLength={4} maxLength={120} className="mt-1.5 !w-full" placeholder={t('helpCenter.subjectPlaceholder')} /></label>
          <label className="block text-sm font-semibold text-slate-700">{t('helpCenter.details')}<textarea name="message" required minLength={10} maxLength={2000} rows={5} className="mt-1.5 !w-full resize-y" placeholder={t('helpCenter.detailsPlaceholder')} /></label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {sent && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={17}/>{t('helpCenter.submitted')}</p>}
          <button disabled={sending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60 sm:w-auto"><Send size={17}/>{sending ? t('helpCenter.sending') : t('helpCenter.send')}</button>
        </form>
      </div>

      <aside className="space-y-4">
        <section className="rounded-2xl border border-teal-100 bg-teal-50/70 p-5 sm:p-6"><h2 className="font-bold text-teal-950">{t('helpCenter.requestTitle')}</h2><p className="mt-1 text-sm leading-5 text-teal-900/70">{t('helpCenter.requestText')}</p>
          {loading ? <div className="mt-4 h-16 animate-pulse rounded-xl bg-white/70" /> : loadError ? <button onClick={() => { setLoading(true); void loadTickets(); }} className="mt-4 text-sm font-semibold text-teal-800 underline">{t('helpCenter.retry')}</button> : tickets.length ? <div className="mt-4 space-y-2">{tickets.slice(0, 5).map(ticket => <article key={ticket._id} className="rounded-xl border border-teal-100 bg-white p-3"><div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words text-sm font-semibold text-slate-800">{ticket.subject}</p><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${statusTone(ticket.status)}`}>{t(`helpCenter.status.${ticket.status}`)}</span></div>{ticket.eventId?.name && <p className="mt-1 text-xs text-teal-800">{ticket.eventId.name}</p>}<p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock3 size={12}/>{created(ticket.createdAt)}</p></article>)}</div> : <p className="mt-4 rounded-xl border border-dashed border-teal-200 bg-white/70 p-4 text-sm text-slate-500">{t('helpCenter.noRequests')}</p>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h2 className="font-bold text-slate-900">{t('helpCenter.beforeSending')}</h2><ul className="mt-3 space-y-2 text-sm leading-5 text-slate-600">{['includeSteps', 'includeEvent', 'neverSharePassword'].map(key => <li key={key} className="flex gap-2"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-teal-700"/>{t(`helpCenter.${key}`)}</li>)}</ul></section>
      </aside>
    </section>
  </div>;
}
