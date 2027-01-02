import { ClipboardEvent, KeyboardEvent, useRef } from 'react';

type OtpInputProps = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  hasError?: boolean;
  autoFocus?: boolean;
  label: string;
};

export default function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  hasError = false,
  autoFocus = true,
  label,
}: OtpInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const setDigit = (index: number, char: string) => {
    const next = [...digits];
    next[index] = char;
    onChange(next.join('').slice(0, length));
  };

  const focusBox = (index: number) => {
    if (index < 0 || index >= length) return;
    inputRefs.current[index]?.focus();
    inputRefs.current[index]?.select();
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigit(index, '');
      return;
    }
    if (cleaned.length > 1) {
      const merged = [...digits];
      for (let i = 0; i < cleaned.length && index + i < length; i++) {
        merged[index + i] = cleaned[i];
      }
      onChange(merged.join('').slice(0, length));
      focusBox(Math.min(index + cleaned.length, length - 1));
      return;
    }
    setDigit(index, cleaned);
    if (index < length - 1) focusBox(index + 1);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        setDigit(index, '');
      } else if (index > 0) {
        e.preventDefault();
        setDigit(index - 1, '');
        focusBox(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    const merged = [...digits];
    for (let i = 0; i < pasted.length && index + i < length; i++) {
      merged[index + i] = pasted[i];
    }
    onChange(merged.join('').slice(0, length));
    focusBox(Math.min(index + pasted.length, length - 1));
  };

  return (
    <div role="group" aria-label={label} className="grid grid-cols-6 gap-2 sm:gap-2.5">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={el => { inputRefs.current[index] = el; }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          pattern="[0-9]*"
          maxLength={length}
          value={digit}
          disabled={disabled}
          autoFocus={autoFocus && index === 0}
          aria-label={`${label} ${index + 1}`}
          onChange={e => handleChange(index, e.target.value)}
          onKeyDown={e => handleKeyDown(index, e)}
          onPaste={e => handlePaste(index, e)}
          onFocus={e => e.currentTarget.select()}
          className={`!h-13 !w-full !rounded-xl !px-0 !py-0 text-center text-lg font-bold tabular-nums transition focus:outline-none sm:!h-14 sm:text-xl ${
            hasError
              ? '!border-2 !border-red-600 !bg-red-50 text-red-700 focus:ring-2 focus:ring-red-200'
              : digit
                ? '!border-2 !border-accent !bg-white text-ink focus:ring-2 focus:ring-teal-100'
                : '!border !border-slate-300 !bg-slate-50/70 text-ink focus:!border-2 focus:!border-accent focus:!bg-white focus:ring-2 focus:ring-teal-100'
          } disabled:cursor-not-allowed disabled:opacity-60`}
        />
      ))}
    </div>
  );
}
