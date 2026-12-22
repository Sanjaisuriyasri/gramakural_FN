import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { exportComplaintsToExcel, exportComplaintsToPdf } from '../services/exportService.ts';
import type { AnalyticsOverview, ComplaintSummaryItem } from '../types/index.ts';

export function AnalyticsPage() {
  const { user, language, geography, departments, pushToast } = useApp();
  const t = useDict(language);
  const [range, setRange] = useState<'ALL' | 'TODAY' | '7D' | '30D' | 'CUSTOM'>('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [panchayatId, setPanchayatId] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [villages, setVillages] = useState<Array<{ nameEn: string; nameTa: string; total: number; resolved: number; pending: number }>>([]);
  const [workers, setWorkers] = useState<Array<{ workerId: number; name: string; assigned: number; completed: number; overdue: number }>>([]);
  const [complaints, setComplaints] = useState<ComplaintSummaryItem[]>([]);

  const scopedPanchayats = geography.panchayats.filter((p) => user?.assignedPanchayatIds.includes(p.id));

  const loadAnalytics = useCallback(async () => {
    const params = new URLSearchParams();
    const now = new Date();
    if (range === 'TODAY') {
      const iso = now.toISOString().slice(0, 10);
      params.set('from', iso);
      params.set('to', iso);
    } else if (range === '7D') {
      params.set('from', new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10));
    } else if (range === '30D') {
      params.set('from', new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10));
    } else if (range === 'CUSTOM') {
      if (customFrom) params.set('from', customFrom);
      if (customTo) params.set('to', customTo);
    }
    if (panchayatId) params.set('panchayatId', panchayatId);
    if (departmentId) params.set('departmentId', departmentId);

    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      const [ov, vil, perf, comp] = await Promise.all([
        apiRequest<AnalyticsOverview>(`/api/analytics/overview${qs}`),
        apiRequest<{ data: typeof villages }>(`/api/analytics/villages${qs}`),
        apiRequest<{ workerPerformance: typeof workers }>(`/api/analytics/performance${qs}`),
        apiRequest<{ complaints: ComplaintSummaryItem[] }>(`/api/complaints${qs}`),
      ]);
      setOverview(ov);
      setVillages(vil.data);
      setWorkers(perf.workerPerformance);
      setComplaints(comp.complaints);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.analyticsPage.loadFailed, 'error');
    }
  }, [range, customFrom, customTo, panchayatId, departmentId, pushToast, t.analyticsPage.loadFailed]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const s = overview?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E]">{t.analyticsPage.title}</h1>
          <p className="text-sm text-[#4A6058] mt-1">{t.analyticsPage.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              exportComplaintsToExcel(complaints, t.exports.excelFilename, language);
              pushToast(t.analyticsPage.exportExcelSuccess, 'success');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#145A3E]" />
            <span>{t.exportExcel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportComplaintsToPdf(complaints, overview);
              pushToast(t.analyticsPage.exportPdfSuccess, 'success');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#145A3E] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{t.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="rounded-xl border border-[#DCE5E0] bg-white p-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-[#F4F7F5]">
          {(['ALL', 'TODAY', '7D', '30D', 'CUSTOM'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                range === r ? 'bg-white text-[#145A3E] shadow-sm' : 'text-[#4A6058]'
              }`}
            >
              {r === 'ALL'
                ? t.common.allTime
                : r === 'TODAY'
                ? t.common.today
                : r === '7D'
                ? t.common.last7Days
                : r === '30D'
                ? t.common.last30Days
                : t.common.custom}
            </button>
          ))}
        </div>
        {range === 'CUSTOM' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-1.5" />
            <span>{t.common.to}</span>
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-1.5" />
          </div>
        )}
        {scopedPanchayats.length > 1 && (
          <select
            value={panchayatId}
            onChange={(e) => setPanchayatId(e.target.value)}
            className="h-9 rounded-lg border border-[#DCE5E0] bg-white px-2.5 text-xs text-[#12231E]"
          >
            <option value="">{t.analyticsPage.allAssignedPanchayats}</option>
            {scopedPanchayats.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {localizedName(p, language)}
              </option>
            ))}
          </select>
        )}
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="h-9 rounded-lg border border-[#DCE5E0] bg-white px-2.5 text-xs text-[#12231E]"
        >
          <option value="">{t.analyticsPage.allDepartments}</option>
          {departments.map((d) => (
            <option key={d.id} value={String(d.id)}>
              {localizedName(d, language)}
            </option>
          ))}
        </select>
      </div>

      {/* Performance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-4">
          <p className="text-xs text-[#4A6058]">{t.analyticsPage.kpiAvgResolution}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#145A3E]">
            {fmt(t.sla.hoursShort, { hours: s?.avgResolutionHours ?? 0 })}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-4">
          <p className="text-xs text-[#4A6058]">{t.analyticsPage.kpiOverduePct}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#B91C1C]">{s?.overduePct ?? 0}%</p>
        </div>
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-4">
          <p className="text-xs text-[#4A6058]">{t.analyticsPage.kpiReopenedPct}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#B45309]">{s?.reopenedPct ?? 0}%</p>
        </div>
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-4">
          <p className="text-xs text-[#4A6058]">{t.analyticsPage.kpiRepeatWards}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#0E7478]">{overview?.hotspots.length ?? 0}</p>
        </div>
      </div>

      {/* Village Distribution Chart */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-5">
        <h2 className="text-base font-bold text-[#12231E] mb-4">{t.analyticsPage.villageChartTitle}</h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={villages.map((v) => ({ name: localizedName(v, language), Resolved: v.resolved, Pending: v.pending }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4A6058' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#4A6058' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Resolved" name={t.resolved} fill="#15803D" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Pending" name={t.pending} fill="#0E7478" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Worker Completion & Repeat Fault Locations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#DCE5E0] bg-white overflow-x-auto">
          <div className="px-5 py-4 border-b border-[#DCE5E0]">
            <h2 className="text-base font-bold text-[#12231E]">{t.analyticsPage.workerTableTitle}</h2>
          </div>
          <table className="w-full text-left border-collapse text-sm min-w-[420px]">
            <thead>
              <tr className="bg-[#F4F7F5] border-b border-[#DCE5E0] text-xs font-semibold text-[#4A6058]">
                <th className="py-2.5 px-4">{t.analyticsPage.colWorker}</th>
                <th className="py-2.5 px-4 text-right">{t.analyticsPage.colAssigned}</th>
                <th className="py-2.5 px-4 text-right">{t.analyticsPage.colCompleted}</th>
                <th className="py-2.5 px-4 text-right">{t.analyticsPage.colOverdue}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5E0]">
              {workers.map((w) => (
                <tr key={w.workerId}>
                  <td className="py-2.5 px-4 font-medium">{w.name}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{w.assigned}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#15803D]">{w.completed}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#B91C1C]">{w.overdue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-xl border border-[#DCE5E0] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE5E0]">
            <h2 className="text-base font-bold text-[#12231E]">{t.analyticsPage.hotspotsTitle}</h2>
          </div>
          {!overview?.hotspots.length ? (
            <div className="p-6 text-sm text-[#4A6058]">{t.analyticsPage.hotspotsEmpty}</div>
          ) : (
            <div className="divide-y divide-[#DCE5E0]">
              {overview.hotspots.map((h) => (
                <div key={h.wardId} className="px-5 py-3 flex items-center justify-between text-sm gap-2">
                  <span className="font-medium text-[#12231E]">{localizedName(h, language)}</span>
                  <span className="font-mono font-bold text-[#B45309] tabular-nums whitespace-nowrap">
                    {fmt(t.common.complaintsCount, { count: h.count })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
