import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, LocateFixed, Save, Send, Sparkles, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { ReadAloudButton, VoiceInputButton } from '../components/VoiceControls.tsx';
import { VillageMap } from '../components/VillageMap.tsx';
import { clearComplaintDraft, enqueueOfflineComplaint, loadComplaintDraft, saveComplaintDraft } from '../utils/offlineQueue.ts';
import type { Priority } from '../types/index.ts';

function generateIdempotencyKey(): string {
  return `gk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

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
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(msgs.readFailed));
    reader.readAsDataURL(file);
  });
}

export function RegisterComplaintPage() {
  const { user, language, geography, categories, pushToast } = useApp();
  const t = useDict(language);
  const navigate = useNavigate();

  const parentCategories = useMemo(() => categories.filter((c) => !c.parentId), [categories]);

  const [categoryId, setCategoryId] = useState<number>(0);
  const [subcategoryId, setSubcategoryId] = useState<number>(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [districtId, setDistrictId] = useState<number>(0);
  const [blockId, setBlockId] = useState<number>(0);
  const [panchayatId, setPanchayatId] = useState<number>(0);
  const [villageId, setVillageId] = useState<number>(0);
  const [wardId, setWardId] = useState<number>(0);
  const [landmark, setLandmark] = useState('');
  const [contactNumber, setContactNumber] = useState(user?.phone || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState('');
  const [assistedByOffice, setAssistedByOffice] = useState(user?.role === 'SECRETARY');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<{
    categoryCode: string;
    subcategoryName: string;
    priority: Priority;
    titleEn: string;
    summaryEn: string;
    summaryTa: string;
    reasoning: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState<{ id: number; complaintNumber: string; offline?: boolean } | null>(null);

  useEffect(() => {
    const draft = loadComplaintDraft();
    if (draft && !categoryId && !title) {
      if (typeof draft.title === 'string') setTitle(draft.title);
      if (typeof draft.description === 'string') setDescription(draft.description);
      if (typeof draft.landmark === 'string') setLandmark(draft.landmark);
      if (typeof draft.categoryId === 'number') setCategoryId(draft.categoryId);
      if (typeof draft.subcategoryId === 'number') setSubcategoryId(draft.subcategoryId);
      if (typeof draft.priority === 'string' && ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(draft.priority)) {
        setPriority(draft.priority as Priority);
      }
    }
    if (!districtId && geography.districts[0]) setDistrictId(geography.districts[0].id);
    if (!blockId && geography.blocks[0]) setBlockId(geography.blocks[0].id);
    if (!panchayatId && geography.panchayats[0]) {
      const p = geography.panchayats[0];
      setPanchayatId(p.id);
      setBlockId(p.blockId);
      setDistrictId(p.districtId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geography]);

  const subcategories = useMemo(() => categories.filter((c) => c.parentId === categoryId), [categories, categoryId]);
  const filteredBlocks = useMemo(() => geography.blocks.filter((b) => !districtId || b.districtId === districtId), [geography.blocks, districtId]);
  const filteredPanchayats = useMemo(() => geography.panchayats.filter((p) => !blockId || p.blockId === blockId), [geography.panchayats, blockId]);
  const filteredVillages = useMemo(() => geography.villages.filter((v) => !panchayatId || v.panchayatId === panchayatId), [geography.villages, panchayatId]);
  const filteredWards = useMemo(() => geography.wards.filter((w) => (!villageId || w.villageId === villageId) && (!panchayatId || w.panchayatId === panchayatId)), [geography.wards, villageId, panchayatId]);

  useEffect(() => {
    if (filteredVillages.length > 0 && !filteredVillages.some((v) => v.id === villageId)) {
      setVillageId(filteredVillages[0].id);
    }
  }, [filteredVillages, villageId]);

  useEffect(() => {
    if (filteredWards.length > 0 && !filteredWards.some((w) => w.id === wardId)) {
      setWardId(filteredWards[0].id);
    }
  }, [filteredWards, wardId]);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      pushToast(t.validation.gpsUnavailable, 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        pushToast(t.validation.gpsSuccess, 'success');
      },
      () => {
        const pan = geography.panchayats.find((p) => p.id === panchayatId);
        if (pan) {
          setCoords({ lat: pan.centerLat, lng: pan.centerLng });
        }
        pushToast(t.validation.gpsDenied, 'info');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file, {
        invalid: t.validation.selectValidImage,
        tooLarge: t.validation.imageTooLarge,
        readFailed: t.validation.imageReadFailed,
      });
      setPhotoDataUrl(dataUrl);
      setPhotoName(file.name);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.validation.selectValidImage);
    }
  };

  const handleAiSuggest = async () => {
    if (description.trim().length < 8) {
      setError(t.validation.enterDescriptionFirst);
      return;
    }
    setAiLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ suggestion: typeof aiSuggestion }>('/api/ai/classify', {
        method: 'POST',
        body: JSON.stringify({ description, landmark, language }),
      });
      const s = res.suggestion;
      if (!s) return;
      setAiSuggestion(s);

      const matchedParent = parentCategories.find((c) => c.code === s.categoryCode);
      if (matchedParent) {
        setCategoryId(matchedParent.id);
        const sub = categories.find(
          (c) => c.parentId === matchedParent.id && c.nameEn.toLowerCase().includes(s.subcategoryName.toLowerCase().split(' ')[0])
        );
        if (sub) setSubcategoryId(sub.id);
      }
      if (!title.trim()) setTitle(s.titleEn);
      setPriority(s.priority);
      pushToast(t.registerForm.aiSuggestionApplied, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.registerForm.aiSuggestFailed, 'info');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveDraft = () => {
    saveComplaintDraft({ categoryId, subcategoryId, title, description, landmark, priority });
    pushToast(t.registerForm.draftSavedToast, 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!categoryId || !panchayatId || !villageId || !wardId) {
      setError(t.validation.selectLocationRequired);
      return;
    }

    const idempotencyKey = generateIdempotencyKey();
    const payload = {
      categoryId,
      subcategoryId: subcategoryId || null,
      title: title.trim(),
      description: description.trim(),
      language,
      districtId,
      blockId,
      panchayatId,
      villageId,
      wardId,
      landmark: landmark.trim(),
      contactNumber: contactNumber.trim(),
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      priority,
      photoDataUrl,
      photoCaption: photoName || 'Citizen photo',
      idempotencyKey,
      assistedByOffice,
      aiSuggestedCategory: aiSuggestion?.categoryCode ?? null,
      aiSuggestedPriority: aiSuggestion?.priority ?? null,
      aiSummary: aiSuggestion?.summaryEn ?? null,
    };

    if (!navigator.onLine) {
      const catObj = parentCategories.find((c) => c.id === categoryId);
      enqueueOfflineComplaint({
        idempotencyKey,
        createdAt: new Date().toISOString(),
        payload,
        title: payload.title,
        categoryName: catObj?.nameEn ?? 'Civic Issue',
        syncStatus: 'QUEUED',
      });
      clearComplaintDraft();
      setCreatedResult({ id: 0, complaintNumber: 'OFFLINE-QUEUED', offline: true });
      pushToast(t.registerForm.offlineQueuedToast, 'info');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ complaint: { id: number; complaintNumber: string } }>('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      clearComplaintDraft();
      setCreatedResult(res.complaint);
      pushToast(fmt(t.registerForm.submitSuccessToast, { number: res.complaint.complaintNumber }), 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.registerForm.submitFailedToast);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-[#DCE5E0] p-8 text-center space-y-5">
        {createdResult.offline ? (
          <>
            <WifiOff className="h-12 w-12 text-[#B45309] mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#12231E]">{t.registerForm.savedOfflineTitle}</h1>
            <p className="text-sm text-[#4A6058]">{t.registerForm.savedOfflineBody}</p>
          </>
        ) : (
          <>
            <CheckCircle2 className="h-12 w-12 text-[#15803D] mx-auto" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-[#12231E]">{t.registerForm.registeredTitle}</h1>
            <div className="rounded-xl bg-[#E6F0EC] py-4 px-6 inline-block">
              <p className="text-xs text-[#4A6058]">{t.registerForm.officialIdLabel}</p>
              <p className="mt-1 text-2xl font-mono font-bold text-[#145A3E]">{createdResult.complaintNumber}</p>
            </div>
            <p className="text-sm text-[#4A6058]">{t.registerForm.registeredBody}</p>
          </>
        )}

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {!createdResult.offline && (
            <button
              type="button"
              onClick={() => navigate(`/complaints/${createdResult.id}`)}
              className="rounded-lg bg-[#145A3E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] cursor-pointer"
            >
              {t.registerForm.viewDetailBtn}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCreatedResult(null);
              setTitle('');
              setDescription('');
              setLandmark('');
              setPhotoDataUrl(null);
              setAiSuggestion(null);
            }}
            className="rounded-lg border border-[#DCE5E0] px-5 py-2.5 text-sm font-medium text-[#12231E] hover:bg-[#F4F7F5] cursor-pointer"
          >
            {t.registerForm.fileAnotherBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E]">{t.registerForm.pageTitle}</h1>
          <p className="text-sm text-[#4A6058]">{t.registerForm.pageSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleSaveDraft}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#334841] hover:bg-[#F4F7F5] cursor-pointer self-start whitespace-nowrap"
        >
          <Save className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.saveDraft}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Step 1: Description + Voice + AI Assist */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#12231E]">{t.registerForm.step1Title}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <VoiceInputButton
              language={language}
              onTranscript={(text) => setDescription((prev) => (prev ? `${prev} ${text}` : text))}
            />
            <ReadAloudButton text={description} language={language} />
          </div>
        </div>

        <div>
          <label htmlFor="c-desc" className="block text-xs font-medium text-[#334841] mb-1">
            {t.registerForm.descriptionLabel}
          </label>
          <textarea
            id="c-desc"
            required
            minLength={10}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.registerForm.descriptionPlaceholder}
            className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleAiSuggest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E7478] bg-[#E6F2F3] px-3.5 py-2 text-xs font-semibold text-[#0E7478] hover:bg-[#d5e9eb] disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{aiLoading ? t.registerForm.analyzing : t.aiSuggest}</span>
          </button>
          <span className="text-xs text-[#4A6058]">{t.registerForm.aiHint}</span>
        </div>

        {aiSuggestion && (
          <div className="rounded-lg border border-[#0E7478]/25 bg-[#F4F7F5] p-3.5 text-xs space-y-1">
            <p className="font-semibold text-[#0E7478]">
              {fmt(t.registerForm.suggestedBadge, {
                category: `${aiSuggestion.categoryCode} / ${aiSuggestion.subcategoryName}`,
                priority: (t.priorities as Record<string, string>)[aiSuggestion.priority] ?? aiSuggestion.priority,
              })}
            </p>
            <p className="text-[#334841]">{language === 'ta' ? aiSuggestion.summaryTa : aiSuggestion.summaryEn}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="c-title" className="block text-xs font-medium text-[#334841] mb-1">
              {t.registerForm.shortTitleLabel}
            </label>
            <input
              id="c-title"
              type="text"
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.registerForm.shortTitlePlaceholder}
              className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="c-prio" className="block text-xs font-medium text-[#334841] mb-1">
              {t.registerForm.urgencyLabel}
            </label>
            <select
              id="c-prio"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              <option value="CRITICAL">{t.priorities.CRITICAL}</option>
              <option value="HIGH">{t.priorities.HIGH}</option>
              <option value="MEDIUM">{t.priorities.MEDIUM}</option>
              <option value="LOW">{t.priorities.LOW}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Step 2: Category & Subcategory */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 lg:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#12231E]">{t.registerForm.step2Title}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="c-cat" className="block text-xs font-medium text-[#334841] mb-1">
              {t.registerForm.categoryLabel}
            </label>
            <select
              id="c-cat"
              required
              value={categoryId || ''}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCategoryId(next);
                setSubcategoryId(0);
                const found = parentCategories.find((p) => p.id === next);
                if (found) setPriority(found.defaultPriority);
              }}
              className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm bg-white"
            >
              <option value="">{t.registerForm.selectCategory}</option>
              {parentCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {localizedName(c, language)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-sub" className="block text-xs font-medium text-[#334841] mb-1">
              {t.registerForm.subcategoryLabel}
            </label>
            <select
              id="c-sub"
              value={subcategoryId || ''}
              onChange={(e) => {
                const next = Number(e.target.value);
                setSubcategoryId(next);
                const sub = subcategories.find((s) => s.id === next);
                if (sub) setPriority(sub.defaultPriority);
              }}
              disabled={!categoryId}
              className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm bg-white disabled:opacity-50"
            >
              <option value="">{t.registerForm.selectSubcategory}</option>
              {subcategories.map((s) => (
                <option key={s.id} value={s.id}>
                  {localizedName(s, language)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Step 3: Location & GPS */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 lg:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#12231E]">{t.registerForm.step3Title}</h2>
          <button
            type="button"
            onClick={handleCaptureGps}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#145A3E] px-3 py-1.5 text-xs font-semibold text-[#145A3E] hover:bg-[#E6F0EC] cursor-pointer whitespace-nowrap"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.captureGps}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label htmlFor="c-dist" className="block text-xs font-medium text-[#334841] mb-1">
              {t.common.district} *
            </label>
            <select
              id="c-dist"
              value={districtId || ''}
              onChange={(e) => {
                const next = Number(e.target.value);
                setDistrictId(next);
                const firstBlk = geography.blocks.find((b) => b.districtId === next);
                if (firstBlk) {
                  setBlockId(firstBlk.id);
                  const firstPan = geography.panchayats.find((p) => p.blockId === firstBlk.id);
                  if (firstPan) setPanchayatId(firstPan.id);
                }
              }}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              {geography.districts.map((d) => (
                <option key={d.id} value={d.id}>{localizedName(d, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-blk" className="block text-xs font-medium text-[#334841] mb-1">
              {t.common.block} *
            </label>
            <select
              id="c-blk"
              value={blockId || ''}
              onChange={(e) => {
                const next = Number(e.target.value);
                setBlockId(next);
                const firstPan = geography.panchayats.find((p) => p.blockId === next);
                if (firstPan) setPanchayatId(firstPan.id);
              }}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              {filteredBlocks.map((b) => (
                <option key={b.id} value={b.id}>{localizedName(b, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-pan" className="block text-xs font-medium text-[#334841] mb-1">
              {t.common.panchayat} *
            </label>
            <select
              id="c-pan"
              value={panchayatId || ''}
              onChange={(e) => setPanchayatId(Number(e.target.value))}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              {filteredPanchayats.map((p) => (
                <option key={p.id} value={p.id}>{localizedName(p, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-vil" className="block text-xs font-medium text-[#334841] mb-1">
              {t.common.village} *
            </label>
            <select
              id="c-vil"
              value={villageId || ''}
              onChange={(e) => setVillageId(Number(e.target.value))}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              {filteredVillages.map((v) => (
                <option key={v.id} value={v.id}>{localizedName(v, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-wrd" className="block text-xs font-medium text-[#334841] mb-1">
              {t.common.ward} *
            </label>
            <select
              id="c-wrd"
              value={wardId || ''}
              onChange={(e) => setWardId(Number(e.target.value))}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm bg-white"
            >
              {filteredWards.map((w) => (
                <option key={w.id} value={w.id}>{localizedName(w, language)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c-contact" className="block text-xs font-medium text-[#334841] mb-1">
              {t.registerForm.contactLabel}
            </label>
            <input
              id="c-contact"
              type="tel"
              required
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder={t.registerForm.contactPlaceholder}
              className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2.5 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label htmlFor="c-landmark" className="block text-xs font-medium text-[#334841] mb-1">
            {t.registerForm.landmarkLabel}
          </label>
          <input
            id="c-landmark"
            type="text"
            required
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder={t.registerForm.landmarkPlaceholder}
            className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <p className="text-xs text-[#4A6058] mb-2">
            {t.registerForm.mapPinHint}
            {coords && (
              <span className="ml-2 font-mono text-[#145A3E] font-medium">
                {fmt(t.registerForm.gpsSelected, { lat: coords.lat, lng: coords.lng })}
              </span>
            )}
          </p>
          <VillageMap
            heightClass="h-60"
            pickerCoords={coords}
            language={language}
            onPickCoords={(c) => setCoords(c)}
            center={[
              geography.panchayats.find((p) => p.id === panchayatId)?.centerLat ?? 10.0448,
              geography.panchayats.find((p) => p.id === panchayatId)?.centerLng ?? 78.0846,
            ]}
            zoom={13}
          />
        </div>
      </section>

      {/* Step 4: Photograph Evidence */}
      <section className="rounded-xl border border-[#DCE5E0] bg-white p-5 lg:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#12231E]">{t.registerForm.step4Title}</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <label className="inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#145A3E] bg-[#F4F7F5] px-5 py-4 text-sm font-medium text-[#145A3E] hover:bg-[#E6F0EC] cursor-pointer">
            <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{photoDataUrl ? t.registerForm.changePhoto : t.registerForm.uploadPhoto}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoChange} />
          </label>
          {photoDataUrl && (
            <div className="flex items-center gap-3">
              <img
                src={photoDataUrl}
                alt={t.registerForm.step4Title}
                className="h-24 w-32 rounded-lg object-cover border border-[#DCE5E0]"
              />
              <button
                type="button"
                onClick={() => {
                  setPhotoDataUrl(null);
                  setPhotoName('');
                }}
                className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
              >
                {t.common.remove}
              </button>
            </div>
          )}
        </div>
        <p className="text-xs text-[#4A6058]">{t.registerForm.photoHint}</p>
        {user?.role === 'SECRETARY' && (
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334841]">
            <input
              type="checkbox"
              checked={assistedByOffice}
              onChange={(e) => setAssistedByOffice(e.target.checked)}
              className="accent-[#145A3E]"
            />
            <span>{t.registerForm.assistedLabel}</span>
          </label>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="rounded-lg border border-[#DCE5E0] bg-white px-5 py-2.5 text-sm font-medium text-[#334841] cursor-pointer"
        >
          {t.cancel}
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-[#145A3E] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? t.common.submitting : t.submitComplaint}</span>
        </button>
      </div>
    </form>
  );
}
