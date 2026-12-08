import { useId, type FormEvent, type ReactNode } from 'react';
import { ArrowUp, LoaderCircle } from 'lucide-react';
import './prompt-box.css';

interface PromptBoxProps {
  label: string;
  placeholder: string;
  submitLabel: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  busy?: boolean;
  disabled?: boolean;
  footer?: ReactNode;
  error?: string | null;
  inputId?: string;
  className?: string;
}

export function PromptBox({
  label,
  placeholder,
  submitLabel,
  value,
  onChange,
  onSubmit,
  busy = false,
  disabled = false,
  footer,
  error,
  inputId,
  className,
}: PromptBoxProps) {
  const id = useId();
  const field = inputId ?? id;
  const messageId = id + '-error';
  const canSend = Boolean(value.trim()) && !disabled && !busy;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (canSend) onSubmit();
  }

  return (
    <form
      className={[
        'ap-prompt-box transition-[border-color,box-shadow,background-color,opacity] duration-200 focus-within:ring-2 focus-within:ring-[#514AA6]/25 dark:focus-within:ring-[#8984D8]/35 motion-reduce:transition-none',
        disabled ? 'opacity-65 cursor-not-allowed' : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      onSubmit={submit}
      aria-busy={busy}
      aria-disabled={disabled || undefined}
      data-busy={busy ? 'true' : undefined}
      data-disabled={disabled ? 'true' : undefined}
    >
      <label className="sr-only" htmlFor={field}>
        {label}
      </label>
      <textarea
        id={field}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={1200}
        rows={2}
        placeholder={placeholder}
        disabled={disabled}
        aria-describedby={error ? messageId : undefined}
        aria-invalid={Boolean(error)}
        className="text-inherit transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed"
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (canSend) onSubmit();
        }}
      />
      <div className="ap-prompt-actions">
        <div>{footer}</div>
        <button
          type="submit"
          disabled={!canSend}
          aria-label={submitLabel}
          className="ap-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#514AA6] dark:focus-visible:outline-[#8984D8] disabled:cursor-not-allowed"
        >
          {busy ? (
            <LoaderCircle size={21} className="ap-prompt-spinner" aria-hidden="true" />
          ) : (
            <ArrowUp size={23} aria-hidden="true" />
          )}
        </button>
      </div>
      {error && (
        <p id={messageId} role="alert" className="ap-prompt-error">
          {error}
        </p>
      )}
    </form>
  );
}

