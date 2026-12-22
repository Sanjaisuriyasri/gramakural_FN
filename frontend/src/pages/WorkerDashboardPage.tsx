import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { PriorityText, StatusText, formatShortDate, formatSlaRemaining } from '../components/StatusText.tsx';
import type { ComplaintSummaryItem } from '../types/index.ts';

interface WorkerTask extends ComplaintSummaryItem {
  assignment: { id: number; status: string; acceptedAt: string | null } | null;
}

export function WorkerDashboardPage() {
  const { user, language, pushToast } = useApp();
  const t = useDict(language);
  const [tasks, setTasks] = useState<WorkerTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE'>('ALL');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ tasks: WorkerTask[] }>('/api/workers/tasks');
      setTasks(res.tasks);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, t.common.loadFailed]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const counts = {
    total: tasks.length,
    newAssign: tasks.filter((x) => x.assignment?.status === 'ACTIVE').length,
    pending: tasks.filter((x) => ['ASSIGNED', 'REOPENED', 'ESCALATED'].includes(x.status)).length,
    inProgress: tasks.filter((x) => x.status === 'IN_PROGRESS').length,
    completed: tasks.filter((x) => ['RESOLVED_PENDING_CONFIRMATION', 'CLOSED'].includes(x.status)).length,
    overdue: tasks.filter((x) => x.isOverdue && !['CLOSED', 'REJECTED'].includes(x.status)).length,
  };

  const filtered = tasks.filter((task) => {
    if (tab === 'PENDING') return ['ASSIGNED', 'REOPENED', 'ESCALATED'].includes(task.status);
    if (tab === 'IN_PROGRESS') return task.status === 'IN_PROGRESS';
    if (tab === 'DONE') return ['RESOLVED_PENDING_CONFIRMATION', 'CLOSED'].includes(task.status);
    if (tab === 'OVERDUE') return task.isOverdue && !['CLOSED', 'REJECTED'].includes(task.status);
    return true;
  });

  const handleQuickAccept = async (complaintId: number) => {
    try {
      await apiRequest(`/api/workers/tasks/${complaintId}/accept`, { method: 'PATCH' });
      pushToast(t.worker.acceptedToast, 'success');
      loadTasks();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.worker.acceptFailedToast, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12231E] flex items-center gap-2">
          <Wrench className="h-6 w-6 text-[#145A3E] shrink-0" aria-hidden="true" />
          <span>{t.myTasks}</span>
        </h1>
        <p className="mt-1 text-sm text-[#4A6058]">
          {fmt(t.worker.subtitle, { name: (language === 'ta' && user?.fullNameTa) || user?.fullName || '' })}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t.worker.kpiTotal, value: counts.total, color: 'text-[#12231E]' },
          { label: t.worker.kpiNew, value: counts.newAssign, color: 'text-[#0E7478]' },
          { label: t.worker.kpiPending, value: counts.pending, color: 'text-[#145A3E]' },
          { label: t.worker.kpiInProgress, value: counts.inProgress, color: 'text-[#B45309]' },
          { label: t.worker.kpiCompleted, value: counts.completed, color: 'text-[#15803D]' },
          { label: t.worker.kpiOverdue, value: counts.overdue, color: 'text-[#B91C1C]' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[#DCE5E0] bg-white p-4">
            <p className="text-xs font-medium text-[#4A6058]">{kpi.label}</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${kpi.color}`}>{loading ? '—' : kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#E6F0EC] w-fit">
        {([
          ['ALL', t.worker.filterAll],
          ['PENDING', t.worker.filterPending],
          ['IN_PROGRESS', t.worker.filterInProgress],
          ['OVERDUE', t.worker.filterOverdue],
          ['DONE', t.worker.filterCompleted],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === key ? 'bg-white text-[#145A3E] shadow-sm' : 'text-[#334841] hover:text-[#12231E]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-6 text-sm text-[#4A6058]">
          {t.worker.loadingTasks}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-8 text-center text-sm text-[#4A6058]">
          {t.worker.emptyTasks}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((task) => (
            <div key={task.id} className="rounded-xl border border-[#DCE5E0] bg-white p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold text-[#145A3E]">{task.complaintNumber}</span>
                  <PriorityText priority={task.priority} language={language} />
                </div>
                <h2 className="text-base font-bold text-[#12231E]">{task.title}</h2>
                <p className="text-xs text-[#334841] line-clamp-2">{task.description}</p>
                <p className="text-xs text-[#4A6058]">
                  {localizedName(task.panchayat, language)} · {localizedName(task.village, language)} ·{' '}
                  {fmt(t.common.wardShort, { ward: task.ward?.wardNumber ?? '—' })} · {task.landmark}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <StatusText status={task.status} language={language} isOverdue={task.isOverdue} />
                  <span className="text-[#4A6058] tabular-nums">
                    {t.sla.prefix} {formatSlaRemaining(task.originalSlaDeadline, task.isOverdue, task.status, language)}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#DCE5E0] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#4A6058] tabular-nums">
                  {t.common.filed} {formatShortDate(task.createdAt, false, language)}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {task.assignment?.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => handleQuickAccept(task.id)}
                      className="rounded-lg border border-[#145A3E] px-3 py-2 text-xs font-semibold text-[#145A3E] hover:bg-[#E6F0EC] cursor-pointer whitespace-nowrap"
                    >
                      {t.acceptTask}
                    </button>
                  )}
                  {task.latitude !== null && task.longitude !== null && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${task.latitude}&mlon=${task.longitude}#map=17/${task.latitude}/${task.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5E0] px-3 py-2 text-xs font-medium text-[#334841] hover:bg-[#F4F7F5] whitespace-nowrap"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>{t.worker.navigate}</span>
                    </a>
                  )}
                  <Link
                    to={`/complaints/${task.id}`}
                    className="rounded-lg bg-[#145A3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E412D] whitespace-nowrap"
                  >
                    {t.worker.openTask}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
