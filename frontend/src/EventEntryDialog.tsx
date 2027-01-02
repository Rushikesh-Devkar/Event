import { FormEvent, useMemo, useState } from 'react';
import { CalendarDays, Calculator, Check, ImagePlus, Store, Wallet, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Entry, paidOf } from './Money';
import './event-page.css';

type Kind = 'income' | 'expense' | 'vendor';
type Props = { kind: Kind; event: any; busy: boolean; error: string; initial?: Entry; onClose: () => void; onSubmit: (e: FormEvent<HTMLFormElement>) => Promise<void> };
const MAX_IMAGE_LENGTH = 1_200_000;

function compressImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return Promise.reject(new Error('imageType'));
  if (file.size > 15_000_000) return Promise.reject(new Error('imageSize'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('imageRead'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('imageRead'));
      image.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('imageRead'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.68, 0.54, 0.4]) {
          const result = canvas.toDataURL('image/webp', quality);
          if (result.length <= MAX_IMAGE_LENGTH) return resolve(result);
        }
        reject(new Error('imageSize'));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function EventEntryDialog({ kind, event, busy, error, initial, onClose, onSubmit }: Props) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(initial ? paidOf(initial) === initial.amount ? 'paid' : paidOf(initial) ? 'partial' : 'pending' : 'paid');
  const [paid, setPaid] = useState(initial ? (initial.amount / 100).toString() : '');
  const [editPaid, setEditPaid] = useState(initial ? (paidOf(initial) / 100).toString() : '');
  const [due, setDue] = useState('');
  const [method, setMethod] = useState(initial?.payments[initial.payments.length - 1]?.mode ?? 'upi');
  const [work, setWork] = useState(initial?.category ?? '');
  const [receiptImage, setReceiptImage] = useState(initial?.receiptImageDataUrl ?? '');
  const [purchaseImage, setPurchaseImage] = useState(initial?.purchaseImageDataUrl ?? '');
  const [imageError, setImageError] = useState('');
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const title = initial ? t('eventUi.editEntry') : kind === 'income' ? t('eventUi.newIncome') : kind === 'expense' ? t('eventUi.newExpense') : t('eventUi.newVendor');
  const amount = kind === 'vendor' ? (Number(paid || 0) + Number(due || 0)).toString() : paid;
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    const totalAmount = Number(kind === 'vendor' ? amount : paid) || 0;
    if (kind === 'expense' && totalAmount > 500 && !receiptImage) {
      e.preventDefault();
      setImageError(t('eventUi.receiptRequired'));
      return;
    }
    if (kind === 'expense') {
      const form = e.currentTarget;
      (form.elements.namedItem('receiptImageDataUrl') as HTMLInputElement).value = receiptImage;
      (form.elements.namedItem('purchaseImageDataUrl') as HTMLInputElement).value = purchaseImage;
    }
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
      paidField.value = initial ? editPaid || '0' : status === 'paid' ? (paid || '0') : status === 'pending' ? '0' : paid || '0';
      totalField.value = paid || '0';
    }
    await onSubmit(e);
  };
  const input = (label: string, name: string, opts: { placeholder?: string; type?: string; required?: boolean; full?: boolean; defaultValue?: string; onChange?: (value: string) => void } = {}) => <label className={opts.full ? 'event-form-full' : ''}>{label}<input name={name} type={opts.type ?? 'text'} placeholder={opts.placeholder} required={opts.required} defaultValue={opts.defaultValue} onChange={e=>opts.onChange?.(e.target.value)} /></label>;
  const dateValue = initial?.entryDate ? new Date(initial.entryDate).toISOString().slice(0, 10) : today;
  return <div className="event-modal-backdrop event-form-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="event-entry-modal" role="dialog" aria-modal="true" aria-labelledby="event-entry-title">
      <header><span className="event-detail-icon">{kind === 'vendor' ? <Store size={23}/> : kind === 'income' ? <Wallet size={23}/> : <CalendarDays size={23}/>}</span><div><h2 id="event-entry-title">{title}</h2><p>{event.name} · {initial ? t('eventUi.editEntry') : kind === 'vendor' ? t('eventUi.vendorRecords') : t('eventUi.newRecord')}</p></div><button type="button" className="event-icon-button" onClick={onClose} aria-label={t('eventUi.close')}><X size={22}/></button></header>
      <form onSubmit={handleSubmit}>
        <div className="event-entry-body">
          <input type="hidden" name="kind" value={kind === 'vendor' ? 'expense' : kind}/>
          <input type="hidden" name="total" value={kind === 'vendor' ? amount : paid}/>
          <input type="hidden" name="paid" value={initial ? editPaid : status === 'paid' ? paid : '0'}/>
          <input type="hidden" name="mode" value={method}/>
          {kind === 'expense' && <>
            <input type="hidden" name="receiptImageDataUrl" />
            <input type="hidden" name="purchaseImageDataUrl" />
          </>}
          {kind === 'income' && <>
            {input(t('eventUi.memberOrPayer'), 'party', { placeholder: t('eventUi.memberNamePlaceholder'), required: true, full: true, defaultValue: initial?.party })}
            {input(t('eventUi.phone'), 'phone', { type: 'tel', placeholder: '+९१', defaultValue: initial?.phone })}
            {input(t('eventUi.apartment'), 'category', { placeholder: t('eventUi.apartmentPlaceholder'), defaultValue: initial?.category })}
            {input(t('eventUi.address'), 'address', { full: true, defaultValue: initial?.address })}
            {input(t('eventUi.amountRupees'), 'amountDisplay', { type: 'number', placeholder: '०', required: true, defaultValue: initial ? (initial.amount / 100).toString() : undefined, onChange: setPaid })}
            {initial && input(t('paidNow'), 'paidDisplay', { type: 'number', defaultValue: (paidOf(initial) / 100).toString(), onChange: setEditPaid })}
            <label>{t('eventUi.date')}<input name="entryDate" type="date" defaultValue={dateValue}/></label>
            {!initial && <label>{t('eventUi.status')}<select value={status} onChange={e => setStatus(e.target.value)}><option value="paid">{t('eventUi.paid')}</option><option value="pending">{t('pending')}</option></select></label>}
            {input(t('eventUi.referenceNumber'), 'referenceNo', { defaultValue: initial?.referenceNo })}
            {!initial && <label className="event-form-full">{t('eventUi.paymentMethod')}<div className="event-method-select">{(['upi','cash','bank'] as const).map(m=><button type="button" key={m} className={method===m?'selected':''} onClick={()=>setMethod(m)}>{t(`mode.${m}`)}</button>)}</div></label>}
          </>}
          {kind === 'expense' && <>
            <label className="event-form-full">{t('eventUi.expenseCategory')}<select name="category" value={work} onChange={e => setWork(e.target.value)} required><option value="">{t('eventUi.chooseCategory')}</option>{work&&!['मूर्ती','मंडप','सजावट','लाईट व साऊंड','जेवण','इतर'].includes(work)&&<option value={work}>{work}</option>}{['मूर्ती','मंडप','सजावट','लाईट व साऊंड','जेवण','इतर'].map(x=><option key={x}>{x}</option>)}</select></label>
            {input(t('eventUi.vendorOrRecipient'), 'party', { required: true, full: true, defaultValue: initial?.party })}
            {input(t('eventUi.amountRupees'), 'amountDisplay', { type: 'number', placeholder: '०', required: true, defaultValue: initial ? (initial.amount / 100).toString() : undefined, onChange: setPaid })}
            {initial && input(t('paidNow'), 'paidDisplay', { type: 'number', defaultValue: (paidOf(initial) / 100).toString(), onChange: setEditPaid })}
            <div className="event-form-full event-attachment-fields">
              <p>{t('eventUi.expenseAttachmentsHint')}</p>
              <label>{t('eventUi.receiptPhoto')}<input type="file" accept="image/png,image/jpeg,image/webp" required={Number(paid) > 500 && !receiptImage} onChange={async e=>{setImageError('');const file=e.target.files?.[0];if(!file){setReceiptImage('');return;}try{setReceiptImage(await compressImage(file));}catch(error){setReceiptImage('');setImageError(t(`eventUi.${error instanceof Error ? error.message : 'imageReadError'}`));e.target.value='';}}}/></label>
              {receiptImage && <div className="event-attachment-preview"><img src={receiptImage} alt={t('eventUi.receiptPhoto')}/><button type="button" onClick={()=>setReceiptImage('')}>{t('eventUi.removeAttachment')}</button></div>}
              <label>{t('eventUi.purchasePhoto')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{setImageError('');const file=e.target.files?.[0];if(!file){setPurchaseImage('');return;}try{setPurchaseImage(await compressImage(file));}catch(error){setPurchaseImage('');setImageError(t(`eventUi.${error instanceof Error ? error.message : 'imageReadError'}`));e.target.value='';}}}/></label>
              {purchaseImage && <div className="event-attachment-preview"><img src={purchaseImage} alt={t('eventUi.purchasePhoto')}/><button type="button" onClick={()=>setPurchaseImage('')}>{t('eventUi.removeAttachment')}</button></div>}
              {imageError && <p role="alert" className="event-attachment-error">{imageError}</p>}
            </div>
            <label>{t('eventUi.date')}<input name="entryDate" type="date" defaultValue={dateValue}/></label>
            {!initial && <label>{t('eventUi.status')}<select value={status} onChange={e => setStatus(e.target.value)}><option value="paid">{t('eventUi.paid')}</option><option value="pending">{t('pending')}</option></select></label>}
            {input(t('eventUi.referenceNumber'), 'referenceNo', { defaultValue: initial?.referenceNo })}
            <label className="event-form-full">{t('eventUi.notes')}<textarea name="description" rows={3} defaultValue={initial?.description} /></label>
            {!initial && <label className="event-form-full">{t('eventUi.paymentMethod')}<div className="event-method-select">{(['upi','cash','bank'] as const).map(m=><button type="button" key={m} className={method===m?'selected':''} onClick={()=>setMethod(m)}>{t(`mode.${m}`)}</button>)}</div></label>}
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
        {error && <p role="alert" className="event-attachment-error event-form-full">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
        <footer><button type="button" className="event-secondary" onClick={onClose}>{t('cancel')}</button><button className="event-primary" disabled={busy}><Check size={17}/>{initial?t('eventUi.saveChanges'):kind==='income'?t('eventUi.saveIncome'):kind==='expense'?t('eventUi.saveExpense'):t('eventUi.saveVendor')}</button></footer>
      </form>
    </section>
  </div>;
}
