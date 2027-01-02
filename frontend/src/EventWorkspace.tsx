import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, Bell, CalendarDays, ChevronLeft, ChevronRight, Copy, Download, FileText, Filter, ImagePlus, Link2, MoreVertical, Pencil, Plus, QrCode, Scale, Search, Send, ShieldCheck, Trash2, Users, Wallet, Wrench, X, ReceiptText } from 'lucide-react';
import { Entry, Overview, Ledger, paidOf, useMoney, Vendors } from './Money';
import { api } from './api';
import EventEntryDialog from './EventEntryDialog';
import ReceiptDesigner from './ReceiptDesigner';
import './event-page.css';

type Summary = Record<string, number> | null;
type Props = {
  id?: string; event: any; events?: { _id: string; name: string; category?: string; scope?: string; myRole?: string; canInviteMembers?: boolean }[]; onSelectEvent?: (eventId: string) => void;
  enhanced: boolean; entries: Entry[]; summary: Summary; members: any[]; role: string;
  tab: string; onTab: (tab: string) => void; error: string; busy: boolean;
  onExport: () => void; onAdd: (e: FormEvent<HTMLFormElement>) => Promise<boolean>;
  onPay: (entry: Entry, e: FormEvent<HTMLFormElement>) => void;
  onCancel: (entry: Entry) => void; onUpdateEntry: (entry: Entry, e: FormEvent<HTMLFormElement>) => Promise<boolean>; onDeleteEntry: (entry: Entry, reason: string) => Promise<void>;
  onInvite: (email: string, role: string, positions: string[], permissions: string[]) => Promise<void>;
  onUpdateMember: (memberId: string, permissions: string[], positions: string[]) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onReceipt: (entry: Entry) => void; onClose: () => void;
  onSaveReceiptSettings: (settings: import('./ReceiptPaper').ReceiptSettings) => Promise<void>;
};
const modes = ['cash', 'upi', 'bank', 'cheque'];
const permissionChoices = ['finance:view', 'income:add', 'expense:add', 'expense:approve', 'receipt:generate', 'report:view', 'event:edit', 'event:close'];
const defaultPermissions: Record<string, string[]> = { admin: [...permissionChoices], treasurer: ['finance:view', 'income:add', 'expense:add', 'expense:approve', 'receipt:generate', 'report:view'], accountant: ['finance:view', 'income:add', 'expense:add', 'receipt:generate', 'report:view'], collector: ['income:add', 'receipt:generate'], organiser: ['finance:view'], volunteer: [], viewer: [] };
const roleForPositions = (positions: string[]) => positions.some(position => position === 'admin' || position === 'president') ? 'admin' : positions.includes('treasurer') ? 'treasurer' : 'viewer';
const firstLetters = (name: string) => name.split(/\s+/).map(x => x[0]).slice(0, 2).join('');
type RecordFilter = 'all' | 'pending' | 'completed' | 'deleted';

function readDeletedMeta(eventId: string | undefined, entryId: string): { deletedAt?: string; deletedBy?: string } {
  if (!eventId) return {};
  try {
    const raw = localStorage.getItem(`eventkhata:deleted-meta:${eventId}:${entryId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function EventWorkspace({ id, event, events = [], onSelectEvent, enhanced, entries, summary, members, role, tab, onTab, error, busy, onExport, onAdd, onPay, onCancel, onUpdateEntry, onDeleteEntry, onInvite, onUpdateMember, onRemoveMember, onReceipt, onClose, onSaveReceiptSettings }: Props) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const manager = ['owner', 'admin'].includes(role);
  const hasPermission = (permission: string) => manager || (event.permissions ?? []).includes(permission);
  const deadlinePassed = !!event.managementDeadlinePassed;
  const isAdmin = !!event.isAdmin || role === 'owner';
  const canManageMembers = manager && !deadlinePassed;
  const canInviteMembers = canManageMembers;
  const canCustomizeReceipt = hasPermission('event:edit');
  const closed = ['completed', 'archived'].includes(event.status);
  const [detail, setDetail] = useState<'income' | 'expense' | null>(null);
  const [detailMode, setDetailMode] = useState<'upi' | 'cash'>('upi');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<any>();
  const [expenseDocuments, setExpenseDocuments] = useState<Entry>();
  const [expenseImageIndex, setExpenseImageIndex] = useState(0);
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);
  const [editingPositions, setEditingPositions] = useState<string[]>([]);
  const [invitePositions, setInvitePositions] = useState<string[]>(['treasurer']);
  const [invitePermissions, setInvitePermissions] = useState<string[]>(defaultPermissions.treasurer);
  const [inviteError, setInviteError] = useState('');
  const [copied, setCopied] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [entryDialog, setEntryDialog] = useState<'income' | 'expense' | 'vendor' | null>(null);
  const [editingEntry, setEditingEntry] = useState<Entry>();
  const [receiptDesignerOpen, setReceiptDesignerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recordFilter, setRecordFilter] = useState<RecordFilter>('all');
  const [payEntry, setPayEntry] = useState<Entry>();
  const [vendorEntry, setVendorEntry] = useState<Entry>();
  const canAdd = (kind: string) => hasPermission(`${kind}:add`);
  const number = (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`).format(n);
  const receiptNumber = (n: number) => number(n).padStart(4, number(0));
  const date = (d?: string) => d ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(d)) : '—';
  const dateTime = (d?: string) => d ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : '—';
  const deletedByLabel = (entry: Entry) => {
    if (typeof entry.cancelledBy === 'string' && entry.cancelledBy.trim()) return entry.cancelledBy;
    if (entry.cancelledBy && typeof entry.cancelledBy === 'object') return entry.cancelledBy.name || entry.cancelledBy.email || '—';
    return readDeletedMeta(id, entry._id).deletedBy || '—';
  };
  const deletedAtLabel = (entry: Entry) => dateTime(entry.cancelledAt || readDeletedMeta(id, entry._id).deletedAt || entry.updatedAt);
  const paid = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).reduce((n, p) => n + p.amount, 0);
  const count = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).length;
  const detailRows = useMemo(() => detail ? entries.filter(e => e.kind === detail && !e.cancelReason).flatMap(e => e.payments.map((payment, index) => ({ entry: e, payment, index }))).filter(x => x.payment.mode === detailMode) : [], [detail, detailMode, entries]);
  const detailTotal = detailRows.reduce((n, x) => n + x.payment.amount, 0);
  useEffect(() => {
    if (!detail && !inviteOpen && !vendorEntry && !entryDialog && !receiptDesignerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDetail(null); setInviteOpen(false); setVendorEntry(undefined); setEntryDialog(null); setEditingEntry(undefined); setReceiptDesignerOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, inviteOpen, vendorEntry, entryDialog, receiptDesignerOpen]);
  useEffect(() => {
    if (tab === 'team' && (!canInviteMembers || !enhanced || event.scope === 'personal')) onTab(enhanced ? 'overview' : 'income');
  }, [tab, canInviteMembers, enhanced, event.scope, onTab]);
  const tabs = [...(enhanced ? ['overview'] : []), ...(hasPermission('income:add') || hasPermission('finance:view') || hasPermission('receipt:generate') ? ['income'] : []), ...(summary ? ['expense', 'vendors'] : hasPermission('expense:add') || hasPermission('expense:approve') ? ['expense'] : []), ...(enhanced && canInviteMembers && event.scope !== 'personal' ? ['team'] : [])];
  const tabLabel = (x: string) => t(`eventUi.tabs.${x}`);
  const titleFor = (kind: Entry['kind']) => t(kind);
  const status = (e: Entry) => e.cancelReason ? t('eventUi.cancelledEntry') : e.amount === paidOf(e) ? t('eventUi.paidInFull') : paidOf(e) ? t('eventUi.partiallyPaid') : t('pending');
  const statusMode = (e: Entry) => { const p = [...e.payments].reverse().find(x => x.mode); return p ? t(`mode.${p.mode}`) : ''; };
  const field = (name: string, label: string) => <label>{t(label)}<input name={name} /></label>;
  const modeSelect = <label><span className="sr-only">{t('eventUi.paymentMethod')}</span><select name="mode" aria-label={t('eventUi.paymentMethod')}>{modes.map(m => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}</select></label>;
  const inviteLink = `${window.location.origin}/events/${id}?tab=team`;
  const copyLink = async () => { try { await navigator.clipboard.writeText(inviteLink); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setInviteError(t('eventUi.copyFailed')); } };
  const inviteSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget; const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (!f.email.trim()) { setInviteError(t('errors.email')); return; }
    setInviteError('');
    try { await onInvite(f.email, roleForPositions(invitePositions), invitePositions, invitePermissions); setInviteOpen(false); form.reset(); setInvitePositions(['treasurer']); setInvitePermissions(defaultPermissions.treasurer); }
    catch (err: any) { setInviteError(t(`errors.${err?.code ?? 'UNKNOWN'}`, t('errors.UNKNOWN'))); }
  };
  const card = (label: string, value: number, tone: string, icon: ReactNode, format: 'money' | 'number' = 'money') => <article className={`event-summary-card ${tone}`}><div><span>{label}</span><i>{icon}</i></div><strong>{format === 'money' ? money(value) : number(value)}</strong></article>;
  const methodCard = (kind: Entry['kind'], mode: 'upi' | 'cash') => <button className={`event-method-card ${kind} ${enhanced?'':'read-only'}`} key={`${kind}-${mode}`} onClick={() => { if (enhanced) { setDetail(kind); setDetailMode(mode); } }} aria-disabled={!enhanced}><span className={`event-method-icon ${mode}`}>{mode === 'upi' ? <QrCode size={21}/> : <Wallet size={21}/>}</span><span><small>{t(`mode.${mode}`)} {titleFor(kind)}</small><b>{money(paid(kind, mode))}</b></span>{mode === 'upi' && <small className="event-count">{t('eventUi.entryCount', { count: number(count(kind, mode)) })}</small>}</button>;
  const totalIncludingPending = (summary?.income ?? 0) + (summary?.receivable ?? 0);
  const eventOptions = useMemo(() => {
    const available = tab === 'team'
      ? events.filter(ev => ev.scope !== 'personal' && ev.category !== 'birthday' && (ev.myRole === 'owner' || ev.myRole === 'admin' || ev.canInviteMembers))
      : events;
    if (!id) return available;
    return available.some(ev => ev._id === id) ? available : [{ _id: id, name: event.name, category: event.category, scope: event.scope, myRole: role, canInviteMembers }, ...available];
  }, [events, id, event.name, event.category, event.scope, role, canInviteMembers, tab]);
  const eventPicker = <div className="mb-3 flex items-center justify-start print:hidden"><label className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-600 shadow-sm"><span className="sr-only">{t('myEvents')}</span><select aria-label={t('myEvents')} className="!w-auto min-w-44 !border-0 !bg-transparent !px-1 !py-1 font-semibold text-ink focus:ring-0" value={id ?? ''} onChange={e => e.target.value && e.target.value !== id && onSelectEvent?.(e.target.value)}>{eventOptions.map(ev => <option key={ev._id} value={ev._id}>{ev.name}</option>)}</select></label></div>;
  const expenseImages = expenseDocuments ? [
    ...(expenseDocuments.receiptImageDataUrl ? [{ label: t('eventUi.receiptPhoto'), src: expenseDocuments.receiptImageDataUrl }] : []),
    ...(expenseDocuments.purchaseImageDataUrl ? [{ label: t('eventUi.purchasePhoto'), src: expenseDocuments.purchaseImageDataUrl }] : []),
  ] : [];
  const activeExpenseImage = expenseImages[expenseImageIndex];
  const kindEntries = entries.filter(e => e.kind === (tab === 'income' ? 'income' : 'expense'));
  const filterCounts: Record<RecordFilter, number> = {
    all: kindEntries.filter(e => !e.cancelReason).length,
    pending: kindEntries.filter(e => !e.cancelReason && e.amount > paidOf(e)).length,
    completed: kindEntries.filter(e => !e.cancelReason && e.amount <= paidOf(e)).length,
    deleted: kindEntries.filter(e => Boolean(e.cancelReason)).length,
  };
  const records = kindEntries.filter(e => {
    const isDeleted = Boolean(e.cancelReason);
    if (recordFilter === 'deleted' ? !isDeleted : isDeleted) return false;
    if (recordFilter === 'pending' && e.amount <= paidOf(e)) return false;
    if (recordFilter === 'completed' && e.amount > paidOf(e)) return false;
    return `${e.party} ${e.category ?? ''} ${e.receiptNo ?? ''} ${e.cancelReason ?? ''}`.toLowerCase().includes(query.toLowerCase());
  });
  const handleDeleteClick = async (e: Entry) => {
    if (e.canEdit) {
      if (!window.confirm(t('eventUi.deleteEntryConfirm'))) return;
      const reason = window.prompt(t('eventUi.deleteEntryReason'), t('eventUi.entryRemoved'));
      if (reason && reason.trim().length >= 3) await onDeleteEntry(e, reason.trim());
    } else {
      onCancel(e);
    }
  };
  return <div className="event-workspace">
    {tab !== 'ledger' && <section className="event-heading-card"><div className="event-heading-main"><Link to="/my-events" className="event-back" aria-label={t('back')}><ArrowLeft size={20}/></Link><span className="event-emblem"><CalendarDays size={30}/></span><div className="event-heading-copy"><div><span className="event-org">{event.venue || event.name}</span><span className="event-live">{t(`status.${event.status}`)}</span></div><h1>{event.name}</h1><p>{event.startDate && date(event.startDate)}{event.endDate && ` – ${date(event.endDate)}`}{event.startDate && ' • '}{event.scope === 'personal' ? t('personal') : t('community')}{event.target ? ` • ${t('target')}: ${money(event.target)}` : ''}{event.scope !== 'personal' && ` • ${t('eventUi.memberCount', { count: number(event.memberCount ?? members.length + 1) })}`}</p></div><button className="event-receipt-designer" onClick={() => enhanced ? setReceiptDesignerOpen(true) : window.print()}><Wrench size={17}/>{t('eventUi.receiptDesigner')}</button></div><nav className="event-tabs" aria-label={t('eventUi.eventRecords')}>{tabs.map(x => <button key={x} className={tab === x ? 'active' : ''} aria-current={tab === x ? 'page' : undefined} onClick={() => { setFormOpen(false); setQuery(''); setRecordFilter('all'); onTab(x); }}>{tabLabel(x)}</button>)}</nav></section>}
    {error && <p role="alert" className="event-error">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
    {tab === 'overview' && <>
      {summary && <><div className="event-summary-grid">{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(t('eventUi.totalIncome'),summary.income,'orange',<Wallet size={19}/>)}{card(t('eventUi.incomeEntries'),entries.filter(e=>e.kind==='income'&&!e.cancelReason).length,'gold',<ReceiptText size={19}/>, 'number')}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&!e.cancelReason&&e.amount>paidOf(e)).length)}`,summary.receivable,'amber',<Bell size={19}/>)}{card(t('eventUi.totalExpenses'),summary.expense,'red',<Wallet size={19}/>)}{card(t('eventUi.remainingBalance'),summary.balance,'green',<Scale size={19}/>)}</div><div className="event-method-grid">{methodCard('income','upi')}{methodCard('income','cash')}{methodCard('expense','upi')}{methodCard('expense','cash')}</div></>}
      <Overview entries={entries} summary={summary ?? { income: 0, expense: 0, balance: 0, receivable: 0, payable: 0, opening: 0 }} target={event.target}/><div className="event-toolbar">{hasPermission('report:view')&&<button className="event-secondary" onClick={onExport}><Download size={17}/>{t('export')}</button>}{hasPermission('event:close')&&!closed&&<button className="event-danger" onClick={onClose}>{t('close')}</button>}</div>
    </>}
    {(tab === 'income' || tab === 'expense') && <>
      <div className="event-toolbar justify-end"><div className="ml-auto flex gap-2">{enhanced&&tab==='income'&&<button className="event-secondary" onClick={()=>onTab('overview')}><ArrowUpRight size={17}/>{t('eventUi.openOverview')}</button>}{hasPermission('report:view')&&<button className="event-secondary" onClick={onExport}><Download size={17}/>{t('eventUi.downloadReport')}</button>}{!closed&&canAdd(tab)&&<button className="event-primary" onClick={()=>{setEditingEntry(undefined);if(enhanced||tab==='expense')setEntryDialog(tab);else setFormOpen(v=>!v);}}><Plus size={18}/>{t('eventUi.addEntry', { kind: tabLabel(tab) })}</button>}</div></div>
      {summary && <><div className="event-summary-grid">{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(t('eventUi.totalIncome'),summary.income,'orange',<Wallet size={19}/>)}{card(t(tab==='income'?'eventUi.incomeByMethod':'eventUi.expenseByMethod'),tab==='income'?summary.income:summary.expense,tab==='income'?'teal':'red',<QrCode size={19}/>)}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&!e.cancelReason&&e.amount>paidOf(e)).length)}`,summary.receivable,'amber',<Bell size={19}/>)}{card(t('eventUi.totalExpenses'),summary.expense,'red',<Wallet size={19}/>)}{card(t('eventUi.remainingBalance'),summary.balance,'green',<Scale size={19}/>)}</div><div className="event-method-grid">{methodCard(tab,'upi')}{methodCard(tab,'cash')}</div></>}
      {formOpen && !enhanced && <form key={tab} onSubmit={onAdd} className="event-entry-form">{field('party','party')}{field('phone','phone')}{field('category','note')}{field('total','total')}{field('paid','paidNow')}{modeSelect}<button className="event-primary" disabled={busy}>{t('save')}</button></form>}
      <div className="my-3 flex flex-wrap items-center gap-2.5">
        <label className="event-search !my-0 min-w-[200px] flex-1"><Search size={18}/><input placeholder={t(tab==='income'?'eventUi.searchIncome':'eventUi.searchExpense')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <label className="flex min-h-12 shrink-0 items-center gap-2 rounded-[10px] border border-slate-200 bg-white px-3 text-slate-600 shadow-sm">
          <Filter size={17} className="shrink-0 text-slate-500" />
          <span className="sr-only">{t('eventUi.filter')}</span>
          <select
            aria-label={t('eventUi.filter')}
            value={recordFilter}
            onChange={e => setRecordFilter(e.target.value as RecordFilter)}
            className="!w-auto min-w-36 !border-0 !bg-transparent !px-0 !py-1 text-sm font-semibold text-ink focus:outline-none focus:ring-0"
          >
            <option value="all">{t('eventUi.filterAll')} ({number(filterCounts.all)})</option>
            <option value="pending">{t('eventUi.filterPending')} ({number(filterCounts.pending)})</option>
            <option value="completed">{t('eventUi.filterCompleted')} ({number(filterCounts.completed)})</option>
            <option value="deleted">{t('eventUi.filterDeleted')} ({number(filterCounts.deleted)})</option>
          </select>
        </label>
      </div>
      {recordFilter === 'deleted' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="bg-red-50 text-xs font-semibold text-red-900">
              <tr>
                <th className="px-4 py-3">{t(tab === 'income' ? 'eventUi.member' : 'eventUi.expenseReason')}</th>
                <th className="px-3 py-3">{t(tab === 'income' ? 'eventUi.receiptNumber' : 'eventUi.billNumber')}</th>
                <th className="px-3 py-3">{t('eventUi.amount')}</th>
                <th className="px-3 py-3">{t('eventUi.deletedOn')}</th>
                <th className="px-3 py-3">{t('eventUi.deletedBy')}</th>
                <th className="px-4 py-3">{t('eventUi.deleteReason')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map(e => (
                <tr key={e._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <b className="block text-slate-700 line-through">{e.party}</b>
                    {e.category && <small className="text-slate-500">{e.category}</small>}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-500">{e.receiptNo ? `#${receiptNumber(e.receiptNo)}` : '—'}</td>
                  <td className="px-3 py-3 font-semibold text-slate-500 line-through whitespace-nowrap tabular-nums">{money(e.amount)}</td>
                  <td className="px-3 py-3 text-xs text-slate-600 whitespace-nowrap">{deletedAtLabel(e)}</td>
                  <td className="px-3 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">{deletedByLabel(e)}</td>
                  <td className="px-4 py-3 text-xs text-red-700">{e.cancelReason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {records.length === 0 && <p className="p-6 text-center text-sm text-slate-500">{t('eventUi.noDeletedRecords')}</p>}
        </div>
      ) : (
        <div className={`event-table-wrap ${tab==='income'?'income-table':'expense-table'}`}><table><thead><tr>{(tab==='income'?['eventUi.member','eventUi.apartment','eventUi.status','eventUi.receiptNumber','eventUi.amount','eventUi.actions']:['eventUi.expenseReason','eventUi.department','eventUi.status','eventUi.billNumber','eventUi.date','eventUi.recordedBy','eventUi.amount','eventUi.actions']).map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{records.map(e=><tr key={e._id}><td><b>{e.party}</b>{e.phone&&<small>{e.phone}</small>}</td><td>{e.category||'—'}</td><td><span className={`event-status ${status(e)===t('pending')?'due':''}`}>{status(e)}{paidOf(e)>0?` · ${statusMode(e)}`:''}</span></td><td>{e.receiptNo?`#${receiptNumber(e.receiptNo)}`:'—'}</td>{tab==='expense'&&<><td>{date((e as any).entryDate ?? (e as any).createdAt)}</td><td>—</td></>}<td className="event-amount">{money(e.amount)}</td><td><div className="event-row-actions">{e.receiptNo&&hasPermission('receipt:generate')&&<button aria-label={t('receipt')} onClick={()=>onReceipt(e)}><ReceiptText size={17}/></button>}{!closed&&canAdd(tab)&&e.amount>paidOf(e)&&!e.cancelReason&&<button aria-label={t('pay')} onClick={()=>setPayEntry(e)}><Plus size={17}/></button>}{!closed&&e.canEdit&&!e.cancelReason&&<button aria-label={t('eventUi.editEntry')} onClick={()=>{setEditingEntry(e);setEntryDialog(e.kind);}}><Pencil size={16}/></button>}{!closed&&!e.cancelReason&&(e.canEdit||hasPermission('expense:approve'))&&<button aria-label={t('eventUi.deleteEntry')} title={t('eventUi.deleteEntry')} onClick={()=>void handleDeleteClick(e)}><Trash2 size={16}/></button>}{tab==='expense'&&(e.receiptImageDataUrl||e.purchaseImageDataUrl)&&<button aria-label={t('eventUi.viewExpenseAttachments')} onClick={()=>{setExpenseDocuments(e);setExpenseImageIndex(0);}}><ImagePlus size={17}/></button>}<button aria-label={t('eventUi.recordDetails')} onClick={()=>setDetail(e.kind)}><MoreVertical size={17}/></button></div></td></tr>)}</tbody></table>{records.length===0&&<p className="event-empty">{t('empty')}</p>}</div>
      )}
      {payEntry&&<div className="event-pay-panel"><button className="event-close" onClick={()=>setPayEntry(undefined)} aria-label={t('eventUi.close')}><X size={18}/></button><b>{payEntry.party} · {t('pending')} {money(payEntry.amount-paidOf(payEntry))}</b><form onSubmit={e=>{onPay(payEntry,e);setPayEntry(undefined);}}><input name="amount" inputMode="decimal" placeholder={t('eventUi.amountPlaceholder')} required/>{modeSelect}<button className="event-primary" disabled={busy}>{t('pay')}</button></form></div>}
    </>}
    {tab === 'ledger' && <>
      {eventPicker}
      {summary && <>{enhanced&&<div className="event-summary-grid event-ledger-total">{card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}</div>}<Ledger entries={entries} summary={summary}/></>}
    </>}
    {tab === 'vendors' && summary && <><div className="event-toolbar"><button className="event-secondary"><Filter size={17}/>{t('eventUi.filter')}</button><div>{hasPermission('report:view')&&<button className="event-secondary" onClick={onExport}><Download size={17}/>{t('eventUi.downloadReport')}</button>}{enhanced&&!closed&&canAdd('expense')&&<button className="event-primary" onClick={()=>setEntryDialog('vendor')}><Plus size={18}/>{t('eventUi.newVendor')}</button>}</div></div><div className="event-vendor-summary">{enhanced&&card(t('eventUi.totalIncludingPending'),totalIncludingPending,'teal',<Wallet size={19}/>)}{card(`${t('mode.upi')} ${t('eventUi.payment')}`,paid('expense','upi'),'red',<QrCode size={19}/>)}{card(`${t('mode.cash')} ${t('eventUi.payment')}`,paid('expense','cash'),'red',<Wallet size={19}/>)}</div><Vendors entries={entries} onDocument={e=>setVendorEntry(e)}/></>}
    {tab === 'team' && canInviteMembers && <>{eventPicker}<div className="event-toolbar"><h2>{t('eventUi.membersAndRoles')}</h2><button className="event-primary" onClick={()=>{setInviteOpen(true);setInviteError('');}}><Users size={17}/>{t('eventUi.inviteMember')}</button></div><div className="event-summary-grid event-member-summary" style={{display:canManageMembers?undefined:'none'}}>{card(t('eventUi.totalMembers'),members.length+1,'teal',<Users size={19}/>,'number')}{card(t('eventUi.admins'),1+members.filter(m=>m.role==='admin'||(m.positions?.length?m.positions:[m.position]).some((position: string)=>position==='admin'||position==='president')).length,'orange',<Users size={19}/>,'number')} </div><div className="event-table-wrap team-table" style={{display:canManageMembers?undefined:'none'}}><table><thead><tr>{['eventUi.member','role','eventUi.joinedDate','eventUi.totalCollected','status.active','eventUi.actions'].map(x=><th key={x}>{t(x)}</th>)}</tr></thead><tbody>{members.map(m=>{const name=String(m.userId?.name||'');const collected=entries.filter(e=>e.kind==='income'&&e.party.trim().toLocaleLowerCase()===name.trim().toLocaleLowerCase()).reduce((sum,e)=>sum+paidOf(e),0);return <tr key={m._id}><td><b>{name||'—'}</b><small>{m.userId?.email||''}</small></td><td><span className="event-role-pill">{(m.positions?.length?m.positions:m.position?[m.position]:[]).map((position: string)=>t(`eventUi.memberPositions.${position}`)).join(', ')||t(`role_.${m.role}`)}</span><small>{t('eventUi.accessRole')}: {t(`role_.${m.role}`)}</small></td><td>{date(m.createdAt)}</td><td className="font-semibold text-green-700">{money(collected)}</td><td><span className="event-status">{t('status.active')}</span></td><td>{(()=>{const positions=m.positions?.length?m.positions:m.position?[m.position]:[];const isManagerTarget=m.role==='admin'||positions.some((position: string)=>position==='admin'||position==='president');if(isManagerTarget&&!isAdmin)return <span className="event-role-pill">{t('eventUi.fullAccess')}</span>;return <div className="event-row-actions"><button className="event-row-action" aria-label={t('eventUi.editPermissions')} onClick={()=>{setInviteError('');setEditingMember(m);setEditingPermissions(m.effectivePermissions ?? []);setEditingPositions(positions);}}><ShieldCheck size={18}/></button>{(!isManagerTarget||isAdmin)&&<button className="event-row-action" aria-label={t('eventUi.removeMember')} onClick={()=>{if(window.confirm(t('eventUi.removeMemberConfirm')))void onRemoveMember(m._id).catch((e:any)=>setInviteError(e.code||'UNKNOWN'));}}><Trash2 size={18}/></button>}</div>;})()}</td></tr>})}</tbody></table>{members.length===0&&<p className="event-empty">{t('empty')}</p>}</div></>}
    {detail&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}><section className={`event-detail-modal ${detail}`} role="dialog" aria-modal="true" aria-labelledby="upi-title"><header><span className={`event-detail-icon ${detailMode==='cash'?'cash':''}`}>{detailMode==='upi'?<QrCode size={24}/>:<Wallet size={24}/>}</span><div><h2 id="upi-title">{t(`mode.${detailMode}`)} {titleFor(detail)} — {t('eventUi.details')}</h2><p>{t(detail==='income'?'eventUi.incomeMethodDescription':'eventUi.expenseMethodDescription', { mode:t(`mode.${detailMode}`) })}</p></div><button className="event-icon-button" onClick={()=>setDetail(null)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-detail-total"><span>{t('eventUi.totalEntries', { count: number(detailRows.length) })}</span><b>{money(detailTotal)}</b></div><div className="event-detail-rows">{detailRows.map(({entry,payment,index})=><article key={`${entry._id}-${index}`}><span className="event-initials">{firstLetters(entry.party)}</span><div className="event-detail-copy"><b>{entry.party}{entry.kind==='income'&&entry.category&&<em>{entry.category}</em>}</b><small>{entry.kind==='expense'&&entry.category?`${entry.category} • `:''}{date(payment.date)}{entry.receiptNo?` • #${receiptNumber(entry.receiptNo)}`:''}</small></div><strong>{money(payment.amount)}<small>{t(`mode.${detailMode}`)}</small></strong></article>)}{detailRows.length===0&&<p className="event-empty">{t('empty')}</p>}</div><footer><button className="event-secondary" onClick={()=>setDetail(null)}><ArrowLeft size={17}/>{t('back')}</button></footer></section></div>}
    {expenseDocuments&&activeExpenseImage&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setExpenseDocuments(undefined);}}><section className="event-detail-modal event-document-modal" role="dialog" aria-modal="true" aria-labelledby="expense-documents-title"><header><span className="event-detail-icon"><ImagePlus size={23}/></span><div><h2 id="expense-documents-title">{t('eventUi.expenseAttachments')}</h2><p>{expenseDocuments.party} · {money(expenseDocuments.amount)}</p></div><button className="event-icon-button" onClick={()=>setExpenseDocuments(undefined)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-doc-content"><figure><figcaption>{activeExpenseImage.label}</figcaption><img src={activeExpenseImage.src} alt={activeExpenseImage.label}/></figure>{expenseImages.length>1&&<nav className="event-attachment-nav" aria-label={t('eventUi.expenseAttachments')}><button type="button" className="event-secondary" aria-label={t('eventUi.previousImage')} onClick={()=>setExpenseImageIndex(index=>(index+expenseImages.length-1)%expenseImages.length)}><ChevronLeft size={18}/>{t('eventUi.previousImage')}</button><span>{expenseImageIndex+1} / {expenseImages.length}</span><button type="button" className="event-secondary" aria-label={t('eventUi.nextImage')} onClick={()=>setExpenseImageIndex(index=>(index+1)%expenseImages.length)}>{t('eventUi.nextImage')}<ChevronRight size={18}/></button></nav>}</div><footer><button className="event-secondary" onClick={()=>setExpenseDocuments(undefined)}>{t('eventUi.close')}</button></footer></section></div>}{editingMember&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setEditingMember(undefined);}}><section className="event-detail-modal event-permission-modal" role="dialog" aria-modal="true" aria-labelledby="permissions-title"><header><span className="event-invite-icon"><ShieldCheck size={23}/></span><div><h2 id="permissions-title">{t('eventUi.permissionsTitle')}</h2><p>{editingMember.userId?.name || editingMember.userId?.email}</p></div><button className="event-icon-button" onClick={()=>setEditingMember(undefined)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-permission-body"><p>{t('eventUi.permissionsDescription')}</p><h3>{t('eventUi.choosePosition')}</h3><div className="event-permission-list">{['admin','treasurer','president','vice_president','secretary','joint_secretary','member'].map((position: string)=><label key={position}><input type="checkbox" disabled={!isAdmin&&(position==='admin'||position==='president')} checked={editingPositions.includes(position)} onChange={e=>setEditingPositions(current=>e.target.checked?[...current,position]:current.filter(item=>item!==position))}/><span>{t(`eventUi.memberPositions.${position}`)}</span></label>)}</div><div className="event-permission-actions"><button type="button" className="event-secondary" onClick={()=>setEditingPermissions([...permissionChoices])}>{t('eventUi.selectAllPermissions')}</button><button type="button" className="event-secondary" onClick={()=>setEditingPermissions([])}>{t('eventUi.clearPermissions')}</button></div><div className="event-permission-list">{permissionChoices.map(permission=><label key={permission}><input type="checkbox" checked={editingPermissions.includes(permission)} onChange={e=>setEditingPermissions(current=>e.target.checked?[...current,permission]:current.filter(item=>item!==permission))}/><span>{t(`eventUi.permissionLabels.${permission.replace(':','_')}`)}</span></label>)}</div>{inviteError&&<p role="alert" className="event-error">{inviteError}</p>}</div><footer><button type="button" className="event-secondary" onClick={()=>setEditingMember(undefined)}>{t('cancel')}</button><button type="button" className="event-primary" disabled={busy} onClick={async()=>{try{await onUpdateMember(editingMember._id,editingPermissions,editingPositions);setEditingMember(undefined);}catch(e:any){setInviteError(e.code||'UNKNOWN');}}}>{t('eventUi.savePermissions')}</button></footer></section></div>}
    {inviteOpen&&<div className="event-modal-backdrop invite-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setInviteOpen(false);}}>
      <section className="event-invite-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title">
        <header><span className="event-invite-icon"><Users size={23}/></span><div><h2 id="invite-title">{t('eventUi.inviteTitle')}</h2><p>{t('eventUi.inviteDescription')}</p></div><button className="event-icon-button" onClick={()=>setInviteOpen(false)} aria-label={t('eventUi.close')}><X size={22}/></button></header>
        <form onSubmit={inviteSubmit}>
          <div className="event-invite-body">
            <div className="event-invite-fields">
              <label>{t('eventUi.memberName')}<input name="name" placeholder={t('eventUi.memberNamePlaceholder')}/></label>
              <label>{t('eventUi.emailOrPhone')}<input name="email" type="email" required placeholder={t('eventUi.registeredEmailPlaceholder')}/></label>
            </div>
            <h3>{t('eventUi.choosePosition')}</h3>
            <p className="event-invite-hint">{t('eventUi.positionHint')}</p>
            <div className="event-role-options">
              {['admin','treasurer','president','vice_president','secretary','joint_secretary','member'].map((position: string) => {
                const selected = invitePositions.includes(position);
                const restricted = !isAdmin && (position === 'admin' || position === 'president');
                const accessDescription = position === 'admin' || position === 'president'
                  ? 'eventUi.adminRoleDescription'
                  : position === 'treasurer' ? 'eventUi.treasurerRoleDescription' : 'eventUi.viewerRoleDescription';
                return <button type="button" key={position} disabled={restricted} className={`event-role-option ${selected ? 'selected' : ''}`} onClick={() => {
                  if (selected && invitePositions.length === 1) return;
                  const next = selected ? invitePositions.filter(item => item !== position) : [...invitePositions, position];
                  const nextRole = roleForPositions(next);
                  setInvitePositions(next);
                  setInvitePermissions(defaultPermissions[nextRole] ?? []);
                }}>
                  <span className="event-role-symbol"><Users size={19}/></span>
                  <span><b>{t(`eventUi.memberPositions.${position}`)}</b><small>{t(accessDescription)}</small></span>
                  <i>{selected ? '●' : '○'}</i>
                </button>;
              })}
            </div>
            <h3>{t('eventUi.permissionsTitle')}</h3>
            <div className="event-permission-list">{permissionChoices.map(permission=><label key={permission}><input type="checkbox" checked={invitePermissions.includes(permission)} onChange={e=>setInvitePermissions(current=>e.target.checked?[...current,permission]:current.filter(item=>item!==permission))}/><span>{t(`eventUi.permissionLabels.${permission.replace(':','_')}`)}</span></label>)}</div>
            <div className="event-share-link"><h3><Link2 size={17}/> {t('eventUi.inviteLink')}</h3><p>{t('eventUi.shareEventLink')}</p><div><input readOnly aria-label={t('eventUi.inviteLink')} value={inviteLink} onFocus={e=>e.currentTarget.select()}/><button type="button" className="event-secondary" onClick={copyLink}><Copy size={16}/>{copied?t('eventUi.copied'):t('eventUi.copy')}</button><a className="event-whatsapp" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${event.name}: ${inviteLink}`)}`}><Send size={16}/>WhatsApp</a></div></div>
            {inviteError&&<p role="alert" className="event-error">{inviteError}</p>}
          </div>
          <footer><button type="button" className="event-secondary" onClick={()=>setInviteOpen(false)}>{t('cancel')}</button><button className="event-primary" disabled={busy}><Send size={17}/>{t('eventUi.sendInvite')}</button></footer>
        </form>
      </section>
    </div>}
    {vendorEntry&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setVendorEntry(undefined);}}><section className="event-detail-modal event-document-modal" role="dialog" aria-modal="true"><header><span className="event-detail-icon"><FileText size={23}/></span><div><h2>{vendorEntry.party}</h2><p>{vendorEntry.category||t('eventUi.expenseEntry')}</p></div><button className="event-icon-button" onClick={()=>setVendorEntry(undefined)} aria-label={t('eventUi.close')}><X size={22}/></button></header><div className="event-doc-content"><p>{t('eventUi.recordedAmount')} <b>{money(vendorEntry.amount)}</b></p>{vendorEntry.payments.map((p,i)=><p key={i}>{date(p.date)} · {t(`mode.${p.mode}`)} · {money(p.amount)}</p>)}</div><footer><button className="event-secondary" onClick={()=>onReceipt(vendorEntry)}><ReceiptText size={16}/>{t('eventUi.printReceipt')}</button><button className="event-secondary" onClick={()=>setVendorEntry(undefined)}>{t('eventUi.close')}</button></footer></section></div>}
    {tab==='team'&&canManageMembers&&<TeamMemberCards members={members} entries={entries} isAdmin={isAdmin} money={money} date={date} t={t} onEdit={member=>{setInviteError('');setEditingMember(member);setEditingPermissions(member.effectivePermissions??[]);setEditingPositions(member.positions?.length?member.positions:member.position?[member.position]:[]);}} onRemove={async member=>{try{await onRemoveMember(member._id);}catch(e:any){setInviteError(e.code||'UNKNOWN');}}}/>}
    {(enhanced||entryDialog==='expense'||editingEntry)&&entryDialog&&<EventEntryDialog key={editingEntry?`edit-${editingEntry._id}`:`new-${entryDialog}`} kind={entryDialog} event={event} busy={busy} error={error} initial={editingEntry} onClose={()=>{setEntryDialog(null);setEditingEntry(undefined);}} onSubmit={async e=>{const saved=editingEntry?await onUpdateEntry(editingEntry,e):await onAdd(e);if(saved){setEntryDialog(null);setEditingEntry(undefined);}}}/>}
    {enhanced&&receiptDesignerOpen&&<ReceiptDesigner event={event} entries={entries} canCustomize={canCustomizeReceipt} saving={busy} error={error} onSave={onSaveReceiptSettings} onClose={()=>setReceiptDesignerOpen(false)}/>}
  </div>;
}

function TeamMemberCards({ members, entries, isAdmin, money, date, t, onEdit, onRemove }: {
  members: any[];
  entries: Entry[];
  isAdmin: boolean;
  money: (amount: number) => string;
  date: (value?: string) => string;
  t: (key: string) => string;
  onEdit: (member: any) => void;
  onRemove: (member: any) => Promise<void>;
}) {
  return <section className="team-member-cards" aria-label={t('eventUi.membersAndRoles')}>
    {members.map(member => {
      const name = String(member.userId?.name || '');
      const positions: string[] = member.positions?.length ? member.positions : member.position ? [member.position] : [];
      const isManagerTarget = member.role === 'admin' || positions.some(position => position === 'admin' || position === 'president');
      const collected = entries.filter(entry => entry.kind === 'income' && entry.party.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase()).reduce((sum, entry) => sum + paidOf(entry), 0);
      return <article className="team-member-card" key={member._id}>
        <div className="team-member-card-heading">
          <div><h3>{name || '—'}</h3><p>{member.userId?.email || ''}</p></div>
          <span className="event-status">{t('status.active')}</span>
        </div>
        <p className="team-member-positions">{positions.map(position => t(`eventUi.memberPositions.${position}`)).join(', ') || t(`role_.${member.role}`)}</p>
        <dl><div><dt>{t('eventUi.accessRole')}</dt><dd>{t(`role_.${member.role}`)}</dd></div><div><dt>{t('eventUi.joinedDate')}</dt><dd>{date(member.createdAt)}</dd></div><div><dt>{t('eventUi.totalCollected')}</dt><dd>{money(collected)}</dd></div></dl>
        <div className="team-member-card-actions">
          {isManagerTarget && !isAdmin
            ? <span className="event-role-pill">{t('eventUi.fullAccess')}</span>
            : <>
              <button type="button" className="event-secondary" onClick={() => onEdit(member)}><ShieldCheck size={16}/>{t('eventUi.editPermissions')}</button>
              {(!isManagerTarget || isAdmin) && <button type="button" className="event-danger" onClick={() => { if (window.confirm(t('eventUi.removeMemberConfirm'))) void onRemove(member); }}><Trash2 size={16}/>{t('eventUi.removeMember')}</button>}
            </>}
        </div>
      </article>;
    })}
    {members.length === 0 && <p className="event-empty">{t('empty')}</p>}
  </section>;
}
