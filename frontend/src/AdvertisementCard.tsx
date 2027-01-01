import { useTranslation } from 'react-i18next';

export type PublicAd = { _id: string; title: string; message: string; linkLabel: string; linkUrl: string; imageDataUrl: string };

export default function AdvertisementCard({ ad }: { ad: PublicAd }) {
  const { t } = useTranslation();
  const content = <>
    {ad.imageDataUrl && <img src={ad.imageDataUrl} alt={ad.title || ''} className={ad.title || ad.message || ad.linkUrl ? 'h-14 w-full object-cover sm:h-24 md:h-28' : 'block h-auto max-h-72 w-full object-contain sm:max-h-96'} />}
    {(ad.title || ad.message || ad.linkUrl) && <div className="flex flex-col gap-2.5 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
      <div className="min-w-0">
        <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">{t('landing.announcement')}</span>
        {ad.title && <h2 className="mt-0.5 break-words text-sm font-semibold text-slate-800">{ad.title}</h2>}
        {ad.message && <p className="mt-1 break-words text-sm leading-5 text-slate-600">{ad.message}</p>}
      </div>
      {ad.linkUrl && <span className="inline-flex min-h-9 w-fit shrink-0 items-center rounded-lg bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-800 sm:min-h-10 sm:py-2">{ad.linkLabel || t('landing.openAnnouncement')} <span aria-hidden="true" className="ml-2">&rarr;</span></span>}
    </div>}
  </>;
  const style = 'block min-w-0 overflow-hidden rounded-xl border border-teal-100 bg-white shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-accent';
  return ad.linkUrl
    ? <a href={ad.linkUrl} target={ad.linkUrl.startsWith('/') ? undefined : '_blank'} rel={ad.linkUrl.startsWith('/') ? undefined : 'noreferrer'} aria-label={`${ad.title} - ${t('landing.openAnnouncement')}`} className={style}>{content}</a>
    : <article className={style}>{content}</article>;
}
