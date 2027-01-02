import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Entry, paidOf, useMoney } from './Money';

export type ReceiptSettings = {
  mandalName: string;
  organizerName: string;
  organizerMobile: string;
  address: string;
  sponsorName: string;
  sponsorLogoDataUrl: string;
  eventImageDataUrl: string;
  color: string;
  layout: 'classic' | 'modern' | 'thermal';
  include: { words: boolean; mode: boolean; qr: boolean; seal: boolean; signature: boolean; duplicate: boolean };
};

export const defaultReceiptSettings = (event: any): ReceiptSettings => ({
  mandalName: event.receiptSettings?.mandalName ?? event.name ?? '',
  organizerName: event.receiptSettings?.organizerName ?? '',
  organizerMobile: event.receiptSettings?.organizerMobile ?? '',
  address: event.receiptSettings?.address ?? event.venue ?? '',
  sponsorName: event.receiptSettings?.sponsorName ?? '',
  sponsorLogoDataUrl: event.receiptSettings?.sponsorLogoDataUrl ?? '',
  eventImageDataUrl: event.receiptSettings?.eventImageDataUrl ?? '',
  color: event.receiptSettings?.color ?? '#b84a0c',
  layout: event.receiptSettings?.layout ?? 'classic',
  include: { words: true, mode: true, qr: false, seal: true, signature: true, duplicate: false, ...event.receiptSettings?.include },
});

export const eventArtwork = (event: any, settings: ReceiptSettings) => settings.eventImageDataUrl || ({
  ganesh: '/types/ganesh.jpg',
  navratri: '/types/navratri.jpg',
  wedding: '/types/wedding.jpg',
  college: '/types/college.jpg',
}[event.category as string] ?? '');

export const whatsappPhone = (phone?: string) => {
  const digits = phone?.replace(/\D/g, '') ?? '';
  const national = digits.startsWith('0') && digits.length === 11 ? digits.slice(1) : digits;
  return national.length === 10 ? `91${national}` : national;
};

export async function createReceiptImage(element: HTMLElement, receiptNo?: number): Promise<File> {
  await document.fonts.ready;
  const { toBlob } = await import('html-to-image');
  const blob = await toBlob(element, { backgroundColor: '#ffffff', cacheBust: true, pixelRatio: 2 });
  if (!blob) throw new Error('receiptImageExportFailed');
  return new File([blob], `receipt-${receiptNo ?? 'event'}.png`, { type: blob.type || 'image/png' });
}

export function downloadReceiptImage(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function openDonorWhatsAppWithReceipt(
  element: HTMLElement,
  receiptNo: number | undefined,
  phone: string | undefined,
  message: string,
) {
  const recipient = whatsappPhone(phone);
  if (!recipient) throw new Error('receiptDonorPhoneMissing');
  const chatWindow = window.open('about:blank', '_blank');
  try {
    const file = await createReceiptImage(element, receiptNo);
    downloadReceiptImage(file);
    const url = `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
    if (chatWindow) chatWindow.location.href = url;
    else window.location.href = url;
  } catch (error) {
    chatWindow?.close();
    throw error;
  }
}

function numberWords(value: number): string {
  const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  if (value < 20) return ones[value];
  if (value < 100) return `${tens[Math.floor(value / 10)]}${value % 10 ? `-${ones[value % 10]}` : ''}`;
  const scales: [number, string][] = [[10_000_000, 'crore'], [100_000, 'lakh'], [1_000, 'thousand'], [100, 'hundred']];
  const scale = scales.find(([size]) => value >= size);
  if (!scale) return '';
  const count = Math.floor(value / scale[0]);
  const remainder = value % scale[0];
  return `${numberWords(count)} ${scale[1]}${remainder ? ` ${numberWords(remainder)}` : ''}`;
}

function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const cents = paise % 100;
  return `${numberWords(rupees)} rupees${cents ? ` and ${numberWords(cents)} paise` : ''} only`;
}

export const ReceiptPaper = forwardRef<HTMLElement, { event: any; entry: Entry; settings: ReceiptSettings }>(function ReceiptPaper({ event, entry, settings }, ref) {
  const { t, i18n } = useTranslation();
  const money = useMoney();
  const paymentDate = entry.payments[entry.payments.length - 1]?.date ?? entry.entryDate ?? entry.createdAt;
  const date = paymentDate
    ? new Intl.DateTimeFormat(`${i18n.language}-IN`, { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(paymentDate))
    : '—';
  const year = paymentDate ? new Date(paymentDate).getFullYear() : event.startDate ? new Date(event.startDate).getFullYear() : new Date().getFullYear();
  const organizerName = settings.organizerName || entry.receivedBy?.name || '—';
  const organizerMobile = settings.organizerMobile || entry.receivedBy?.mobile || '';
  const logo = settings.sponsorLogoDataUrl || '/eventkhata-logo.svg';
  const artwork = eventArtwork(event, settings);
  return <article ref={ref} className={`event-preview-paper ${settings.layout}`} style={{ '--receipt-color': settings.color } as React.CSSProperties}>
    {artwork && <div className="receipt-artwork"><img src={artwork} alt={t('eventUi.receiptArtwork')} /></div>}
    <header className="receipt-heading">
      <img className="receipt-logo" src={logo} alt={settings.sponsorName || 'EventKhata'} />
      <div className="receipt-heading-copy">
        <small>{t('eventUi.greeting')}</small>
        <h3>{settings.mandalName || event.name}</h3>
        <b>{event.name}{year ? ` · ${year}` : ''}</b>
        {settings.address && <span>{settings.address}</span>}
        {settings.sponsorName && <span>{t('eventUi.sponsoredBy')}: {settings.sponsorName}</span>}
      </div>
      <span className="receipt-title">{t('receipt')}</span>
    </header>
    <div className="receipt-number-row">
      <span>{t('eventUi.receiptNumber')}: <b>#{entry.receiptNo ? new Intl.NumberFormat(`${i18n.language}-IN`).format(entry.receiptNo) : '—'}</b></span>
      <span>{t('eventUi.receiptDate')}: <b>{date}</b></span>
    </div>
    <div className="receipt-details">
      <div><small>{t('eventUi.donorName')}</small><strong>{entry.party}</strong></div>
      {entry.phone && <div><small>{t('eventUi.mobileNumber')}</small><strong>{entry.phone}</strong></div>}
      <div><small>{t('eventUi.receivedAmount')}</small><strong className="receipt-amount">{money(paidOf(entry))}</strong></div>
      {settings.include.mode && <div><small>{t('eventUi.paymentMethod')}</small><strong>{entry.payments.map(payment => t(`mode.${payment.mode}`)).join(', ') || '—'}</strong></div>}
      {entry.referenceNo && <div><small>{t('eventUi.referenceNumber')}</small><strong>{entry.referenceNo}</strong></div>}
      <div><small>{t('eventUi.receivedBy')}</small><strong>{organizerName}{organizerMobile ? ` · ${organizerMobile}` : ''}</strong></div>
    </div>
    {settings.include.words && <p className="receipt-thanks"><b>{t('eventUi.amountInWords')}:</b> {amountInWords(paidOf(entry))}</p>}
    <p className="receipt-thanks">{t('eventUi.donationThankYou')}</p>
    <footer className="receipt-footer">
      {settings.include.seal && <span className="event-preview-seal">{settings.mandalName || event.name}</span>}
      {settings.include.signature && <span className="receipt-signature">{t('eventUi.authorizedSignature')}</span>}
    </footer>
    {settings.include.duplicate && <div className="receipt-copy-label">{t('eventUi.duplicateCopy')}</div>}
  </article>;
});
