import { useEffect, useMemo, useState } from 'react';
import { HelpCircle, LogOut, Mic, Phone, Save, ShieldCheck, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import type { Language } from '../types/index.ts';

export function ProfilePage() {
  const { user, language, setLanguage, geography, setSessionUser, logout, pushToast } = useApp();
  const t = useDict(language);

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [prefLang, setPrefLang] = useState<Language>(language);
  const [panchayatId, setPanchayatId] = useState('');
  const [villageId, setVillageId] = useState('');
  const [wardId, setWardId] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{
          user: { fullName: string; preferredLanguage: Language };
          citizen: { panchayatId: number | null; villageId: number | null; wardId: number | null; address: string | null } | null;
        }>('/api/citizens/profile');
        if (!active) return;
        setFullName(res.user.fullName);
        setPrefLang(res.user.preferredLanguage);
        if (res.citizen) {
          setPanchayatId(res.citizen.panchayatId ? String(res.citizen.panchayatId) : '');
          setVillageId(res.citizen.villageId ? String(res.citizen.villageId) : '');
          setWardId(res.citizen.wardId ? String(res.citizen.wardId) : '');
          setAddress(res.citizen.address ?? '');
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const villages = useMemo(
    () => geography.villages.filter((v) => !panchayatId || String(v.panchayatId) === panchayatId),
    [geography.villages, panchayatId]
  );
  const wards = useMemo(
    () => geography.wards.filter((w) => !villageId || String(w.villageId) === villageId),
    [geography.wards, villageId]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/citizens/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          preferredLanguage: prefLang,
          ...(user?.role === 'CITIZEN'
            ? {
                panchayatId: panchayatId ? Number(panchayatId) : null,
                villageId: villageId ? Number(villageId) : null,
                wardId: wardId ? Number(wardId) : null,
                address: address.trim() || null,
              }
            : {}),
        }),
      });
      setLanguage(prefLang);
      if (user) setSessionUser({ ...user, fullName: fullName.trim(), preferredLanguage: prefLang });
      pushToast(t.profilePage.updatedToast, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.profilePage.saveFailedToast, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12231E] tracking-tight">{t.profilePage.title}</h1>
        <p className="text-sm text-[#4A6058] mt-1">{t.profilePage.subtitle}</p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#DCE5E0] rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#DCE5E0] text-xs text-[#4A6058]">
          <div>
            <span className="block font-medium">{t.profilePage.accountRole}</span>
            <span className="text-sm font-semibold text-[#12231E]">
              {user?.role ? (t.roles as Record<string, string>)[user.role] ?? user.role : '—'}
            </span>
          </div>
          <div>
            <span className="block font-medium">{t.profilePage.mobileOrEmail}</span>
            <span className="text-sm font-semibold text-[#12231E]">{user?.phone || user?.email || '—'}</span>
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.fullName}</span>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-[#DCE5E0] text-sm text-[#12231E]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.preferredLanguage}</span>
          <select
            value={prefLang}
            onChange={(e) => setPrefLang(e.target.value as Language)}
            className="w-full h-11 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm text-[#12231E]"
          >
            <option value="en">English</option>
            <option value="ta">தமிழ் (Tamil)</option>
          </select>
        </label>

        {user?.role === 'CITIZEN' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.panchayat}</span>
                <select
                  value={panchayatId}
                  onChange={(e) => {
                    setPanchayatId(e.target.value);
                    setVillageId('');
                    setWardId('');
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm"
                >
                  <option value="">{t.common.select}</option>
                  {geography.panchayats.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {localizedName(p, language)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.village}</span>
                <select
                  value={villageId}
                  onChange={(e) => {
                    setVillageId(e.target.value);
                    setWardId('');
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm"
                >
                  <option value="">{t.common.select}</option>
                  {villages.map((v) => (
                    <option key={v.id} value={String(v.id)}>
                      {localizedName(v, language)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.ward}</span>
                <select
                  value={wardId}
                  onChange={(e) => setWardId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#DCE5E0] bg-white text-sm"
                >
                  <option value="">{t.common.select}</option>
                  {wards.map((w) => (
                    <option key={w.id} value={String(w.id)}>
                      {localizedName(w, language)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#4A6058] block mb-1">{t.profilePage.addressLabel}</span>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t.profilePage.addressPlaceholder}
                className="w-full h-11 px-3 rounded-lg border border-[#DCE5E0] text-sm text-[#12231E]"
              />
            </label>
          </>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 h-11 rounded-lg bg-[#145A3E] text-white text-sm font-semibold hover:bg-[#0F4731] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? t.common.saving : t.profilePage.saveChanges}</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 h-11 rounded-lg border border-[#DCE5E0] text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export function HelpSupportPage() {
  const { language } = useApp();
  const t = useDict(language);

  const lifecycleSteps = [
    { title: t.auth.step1Title, desc: t.auth.step1Desc },
    { title: t.auth.step2Title, desc: t.auth.step2Desc },
    { title: t.auth.step3Title, desc: t.auth.step3Desc },
    { title: t.auth.step4Title, desc: t.auth.step4Desc },
  ];

  const faqs = [
    { q: t.helpPage.faq1Q, a: t.helpPage.faq1A },
    { q: t.helpPage.faq2Q, a: t.helpPage.faq2A },
    { q: t.helpPage.faq3Q, a: t.helpPage.faq3A },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12231E] tracking-tight">{t.helpPage.title}</h1>
        <p className="text-sm text-[#4A6058] mt-1">{t.helpPage.subtitle}</p>
      </div>

      <div className="bg-white border border-[#DCE5E0] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-[#145A3E]" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#12231E]">{t.helpPage.faqTitle}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lifecycleSteps.map((s) => (
            <div key={s.title} className="border border-[#DCE5E0] rounded-lg p-4">
              <p className="text-sm font-semibold text-[#12231E]">{s.title}</p>
              <p className="text-xs text-[#4A6058] mt-1 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
        <div className="divide-y divide-[#DCE5E0] pt-2">
          {faqs.map((f) => (
            <div key={f.q} className="py-3 first:pt-1 last:pb-0">
              <p className="text-sm font-semibold text-[#12231E]">{f.q}</p>
              <p className="text-xs text-[#4A6058] mt-1 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-2">
          <Mic className="h-5 w-5 text-[#0E7478]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#12231E]">{t.helpPage.voiceTitle}</h3>
          <p className="text-xs text-[#4A6058] leading-relaxed">{t.helpPage.voiceDesc}</p>
        </div>

        <div className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-2">
          <WifiOff className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#12231E]">{t.helpPage.offlineTitle}</h3>
          <p className="text-xs text-[#4A6058] leading-relaxed">{t.helpPage.offlineDesc}</p>
        </div>

        <div className="bg-white border border-[#DCE5E0] rounded-xl p-5 space-y-2">
          <ShieldCheck className="h-5 w-5 text-[#145A3E]" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-[#12231E]">{t.helpPage.privacyTitle}</h3>
          <p className="text-xs text-[#4A6058] leading-relaxed">{t.helpPage.privacyDesc}</p>
        </div>
      </div>

      <div className="bg-white border border-[#DCE5E0] rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-[#145A3E]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#12231E]">{t.helpPage.contactsTitle}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#4A6058]">
          <div>
            <p className="font-semibold text-[#12231E]">{t.helpPage.sampleOffice1Name}</p>
            <p className="mt-0.5">{t.helpPage.sampleOffice1Block}</p>
            <p className="tabular-nums mt-0.5">
              {t.helpPage.officeHoursLabel} {t.helpPage.officeHoursSample}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#12231E]">{t.helpPage.sampleOffice2Name}</p>
            <p className="mt-0.5">{t.helpPage.sampleOffice2Block}</p>
            <p className="tabular-nums mt-0.5">
              {t.helpPage.officeHoursLabel} {t.helpPage.officeHoursSample}
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#12231E]">{t.helpPage.sampleOffice3Name}</p>
            <p className="mt-0.5">{t.helpPage.sampleOffice3Block}</p>
            <p className="tabular-nums mt-0.5">
              {t.helpPage.officeHoursLabel} {t.helpPage.officeHoursSample}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
