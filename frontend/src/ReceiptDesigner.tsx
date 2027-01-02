import { ChangeEvent, useRef, useState } from 'react';
import { Check, Download, ImagePlus, Printer, RotateCcw, Share2, Wrench, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Entry } from './Money';
import { createReceiptImage, defaultReceiptSettings, downloadReceiptImage, eventArtwork, openDonorWhatsAppWithReceipt, ReceiptPaper, ReceiptSettings } from './ReceiptPaper';
import './event-page.css';

const colors = ['#b84a0c', '#7e22ce', '#0f8b8d', '#c45a0b', '#a30f3e', '#20262e'];
type Props = {
  event: any;
  entries: Entry[];
  onClose: () => void;
  onSave: (settings: ReceiptSettings) => Promise<void>;
  canCustomize: boolean;
  saving: boolean;
  error: string;
};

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
        const scale = Math.min(1, 1500 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('imageRead'));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.8, 0.65, 0.5, 0.38]) {
          const result = canvas.toDataURL('image/webp', quality);
          if (result.length <= 1_200_000) return resolve(result);
        }
        reject(new Error('imageSize'));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ReceiptDesigner({ event, entries, onClose, onSave, canCustomize, saving, error }: Props) {
  const { t, i18n } = useTranslation();
  const latest = entries.find(entry => entry.kind === 'income' && entry.receiptNo && !entry.cancelReason);
  const [settings, setSettings] = useState<ReceiptSettings>(() => defaultReceiptSettings(event));
  const [imageError, setImageError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const receiptPaperRef = useRef<HTMLElement>(null);
  const update = (patch: Partial<ReceiptSettings>) => setSettings(current => ({ ...current, ...patch }));
  const setPart = (key: keyof ReceiptSettings['include']) => update({ include: { ...settings.include, [key]: !settings.include[key] } });
  const setImage = async (e: ChangeEvent<HTMLInputElement>, field: 'eventImageDataUrl' | 'sponsorLogoDataUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      update({ [field]: await compressImage(file) });
      setImageError('');
    } catch (reason) {
      setImageError(t(`eventUi.${reason instanceof Error ? reason.message : 'imageRead'}`));
      e.target.value = '';
    }
  };
  const createFile = async () => {
    if (!receiptPaperRef.current || !latest) return null;
    return createReceiptImage(receiptPaperRef.current, latest.receiptNo);
  };
  const downloadReceipt = async () => {
    setActionBusy(true);
    setActionMessage('');
    try {
      const file = await createFile();
      if (file) downloadReceiptImage(file);
    } catch {
      setActionMessage(t('eventUi.receiptImageExportFailed'));
    } finally {
      setActionBusy(false);
    }
  };
  const shareReceipt = async () => {
    setActionBusy(true);
    setActionMessage('');
    try {
      if (!latest || !receiptPaperRef.current) return;
      const message = `${event.name} · ${t('receipt')} #${latest.receiptNo} · ${latest.party}`;
      await openDonorWhatsAppWithReceipt(receiptPaperRef.current, latest.receiptNo, latest.phone, message);
      setActionMessage(t('eventUi.receiptChatAttachInstructions'));
    } catch (reason) {
      setActionMessage(t(reason instanceof Error && reason.message === 'receiptDonorPhoneMissing' ? 'eventUi.receiptDonorPhoneMissing' : 'eventUi.receiptImageExportFailed'));
    } finally {
      setActionBusy(false);
    }
  };
  return <div className="event-modal-backdrop event-receipt-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="event-receipt-modal" role="dialog" aria-modal="true" aria-labelledby="receipt-designer-title">
      <header><span className="event-receipt-icon"><Wrench size={23}/></span><div><h2 id="receipt-designer-title">{t('eventUi.receiptDesigner')}</h2><p>{event.name} · {t('eventUi.digitalAndPrintReceipt')}</p></div><button type="button" className="event-icon-button" onClick={() => setSettings(defaultReceiptSettings(event))} aria-label={t('eventUi.reset')}><RotateCcw size={20}/></button><button type="button" className="event-icon-button" onClick={onClose} aria-label={t('eventUi.close')}><X size={22}/></button></header>
      <div className="event-receipt-body">
        <div className={`event-receipt-preview ${settings.layout}`} style={{ '--receipt-color': settings.color } as React.CSSProperties}>
          <div className="event-preview-top"><span>● {t('eventUi.livePreview')}</span><span>#{latest?.receiptNo ? new Intl.NumberFormat(`${i18n.language}-IN`).format(latest.receiptNo) : '—'} · {latest?.party ?? t('eventUi.noReceiptYet')}</span></div>
          {latest ? <ReceiptPaper ref={receiptPaperRef} event={event} entry={latest} settings={settings}/> : <p className="event-preview-empty">{t('eventUi.noReceiptYet')}</p>}
        </div>
        <section className="event-designer-options"><h3>१. {t('eventUi.receiptLayout')}</h3><div className="event-layout-options">{[['classic','▤',t('eventUi.classic')],['modern','▥',t('eventUi.modern')],['thermal','▣',t('eventUi.thermal')]].map(([value, icon, label])=><button type="button" key={value} disabled={!canCustomize} className={settings.layout===value?'selected':''} onClick={()=>update({layout:value as ReceiptSettings['layout']})}><b>{icon}</b>{label}</button>)}</div></section>
        <section className="event-designer-options"><h3>२. {t('eventUi.eventColor')}</h3><div className="event-color-options">{colors.map(color=><button type="button" key={color} disabled={!canCustomize} style={{background:color}} className={settings.color===color?'selected':''} aria-label={color} onClick={()=>update({color})}/>)}
          <label className="receipt-custom-color">{t('eventUi.customColor')}<input type="color" value={settings.color} disabled={!canCustomize} onChange={e=>update({color:e.target.value})}/></label>
        </div></section>
        <section className="event-designer-options"><h3>३. {t('eventUi.receiptDetails')}</h3>
          <div className="receipt-settings-fields">
            <label>{t('eventUi.mandalName')}<input value={settings.mandalName} disabled={!canCustomize} onChange={e=>update({mandalName:e.target.value})}/></label>
            <label>{t('eventUi.organizerName')}<input placeholder={latest?.receivedBy?.name || t('eventUi.defaultFromAccount')} value={settings.organizerName} disabled={!canCustomize} onChange={e=>update({organizerName:e.target.value})}/></label>
            <label>{t('eventUi.organizerMobile')}<input type="tel" placeholder={latest?.receivedBy?.mobile || ''} value={settings.organizerMobile} disabled={!canCustomize} onChange={e=>update({organizerMobile:e.target.value})}/></label>
            <label>{t('eventUi.mandalAddress')}<input value={settings.address} disabled={!canCustomize} onChange={e=>update({address:e.target.value})}/></label>
            <label>{t('eventUi.sponsorName')}<input value={settings.sponsorName} disabled={!canCustomize} onChange={e=>update({sponsorName:e.target.value})}/></label>
          </div>
        </section>
        <section className="event-designer-options"><h3>४. {t('eventUi.imagesAndLogos')}</h3>
          <div className="receipt-upload-grid">
            <div><label><span><ImagePlus size={16}/>{t('eventUi.eventPhoto')}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={!canCustomize} onChange={e=>void setImage(e,'eventImageDataUrl')}/></label>{eventArtwork(event,settings)&&<img src={eventArtwork(event,settings)} alt={t('eventUi.eventPhoto')}/>}<button type="button" disabled={!canCustomize} onClick={()=>update({eventImageDataUrl:''})}>{t('eventUi.useEventPhoto')}</button></div>
            <div><label><span><ImagePlus size={16}/>{t('eventUi.sponsorLogo')}</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={!canCustomize} onChange={e=>void setImage(e,'sponsorLogoDataUrl')}/></label><img src={settings.sponsorLogoDataUrl || '/eventkhata-logo.svg'} alt={t('eventUi.sponsorLogo')}/><button type="button" disabled={!canCustomize} onClick={()=>update({sponsorLogoDataUrl:''})}>{t('eventUi.useEventKhataLogo')}</button></div>
          </div>
          {imageError && <p role="alert" className="event-error">{imageError}</p>}
        </section>
        <section className="event-designer-options"><h3>५. {t('eventUi.receiptElements')}</h3><div className="event-receipt-toggles">{([['words','eventUi.amountInWords'],['mode','eventUi.paymentMethod'],['seal','eventUi.organizationSeal'],['signature','eventUi.treasurerSignature'],['duplicate','eventUi.duplicateCopy']] as const).map(([key,label])=><label key={key}><input type="checkbox" disabled={!canCustomize} checked={settings.include[key]} onChange={()=>setPart(key)}/><span>{t(label)}</span><Check size={15}/></label>)}</div></section>
        {error && <p role="alert" className="event-error">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
        {actionMessage && <p role="status" className="event-receipt-action-message">{actionMessage}</p>}
      </div>
      <footer>{latest&&<button className="event-whatsapp" disabled={actionBusy} onClick={()=>void shareReceipt()}><Share2 size={17}/>{t('eventUi.sendOnWhatsApp')}</button>}{canCustomize&&<button className="event-primary" disabled={saving} onClick={()=>void onSave(settings)}><Check size={17}/>{saving?t('eventUi.savingReceiptDesign'):t('eventUi.saveReceiptDesign')}</button>}{latest&&<button className="event-primary" disabled={actionBusy} onClick={()=>void downloadReceipt()}><Download size={17}/>{t('eventUi.downloadImage')}</button>}<button className="event-secondary" onClick={()=>window.print()}><Printer size={17}/>{t('eventUi.printPdf')}</button><button className="event-secondary" onClick={onClose}>{t('cancel')}</button></footer>
    </section>
  </div>;
}
