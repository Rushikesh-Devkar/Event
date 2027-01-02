import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, FileText, Printer, ReceiptText, Scale, Search, Wallet } from 'lucide-react';
export type Entry = {
  _id: string;
  kind: 'income' | 'expense';
  party: string;
  phone?: string;
  category?: string;
  address?: string;
  description?: string;
  referenceNo?: string;
  entryDate?: string;
  createdAt?: string;
  updatedAt?: string;
  receivedBy?: { name?: string; mobile?: string } | null;
  amount: number;
  payments: { amount: number; mode: string; date: string }[];
  receiptNo?: number;
  receiptImageDataUrl?: string;
  purchaseImageDataUrl?: string;
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string | { name?: string; email?: string };
  canEdit?: boolean;
};
export const paidOf = (e: Entry) => e.payments.reduce((n, p) => n + p.amount, 0);
export function useMoney() {
  const { i18n } = useTranslation();
  return (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`, { style: 'currency', currency: 'INR', maximumFractionDigits: n % 100 ? 2 : 0 }).format(n / 100);
}

export function Overview({ entries, summary, target }: { entries: Entry[]; summary: Record<string, number>; target?: number }) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const on = (kind: string, day: Date) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments)
    .filter(p => new Date(p.date).toDateString() === day.toDateString()).reduce((n, p) => n + p.amount, 0);
  const chart = days.map(d => ({ d, income: on('income', d), expense: on('expense', d) }));
  const max = Math.max(1, ...chart.flatMap(c => [c.income, c.expense]));
  const percent = target ? Math.round((summary.income / target) * 100) : 0;
  const card = (label: string, value: number, color: string) => <div className="panel min-w-0"><p className="break-words text-slate-500">{t(label)}</p><p className={`break-all text-xl font-bold sm:text-2xl ${color}`}>{money(value)}</p></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {card('today', chart[6].income, 'text-green-700')}{card('income', summary.income, 'text-green-700')}{card('expense', summary.expense, 'text-red-700')}
        {card('receivable', summary.receivable, 'text-amber-700')}{card('payable', summary.payable, 'text-red-700')}
      </div>
      {!!target && <div className="panel">
        <p className="flex justify-between"><strong>{t('target')}</strong><span>{money(summary.income)} / {money(target)}</span></p>
        <div className="my-2 h-3 rounded-full bg-slate-100"><div className="h-3 rounded-full bg-accent" style={{ width: `${Math.min(100, percent)}%` }} /></div>
        <p>{percent}%</p>
      </div>}
      <div className="panel">
        <p className="mb-3 flex justify-between"><strong>{t('week')}</strong><span className="text-sm"><span className="text-accent">■</span> {t('income')} <span className="text-slate-600">■</span> {t('expense')}</span></p>
        <div className="flex h-40 items-end gap-2">
          {chart.map(c => <div key={c.d.toDateString()} className="flex h-full flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end justify-center gap-1">
              {(['income', 'expense'] as const).map(k => <div key={k} title={money(c[k])} className={`w-3 rounded-t ${k === 'income' ? 'bg-accent' : 'bg-slate-600'}`} style={{ height: `${(c[k] / max) * 100}%` }} />)}
            </div>
            <span className="text-xs">{c.d.toLocaleDateString(`${i18n.language}-IN`, { weekday: 'short' })}</span>
          </div>)}
        </div>
      </div>
    </div>
  );
}

export function Ledger({ entries, summary }: { entries: Entry[]; summary: Record<string, number> }) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const formatDate = (value?: string) => value
    ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'short' }).format(new Date(value))
    : '—';
  const formatReceipt = (no?: number) => no ? `#${String(no).padStart(4, '0')}` : '—';
  const q = query.trim().toLowerCase();
  const isFiltered = Boolean(q) || modeFilter !== 'all';

  const getRows = (kind: 'income' | 'expense') => entries
    .filter(e => e.kind === kind && !e.cancelReason && paidOf(e) > 0)
    .filter(e => {
      const latestMode = [...e.payments].reverse().find(p => p.mode)?.mode ?? '';
      const matchesMode = modeFilter === 'all' || e.payments.some(p => p.mode === modeFilter);
      const matchesQuery = !q || `${e.party} ${e.category ?? ''} ${e.phone ?? ''} ${e.receiptNo ?? ''} ${latestMode}`.toLowerCase().includes(q);
      return matchesMode && matchesQuery;
    })
    .map(e => {
      const paid = paidOf(e);
      const lastPayment = e.payments[e.payments.length - 1];
      return { entry: e, paid, due: Math.max(0, e.amount - paid), mode: lastPayment?.mode ?? '', date: lastPayment?.date };
    });

  const modeTone: Record<string, string> = {
    upi: 'bg-teal-50 text-teal-700 ring-teal-200',
    cash: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    bank: 'bg-sky-50 text-sky-700 ring-sky-200',
    cheque: 'bg-amber-50 text-amber-700 ring-amber-200',
  };

  const statCard = (label: string, value: number, icon: React.ReactNode, accent: string, valueColor: string, hint?: string) => (
    <article className={`relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${accent}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100">{icon}</span>
      </div>
      <strong className={`mt-2 block break-words text-xl font-bold tabular-nums sm:text-2xl ${valueColor}`}>{money(value)}</strong>
      {hint && <p className="mt-1 text-xs text-slate-500 tabular-nums">{hint}</p>}
    </article>
  );

  const ledgerTable = (kind: 'income' | 'expense') => {
    const isIncome = kind === 'income';
    const rows = getRows(kind);
    const total = rows.reduce((sum, row) => sum + row.paid, 0);
    return (
      <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5 ${isIncome ? 'border-emerald-100 bg-gradient-to-r from-emerald-50 via-green-50/70 to-white' : 'border-rose-100 bg-gradient-to-r from-rose-50 via-red-50/70 to-white'}`}>
          <div className="flex items-center gap-2.5">
            <span className={`flex size-9 items-center justify-center rounded-xl text-white shadow-sm ${isIncome ? 'bg-emerald-600' : 'bg-rose-600'}`}>
              {isIncome ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
            </span>
            <div>
              <h3 className={`text-base font-bold ${isIncome ? 'text-emerald-900' : 'text-rose-900'}`}>{t(kind)}</h3>
              <p className="text-xs text-slate-500">{t('eventUi.entryCount', { count: rows.length })}</p>
            </div>
          </div>
          <div className="text-right">
            <span className="block text-[11px] font-medium text-slate-500">{t(isIncome ? 'eventUi.totalIncome' : 'eventUi.totalExpenses')}</span>
            <strong className={`text-lg font-bold tabular-nums ${isIncome ? 'text-emerald-700' : 'text-rose-700'}`}>{money(total)}</strong>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="w-20 px-4 py-2.5">{t(isIncome ? 'eventUi.receiptNumber' : 'eventUi.billNumber')}</th>
                <th className="px-3 py-2.5">{t('party')}</th>
                <th className="w-24 px-3 py-2.5">{t('eventUi.date')}</th>
                <th className="w-32 px-4 py-2.5 text-right">{t('eventUi.amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-slate-500">{t('empty')}</td>
                </tr>
              ) : rows.map(({ entry, paid, due, mode, date }, index) => (
                <tr key={entry._id} className={`transition-colors ${index % 2 === 1 ? 'bg-slate-50/40' : 'bg-white'} ${isIncome ? 'hover:bg-emerald-50/45' : 'hover:bg-rose-50/45'}`}>
                  <td className="px-4 py-3 align-top font-mono text-xs font-semibold text-slate-500 tabular-nums">
                    {entry.receiptNo ? formatReceipt(entry.receiptNo) : String(index + 1).padStart(2, '0')}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <div className="font-semibold text-ink">{entry.party}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      {entry.category && <span>{entry.category}</span>}
                      {entry.category && mode && <span aria-hidden="true">·</span>}
                      {mode && (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${modeTone[mode] ?? 'bg-slate-50 text-slate-600 ring-slate-200'}`}>
                          {t(`mode.${mode}`)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top text-xs text-slate-500 whitespace-nowrap">{formatDate(date)}</td>
                  <td className="px-4 py-3 text-right align-top whitespace-nowrap">
                    <span className={`font-bold tabular-nums ${isIncome ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {isIncome ? '+' : '−'} {money(paid)}
                    </span>
                    {due > 0 && (
                      <span className="mt-0.5 block text-[11px] font-medium text-amber-700 tabular-nums">
                        {t('pending')}: {money(due)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className={`border-t-2 ${isIncome ? 'border-emerald-200 bg-emerald-50/60' : 'border-rose-200 bg-rose-50/60'}`}>
                  <td colSpan={3} className={`px-4 py-3 text-xs font-bold uppercase tracking-wide ${isIncome ? 'text-emerald-900' : 'text-rose-900'}`}>
                    {t(isIncome ? 'eventUi.totalIncome' : 'eventUi.totalExpenses')}
                  </td>
                  <td className={`px-4 py-3 text-right text-base font-extrabold tabular-nums whitespace-nowrap ${isIncome ? 'text-emerald-800' : 'text-rose-800'}`}>
                    {money(total)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCard(t('openingLabel'), summary.opening, <Wallet size={18} className="text-slate-600" />, 'border-t-4 border-t-slate-400', 'text-ink')}
        {statCard(`+ ${t('income')}`, summary.income, <ArrowUpRight size={18} className="text-emerald-700" />, 'border-t-4 border-t-emerald-500', 'text-emerald-700', summary.receivable > 0 ? `${t('receivable')}: ${money(summary.receivable)}` : undefined)}
        {statCard(`− ${t('expense')}`, summary.expense, <ArrowDownRight size={18} className="text-rose-700" />, 'border-t-4 border-t-rose-500', 'text-rose-700', summary.payable > 0 ? `${t('payable')}: ${money(summary.payable)}` : undefined)}
        {statCard(t('balance'), summary.balance, <Scale size={18} className="text-green-700" />, 'border-t-4 border-t-green-600 bg-gradient-to-br from-teal-50/80 to-white', summary.balance < 0 ? 'text-rose-700' : 'text-green-700')}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm print:hidden">
        <label className="relative min-w-[200px] flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="!h-10 !w-full !rounded-lg !border-slate-200 !bg-slate-50 !pl-9 !pr-3 text-sm focus:!border-accent focus:!bg-white focus:!outline-none focus:ring-2 focus:ring-teal-100"
          />
        </label>
        <select
          aria-label={t('eventUi.paymentMethod')}
          value={modeFilter}
          onChange={e => setModeFilter(e.target.value)}
          className="!h-10 !w-auto min-w-36 !rounded-lg !border-slate-200 !bg-slate-50 !px-3 text-sm font-medium text-slate-700"
        >
          <option value="all">{t('eventUi.paymentMethod')}: {t('admin.adAll')}</option>
          {['cash', 'upi', 'bank', 'cheque'].map(m => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}
        </select>
        {isFiltered && (
          <button
            type="button"
            onClick={() => { setQuery(''); setModeFilter('all'); }}
            className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            {t('eventUi.reset')}
          </button>
        )}
        <button
          type="button"
          className="btn ml-auto inline-flex min-h-10 items-center gap-2 !rounded-lg text-sm"
          onClick={() => window.print()}
        >
          <Printer size={16} />
          {t('print')}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {ledgerTable('income')}
        {ledgerTable('expense')}
      </div>
    </div>
  );
}

// Vendors come from expense entries, grouped by name.
export function Vendors({ entries, onDocument }: { entries: Entry[]; onDocument?: (entry: Entry) => void }) {
  const { t } = useTranslation();
  const money = useMoney();
  const list = new Map<string, { name: string; phone: string; work: string; mode: string; paid: number; due: number; last: Entry }>();
  for (const e of entries) if (e.kind === 'expense' && !e.cancelReason) {
    const key = e.party.trim().toLowerCase();
    const v = list.get(key) ?? { name: e.party, phone: '', work: e.category ?? '', mode: e.payments.at(-1)?.mode ?? '—', paid: 0, due: 0, last: e };
    v.phone ||= e.phone ?? ''; v.work ||= e.category ?? ''; v.mode = e.payments.at(-1)?.mode ?? v.mode; v.paid += paidOf(e); v.due += e.amount - paidOf(e); v.last = e;
    list.set(key, v);
  }
  if (!list.size) return <p className="panel">{t('empty')}</p>;
  return (
    <div className="panel">
      <div className="hidden overflow-x-auto md:block"><table className="w-full text-left vendor-table"><thead><tr className="text-slate-500"><th>{t('eventUi.vendor')}</th><th>{t('eventUi.work')}</th><th>{t('eventUi.paymentMethod')}</th><th>{t('paid')}</th><th>{t('pending')}</th><th>{t('eventUi.documents')}</th></tr></thead>
        <tbody>{[...list.values()].map(v => <tr key={v.name} className="border-t border-slate-100"><td className="py-3"><strong>{v.name}</strong>{v.phone&&<small className="block text-slate-500">{v.phone}</small>}</td><td>{v.work || '—'}</td><td>{v.mode === '—' ? '—' : t(`mode.${v.mode}`)}</td><td className="font-semibold text-red-700">{money(v.paid)}</td><td className="font-semibold text-red-700">{money(v.due)}</td><td><div className="vendor-doc-buttons"><button onClick={()=>onDocument?.(v.last)}><FileText size={15}/>{t('eventUi.viewBill')}</button><button onClick={()=>onDocument?.(v.last)}><ReceiptText size={15}/>{t('eventUi.viewReceipt')}</button></div></td></tr>)}</tbody></table>
      </div>
      <div className="divide-y divide-slate-100 md:hidden vendor-cards">{[...list.values()].map(v => <article key={v.name} className="space-y-2 py-3 first:pt-0 last:pb-0">
        <h3 className="break-words font-semibold">{v.name}</h3>
        <p className="break-words text-sm text-slate-500">{v.work || '—'} · {v.mode === '—' ? '—' : t(`mode.${v.mode}`)}</p>
        {v.phone && <p className="break-all text-sm text-slate-500">{t('phone')}: {v.phone}</p>}
        <div className="grid grid-cols-2 gap-3 text-sm"><p className="break-words"><span className="block text-slate-500">{t('paid')}</span><strong className="text-red-700">{money(v.paid)}</strong></p><p className="break-words"><span className="block text-slate-500">{t('pending')}</span><strong className="text-red-700">{money(v.due)}</strong></p></div>
        <div className="vendor-doc-buttons"><button onClick={()=>onDocument?.(v.last)}><FileText size={15}/>{t('eventUi.viewBill')}</button><button onClick={()=>onDocument?.(v.last)}><ReceiptText size={15}/>{t('eventUi.viewReceipt')}</button></div>
      </article>)}</div>
    </div>
  );
}
