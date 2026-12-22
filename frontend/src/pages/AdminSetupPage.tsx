import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Clock,
  Layers,
  MapPin,
  Plus,
  Save,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import type { ChannelStatus, Priority, SlaRule, WorkerInfo } from '../types/index.ts';

type TabId = 'categories' | 'sla' | 'geography' | 'workers' | 'channels';

export function AdminSetupPage() {
  const { user, language, geography, categories, departments, refreshMasters, pushToast } = useApp();
  const t = useDict(language);

  const [tab, setTab] = useState<TabId>('categories');
  const [slaRules, setSlaRules] = useState<SlaRule[]>([]);
  const [workers, setWorkers] = useState<WorkerInfo[]>([]);
  const [channels, setChannels] = useState<ChannelStatus[]>([]);
  const [loading, setLoading] = useState(false);

  const scopedPanchayats = useMemo(
    () => geography.panchayats.filter((p) => user?.assignedPanchayatIds.includes(p.id)),
    [geography.panchayats, user]
  );

  const parentCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories]
  );

  const [catNameEn, setCatNameEn] = useState('');
  const [catNameTa, setCatNameTa] = useState('');
  const [catParentId, setCatParentId] = useState('');
  const [catDeptId, setCatDeptId] = useState(departments[0] ? String(departments[0].id) : '');
  const [catPriority, setCatPriority] = useState<Priority>('MEDIUM');

  const [vilPanchayatId, setVilPanchayatId] = useState(
    scopedPanchayats[0] ? String(scopedPanchayats[0].id) : ''
  );
  const [vilNameEn, setVilNameEn] = useState('');
  const [vilNameTa, setVilNameTa] = useState('');

  const [wardVillageId, setWardVillageId] = useState('');
  const [wardNumber, setWardNumber] = useState('');
  const [wardNameEn, setWardNameEn] = useState('');
  const [wardNameTa, setWardNameTa] = useState('');

  const [wrkName, setWrkName] = useState('');
  const [wrkNameTa, setWrkNameTa] = useState('');
  const [wrkPhone, setWrkPhone] = useState('');
  const [wrkEmail, setWrkEmail] = useState('');
  const [wrkCode, setWrkCode] = useState('');
  const [wrkDesignation, setWrkDesignation] = useState('');
  const [wrkDeptId, setWrkDeptId] = useState(departments[0] ? String(departments[0].id) : '');
  const [wrkPanchayatIds, setWrkPanchayatIds] = useState<number[]>([]);

  const [slaDrafts, setSlaDrafts] = useState<Record<number, SlaRule>>({});

  useEffect(() => {
    if (!catDeptId && departments[0]) setCatDeptId(String(departments[0].id));
    if (!wrkDeptId && departments[0]) setWrkDeptId(String(departments[0].id));
  }, [departments, catDeptId, wrkDeptId]);

  useEffect(() => {
    if (!vilPanchayatId && scopedPanchayats[0]) {
      setVilPanchayatId(String(scopedPanchayats[0].id));
    }
    if (wrkPanchayatIds.length === 0 && scopedPanchayats.length > 0) {
      setWrkPanchayatIds([scopedPanchayats[0].id]);
    }
  }, [scopedPanchayats, vilPanchayatId, wrkPanchayatIds.length]);

  const scopedVillages = useMemo(
    () =>
      geography.villages.filter((v) =>
        scopedPanchayats.some((p) => p.id === v.panchayatId)
      ),
    [geography.villages, scopedPanchayats]
  );

  useEffect(() => {
    if (!wardVillageId && scopedVillages[0]) {
      setWardVillageId(String(scopedVillages[0].id));
    }
  }, [scopedVillages, wardVillageId]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [slaRes, wrkRes, notifRes] = await Promise.all([
        apiRequest<{ rules: SlaRule[] }>('/api/masters/sla-rules'),
        apiRequest<{ workers: WorkerInfo[] }>('/api/masters/workers'),
        apiRequest<{ channels: ChannelStatus[] }>('/api/notifications'),
      ]);
      setSlaRules(slaRes.rules);
      const map: Record<number, SlaRule> = {};
      for (const r of slaRes.rules) map[r.id] = { ...r };
      setSlaDrafts(map);
      setWorkers(wrkRes.workers);
      setChannels(notifRes.channels);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.adminPage.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast, t.adminPage.loadFailed]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catDeptId) return;
    try {
      await apiRequest('/api/masters/categories', {
        method: 'POST',
        body: JSON.stringify({
          parentId: catParentId ? Number(catParentId) : null,
          departmentId: Number(catDeptId),
          nameEn: catNameEn.trim(),
          nameTa: catNameTa.trim(),
          defaultPriority: catPriority,
        }),
      });
      setCatNameEn('');
      setCatNameTa('');
      setCatParentId('');
      await refreshMasters();
      pushToast(t.adminPage.categoryAddedToast, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.saveFailed, 'error');
    }
  };

  const handleSaveSla = async (id: number) => {
    const draft = slaDrafts[id];
    if (!draft) return;
    try {
      await apiRequest(`/api/masters/sla-rules/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          targetHours: Number(draft.targetHours),
          reminderBeforeHours: Number(draft.reminderBeforeHours),
          escalateL1HoursAfterDue: Number(draft.escalateL1HoursAfterDue),
          escalateL2HoursAfterDue: Number(draft.escalateL2HoursAfterDue),
          escalateL3HoursAfterDue: Number(draft.escalateL3HoursAfterDue),
          useWorkingHours: Boolean(draft.useWorkingHours),
        }),
      });
      const prioLabel = (t.priorities as Record<string, string>)[draft.priority] ?? draft.priority;
      pushToast(fmt(t.adminPage.slaSavedToast, { priority: prioLabel }), 'success');
      await loadAdminData();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.saveFailed, 'error');
    }
  };

  const handleAddVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/masters/villages', {
        method: 'POST',
        body: JSON.stringify({
          panchayatId: Number(vilPanchayatId),
          nameEn: vilNameEn.trim(),
          nameTa: vilNameTa.trim(),
        }),
      });
      setVilNameEn('');
      setVilNameTa('');
      await refreshMasters();
      pushToast(t.adminPage.villageAddedToast, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.saveFailed, 'error');
    }
  };

  const handleAddWard = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedVillage = scopedVillages.find((v) => String(v.id) === wardVillageId);
    if (!selectedVillage) return;
    try {
      await apiRequest('/api/masters/wards', {
        method: 'POST',
        body: JSON.stringify({
          panchayatId: selectedVillage.panchayatId,
          villageId: selectedVillage.id,
          wardNumber: Number(wardNumber),
          nameEn: wardNameEn.trim(),
          nameTa: wardNameTa.trim(),
        }),
      });
      setWardNumber('');
      setWardNameEn('');
      setWardNameTa('');
      await refreshMasters();
      pushToast(t.adminPage.wardAddedToast, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.saveFailed, 'error');
    }
  };

  const handleAddWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wrkPanchayatIds.length === 0) {
      pushToast(t.validation.selectLocationRequired, 'error');
      return;
    }
    try {
      const res = await apiRequest<{
        onboarding?: { status: string; message: string };
      }>('/api/masters/workers', {
        method: 'POST',
        body: JSON.stringify({
          fullName: wrkName.trim(),
          fullNameTa: wrkNameTa.trim() || undefined,
          phone: wrkPhone.trim(),
          email: wrkEmail.trim() || undefined,
          employeeCode: wrkCode.trim(),
          designation: wrkDesignation.trim(),
          departmentId: Number(wrkDeptId),
          panchayatIds: wrkPanchayatIds,
        }),
      });
      setWrkName('');
      setWrkNameTa('');
      setWrkPhone('');
      setWrkEmail('');
      setWrkCode('');
      setWrkDesignation('');
      await loadAdminData();
      pushToast(
        res.onboarding?.status === 'PENDING_PROVIDER_SETUP'
          ? res.onboarding.message
          : t.adminPage.workerAddedToast,
        res.onboarding?.status === 'PENDING_PROVIDER_SETUP' ? 'info' : 'success'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.common.saveFailed, 'error');
    }
  };

  const tabs: Array<{ id: TabId; label: string; Icon: typeof Layers }> = [
    { id: 'categories', label: t.adminPage.tabCategories, Icon: Layers },
    { id: 'sla', label: t.adminPage.tabSla, Icon: Clock },
    { id: 'geography', label: t.adminPage.tabGeography, Icon: MapPin },
    { id: 'workers', label: t.adminPage.tabWorkers, Icon: Users },
    { id: 'channels', label: t.adminPage.tabChannels, Icon: Bell },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12231E] tracking-tight">{t.adminPage.title}</h1>
        <p className="text-sm text-[#4A6058] mt-1">{t.adminPage.subtitle}</p>
      </div>

      {/* Horizontal tabs */}
      <div className="border-b border-[#DCE5E0] flex overflow-x-auto gap-1">
        {tabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors min-h-[44px] cursor-pointer ${
                active
                  ? 'border-[#145A3E] text-[#145A3E]'
                  : 'border-transparent text-[#4A6058] hover:text-[#12231E]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {loading && <p className="text-xs text-[#4A6058]">{t.common.loading}</p>}

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddCategory} className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-4 h-fit">
            <h2 className="text-sm font-semibold text-[#12231E] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#145A3E]" aria-hidden="true" />
              <span>{t.adminPage.addCategoryTitle}</span>
            </h2>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">
                {t.common.category} ({t.common.optional})
              </span>
              <select
                value={catParentId}
                onChange={(e) => setCatParentId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
              >
                <option value="">{t.common.none}</option>
                {parentCategories.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {localizedName(c, language)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.adminPage.defaultDeptLabel}</span>
              <select
                value={catDeptId}
                onChange={(e) => setCatDeptId(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
              >
                {departments.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {localizedName(d, language)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.adminPage.nameEnLabel}</span>
              <input
                required
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder={t.adminPage.nameEnLabel}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm text-[#12231E]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.adminPage.nameTaLabel}</span>
              <input
                required
                value={catNameTa}
                onChange={(e) => setCatNameTa(e.target.value)}
                placeholder={t.adminPage.nameTaLabel}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm text-[#12231E]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.adminPage.defaultPriorityLabel}</span>
              <select
                value={catPriority}
                onChange={(e) => setCatPriority(e.target.value as Priority)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
              >
                <option value="LOW">{t.priorities.LOW}</option>
                <option value="MEDIUM">{t.priorities.MEDIUM}</option>
                <option value="HIGH">{t.priorities.HIGH}</option>
                <option value="CRITICAL">{t.priorities.CRITICAL}</option>
              </select>
            </label>
            <button
              type="submit"
              className="w-full h-11 rounded-lg bg-[#145A3E] text-white text-sm font-semibold hover:bg-[#0F4731] transition-colors cursor-pointer"
            >
              {t.adminPage.addCategoryBtn}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE5E0] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.activeCategoriesTitle}</h2>
              <span className="text-xs text-[#4A6058] tabular-nums">
                {fmt(t.adminPage.groupsCount, { count: parentCategories.length })}
              </span>
            </div>
            <div className="divide-y divide-[#DCE5E0]">
              {parentCategories.map((parent) => {
                const subs = categories.filter((c) => c.parentId === parent.id);
                const dept = departments.find((d) => d.id === parent.departmentId);
                return (
                  <div key={parent.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#12231E]">
                          {localizedName(parent, language)}
                          <span className="text-[#4A6058] font-normal ml-2">
                            {language === 'ta' ? parent.nameEn : parent.nameTa}
                          </span>
                        </p>
                        <p className="text-xs text-[#4A6058] mt-0.5">
                          {dept ? localizedName(dept, language) : t.common.general} · {t.adminPage.defaultPrefix}{' '}
                          {(t.priorities as Record<string, string>)[parent.defaultPriority] ?? parent.defaultPriority}
                        </p>
                      </div>
                      <span className="text-xs text-[#4A6058] tabular-nums">
                        {fmt(t.adminPage.subcategoriesCount, { count: subs.length })}
                      </span>
                    </div>
                    {subs.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4A6058]">
                        {subs.map((s) => (
                          <span key={s.id}>
                            {localizedName(s, language)}{' '}
                            <span className="text-[#6B8078]">
                              ({(t.priorities as Record<string, string>)[s.defaultPriority] ?? s.defaultPriority})
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SLA RULES TAB */}
      {tab === 'sla' && (
        <div className="bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DCE5E0]">
            <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.slaTitle}</h2>
            <p className="text-xs text-[#4A6058] mt-0.5">{t.adminPage.slaSubtitle}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[740px]">
              <thead>
                <tr className="border-b border-[#DCE5E0] bg-[#F4F7F5] text-left text-xs font-semibold text-[#4A6058]">
                  <th className="py-3 px-4">{t.adminPage.colPriority}</th>
                  <th className="py-3 px-3">{t.adminPage.colTargetHrs}</th>
                  <th className="py-3 px-3">{t.adminPage.colReminderHrs}</th>
                  <th className="py-3 px-3">{t.adminPage.colL1After}</th>
                  <th className="py-3 px-3">{t.adminPage.colL2After}</th>
                  <th className="py-3 px-3">{t.adminPage.colL3After}</th>
                  <th className="py-3 px-3">{t.adminPage.colWorkingHrs}</th>
                  <th className="py-3 px-4 text-right">{t.adminPage.colAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5E0]">
                {slaRules.map((rule) => {
                  const d = slaDrafts[rule.id] ?? rule;
                  const updateField = <K extends keyof SlaRule>(key: K, val: SlaRule[K]) => {
                    setSlaDrafts((prev) => ({
                      ...prev,
                      [rule.id]: { ...d, [key]: val },
                    }));
                  };
                  return (
                    <tr key={rule.id}>
                      <td className="py-3 px-4 font-semibold text-[#12231E]">
                        {(t.priorities as Record<string, string>)[rule.priority] ?? rule.priority}
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          max={720}
                          value={d.targetHours}
                          onChange={(e) => updateField('targetHours', Number(e.target.value))}
                          className="w-20 h-9 px-2 rounded border border-[#DCE5E0] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          max={72}
                          value={d.reminderBeforeHours}
                          onChange={(e) => updateField('reminderBeforeHours', Number(e.target.value))}
                          className="w-20 h-9 px-2 rounded border border-[#DCE5E0] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          max={168}
                          value={d.escalateL1HoursAfterDue}
                          onChange={(e) => updateField('escalateL1HoursAfterDue', Number(e.target.value))}
                          className="w-20 h-9 px-2 rounded border border-[#DCE5E0] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          max={336}
                          value={d.escalateL2HoursAfterDue}
                          onChange={(e) => updateField('escalateL2HoursAfterDue', Number(e.target.value))}
                          className="w-20 h-9 px-2 rounded border border-[#DCE5E0] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          max={720}
                          value={d.escalateL3HoursAfterDue}
                          onChange={(e) => updateField('escalateL3HoursAfterDue', Number(e.target.value))}
                          className="w-20 h-9 px-2 rounded border border-[#DCE5E0] tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="checkbox"
                          checked={d.useWorkingHours}
                          onChange={(e) => updateField('useWorkingHours', e.target.checked)}
                          className="h-4 w-4 accent-[#145A3E]"
                        />
                      </td>
                      <td className="py-2 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveSla(rule.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#145A3E] text-white text-xs font-semibold hover:bg-[#0F4731] cursor-pointer whitespace-nowrap"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.save}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GEOGRAPHY TAB */}
      {tab === 'geography' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            <form onSubmit={handleAddVillage} className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.addVillageTitle}</h2>
              <label className="block">
                <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.panchayat}</span>
                <select
                  value={vilPanchayatId}
                  onChange={(e) => setVilPanchayatId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
                >
                  {scopedPanchayats.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {localizedName(p, language)}
                    </option>
                  ))}
                </select>
              </label>
              <input
                required
                value={vilNameEn}
                onChange={(e) => setVilNameEn(e.target.value)}
                placeholder={t.adminPage.nameEnLabel}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
              />
              <input
                required
                value={vilNameTa}
                onChange={(e) => setVilNameTa(e.target.value)}
                placeholder={t.adminPage.nameTaLabel}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
              />
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-[#145A3E] text-white text-sm font-semibold hover:bg-[#0F4731] cursor-pointer"
              >
                {t.adminPage.addVillageBtn}
              </button>
            </form>

            <form onSubmit={handleAddWard} className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.addWardTitle}</h2>
              <label className="block">
                <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.common.village}</span>
                <select
                  value={wardVillageId}
                  onChange={(e) => setWardVillageId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
                >
                  {scopedVillages.map((v) => (
                    <option key={v.id} value={String(v.id)}>
                      {localizedName(v, language)}
                    </option>
                  ))}
                </select>
              </label>
              <input
                required
                type="number"
                min={1}
                max={200}
                value={wardNumber}
                onChange={(e) => setWardNumber(e.target.value)}
                placeholder={t.adminPage.wardNumberLabel}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm tabular-nums"
              />
              <input
                required
                value={wardNameEn}
                onChange={(e) => setWardNameEn(e.target.value)}
                placeholder={t.adminPage.wardNameEnPlaceholder}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
              />
              <input
                required
                value={wardNameTa}
                onChange={(e) => setWardNameTa(e.target.value)}
                placeholder={t.adminPage.wardNameTaPlaceholder}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
              />
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-[#0E7478] text-white text-sm font-semibold hover:bg-[#0B5D60] cursor-pointer"
              >
                {t.adminPage.addWardBtn}
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 bg-white border border-[#DCE5E0] rounded-xl divide-y divide-[#DCE5E0]">
            {scopedPanchayats.map((p) => {
              const pVillages = geography.villages.filter((v) => v.panchayatId === p.id);
              return (
                <div key={p.id} className="p-5">
                  <h3 className="text-base font-semibold text-[#12231E]">
                    {localizedName(p, language)}{' '}
                    <span className="text-[#4A6058] font-normal text-sm ml-1">
                      {language === 'ta' ? p.nameEn : p.nameTa}
                    </span>
                  </h3>
                  <div className="mt-3 space-y-3">
                    {pVillages.map((v) => {
                      const vWards = geography.wards.filter((w) => w.villageId === v.id);
                      return (
                        <div key={v.id} className="border-t border-[#EDF2EF] pt-2.5 first:border-t-0 first:pt-0">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-[#12231E]">
                              {localizedName(v, language)}{' '}
                              <span className="text-[#4A6058] text-xs font-normal ml-1">
                                {language === 'ta' ? v.nameEn : v.nameTa}
                              </span>
                            </p>
                            <span className="text-xs text-[#4A6058] tabular-nums">
                              {fmt(t.adminPage.wardsCount, { count: vWards.length })}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4A6058]">
                            {vWards.map((w) => (
                              <span key={w.id}>
                                {fmt(t.adminPage.wardPrefix, { num: w.wardNumber })} {localizedName(w, language)}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WORKERS TAB */}
      {tab === 'workers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleAddWorker} className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-semibold text-[#12231E] flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#145A3E]" aria-hidden="true" />
              <span>{t.adminPage.addWorkerTitle}</span>
            </h2>
            <input
              required
              value={wrkName}
              onChange={(e) => setWrkName(e.target.value)}
              placeholder={t.auth.fullNamePlaceholder}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
            />
            <input
              value={wrkNameTa}
              onChange={(e) => setWrkNameTa(e.target.value)}
              placeholder={t.adminPage.nameTaLabel}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
            />
            <input
              required
              pattern="[6-9][0-9]{9}"
              value={wrkPhone}
              onChange={(e) => setWrkPhone(e.target.value)}
              placeholder={t.adminPage.workerPhonePlaceholder}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm tabular-nums"
            />
            <input
              type="email"
              value={wrkEmail}
              onChange={(e) => setWrkEmail(e.target.value)}
              placeholder={t.adminPage.workerEmailPlaceholder}
              className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={wrkCode}
                onChange={(e) => setWrkCode(e.target.value)}
                placeholder="ID"
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm font-mono"
              />
              <input
                required
                value={wrkDesignation}
                onChange={(e) => setWrkDesignation(e.target.value)}
                placeholder={t.common.worker}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] text-sm"
              />
            </div>
            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.adminPage.workerDeptLabel}</span>
              <select
                value={wrkDeptId}
                onChange={(e) => setWrkDeptId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm"
              >
                {departments.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {localizedName(d, language)}
                  </option>
                ))}
              </select>
            </label>
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#4A6058] block">{t.adminPage.workerPanchayatLabel}</span>
              {scopedPanchayats.map((p) => {
                const checked = wrkPanchayatIds.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center gap-2 text-xs text-[#12231E]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setWrkPanchayatIds((prev) =>
                          checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className="h-4 w-4 accent-[#145A3E]"
                    />
                    <span>{localizedName(p, language)}</span>
                  </label>
                );
              })}
            </div>
            <button
              type="submit"
              className="w-full h-10 rounded-lg bg-[#145A3E] text-white text-sm font-semibold hover:bg-[#0F4731] cursor-pointer"
            >
              {t.adminPage.addWorkerBtn}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DCE5E0] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.managedWorkersTitle}</h2>
              <span className="text-xs text-[#4A6058] tabular-nums">
                {fmt(t.adminPage.accountsCount, { count: workers.length })}
              </span>
            </div>
            <div className="divide-y divide-[#DCE5E0]">
              {workers.map((w) => {
                const dept = departments.find((d) => d.id === w.departmentId);
                return (
                  <div key={w.userId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#12231E]">
                        {w.fullName}
                        <span className="font-mono text-xs font-normal text-[#4A6058] ml-2">{w.employeeCode}</span>
                      </p>
                      <p className="text-xs text-[#4A6058] mt-0.5">
                        {w.designation} · {dept ? localizedName(dept, language) : t.common.general} ·{' '}
                        {w.phone ?? t.adminPage.noPhone}
                      </p>
                    </div>
                    <div className="text-xs text-[#4A6058] tabular-nums shrink-0">
                      <span className="font-semibold text-[#B45309]">
                        {fmt(t.adminPage.activeTasksCount, { count: w.activeTasks })}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#15803D]">
                        {fmt(t.adminPage.completedTasksCount, { count: w.completedTasks ?? 0 })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CHANNELS TAB */}
      {tab === 'channels' && (
        <div className="bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE5E0]">
            <h2 className="text-sm font-semibold text-[#12231E]">{t.adminPage.channelsTitle}</h2>
            <p className="text-xs text-[#4A6058] mt-0.5">{t.adminPage.channelsSubtitle}</p>
          </div>
          <div className="divide-y divide-[#DCE5E0]">
            {channels.map((ch) => (
              <div key={ch.channel} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#12231E]">
                    {(t.channels as Record<string, string>)[ch.channel] ?? ch.channel}
                  </p>
                  <p className="text-xs text-[#4A6058] mt-0.5">{ch.providerNote}</p>
                </div>
                <span className={`text-xs font-semibold shrink-0 whitespace-nowrap ${ch.configured ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                  {ch.configured ? t.channels.configured : t.channels.pendingSetup}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
