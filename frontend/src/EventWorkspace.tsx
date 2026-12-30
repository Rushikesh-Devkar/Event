import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bell, CalendarDays, Copy, Download, FileText, Filter, Link2, MoreVertical, Plus, QrCode, Search, Send, Users, Wallet, Wrench, X, ReceiptText } from 'lucide-react';
import { Entry, Overview, Ledger, paidOf, useMoney, Vendors } from './Money';
import { api } from './api';
import './event-page.css';

type Summary = Record<string, number> | null;
type Props = {
  id?: string; event: any; entries: Entry[]; summary: Summary; members: any[]; role: string;
  tab: string; onTab: (tab: string) => void; error: string; busy: boolean;
  onExport: () => void; onAdd: (e: FormEvent<HTMLFormElement>) => void;
  onPay: (entry: Entry, e: FormEvent<HTMLFormElement>) => void;
  onCancel: (entry: Entry) => void; onInvite: (email: string, role: string) => Promise<void>;
  onReceipt: (entry: Entry) => void; onClose: () => void;
};
const modes = ['cash', 'upi', 'bank', 'cheque'];
const firstLetters = (name: string) => name.split(/\s+/).map(x => x[0]).slice(0, 2).join('');

export default function EventWorkspace({ id, event, entries, summary, members, role, tab, onTab, error, busy, onExport, onAdd, onPay, onCancel, onInvite, onReceipt, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const manager = ['owner', 'admin'].includes(role);
  const closed = ['completed', 'archived'].includes(event.status);
  const [detail, setDetail] = useState<'income' | 'expense' | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState('treasurer');
  const [inviteError, setInviteError] = useState('');
  const [copied, setCopied] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [payEntry, setPayEntry] = useState<Entry>();
  const [vendorEntry, setVendorEntry] = useState<Entry>();
  const canAdd = (kind: string) => manager || role === 'treasurer' || role === 'accountant' || (role === 'collector' && kind === 'income');
  const number = (n: number) => new Intl.NumberFormat(`${i18n.language}-IN`).format(n);
  const date = (d?: string) => d ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(d)) : '—';
  const paid = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).reduce((n, p) => n + p.amount, 0);
  const count = (kind: Entry['kind'], mode: string) => entries.filter(e => e.kind === kind && !e.cancelReason).flatMap(e => e.payments).filter(p => p.mode === mode).length;
  const upiRows = useMemo(() => detail ? entries.filter(e => e.kind === detail && !e.cancelReason).flatMap(e => e.payments.map((payment, index) => ({ entry: e, payment, index }))).filter(x => x.payment.mode === 'upi') : [], [detail, entries]);
  const upiTotal = upiRows.reduce((n, x) => n + x.payment.amount, 0);
  useEffect(() => {
    if (!detail && !inviteOpen && !vendorEntry) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDetail(null); setInviteOpen(false); setVendorEntry(undefined); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, inviteOpen, vendorEntry]);
  const tabs = [...(!['volunteer', 'viewer'].includes(role) ? ['income'] : []), ...(summary ? ['expense', 'vendors'] : []), ...(manager && event.scope !== 'personal' ? ['team'] : [])];
  const tabLabel = (x: string) => ({ income: 'जमा नोंद', expense: 'खर्च नोंद', vendors: 'विक्रेते', team: 'सदस्य' }[x] ?? t(x));
  const titleFor = (kind: Entry['kind']) => kind === 'income' ? 'जमा' : 'खर्च';
  const status = (e: Entry) => e.amount === paidOf(e) ? 'पूर्ण दिले' : paidOf(e) ? 'अर्धवट' : 'बाकी';
  const statusMode = (e: Entry) => { const p = [...e.payments].reverse().find(x => x.mode); return p ? p.mode === 'cash' ? 'रोख' : p.mode === 'upi' ? 'UPI' : t(`mode.${p.mode}`) : ''; };
  const field = (name: string, label: string) => <label>{t(label)}<input name={name} /></label>;
  const modeSelect = <label><span className="sr-only">पद्धत</span><select name="mode" aria-label="पद्धत">{modes.map(m => <option key={m} value={m}>{t(`mode.${m}`)}</option>)}</select></label>;
  const inviteLink = `${window.location.origin}/events/${id}?tab=team`;
  const copyLink = async () => { try { await navigator.clipboard.writeText(inviteLink); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setInviteError('लिंक निवडून कॉपी करा.'); } };
  const inviteSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f.email.trim()) { setInviteError(t('errors.email')); return; }
    setInviteError('');
    try { await onInvite(f.email, inviteRole); setInviteOpen(false); e.currentTarget.reset(); }
    catch (err: any) { setInviteError(t(`errors.${err?.code ?? 'UNKNOWN'}`, t('errors.UNKNOWN'))); }
  };
  const card = (label: string, value: number, tone: string, icon: ReactNode) => <article className={`event-summary-card ${tone}`}><div><span>{label}</span><i>{icon}</i></div><strong>{money(value)}</strong></article>;
  const methodCard = (kind: Entry['kind'], mode: 'upi' | 'cash') => <button className="event-method-card" key={`${kind}-${mode}`} onClick={() => mode === 'upi' && setDetail(kind)}><span className={`event-method-icon ${mode}`}><>{mode === 'upi' ? <QrCode size={21}/> : <Wallet size={21}/>}</></span><span><small>{mode === 'upi' ? 'UPI' : 'रोख'} {titleFor(kind)}</small><b>{money(paid(kind, mode))}</b></span>{mode === 'upi' && <small className="event-count">{number(count(kind, mode))} नोंदी</small>}</button>;
  const records = entries.filter(e => e.kind === (tab === 'income' ? 'income' : 'expense') && `${e.party} ${e.category ?? ''} ${e.receiptNo ?? ''}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="event-workspace">
    <section className="event-heading-card"><div className="event-heading-main"><Link to="/my-events" className="event-back" aria-label={t('back')}><ArrowLeft size={20}/></Link><span className="event-emblem"><CalendarDays size={30}/></span><div className="event-heading-copy"><div><span className="event-org">{event.venue || event.name}</span><span className="event-live">{t(`status.${event.status}`)}</span></div><h1>{event.name}</h1><p>{event.startDate && date(event.startDate)}{event.endDate && ` – ${date(event.endDate)}`}{event.startDate && ' • '}{event.scope === 'personal' ? t('personal') : t('community')}{event.target ? ` • ${t('target')}: ${money(event.target)}` : ''}{members.length ? ` • ${number(members.length)} सदस्य` : ''}</p></div><button className="event-receipt-designer" onClick={() => window.print()}><Wrench size={17}/>पावती डिझाइनर</button></div><nav className="event-tabs" aria-label="कार्यक्रम नोंदी">{tabs.map(x => <button key={x} className={tab === x ? 'active' : ''} aria-current={tab === x ? 'page' : undefined} onClick={() => { setFormOpen(false); setQuery(''); onTab(x); }}>{tabLabel(x)}</button>)}</nav></section>
    {error && <p role="alert" className="event-error">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
    {tab === 'overview' && <>
      {summary && <><div className="event-summary-grid">{card('एकूण जमा',summary.income,'orange',<Wallet size={19}/>)}{card('जमा झालेल्या नोंदी',entries.filter(e=>e.kind==='income'&&!e.cancelReason).length,'gold',<ReceiptText size={19}/>)}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&!e.cancelReason&&e.amount>paidOf(e)).length)}`,summary.receivable,'red',<Bell size={19}/>)}{card('एकूण खर्च',summary.expense,'green',<Wallet size={19}/>)}</div><div className="event-method-grid">{methodCard('income','upi')}{methodCard('income','cash')}{methodCard('expense','upi')}{methodCard('expense','cash')}</div></>}
      <Overview entries={entries} summary={summary ?? { income: 0, expense: 0, balance: 0, receivable: 0, payable: 0, opening: 0 }} target={event.target}/><div className="event-toolbar"><button className="event-secondary" onClick={onExport}><Download size={17}/>{t('export')}</button>{role==='owner'&&!closed&&<button className="event-danger" onClick={onClose}>{t('close')}</button>}</div>
    </>}
    {(tab === 'income' || tab === 'expense') && <>
      <div className="event-toolbar"><button className="event-secondary"><Filter size={17}/>फिल्टर</button><div><button className="event-secondary" onClick={onExport}><Download size={17}/>रिपोर्ट डाउनलोड</button>{!closed&&canAdd(tab)&&<button className="event-primary" onClick={()=>setFormOpen(v=>!v)}><Plus size={18}/>{tabLabel(tab)} करा</button>}</div></div>
      {summary && <><div className="event-summary-grid">{card('एकूण जमा',summary.income,'orange',<Wallet size={19}/>)}{card(tab==='income'?'जमा पद्धतीनुसार तपशील':'खर्च पद्धतीनुसार तपशील',tab==='income'?summary.income:summary.expense,'teal',<QrCode size={19}/>)}{card(`${t('receivable')} • ${number(entries.filter(e=>e.kind==='income'&&e.amount>paidOf(e)).length)}`,summary.receivable,'red',<Bell size={19}/>)}{card('एकूण खर्च',summary.expense,'green',<Wallet size={19}/>)}</div><div className="event-method-grid">{methodCard(tab,'upi')}{methodCard(tab,'cash')}</div></>}
      {formOpen && <form key={tab} onSubmit={onAdd} className="event-entry-form">{field('party','party')}{field('phone','phone')}{field('category','note')}{field('total','total')}{field('paid','paidNow')}{modeSelect}<button className="event-primary" disabled={busy}>{t('save')}</button></form>}
      <label className="event-search"><Search size={18}/><input placeholder={tab==='income'?'सदस्य, नोंद क्र. किंवा पावती शोधा...':'खर्चाचे कारण, विभाग किंवा बिल क्र. शोधा...'} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className={`event-table-wrap ${tab==='income'?'income-table':'expense-table'}`}><table><thead><tr>{(tab==='income'?['सदस्य','फ्लॅट','स्थिती','पावती क्र.','रक्कम','कृती']:['खर्चाचे कारण','विभाग','स्थिती','बिल क्र.','दिनांक','नोंदवणारा','रक्कम','कृती']).map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{records.map(e=><tr key={e._id}><td><b>{e.party}</b>{e.phone&&<small>{e.phone}</small>}</td><td>{e.category||'—'}</td><td><span className={`event-status ${status(e)==='बाकी'?'due':''}`}>{status(e)}{paidOf(e)>0?` · ${statusMode(e)}`:''}</span></td><td>{e.receiptNo?`#${number(e.receiptNo).padStart(4,'०')}`:'—'}</td>{tab==='expense'&&<><td>{date((e as any).createdAt)}</td><td>—</td></>}<td className="event-amount">{money(e.amount)}</td><td><div className="event-row-actions">{e.receiptNo&&<button aria-label={t('receipt')} onClick={()=>onReceipt(e)}><ReceiptText size={17}/></button>}{!closed&&canAdd(tab)&&e.amount>paidOf(e)&&!e.cancelReason&&<button aria-label={t('pay')} onClick={()=>setPayEntry(e)}><Plus size={17}/></button>}{approverAction(e, manager, role, onCancel, closed, tab, t)}<button aria-label="नोंद तपशील" onClick={()=>setDetail(e.kind)}><MoreVertical size={17}/></button></div></td></tr>)}</tbody></table>{records.length===0&&<p className="event-empty">{t('empty')}</p>}</div>
      {payEntry&&<div className="event-pay-panel"><button className="event-close" onClick={()=>setPayEntry(undefined)} aria-label="बंद"><X size={18}/></button><b>{payEntry.party} · {t('pending')} {money(payEntry.amount-paidOf(payEntry))}</b><form onSubmit={e=>{onPay(payEntry,e);setPayEntry(undefined);}}><input name="amount" inputMode="decimal" placeholder="रक्कम" required/>{modeSelect}<button className="event-primary" disabled={busy}>{t('pay')}</button></form></div>}
    </>}
    {tab === 'ledger' && summary && <Ledger entries={entries} summary={summary}/>}
    {tab === 'vendors' && summary && <><div className="event-toolbar"><button className="event-secondary"><Filter size={17}/>फिल्टर</button><button className="event-secondary" onClick={onExport}><Download size={17}/>रिपोर्ट डाउनलोड</button></div><div className="event-vendor-summary">{card('UPI देयक',paid('expense','upi'),'teal',<QrCode size={19}/>)}{card('रोख देयक',paid('expense','cash'),'green',<Wallet size={19}/>)}</div><Vendors entries={entries} onDocument={e=>setVendorEntry(e)}/></>}
    {tab === 'team' && manager && <><div className="event-toolbar"><h2>सदस्य व भूमिका</h2><button className="event-primary" onClick={()=>{setInviteOpen(true);setInviteError('');}}><Users size={17}/>सदस्य बोलवा</button></div><div className="event-summary-grid event-member-summary">{card('एकूण सदस्य',members.length,'teal',<Users size={19}/>)}{card('ॲडमिन',members.filter(m=>m.role==='admin').length,'orange',<Users size={19}/>)}{card('सदस्य',members.filter(m=>m.role==='viewer').length,'gold',<Users size={19}/>)}{card('एकूण जमा',summary?.income??0,'green',<Wallet size={19}/>)}</div><div className="event-table-wrap team-table"><table><thead><tr>{['सदस्य','भूमिका','सामील दिनांक','जमा केलेली रक्कम','स्थिती','कृती'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{members.map(m=>{const name=String(m.userId?.name||'');const collected=entries.filter(e=>e.kind==='income'&&e.party.trim().toLocaleLowerCase()===name.trim().toLocaleLowerCase()).reduce((sum,e)=>sum+paidOf(e),0);return <tr key={m._id}><td><b>{name||'—'}</b><small>{m.userId?.email||''}</small></td><td><span className="event-role-pill">{t(`role_.${m.role}`)}</span></td><td>{date(m.createdAt)}</td><td>{money(collected)}</td><td><span className="event-status">सक्रिय</span></td><td><MoreVertical size={18}/></td></tr>})}</tbody></table>{members.length===0&&<p className="event-empty">{t('empty')}</p>}</div></>}
    {detail&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}><section className="event-detail-modal" role="dialog" aria-modal="true" aria-labelledby="upi-title"><header><span className="event-detail-icon"><QrCode size={24}/></span><div><h2 id="upi-title">UPI {titleFor(detail)} — तपशील</h2><p>{detail==='income'?'कोणी UPI / ऑनलाइन वर्गणी दिली':'UPI / ऑनलाइन पद्धतीने केलेले खर्च'}</p></div><button className="event-icon-button" onClick={()=>setDetail(null)} aria-label="बंद करा"><X size={22}/></button></header><div className="event-detail-total"><span>एकूण नोंदी: {number(upiRows.length)}</span><b>{money(upiTotal)}</b></div><div className="event-detail-rows">{upiRows.map(({entry,payment,index})=><article key={`${entry._id}-${index}`}><span className="event-initials">{firstLetters(entry.party)}</span><div className="event-detail-copy"><b>{entry.party}{entry.kind==='income'&&entry.category&&<em>{entry.category}</em>}</b><small>{entry.kind==='expense'&&entry.category?`${entry.category} • `:''}{date(payment.date)}{entry.receiptNo?` • #${number(entry.receiptNo).padStart(4,'०')}`:''}</small></div><strong>{money(payment.amount)}<small>UPI</small></strong></article>)}{upiRows.length===0&&<p className="event-empty">{t('empty')}</p>}</div><footer><button className="event-secondary" onClick={()=>setDetail(null)}><ArrowLeft size={17}/>मागे जा</button></footer></section></div>}
    {inviteOpen&&<div className="event-modal-backdrop invite-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setInviteOpen(false);}}><section className="event-invite-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title"><header><span className="event-invite-icon"><Users size={23}/></span><div><h2 id="invite-title">सदस्य आमंत्रण</h2><p>नवीन सदस्याला कार्यक्रमात सहभागी होण्यासाठी आमंत्रित करा.</p></div><button className="event-icon-button" onClick={()=>setInviteOpen(false)} aria-label="बंद करा"><X size={22}/></button></header><form onSubmit={inviteSubmit}><div className="event-invite-body"><div className="event-invite-fields"><label>सदस्याचे नाव<input name="name" placeholder="सदस्याचे पूर्ण नाव लिहा."/></label><label>ईमेल किंवा मोबाईल क्रमांक<input name="email" type="email" required placeholder="नोंदणीकृत ईमेल पत्ता"/></label></div><h3>सदस्याची भूमिका निवडा</h3><div className="event-role-options">{[['admin','ॲडमिन','कार्यक्रमाचे संपूर्ण व्यवस्थापन आणि सदस्यांचे नियंत्रण.'],['treasurer','व्यवस्थापक','कार्यक्रमाचे व्यवस्थापन आणि परवानगी दिलेल्या नोंदी हाताळणे.'],['viewer','सदस्य','कार्यक्रमाची माहिती आणि परवानगी दिलेले आर्थिक तपशील पाहणे.']].map(([value,label,description])=><button type="button" key={value} className={`event-role-option ${inviteRole===value?'selected':''}`} onClick={()=>setInviteRole(value)}><span className="event-role-symbol"><Users size={19}/></span><span><b>{label}</b><small>{description}</small></span><i>{inviteRole===value?'●':'○'}</i></button>)}</div><div className="event-share-link"><h3><Link2 size={17}/> सदस्य आमंत्रण लिंक</h3><p>कार्यक्रमाचा दुवा शेअर करा. सदस्य जोडण्यासाठी त्यांचा नोंदणीकृत ईमेल आवश्यक आहे.</p><div><input readOnly value={inviteLink} onFocus={e=>e.currentTarget.select()}/><button type="button" className="event-secondary" onClick={copyLink}><Copy size={16}/>{copied?'कॉपी झाले':'कॉपी करा'}</button><a className="event-whatsapp" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${event.name}: ${inviteLink}`)}`}><Send size={16}/>WhatsApp</a></div></div>{inviteError&&<p role="alert" className="event-error">{inviteError}</p>}</div><footer><button type="button" className="event-secondary" onClick={()=>setInviteOpen(false)}>रद्द करा</button><button className="event-primary" disabled={busy}><Send size={17}/>आमंत्रण पाठवा</button></footer></form></section></div>}
    {vendorEntry&&<div className="event-modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setVendorEntry(undefined);}}><section className="event-detail-modal event-document-modal" role="dialog" aria-modal="true"><header><span className="event-detail-icon"><FileText size={23}/></span><div><h2>{vendorEntry.party}</h2><p>{vendorEntry.category||'खर्च नोंद'}</p></div><button className="event-icon-button" onClick={()=>setVendorEntry(undefined)} aria-label="बंद करा"><X size={22}/></button></header><div className="event-doc-content"><p>नोंदवलेली रक्कम <b>{money(vendorEntry.amount)}</b></p>{vendorEntry.payments.map((p,i)=><p key={i}>{date(p.date)} · {t(`mode.${p.mode}`)} · {money(p.amount)}</p>)}</div><footer><button className="event-secondary" onClick={()=>onReceipt(vendorEntry)}><ReceiptText size={16}/>पावती प्रिंट करा</button><button className="event-secondary" onClick={()=>setVendorEntry(undefined)}>बंद करा</button></footer></section></div>}
  </div>;
}

function approverAction(e: Entry, manager: boolean, role: string, onCancel: (entry: Entry) => void, closed: boolean, tab: string, t: (key: string) => string) {
  if (!manager && role !== 'treasurer') return null;
  if (closed || e.cancelReason) return null;
  return <button aria-label={t('void')} onClick={()=>onCancel(e)}><X size={16}/></button>;
}
