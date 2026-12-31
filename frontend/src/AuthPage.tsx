import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, ReceiptText, WalletCards, Users, CheckCircle2, Mail, LockKeyhole, UserRound, Globe } from 'lucide-react';
import { api } from './api';

export default function AuthPage({ isRegister, onDone, onLanguageChange }: { isRegister?: boolean; onDone: () => Promise<void>; onLanguageChange: (language: string) => Promise<void> }) {
  const { t, i18n } = useTranslation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!form.email || !form.password || (isRegister && !form.name)) return setError('required');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setError('email');
    if (isRegister && !/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(form.password)) return setError('weak');
    if (isRegister && form.confirmPassword && form.confirmPassword !== form.password) return setError('mismatch');
    if (isRegister && form.confirmPassword && !acceptTerms) return setError('required');
    setBusy(true); setError('');
    try {
      await api(isRegister ? '/auth/register' : '/auth/login', 'POST',
        isRegister
          ? { name: form.name, email: form.email, password: form.password, acceptTerms: true, language: i18n.language }
          : { email: form.email, password: form.password });
      await onDone();
    } catch (err: any) {
      setError(err.code ?? 'UNKNOWN');
      setBusy(false);
    }
  }

  const featureCards = [
    { icon: ReceiptText, title: t('auth.featureReceiptTitle'), text: t('auth.featureReceiptText') },
    { icon: WalletCards, title: t('auth.featureLedgerTitle'), text: t('auth.featureLedgerText') },
    { icon: Users, title: t('auth.featureCommitteeTitle'), text: t('auth.featureCommitteeText') },
  ];

  const illustration = (
    <svg viewBox="0 0 520 260" className="mx-auto h-auto w-full max-w-[260px] xl:max-w-[290px]" role="img" aria-label={t('auth.illustrationLabel')}>
      <defs>
        <linearGradient id="ledgerGlow" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#42c8c5"/><stop offset="1" stopColor="#126d79"/>
        </linearGradient>
      </defs>
      <g opacity=".9">
        <path d="M96 42c16-20 39-32 65-32" fill="none" stroke="#3cc2c0" strokeWidth="3" strokeDasharray="5 8"/>
        <circle cx="87" cy="52" r="4" fill="#f6b73c"/><circle cx="136" cy="25" r="3" fill="#f6b73c"/>
        <circle cx="406" cy="38" r="6" fill="#f6b73c"/><circle cx="430" cy="58" r="3" fill="#f6b73c"/>
      </g>
      <rect x="126" y="58" width="268" height="154" rx="18" fill="#0d172b" stroke="#2a9fa2" strokeWidth="3"/>
      <rect x="150" y="82" width="220" height="106" rx="10" fill="#eefbf9"/>
      <rect x="150" y="82" width="220" height="26" rx="10" fill="url(#ledgerGlow)"/>
      <circle cx="167" cy="95" r="5" fill="#fff"/><rect x="178" y="91" width="58" height="7" rx="3.5" fill="#fff"/><rect x="324" y="91" width="31" height="7" rx="3.5" fill="#b9efec"/>
      {[118, 143, 168].map((y, index) => (
        <g key={y}>
          <circle cx="169" cy={y + 3} r="7" fill={index === 0 ? '#50c8b6' : index === 1 ? '#ef8069' : '#8b79d9'}/>
          <rect x="183" y={y} width="80" height="8" rx="4" fill="#64748b" opacity=".75"/>
          <rect x="281" y={y} width="42" height="8" rx="4" fill="#39b4aa"/>
          <rect x="337" y={y} width="20" height="8" rx="4" fill="#94a3b8"/>
        </g>
      ))}
      <path d="M260 212v25M244 237h32" stroke="#f6b73c" strokeWidth="5" strokeLinecap="round"/><path d="M260 209c-14-18-15-34 0-50 15 16 14 32 0 50Z" fill="#f6b73c"/>
      <g fill="#ee8e43">
        <circle cx="92" cy="164" r="8"/><circle cx="104" cy="151" r="6"/><circle cx="110" cy="173" r="7"/>
        <circle cx="420" cy="152" r="9"/><circle cx="432" cy="164" r="6"/><circle cx="414" cy="176" r="7"/>
      </g>
    </svg>
  );

  return (
    <div className="grid min-h-svh bg-[#f3f6f7] lg:h-svh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-[radial-gradient(ellipse_at_78%_10%,rgba(15,139,141,0.22),transparent_38%),linear-gradient(135deg,#20282d_0%,#1e2b30_58%,#18383a_100%)] px-7 py-5 text-white lg:flex lg:flex-col lg:justify-center xl:px-12">
        <div className="relative mx-auto w-full max-w-[620px]">
          <p className="mb-3 w-fit rounded-full border border-teal-300/20 bg-white/[0.06] px-3 py-1.5 text-xs text-teal-100"><span className="mr-2 inline-block size-2 rounded-full bg-teal-300" />{t('auth.leftBadge')}</p>
          <h1 className="max-w-[560px] text-[1.7rem] font-bold leading-[1.1] xl:text-[2rem]">{t('auth.leftHeading')}</h1>
          <p className="mt-3 max-w-[590px] text-sm leading-6 text-slate-300">{t('auth.leftText')}</p>
          <div className="my-2">{illustration}</div>
          <div className="grid grid-cols-3 gap-2.5">
            {featureCards.map(({ icon: Icon, title, text }) => (
              <article key={title} className="min-h-0 rounded-lg border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm">
                <Icon size={18} className="mb-1.5 text-teal-300" />
                <h2 className="text-xs font-bold xl:text-[13px]">{title}</h2>
                <p className="mt-1 text-[10px] leading-4 text-slate-300 xl:text-[11px]">{text}</p>
              </article>
            ))}
          </div>
          <ul className="mt-2 space-y-1 text-[11px] leading-4 text-slate-200 xl:text-xs">
            {[t('auth.checkControl'), t('auth.checkReceipts'), t('auth.checkSpecial')].map(item => (
              <li key={item} className="flex items-start gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-teal-300" />{item}</li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex min-h-svh flex-col items-stretch justify-start overflow-hidden bg-[#f3f6f7] px-0 py-0 sm:px-6 sm:py-4 lg:h-svh lg:min-h-0 lg:items-center lg:justify-center lg:px-8 lg:py-4 xl:px-12">
        <div className="relative z-10 w-full lg:max-w-[470px]">
          <section className="relative pb-32 pt-5 text-white lg:hidden" style={{ background: 'linear-gradient(135deg,#20282d 0%,#1e2b30 58%,#18383a 100%)' }}>
            <div className="px-6">
              <div className="flex h-16 items-center justify-between">
                <div className="flex items-center gap-3">
                  <img src="/eventkhata-logo.svg" alt="EventKhata" className="h-12 w-auto max-w-[190px] rounded-lg bg-white p-1" />
                </div>
                <span className="flex items-center gap-2 text-sm font-medium text-slate-200">
                  <span className="size-2.5 rounded-full bg-teal-300" />
                  {t('auth.leftBadge')}
                </span>
              </div>
              <h1 className="mt-5 max-w-[620px] text-2xl font-bold leading-tight">{t('auth.leftHeading')}</h1>
              <p className="mt-3 max-w-[620px] text-sm leading-6 text-slate-300">{t('auth.leftText')}</p>
              <div className="-mb-2 mt-1">{illustration}</div>
            </div>
          </section>

          <section className="auth-form-card relative -mt-24 mx-6 min-h-0 rounded-[24px] border-0 bg-white px-0 pb-5 pt-1 shadow-[0_14px_40px_rgba(15,23,42,0.12)] sm:mx-auto sm:max-w-[470px] sm:min-h-0 sm:border sm:border-slate-200 sm:shadow-[0_12px_40px_rgba(15,23,42,0.08)] lg:mx-0 lg:mt-0 lg:rounded-2xl">
            <header className="hidden h-12 items-center gap-3 border-b border-slate-200 px-4 sm:h-14 sm:px-6 lg:flex">
              <img src="/eventkhata-icon.svg" alt="" className="size-9 rounded-lg" />
              <span className="text-lg font-bold text-ink">EventKhata</span>
            </header>

            <div className="hidden grid-cols-2 border-b border-slate-200 lg:grid">
              <Link to="/login" className={`py-2.5 text-center text-sm font-bold ${!isRegister ? 'bg-accent text-white' : 'text-slate-600'}`}>{t('auth.loginTab')}</Link>
              <Link to="/register" className={`py-2.5 text-center text-sm font-bold ${isRegister ? 'bg-accent text-white' : 'text-slate-600'}`}>{t('auth.signupTab')}</Link>
            </div>

            <form noValidate onSubmit={submit} className="px-5 py-5 sm:px-7 sm:py-4 lg:px-8">
              <div className="mb-3 flex items-start justify-between gap-2 sm:mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 sm:text-2xl">{t(isRegister ? 'auth.signupTitle' : 'auth.loginTitle')}</h2>
                  <p className="mt-0.5 text-xs leading-4 text-slate-500 sm:mt-1 sm:text-sm sm:leading-5">{t(isRegister ? 'auth.signupSubtitle' : 'auth.loginSubtitle')}</p>
                </div>
                <label className="flex shrink-0 items-center gap-1 text-slate-500" title={t('language')}>
                  <Globe size={15}/>
                  <select aria-label={t('language')} value={i18n.language} onChange={e => void onLanguageChange(e.target.value)} className="!w-auto !border-0 !bg-transparent !p-1 text-xs">
                    <option value="mr">मराठी</option><option value="hi">हिन्दी</option><option value="en">English</option>
                  </select>
                </label>
              </div>

              {isRegister && (
                <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">{t('auth.fullName')}
                  <span className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-3"><UserRound size={17} className="text-slate-400"/><input name="name" type="text" autoComplete="name" className="!border-0 !px-0 !py-2 sm:!py-2.5" /></span>
                </label>
              )}

              <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">{t('auth.emailLabel')}
                <span className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-3"><Mail size={17} className="text-slate-400"/><input name="email" type="email" autoComplete="email" className="!border-0 !px-0 !py-2 sm:!py-2.5" /></span>
              </label>

              <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">{t('password')}
                <span className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-3"><LockKeyhole size={17} className="text-slate-400"/><input name="password" type={show ? 'text' : 'password'} placeholder={isRegister ? t('auth.passwordPlaceholder') : undefined} autoComplete={isRegister ? 'new-password' : 'current-password'} className="!border-0 !px-0 !py-2 sm:!py-2.5"/><button type="button" aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShow(!show)} className="p-1 text-slate-400">{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span>
              </label>

              {isRegister && (
                <label className="mb-3 block text-xs font-semibold text-slate-700 lg:hidden sm:text-sm">{t('confirm')}
                  <span className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-3"><LockKeyhole size={17} className="text-slate-400"/><input name="confirmPassword" type={show ? 'text' : 'password'} autoComplete="new-password" className="!border-0 !px-0 !py-2"/><button type="button" aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShow(!show)} className="p-1 text-slate-400">{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span>
                </label>
              )}

              {isRegister && (
                <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-3 text-xs font-medium text-slate-700 lg:hidden sm:text-sm">
                  <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} className="!size-10 shrink-0 !rounded-lg !border-0 !p-0 accent-accent" />
                  <span>{t('terms')}</span>
                </label>
              )}

              {!isRegister && <div className="mb-2 flex justify-end text-xs sm:mb-3 sm:text-sm"><span className="cursor-not-allowed text-slate-400" aria-disabled="true" title={t('auth.comingSoon')}>{t('auth.forgotPassword')} · {t('auth.comingSoon')}</span></div>}

              {error && <p role="alert" className="mb-4 text-sm text-red-700">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}

              <button type="submit" className="h-10 w-full rounded-lg bg-accent font-bold text-white transition hover:bg-teal-700 disabled:opacity-60" disabled={busy}>{t(isRegister ? 'auth.createAccountButton' : 'auth.loginButton')}</button>

              <div className="auth-divider my-2.5 flex items-center gap-3 sm:my-3"><span className="h-px flex-1 bg-slate-200"/><span className="text-xs text-slate-400">{t('auth.or')}</span><span className="h-px flex-1 bg-slate-200"/></div>
              <button type="button" disabled title={t('auth.comingSoon')} className="auth-google flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 text-sm font-semibold text-slate-500 opacity-70">
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.4Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2.1 1-3.4 1a5.9 5.9 0 0 1-5.5-4.1H3.2v2.6A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.5 14a6 6 0 0 1 0-3.9V7.5H3.2a10 10 0 0 0 0 9l3.3-2.5Z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 3.2 7.5l3.3 2.6A5.9 5.9 0 0 1 12 5.9Z"/></svg>
                {t('auth.googleButton')} <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] text-slate-500">{t('auth.comingSoon')}</span>
              </button>

              <p className="auth-bottom mt-2 text-center text-xs text-slate-500 sm:mt-3 sm:text-sm">
                {t(isRegister ? 'auth.hasAccount' : 'auth.newHere')}{' '}
                <Link to={isRegister ? '/login' : '/register'} className="font-bold text-accent">{t(isRegister ? 'auth.loginLink' : 'auth.createLink')}</Link>
              </p>
            </form>
          </section>
          <p className="auth-footer mt-2 hidden text-center text-xs text-slate-500 sm:block sm:mt-3">{t('auth.footer')}</p>
          <footer className="mt-7 pb-7 text-center text-slate-500 lg:hidden">
            <p className="text-sm font-medium">{t('auth.footer')}</p>
            <div className="mt-3 flex justify-center gap-5 text-xs">
              <span>{t('landing.footerSupport')}</span>
              <span>·</span>
              <span>{t('ledger')}</span>
              <span>·</span>
              <span>{t('eventUi.help')}</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
