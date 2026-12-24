import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Art, TYPES, pick } from './types';

export default function Landing() {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-12 py-4">
      <section className="rounded-3xl bg-gradient-to-br from-ink via-ink to-teal-800 px-6 py-12 text-center text-white shadow-xl">
        <p className="mx-auto mb-3 w-fit rounded-full bg-white/10 px-4 py-1 text-haldi">📒 {t('what')}</p>
        <h1 className="text-3xl font-bold leading-snug md:text-5xl">{t('hero')}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-slate-200">{t('heroText')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="btn !bg-haldi !text-ink">{t('register')}</Link>
          <Link to="/login" className="rounded-md border border-white px-4 py-2">{t('login')}</Link>
        </div>
      </section>
      <section>
        <h2 className="text-2xl font-bold">{t('forWhom')}</h2>
        <p className="mb-4 text-slate-600">{t('tapType')}</p>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {Object.keys(TYPES).map(k => (
            <Link key={k} to={`/types/${k}`} className="overflow-hidden rounded-2xl bg-white shadow transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-accent">
              <Art k={k} className="h-32" />
              <div className="p-3"><h3 className="font-bold">{t(`cat.${k}`)}</h3><p className="text-sm text-slate-500">{pick(TYPES[k].expense, i18n.language)}</p></div>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-2xl font-bold">{t('how')}</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {[1, 2, 3].map(n => <li key={n} className="panel flex gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-haldi font-bold">{n}</span>{t(`step${n}`)}</li>)}
        </ol>
      </section>
    </div>
  );
}
