import { useState } from 'react';
import { Check, Printer, RotateCcw, Share2, Wrench, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Entry, paidOf, useMoney } from './Money';
import './event-page.css';

const colors = ['#b84a0c', '#7e22ce', '#0f8b8d', '#c45a0b', '#a30f3e', '#20262e'];
type Props = { event: any; entries: Entry[]; onClose: () => void };

export default function ReceiptDesigner({ event, entries, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const latest = entries.find(e => e.kind === 'income' && e.receiptNo);
  const [color, setColor] = useState(colors[0]);
  const [layout, setLayout] = useState('classic');
  const [include, setInclude] = useState({ words: true, mode: true, qr: true, seal: true, signature: true, duplicate: false });
  const setPart = (key: keyof typeof include) => setInclude(current => ({ ...current, [key]: !current[key] }));
  return <div className="event-modal-backdrop event-receipt-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className="event-receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-designer-title">
      <header><span className="event-receipt-icon"><Wrench size={23}/></span><div><h2 id="receipt-designer-title">{t('eventUi.receiptDesigner')}</h2><p>{event.name} · {t('eventUi.digitalAndPrintReceipt')}</p></div><button type="button" className="event-icon-button" onClick={()=>setInclude({words:true,mode:true,qr:true,seal:true,signature:true,duplicate:false})} aria-label={t('eventUi.reset')}><RotateCcw size={20}/></button><button type="button" className="event-icon-button" onClick={onClose} aria-label={t('eventUi.close')}><X size={22}/></button></header>
      <div className="event-receipt-body">
        <div className={`event-receipt-preview ${layout}`} style={{ '--receipt-color': color } as React.CSSProperties}>
          <div className="event-preview-top"><span>● {t('eventUi.livePreview')}</span><span>#{latest?.receiptNo ? new Intl.NumberFormat(`${i18n.language}-IN`).format(latest.receiptNo) : '—'} · {latest?.party ?? t('eventUi.noReceiptYet')}</span></div>
          <article className="event-preview-paper"><header><div><small>{t('eventUi.greeting')}</small><h3>{event.venue || t('eventUi.organizationName')}</h3><b>{event.name}</b></div><span>{t('receipt')}</span></header>
            {latest ? <><div className="event-preview-meta">{t('receipt')} क्र. #{latest.receiptNo} · {t('eventUi.recordNumber')} · {new Intl.DateTimeFormat(`${i18n.language}-IN`,{day:'2-digit',month:'short',year:'numeric'}).format(new Date((latest as any).entryDate ?? new Date()))}</div><div className="event-preview-person"><div><small>{t('eventUi.payerName')}</small><strong>{latest.party}</strong>{latest.phone&&<span>{latest.phone}</span>}</div><div><small>{t('eventUi.receivedAmount')}</small><strong>{money(paidOf(latest))}</strong><span>{t('eventUi.paidInFull')}</span></div></div>
              {include.words&&<p className="event-preview-words">{t('eventUi.amountWordsNote')}</p>}{include.mode&&<p className="event-preview-method">{t('eventUi.paymentMethod')}: {latest.payments.map(p=>t(`mode.${p.mode}`)).join(', ')}</p>}</>
              : <p className="event-preview-empty">{t('eventUi.noReceiptYet')}</p>}
            <footer>{include.qr&&<span className="event-preview-qr">QR</span>}{include.seal&&<span className="event-preview-seal">{event.venue || t('eventUi.organizationName')}</span>}{include.signature&&<span>{t('eventUi.treasurerSignature')}</span>}</footer>
          </article>
        </div>
        <section className="event-designer-options"><h3>१. {t('eventUi.receiptLayout')}</h3><div className="event-layout-options">{[['classic','▤',t('eventUi.classic')],['modern','▥',t('eventUi.modern')],['thermal','▣',t('eventUi.thermal')]].map(([v,icon,label])=><button type="button" key={v} className={layout===v?'selected':''} onClick={()=>setLayout(v)}><b>{icon}</b>{label}</button>)}</div></section>
        <section className="event-designer-options"><h3>२. {t('eventUi.eventColor')}</h3><div className="event-color-options">{colors.map(c=><button type="button" key={c} style={{background:c}} className={color===c?'selected':''} aria-label={c} onClick={()=>setColor(c)}/>)}</div></section>
        <section className="event-designer-options"><h3>३. {t('eventUi.receiptElements')}</h3><div className="event-receipt-toggles">{([['words','eventUi.amountInWords'],['mode','eventUi.paymentMethod'],['qr','eventUi.qrCode'],['seal','eventUi.organizationSeal'],['signature','eventUi.treasurerSignature'],['duplicate','eventUi.duplicateCopy']] as const).map(([key,label])=><label key={key}><input type="checkbox" checked={include[key]} onChange={()=>setPart(key)}/><span>{t(label)}</span><Check size={15}/></label>)}</div></section>
      </div>
      <footer><button className="event-whatsapp" onClick={()=>latest&&window.open(`https://wa.me/?text=${encodeURIComponent(`${event.name} · ${t('receipt')} #${latest.receiptNo} · ${latest.party} · ${money(paidOf(latest))}`)}`,'_blank','noopener,noreferrer')}><Share2 size={17}/>{t('eventUi.shareOnWhatsApp')}</button><button className="event-primary" onClick={()=>window.print()}><Printer size={17}/>{t('eventUi.printPdf')}</button><button className="event-secondary" onClick={onClose}>{t('cancel')}</button></footer>
    </section>
  </div>;
}
