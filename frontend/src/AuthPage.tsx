import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, ReceiptText, ShieldCheck, UserRound, Users, WalletCards } from 'lucide-react';
import { api } from './api';
import OtpVerifyView from './OtpVerifyView';
import { ForgotRequestView, ResetNewPasswordView, ResetStepper } from './ForgotPasswordView';
import OtpSuccessView from './OtpSuccessView';

type PendingSignup = { name: string; email: string; password: string };
type AuthView = 'form' | 'register-otp' | 'login-otp' | 'forgot-request' | 'forgot-otp' | 'forgot-new-password' | 'verified';

const MAX_ATTEMPTS = 3;
const delay = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

export default function AuthPage({ isRegister, onDone, onLanguageChange }: { isRegister?: boolean; onDone: () => Promise<void>; onLanguageChange: (language: string) => Promise<void> }) {
  const { t, i18n } = useTranslation();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [remember, setRemember] = useState(true);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [pendingSignup, setPendingSignup] = useState<PendingSignup | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [view, setView] = useState<AuthView>('form');
  const [attemptsLeft, setAttemptsLeft] = useState(MAX_ATTEMPTS);
  const [verifiedKind, setVerifiedKind] = useState<'register' | 'login' | 'reset'>('register');

  const isOtpFlow = view !== 'form';

  const resetFlow = () => {
    setError('');
    setInfo('');
    setBusy(false);
    setAttemptsLeft(MAX_ATTEMPTS);
    setView('form');
  };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const email = (form.email ?? '').trim();
    const name = (form.name ?? '').trim();
    const password = form.password ?? '';
    if (!email || !password || (isRegister && !name)) return setError('required');
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('email');
    if (isRegister && !/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/.test(password)) return setError('weak');
    if (isRegister && form.confirmPassword !== password) return setError('mismatch');
    if (isRegister && !acceptTerms) return setError('required');
    setError(''); setInfo('');
    if (isRegister) {
      // TODO: Call POST /auth/register/request-otp once backend OTP API is ready
      setPendingSignup({ name, email, password });
      setAttemptsLeft(MAX_ATTEMPTS);
      setView('register-otp');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/login', 'POST', { email, password });
      await onDone();
    } catch (err: any) {
      setError(err.code ?? 'UNKNOWN');
      setBusy(false);
    }
  }

  function startLoginOtp() {
    const email = loginEmail.trim();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      setError('email');
      setInfo(t('auth.otp.enterEmailFirst'));
      return;
    }
    setError('');
    setInfo('');
    setAttemptsLeft(MAX_ATTEMPTS);
    // TODO: Call POST /auth/login/request-otp once backend OTP API is ready
    setView('login-otp');
  }

  async function verifyRegistrationOtp(code: string) {
    if (!pendingSignup) return;
    setBusy(true); setError('');
    // Frontend demo: entering "000000" previews the Invalid OTP state
    if (code === '000000') {
      await delay(500);
      const next = Math.max(0, attemptsLeft - 1);
      setAttemptsLeft(next);
      setBusy(false);
      return { invalid: true, attemptsLeft: next };
    }
    try {
      // TODO: Replace with POST /auth/register/verify-otp (sending otp: code) once backend OTP API is ready
      await api('/auth/register', 'POST', {
        name: pendingSignup.name,
        email: pendingSignup.email,
        password: pendingSignup.password,
        acceptTerms: true,
        language: i18n.language,
      });
      setVerifiedKind('register');
      setBusy(false);
      setView('verified');
    } catch (err: any) {
      setError(err.code ?? 'UNKNOWN');
      setBusy(false);
    }
  }

  async function verifyLoginOtp(code: string) {
    setBusy(true); setError('');
    await delay(650);
    // TODO: Replace with POST /auth/login/verify-otp once backend OTP API is ready
    if (code === '000000') {
      const next = Math.max(0, attemptsLeft - 1);
      setAttemptsLeft(next);
      setBusy(false);
      return { invalid: true, attemptsLeft: next };
    }
    setVerifiedKind('login');
    setBusy(false);
    setView('verified');
  }

  async function verifyResetOtp(code: string) {
    setBusy(true); setError('');
    await delay(650);
    // TODO: Replace with POST /auth/forgot-password/verify-otp once backend OTP API is ready
    if (code === '000000') {
      const next = Math.max(0, attemptsLeft - 1);
      setAttemptsLeft(next);
      setBusy(false);
      return { invalid: true, attemptsLeft: next };
    }
    setBusy(false);
    setView('forgot-new-password');
  }

  async function handleResetPassword(_newPassword: string) {
    await delay(650);
    // TODO: Replace with POST /auth/forgot-password/reset once backend OTP API is ready
    setVerifiedKind('reset');
    setView('verified');
  }

  const featureCards = [
    { icon: ReceiptText, title: t('auth.featureReceiptTitle'), text: t('auth.featureReceiptText') },
    { icon: WalletCards, title: t('auth.featureLedgerTitle'), text: t('auth.featureLedgerText') },
    { icon: Users, title: t('auth.featureCommitteeTitle'), text: t('auth.featureCommitteeText') },
  ];

  const illustration = (compact = false) => (
    <img
      src="/auth-illustration.png"
      alt={t('auth.illustrationLabel')}
      className={
        compact
          ? 'mx-auto h-auto max-h-[108px] w-auto max-w-full rounded-xl object-cover sm:max-h-[140px]'
          : 'mx-auto h-auto w-full max-w-[320px] rounded-2xl object-cover shadow-lg xl:max-w-[360px]'
      }
    />
  );

  return (
    <div className="grid min-h-svh bg-[#f3f6f7] lg:h-svh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-[radial-gradient(ellipse_at_78%_10%,rgba(15,139,141,0.22),transparent_38%),linear-gradient(135deg,#20282d_0%,#1e2b30_58%,#18383a_100%)] px-7 py-5 text-white lg:flex lg:flex-col lg:justify-center xl:px-12">
        <div className="relative mx-auto w-full max-w-[620px]">
          <p className="mb-3 w-fit rounded-full border border-teal-300/20 bg-white/[0.06] px-3 py-1.5 text-xs text-teal-100"><span className="mr-2 inline-block size-2 rounded-full bg-haldi" />{t('auth.leftBadge')}</p>
          <h1 className="max-w-[560px] text-[1.7rem] font-bold leading-[1.1] xl:text-[2rem]">{t('auth.leftHeading')}</h1>
          <p className="mt-3 max-w-[590px] text-sm leading-6 text-slate-300">{t('auth.leftText')}</p>
          <div className="my-2">{illustration()}</div>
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

      <main className="flex min-h-svh flex-col items-stretch justify-start overflow-y-auto bg-[#f3f6f7] px-0 py-0 sm:px-6 sm:py-4 lg:h-svh lg:min-h-0 lg:items-center lg:justify-center lg:px-8 lg:py-4 xl:px-12">
        <div className="relative z-10 w-full lg:max-w-[470px]">
          {/* Mobile dark hero header */}
          <section className={`relative text-white lg:hidden ${isOtpFlow ? 'pb-12 pt-2.5' : isRegister ? 'pb-10 pt-2.5' : 'pb-11 pt-2.5'}`} style={{ background: 'linear-gradient(135deg,#182428 0%,#152c31 58%,#13393d 100%)' }}>
            <div className="px-4 sm:px-5">
              <div className="flex h-10 items-center justify-between gap-3">
                <img src="/eventkhata-logo-light.svg" alt="EventKhata" className="h-8 w-auto max-w-[130px] shrink-0" />
                {view === 'verified' ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                    <CheckCircle2 size={13} />
                    {t('auth.otp.verifiedBadge')}
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-100">
                    <span className="size-1.5 rounded-full bg-haldi" />
                    {t('auth.shortBadge')}
                  </span>
                )}
              </div>

              {!isOtpFlow && (isRegister ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h1 className="text-[15px] font-bold leading-snug sm:text-lg">{t('auth.leftHeading')}</h1>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-300 sm:text-xs">{t('eventsHelp')}</p>
                  </div>
                  <div className="w-[76px] shrink-0 overflow-hidden rounded-xl border border-white/10 sm:w-24">
                    <img src="/auth-illustration.png" alt={t('auth.illustrationLabel')} className="h-auto w-full object-cover" />
                  </div>
                </div>
              ) : (
                <>
                  <h1 className="mt-2 text-[15px] font-bold leading-snug sm:text-lg">{t('auth.leftHeading')}</h1>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-300 sm:text-xs">{t('auth.leftText')}</p>
                  <div className="mt-2 flex justify-center">
                    {illustration(true)}
                  </div>
                </>
              ))}
            </div>
          </section>

          {/* Main white auth card */}
          <section className="auth-form-card relative mx-3 -mt-8 min-h-0 rounded-[22px] border border-slate-200/80 bg-white px-0 pb-2 pt-0.5 shadow-[0_14px_40px_rgba(15,23,42,0.12)] sm:mx-auto sm:max-w-[470px] sm:pb-4 lg:mx-0 lg:mt-0 lg:rounded-2xl lg:pb-2">
            <header className="hidden h-12 items-center gap-3 border-b border-slate-200 px-4 sm:h-14 sm:px-6 lg:flex">
              <img src="/eventkhata-icon.svg" alt="" className="size-9 rounded-lg" />
              <span className="text-lg font-bold text-ink">EventKhata</span>
            </header>

            <div className="hidden grid-cols-2 border-b border-slate-200 lg:grid">
              <Link to="/login" onClick={resetFlow} className={`py-2.5 text-center text-sm font-bold transition ${!isRegister ? 'bg-accent text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{t('auth.loginTab')}</Link>
              <Link to="/register" onClick={resetFlow} className={`py-2.5 text-center text-sm font-bold transition ${isRegister ? 'bg-accent text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{t('auth.signupTab')}</Link>
            </div>

            {view === 'register-otp' && pendingSignup ? (
              <OtpVerifyView
                mode="register"
                email={pendingSignup.email}
                busy={busy}
                error={error}
                language={i18n.language}
                onLanguageChange={onLanguageChange}
                onVerify={verifyRegistrationOtp}
                onResend={() => setAttemptsLeft(MAX_ATTEMPTS)}
                onBack={resetFlow}
              />
            ) : view === 'login-otp' ? (
              <OtpVerifyView
                mode="login"
                email={loginEmail}
                busy={busy}
                error={error}
                language={i18n.language}
                onLanguageChange={onLanguageChange}
                onVerify={verifyLoginOtp}
                onResend={() => setAttemptsLeft(MAX_ATTEMPTS)}
                onBack={resetFlow}
              />
            ) : view === 'forgot-request' ? (
              <ForgotRequestView
                initialEmail={resetEmail || loginEmail}
                language={i18n.language}
                onLanguageChange={onLanguageChange}
                onSendOtp={async email => {
                  await delay(400);
                  // TODO: Call POST /auth/forgot-password/request-otp once backend OTP API is ready
                  setResetEmail(email);
                  setAttemptsLeft(MAX_ATTEMPTS);
                  setView('forgot-otp');
                }}
                onBack={resetFlow}
              />
            ) : view === 'forgot-otp' ? (
              <OtpVerifyView
                mode="reset"
                email={resetEmail}
                busy={busy}
                error={error}
                language={i18n.language}
                onLanguageChange={onLanguageChange}
                onVerify={verifyResetOtp}
                onResend={() => setAttemptsLeft(MAX_ATTEMPTS)}
                onEditEmail={() => setView('forgot-request')}
                onBack={resetFlow}
                stepIndicator={<ResetStepper step={2} />}
              />
            ) : view === 'forgot-new-password' ? (
              <ResetNewPasswordView
                language={i18n.language}
                onLanguageChange={onLanguageChange}
                onResetPassword={handleResetPassword}
                onBack={resetFlow}
              />
            ) : view === 'verified' ? (
              <OtpSuccessView
                title={t(verifiedKind === 'reset' ? 'auth.otp.passwordResetTitle' : 'auth.otp.verifiedTitle')}
                message={t(
                  verifiedKind === 'register'
                    ? 'auth.otp.verifiedRegisterMessage'
                    : verifiedKind === 'reset'
                      ? 'auth.otp.passwordResetMessage'
                      : 'auth.otp.verifiedLoginMessage'
                )}
                onContinue={() => {
                  if (verifiedKind === 'register') {
                    void onDone().catch((err: any) => {
                      setError(err?.code ?? 'UNKNOWN');
                      setView('form');
                    });
                  } else {
                    resetFlow();
                  }
                }}
              />
            ) : (
            <form noValidate onSubmit={submit} className="px-4 py-3 sm:px-7 sm:py-5 lg:px-8 lg:py-4">
              <div className="mb-2.5 flex items-start justify-between gap-2 sm:mb-4 sm:gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-tight text-slate-900 sm:text-2xl">{t(isRegister ? 'auth.signupTitle' : 'auth.loginTitle')}</h2>
                  <p className="mt-0.5 text-[11px] leading-4 text-slate-500 sm:mt-1 sm:text-sm sm:leading-5">{t(isRegister ? 'auth.signupSubtitle' : 'auth.loginSubtitle')}</p>
                </div>
                <select
                  aria-label={t('language')}
                  value={i18n.language}
                  onChange={e => void onLanguageChange(e.target.value)}
                  className="!h-8 !min-h-8 !w-auto shrink-0 !rounded-lg !border-slate-200 !bg-slate-50 !px-2 !py-0.5 text-xs font-medium text-slate-700 sm:!h-9 sm:!min-h-9 sm:!px-2.5 sm:!py-1"
                >
                  <option value="mr">मराठी</option>
                  <option value="hi">हिन्दी</option>
                  <option value="en">English</option>
                </select>
              </div>

              {isRegister && (
                <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">
                  {t('auth.fullName')}
                  <span className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100 sm:mt-1.5 sm:gap-2.5">
                    <UserRound size={16} className="shrink-0 text-slate-400" />
                    <input name="name" type="text" autoComplete="name" defaultValue={pendingSignup?.name ?? ''} className="!min-h-10 !border-0 !bg-transparent !px-0 !py-1.5 text-sm focus:outline-none sm:!py-2.5" />
                  </span>
                </label>
              )}

              <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">
                {t('auth.emailLabel')}
                <span className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100 sm:mt-1.5 sm:gap-2.5">
                  <Mail size={16} className="shrink-0 text-slate-400" />
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    defaultValue={isRegister ? (pendingSignup?.email ?? '') : loginEmail}
                    onChange={e => { if (!isRegister) setLoginEmail(e.target.value); }}
                    className="!min-h-10 !border-0 !bg-transparent !px-0 !py-1.5 text-sm focus:outline-none sm:!py-2.5"
                  />
                </span>
                {isRegister && (
                  <span className="mt-0.5 block text-[10px] font-normal leading-3 text-slate-500 sm:mt-1 sm:text-[11px]">{t('auth.emailOtpNote')}</span>
                )}
              </label>

              <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">
                {t('password')}
                <span className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100 sm:mt-1.5 sm:gap-2.5">
                  <LockKeyhole size={16} className="shrink-0 text-slate-400" />
                  <input
                    name="password"
                    type={show ? 'text' : 'password'}
                    placeholder={isRegister ? t('auth.passwordPlaceholder') : undefined}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    className="!min-h-10 !border-0 !bg-transparent !px-0 !py-1.5 text-sm focus:outline-none sm:!py-2.5"
                  />
                  <button type="button" aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShow(!show)} className="!min-h-0 shrink-0 p-1 text-slate-400 hover:text-slate-600">
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>

              {isRegister && (
                <label className="mb-2 block text-xs font-semibold text-slate-700 sm:mb-3 sm:text-sm">
                  {t('auth.confirmPasswordLabel')}
                  <span className="mt-1 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100 sm:mt-1.5 sm:gap-2.5">
                    <ShieldCheck size={16} className="shrink-0 text-slate-400" />
                    <input
                      name="confirmPassword"
                      type={showConfirm ? 'text' : 'password'}
                      placeholder={t('auth.confirmPasswordPlaceholder')}
                      autoComplete="new-password"
                      className="!min-h-10 !border-0 !bg-transparent !px-0 !py-1.5 text-sm focus:outline-none sm:!py-2.5"
                    />
                    <button type="button" aria-pressed={showConfirm} aria-label={t(showConfirm ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShowConfirm(!showConfirm)} className="!min-h-0 shrink-0 p-1 text-slate-400 hover:text-slate-600">
                      {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>
              )}

              {isRegister ? (
                <label className="mb-2.5 flex min-h-8 cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 sm:mb-4 sm:min-h-10 sm:gap-2.5 sm:text-sm">
                  <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} className="!size-4 !min-h-0 shrink-0 !rounded !p-0 accent-accent" />
                  <span>
                    {t('auth.acceptTermsPrefix')}{' '}
                    <span className="font-semibold text-accent">{t('auth.termsLink')}</span>
                    {t('auth.acceptTermsSuffix') ? ` ${t('auth.acceptTermsSuffix')}` : ''}
                  </span>
                </label>
              ) : (
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs sm:mb-4 sm:text-sm">
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                    <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} className="!size-4 !min-h-0 shrink-0 !rounded !p-0 accent-accent" />
                    <span>{t('auth.remember')}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setInfo('');
                      setResetEmail(loginEmail.trim());
                      setView('forgot-request');
                    }}
                    className="!min-h-0 py-0.5 font-semibold text-accent hover:underline"
                  >
                    {t('auth.forgotPassword')}
                  </button>
                </div>
              )}

              {error && <p role="alert" className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 sm:mb-3 sm:py-2 sm:text-sm">{t(`errors.${error}`, t('errors.UNKNOWN'))}</p>}
              {info && <p role="status" className="mb-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 sm:mb-3 sm:py-2">{info}</p>}

              <button type="submit" className="flex h-10 !min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60 sm:h-11" disabled={busy}>
                <span>{t(isRegister ? 'auth.createAndSendOtp' : 'auth.loginButton')}</span>
                <ArrowRight size={17} />
              </button>

              <div className="auth-divider my-2 flex items-center gap-3 sm:my-3.5">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] text-slate-400 sm:text-xs">{t('auth.or')}</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              {!isRegister && (
                <button
                  type="button"
                  onClick={startLoginOtp}
                  className="mb-2 flex h-10 !min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-accent/60 bg-teal-50/70 text-sm font-bold text-accent transition hover:bg-teal-50 sm:mb-3 sm:h-11"
                >
                  <ShieldCheck size={17} />
                  <span>{t('auth.loginWithOtp')}</span>
                </button>
              )}

              <p className="auth-bottom border-t border-slate-100 pt-2 text-center text-xs text-slate-500 sm:pt-3 sm:text-sm">
                {t(isRegister ? 'auth.hasAccount' : 'auth.newHere')}{' '}
                <Link to={isRegister ? '/login' : '/register'} onClick={() => { setError(''); setInfo(''); }} className="font-bold text-accent hover:underline">
                  {t(isRegister ? 'auth.loginLink' : 'auth.createLink')}
                </Link>
              </p>
            </form>
            )}
          </section>

          <p className="auth-footer mt-4 hidden text-center text-xs text-slate-500 lg:block">{t('auth.footer')}</p>
          <footer className="mt-2.5 pb-3 text-center text-slate-500 sm:mt-4 sm:pb-6 lg:hidden">
            <p className="text-[11px] font-medium text-slate-700 sm:text-xs">{t('auth.footer')}</p>
            <div className="mt-1 flex justify-center gap-2.5 text-[11px] sm:mt-2 sm:gap-3 sm:text-xs">
              <span>{t('auth.privacy')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('auth.termsShort')}</span>
              <span aria-hidden="true">·</span>
              <span>{t('eventUi.help')}</span>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
