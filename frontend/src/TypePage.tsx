import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Art, TYPES, pick } from './types';

export default function TypePage({ loggedIn }: { loggedIn: boolean }) {
  const k = useParams().key ?? '';
  const { t, i18n } = useTranslation();
  if (!Object.hasOwn(TYPES, k)) return <Navigate to="/" />;
  const type = TYPES[k];
  return (
    <div className="space-y-6">
      <Link to="/" className="text-accent">← {t('back')}</Link>
      <Art key={k} k={k} className="h-56 rounded-2xl md:h-72" />
      <div><h1 className="text-3xl font-bold">{t(`cat.${k}`)}</h1><p className="text-lg text-slate-600">{pick(type.about, i18n.language)}</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="panel border-t-4 border-t-green-600"><h2 className="font-bold">{t('income')}</h2><p>{pick(type.income, i18n.language)}</p></div>
        <div className="panel border-t-4 border-t-red-600"><h2 className="font-bold">{t('expense')}</h2><p>{pick(type.expense, i18n.language)}</p></div>
      </div>
      <h2 className="text-2xl font-bold">{t('how')}</h2>
      <ol className="list-inside list-decimal space-y-2 panel">{[1, 2, 3, 4].map(n => <li key={n}>{t(`flow${n}`)}</li>)}</ol>
      <h2 className="text-2xl font-bold">{t('features')}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">{[1, 2, 3, 4, 5, 6].map(n => <li key={n} className="panel">✅ {t(`feature${n}`)}</li>)}</ul>
      <Link className="btn inline-block" to={loggedIn ? `/?type=${k}` : '/register'}>{t(loggedIn ? 'create' : 'register')}</Link>
    </div>
  );
}
