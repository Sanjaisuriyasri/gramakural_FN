import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { formatShortDate } from '../components/StatusText.tsx';

interface EscalationItem {
  id: number;
  level: number;
  targetRole: string;
  reason: string;
  triggeredBy: string;
  status: string;
  createdAt: string;
  complaint: {
    id: number;
    complaintNumber: string;
    title: string;
    priority: string;
    status: string;
    panchayat: { nameEn: string; nameTa: string } | null;
  } | null;
  remarks: Array<{
    id: number;
    authorRole: string;
    authorName: string;
    remarkText: string;
    createdAt: string;
  }>;
}

export function EscalationsPage() {
  const { language, pushToast } = useApp();
  const t = useDict(language);
  const [items, setItems] = useState<EscalationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [draftRemarks, setDraftRemarks] = useState<Record<number, string>>({});

  const loadEscalations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ escalations: EscalationItem[] }>('/api/escalations');
      setItems(res.escalations);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.escalationsPage.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, t.escalationsPage.loadFailed]);

  useEffect(() => {
    loadEscalations();
  }, [loadEscalations]);

  const runCheck = async () => {
    setChecking(true);
    try {
      const res = await apiRequest<{
        summary: { checkedCount: number; markedOverdueCount: number; newEscalationsCount: number; remindersSentCount?: number };
      }>('/api/escalations/run-check', { method: 'POST' });
      pushToast(
        fmt(t.escalationsPage.evaluatedToast, {
          triggered: res.summary.newEscalationsCount,
          reminders: res.summary.remindersSentCount ?? res.summary.markedOverdueCount,
        }),
        'success'
      );
      loadEscalations();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.escalationsPage.checkFailedToast, 'error');
    } finally {
      setChecking(false);
    }
  };

  const addRemark = async (escId: number) => {
    const text = (draftRemarks[escId] || '').trim();
    if (text.length < 3) return;
    try {
      await apiRequest(`/api/escalations/${escId}/remarks`, {
        method: 'POST',
        body: JSON.stringify({ remarkText: text }),
      });
      setDraftRemarks((prev) => ({ ...prev, [escId]: '' }));
      pushToast(t.escalationsPage.instructionSavedToast, 'success');
      loadEscalations();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.escalationsPage.instructionFailedToast, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E] flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-[#B91C1C] shrink-0" aria-hidden="true" />
            <span>{t.escalationsPage.title}</span>
          </h1>
          <p className="text-sm text-[#4A6058] mt-1">{t.escalationsPage.subtitle}</p>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={runCheck}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#145A3E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E412D] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
          <span>{checking ? t.common.checking : t.escalationsPage.runCheckBtn}</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-6 text-sm text-[#4A6058]">
          {t.escalationsPage.loading}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[#DCE5E0] bg-white p-8 text-center text-sm text-[#4A6058]">
          {t.escalationsPage.empty}
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((esc) => {
            const targetRoleLabel = (t.roles as Record<string, string>)[esc.targetRole] ?? esc.targetRole;
            const escStatusLabel = (t.escalationStatuses as Record<string, string>)[esc.status] ?? esc.status;
            return (
              <div key={esc.id} className="rounded-xl border border-[#DCE5E0] bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#B91C1C]">
                        {fmt(t.sla.escalationLevelArrow, { level: esc.level, role: targetRoleLabel })}
                      </span>
                      <span aria-hidden="true" className="text-[#4A6058]">·</span>
                      {esc.complaint && (
                        <Link
                          to={`/complaints/${esc.complaint.id}`}
                          className="font-mono font-semibold text-[#145A3E] hover:underline"
                        >
                          {esc.complaint.complaintNumber}
                        </Link>
                      )}
                      <span aria-hidden="true" className="text-[#4A6058]">·</span>
                      <span className="text-[#4A6058]">{localizedName(esc.complaint?.panchayat, language)}</span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-[#12231E]">{esc.complaint?.title}</h2>
                    <p className="mt-1 text-sm text-[#334841]">{esc.reason}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#4A6058] tabular-nums shrink-0">
                    {escStatusLabel} · {formatShortDate(esc.createdAt, true, language)}
                  </span>
                </div>

                {esc.remarks.length > 0 && (
                  <div className="rounded-lg bg-[#F4F7F5] p-3.5 space-y-2">
                    {esc.remarks.map((r) => (
                      <p key={r.id} className="text-xs text-[#12231E]">
                        <strong className="text-[#145A3E]">
                          {r.authorName} ({(t.roles as Record<string, string>)[r.authorRole] ?? r.authorRole}):
                        </strong>{' '}
                        {r.remarkText}{' '}
                        <span className="text-[#4A6058] tabular-nums">
                          · {formatShortDate(r.createdAt, true, language)}
                        </span>
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draftRemarks[esc.id] || ''}
                    onChange={(e) => setDraftRemarks((prev) => ({ ...prev, [esc.id]: e.target.value }))}
                    placeholder={t.escalationsPage.instructionPlaceholder}
                    className="flex-1 rounded-lg border border-[#DCE5E0] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => addRemark(esc.id)}
                    className="rounded-lg bg-[#145A3E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E412D] cursor-pointer whitespace-nowrap"
                  >
                    {t.escalationsPage.postInstructionBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
