import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Download, Printer, Share2 } from 'lucide-react';
import { api } from './api';
import EventWorkspace from './EventWorkspace';
import { Entry, paidOf } from './Money';
import { createReceiptImage, defaultReceiptSettings, downloadReceiptImage, openDonorWhatsAppWithReceipt, ReceiptPaper, ReceiptSettings } from './ReceiptPaper';
const paise = (v: string) => /^\d{1,10}(\.\d{1,2})?$/.test(v || '0') ? Math.round(Number(v || 0) * 100) : NaN;
const DELETED_META_PREFIX = 'eventkhata:deleted-meta:';

function saveDeletedMeta(eventId: string | undefined, entryId: string, deletedBy: string) {
  if (!eventId) return;
  try {
    localStorage.setItem(
      `${DELETED_META_PREFIX}${eventId}:${entryId}`,
      JSON.stringify({ deletedAt: new Date().toISOString(), deletedBy })
    );
  } catch {
    /* storage blocked */
  }
}
const MODES = ['cash', 'upi', 'bank', 'cheque'];
const ROLES = ['admin', 'treasurer', 'accountant', 'collector', 'organiser', 'volunteer', 'viewer'];

export default function EventPage({ currentUserName = '' }: { currentUserName?: string } = {}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const base = `/events/${id}`;
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [event, setEvent] = useState<any>();
  const [eventsList, setEventsList] = useState<{ _id: string; name: string; category?: string; scope?: string; myRole?: string; canInviteMembers?: boolean }[]>([]);
  const [data, setData] = useState<{ entries: Entry[]; summary: Record<string, number> | null }>({ entries: [], summary: null });
  const [members, setMembers] = useState<any[]>([]);
  const tab = params.get('tab') ?? 'overview';
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [receipt, setReceipt] = useState<Entry>();
  const receiptPaperRef = useRef<HTMLElement>(null);
  const [receiptActionMessage, setReceiptActionMessage] = useState('');
  const [receiptActionBusy, setReceiptActionBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<'income' | 'expense' | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [entryFormOpen, setEntryFormOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('treasurer');
  const [inviteError, setInviteError] = useState('');
  const [copied, setCopied] = useState(false);

  const role: string = event?.myRole ?? '';
  const manager = ['owner', 'admin'].includes(role);
  const approver = manager || role === 'treasurer';
  const canAdd = (kind: string) => approver || role === 'accountant' || (role === 'collector' && kind === 'income');
  const money = (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`, { style: 'currency', currency: 'INR' }).format(n / 100);
  const setTab = (next: string) => { const p = new URLSearchParams(params); if (next === 'overview') p.delete('tab'); else p.set('tab', next); setParams(p, { replace: true }); setError(''); setEntryFormOpen(false); };

  async function load() {
    const ev = await api(base); setEvent(ev);
    if (['finance:view', 'report:view', 'income:add', 'expense:add', 'receipt:generate', 'expense:approve'].some(permission => ev.permissions?.includes(permission))) setData(await api(`${base}/entries`));
    else setData({ entries: [], summary: null });
    if (['owner', 'admin'].includes(ev.myRole) || ev.permissions?.includes('member:manage')) setMembers(await api(`${base}/members`));
    else setMembers([]);
  }
  const fail = (e: any) => setError(e.code ?? 'UNKNOWN');
  useEffect(() => { setEvent(undefined); setData({ entries: [], summary: null }); setMembers([]); setError(''); load().catch(fail); }, [id]);
  useEffect(() => {
    if (tab !== 'ledger' && tab !== 'team') return;
    let active = true;
    api<{ _id: string; name: string; category?: string; scope?: string; myRole?: string; canInviteMembers?: boolean }[]>('/events').then(list => { if (active) setEventsList(list); }).catch(() => {});
    return () => { active = false; };
  }, [tab]);
  useEffect(() => {
    if (!detail && !inviteOpen) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDetail(null); setInviteOpen(false); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [detail, inviteOpen]);
  async function run(action: () => Promise<unknown>) {
    setError(''); setBusy(true);
    try { await action(); await load(); } catch (e) { fail(e); }
    setBusy(false);
  }
  async function inviteMember(email: string, inviteRole: string, positions: string[], permissions: string[]) {
    setBusy(true); setError('');
    try { await api(`${base}/members`, 'POST', { email, role: inviteRole, positions, permissions }); await load(); }
    finally { setBusy(false); }
  }
  async function updateMember(memberId: string, permissions: string[], positions: string[]) {
    setBusy(true);
    try { await api(`${base}/members/${memberId}`, 'PATCH', { permissions, positions }); await load(); }
    finally { setBusy(false); }
  }
  async function removeMember(memberId: string) {
    setBusy(true);
    try { await api(`${base}/members/${memberId}`, 'DELETE'); await load(); }
    finally { setBusy(false); }
  }
  const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget) as any) as Record<string, string>; };

  async function addEntry(e: FormEvent<HTMLFormElement>): Promise<boolean> {
    const form = e.currentTarget, f = values(e);
    const amount = paise(f.total), paid = paise(f.paid);
    if (!f.party.trim()) { setError('required'); return false; }
    if (!(amount > 0) || !(paid >= 0 && paid <= amount)) { setError('amount'); return false; }
    setError('');
    setBusy(true);
    try {
      await api(`${base}/entries`, 'POST', { kind: f.kind || tab, party: f.party, phone: f.phone, category: f.category, address: f.address, description: f.description, referenceNo: f.referenceNo, ...(f.entryDate && { entryDate: f.entryDate }), ...(f.receiptImageDataUrl && { receiptImageDataUrl: f.receiptImageDataUrl }), ...(f.purchaseImageDataUrl && { purchaseImageDataUrl: f.purchaseImageDataUrl }), amount, paid, mode: f.mode, requestKey: key });
      form.reset(); setKey(crypto.randomUUID());
      setEntryFormOpen(false);
      try { await load(); } catch (error) { fail(error); }
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function updateEntry(entry: Entry, e: FormEvent<HTMLFormElement>): Promise<boolean> {
    const form = e.currentTarget, f = values(e);
    const amount = paise(f.total), paid = paise(f.paid);
    if (!f.party.trim()) { setError('required'); return false; }
    if (!(amount > 0) || !(paid >= 0 && paid <= amount)) { setError('amount'); return false; }
    setError('');
    setBusy(true);
    try {
      await api(`${base}/entries/${entry._id}`, 'PATCH', {
        party: f.party, phone: f.phone, category: f.category, address: f.address, description: f.description,
        referenceNo: f.referenceNo, ...(f.entryDate && { entryDate: f.entryDate }), amount, paid, mode: f.mode,
        ...(f.receiptImageDataUrl !== undefined && { receiptImageDataUrl: f.receiptImageDataUrl }),
        ...(f.purchaseImageDataUrl !== undefined && { purchaseImageDataUrl: f.purchaseImageDataUrl }),
      });
      try { await load(); } catch (error) { fail(error); }
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function deleteEntry(entry: Entry, reason: string) {
    await run(async () => {
      await api(`${base}/entries/${entry._id}`, 'DELETE', { reason });
      saveDeletedMeta(id, entry._id, currentUserName);
    });
  }
  async function saveReceiptSettings(settings: ReceiptSettings) {
    setError('');
    setBusy(true);
    try {
      await api(`${base}/receipt-settings`, 'PUT', settings);
      await load();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }
  async function getReceiptFile(): Promise<File | null> {
    if (!receiptPaperRef.current || !receipt) return null;
    return createReceiptImage(receiptPaperRef.current, receipt.receiptNo);
  }
  async function downloadReceipt() {
    setReceiptActionBusy(true);
    setReceiptActionMessage('');
    try {
      const file = await getReceiptFile();
      if (file) downloadReceiptImage(file);
    } catch {
      setReceiptActionMessage(t('eventUi.receiptImageExportFailed'));
    } finally {
      setReceiptActionBusy(false);
    }
  }
  async function shareReceipt() {
    setReceiptActionBusy(true);
    setReceiptActionMessage('');
    try {
      if (!receiptPaperRef.current || !receipt) return;
      const message = `${event.name} · ${t('receipt')} #${receipt.receiptNo} · ${receipt.party}`;
      await openDonorWhatsAppWithReceipt(receiptPaperRef.current, receipt.receiptNo, receipt.phone, message);
      setReceiptActionMessage(t('eventUi.receiptChatAttachInstructions'));
    } catch (reason) {
      setReceiptActionMessage(t(reason instanceof Error && reason.message === 'receiptDonorPhoneMissing' ? 'eventUi.receiptDonorPhoneMissing' : 'eventUi.receiptImageExportFailed'));
    } finally {
      setReceiptActionBusy(false);
    }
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

  const methodTotal = (kind: Entry['kind'], mode: string) => data.entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).reduce((n, p) => n + p.amount, 0);
  const methodCount = (kind: Entry['kind'], mode: string) => data.entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).length;
  const detailRows = useMemo(() => {
    if (!detail) return [];
    return data.entries.filter(e => e.kind === detail && !e.cancelReason).flatMap(e => e.payments.map((p, i) => ({ entry: e, payment: p, index: i }))).filter(x => x.payment.mode === 'upi');
  }, [data.entries, detail]);
  const detailTotal = detailRows.reduce((n, x) => n + x.payment.amount, 0);
  const openEntryDetail = (kind: Entry['kind']) => setDetail(kind);
  const copyInviteLink = async () => {
    const href = `${window.location.origin}${base}?tab=team`;
    try { await navigator.clipboard.writeText(href); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }
    catch { setInviteError(t('eventUi.copyFailed')); }
  };
  const sendInvite = (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget, f = values(e);
    if (!f.email.trim()) { setInviteError(t('errors.email')); return; }
    setInviteError('');
    run(async () => { await api(`${base}/members`, 'POST', { email: f.email, role: inviteRole }); form.reset(); setInviteOpen(false); });
  };

  if (!event) return <p>{error ? t(`errors.${error}`, t('errors.UNKNOWN')) : t('loading')}</p>;
  if (receipt) {
    const receiptSettings = defaultReceiptSettings(event);
    return <div className="event-modal-backdrop event-receipt-backdrop">
      <section className="event-receipt-modal event-single-receipt" role="dialog" aria-modal="true" aria-label={t('receipt')}>
        <header className="event-single-receipt-header print:hidden"><button type="button" className="event-secondary" onClick={()=>setReceipt(undefined)}><ArrowLeft size={17}/>{t('back')}</button><strong>{t('receipt')} #{receipt.receiptNo}</strong></header>
        <div className="event-single-receipt-paper"><ReceiptPaper ref={receiptPaperRef} event={event} entry={receipt} settings={receiptSettings}/></div>
        {receiptActionMessage&&<p role="status" className="event-receipt-action-message print:hidden">{receiptActionMessage}</p>}
        <footer className="event-single-receipt-actions print:hidden"><button className="event-whatsapp" disabled={receiptActionBusy} onClick={()=>void shareReceipt()}><Share2 size={17}/>{t('eventUi.sendOnWhatsApp')}</button><button className="event-primary" disabled={receiptActionBusy} onClick={()=>void downloadReceipt()}><Download size={17}/>{t('eventUi.downloadImage')}</button><button className="event-secondary" onClick={()=>window.print()}><Printer size={17}/>{t('eventUi.printPdf')}</button><button className="event-secondary" onClick={()=>setReceipt(undefined)}>{t('back')}</button></footer>
      </section>
    </div>;
  }
  return <EventWorkspace id={id} event={event} events={eventsList} onSelectEvent={nextId => navigate(`/events/${nextId}?tab=ledger`)} enhanced={event.category !== 'birthday'} entries={data.entries} summary={data.summary} members={members} role={role} tab={tab} onTab={setTab} error={error} busy={busy} onExport={exportCsv} onAdd={addEntry} onUpdateEntry={updateEntry} onDeleteEntry={deleteEntry} onPay={pay} onCancel={(entry) => { const reason = prompt(t('reason')); if (reason && reason.trim().length >= 3) run(async () => { await api(`${base}/entries/${entry._id}/cancel`, 'POST', { reason: reason.trim() }); saveDeletedMeta(id, entry._id, currentUserName); }); }} onInvite={inviteMember} onUpdateMember={updateMember} onRemoveMember={removeMember} onReceipt={setReceipt} onClose={() => confirm(t('closeAsk')) && run(() => api(`${base}/close`, 'POST'))} onSaveReceiptSettings={saveReceiptSettings} />;
}
