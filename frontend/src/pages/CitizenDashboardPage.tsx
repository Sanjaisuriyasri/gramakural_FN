import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  HelpCircle,
  RefreshCw,
  Search,
  User,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { StatusText, formatShortDate } from '../components/StatusText.tsx';
import type { ComplaintSummaryItem } from '../types/index.ts';

export function CitizenDashboardPage() {
  const { user, language, unreadNotifications, offlineQueue, syncOfflineQueue } = useApp();
  const t = useDict(language);
  const [complaints, setComplaints] = useState<ComplaintSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ complaints: ComplaintSummaryItem[] }>('/api/citizens/complaints');
        if (active) setComplaints(res.complaints);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const total = complaints.length;
  const pending = complaints.filter((c) => ['REGISTERED', 'UNDER_REVIEW', 'ASSIGNED', 'REOPENED', 'ESCALATED'].includes(c.status)).length;
  const inProgress = complaints.filter((c) => c.status === 'IN_PROGRESS').length;
  const resolved = complaints.filter((c) => ['CLOSED', 'RESOLVED_PENDING_CONFIRMATION'].includes(c.status)).length;
  const awaitingConfirm = complaints.filter((c) => c.status === 'RESOLVED_PENDING_CONFIRMATION');

  const quickActions = [
    { to: '/register-complaint', label: t.registerComplaint, icon: FilePlus2, primary: true },
    { to: '/track', label: t.trackComplaint, icon: Search },
    { to: '/complaints', label: t.myComplaints, icon: ClipboardList },
    { to: '/notifications', label: `${t.notifications}${unreadNotifications > 0 ? ` (${unreadNotifications})` : ''}`, icon: Bell },
    { to: '/profile', label: t.profile, icon: User },
    { to: '/help', label: t.helpSupport, icon: HelpCircle },
  ];

  const greetingName = (language === 'ta' && user?.fullNameTa) || user?.fullName || '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12231E]">
          {fmt(t.citizen.greeting, { name: greetingName })}
        </h1>
        <p className="mt-1 text-sm text-[#4A6058]">{t.citizen.subtitle}</p>
      </div>

      {/* Prominent Citizen Action Grid (44px+ accessible touch targets) */}
      <section className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <Link
              key={act.to}
              to={act.to}
              className={`min-h-[76px] rounded-xl border p-4 flex flex-col justify-between gap-2 transition-colors ${
                act.primary
                  ? 'bg-[#145A3E] border-[#145A3E] text-white hover:bg-[#0E412D]'
                  : 'bg-white border-[#DCE5E0] text-[#12231E] hover:border-[#145A3E]'
              }`}
            >
              <Icon className={`h-5 w-5 ${act.primary ? 'text-[#99F6E4]' : 'text-[#145A3E]'}`} aria-hidden="true" />
              <span className="text-sm font-semibold leading-tight">{act.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Summary Counters */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t.totalComplaints, val: total, tone: 'text-[#12231E]' },
          { label: t.pending, val: pending, tone: 'text-[#0E7478]' },
          { label: t.inProgress, val: inProgress, tone: 'text-[#B45309]' },
          { label: t.resolved, val: resolved, tone: 'text-[#15803D]' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[#DCE5E0] bg-white p-4">
            <p className="text-xs font-medium text-[#4A6058]">{stat.label}</p>
            <p className={`mt-1.5 text-2xl font-bold tabular-nums ${stat.tone}`}>{loading ? '—' : stat.val}</p>
          </div>
        ))}
      </section>

      {/* Pending Offline Queue */}
      {offlineQueue.length > 0 && (
        <section className="rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#92400E] font-semibold text-sm">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t.syncQueue}: {fmt(t.citizen.pendingQueueBanner, { count: offlineQueue.length })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => syncOfflineQueue()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.syncNow}</span>
            </button>
          </div>
          <p className="text-xs text-[#92400E]/90">{t.citizen.pendingQueueHelp}</p>
        </section>
      )}

      {/* Action Required: Citizen Confirmation */}
      {awaitingConfirm.length > 0 && (
        <section className="rounded-xl border border-[#0E7478]/30 bg-[#E6F2F3] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#0E7478] font-bold text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{fmt(t.citizen.awaitingActionCount, { count: awaitingConfirm.length })}</span>
          </div>
          <div className="divide-y divide-[#0E7478]/15">
            {awaitingConfirm.map((c) => (
              <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#145A3E]">{c.complaintNumber}</p>
                  <p className="text-sm font-semibold text-[#12231E]">{c.title}</p>
                </div>
                <Link
                  to={`/complaints/${c.id}`}
                  className="inline-flex items-center justify-center rounded-lg bg-[#145A3E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E412D] whitespace-nowrap"
                >
                  {t.citizen.reviewPhotoConfirm}
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Complaints */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE5E0] flex items-center justify-between">
          <h2 className="text-base font-bold text-[#12231E]">{t.citizen.recentTitle}</h2>
          <Link to="/complaints" className="text-xs font-semibold text-[#145A3E] hover:underline whitespace-nowrap">
            {t.common.viewAll}
          </Link>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-[#4A6058]">{t.citizen.loadingComplaints}</div>
        ) : complaints.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-[#12231E]">{t.citizen.emptyComplaints}</p>
            <p className="text-xs text-[#4A6058] max-w-md mx-auto">{t.citizen.emptyHint}</p>
            <Link
              to="/register-complaint"
              className="inline-flex items-center gap-2 rounded-lg bg-[#145A3E] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>{t.registerComplaint}</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#DCE5E0]">
            {complaints.slice(0, 6).map((c) => (
              <Link
                key={c.id}
                to={`/complaints/${c.id}`}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F4F7F5] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6058]">
                    <span className="font-mono font-semibold text-[#145A3E]">{c.complaintNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{c.category ? localizedName(c.category, language) : ''}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatShortDate(c.createdAt, false, language)}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[#12231E] truncate">{c.title}</p>
                </div>
                <StatusText status={c.status} language={language} isOverdue={c.isOverdue} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
