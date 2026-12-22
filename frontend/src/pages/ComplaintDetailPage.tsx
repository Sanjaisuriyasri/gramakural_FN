import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  GitBranch,
  RotateCcw,
  Sparkles,
  Star,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import { VillageMap } from '../components/VillageMap.tsx';
import { ReadAloudButton } from '../components/VoiceControls.tsx';
import { PriorityText, StatusText, formatShortDate, formatSlaRemaining } from '../components/StatusText.tsx';
import type { ComplaintDetail, ComplaintSummaryItem, WorkerInfo } from '../types/index.ts';

async function fileToDataUrl(
  file: File,
  msgs: { invalid: string; tooLarge: string; readFailed: string }
): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error(msgs.invalid);
  }
  if (file.size > 3.2 * 1024 * 1024) {
    throw new Error(msgs.tooLarge);
  }
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error(msgs.readFailed));
    r.readAsDataURL(file);
  });
}

export function ComplaintDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, language, departments, pushToast } = useApp();
  const t = useDict(language);

  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [suggestedDeptId, setSuggestedDeptId] = useState<number>(0);
  const [workers, setWorkers] = useState<WorkerInfo[]>([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState<number>(0);
  const [assignNotes, setAssignNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  const [afterPhotoUrl, setAfterPhotoUrl] = useState('');
  const [completionRemarks, setCompletionRemarks] = useState('');
  const [startRemarks, setStartRemarks] = useState('');

  const [rating, setRating] = useState(5);
  const [confirmComments, setConfirmComments] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenBox, setShowReopenBox] = useState(false);

  const [escRemarkText, setEscRemarkText] = useState('');
  const [aiBriefing, setAiBriefing] = useState<{ summaryEn: string; summaryTa: string; repeatFaultHint: string } | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ complaint: ComplaintDetail }>(`/api/complaints/${id}`);
      setDetail(res.complaint);
      setSuggestedDeptId(res.complaint.departmentId || departments[0]?.id || 0);
      if (user?.role === 'SECRETARY') {
        try {
          const sug = await apiRequest<{
            suggestedDepartmentId: number | null;
            suggestedWorker: WorkerInfo | null;
            candidates: WorkerInfo[];
          }>(`/api/complaints/${id}/suggest-worker`);
          setWorkers(sug.candidates);
          if (sug.suggestedDepartmentId) setSuggestedDeptId(sug.suggestedDepartmentId);
          if (sug.suggestedWorker) setSelectedWorkerId(sug.suggestedWorker.userId);
        } catch {
          // ignore
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.detail.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [id, user?.role, departments, t.detail.loadFailed]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      pushToast(successMessage, 'success');
      await loadDetail();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.common.actionFailed;
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignOrReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !selectedWorkerId || !suggestedDeptId) return;
    const activeAssign = detail.assignments.find((a) => ['ACTIVE', 'ACCEPTED', 'IN_PROGRESS'].includes(a.status));

    await runAction(async () => {
      if (activeAssign) {
        if (!assignNotes.trim() || assignNotes.trim().length < 5) {
          throw new Error(t.validation.reassignReasonRequired);
        }
        await apiRequest(`/api/assignments/${activeAssign.id}/reassign`, {
          method: 'POST',
          body: JSON.stringify({
            departmentId: suggestedDeptId,
            workerUserId: selectedWorkerId,
            reason: assignNotes.trim(),
          }),
        });
      } else {
        await apiRequest('/api/assignments', {
          method: 'POST',
          body: JSON.stringify({
            complaintId: detail.id,
            departmentId: suggestedDeptId,
            workerUserId: selectedWorkerId,
            notes: assignNotes.trim() || 'Assigned by Panchayat Secretary.',
          }),
        });
      }
      setAssignNotes('');
    }, activeAssign ? t.detail.reassignedToast : t.detail.assignedToast);
  };

  const handleAfterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, {
        invalid: t.validation.selectValidImage,
        tooLarge: t.validation.imageTooLarge,
        readFailed: t.validation.imageReadFailed,
      });
      setAfterPhotoUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.validation.selectValidImage);
    }
  };

  const handleAiSummarize = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ summary: typeof aiBriefing }>('/api/ai/summarize', {
        method: 'POST',
        body: JSON.stringify({ complaintId: detail.id }),
      });
      setAiBriefing(res.summary);
      pushToast(t.detail.aiBriefingGenerated, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.detail.aiBriefingFailed, 'info');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[#4A6058]">{t.detail.loading}</div>;
  }

  if (!detail) {
    return (
      <div className="rounded-xl border border-[#DCE5E0] bg-white p-8 space-y-3">
        <p className="text-sm text-[#B91C1C]">{error || t.detail.notFound}</p>
        <button type="button" onClick={() => navigate(-1)} className="text-sm font-semibold text-[#145A3E] cursor-pointer">
          {t.common.goBack}
        </button>
      </div>
    );
  }

  const beforePhotos = detail.media.filter((m) => ['INITIAL', 'BEFORE'].includes(m.mediaType));
  const afterPhotos = detail.media.filter((m) => m.mediaType === 'AFTER');
  const latestEvidence = detail.resolutionEvidence[0] ?? null;
  const isOfficial = user && ['SECRETARY', 'PRESIDENT', 'BDO'].includes(user.role);
  const canCitizenConfirm = user?.role === 'CITIZEN' && detail.status === 'RESOLVED_PENDING_CONFIRMATION';
  const canWorkerAct = user?.role === 'WORKER' && detail.currentWorkerId === user.id && !['CLOSED', 'REJECTED'].includes(detail.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#145A3E] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.back}</span>
        </button>

        {isOfficial && (
          <button
            type="button"
            disabled={busy}
            onClick={handleAiSummarize}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E7478] bg-[#E6F2F3] px-3.5 py-2 text-xs font-semibold text-[#0E7478] hover:bg-[#d5e9eb] cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.aiSummary}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Main Header Card */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A6058]">
              <span className="font-mono font-bold text-[#145A3E]">{detail.complaintNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{localizedName(detail.category, language)}</span>
              {detail.subcategory && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{localizedName(detail.subcategory, language)}</span>
                </>
              )}
              {detail.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t.common.demoRecord}</span>
                </>
              )}
            </div>
            <h1 className="text-xl lg:text-2xl font-bold text-[#12231E]">{detail.title}</h1>
            <p className="text-sm text-[#334841] leading-relaxed">{detail.description}</p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <ReadAloudButton text={`${detail.title}. ${detail.description}`} language={language} />
            </div>
          </div>

          <div className="flex flex-col lg:items-end gap-1.5 shrink-0">
            <StatusText status={detail.status} language={language} isOverdue={detail.isOverdue} />
            <PriorityText priority={detail.priority} language={language} />
            <p className={`text-xs tabular-nums ${detail.isOverdue && !['CLOSED', 'REJECTED'].includes(detail.status) ? 'text-[#B91C1C] font-semibold' : 'text-[#4A6058]'}`}>
              {t.sla.prefix} {formatSlaRemaining(detail.originalSlaDeadline, detail.isOverdue, detail.status, language)}
            </p>
            {detail.escalationLevel > 0 && (
              <p className="text-xs font-semibold text-[#B91C1C]">
                {fmt(t.sla.escalationLevel, { level: detail.escalationLevel })}
              </p>
            )}
          </div>
        </div>

        {(aiBriefing || detail.aiSummary) && (
          <div className="rounded-lg border border-[#0E7478]/25 bg-[#F4F7F5] p-4 space-y-1">
            <p className="text-xs font-semibold text-[#0E7478]">{t.detail.aiBriefingTitle}</p>
            <p className="text-sm text-[#12231E]">
              {aiBriefing ? (language === 'ta' ? aiBriefing.summaryTa : aiBriefing.summaryEn) : detail.aiSummary}
            </p>
            {aiBriefing?.repeatFaultHint && (
              <p className="text-xs text-[#4A6058]">
                {t.detail.suggestedCheck} {aiBriefing.repeatFaultHint}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-[#DCE5E0] text-xs">
          <div>
            <p className="text-[#4A6058]">{t.detail.metaPanchayatVillage}</p>
            <p className="mt-0.5 font-semibold text-[#12231E]">
              {localizedName(detail.panchayat, language)} · {localizedName(detail.village, language)}
            </p>
          </div>
          <div>
            <p className="text-[#4A6058]">{t.detail.metaWardLandmark}</p>
            <p className="mt-0.5 font-semibold text-[#12231E]">
              {localizedName(detail.ward, language)} · {detail.landmark}
            </p>
          </div>
          <div>
            <p className="text-[#4A6058]">{t.detail.metaDeptWorker}</p>
            <p className="mt-0.5 font-semibold text-[#12231E]">
              {detail.department ? localizedName(detail.department, language) : t.common.unmapped} ·{' '}
              {detail.currentWorker?.fullName || t.common.unassigned}
            </p>
          </div>
          <div>
            <p className="text-[#4A6058]">{t.detail.metaFiledOn}</p>
            <p className="mt-0.5 font-semibold tabular-nums text-[#12231E]">
              {formatShortDate(detail.createdAt, true, language)}
            </p>
          </div>
        </div>
      </section>

      {/* CITIZEN VERIFICATION & REOPEN PANEL */}
      {canCitizenConfirm && (
        <section className="rounded-xl border border-[#145A3E] bg-[#E6F0EC] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#145A3E] font-bold">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.detail.citizenPanelTitle}</span>
          </div>
          <p className="text-sm text-[#334841]">{t.detail.citizenPanelBody}</p>

          {!showReopenBox ? (
            <div className="space-y-4 bg-white rounded-lg border border-[#DCE5E0] p-4">
              <div>
                <p className="text-xs font-medium text-[#334841] mb-1.5">{t.detail.rateQuality}</p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="p-1.5 cursor-pointer"
                      aria-label={fmt(t.detail.rateStarsAria, { stars: n })}
                    >
                      <Star className={`h-6 w-6 ${n <= rating ? 'fill-[#B45309] text-[#B45309]' : 'text-[#DCE5E0]'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={confirmComments}
                onChange={(e) => setConfirmComments(e.target.value)}
                placeholder={t.detail.citizenRemarkPlaceholder}
                className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest(`/api/resolutions/${detail.id}/confirm`, {
                        method: 'POST',
                        body: JSON.stringify({ rating, comments: confirmComments }),
                      });
                    }, t.detail.confirmedToast)
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#145A3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t.confirmClosure}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReopenBox(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#B91C1C] bg-white px-5 py-2.5 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t.rejectReopen}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 bg-white rounded-lg border border-[#B91C1C]/30 p-4">
              <label htmlFor="reopen-r" className="block text-xs font-semibold text-[#B91C1C]">
                {t.detail.reopenTitle}
              </label>
              <textarea
                id="reopen-r"
                rows={3}
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder={t.detail.reopenPlaceholder}
                className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || reopenReason.trim().length < 5}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest(`/api/resolutions/${detail.id}/reject`, {
                        method: 'POST',
                        body: JSON.stringify({ reason: reopenReason.trim() }),
                      });
                      setShowReopenBox(false);
                      setReopenReason('');
                    }, t.detail.reopenedToast)
                  }
                  className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {t.detail.confirmReopenBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReopenBox(false)}
                  className="rounded-lg border border-[#DCE5E0] px-4 py-2 text-sm cursor-pointer"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* FIELD WORKER ACTION PANEL */}
      {canWorkerAct && (
        <section className="rounded-xl border border-[#0E7478]/40 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0E7478] font-bold">
            <Wrench className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>{t.detail.workerPanelTitle}</span>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  await apiRequest(`/api/workers/tasks/${detail.id}/accept`, { method: 'PATCH' });
                }, t.detail.workerAcceptedToast)
              }
              className="rounded-lg border border-[#145A3E] px-4 py-2 text-sm font-semibold text-[#145A3E] hover:bg-[#E6F0EC] cursor-pointer whitespace-nowrap"
            >
              {t.acceptTask}
            </button>

            <div className="flex flex-1 min-w-[260px] gap-2">
              <input
                type="text"
                value={startRemarks}
                onChange={(e) => setStartRemarks(e.target.value)}
                className="flex-1 rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm"
                placeholder={t.detail.workerStartRemarksPlaceholder}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await apiRequest(`/api/workers/tasks/${detail.id}/start`, {
                      method: 'PATCH',
                      body: JSON.stringify({ remarks: startRemarks }),
                    });
                  }, t.detail.workerStartedToast)
                }
                className="rounded-lg bg-[#B45309] px-4 py-2 text-sm font-semibold text-white hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
              >
                {t.startWork}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DCE5E0] space-y-3">
            <h3 className="text-sm font-bold text-[#12231E]">{t.detail.workerEvidenceTitle}</h3>
            <p className="text-xs text-[#4A6058]">{t.detail.workerEvidenceWarning}</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-[#145A3E] px-4 py-2.5 text-xs font-semibold text-[#145A3E] cursor-pointer hover:bg-[#E6F0EC]">
                <Camera className="h-4 w-4 shrink-0" />
                <span>{afterPhotoUrl ? t.detail.changeAfterPhoto : t.detail.uploadAfterPhoto}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleAfterPhoto} />
              </label>
              {afterPhotoUrl && (
                <img src={afterPhotoUrl} alt={t.detail.afterPhotoLabel} className="h-16 w-24 rounded-lg object-cover border border-[#DCE5E0]" />
              )}
            </div>
            <textarea
              rows={2}
              value={completionRemarks}
              onChange={(e) => setCompletionRemarks(e.target.value)}
              placeholder={t.detail.completionRemarksPlaceholder}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy || !afterPhotoUrl || completionRemarks.trim().length < 5}
              onClick={() =>
                runAction(async () => {
                  await apiRequest(`/api/workers/tasks/${detail.id}/complete`, {
                    method: 'POST',
                    body: JSON.stringify({
                      afterPhotoUrl,
                      beforePhotoUrl: beforePhotos[0]?.fileUrl || null,
                      completionRemarks: completionRemarks.trim(),
                    }),
                  });
                  setAfterPhotoUrl('');
                  setCompletionRemarks('');
                }, t.detail.workerSubmittedToast)
              }
              className="rounded-lg bg-[#145A3E] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {t.submitResolution}
            </button>
          </div>
        </section>
      )}

      {/* SECRETARY VERIFICATION & WORKER ASSIGNMENT PANEL */}
      {user?.role === 'SECRETARY' && !['CLOSED', 'REJECTED'].includes(detail.status) && (
        <section className="rounded-xl border border-[#DCE5E0] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-bold text-[#12231E]">
              <UserCheck className="h-5 w-5 text-[#145A3E] shrink-0" aria-hidden="true" />
              <span>{t.detail.secretaryPanelTitle}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.status === 'REGISTERED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(async () => {
                      await apiRequest(`/api/complaints/${detail.id}/status`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: 'UNDER_REVIEW', remarks: 'Verified by Panchayat Secretary.' }),
                      });
                    }, t.detail.verifiedToast)
                  }
                  className="rounded-lg border border-[#0E7478] px-3.5 py-2 text-xs font-semibold text-[#0E7478] hover:bg-[#E6F2F3] cursor-pointer whitespace-nowrap"
                >
                  {t.verifyComplaint}
                </button>
              )}
              {['REGISTERED', 'UNDER_REVIEW', 'ASSIGNED', 'ESCALATED'].includes(detail.status) && (
                <button
                  type="button"
                  onClick={() => setShowRejectBox((v) => !v)}
                  className="rounded-lg border border-[#B91C1C]/40 px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
                >
                  {t.detail.rejectInvalidBtn}
                </button>
              )}
            </div>
          </div>

          {showRejectBox && (
            <div className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 space-y-2.5">
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t.detail.rejectionPlaceholder}
                className="w-full rounded-lg border border-[#DCE5E0] bg-white px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={busy || rejectReason.trim().length < 5}
                onClick={() =>
                  runAction(async () => {
                    await apiRequest(`/api/complaints/${detail.id}/status`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: 'REJECTED', rejectionReason: rejectReason.trim() }),
                    });
                    setShowRejectBox(false);
                  }, t.detail.rejectedToast)
                }
                className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                {t.detail.confirmRejectionBtn}
              </button>
            </div>
          )}

          <form onSubmit={handleAssignOrReassign} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="sec-dept" className="block text-xs font-medium text-[#334841] mb-1">
                {t.common.department}
              </label>
              <select
                id="sec-dept"
                value={suggestedDeptId || ''}
                onChange={(e) => setSuggestedDeptId(Number(e.target.value))}
                className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm bg-white"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{localizedName(d, language)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sec-wrk" className="block text-xs font-medium text-[#334841] mb-1">
                {t.detail.workerWorkloadLabel}
              </label>
              <select
                id="sec-wrk"
                value={selectedWorkerId || ''}
                onChange={(e) => setSelectedWorkerId(Number(e.target.value))}
                className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm bg-white"
              >
                <option value="">{t.detail.selectWorker}</option>
                {workers.map((w) => (
                  <option key={w.userId} value={w.userId}>
                    {w.fullName}{' '}
                    {w.departmentMatch
                      ? fmt(t.detail.workerActiveMatch, { count: w.activeTasks })
                      : fmt(t.detail.workerActiveCount, { count: w.activeTasks })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="sec-note" className="block text-xs font-medium text-[#334841] mb-1">
                {detail.currentWorker ? t.detail.reassignReasonLabel : t.detail.assignmentNotesLabel}
              </label>
              <input
                id="sec-note"
                type="text"
                value={assignNotes}
                onChange={(e) => setAssignNotes(e.target.value)}
                placeholder={detail.currentWorker ? t.detail.reassignReasonPlaceholder : t.detail.assignmentNotesPlaceholder}
                className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !selectedWorkerId}
              className="rounded-lg bg-[#145A3E] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {detail.currentWorker ? t.reassign : t.assignWorker}
            </button>
          </form>

          {/* Duplicate Hints Review */}
          {detail.duplicateHints.length > 0 && (
            <div className="pt-4 border-t border-[#DCE5E0] space-y-2">
              <h3 className="text-xs font-bold text-[#B45309] flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.detail.duplicateHintsTitle}</span>
              </h3>
              {detail.duplicateHints.map((d) => (
                <div key={d.id} className="rounded-lg bg-[#FFFBEB] border border-[#B45309]/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <Link to={`/complaints/${d.similarComplaint?.id}`} className="font-mono font-semibold text-[#145A3E] hover:underline">
                      {d.similarComplaint?.complaintNumber}
                    </Link>
                    <span className="ml-2 font-medium text-[#12231E]">{d.similarComplaint?.title}</span>
                    <p className="text-[#4A6058] mt-0.5">
                      {d.reason} · {fmt(t.detail.similarityPct, { pct: Math.round(d.similarityScore * 100) })}
                    </p>
                  </div>
                  {d.reviewStatus === 'PENDING_REVIEW' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(async () => {
                            await apiRequest(`/api/duplicates/${d.id}/review`, {
                              method: 'POST',
                              body: JSON.stringify({ reviewStatus: 'CONFIRMED_DUPLICATE' }),
                            });
                          }, t.detail.duplicateUpdatedToast)
                        }
                        className="rounded-md bg-[#B45309] px-2.5 py-1 text-white font-medium cursor-pointer whitespace-nowrap"
                      >
                        {t.detail.markLinkedBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(async () => {
                            await apiRequest(`/api/duplicates/${d.id}/review`, {
                              method: 'POST',
                              body: JSON.stringify({ reviewStatus: 'DISMISSED' }),
                            });
                          }, t.detail.duplicateUpdatedToast)
                        }
                        className="rounded-md border border-[#DCE5E0] bg-white px-2.5 py-1 text-[#334841] cursor-pointer whitespace-nowrap"
                      >
                        {t.detail.dismissBtn}
                      </button>
                    </div>
                  ) : (
                    <span className="font-semibold text-[#4A6058]">
                      {(t.duplicateStatuses as Record<string, string>)[d.reviewStatus] ?? d.reviewStatus.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Before / After Photos & Map Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#12231E]">{t.detail.photosTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#4A6058]">{t.detail.beforePhotoLabel}</p>
              {beforePhotos[0] ? (
                <ImageWithFallback
                  src={beforePhotos[0].fileUrl}
                  alt={beforePhotos[0].caption || t.detail.beforePhotoLabel}
                  className="w-full h-48 object-cover rounded-lg border border-[#DCE5E0]"
                />
              ) : (
                <div className="h-48 rounded-lg border border-dashed border-[#DCE5E0] flex items-center justify-center text-xs text-[#4A6058] text-center px-3">
                  {t.detail.noBeforePhoto}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#4A6058]">{t.detail.afterPhotoLabel}</p>
              {afterPhotos[0] || latestEvidence?.afterPhotoUrl ? (
                <ImageWithFallback
                  src={afterPhotos[0]?.fileUrl || latestEvidence!.afterPhotoUrl}
                  alt={t.detail.afterPhotoLabel}
                  className="w-full h-48 object-cover rounded-lg border border-[#DCE5E0]"
                />
              ) : (
                <div className="h-48 rounded-lg border border-dashed border-[#DCE5E0] flex items-center justify-center text-xs text-[#4A6058] text-center px-3">
                  {t.detail.pendingAfterPhoto}
                </div>
              )}
            </div>
          </div>
          {latestEvidence && (
            <div className="rounded-lg bg-[#F4F7F5] p-3 text-xs space-y-1">
              <p className="font-semibold text-[#12231E]">
                {t.detail.workerRemarksLabel} ({latestEvidence.submittedByName})
              </p>
              <p className="text-[#334841]">{latestEvidence.completionRemarks}</p>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#12231E]">{t.detail.locationTitle}</h2>
          {detail.latitude !== null && detail.longitude !== null ? (
            <>
              <VillageMap
                heightClass="h-56"
                center={[detail.latitude, detail.longitude]}
                zoom={15}
                language={language}
                complaints={[detail as unknown as ComplaintSummaryItem]}
              />
              <p className="text-xs text-[#4A6058] font-mono">
                GPS: {detail.latitude.toFixed(5)}, {detail.longitude.toFixed(5)} · {detail.landmark}
              </p>
            </>
          ) : (
            <div className="h-56 rounded-lg border border-dashed border-[#DCE5E0] flex items-center justify-center text-sm text-[#4A6058] px-4 text-center">
              {t.detail.manualLandmark} {detail.landmark}
            </div>
          )}
        </section>
      </div>

      {/* Escalations & Remarks */}
      {detail.escalations.length > 0 && (
        <section className="rounded-xl border border-[#B91C1C]/30 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#B91C1C]">{t.detail.escalationsTitle}</h2>
          {detail.escalations.map((esc) => {
            const targetRoleLabel = (t.roles as Record<string, string>)[esc.targetRole] ?? esc.targetRole;
            const escStatusLabel = (t.escalationStatuses as Record<string, string>)[esc.status] ?? esc.status;
            return (
              <div key={esc.id} className="rounded-lg border border-[#DCE5E0] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#B91C1C]">
                    {fmt(t.sla.escalationLevelArrow, { level: esc.level, role: targetRoleLabel })}
                  </span>
                  <span className="text-[#4A6058] tabular-nums">
                    {formatShortDate(esc.createdAt, true, language)} · {escStatusLabel}
                  </span>
                </div>
                <p className="text-sm text-[#12231E]">{esc.reason}</p>
                {esc.remarks.length > 0 && (
                  <div className="space-y-2 border-t border-[#DCE5E0] pt-2.5">
                    {esc.remarks.map((r) => (
                      <div key={r.id} className="text-xs">
                        <span className="font-semibold text-[#145A3E]">
                          {r.authorName} ({(t.roles as Record<string, string>)[r.authorRole] ?? r.authorRole}):
                        </span>{' '}
                        <span className="text-[#334841]">{r.remarkText}</span>
                      </div>
                    ))}
                  </div>
                )}
                {isOfficial && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={escRemarkText}
                      onChange={(e) => setEscRemarkText(e.target.value)}
                      placeholder={t.detail.remarkPlaceholder}
                      className="flex-1 rounded-lg border border-[#DCE5E0] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || escRemarkText.trim().length < 3}
                      onClick={() =>
                        runAction(async () => {
                          await apiRequest(`/api/escalations/${esc.id}/remarks`, {
                            method: 'POST',
                            body: JSON.stringify({ remarkText: escRemarkText.trim() }),
                          });
                          setEscRemarkText('');
                        }, t.detail.remarkSavedToast)
                      }
                      className="rounded-lg bg-[#145A3E] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      {t.detail.addRemarkBtn}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Immutable Chronological Audit Timeline */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#12231E] flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#0E7478] shrink-0" aria-hidden="true" />
          <span>{t.detail.timelineTitle}</span>
        </h2>
        <ol className="space-y-4 border-l border-[#DCE5E0] ml-2 pl-5">
          {detail.history.map((h) => {
            const roleLabel = (t.roles as Record<string, string>)[h.updatedByRole] ?? h.updatedByRole;
            return (
              <li key={h.id} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#145A3E] ring-4 ring-white" />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#12231E]">
                    {(t.statuses as Record<string, string>)[h.newStatus] ?? h.newStatus.replace(/_/g, ' ')}
                  </span>
                  <span aria-hidden="true" className="text-[#4A6058]">·</span>
                  <span className="text-[#4A6058]">
                    {h.updatedByName || roleLabel} ({roleLabel})
                  </span>
                  <span aria-hidden="true" className="text-[#4A6058]">·</span>
                  <span className="text-[#4A6058] tabular-nums">{formatShortDate(h.createdAt, true, language)}</span>
                </div>
                {h.remarks && <p className="mt-1 text-sm text-[#334841]">{h.remarks}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
