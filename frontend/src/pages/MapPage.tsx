import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { VillageMap } from '../components/VillageMap.tsx';
import { PriorityText, StatusText, formatShortDate } from '../components/StatusText.tsx';
import type { ComplaintSummaryItem } from '../types/index.ts';

export function MapPage() {
  const { user, language, categories, geography, pushToast } = useApp();
  const t = useDict(language);
  const navigate = useNavigate();

  const [complaints, setComplaints] = useState<ComplaintSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [panchayatFilter, setPanchayatFilter] = useState('');

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );

  const scopedPanchayats = useMemo(() => {
    if (!user) return [];
    return geography.panchayats.filter((p) => user.assignedPanchayatIds.includes(p.id));
  }, [geography.panchayats, user]);

  const loadComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (panchayatFilter) params.set('panchayatId', panchayatFilter);
      const res = await apiRequest<{ complaints: ComplaintSummaryItem[] }>(
        `/api/complaints${params.toString() ? `?${params.toString()}` : ''}`
      );
      setComplaints(res.complaints);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.mapPage.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, categoryFilter, panchayatFilter, pushToast, t.mapPage.loadFailed]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const mappedComplaints = useMemo(
    () => complaints.filter((c) => c.latitude !== null && c.longitude !== null),
    [complaints]
  );

  const unmappedCount = complaints.length - mappedComplaints.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E] tracking-tight">{t.mapPage.title}</h1>
          <p className="text-sm text-[#4A6058] mt-1">{t.mapPage.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={loadComplaints}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE5E0] bg-white text-sm font-medium text-[#12231E] hover:bg-[#EDF3F0] transition-colors disabled:opacity-60 min-h-[44px] whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.common.refresh}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#DCE5E0] rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.status}</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
            >
              <option value="">{t.mapPage.allStatuses}</option>
              {Object.entries(t.statuses).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.priority}</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
            >
              <option value="">{t.mapPage.allPriorities}</option>
              {Object.entries(t.priorities).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.category}</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
            >
              <option value="">{t.mapPage.allCategories}</option>
              {parentCategories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {localizedName(cat, language)}
                </option>
              ))}
            </select>
          </label>

          {scopedPanchayats.length > 1 && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.panchayat}</span>
              <select
                value={panchayatFilter}
                onChange={(e) => setPanchayatFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
              >
                <option value="">{t.complaintsList.allPanchayats}</option>
                {scopedPanchayats.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {localizedName(p, language)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Legend & summary */}
        <div className="mt-4 pt-3 border-t border-[#DCE5E0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A6058]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
              <span>{t.mapPage.legendOverdue}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" aria-hidden="true" />
              <span>{t.mapPage.legendAwaiting}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0E7478]" aria-hidden="true" />
              <span>{t.mapPage.legendActive}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" aria-hidden="true" />
              <span>{t.mapPage.legendClosed}</span>
            </span>
          </div>
          <div className="tabular-nums font-medium text-[#12231E]">
            {fmt(t.mapPage.mappedCount, { count: mappedComplaints.length })}
            {unmappedCount > 0 ? ` · ${fmt(t.mapPage.unmappedNote, { count: unmappedCount })}` : ''}
          </div>
        </div>
      </div>

      {/* Main map */}
      <div className="bg-white border border-[#DCE5E0] rounded-xl p-2">
        {loading ? (
          <div className="h-[460px] flex items-center justify-center text-sm text-[#4A6058]">
            {t.common.loading}
          </div>
        ) : mappedComplaints.length === 0 ? (
          <div className="h-[340px] flex flex-col items-center justify-center text-center px-6">
            <MapPin className="h-8 w-8 text-[#4A6058] mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#12231E]">{t.mapPage.emptyMap}</p>
          </div>
        ) : (
          <VillageMap
            heightClass="h-[480px]"
            complaints={mappedComplaints}
            language={language}
            onSelectComplaint={(id) => navigate(`/complaints/${id}`)}
          />
        )}
      </div>

      {/* Pinned issue list */}
      {mappedComplaints.length > 0 && (
        <div className="bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE5E0] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#12231E]">
              {fmt(t.mapPage.mappedCount, { count: mappedComplaints.length })}
            </h2>
            <span className="text-xs text-[#4A6058] tabular-nums">{mappedComplaints.length}</span>
          </div>
          <div className="divide-y divide-[#DCE5E0]">
            {mappedComplaints.slice(0, 12).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => navigate(`/complaints/${c.id}`)}
                className="w-full text-left px-5 py-3.5 hover:bg-[#F4F7F5] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4A6058]">
                    <span className="font-mono font-semibold text-[#145A3E]">{c.complaintNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{localizedName(c.panchayat, language)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{localizedName(c.ward, language)}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#12231E] truncate mt-0.5">{c.title}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 shrink-0">
                  <StatusText status={c.status} language={language} isOverdue={c.isOverdue} />
                  <PriorityText priority={c.priority} language={language} />
                  <span className="text-xs text-[#4A6058] tabular-nums">{formatShortDate(c.createdAt, false, language)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
