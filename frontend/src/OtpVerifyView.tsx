import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ArrowLeft, Clock, Loader2, LockKeyhole, RefreshCw, RotateCcw } from 'lucide-react';
import OtpInput from './OtpInput';

export type OtpMode = 'register' | 'login' | 'reset';

type OtpVerifyViewProps = {
  mode: OtpMode;
  email: string;
  busy: boolean;
  error: string;
  language: string;
  onLanguageChange: (language: string) => Promise<void>;
  onVerify: (code: string) => Promise<{ invalid?: boolean; attemptsLeft?: number } | void>;
  onResend?: () => void;
  onBack: () => void;
  onEditEmail?: () => void;
  stepIndicator?: React.ReactNode;
};

const RESEND_SECONDS = 45;
const MAX_RESENDS = 3;
const EXPIRY_SECONDS = 5 * 60;
const LOCKOUT_SECONDS = 15 * 60;

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(4, local.length - visible.length))}@${domain}`;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function OtpVerifyView({
  mode,
  email,
  busy,
  error,
  language,
  onLanguageChange,
  onVerify,
  onResend,
  onBack,
  onEditEmail,
  stepIndicator,
}: OtpVerifyViewProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [localError, setLocalError] = useState('');
  const [invalidAttemptsLeft, setInvalidAttemptsLeft] = useState<number | null>(null);
  const [resendInfo, setResendInfo] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(mode === 'login' ? 0 : RESEND_SECONDS);
  const [resendsLeft, setResendsLeft] = useState(mode === 'login' ? 2 : MAX_RESENDS);
  const [expiryLeft, setExpiryLeft] = useState(EXPIRY_SECONDS);
  const [lockoutLeft, setLockoutLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  useEffect(() => {
    if (expiryLeft <= 0) return;
    const timer = window.setInterval(() => {
      setExpiryLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiryLeft]);

  useEffect(() => {
    if (lockoutLeft <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutLeft(prev => {
        if (prev <= 1) {
          setResendsLeft(MAX_RESENDS);
          setInvalidAttemptsLeft(null);
          setLocalError('');
          setExpiryLeft(EXPIRY_SECONDS);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutLeft]);

  const titleKey =
    mode === 'login'
      ? 'auth.otp.loginTitle'
      : mode === 'reset'
        ? 'auth.otp.resetVerifyTitle'
        : 'auth.otp.registerTitle';

  const submitKey =
    mode === 'login'
      ? 'auth.otp.verifyAndLogin'
      : mode === 'reset'
        ? 'auth.otp.verifyCode'
        : 'auth.otp.verifyAndCreate';

  const backKey =
    mode === 'login'
      ? 'auth.otp.loginWithPasswordInstead'
      : mode === 'reset'
        ? 'auth.otp.backToLogin'
        : 'auth.otp.backToSignup';

  const editKey = mode === 'login' ? 'auth.otp.changeAccount' : 'auth.otp.editEmail';
  const expired = expiryLeft <= 0;
  const attemptsExhausted = invalidAttemptsLeft === 0;
  const resendLocked = resendsLeft <= 0 && lockoutLeft > 0;
  const needsNewOtp = expired || attemptsExhausted;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (needsNewOtp) {
      handleResend();
      return;
    }
    setResendInfo('');
    if (code.length !== 6) {
      setInvalidAttemptsLeft(null);
      setLocalError(t('auth.otp.incompleteError'));
      return;
    }
    setLocalError('');
    const result = await onVerify(code);
    if (result?.invalid) {
      const remaining = result.attemptsLeft ?? 0;
      setInvalidAttemptsLeft(remaining);
      setLocalError(
        remaining === 0
          ? t('auth.otp.noAttemptsLeft')
          : t('auth.otp.invalidError', { count: remaining })
      );
    } else {
      setInvalidAttemptsLeft(null);
    }
  };

  const handleResend = () => {
    if ((!needsNewOtp && secondsLeft > 0) || resendsLeft <= 0 || resendLocked || busy) return;
    const nextLeft = Math.max(0, resendsLeft - 1);
    setCode('');
    setLocalError('');
    setInvalidAttemptsLeft(null);
    setExpiryLeft(EXPIRY_SECONDS);
    setResendsLeft(nextLeft);
    onResend?.();
    if (nextLeft === 0) {
      setSecondsLeft(0);
      setLockoutLeft(LOCKOUT_SECONDS);
      setResendInfo('');
      return;
    }
    setSecondsLeft(RESEND_SECONDS);
    // TODO: Call backend resend-OTP endpoint once available
    setResendInfo(t('auth.otp.resentMessage'));
  };

  const clearCode = () => {
    setCode('');
    setLocalError('');
    setInvalidAttemptsLeft(null);
  };

  const displayError = localError || (error ? t(`errors.${error}`, t('errors.UNKNOWN')) : '');

  return (
    <form noValidate onSubmit={handleSubmit} className="px-5 py-5 sm:px-7 sm:py-6 lg:px-8 lg:py-5">
      {stepIndicator}

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{t(titleKey)}</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
            {t('auth.otp.sentToPrefix')}{' '}
            <span className="font-semibold text-slate-800">{maskEmail(email)}</span>{' '}
            {t('auth.otp.sentToSuffix')}
          </p>
          <button
            type="button"
            onClick={onEditEmail ?? onBack}
            className="!min-h-0 mt-1 text-xs font-semibold text-accent hover:underline"
          >
            {t(editKey)}
          </button>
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

      {resendLocked && (
        <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
          <LockKeyhole size={16} className="mt-0.5 shrink-0 text-amber-700" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{t('auth.otp.resendLimitReached')}</p>
            <p className="mt-0.5 tabular-nums text-amber-800">
              {t('auth.otp.tryAgainIn', { time: formatTimer(lockoutLeft) })}
            </p>
          </div>
        </div>
      )}

      {expired && !resendLocked && (
        <div role="alert" className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
          <Clock size={16} className="mt-0.5 shrink-0 text-amber-700" />
          <span>{t('auth.otp.expiredMessage')}</span>
        </div>
      )}

      <div className="mb-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700 sm:text-sm">
            {t('auth.otp.codeLabel')}
          </p>
          {mode === 'reset' && !expired && !resendLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
              <Clock size={11} />
              {t('auth.otp.expiresIn', { time: formatTimer(expiryLeft) })}
            </span>
          )}
        </div>
        <OtpInput
          value={code}
          onChange={next => {
            setCode(next);
            if (localError) {
              setLocalError('');
              setInvalidAttemptsLeft(null);
            }
          }}
          disabled={busy || expired || attemptsExhausted || resendLocked}
          hasError={Boolean(displayError)}
          label={t('auth.otp.codeLabel')}
        />
      </div>

      {displayError && (
        <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
          <p className="flex items-start gap-2">
            <AlertCircle size={15} className="mt-0.5 shrink-0" />
            <span>{displayError}</span>
          </p>
          {invalidAttemptsLeft !== null && invalidAttemptsLeft > 0 && (
            <button
              type="button"
              onClick={clearCode}
              className="!min-h-0 mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-red-800 underline"
            >
              <RotateCcw size={12} />
              {t('auth.otp.clearAndReenter')}
            </button>
          )}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        {resendLocked ? (
          <span className="font-semibold text-amber-800 tabular-nums">
            {t('auth.otp.tryAgainIn', { time: formatTimer(lockoutLeft) })}
          </span>
        ) : secondsLeft > 0 && !needsNewOtp ? (
          <>
            <span className="text-slate-500">{t('auth.otp.didNotReceive')}</span>
            <span className="font-semibold text-slate-600 tabular-nums">
              {t('auth.otp.resendIn', { time: formatTimer(secondsLeft) })}
            </span>
          </>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={busy || resendsLeft <= 0}
            className="!min-h-0 inline-flex items-center gap-1 font-semibold text-accent hover:underline disabled:opacity-50"
          >
            <RefreshCw size={13} />
            {t('auth.otp.resendNow')}
          </button>
        )}

        {mode === 'login' && resendsLeft > 0 && !resendLocked && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
            {t('auth.otp.resendsLeft', { left: resendsLeft, max: MAX_RESENDS })}
          </span>
        )}
      </div>

      {resendInfo && !displayError && (
        <p role="status" className="mb-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
          {resendInfo}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || resendLocked || (needsNewOtp && resendsLeft <= 0)}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
      >
        {busy && <Loader2 size={17} className="animate-spin" />}
        <span>
          {busy
            ? t('auth.otp.verifying')
            : needsNewOtp
              ? t('auth.otp.sendNewOtp')
              : t(submitKey)}
        </span>
      </button>

      <div className={`mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 ${mode === 'register' ? 'justify-between' : 'justify-center'}`}>
        {mode === 'register' && (
          <span className="inline-flex items-center gap-1.5">
            <Clock size={14} className="text-slate-400" />
            {t('auth.otp.expiresNote')}
          </span>
        )}
        <button
          type="button"
          onClick={onBack}
          className="!min-h-0 inline-flex items-center gap-1 font-semibold text-accent hover:underline"
        >
          {mode !== 'login' && <ArrowLeft size={13} />}
          {t(backKey)}
        </button>
      </div>
    </form>
  );
}
