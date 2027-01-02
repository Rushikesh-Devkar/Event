import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, Circle, Eye, EyeOff, Loader2, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';

export function ResetStepper({ step }: { step: 1 | 2 | 3 }) {
  const { t } = useTranslation();
  const steps = [
    { id: 1, label: t('auth.otp.stepRequest') },
    { id: 2, label: t('auth.otp.stepVerify') },
    { id: 3, label: t('auth.otp.stepPassword') },
  ];

  return (
    <ol className="mb-5 flex items-center gap-2" aria-label={t('auth.otp.resetStepsLabel')}>
      {steps.map((item, idx) => {
        const done = item.id < step;
        const active = item.id === step;
        return (
          <li key={item.id} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                active || done ? 'bg-accent text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {done ? '✓' : item.id}
            </span>
            <span className={`truncate text-[11px] font-semibold ${active ? 'text-accent' : done ? 'text-slate-700' : 'text-slate-400'}`}>
              {item.label}
            </span>
            {idx < steps.length - 1 && (
              <span className={`h-0.5 min-w-2 flex-1 rounded ${done ? 'bg-accent' : 'bg-slate-200'}`} aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function ForgotRequestView({
  initialEmail,
  language,
  onLanguageChange,
  onSendOtp,
  onBack,
}: {
  initialEmail: string;
  language: string;
  onLanguageChange: (language: string) => Promise<void>;
  onSendOtp: (email: string) => Promise<void>;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) {
      setError(t('errors.required'));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(cleaned)) {
      setError(t('errors.email'));
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onSendOtp(cleaned);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('auth.otp.forgotTitle')}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">{t('auth.otp.forgotSubtitle')}</p>
        </div>
        <select
          aria-label={t('language')}
          value={language}
          onChange={e => void onLanguageChange(e.target.value)}
          className="!h-9 !min-h-9 !w-auto shrink-0 !rounded-lg !border-slate-200 !bg-slate-50 !px-2.5 !py-1 text-xs font-medium text-slate-700"
        >
          <option value="mr">मराठी</option>
          <option value="hi">हिन्दी</option>
          <option value="en">English</option>
        </select>
      </div>

      <label className="mb-4 block text-xs font-semibold text-slate-700 sm:text-sm">
        {t('auth.emailLabel')}
        <span className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100">
          <Mail size={17} className="shrink-0 text-slate-400" />
          <input
            type="email"
            value={email}
            autoComplete="email"
            autoFocus
            onChange={e => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            className="!border-0 !bg-transparent !px-0 !py-2.5 text-sm focus:outline-none"
          />
        </span>
        <span className="mt-1 block text-[11px] font-normal text-slate-500">{t('auth.emailOtpNote')}</span>
      </label>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:text-sm">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
      >
        {busy && <Loader2 size={17} className="animate-spin" />}
        <span>{t('auth.otp.sendOtp')}</span>
      </button>

      <p className="mt-4 border-t border-slate-100 pt-3 text-center text-xs text-slate-500 sm:text-sm">
        {t('auth.otp.rememberedPassword')}{' '}
        <button type="button" onClick={onBack} className="!min-h-0 font-bold text-accent hover:underline">
          {t('auth.loginLink')}
        </button>
      </p>
    </form>
  );
}

export function ResetNewPasswordView({
  language,
  onLanguageChange,
  onResetPassword,
  onBack,
}: {
  language: string;
  onLanguageChange: (language: string) => Promise<void>;
  onResetPassword: (password: string) => Promise<void>;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const hasLength = password.length >= 8;
  const hasLetterAndDigit = /[A-Za-z]/.test(password) && /\d/.test(password);
  const matches = Boolean(confirm) && password === confirm;

  const rules = [
    { ok: hasLength, label: t('auth.otp.ruleLength') },
    { ok: hasLetterAndDigit, label: t('auth.otp.ruleLetterDigit') },
    { ok: matches, label: t('auth.otp.ruleMatch') },
  ];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hasLength || !hasLetterAndDigit) {
      setError(t('errors.weak'));
      return;
    }
    if (!matches) {
      setError(t('errors.mismatch'));
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onResetPassword(password);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-5">
      <ResetStepper step={3} />

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('auth.otp.newPassTitle')}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">{t('auth.otp.newPassSubtitle')}</p>
        </div>
        <select
          aria-label={t('language')}
          value={language}
          onChange={e => void onLanguageChange(e.target.value)}
          className="!h-9 !min-h-9 !w-auto shrink-0 !rounded-lg !border-slate-200 !bg-slate-50 !px-2.5 !py-1 text-xs font-medium text-slate-700"
        >
          <option value="mr">मराठी</option>
          <option value="hi">हिन्दी</option>
          <option value="en">English</option>
        </select>
      </div>

      <label className="mb-3 block text-xs font-semibold text-slate-700 sm:text-sm">
        {t('auth.otp.newPasswordLabel')}
        <span className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100">
          <LockKeyhole size={17} className="shrink-0 text-slate-400" />
          <input
            type={show ? 'text' : 'password'}
            value={password}
            placeholder={t('auth.passwordPlaceholder')}
            autoComplete="new-password"
            autoFocus
            onChange={e => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            className="!border-0 !bg-transparent !px-0 !py-2.5 text-sm focus:outline-none"
          />
          <button type="button" aria-pressed={show} aria-label={t(show ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShow(v => !v)} className="shrink-0 p-1 text-slate-400 hover:text-slate-600">
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>

      <label className="mb-3 block text-xs font-semibold text-slate-700 sm:text-sm">
        {t('auth.confirmPasswordLabel')}
        <span className="mt-1.5 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 transition focus-within:border-accent focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-100">
          <ShieldCheck size={17} className="shrink-0 text-slate-400" />
          <input
            type={showConfirm ? 'text' : 'password'}
            value={confirm}
            placeholder={t('auth.confirmPasswordPlaceholder')}
            autoComplete="new-password"
            onChange={e => {
              setConfirm(e.target.value);
              if (error) setError('');
            }}
            className="!border-0 !bg-transparent !px-0 !py-2.5 text-sm focus:outline-none"
          />
          <button type="button" aria-pressed={showConfirm} aria-label={t(showConfirm ? 'auth.hidePassword' : 'auth.showPassword')} onClick={() => setShowConfirm(v => !v)} className="shrink-0 p-1 text-slate-400 hover:text-slate-600">
            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>

      <ul className="mb-4 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
        {rules.map(rule => (
          <li key={rule.label} className={`flex items-center gap-2 ${rule.ok ? 'font-semibold text-green-700' : 'text-slate-500'}`}>
            {rule.ok ? <CheckCircle2 size={15} className="shrink-0" /> : <Circle size={15} className="shrink-0 text-slate-300" />}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>

      {error && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:text-sm">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
      >
        {busy && <Loader2 size={17} className="animate-spin" />}
        <span>{t('auth.otp.resetPasswordButton')}</span>
      </button>

      <div className="mt-4 border-t border-slate-100 pt-3 text-center">
        <button type="button" onClick={onBack} className="!min-h-0 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
          <ArrowLeft size={13} />
          {t('auth.otp.backToLogin')}
        </button>
      </div>
    </form>
  );
}
