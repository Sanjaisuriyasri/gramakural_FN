import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, LayoutGrid, List, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { exportComplaintsToExcel, exportComplaintsToPdf } from '../services/exportService.ts';
import { PriorityText, StatusText, formatShortDate, formatSlaRemaining } from '../components/StatusText.tsx';
import type { ComplaintSummaryItem } from '../types/index.ts';

export function ComplaintsListPage() {
  const { user, language, categories, geography, departments, pushToast } = useApp();
  const t = useDict(language);

  const [complaints, setComplaints] = useState<ComplaintSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [categoryId, setCategoryId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [panchayatId, setPanchayatId] = useState('');
  const [villageId, setVillageId] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const parentCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status !== 'ALL') params.set('status', status);
      if (priority !== 'ALL') params.set('priority', priority);
      if (categoryId) params.set('categoryId', categoryId);
      if (departmentId) params.set('departmentId', departmentId);
      if (panchayatId) params.set('panchayatId', panchayatId);
      if (villageId) params.set('villageId', villageId);
      if (overdueOnly) params.set('overdue', 'true');

      const res = await apiRequest<{ complaints: ComplaintSummaryItem[] }>(`/api/complaints?${params.toString()}`);
      setComplaints(res.complaints);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.complaintsList.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [q, status, priority, categoryId, departmentId, panchayatId, villageId, overdueOnly, pushToast, t.complaintsList.loadFailed]);

  useEffect(() => {
    const timer = setTimeout(loadComplaints, 180);
    return () => clearTimeout(timer);
  }, [loadComplaints]);

  const isOfficial = user && ['SECRETARY', 'PRESIDENT', 'BDO'].includes(user.role);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E]">
            {user?.role === 'CITIZEN' ? t.myComplaints : t.complaints}
          </h1>
          <p className="text-sm text-[#4A6058] tabular-nums">
            {fmt(t.complaintsList.showingCount, { count: complaints.length })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOfficial && (
            <>
              <button
                type="button"
                onClick={() => exportComplaintsToExcel(complaints, t.exports.excelFilename, language)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-3 py-2 text-xs font-semibold text-[#12231E] hover:bg-[#F4F7F5] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#145A3E]" aria-hidden="true" />
                <span>{t.exportExcel}</span>
              </button>
              <button
                type="button"
                onClick={() => exportComplaintsToPdf(complaints)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-3 py-2 text-xs font-semibold text-[#12231E] hover:bg-[#F4F7F5] cursor-pointer whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5 text-[#0E7478]" aria-hidden="true" />
                <span>{t.exportPdf}</span>
              </button>
            </>
          )}
          <div className="inline-flex rounded-lg border border-[#DCE5E0] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewMode === 'table' ? 'bg-[#E6F0EC] text-[#145A3E]' : 'text-[#4A6058]'
              }`}
              aria-label={t.tableView}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.tableView}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewMode === 'card' ? 'bg-[#E6F0EC] text-[#145A3E]' : 'text-[#4A6058]'
              }`}
              aria-label={t.cardView}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.cardView}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-[#DCE5E0] bg-white p-4 space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#4A6058] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full rounded-lg border border-[#DCE5E0] pl-9 pr-3.5 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-2 text-xs bg-white">
            <option value="ALL">{t.complaintsList.allStatuses}</option>
            {Object.entries(t.statuses).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-2 text-xs bg-white">
            <option value="ALL">{t.complaintsList.allPriorities}</option>
            <option value="CRITICAL">{t.priorities.CRITICAL}</option>
            <option value="HIGH">{t.priorities.HIGH}</option>
            <option value="MEDIUM">{t.priorities.MEDIUM}</option>
            <option value="LOW">{t.priorities.LOW}</option>
          </select>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-2 text-xs bg-white">
            <option value="">{t.complaintsList.allCategories}</option>
            {parentCategories.map((c) => (
              <option key={c.id} value={c.id}>{localizedName(c, language)}</option>
            ))}
          </select>
          <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="rounded-lg border border-[#DCE5E0] px-2.5 py-2 text-xs bg-white">
            <option value="">{t.complaintsList.allDepartments}</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{localizedName(d, language)}</option>
            ))}
          </select>
          {isOfficial && (
            <select
              value={panchayatId}
              onChange={(e) => {
                setPanchayatId(e.target.value);
                setVillageId('');
              }}
              className="rounded-lg border border-[#DCE5E0] px-2.5 py-2 text-xs bg-white"
            >
              <option value="">{t.complaintsList.allPanchayats}</option>
              {geography.panchayats
                .filter((p) => user.assignedPanchayatIds.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>{localizedName(p, language)}</option>
                ))}
            </select>
          )}
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334841] px-2">
            <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} className="accent-[#B91C1C]" />
            <span>{fmt(t.complaintsList.overdueOnly, { label: t.overdue })}</span>
          </label>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-8 text-sm text-[#4A6058]">
          {t.complaintsList.loading}
        </div>
      ) : complaints.length === 0 ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-8 text-center text-sm text-[#4A6058]">
          {t.complaintsList.empty}
        </div>
      ) : viewMode === 'table' ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#DCE5E0] bg-[#F4F7F5] text-xs font-semibold text-[#4A6058]">
                <th className="py-3 px-4">{t.complaintsList.colId}</th>
                <th className="py-3 px-4">{t.complaintsList.colIssueLocation}</th>
                <th className="py-3 px-4">{t.complaintsList.colCategory}</th>
                <th className="py-3 px-4">{t.complaintsList.colPriority}</th>
                <th className="py-3 px-4">{t.complaintsList.colStatus}</th>
                <th className="py-3 px-4">{t.complaintsList.colSla}</th>
                <th className="py-3 px-4">{t.complaintsList.colFiled}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5E0] text-sm">
              {complaints.map((c) => (
                <tr key={c.id} className="hover:bg-[#F4F7F5]/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#145A3E] whitespace-nowrap">
                    <Link to={`/complaints/${c.id}`} className="hover:underline">
                      {c.complaintNumber}
                    </Link>
                  </td>
                  <td className="py-3 px-4 max-w-[280px]">
                    <Link to={`/complaints/${c.id}`} className="font-semibold text-[#12231E] hover:text-[#145A3E] block truncate">
                      {c.title}
                    </Link>
                    <p className="text-xs text-[#4A6058] truncate">
                      {localizedName(c.panchayat, language)} · {localizedName(c.village, language)} ·{' '}
                      {fmt(t.common.wardShort, { ward: c.ward?.wardNumber ?? '—' })}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334841] whitespace-nowrap">
                    {c.category ? localizedName(c.category, language) : '—'}
                  </td>
                  <td className="py-3 px-4">
                    <PriorityText priority={c.priority} language={language} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={c.status} language={language} isOverdue={c.isOverdue} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums whitespace-nowrap ${c.isOverdue && !['CLOSED', 'REJECTED'].includes(c.status) ? 'text-[#B91C1C] font-semibold' : 'text-[#4A6058]'}`}>
                    {formatSlaRemaining(c.originalSlaDeadline, c.isOverdue, c.status, language)}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#4A6058] tabular-nums whitespace-nowrap">
                    {formatShortDate(c.createdAt, false, language)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {complaints.map((c) => (
            <Link
              key={c.id}
              to={`/complaints/${c.id}`}
              className="rounded-xl border border-[#DCE5E0] bg-white p-5 hover:border-[#145A3E] transition-colors flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#4A6058]">
                  <span className="font-mono font-semibold text-[#145A3E]">{c.complaintNumber}</span>
                  <PriorityText priority={c.priority} language={language} />
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-[#12231E] line-clamp-2">{c.title}</h3>
                <p className="mt-1 text-xs text-[#4A6058]">
                  {localizedName(c.panchayat, language)} · {localizedName(c.village, language)} ·{' '}
                  {fmt(t.common.wardShort, { ward: c.ward?.wardNumber ?? '—' })}
                </p>
              </div>
              <div className="pt-3 border-t border-[#DCE5E0] flex items-center justify-between gap-2">
                <StatusText status={c.status} language={language} isOverdue={c.isOverdue} />
                <span className="text-xs text-[#4A6058] tabular-nums">{formatShortDate(c.createdAt, false, language)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
