import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, Search } from 'lucide-react';
import { apiRequest } from '../services/api.ts';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { StatusText, PriorityText, formatShortDate } from '../components/StatusText.tsx';

interface TrackingResult {
  complaintNumber: string;
  title: string;
  status: string;
  priority: string;
  isOverdue: boolean;
  escalationLevel: number;
  slaDeadline: string;
  createdAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  isDemo: boolean;
  category: { nameEn: string; nameTa: string } | null;
  subcategory: { nameEn: string; nameTa: string } | null;
  department: { nameEn: string; nameTa: string } | null;
  panchayat: { nameEn: string; nameTa: string } | null;
  village: { nameEn: string; nameTa: string } | null;
  ward: { nameEn: string; nameTa: string } | null;
  history: Array<{
    id: number;
    newStatus: string;
    updatedByRole: string;
    remarks: string | null;
    createdAt: string;
  }>;
}

export function TrackComplaintPage() {
  const { language, user } = useApp();
  const t = useDict(language);
  const [searchParams, setSearchParams] = useSearchParams();
  const [input, setInput] = useState(searchParams.get('id') || 'GK-2026-000001');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TrackingResult | null>(null);

  const performLookup = async (id: string) => {
    const cleaned = id.trim().toUpperCase();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await apiRequest<{ tracking: TrackingResult }>(
        `/api/complaints/track/${encodeURIComponent(cleaned)}`
      );
      setResult(res.tracking);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.track.notFound);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId) {
      setInput(paramId);
      performLookup(paramId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim().toUpperCase();
    setSearchParams({ id: cleaned });
    performLookup(cleaned);
  };

  return (
    <div className={user ? 'space-y-6' : 'min-h-screen bg-[#F4F7F5] py-10 px-4'}>
      <div className={user ? 'max-w-3xl space-y-6' : 'max-w-3xl mx-auto space-y-6'}>
        {!user && (
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#145A3E] hover:underline">
            <ArrowLeft className="h-4 w-4" />
            <span>{fmt(t.track.backToApp, { appName: t.appName })}</span>
          </Link>
        )}

        <div className="bg-white rounded-xl border border-[#DCE5E0] p-6">
          <h1 className="text-xl font-bold text-[#12231E]">{t.trackComplaint}</h1>
          <p className="mt-1 text-sm text-[#4A6058]">{t.track.intro}</p>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.track.placeholder}
              className="flex-1 rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm font-mono uppercase"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#145A3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? t.common.searching : t.track.trackBtn}</span>
            </button>
          </form>

          {error && (
            <p className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#B91C1C]">
              {error}
            </p>
          )}
        </div>

        {result && (
          <div className="bg-white rounded-xl border border-[#DCE5E0] p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#DCE5E0]">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6058]">
                  <span className="font-mono font-semibold text-[#145A3E]">{result.complaintNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{localizedName(result.panchayat, language)}</span>
                  {result.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t.common.demoRecord}</span>
                    </>
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-[#12231E]">{result.title}</h2>
                <p className="mt-1 text-xs text-[#4A6058]">
                  {localizedName(result.category, language)}
                  {' · '}
                  {localizedName(result.village, language)}
                  {' · '}
                  {localizedName(result.ward, language)}
                </p>
              </div>
              <div className="flex flex-col sm:items-end gap-1">
                <StatusText status={result.status} language={language} isOverdue={result.isOverdue} />
                <PriorityText priority={result.priority} language={language} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-[#4A6058]">{t.track.filedOn}</p>
                <p className="mt-0.5 font-semibold tabular-nums">{formatShortDate(result.createdAt, true, language)}</p>
              </div>
              <div>
                <p className="text-[#4A6058]">{t.track.department}</p>
                <p className="mt-0.5 font-semibold">
                  {result.department ? localizedName(result.department, language) : t.track.pendingDept}
                </p>
              </div>
              <div>
                <p className="text-[#4A6058]">{t.track.slaTarget}</p>
                <p className="mt-0.5 font-semibold tabular-nums">{formatShortDate(result.slaDeadline, true, language)}</p>
              </div>
              <div>
                <p className="text-[#4A6058]">{t.track.escalationLevel}</p>
                <p className="mt-0.5 font-semibold tabular-nums">
                  {fmt(t.common.levelPrefix, { level: result.escalationLevel })}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#12231E] mb-4 flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#0E7478]" aria-hidden="true" />
                <span>{t.track.timelineTitle}</span>
              </h3>
              {result.history.length === 0 ? (
                <p className="text-sm text-[#4A6058]">{t.track.noHistory}</p>
              ) : (
                <ol className="space-y-4 border-l border-[#DCE5E0] ml-2 pl-5">
                  {result.history.map((h) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#145A3E] ring-4 ring-white" />
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-semibold text-[#12231E]">
                          {(t.statuses as Record<string, string>)[h.newStatus] ?? h.newStatus.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true" className="text-[#4A6058]">·</span>
                        <span className="text-[#4A6058]">
                          {(t.roles as Record<string, string>)[h.updatedByRole] ?? h.updatedByRole}
                        </span>
                        <span aria-hidden="true" className="text-[#4A6058]">·</span>
                        <span className="text-[#4A6058] tabular-nums">
                          {formatShortDate(h.createdAt, true, language)}
                        </span>
                      </div>
                      {h.remarks && <p className="mt-1 text-sm text-[#334841]">{h.remarks}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
