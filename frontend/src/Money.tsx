import { useTranslation } from 'react-i18next';
import { FileText, ReceiptText } from 'lucide-react';
export type Entry = { _id: string; kind: 'income' | 'expense'; party: string; phone?: string; category?: string; amount: number; payments: { amount: number; mode: string; date: string }[]; receiptNo?: number; cancelReason?: string };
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
        {card('balance', summary.balance, 'text-green-700')}{card('receivable', summary.receivable, 'text-amber-700')}{card('payable', summary.payable, 'text-red-700')}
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
  const { t } = useTranslation();
  const money = useMoney();
  const column = (kind: 'income' | 'expense', head: string) => (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <p className={`flex justify-between px-4 py-3 font-bold ${head}`}><span>{t(kind)}</span><span>{money(summary[kind])}</span></p>
      {entries.filter(e => e.kind === kind && !e.cancelReason && paidOf(e) > 0).map(e => <p key={e._id} className="flex justify-between gap-2 border-t border-slate-100 px-4 py-2"><span>{e.party}</span><span className={kind === 'income' ? 'font-semibold text-green-700' : 'font-semibold text-red-700'}>{money(paidOf(e))}</span></p>)}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap justify-between gap-3">
        <span>{t('openingLabel')}<br /><strong>{money(summary.opening)}</strong></span>
        <span className="text-green-700">+ {t('income')}<br /><strong>{money(summary.income)}</strong></span>
        <span className="text-red-700">− {t('expense')}<br /><strong>{money(summary.expense)}</strong></span>
        <span className="rounded-lg bg-teal-50 px-4 text-green-700">{t('balance')}<br /><strong className="text-xl">{money(summary.balance)}</strong></span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">{column('income', 'bg-green-50 text-green-800')}{column('expense', 'bg-red-50 text-red-800')}</div>
      <button className="btn print:hidden" onClick={() => window.print()}>{t('print')}</button>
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
