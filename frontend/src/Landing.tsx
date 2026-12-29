import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReceiptText, Store, Users, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Art, TYPES, pick } from './types';

export default function Landing({ loggedIn = false }: { loggedIn?: boolean }) {
  const { t, i18n } = useTranslation();
  const features = [
    { icon: ReceiptText, title: t('landing.featureCollectionTitle'), text: t('landing.featureCollectionText') },
    { icon: Store, title: t('landing.featureExpenseTitle'), text: t('landing.featureExpenseText') },
    { icon: Users, title: t('landing.featureMembersTitle'), text: t('landing.featureMembersText') },
    { icon: ShieldCheck, title: t('landing.featureReportTitle'), text: t('landing.featureReportText') },
  ];

  return (
    <div className="-mx-4 -mt-4 overflow-hidden">
      <section className="relative px-4 py-12 text-center sm:px-6 sm:py-16 md:px-10 md:py-20 lg:min-h-[560px] lg:flex lg:flex-col lg:justify-center">
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(120deg,#dff3f1_0%,#eff9f8_45%,#ffffff_100%)]" />
        <p className="mx-auto mb-5 w-fit max-w-[calc(100%-2rem)] rounded-full border border-teal-100 bg-white/90 px-4 py-2 text-sm font-medium text-teal-800 shadow-sm sm:text-base">
          <span className="mr-2 inline-block size-2 rounded-full bg-accent align-middle" />{t('landing.heroBadge')}
        </p>
        <h1 className="mx-auto max-w-4xl text-3xl font-bold leading-[1.15] text-ink sm:text-4xl md:text-6xl lg:text-[66px]">{t('landing.heroHeading')}</h1>
        <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 md:text-lg">{t('landing.heroText')}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/register" className="w-full rounded-xl bg-accent px-6 py-3.5 font-semibold text-white shadow-sm transition hover:bg-teal-700 sm:w-auto">{t('landing.startFree')} <span aria-hidden="true">→</span></Link>
          <Link to="/login" className="w-full rounded-xl border border-slate-300 bg-white px-6 py-3.5 font-semibold text-ink shadow-sm transition hover:border-accent hover:text-accent sm:w-auto">{t('landing.login')}</Link>
        </div>
        <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm font-medium text-slate-700 md:text-base">
          {[t('landing.checkReceipt'), t('landing.checkTransparent'), t('landing.checkLanguages')].map(item => (
            <span key={item} className="flex items-center gap-2"><CheckCircle2 size={18} className="text-accent" />{item}</span>
          ))}
        </div>
      </section>

      <section id="features" className="scroll-mt-24 px-6 py-14 md:px-10 lg:px-16">
        <p className="mb-2 text-sm font-bold text-accent">{t('landing.featuresLabel')}</p>
        <h2 className="max-w-3xl text-2xl font-bold leading-tight text-slate-800 md:text-3xl">{t('landing.featuresHeading')}</h2>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title} className="flex min-h-56 flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,0.03)]">
              <span className="mb-5 flex size-12 items-center justify-center rounded-xl bg-teal-100 text-accent"><Icon size={24} strokeWidth={1.8} /></span>
              <h3 className="text-base font-bold text-slate-800">{title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-600">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="events" className="scroll-mt-24 px-6 pb-14 md:px-10 lg:px-16">
        <h2 className="text-2xl font-bold">{t('forWhom')}</h2>
        <p className="mb-4 mt-1 text-slate-600">{t('tapType')}</p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Object.keys(TYPES).map(k => (
            <Link key={k} to={`/types/${k}`} className="overflow-hidden rounded-2xl bg-white shadow transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-accent">
              <Art k={k} className="h-32" />
              <div className="p-3"><h3 className="break-words font-bold">{t(`cat.${k}`)}</h3><p className="break-words text-sm text-slate-500">{pick(TYPES[k].expense, i18n.language)}</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 px-6 pb-14 md:px-10 lg:px-16">
        <h2 className="mb-3 text-2xl font-bold">{t('how')}</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {[1, 2, 3].map(n => <li key={n} className="panel flex gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-haldi font-bold">{n}</span>{t(`step${n}`)}</li>)}
        </ol>
      </section>

      <section className="px-6 pb-12 md:px-10 lg:px-16">
        <div className="rounded-2xl bg-[linear-gradient(135deg,#202c4a,#242f4e)] px-6 py-12 text-center text-white shadow-lg md:py-14">
          <h2 className="mx-auto max-w-4xl text-2xl font-bold leading-tight md:text-4xl">{t('landing.ctaHeading')}</h2>
          <p className="mt-4 text-sm text-slate-300 md:text-base">{t('landing.ctaText')}</p>
          <Link to={loggedIn ? '/my-events' : '/register'} className="mt-7 inline-flex rounded-xl bg-accent px-6 py-3.5 font-semibold text-white transition hover:bg-teal-600">{t('landing.ctaButton')} <span className="ml-2" aria-hidden="true">→</span></Link>
        </div>
      </section>

      <footer className="flex flex-col items-center gap-6 bg-[linear-gradient(135deg,#263a59,#202c4a)] px-6 py-8 text-center text-slate-300 md:flex-row md:items-center md:justify-between md:px-10 md:text-left lg:px-16">
        <div className="flex items-center gap-3">
          <img src="/eventkhata-icon.svg" alt="" className="size-10 rounded-lg" />
          <div><p className="font-bold text-white">EventKhata</p><p className="text-xs">{t('landing.copyright')}</p></div>
        </div>
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm md:justify-start" aria-label={t('landing.footerNavigation')}>
          <a href="#features" className="hover:text-white">{t('landing.footerFeatures')}</a>
          <a href="#events" className="hover:text-white">{t('landing.footerEvents')}</a>
          <span className="cursor-not-allowed text-slate-500" aria-disabled="true">{t('landing.footerSupport')}</span>
          <Link to="/login" className="hover:text-white">{t('landing.footerLogin')}</Link>
        </nav>
      </footer>
    </div>
  );
}
