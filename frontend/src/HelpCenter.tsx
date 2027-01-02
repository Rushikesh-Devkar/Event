import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  FileText,
  Image as ImageIcon,
  LifeBuoy,
  MessageSquareText,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import { api } from './api';

type HelpCategory = 'account' | 'events' | 'payments' | 'receipts' | 'team';
type TicketStatus = 'open' | 'in_progress' | 'resolved';
type ProofAttachment = { name: string; type: string; size: number; dataUrl: string };
type Ticket = {
  _id: string;
  category: string;
  subject: string;
  message: string;
  status: TicketStatus;
  createdAt: string;
  eventId?: { name?: string } | null;
  proof?: ProofAttachment | null;
};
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
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'application/pdf'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const PROOF_STORAGE_PREFIX = 'eventkhata:support-proof:';

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const ticketCode = (id: string) => `#EK-${id.slice(-4).toUpperCase()}`;
const isSolved = (status: TicketStatus) => status === 'resolved';

const readSavedProof = (ticketId: string): ProofAttachment | null => {
  try {
    const raw = localStorage.getItem(`${PROOF_STORAGE_PREFIX}${ticketId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProofAttachment;
    if (parsed && typeof parsed.name === 'string' && typeof parsed.dataUrl === 'string') return parsed;
    return null;
  } catch {
    return null;
  }
};

const saveProofLocally = (ticketId: string, proof: ProofAttachment) => {
  try {
    localStorage.setItem(`${PROOF_STORAGE_PREFIX}${ticketId}`, JSON.stringify(proof));
  } catch {
    /* localStorage quota exceeded or blocked */
  }
};

export default function HelpCenter() {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'resolved'>('all');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [proof, setProof] = useState<ProofAttachment | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [sessionProofs, setSessionProofs] = useState<Record<string, ProofAttachment>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadTickets = async () => {
    try {
      const data = await api<Ticket[]>('/support/tickets');
      setTickets(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets();
    api<EventOption[]>('/events').then(setEvents).catch(() => setEvents([]));
  }, []);

  useEffect(() => {
    if (!selectedTicket) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelectedTicket(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedTicket]);

  const visibleFaqs = useMemo(() => faqItems.filter(item => {
    if (category !== 'all' && item.category !== category) return false;
    const text = `${t(`helpCenter.faq.${item.id}.question`)} ${t(`helpCenter.faq.${item.id}.answer`)}`.toLocaleLowerCase();
    return text.includes(query.trim().toLocaleLowerCase());
  }), [category, query, t, i18n.language]);

  const statusCounts = useMemo(() => ({
    all: tickets.length,
    pending: tickets.filter(item => !isSolved(item.status)).length,
    resolved: tickets.filter(item => isSolved(item.status)).length,
  }), [tickets]);

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return tickets;
    return tickets.filter(item => statusFilter === 'resolved' ? isSolved(item.status) : !isSolved(item.status));
  }, [tickets, statusFilter]);

  const getTicketProof = (ticket: Ticket): ProofAttachment | null =>
    ticket.proof ?? sessionProofs[ticket._id] ?? readSavedProof(ticket._id);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileError('');
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError(t('helpCenter.invalidFileType'));
      event.target.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError(t('helpCenter.fileTooLarge'));
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProof({ name: file.name, type: file.type, size: file.size, dataUrl: reader.result });
      } else {
        setFileError(t('helpCenter.fileReadError'));
      }
    };
    reader.onerror = () => setFileError(t('helpCenter.fileReadError'));
    reader.readAsDataURL(file);
  }

  function clearProof() {
    setProof(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setSending(true); setError(''); setSent(false);
    try {
      const createdTicket = await api<Ticket>('/support/tickets', 'POST', {
        category: values.category,
        subject: values.subject,
        message: values.message,
        ...(values.eventId ? { eventId: values.eventId } : {}),
        // TODO: Backend can persist `proof` once attachment support is added to SupportTicket
        ...(proof ? { proof } : {}),
      });
      if (proof && createdTicket?._id) {
        setSessionProofs(prev => ({ ...prev, [createdTicket._id]: proof }));
        saveProofLocally(createdTicket._id, proof);
      }
      form.reset();
      clearProof();
      setSent(true);
      await loadTickets();
    } catch {
      setError(t('helpCenter.submitError'));
    } finally {
      setSending(false);
    }
  }

  const statusLabel = (status: TicketStatus) =>
    t(isSolved(status) ? 'helpCenter.status.resolved' : 'helpCenter.status.in_progress');

  const statusTone = (status: TicketStatus) =>
    isSolved(status)
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      : 'bg-amber-50 text-amber-800 border border-amber-200';

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(date));

  const formatNumber = (value: number) => new Intl.NumberFormat(`${i18n.language}-IN`).format(value);

  const selectedProof = selectedTicket ? getTicketProof(selectedTicket) : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#142a2d] via-[#18383a] to-[#0f8b8d] px-5 py-7 text-white shadow-lg sm:px-8 sm:py-9">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold">
            <LifeBuoy size={15} />{t('helpCenter.eyebrow')}
          </span>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{t('helpCenter.title')}</h1>
          <p className="mt-2 text-sm leading-6 text-teal-50/85 sm:text-base">{t('helpCenter.subtitle')}</p>
          <label className="mt-5 flex min-h-12 items-center gap-3 rounded-xl bg-white px-4 text-slate-500 shadow-sm">
            <Search size={19} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('helpCenter.search')}
              aria-label={t('helpCenter.search')}
              className="!min-h-12 !border-0 !bg-transparent !p-0 text-sm !shadow-none outline-none placeholder:text-slate-400"
            />
          </label>
        </div>
        <CircleHelp aria-hidden="true" className="absolute -bottom-10 -right-5 size-44 rotate-12 text-white/10 sm:-right-2 sm:size-56" strokeWidth={1.1} />
      </section>

      <section aria-label={t('helpCenter.categories')} className="flex gap-2 overflow-x-auto pb-1">
        {['all', ...requestCategories.slice(0, 5)].map(item => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
              category === item
                ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-600 hover:border-teal-200 hover:text-teal-800'
            }`}
          >
            {t(`helpCenter.category.${item}`)}
          </button>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
            <CircleHelp size={20} />
          </span>
          <div>
            <h2 className="font-bold text-slate-900">{t('helpCenter.commonQuestions')}</h2>
            <p className="text-xs text-slate-500">{t('helpCenter.faqCount', { count: visibleFaqs.length })}</p>
          </div>
        </header>
        <div className="divide-y divide-slate-100 px-4 sm:px-6">
          {visibleFaqs.map(item => (
            <details key={item.id} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-semibold text-slate-800 marker:hidden hover:text-teal-800 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">?</span>
                  {t(`helpCenter.faq.${item.id}.question`)}
                </span>
                <ChevronDown size={17} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
              </summary>
              <p className="pb-4 pl-10 pr-2 text-sm leading-6 text-slate-600">{t(`helpCenter.faq.${item.id}.answer`)}</p>
            </details>
          ))}
          {visibleFaqs.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{t('helpCenter.noResults')}</p>}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
              <MessageSquareText size={20} />
            </span>
            <div>
              <h2 className="font-bold text-slate-900">{t('helpCenter.contactTitle')}</h2>
              <p className="mt-1 text-sm leading-5 text-slate-500">{t('helpCenter.contactText')}</p>
            </div>
          </div>

          <form onSubmit={submitRequest} className="mt-5 space-y-4">
            <label className="block text-sm font-semibold text-slate-700">
              {t('helpCenter.issueCategory')}
              <select name="category" className="mt-1.5 !w-full" defaultValue="other">
                {requestCategories.map(item => <option key={item} value={item}>{t(`helpCenter.category.${item}`)}</option>)}
              </select>
            </label>

            <label className="block text-sm font-semibold text-slate-700">
              {t('helpCenter.relatedEvent')}
              <select name="eventId" className="mt-1.5 !w-full" defaultValue="">
                <option value="">{t('helpCenter.noEvent')}</option>
                {events.map(item => <option value={item._id} key={item._id}>{item.name}</option>)}
              </select>
            </label>

            <label className="block text-sm font-semibold text-slate-700">
              {t('helpCenter.subject')}
              <input name="subject" required minLength={4} maxLength={120} className="mt-1.5 !w-full" placeholder={t('helpCenter.subjectPlaceholder')} />
            </label>

            <label className="block text-sm font-semibold text-slate-700">
              {t('helpCenter.details')}
              <textarea name="message" required minLength={10} maxLength={2000} rows={4} className="mt-1.5 !w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2" placeholder={t('helpCenter.detailsPlaceholder')} />
            </label>

            <div>
              <p className="text-sm font-semibold text-slate-700">
                {t('helpCenter.attachmentLabel')}{' '}
                <span className="font-normal text-slate-500">{t('helpCenter.attachmentOptional')}</span>
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,application/pdf"
                onChange={handleFileChange}
                className="sr-only"
                aria-label={`${t('helpCenter.attachmentLabel')} ${t('helpCenter.attachmentHint')}`}
              />
              <div className="mt-1.5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <Paperclip size={18} className="shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500 sm:text-sm">
                  {proof ? `${proof.name} · ${formatBytes(proof.size)}` : t('helpCenter.attachmentHint')}
                </span>
                {proof ? (
                  <button
                    type="button"
                    onClick={clearProof}
                    aria-label={t('helpCenter.removeFile')}
                    className="!min-h-8 shrink-0 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    <X size={14} className="inline" /> {t('helpCenter.removeFile')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="!min-h-9 shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-300 hover:text-teal-800"
                  >
                    {t('helpCenter.chooseFile')}
                  </button>
                )}
              </div>

              {proof && proof.type.startsWith('image/') && (
                <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <img src={proof.dataUrl} alt={proof.name} className="size-14 shrink-0 rounded-lg border border-slate-200 object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{proof.name}</p>
                    <p className="text-[11px] text-slate-500">{formatBytes(proof.size)}</p>
                  </div>
                </div>
              )}

              {fileError && <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">{fileError}</p>}
            </div>

            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {sent && (
              <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 size={17} />{t('helpCenter.submitted')}
              </p>
            )}

            <button
              disabled={sending}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              <Send size={17} />{sending ? t('helpCenter.sending') : t('helpCenter.send')}
            </button>
          </form>
        </div>

        <aside className="space-y-4">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900">{t('helpCenter.requestTitle')}</h2>
                <p className="mt-0.5 text-xs text-slate-500">{t('helpCenter.requestText')}</p>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 tabular-nums">
                {t('helpCenter.complaintCount', { count: formatNumber(tickets.length) as unknown as number })}
              </span>
            </header>

            {!loading && !loadError && tickets.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2.5">
                {(['all', 'pending', 'resolved'] as const).map(status => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`!min-h-8 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition tabular-nums ${
                      statusFilter === status
                        ? 'bg-accent text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {status === 'all'
                      ? t('helpCenter.filterAll')
                      : t(status === 'resolved' ? 'helpCenter.status.resolved' : 'helpCenter.status.in_progress')}{' '}
                    ({formatNumber(statusCounts[status])})
                  </button>
                ))}
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="p-4"><div className="h-24 animate-pulse rounded-xl bg-slate-100" /></div>
              ) : loadError ? (
                <div className="p-5">
                  <button onClick={() => { setLoading(true); void loadTickets(); }} className="text-sm font-semibold text-accent underline">
                    {t('helpCenter.retry')}
                  </button>
                </div>
              ) : filteredTickets.length ? (
                filteredTickets.map(ticket => {
                  const attached = getTicketProof(ticket);
                  return (
                    <article key={ticket._id} className="space-y-2.5 px-5 py-4 transition hover:bg-slate-50/70">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold tracking-wide text-slate-600">
                          {ticketCode(ticket._id)}
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusTone(ticket.status)}`}>
                          {statusLabel(ticket.status)}
                        </span>
                      </div>
                      <p className="break-words text-sm font-semibold text-slate-900">{ticket.subject}</p>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Clock3 size={12} />{formatDate(ticket.createdAt)}
                          </span>
                          {attached && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                              <Paperclip size={10} />
                              {attached.type.startsWith('image/') ? <ImageIcon size={10} /> : <FileText size={10} />}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTicket(ticket)}
                          className="!min-h-8 inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                        >
                          {t('helpCenter.viewDetails')}
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })
              ) : (
                <p className="p-6 text-center text-sm text-slate-500">
                  {tickets.length ? t('helpCenter.noFilteredRequests') : t('helpCenter.noRequests')}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-bold text-slate-900">{t('helpCenter.beforeSending')}</h2>
            <ul className="mt-3 space-y-2 text-sm leading-5 text-slate-600">
              {['includeSteps', 'includeEvent', 'neverSharePassword'].map(key => (
                <li key={key} className="flex gap-2">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-teal-700" />
                  {t(`helpCenter.${key}`)}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </section>

      {selectedTicket && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="presentation"
          onMouseDown={e => { if (e.target === e.currentTarget) setSelectedTicket(null); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ticket-detail-title"
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
          >
            <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{ticketCode(selectedTicket._id)}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusTone(selectedTicket.status)}`}>
                    {statusLabel(selectedTicket.status)}
                  </span>
                </div>
                <h3 id="ticket-detail-title" className="mt-1.5 break-words text-base font-bold text-slate-900">
                  {selectedTicket.subject}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {t(`helpCenter.category.${selectedTicket.category}`)} · {formatDate(selectedTicket.createdAt)}
                  {selectedTicket.eventId?.name ? ` · ${selectedTicket.eventId.name}` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('helpCenter.closeDetails')}
                onClick={() => setSelectedTicket(null)}
                className="!min-h-9 flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </header>

            <div className="space-y-4 overflow-y-auto px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('helpCenter.details')}</p>
                <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                  {selectedTicket.message}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t('helpCenter.proofPreview')}</p>
                {selectedProof ? (
                  <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {selectedProof.type.startsWith('image/') && (
                      <img
                        src={selectedProof.dataUrl}
                        alt={selectedProof.name}
                        className="mb-3 max-h-64 w-full rounded-lg border border-slate-200 bg-white object-contain"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-xs text-slate-700">
                        {selectedProof.type.startsWith('image/') ? <ImageIcon size={15} className="shrink-0 text-teal-700" /> : <FileText size={15} className="shrink-0 text-rose-600" />}
                        <span className="truncate font-semibold">{selectedProof.name}</span>
                        <span className="shrink-0 text-slate-500">({formatBytes(selectedProof.size)})</span>
                      </div>
                      <a
                        href={selectedProof.dataUrl}
                        download={selectedProof.name}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-teal-50"
                      >
                        <Download size={13} />
                        {t('helpCenter.openAttachment')}
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                    {t('helpCenter.noAttachment')}
                  </p>
                )}
              </div>
            </div>

            <footer className="border-t border-slate-100 px-5 py-3 text-right">
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t('helpCenter.closeDetails')}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
