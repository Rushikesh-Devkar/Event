import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, Bell, CalendarDays, Copy, Download, FileText, Filter, Link2, MoreVertical, Plus, QrCode, Search, Send, Users, Wallet, Wrench, X, ReceiptText } from 'lucide-react';
import { Entry, Overview, Ledger, paidOf, useMoney, Vendors } from './Money';
import { api } from './api';
import EventEntryDialog from './EventEntryDialog';
import ReceiptDesigner from './ReceiptDesigner';
import './event-page.css';

type Summary = Record<string, number> | null;
type Props = {
  id?: string; event: any; events?: { _id: string; name: string }[]; onSelectEvent?: (eventId: string) => void;
  enhanced: boolean; entries: Entry[]; summary: Summary; members: any[]; role: string;
  tab: string; onTab: (tab: string) => void; error: string; busy: boolean;
  onExport: () => void; onAdd: (e: FormEvent<HTMLFormElement>) => void;
  onPay: (entry: Entry, e: FormEvent<HTMLFormElement>) => void;
  onCancel: (entry: Entry) => void; onInvite: (email: string, role: string, position: string, canInviteMembers: boolean) => Promise<void>;
  onReceipt: (entry: Entry) => void; onClose: () => void;
};
const modes = ['cash', 'upi', 'bank', 'cheque'];
const firstLetters = (name: string) => name.split(/\s+/).map(x => x[0]).slice(0, 2).join('');

export default function EventWorkspace({ id, event, events = [], onSelectEvent, enhanced, entries, summary, members, role, tab, onTab, error, busy, onExport, onAdd, onPay, onCancel, onInvite, onReceipt, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const manager = ['owner', 'admin'].includes(role);
  const canInviteMembers = manager || !!event.canInviteMembers;
  const closed = ['completed', 'archived'].includes(event.status);
  const [detail, setDetail] = useState<'income' | 'expense' | null>(null);
  const [detailMode, setDetailMode] = useState<'upi' | 'cash'>('upi');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('treasurer');
  const [invitePosition, setInvitePosition] = useState('treasurer');
  const [grantInvitePermission, setGrantInvitePermission] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [copied, setCopied] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [entryDialog, setEntryDialog] = useState<'income' | 'expense' | 'vendor' | null>(null);
  const [receiptDesignerOpen, setReceiptDesignerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [payEntry, setPayEntry] = useState<Entry>();
  const [vendorEntry, setVendorEntry] = useState<Entry>();
  const canAdd = (kind: string) => manager || role === 'treasurer' || role === 'accountant' || (role === 'collector' && kind === 'income');
  const number = (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`).format(n);
  const receiptNumber = (n: number) => number(n).padStart(4, number(0));
  const date = (d?: string) => d ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(d)) : '—';
  const paid = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).reduce((n, p) => n + p.amount, 0);
  const count = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).length;
  const detailRows = useMemo(() => detail ? entries.filter(e => e.kind === detail && !e.cancelReason).flatMap(e => e.payments.map((payment, index) => ({ entry: e, payment, index }))).filter(x => x.payment.mode === detailMode) : [], [detail, detailMode, entries]);
  const detailTotal = detailRows.reduce((n, x) => n + x.payment.amount, 0);
  useEffect(() => {
    if (!detail && !inviteOpen && !vendorEntry && !entryDialog && !receiptDesignerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDetail(null); setInviteOpen(false); setVendorEntry(undefined); setEntryDialog(null); setReceiptDesignerOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, inviteOpen, vendorEntry, entryDialog, receiptDesignerOpen]);
  useEffect(() => {
    if (tab === 'team' && (!canInviteMembers || !enhanced || event.scope === 'personal')) onTab(enhanced ? 'overview' : 'income');
  }, [tab, canInviteMembers, enhanced, event.scope, onTab]);
  const tabs = [...(enhanced ? ['overview'] : []), ...(!['volunteer', 'viewer'].includes(role) ? ['income'] : []), ...(summary ? ['expense', 'vendors'] : []), ...(enhanced && canInviteMembers && event.scope !== 'personal' ? ['team'] : [])];
  const tabLabel = (x: string) => t(`eventUi.tabs.${x}`);
  const titleFor = (kind: Entry['kind']) => t(kind);
  const status = (e: Entry) => e.amount === paidOf(e) ? t('eventUi.paidInFull') : paidOf(e) ? t('eventUi.partiallyPaid') : t('pending');
  const statusMode = (e: Entry) => { const p = [...e.payments].reverse().find(x => x.mode); return p ? t(`mode.${p.mode}`) : ''; };
  const field = (name: string, label: string) => <label>{t(label)}<input name={name} /></label>;
  const modeSelect = <label><span className="sr-only">{t('eventUi.paymentMethod')}</span><select name="mode" aria-label={t('eventUi.paymentMethod')}>{modes.map(m => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}</select></label>;
  const inviteLink = `${window.location.origin}/events/${id}?tab=team`;
  const copyLink = async () => { try { await navigator.clipboard.writeText(inviteLink); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setInviteError(t('eventUi.copyFailed')); } };
  const inviteSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!f.email.trim()) { setInviteError(t('errors.email')); return; }
    setInviteError('');
    try { await onInvite(f.email, inviteRole, invitePosition, manager && grantInvitePermission); setInviteOpen(false); form.reset(); setGrantInvitePermission(false); }
    catch (err: any) { setInviteError(t(`errors.${err?.code ?? 'UNKNOWN'}`, t('errors.UNKNOWN'))); }
  };
  const card = (label: string, value: number, tone: string, icon: ReactNode, format: 'money' | 'number' = 'money') => <article className={`event-summary-card ${tone}`}><div><span>{label}</span><i>{icon}</i></div><strong>{format === 'money' ? money(value) : number(value)}</strong></article>;
  const methodCard = (kind: Entry['kind'], mode: 'upi' | 'cash') => <button className={`event-method-card ${kind} ${enhanced?'':'read-only'}`} key={`${kind}-${mode}`} onClick={() => { if (enhanced) { setDetail(kind); setDetailMode(mode); } }} aria-disabled={!enhanced}><span className={`event-method-icon ${mode}`}>{mode === 'upi' ? <QrCode size={21}/> : <Wallet size={21}/>}</span><span><small>{t(`mode.${mode}`)} {titleFor(kind)}</small><b>{money(paid(kind, mode))}</b></span>{mode === 'upi' && <small className="event-count">{t('eventUi.entryCount', { count: number(count(kind, mode)) })}</small>}</button>;
  const totalIncludingPending = (summary?.income ?? 0) + (summary?.receivable ?? 0);
  const eventOptions = useMemo(() => {
    if (!id) return events;
    return events.some(ev => ev._id === id) ? events : [{ _id: id, name: event.name }, ...events];
  }, [events, id, event.name]);
  const records = entries.filter(e => e.kind === (tab === 'income' ? 'income' : 'expense') && `${e.party} ${e.category ?? ''} ${e.receiptNo ?? ''}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="event-workspace">
    {tab !== 'ledger' && <section className="event-heading-card"><div className="event-heading-main"><Link to="/my-events" className="event-back" aria-label={t('back')}><ArrowLeft size={20}/></Link><span className="event-emblem"><CalendarDays size={30}/></span><div className="event-heading-copy"><div><span className="event-org">{event.venue || event.name}</span><span className="event-live">{t(`status.${event.status}`)}</span></div><h1>{event.name}</h1><p>{event.startDate && date(event.startDate)}{event.endDate && ` – ${date(event.endDate)}`}{event.startDate && ' • '}{event.scope === 'personal' ? t('personal') : t('community')}{event.target ? ` • ${t('target')}: ${money(event.target)}` : ''}{members.length ? ` • ${t('eventUi.memberCount', { count: number(members.length) })}` : ''}</p></div><button className="event-receipt-designer" onClick={() => enhanced ? setReceiptDesignerOpen(true) : window.print()}><Wrench size={17}/>{t('eventUi.receiptDesigner')}</button></div><nav className="event-tabs" aria-label={t('eventUi.eventRecords')}>{tabs.map(x => <button key={x} className={tab === x ? 'active' : ''} aria-current={tab === x ? 'page' : undefined} onClick={() => { setFormOpen(false); setQuery(''); onTab(x); }}>{tabLabel(x)}</button>)}</nav></section>}
    {error && <p role="alert" className="event-error">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
    {tab === 'overview' && <>
      {summary && <><div className="event-summary-grid">{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(t('eventUi.totalIncome'),summary.income,'orange',<Wallet size={19}/>)}{card(t('eventUi.incomeEntries'),entries.filter(e=>e.kind==='income'&&!e.cancelReason).length,'gold',<ReceiptText size={19}/>, 'number')}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&!e.cancelReason&&e.amount>paidOf(e)).length)}`,summary.receivable,'amber',<Bell size={19}/>)}{card(t('eventUi.totalExpenses'),summary.expense,'red',<Wallet size={19}/>)}</div><div className="event-method-grid">{methodCard('income','upi')}{methodCard('income','cash')}{methodCard('expense','upi')}{methodCard('expense','cash')}</div></>}
      <Overview entries={entries} summary={summary ?? { income: 0, expense: 0, balance: 0, receivable: 0, payable: 0, opening: 0 }} target={event.target}/><div className="event-toolbar"><button className="event-secondary" onClick={onExport}><Download size={17}/>{t('export')}</button>{role==='owner'&&!closed&&<button className="event-danger" onClick={onClose}>{t('close')}</button>}</div>
    </>}
    {(tab === 'income' || tab === 'expense') && <>
      <div className="event-toolbar"><button className="event-secondary"><Filter size={17}/>{t('eventUi.filter')}</button><div>{enhanced&&tab==='income'&&<button className="event-secondary" onClick={()=>onTab('overview')}><ArrowUpRight size={17}/>{t('eventUi.openOverview')}</button>}<button className="event-secondary" onClick={onExport}><Download size={17}/>{t('eventUi.downloadReport')}</button>{!closed&&canAdd(tab)&&<button className="event-primary" onClick={()=>enhanced?setEntryDialog(tab):setFormOpen(v=>!v)}><Plus size={18}/>{t('eventUi.addEntry', { kind: tabLabel(tab) })}</button>}</div></div>
      {summary && <><div className="event-summary-grid">{enhanced&&tab==='expense'&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(t('eventUi.totalIncome'),summary.income,'orange',<Wallet size={19}/>)}{card(t(tab==='income'?'eventUi.incomeByMethod':'eventUi.expenseByMethod'),tab==='income'?summary.income:summary.expense,tab==='income'?'teal':'red',<QrCode size={19}/>)}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&e.amount>paidOf(e)).length)}`,summary.receivable,'amber',<Bell size={19}/>)}{card(t('eventUi.totalExpenses'),summary.expense,'red',<Wallet size={19}/>)}</div><div className="event-method-grid">{methodCard(tab,'upi')}{methodCard(tab,'cash')}</div></>}
      {formOpen && !enhanced && <form key={tab} onSubmit={onAdd} className="event-entry-form">{field('party','party')}{field('phone','phone')}{field('category','note')}{field('total','total')}{field('paid','paidNow')}{modeSelect}<button className="event-primary" disabled={busy}>{t('save')}</button></form>}
      <label className="event-search"><Search size={18}/><input placeholder={t(tab==='income'?'eventUi.searchIncome':'eventUi.searchExpense')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className={`event-table-wrap ${tab==='income'?'income-table':'expense-table'}`}><table><thead><tr>{(tab==='income'?['eventUi.member','eventUi.apartment','eventUi.status','eventUi.receiptNumber','eventUi.amount','eventUi.actions']:['eventUi.expenseReason','eventUi.department','eventUi.status','eventUi.billNumber','eventUi.date','eventUi.recordedBy','eventUi.amount','eventUi.actions']).map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{records.map(e=><tr key={e._id}><td><b>{e.party}</b>{e.phone&&<small>{e.phone}</small>}</td><td>{e.category||'—'}</td><td><span className={`event-status ${status(e)===t('pending')?'due':''}`}>{status(e)}{paidOf(e)>0?` · ${statusMode(e)}`:''}</span></td><td>{e.receiptNo?`#${receiptNumber(e.receiptNo)}`:'—'}</td>{tab==='expense'&&<><td>{date((e as any).entryDate ?? (e as any).createdAt)}</td><td>—</td></>}<td className="event-amount">{money(e.amount)}</td><td><div className="event-row-actions">{e.receiptNo&&<button aria-label={t('receipt')} onClick={()=>onReceipt(e)}><ReceiptText size={17}/></button>}{!closed&&canAdd(tab)&&e.amount>paidOf(e)&&!e.cancelReason&&<button aria-label={t('pay')} onClick={()=>setPayEntry(e)}><Plus size={17}/></button>}{approverAction(e, manager, role, onCancel, closed, tab, t)}<button aria-label={t('eventUi.recordDetails')} onClick={()=>setDetail(e.kind)}><MoreVertical size={17}/></button></div></td></tr>)}</tbody></table>{records.length===0&&<p className="event-empty">{t('empty')}</p>}</div>
      {payEntry&&<div className="event-pay-panel"><button className="event-close" onClick={()=>setPayEntry(undefined)} aria-label={t('eventUi.close')}><X size={18}/></button><b>{payEntry.party} · {t('pending')} {money(payEntry.amount-paidOf(payEntry))}</b><form onSubmit={e=>{onPay(payEntry,e);setPayEntry(undefined);}}><input name="amount" inputMode="decimal" placeholder={t('eventUi.amountPlaceholder')} required/>{modeSelect}<button className="event-primary" disabled={busy}>{t('pay')}</button></form></div>}
    </>}
    {tab === 'ledger' && <>
      <div className="mb-3 flex items-center justify-start print:hidden">
        <label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 shadow-sm">
          <span className="sr-only">{t('myEvents')}</span>
          <select
            aria-label={t('myEvents')}
            className="!w-auto min-w-44 !border-0 !bg-transparent !px-1 !py-1 font-semibold text-ink focus:ring-0"
            value={id ?? ''}
            onChange={e => e.target.value && e.target.value !== id && onSelectEvent?.(e.target.value)}
          >
            {eventOptions.map(ev => <option key={ev._id} value={ev._id}>{ev.name}</option>)}
          </select>
        </label>
      </div>
      {summary && <>{enhanced&&<div className="event-summary-grid event-ledger-total">{card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}</div>}<Ledger entries={entries} summary={summary}/></>}
    </>}
    {tab === 'vendors' && summary && <><div className="event-toolbar"><button className="event-secondary"><Filter size={17}/>{t('eventUi.filter')}</button><div><button className="event-secondary" onClick={onExport}><Download size={17}/>{t('eventUi.downloadReport')}</button>{enhanced&&!closed&&canAdd('expense')&&<button className="event-primary" onClick={()=>setEntryDialog('vendor')}><Plus size={18}/>{t('eventUi.newVendor')}</button>}</div></div><div className="event-vendor-summary">{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(`${t('mode.upi')} ${t('eventUi.payment')}`,paid('expense','upi'),'red',<QrCode size={19}/>)}{card(`${t('mode.cash')} ${t('eventUi.payment')}`,paid('expense','cash'),'red',<Wallet size={19}/>)}</div><Vendors entries={entries} onDocument={e=>setVendorEntry(e)}/></>}
    {tab === 'team' && canInviteMembers && <><div className="event-toolbar"><h2>{t('eventUi.membersAndRoles')}</h2><button className="event-primary" onClick={()=>{setInviteOpen(true);setInviteError('');}}><Users size={17}/>{t('eventUi.inviteMember')}</button></div><div className="event-summary-grid event-member-summary" style={{display:manager?undefined:'none'}}>{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(t('eventUi.totalMembers'),members.length,'teal',<Users size={19}/>)}{card(t('eventUi.admins'),members.filter(m=>m.role==='admin').length,'orange',<Users size={19}/>)}{card(t('eventUi.members'),members.filter(m=>m.role==='viewer').length,'gold',<Users size={19}/>)}{card(t('eventUi.totalIncome'),summary?.income??0,'green',<Wallet size={19}/>)}</div><div className="event-table-wrap team-table" style={{display:manager?undefined:'none'}}><table><thead><tr>{['eventUi.member','role','eventUi.joinedDate','eventUi.totalCollected','status.active','eventUi.actions'].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{members.map(m=>{const name=String(m.userId?.name||'');const collected=entries.filter(e=>e.kind==='income'&&e.party.trim().toLocaleLowerCase()===name.trim().toLocaleLowerCase()).reduce((sum,e)=>sum+paidOf(e),0);return <tr key={m._id}><td><b>{name||'—'}</b><small>{m.userId?.email||''}</small></td><td><span className="event-role-pill">{m.position?t(`eventUi.memberPositions.${m.position}`):t(`role_.${m.role}`)}</span><small>{t('eventUi.accessRole')}: {t(`role_.${m.role}`)}</small></td><td>{date(m.createdAt)}</td><td className="font-semibold text-green-700">{money(collected)}</td><td><span className="event-status">{t('status.active')}</span></td><td><MoreVertical size={18}/></td></tr>})}</tbody></table>{members.length===0&&<p className="event-empty">{t('empty')}</p>}</div></>}
    {detail&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}><section className={`event-detail-modal ${detail}`} role="dialog" aria-modal="true" aria-labelledby="upi-title"><header><span className={`event-detail-icon ${detailMode==='cash'?'cash':''}`}>{detailMode==='upi'?<QrCode size={24}/>:<Wallet size={24}/>}</span><div><h2 id="upi-title">{t(`mode.${detailMode}`)} {titleFor(detail)} — {t('eventUi.details')}</h2><p>{t(detail==='income'?'eventUi.incomeMethodDescription':'eventUi.expenseMethodDescription', { mode:t(`mode.${detailMode}`) })}</p></div><button className="event-icon-button" onClick={()=>setDetail(null)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-detail-total"><span>{t('eventUi.totalEntries', { count: number(detailRows.length) })}</span><b>{money(detailTotal)}</b></div><div className="event-detail-rows">{detailRows.map(({entry,payment,index})=><article key={`${entry._id}-${index}`}><span className="event-initials">{firstLetters(entry.party)}</span><div className="event-detail-copy"><b>{entry.party}{entry.kind==='income'&&entry.category&&<em>{entry.category}</em>}</b><small>{entry.kind==='expense'&&entry.category?`${entry.category} • `:''}{date(payment.date)}{entry.receiptNo?` • #${receiptNumber(entry.receiptNo)}`:''}</small></div><strong>{money(payment.amount)}<small>{t(`mode.${detailMode}`)}</small></strong></article>)}{detailRows.length===0&&<p className="event-empty">{t('empty')}</p>}</div><footer><button className="event-secondary" onClick={()=>setDetail(null)}><ArrowLeft size={17}/>{t('back')}</button></footer></section></div>}
    {inviteOpen&&<div className="event-modal-backdrop invite-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setInviteOpen(false);}}><section className="event-invite-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title"><header><span className="event-invite-icon"><Users size={23}/></span><div><h2 id="invite-title">{t('eventUi.inviteTitle')}</h2><p>{t('eventUi.inviteDescription')}</p></div><button className="event-icon-button" onClick={()=>setInviteOpen(false)} aria-label={t('eventUi.close')}><X size={22}/></button></header><form onSubmit={inviteSubmit}><div className="event-invite-body"><div className="event-invite-fields"><label>{t('eventUi.memberName')}<input name="name" placeholder={t('eventUi.memberNamePlaceholder')}/></label><label>{t('eventUi.emailOrPhone')}<input name="email" type="email" required placeholder={t('eventUi.registeredEmailPlaceholder')}/></label></div><h3>{t('eventUi.chooseRole')}</h3><div className="event-role-options">{[['admin','eventUi.adminRoleTitle','eventUi.adminRoleDescription'],['treasurer','eventUi.treasurerRoleTitle','eventUi.treasurerRoleDescription'],['viewer','eventUi.viewerRoleTitle','eventUi.viewerRoleDescription']].map(([value,labelKey,descriptionKey])=><button type="button" key={value} className={`event-role-option ${inviteRole===value?'selected':''}`} onClick={()=>setInviteRole(value)}><span className="event-role-symbol"><Users size={19}/></span><span><b>{t(labelKey)}</b><small>{t(descriptionKey)}</small></span><i>{inviteRole===value?'●':'○'}</i></button>)}</div><label className="event-position-picker">{t('eventUi.choosePosition')}<select size={7} value={invitePosition} onChange={e=>{const position=e.target.value;setInvitePosition(position);setInviteRole(position==='admin'?'admin':position==='treasurer'?'treasurer':'viewer');}}>{['admin','treasurer','president','vice_president','secretary','joint_secretary','member'].map(position=><option key={position} value={position}>{t(`eventUi.memberPositions.${position}`)}</option>)}</select></label>{manager&&<label className="event-grant-invite"><input type="checkbox" checked={grantInvitePermission} onChange={e=>setGrantInvitePermission(e.target.checked)}/><span>{t("eventUi.grantInvitePermission")}</span></label>}<div className="event-share-link"><h3><Link2 size={17}/> {t('eventUi.inviteLink')}</h3><p>{t('eventUi.shareEventLink')}</p><div><input readOnly aria-label={t('eventUi.inviteLink')} value={inviteLink} onFocus={e=>e.currentTarget.select()}/><button type="button" className="event-secondary" onClick={copyLink}><Copy size={16}/>{copied?t('eventUi.copied'):t('eventUi.copy')}</button><a className="event-whatsapp" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${event.name}: ${inviteLink}`)}`}><Send size={16}/>WhatsApp</a></div></div>{inviteError&&<p role="alert" className="event-error">{inviteError}</p>}</div><footer><button type="button" className="event-secondary" onClick={()=>setInviteOpen(false)}>{t('cancel')}</button><button className="event-primary" disabled={busy}><Send size={17}/>{t('eventUi.sendInvite')}</button></footer></form></section></div>}
    {vendorEntry&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setVendorEntry(undefined);}}><section className="event-detail-modal event-document-modal" role="dialog" aria-modal="true"><header><span className="event-detail-icon"><FileText size={23}/></span><div><h2>{vendorEntry.party}</h2><p>{vendorEntry.category||t('eventUi.expenseEntry')}</p></div><button className="event-icon-button" onClick={()=>setVendorEntry(undefined)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-doc-content"><p>{t('eventUi.recordedAmount')} <b>{money(vendorEntry.amount)}</b></p>{vendorEntry.payments.map((p,i)=><p key={i}>{date(p.date)} · {t(`mode.${p.mode}`)} · {money(p.amount)}</p>)}</div><footer><button className="event-secondary" onClick={()=>onReceipt(vendorEntry)}><ReceiptText size={16}/>{t('eventUi.printReceipt')}</button><button className="event-secondary" onClick={()=>setVendorEntry(undefined)}>{t('eventUi.close')}</button></footer></section></div>}
    {enhanced&&entryDialog&&<EventEntryDialog kind={entryDialog} event={event} busy={busy} onClose={()=>setEntryDialog(null)} onSubmit={e=>{onAdd(e);setEntryDialog(null);}}/>}
    {enhanced&&receiptDesignerOpen&&<ReceiptDesigner event={event} entries={entries} onClose={()=>setReceiptDesignerOpen(false)}/>}
  </div>;
}

function approverAction(e: Entry, manager: boolean, role: string, onCancel: (entry: Entry) => void, closed: boolean, tab: string, t: (key: string) => string) {
  if (!manager && role !== 'treasurer') return null;
  if (closed || e.cancelReason) return null;
  return <button aria-label={t('void')} onClick={()=>onCancel(e)}><X size={16}/></button>;
}
