import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from './api';
import { Ledger, Overview, Vendors } from './Money';
type Entry = { _id: string; kind: 'income' | 'expense'; party: string; phone?: string; category?: string; amount: number; payments: { amount: number; mode: string; date: string }[]; receiptNo?: number; cancelReason?: string };
const paidOf = (e: Entry) => e.payments.reduce((n, p) => n + p.amount, 0);
const paise = (v: string) => /^\d{1,10}(\.\d{1,2})?$/.test(v || '0') ? Math.round(Number(v || 0) * 100) : NaN;
const MODES = ['cash', 'upi', 'bank', 'cheque'];
const ROLES = ['admin', 'treasurer', 'accountant', 'collector', 'organiser', 'volunteer', 'viewer'];

export default function EventPage() {
  const { id } = useParams();
  const base = `/events/${id}`;
  const { t, i18n } = useTranslation();
  const [event, setEvent] = useState<any>();
  const [data, setData] = useState<{ entries: Entry[]; summary: Record<string, number> | null }>({ entries: [], summary: null });
  const [members, setMembers] = useState<any[]>([]);
  const [tab, setTab] = useState('overview');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [receipt, setReceipt] = useState<Entry>();
  const [busy, setBusy] = useState(false);
  const [color, setColor] = useState('#0f8b8d');

  const role: string = event?.myRole ?? '';
  const manager = ['owner', 'admin'].includes(role);
  const approver = manager || role === 'treasurer';
  const canAdd = (kind: string) => approver || role === 'accountant' || (role === 'collector' && kind === 'income');
  const money = (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`, { style: 'currency', currency: 'INR' }).format(n / 100);

  async function load() {
    const ev = await api(base); setEvent(ev);
    if (!['volunteer', 'viewer'].includes(ev.myRole)) setData(await api(`${base}/entries`));
    if (['owner', 'admin'].includes(ev.myRole)) setMembers(await api(`${base}/members`));
  }
  const fail = (e: any) => setError(e.code ?? 'UNKNOWN');
  useEffect(() => { load().catch(fail); }, [id]);
  async function run(action: () => Promise<unknown>) {
    setError(''); setBusy(true);
    try { await action(); await load(); } catch (e) { fail(e); }
    setBusy(false);
  }
  const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget) as any) as Record<string, string>; };

  function addEntry(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget, f = values(e);
    const amount = paise(f.total), paid = paise(f.paid);
    if (!f.party.trim()) return setError('required');
    if (!(amount > 0) || !(paid >= 0 && paid <= amount)) return setError('amount');
    run(async () => {
      await api(`${base}/entries`, 'POST', { kind: tab, party: f.party, phone: f.phone, category: f.category, amount, paid, mode: f.mode, requestKey: key });
      form.reset(); setKey(crypto.randomUUID());
    });
  }
  function pay(entry: Entry, e: FormEvent<HTMLFormElement>) {
    const f = values(e), amount = paise(f.amount);
    if (!(amount > 0)) return setError('amount');
    run(() => api(`${base}/entries/${entry._id}/pay`, 'POST', { amount, mode: f.mode }));
  }
  function exportCsv() {
    const safe = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [['kind', 'party', 'category', 'total', 'paid', 'cancelled'], ...data.entries.map(e => [e.kind, e.party, e.category, e.amount / 100, paidOf(e) / 100, e.cancelReason])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(safe).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'event-khata.csv'; a.click();
  }
  const modeSelect = <label>{' '}<select name="mode" aria-label="mode">{MODES.map(m => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}</select></label>;
  const input = (name: string, label: string) => <label>{t(label)}<input name={name} /></label>;

  if (!event) return <p>{error ? t(`errors.${error}`, t('errors.UNKNOWN')) : t('loading')}</p>;
  if (receipt) return (
    <div>
      <div className="mb-3 flex justify-center gap-2 print:hidden">{['#0f8b8d', '#c2410c', '#1d4ed8', '#6d28d9', '#15803d'].map(c => <button key={c} aria-label={c} onClick={() => setColor(c)} className="size-8 rounded-full" style={{ background: c }} />)}</div>
      <article className="panel mx-auto max-w-md border-t-8" style={{ borderTopColor: color }}>
        <h1 className="text-2xl font-bold">{event.name}</h1>
        <p>{t('receipt')} #{receipt.receiptNo}</p>
        <p className="mt-3 text-lg">{receipt.party}</p>
        {receipt.payments.map((p, i) => <p key={i} className="flex justify-between"><span>{new Date(p.date).toLocaleDateString(`${i18n.language}-IN`)}, {t(`mode.${p.mode}`)}</span><span>{money(p.amount)}</span></p>)}
        <p className="mt-2 flex justify-between border-t pt-2 text-xl font-bold"><span>{t('paid')}</span><span>{money(paidOf(receipt))}</span></p>
      </article>
      <div className="mt-4 flex justify-center gap-3 print:hidden">
        <button className="btn" onClick={() => window.print()}>{t('print')}</button>
        <a className="btn !bg-green-700" target="_blank" rel="noreferrer" href={`https://wa.me/${receipt.phone?.replace(/\D/g, '').replace(/^(\d{10})$/, '91$1') ?? ''}?text=${encodeURIComponent(`${event.name}\n${t('receipt')} #${receipt.receiptNo}\n${receipt.party}: ${money(paidOf(receipt))}`)}`}>WhatsApp</a>
        <button onClick={() => setReceipt(undefined)}>{t('back')}</button>
      </div>
    </div>
  );
  const closed = ['completed', 'archived'].includes(event.status);
  const tabs = ['overview', ...(!['volunteer', 'viewer'].includes(role) ? ['income'] : []), ...(data.summary ? ['expense', 'ledger', 'vendors'] : []), ...(manager && event.scope !== 'personal' ? ['team'] : [])];
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-ink p-5 text-white"><Link to="/" className="text-haldi">{t('back')}</Link><h1 className="text-2xl font-bold">{event.name}</h1><p>{t(`status.${event.status}`)}</p></div>
      <nav className="flex gap-2 overflow-x-auto">{tabs.map(x => <button key={x} onClick={() => { setTab(x); setError(''); }} className={`rounded-full px-4 py-2 ${tab === x ? 'bg-accent text-white' : 'bg-white'}`}>{t(x)}</button>)}</nav>
      {error && <p role="alert" className="text-red-700">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}

      {tab === 'ledger' && data.summary && <Ledger entries={data.entries} summary={data.summary} />}
      {tab === 'vendors' && data.summary && <Vendors entries={data.entries} />}
      {tab === 'overview' && <>
        {data.summary && <Overview entries={data.entries} summary={data.summary} target={event.target} />}
        <div className="flex gap-3">
          {data.summary && <button className="btn" onClick={exportCsv}>{t('export')}</button>}
          {role === 'owner' && !closed && <button className="text-red-700" onClick={() => confirm(t('closeAsk')) && run(() => api(`${base}/close`, 'POST'))}>{t('close')}</button>}
        </div>
      </>}

      {(tab === 'income' || tab === 'expense') && <>
        {!closed && canAdd(tab) && <form key={tab} onSubmit={addEntry} className="panel grid gap-3 sm:grid-cols-3">
          {input('party', 'party')}{input('phone', 'phone')}{input('category', 'note')}{input('total', 'total')}{input('paid', 'paidNow')}{modeSelect}
          <button className="btn" disabled={busy}>{t('save')}</button>
        </form>}
        <input placeholder={t('search')} value={query} onChange={e => setQuery(e.target.value)} />
        {data.entries.filter(e => e.kind === tab && `${e.party} ${e.category}`.toLowerCase().includes(query.toLowerCase())).map(e => {
          const due = e.amount - paidOf(e);
          return <div key={e._id} className={`panel space-y-2 ${e.cancelReason ? 'opacity-60' : ''}`}>
            <p className="flex justify-between font-bold"><span>{e.party} {e.category && `(${e.category})`}</span><span>{money(e.amount)}</span></p>
            <p>{e.cancelReason ? `${t('voided')}: ${e.cancelReason}` : `${t('paid')} ${money(paidOf(e))}, ${t('pending')} ${money(due)}`}</p>
            {!e.cancelReason && <div className="flex flex-wrap items-center gap-3">
              {due > 0 && !closed && canAdd(tab) && <form onSubmit={ev => pay(e, ev)} className="flex gap-2"><input name="amount" placeholder="₹" className="!w-28" />{modeSelect}<button className="btn" disabled={busy}>{t('pay')}</button></form>}
              {e.receiptNo && <button className="text-accent underline" onClick={() => setReceipt(e)}>{t('receipt')}</button>}
              {approver && !closed && <button className="text-red-700" onClick={() => { const reason = prompt(t('reason')); if (reason) run(() => api(`${base}/entries/${e._id}/cancel`, 'POST', { reason })); }}>{t('void')}</button>}
            </div>}
          </div>;
        })}
        {!data.entries.some(e => e.kind === tab) && <p className="panel">{t('empty')}</p>}
      </>}

      {tab === 'team' && manager && <>
        <form onSubmit={e => { const f = values(e); run(() => api(`${base}/members`, 'POST', f)); }} className="panel grid gap-3 sm:grid-cols-3">
          {input('email', 'email')}<label>{t('role')}<select name="role" defaultValue="collector">{ROLES.map(r => <option key={r} value={r}>{t(`role_.${r}`)}</option>)}</select></label>
          <button className="btn self-end" disabled={busy}>{t('add')}</button>
        </form>
        <div className="panel"><div className="hidden overflow-x-auto md:block"><table className="w-full text-center"><thead><tr><th className="text-left">{t('role')}</th><th>{t('income')}</th><th>{t('expense')}</th><th>{t('team')}</th></tr></thead>
          <tbody>{ROLES.map(r => <tr key={r} className="border-t border-slate-100"><td className="py-1 text-left">{t(`role_.${r}`)}</td>{[['admin','treasurer','accountant','collector'], ['admin','treasurer','accountant'], ['admin']].map((ok, i) => <td key={i}>{ok.includes(r) ? '✅' : '—'}</td>)}</tr>)}</tbody></table></div>
          <div className="divide-y divide-slate-100 md:hidden">{ROLES.map(r => <article key={r} className="py-3 first:pt-0 last:pb-0"><h3 className="mb-2 font-semibold">{t(`role_.${r}`)}</h3><div className="grid grid-cols-3 gap-2 text-center text-xs"><span>{t('income')}<strong className="mt-1 block text-base">{['admin','treasurer','accountant','collector'].includes(r) ? '✓' : '—'}</strong></span><span>{t('expense')}<strong className="mt-1 block text-base">{['admin','treasurer','accountant'].includes(r) ? '✓' : '—'}</strong></span><span>{t('team')}<strong className="mt-1 block text-base">{r === 'admin' ? '✓' : '—'}</strong></span></div></article>)}</div>
        </div>
        {members.map(m => <p key={m._id} className="panel">{m.userId?.name} ({m.userId?.email}), {t(`role_.${m.role}`)}</p>)}
      </>}
    </div>
  );
}
