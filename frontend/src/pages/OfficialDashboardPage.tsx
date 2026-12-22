import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { exportComplaintsToExcel, exportComplaintsToPdf } from '../services/exportService.ts';
import { PriorityText, StatusText, formatShortDate, formatSlaRemaining } from '../components/StatusText.tsx';
import type { AnalyticsOverview, ComplaintSummaryItem } from '../types/index.ts';

const CHART_COLORS = ['#145A3E', '#0E7478', '#B45309', '#3F7C67', '#6B8F82', '#B91C1C', '#4A6058'];

export function OfficialDashboardPage({ roleKey }: { roleKey: 'SECRETARY' | 'PRESIDENT' | 'BDO' }) {
  const { user, language, geography, departments, pushToast } = useApp();
  const t = useDict(language);

  const roleHeading =
    roleKey === 'BDO'
      ? t.official.bdoTitle
      : roleKey === 'PRESIDENT'
      ? t.official.presidentTitle
      : t.official.secretaryTitle;

  const pdfTitle =
    roleKey === 'BDO'
      ? 'BDO / District Monitoring Report'
      : roleKey === 'PRESIDENT'
      ? 'Panchayat President Report'
      : 'Panchayat Secretary Report';

  const [blockFilter, setBlockFilter] = useState('');
  const [panchayatFilter, setPanchayatFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [dateRange, setDateRange] = useState<'ALL' | '7D' | '30D'>('ALL');

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [catData, setCatData] = useState<Array<{ nameEn: string; nameTa: string; count: number; resolved: number }>>([]);
  const [deptData, setDeptData] = useState<Array<{ nameEn: string; nameTa: string; total: number; resolved: number; pending: number; overdue: number }>>([]);
  const [villageData, setVillageData] = useState<Array<{ nameEn: string; nameTa: string; total: number; resolved: number; pending: number }>>([]);
  const [panchayatPerf, setPanchayatPerf] = useState<Array<{ panchayatId: number; nameEn: string; nameTa: string; villages: number; total: number; closed: number; pending: number; overdue: number; escalated: number; resolutionRate: number }>>([]);
  const [complaints, setComplaints] = useState<ComplaintSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkingEsc, setCheckingEsc] = useState(false);

  const scopedPanchayats = useMemo(
    () => geography.panchayats.filter((p) => user?.assignedPanchayatIds.includes(p.id)),
    [geography.panchayats, user]
  );

  const scopedBlocks = useMemo(() => {
    const blockIds = new Set(scopedPanchayats.map((p) => p.blockId));
    return geography.blocks.filter((b) => blockIds.has(b.id));
  }, [geography.blocks, scopedPanchayats]);

  const filteredPanchayatOptions = useMemo(
    () => scopedPanchayats.filter((p) => !blockFilter || String(p.blockId) === blockFilter),
    [scopedPanchayats, blockFilter]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (blockFilter) params.set('blockId', blockFilter);
    if (panchayatFilter) params.set('panchayatId', panchayatFilter);
    if (deptFilter) params.set('departmentId', deptFilter);
    if (dateRange === '7D') {
      params.set('from', new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
    } else if (dateRange === '30D') {
      params.set('from', new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
    }
    const qs = params.toString() ? `?${params.toString()}` : '';

    const listParams = new URLSearchParams();
    if (panchayatFilter) listParams.set('panchayatId', panchayatFilter);
    if (deptFilter) listParams.set('departmentId', deptFilter);
    if (dateRange === '7D') {
      listParams.set('from', new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
    } else if (dateRange === '30D') {
      listParams.set('from', new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
    }
    const listQs = listParams.toString() ? `?${listParams.toString()}` : '';

    try {
      const [ov, cat, dept, vil, perf, comp] = await Promise.all([
        apiRequest<AnalyticsOverview>(`/api/analytics/overview${qs}`),
        apiRequest<{ data: typeof catData }>(`/api/analytics/categories${qs}`),
        apiRequest<{ data: typeof deptData }>(`/api/analytics/departments${qs}`),
        apiRequest<{ data: typeof villageData }>(`/api/analytics/villages${qs}`),
        apiRequest<{ panchayatComparison: typeof panchayatPerf }>(`/api/analytics/performance${qs}`),
        apiRequest<{ complaints: ComplaintSummaryItem[] }>(`/api/complaints${listQs}`),
      ]);
      setOverview(ov);
      setCatData(cat.data);
      setDeptData(dept.data);
      setVillageData(vil.data);
      setPanchayatPerf(
        blockFilter
          ? perf.panchayatComparison.filter((p) => {
              const meta = scopedPanchayats.find((sp) => sp.id === p.panchayatId);
              return meta ? String(meta.blockId) === blockFilter : true;
            })
          : perf.panchayatComparison
      );
      setComplaints(
        blockFilter
          ? comp.complaints.filter((c) => {
              const meta = scopedPanchayats.find((sp) => sp.id === c.panchayatId);
              return meta ? String(meta.blockId) === blockFilter : true;
            })
          : comp.complaints
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.official.dashboardLoadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [blockFilter, panchayatFilter, deptFilter, dateRange, scopedPanchayats, pushToast, t.official.dashboardLoadFailed]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRunEscalationCheck = async () => {
    setCheckingEsc(true);
    try {
      const res = await apiRequest<{
        summary: { checkedCount: number; markedOverdueCount: number; newEscalationsCount: number };
      }>('/api/escalations/run-check', { method: 'POST' });
      const resSummary = res.summary;
      pushToast(
        fmt(t.official.escalationCheckResult, {
          triggered: resSummary.newEscalationsCount,
          reminders: resSummary.markedOverdueCount,
        }),
        'success'
      );
      loadDashboard();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.official.escalationCheckFailed, 'error');
    } finally {
      setCheckingEsc(false);
    }
  };

  const s = overview?.summary;
  const urgentComplaints = complaints.filter(
    (c) => (c.priority === 'CRITICAL' || c.isOverdue || c.status === 'ESCALATED') && !['CLOSED', 'REJECTED'].includes(c.status)
  );
  const overdueComplaints = complaints.filter(
    (c) => c.isOverdue && !['CLOSED', 'REJECTED'].includes(c.status)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E]">{roleHeading}</h1>
          <p className="text-sm text-[#4A6058]">
            {roleKey === 'BDO'
              ? fmt(t.official.bdoSubtitle, { panchayats: scopedPanchayats.length, blocks: scopedBlocks.length })
              : t.official.localSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checkingEsc}
            onClick={handleRunEscalationCheck}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#B91C1C]/40 bg-white px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{checkingEsc ? t.common.checking : t.runEscalationCheck}</span>
          </button>
          <button
            type="button"
            onClick={() => exportComplaintsToExcel(complaints, t.exports.excelFilename, language)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#12231E] hover:bg-[#F4F7F5] cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#145A3E]" aria-hidden="true" />
            <span>{t.exportExcel}</span>
          </button>
          <button
            type="button"
            onClick={() => exportComplaintsToPdf(complaints, overview, pdfTitle)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#145A3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0E412D] cursor-pointer whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.exportPdf}</span>
          </button>
        </div>
      </div>

      {/* Geographical & Department Filters */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {scopedBlocks.length > 1 && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.block}</span>
              <select
                value={blockFilter}
                onChange={(e) => {
                  setBlockFilter(e.target.value);
                  setPanchayatFilter('');
                }}
                className="w-full h-10 rounded-lg border border-[#DCE5E0] bg-white px-3 text-sm text-[#12231E]"
              >
                <option value="">{t.official.allAssignedBlocks}</option>
                {scopedBlocks.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {localizedName(b, language)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {scopedPanchayats.length > 1 && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.panchayat}</span>
              <select
                value={panchayatFilter}
                onChange={(e) => setPanchayatFilter(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#DCE5E0] bg-white px-3 text-sm text-[#12231E]"
              >
                <option value="">{t.official.allAssignedPanchayats}</option>
                {filteredPanchayatOptions.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {localizedName(p, language)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.department}</span>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#DCE5E0] bg-white px-3 text-sm text-[#12231E]"
            >
              <option value="">{t.official.allDepartments}</option>
              {departments.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {localizedName(d, language)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.official.timeframe}</span>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as 'ALL' | '7D' | '30D')}
              className="w-full h-10 rounded-lg border border-[#DCE5E0] bg-white px-3 text-sm text-[#12231E]"
            >
              <option value="ALL">{t.official.allTimeLower}</option>
              <option value="7D">{t.official.last7DaysLower}</option>
              <option value="30D">{t.official.last30DaysLower}</option>
            </select>
          </label>
        </div>
      </section>

      {/* 8 Summary KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          { label: t.totalComplaints, val: s?.total ?? 0, tone: 'text-[#12231E]' },
          { label: t.newComplaints, val: s?.registered ?? 0, tone: 'text-[#0E7478]' },
          { label: t.underReview, val: s?.underReview ?? 0, tone: 'text-[#0E7478]' },
          { label: t.assigned, val: s?.assigned ?? 0, tone: 'text-[#145A3E]' },
          { label: t.inProgress, val: s?.inProgress ?? 0, tone: 'text-[#B45309]' },
          { label: t.closed, val: s?.closed ?? 0, tone: 'text-[#15803D]' },
          { label: t.overdue, val: s?.overdue ?? 0, tone: 'text-[#B91C1C]' },
          { label: t.escalated, val: s?.escalated ?? 0, tone: 'text-[#B91C1C]' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[#DCE5E0] bg-white p-4">
            <p className="text-xs font-medium text-[#4A6058]">{kpi.label}</p>
            <p className={`mt-1.5 text-2xl font-bold tabular-nums ${kpi.tone}`}>{loading ? '—' : kpi.val}</p>
          </div>
        ))}
      </section>

      {/* Multi-Panchayat Comparison */}
      {panchayatPerf.length > 0 && (
        <section className="rounded-xl border border-[#DCE5E0] bg-white overflow-x-auto">
          <div className="px-5 py-4 border-b border-[#DCE5E0] flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#12231E]">{t.official.panchayatPerformance}</h2>
            <Link to="/escalations" className="text-xs font-semibold text-[#145A3E] hover:underline whitespace-nowrap">
              {t.official.openEscalationMonitor}
            </Link>
          </div>
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[#DCE5E0] bg-[#F4F7F5] text-xs font-semibold text-[#4A6058]">
                <th className="py-2.5 px-4">{t.official.colPanchayat}</th>
                <th className="py-2.5 px-4 text-right">{t.common.village}</th>
                <th className="py-2.5 px-4 text-right">{t.official.colTotal}</th>
                <th className="py-2.5 px-4 text-right">{t.official.colPending}</th>
                <th className="py-2.5 px-4 text-right">{t.official.colClosed}</th>
                <th className="py-2.5 px-4 text-right">{t.official.colOverdue}</th>
                <th className="py-2.5 px-4 text-right">{t.official.colEscalated}</th>
                <th className="py-2.5 px-4 text-right">{t.resolved} (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5E0] text-sm">
              {panchayatPerf.map((p) => (
                <tr key={p.panchayatId} className="hover:bg-[#F4F7F5]/60">
                  <td className="py-3 px-4 font-semibold text-[#12231E]">{localizedName(p, language)}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#4A6058]">{p.villages}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-medium">{p.total}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#0E7478]">{p.pending}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#15803D]">{p.closed}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#B91C1C] font-medium">{p.overdue}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#B91C1C]">{p.escalated}</td>
                  <td className="py-3 px-4 text-right tabular-nums font-bold text-[#145A3E]">{p.resolutionRate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Charts Row: Category + Department */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-5">
          <h2 className="text-base font-bold text-[#12231E] mb-4">{t.official.chartByCategory}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={catData.map((d) => ({ name: localizedName(d, language), value: d.count }))}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={82}
                  label={({ name, value }) => `${name} (${value})`}
                >
                  {catData.map((_entry, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#DCE5E0] bg-white p-5">
          <h2 className="text-base font-bold text-[#12231E] mb-4">{t.official.chartDeptPerformance}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={deptData.map((d) => ({
                  name: language === 'ta' ? d.nameTa : d.nameEn.split(' ')[0],
                  Resolved: d.resolved,
                  Pending: d.pending,
                  Overdue: d.overdue,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4A6058' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#4A6058' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Resolved" name={t.official.seriesResolved} fill="#15803D" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pending" name={t.official.seriesPending} fill="#0E7478" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Overdue" name={t.official.seriesOverdue} fill="#B91C1C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Village-Wise Analytics */}
      {villageData.length > 0 && (
        <section className="rounded-xl border border-[#DCE5E0] bg-white p-5">
          <h2 className="text-base font-bold text-[#12231E] mb-4">{t.official.chartVillageAnalytics}</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={villageData.map((v) => ({
                  name: localizedName(v, language),
                  Resolved: v.resolved,
                  Pending: v.pending,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4A6058' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#4A6058' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Resolved" name={t.official.seriesResolved} fill="#145A3E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pending" name={t.official.seriesPending} fill="#0E7478" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Monthly Trend + Urgent / Overdue Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-[#DCE5E0] bg-white p-5">
          <h2 className="text-base font-bold text-[#12231E] mb-4">{t.official.chartMonthlyTrend}</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overview?.monthlyTrends ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#4A6058' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#4A6058' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="total" name={t.official.seriesTotal} stroke="#145A3E" strokeWidth={2.5} />
                <Line type="monotone" dataKey="resolved" name={t.official.seriesResolved} stroke="#0E7478" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#DCE5E0] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE5E0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#12231E]">{t.official.urgentQueueTitle}</h2>
              <p className="text-xs text-[#4A6058] tabular-nums mt-0.5">
                {fmt(t.official.overdueCountSubtitle, { count: overdueComplaints.length })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {overdueComplaints.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportComplaintsToExcel(overdueComplaints, 'GramaKural_Overdue_Report.xlsx', language)}
                  className="text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer whitespace-nowrap"
                >
                  {t.official.exportOverdue}
                </button>
              )}
              <Link to="/complaints" className="text-xs font-semibold text-[#145A3E] hover:underline whitespace-nowrap">
                {t.common.viewAll}
              </Link>
            </div>
          </div>
          {urgentComplaints.length === 0 ? (
            <div className="p-6 text-sm text-[#4A6058]">{t.official.emptyUrgent}</div>
          ) : (
            <div className="divide-y divide-[#DCE5E0]">
              {urgentComplaints.slice(0, 6).map((c) => (
                <Link key={c.id} to={`/complaints/${c.id}`} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#F4F7F5]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#145A3E]">{c.complaintNumber}</span>
                      <PriorityText priority={c.priority} language={language} />
                      <span className="text-[#4A6058]">{localizedName(c.panchayat, language)}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#12231E] truncate mt-0.5">{c.title}</p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-0.5 shrink-0">
                    <StatusText status={c.status} language={language} isOverdue={c.isOverdue} />
                    <span className="text-xs text-[#B91C1C] tabular-nums">
                      {formatSlaRemaining(c.originalSlaDeadline, c.isOverdue, c.status, language)} ·{' '}
                      {formatShortDate(c.createdAt, false, language)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
