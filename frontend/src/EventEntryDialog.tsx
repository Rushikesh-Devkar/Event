import { FormEvent, useMemo, useState } from 'react';
import { CalendarDays, Calculator, Check, Store, Wallet, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './event-page.css';

type Kind = 'income' | 'expense' | 'vendor';
type Props = { kind: Kind; event: any; busy: boolean; onClose: () => void; onSubmit: (e: FormEvent<HTMLFormElement>) => void };

export default function EventEntryDialog({ kind, event, busy, onClose, onSubmit }: Props) {
  const { t } = useTranslation();
  const [status, setStatus] = useState('paid');
  const [paid, setPaid] = useState('');
  const [due, setDue] = useState('');
  const [method, setMethod] = useState('upi');
  const [work, setWork] = useState('');
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const title = kind === 'income' ? t('eventUi.newIncome') : kind === 'expense' ? t('eventUi.newExpense') : t('eventUi.newVendor');
  const amount = kind === 'vendor' ? (Number(paid || 0) + Number(due || 0)).toString() : paid;
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (kind === 'vendor') {
      const form = e.currentTarget;
      const total = form.elements.namedItem('total') as HTMLInputElement;
      const paidField = form.elements.namedItem('paid') as HTMLInputElement;
      total.value = amount;
      paidField.value = paid || '0';
    } else {
      const form = e.currentTarget;
      const paidField = form.elements.namedItem('paid') as HTMLInputElement;
      const totalField = form.elements.namedItem('total') as HTMLInputElement;
      paidField.value = status === 'paid' ? (paid || '0') : status === 'pending' ? '0' : paid || '0';
      totalField.value = paid || '0';
    }
    onSubmit(e);
  };
  const input = (label: string, name: string, opts: { placeholder?: string; type?: string; required?: boolean; full?: boolean; onChange?: (value: string) => void } = {}) => <label className={opts.full ? 'event-form-full' : ''}>{label}<input name={name} type={opts.type ?? 'text'} placeholder={opts.placeholder} required={opts.required} onChange={e=>opts.onChange?.(e.target.value)} /></label>;
  return <div className="event-modal-backdrop event-form-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="event-entry-modal" role="dialog" aria-modal="true" aria-labelledby="event-entry-title">
      <header><span className="event-detail-icon">{kind === 'vendor' ? <Store size={23}/> : kind === 'income' ? <Wallet size={23}/> : <CalendarDays size={23}/>}</span><div><h2 id="event-entry-title">{title}</h2><p>{event.name} · {kind === 'vendor' ? t('eventUi.vendorRecords') : t('eventUi.newRecord')}</p></div><button type="button" className="event-icon-button" onClick={onClose} aria-label={t('eventUi.close')}><X size={22}/></button></header>
      <form onSubmit={handleSubmit}>
        <div className="event-entry-body">
          <input type="hidden" name="kind" value={kind === 'vendor' ? 'expense' : kind}/>
          <input type="hidden" name="total" value={kind === 'vendor' ? amount : paid}/>
          <input type="hidden" name="paid" value={status === 'paid' ? (kind === 'vendor' ? paid : paid) : '0'}/>
          <input type="hidden" name="mode" value={method}/>
          {kind === 'income' && <>
            {input(t('eventUi.memberOrPayer'), 'party', { placeholder: t('eventUi.memberNamePlaceholder'), required: true, full: true })}
            {input(t('eventUi.phone'), 'phone', { type: 'tel', placeholder: '+९१' })}
            {input(t('eventUi.apartment'), 'category', { placeholder: t('eventUi.apartmentPlaceholder') })}
            {input(t('eventUi.address'), 'address', { full: true })}
            {input(t('eventUi.amountRupees'), 'amountDisplay', { type: 'number', placeholder: '०', required: true, onChange: setPaid })}
            <label>{t('eventUi.date')}<input name="entryDate" type="date" defaultValue={today}/></label>
            <label>{t('eventUi.status')}<select value={status} onChange={e => setStatus(e.target.value)}><option value="paid">{t('eventUi.paid')}</option><option value="pending">{t('pending')}</option></select></label>
            {input(t('eventUi.referenceNumber'), 'referenceNo')}
            <label className="event-form-full">{t('eventUi.paymentMethod')}<div className="event-method-select">{(['upi','cash','bank'] as const).map(m=><button type="button" key={m} className={method===m?'selected':''} onClick={()=>setMethod(m)}>{t(`mode.${m}`)}</button>)}</div></label>
          </>}
          {kind === 'expense' && <>
            <label className="event-form-full">{t('eventUi.expenseCategory')}<select name="category" value={work} onChange={e => setWork(e.target.value)} required><option value="">{t('eventUi.chooseCategory')}</option>{['मूर्ती','मंडप','सजावट','लाईट व साऊंड','जेवण','इतर'].map(x=><option key={x}>{x}</option>)}</select></label>
            {input(t('eventUi.vendorOrRecipient'), 'party', { required: true, full: true })}
            {input(t('eventUi.amountRupees'), 'amountDisplay', { type: 'number', placeholder: '०', required: true, onChange: setPaid })}
            <label>{t('eventUi.date')}<input name="entryDate" type="date" defaultValue={today}/></label>
            <label>{t('eventUi.status')}<select value={status} onChange={e => setStatus(e.target.value)}><option value="paid">{t('eventUi.paid')}</option><option value="pending">{t('pending')}</option></select></label>
            {input(t('eventUi.referenceNumber'), 'referenceNo')}
            <label className="event-form-full">{t('eventUi.notes')}<textarea name="description" rows={3} /></label>
            <label className="event-form-full">{t('eventUi.paymentMethod')}<div className="event-method-select">{(['upi','cash','bank'] as const).map(m=><button type="button" key={m} className={method===m?'selected':''} onClick={()=>setMethod(m)}>{t(`mode.${m}`)}</button>)}</div></label>
          </>}
          {kind === 'vendor' && <>
            {input(t('eventUi.vendorName'), 'party', { placeholder: t('eventUi.vendorNamePlaceholder'), required: true, full: true })}
            <label>{t('eventUi.workType')}<select name="category" defaultValue="" required><option value="">{t('eventUi.chooseCategory')}</option>{['मंडप व स्टेज','गणेश मूर्ती','साऊंड व रोषणाई','फुलांची सजावट','महाप्रसाद जेवण','इतर'].map(x=><option key={x}>{x}</option>)}</select></label>
            {input(t('eventUi.phone'), 'phone', { type: 'tel', placeholder: '+९१' })}
            {input(t('eventUi.paidRupees'), 'paidDisplay', { type: 'number', placeholder: '०', required: true, onChange: setPaid })}
            {input(t('eventUi.dueRupees'), 'dueDisplay', { type: 'number', placeholder: '०', required: true, onChange: setDue })}
            <div className="event-total-box event-form-full"><span><Calculator size={20}/> {t('eventUi.totalContract')}</span><b>₹ {Number(amount || 0).toLocaleString('en-IN')}</b></div>
            <label className="event-form-full">{t('eventUi.paymentMethod')}<div className="event-method-select">{(['upi','cash','bank'] as const).map(m=><button type="button" key={m} className={method===m?'selected':''} onClick={()=>setMethod(m)}>{t(`mode.${m}`)}</button>)}</div></label>
            <label className="event-form-full">{t('eventUi.notes')}<textarea name="description" rows={3} /></label>
          </>}
        </div>
        <footer><button type="button" className="event-secondary" onClick={onClose}>{t('cancel')}</button><button className="event-primary" disabled={busy}><Check size={17}/>{kind==='income'?t('eventUi.saveIncome'):kind==='expense'?t('eventUi.saveExpense'):t('eventUi.saveVendor')}</button></footer>
      </form>
    </section>
  </div>;
}
