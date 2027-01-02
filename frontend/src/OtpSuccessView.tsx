import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';

export default function OtpSuccessView({
  title,
  message,
  buttonLabel,
  onContinue,
}: {
  title: string;
  message: string;
  buttonLabel?: string;
  onContinue: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="px-5 py-8 text-center sm:px-7 sm:py-10">
      <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-green-100 text-green-700 ring-8 ring-green-500/15">
        <ShieldCheck size={32} />
      </div>
      <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-slate-500 sm:text-sm">{message}</p>
      <button
        type="button"
        onClick={onContinue}
        className="mt-6 flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-bold text-white shadow-sm transition hover:bg-teal-700"
      >
        {buttonLabel ?? t('auth.otp.continueButton')}
      </button>
    </div>
  );
}
