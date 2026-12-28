import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from './api';

export default function AuthPage({ isRegister, onDone }: { isRegister?: boolean; onDone: () => Promise<void> }) {
  const { t, i18n } = useTranslation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f.email || !f.password || (isRegister && (!f.name || !f.terms))) return setError('required');
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setError('email');
    if (isRegister && !/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(f.password)) return setError('weak');
    if (isRegister && f.password !== f.confirm) return setError('mismatch');
    setBusy(true); setError('');
    try {
      await api(isRegister ? '/auth/register' : '/auth/login', 'POST',
        isRegister ? { name: f.name, email: f.email, password: f.password, acceptTerms: true, language: i18n.language }
                   : { email: f.email, password: f.password });
      await onDone();
    } catch (err: any) { setError(err.code ?? 'UNKNOWN'); setBusy(false); }
  }
  const field = (name: string, type = 'text') => (
    <label className="block">{t(name)}<span className="flex gap-2"><input name={name} type={type === 'password' && show ? 'text' : type} />{name === 'password' && <button type="button" aria-pressed={show} aria-label={t('password')} onClick={() => setShow(!show)}>👁</button>}</span></label>
  );
  return (
    <div className="grid overflow-hidden rounded-2xl shadow-lg md:grid-cols-2">
    <aside className="space-y-4 bg-ink p-8 text-white"><h2 className="text-3xl font-bold">{t('hero')}</h2><p className="text-slate-300">{t('heroText')}</p>{[1, 3, 4].map(n => <p key={n}>✅ {t(`feature${n}`)}</p>)}</aside>
    <form noValidate onSubmit={submit} className="space-y-4 bg-white p-8">
      <h1 className="text-xl font-bold">{t('tagline')}</h1>
      {isRegister && field('name')}
      {field('email', 'email')}
      {field('password', 'password')}
      {isRegister && field('confirm', 'password')}
      {isRegister && <label className="flex gap-2"><input name="terms" type="checkbox" className="!w-auto" />{t('terms')}</label>}
      {error && <p role="alert" className="text-red-700">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
      <button className="btn w-full" disabled={busy}>{t(isRegister ? 'register' : 'login')}</button>
      <Link className="block text-center text-accent" to={isRegister ? '/login' : '/register'}>{t(isRegister ? 'login' : 'register')}</Link>
    </form>
    </div>
  );
}
