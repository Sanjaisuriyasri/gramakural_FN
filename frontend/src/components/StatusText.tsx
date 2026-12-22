import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FilePlus2,
  RotateCcw,
  ShieldAlert,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { fmt, translations, useDict } from '../i18n/translations.ts';
import type { ComplaintStatus, Language, Priority } from '../types/index.ts';

export function StatusText({
  status,
  language,
  isOverdue,
}: {
  status: ComplaintStatus | string;
  language: Language;
  isOverdue?: boolean;
}) {
  const t = useDict(language);
  const label = (t.statuses as Record<string, string>)[status] ?? status.replace(/_/g, ' ');

  const config: Record<string, { color: string; Icon: typeof Clock }> = {
    REGISTERED: { color: 'text-[#0E7478]', Icon: FilePlus2 },
    UNDER_REVIEW: { color: 'text-[#0E7478]', Icon: Eye },
    ASSIGNED: { color: 'text-[#145A3E]', Icon: UserCheck },
    IN_PROGRESS: { color: 'text-[#B45309]', Icon: Wrench },
    RESOLVED_PENDING_CONFIRMATION: { color: 'text-[#B45309]', Icon: Clock },
    CLOSED: { color: 'text-[#15803D]', Icon: CheckCircle2 },
    REJECTED: { color: 'text-[#5A6B64]', Icon: XCircle },
    ESCALATED: { color: 'text-[#B91C1C]', Icon: ShieldAlert },
    REOPENED: { color: 'text-[#B91C1C]', Icon: RotateCcw },
  };

  const entry = config[status] ?? { color: 'text-[#4A6058]', Icon: Clock };
  const Icon = entry.Icon;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${entry.color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
      {isOverdue && !['CLOSED', 'REJECTED'].includes(status) && (
        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
          <span aria-hidden="true">·</span>
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{t.overdue}</span>
        </span>
      )}
    </span>
  );
}

export function PriorityText({ priority, language }: { priority: Priority | string; language: Language }) {
  const t = useDict(language);
  const label = (t.priorities as Record<string, string>)[priority] ?? priority;

  const colorMap: Record<string, string> = {
    CRITICAL: 'text-[#B91C1C] font-semibold',
    HIGH: 'text-[#B45309] font-semibold',
    MEDIUM: 'text-[#0E7478] font-medium',
    LOW: 'text-[#4A6058] font-medium',
  };

  return <span className={`text-xs whitespace-nowrap ${colorMap[priority] ?? 'text-[#4A6058]'}`}>{label}</span>;
}

export function formatShortDate(
  iso: string | null | undefined,
  includeTime = false,
  language: Language = 'en'
): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = language === 'ta' ? 'ta-IN' : 'en-IN';
  return includeTime
    ? d.toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatSlaRemaining(
  iso: string,
  isOverdue: boolean,
  status: string,
  language: Language = 'en'
): string {
  const t = translations[language];
  if (['CLOSED', 'REJECTED'].includes(status)) return t.sla.completed;
  const diffMs = new Date(iso).getTime() - Date.now();
  const absHrs = Math.round(Math.abs(diffMs) / (1000 * 3600));
  if (diffMs < 0 || isOverdue) {
    return fmt(t.sla.hoursOverdue, { hours: absHrs });
  }
  if (absHrs < 1) return t.sla.dueLessThanHour;
  if (absHrs < 24) return fmt(t.sla.hoursLeft, { hours: absHrs });
  return fmt(t.sla.daysLeft, { days: Math.round(absHrs / 24) });
}
