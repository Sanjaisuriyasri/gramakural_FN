import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useDict } from '../i18n/translations.ts';

export function ToastContainer() {
  const { toasts, dismissToast, language } = useApp();
  const t = useDict(language);
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 w-[min(22rem,calc(100vw-2rem))]"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : Info;
        const tone =
          toast.type === 'success'
            ? 'border-[#15803D]/30 bg-white text-[#12231E]'
            : toast.type === 'error'
            ? 'border-[#B91C1C]/30 bg-white text-[#12231E]'
            : 'border-[#0E7478]/30 bg-white text-[#12231E]';
        const iconTone =
          toast.type === 'success' ? 'text-[#15803D]' : toast.type === 'error' ? 'text-[#B91C1C]' : 'text-[#0E7478]';

        return (
          <div key={toast.id} className={`flex items-start gap-2.5 rounded-xl border p-3.5 shadow-md ${tone}`}>
            <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconTone}`} aria-hidden="true" />
            <p className="text-sm leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-[#4A6058] hover:text-[#12231E] p-0.5 cursor-pointer"
              aria-label={t.nav.dismissNotificationLabel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
