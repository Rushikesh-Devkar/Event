import { useTranslation } from 'react-i18next';

export type PublicAd = { _id: string; title: string; message: string; linkLabel: string; linkUrl: string; imageDataUrl: string };

export default function AdvertisementCard({ ad }: { ad: PublicAd }) {
  const { t } = useTranslation();
  const content = <img src={ad.imageDataUrl} alt={ad.title || ''} className="block h-auto max-h-72 w-full object-contain sm:max-h-96" />;
  const style = 'block min-w-0 overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-accent';
  return ad.linkUrl
    ? <a href={ad.linkUrl} target={ad.linkUrl.startsWith('/') ? undefined : '_blank'} rel={ad.linkUrl.startsWith('/') ? undefined : 'noreferrer'} aria-label={`${ad.title} - ${t('landing.openAnnouncement')}`} className={style}>{content}</a>
    : <article className={style}>{content}</article>;
}
