import React from 'react';
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useApp } from '@/app/AppContext';

export const ToastViewport: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="ap-toast-viewport fixed bottom-4 right-4 z-[90] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error'
              ? AlertCircle
              : Info;
        const borderClass =
          t.variant === 'error'
            ? 'border-[#B83B3B]'
            : t.variant === 'success'
              ? 'border-[#2F7A5B]'
              : 'border-[#34363C]';

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${borderClass} bg-[#1B1C20] px-4 py-3 text-[#F4F3EF] shadow-lg transition-all duration-200`}
          >
            <Icon
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                t.variant === 'error'
                  ? 'text-[#E06D6D]'
                  : t.variant === 'success'
                    ? 'text-[#55B68D]'
                    : 'text-[#8984D8]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium leading-snug">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-[#AEAFB5] leading-relaxed">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded p-1 text-[#AEAFB5] hover:bg-[#28292E] hover:text-[#F4F3EF]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
