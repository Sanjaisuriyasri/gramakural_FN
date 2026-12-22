import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Mail, Search, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { fmt, localizedName, useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { ImageWithFallback } from '../components/ImageWithFallback.tsx';
import type { UserProfile, UserRole } from '../types/index.ts';

const HERO_IMAGE = '/src/assets/images/hero_village_civic_1797914340081.jpg';

const ROLE_CARDS: Array<{ role: UserRole; labelEn: string; labelTa: string; descEn: string; descTa: string }> = [
  { role: 'CITIZEN', labelEn: 'Citizen / Villager', labelTa: 'குடிமகன் / கிராமவாசி', descEn: 'Report issues, upload photos, confirm fixes', descTa: 'புகார் பதிவு, புகைப்படம் மற்றும் உறுதிப்பாடு' },
  { role: 'SECRETARY', labelEn: 'Panchayat Secretary', labelTa: 'ஊராட்சி செயலாளர்', descEn: 'Verify, assign workers, manage SLA & masters', descTa: 'சரிபார்ப்பு, பணி ஒதுக்கீடு மற்றும் நிர்வாகம்' },
  { role: 'WORKER', labelEn: 'Field Worker', labelTa: 'களப் பணியாளர்', descEn: 'Accept jobs, upload after-work photo proof', descTa: 'பணி ஏற்பு மற்றும் தீர்வு ஆதாரம் பதிவேற்றம்' },
  { role: 'PRESIDENT', labelEn: 'Panchayat President', labelTa: 'ஊராட்சி மன்றத் தலைவர்', descEn: 'Oversight, overdue & escalation instructions', descTa: 'மேற்பார்வை மற்றும் மேல்முறையீட்டு குறிப்புகள்' },
  { role: 'BDO', labelEn: 'BDO / District Officer', labelTa: 'வட்டார வளர்ச்சி அலுவலர்', descEn: 'Multi-Panchayat analytics & exports', descTa: 'பல ஊராட்சி கண்காணிப்பு மற்றும் அறிக்கைகள்' },
];

export function AuthPage() {
  const { language, setLanguage, setSessionUser, switchDemoRole, demoMode, geography, pushToast } = useApp();
  const t = useDict(language);
  const navigate = useNavigate();

  const [tab, setTab] = useState<'login' | 'otp' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPanchayatId, setRegPanchayatId] = useState('');

  const [trackId, setTrackId] = useState('');

  const routeByRole = (role: UserRole) => {
    const dest: Record<UserRole, string> = {
      CITIZEN: '/citizen',
      SECRETARY: '/secretary',
      WORKER: '/worker',
      PRESIDENT: '/president',
      BDO: '/bdo',
    };
    navigate(dest[role]);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setSessionUser(res.user, res.token);
      pushToast(t.auth.loginSuccess, 'success');
      routeByRole(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.loginFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; demoOtp?: string }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: otpPhone }),
      });
      setOtpSent(true);
      setDemoOtpHint(res.demoOtp ?? null);
      pushToast(res.message || t.auth.otpSent, 'info');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.otpSendFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: otpPhone, otp: otpCode, fullName: otpName || undefined }),
      });
      setSessionUser(res.user, res.token);
      pushToast(t.auth.loginSuccess, 'success');
      routeByRole(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.otpVerifyFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const panId = regPanchayatId ? Number(regPanchayatId) : undefined;
      const pan = geography.panchayats.find((p) => p.id === panId);
      const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: regName,
          phone: regPhone,
          email: regEmail,
          password: regPassword,
          preferredLanguage: language,
          districtId: pan?.districtId,
          blockId: pan?.blockId,
          panchayatId: pan?.id,
        }),
      });
      setSessionUser(res.user, res.token);
      pushToast(t.auth.registerSuccess, 'success');
      routeByRole(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.registerFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      setSessionUser(res.user, idToken);
      routeByRole(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.googleFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSwitch = async (role: UserRole) => {
    setError('');
    setBusy(true);
    try {
      await switchDemoRole(role);
      routeByRole(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.roleSwitchFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackId.trim().toUpperCase();
    if (cleaned) navigate(`/track?id=${encodeURIComponent(cleaned)}`);
  };

  const lifecycleSteps = [
    [t.auth.step1Title, t.auth.step1Desc],
    [t.auth.step2Title, t.auth.step2Desc],
    [t.auth.step3Title, t.auth.step3Desc],
    [t.auth.step4Title, t.auth.step4Desc],
    [t.auth.step5Title, t.auth.step5Desc],
    [t.auth.step6Title, t.auth.step6Desc],
  ];

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#12231E]">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 bg-white border-b border-[#DCE5E0] px-4 lg:px-10 flex items-center justify-between gap-8">
        <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#145A3E] whitespace-nowrap shrink-0">
          <img src="/icon.svg" alt={t.nav.logoAlt} className="h-8 w-8 rounded-lg" />
          <span>{t.appName}</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A6058]">
          {demoMode && (
            <a href="#roles" className="hover:text-[#12231E] whitespace-nowrap shrink-0">
              {t.auth.rolePortals}
            </a>
          )}
          <Link to="/track" className="hover:text-[#12231E] whitespace-nowrap shrink-0">{t.trackComplaint}</Link>
          <a href="#workflow" className="hover:text-[#12231E] whitespace-nowrap shrink-0">{t.auth.howItWorks}</a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
            className="rounded-lg border border-[#DCE5E0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#145A3E] hover:bg-[#E6F0EC] cursor-pointer whitespace-nowrap"
          >
            {t.languageToggle}
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-4 lg:px-10 py-8 lg:py-12 space-y-12">
        {/* Balanced 2-Column Hero + Auth Surface */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Civic Hero Photography & Value */}
          <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-[#DCE5E0] min-h-[380px] lg:min-h-[520px] flex flex-col justify-end">
            <ImageWithFallback
              src={HERO_IMAGE}
              alt={t.auth.heroImageAlt}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B2A1E]/92 via-[#0B2A1E]/45 to-transparent" />
            <div className="relative z-10 p-6 lg:p-10 text-white space-y-4">
              <p className="text-xs font-medium tracking-wide text-[#99F6E4]">
                {fmt(t.auth.platformTag, { problemId: t.problemId })}
              </p>
              <h1 className="text-3xl lg:text-5xl font-bold leading-tight tracking-tight max-w-2xl">
                {t.auth.heroTitle}
              </h1>
              <p className="text-sm lg:text-base text-white/90 max-w-xl leading-relaxed">
                {t.auth.heroSubtitle}
              </p>

              {/* Public Complaint ID Quick Tracker */}
              <form onSubmit={handleQuickTrack} className="pt-2 flex flex-col sm:flex-row gap-2.5 max-w-md">
                <input
                  type="text"
                  value={trackId}
                  onChange={(e) => setTrackId(e.target.value)}
                  placeholder={t.auth.trackCardPlaceholder}
                  className="flex-1 rounded-lg bg-white/95 px-3.5 py-2.5 text-sm text-[#12231E] placeholder:text-[#4A6058] font-mono"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0E7478] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5f62] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>{t.auth.trackBtn}</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right: Sign-In / OTP / Registration Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DCE5E0] p-6 lg:p-8 flex flex-col justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#12231E]">{t.signIn}</h2>
              <p className="mt-1 text-sm text-[#4A6058]">{t.tagline}</p>

              {/* Interactive Auth Mode Tabs */}
              <div className="mt-5 grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F4F7F5]">
                <button
                  type="button"
                  onClick={() => { setTab('login'); setError(''); }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'login' ? 'bg-white text-[#145A3E] shadow-sm' : 'text-[#4A6058] hover:text-[#12231E]'
                  }`}
                >
                  {t.auth.tabPassword}
                </button>
                <button
                  type="button"
                  onClick={() => { setTab('otp'); setError(''); }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'otp' ? 'bg-white text-[#145A3E] shadow-sm' : 'text-[#4A6058] hover:text-[#12231E]'
                  }`}
                >
                  {t.auth.tabOtp}
                </button>
                <button
                  type="button"
                  onClick={() => { setTab('register'); setError(''); }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    tab === 'register' ? 'bg-white text-[#145A3E] shadow-sm' : 'text-[#4A6058] hover:text-[#12231E]'
                  }`}
                >
                  {t.auth.tabRegister}
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-lg border border-[#B91C1C]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                  {error}
                </div>
              )}

              {tab === 'login' && (
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="login-id" className="block text-xs font-medium text-[#334841] mb-1">
                      {t.auth.mobileOrEmailLabel}
                    </label>
                    <input
                      id="login-id"
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={t.auth.mobileOrEmailPlaceholder}
                      className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="login-pw" className="block text-xs font-medium text-[#334841] mb-1">
                      {t.auth.passwordLabel}
                    </label>
                    <input
                      id="login-pw"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#145A3E] py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-60 cursor-pointer"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>{busy ? t.auth.signingIn : t.auth.signInBtn}</span>
                  </button>
                </form>
              )}

              {tab === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="otp-phone" className="block text-xs font-medium text-[#334841] mb-1">
                      {t.auth.mobile10Label}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="otp-phone"
                        type="tel"
                        required
                        pattern="[6-9][0-9]{9}"
                        value={otpPhone}
                        onChange={(e) => setOtpPhone(e.target.value)}
                        placeholder={t.auth.mobile10Placeholder}
                        className="flex-1 rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm font-mono"
                      />
                      <button
                        type="button"
                        disabled={busy || otpPhone.length !== 10}
                        onClick={handleRequestOtp}
                        className="rounded-lg border border-[#145A3E] px-3 py-2 text-xs font-semibold text-[#145A3E] hover:bg-[#E6F0EC] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {busy ? t.auth.sendingOtp : t.auth.sendOtp}
                      </button>
                    </div>
                  </div>
                  {otpSent && (
                    <>
                      {demoOtpHint ? (
                        <p className="rounded-lg border border-[#0E7478]/30 bg-[#E6F2F3] px-3 py-2 text-xs text-[#0E7478]">
                          {fmt(t.auth.otpSentDev, { otp: demoOtpHint })}
                        </p>
                      ) : (
                        <p className="rounded-lg border border-[#DCE5E0] bg-[#F4F7F5] px-3 py-2 text-xs text-[#4A6058]">
                          {t.auth.otpPendingNote}
                        </p>
                      )}
                      <div>
                        <label htmlFor="otp-code" className="block text-xs font-medium text-[#334841] mb-1">
                          {t.auth.otpCodeLabel}
                        </label>
                        <input
                          id="otp-code"
                          type="text"
                          required
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder={t.auth.otpCodePlaceholder}
                          className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm font-mono tracking-widest"
                        />
                      </div>
                      <div>
                        <label htmlFor="otp-name" className="block text-xs font-medium text-[#334841] mb-1">
                          {t.auth.fullNameNewLabel}
                        </label>
                        <input
                          id="otp-name"
                          type="text"
                          value={otpName}
                          onChange={(e) => setOtpName(e.target.value)}
                          placeholder={t.auth.fullNameNewPlaceholder}
                          className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2.5 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#145A3E] py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-60 cursor-pointer"
                      >
                        <Smartphone className="h-4 w-4" aria-hidden="true" />
                        <span>{busy ? t.auth.verifying : t.auth.verifyAndSignIn}</span>
                      </button>
                    </>
                  )}
                </form>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegister} className="mt-5 space-y-3">
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={t.auth.fullNamePlaceholder}
                    className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="tel"
                      required
                      pattern="[6-9][0-9]{9}"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder={t.auth.mobile10ShortLabel}
                      className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm font-mono"
                    />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder={t.auth.emailOptionalLabel}
                      className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm"
                    />
                  </div>
                  <select
                    value={regPanchayatId}
                    onChange={(e) => setRegPanchayatId(e.target.value)}
                    className="w-full rounded-lg border border-[#DCE5E0] px-3 py-2 text-sm bg-white"
                  >
                    <option value="">{t.auth.panchayatOptionalPlaceholder}</option>
                    {geography.panchayats.map((p) => (
                      <option key={p.id} value={p.id}>
                        {localizedName(p, language)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={t.auth.createPasswordPlaceholder}
                    className="w-full rounded-lg border border-[#DCE5E0] px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-lg bg-[#145A3E] py-2.5 text-sm font-semibold text-white hover:bg-[#0E412D] disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? t.auth.registering : t.register}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-[#DCE5E0]">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#DCE5E0] bg-[#F4F7F5] py-2.5 text-sm font-medium text-[#12231E] hover:bg-[#E6F0EC] transition-colors cursor-pointer"
              >
                <Mail className="h-4 w-4 text-[#145A3E]" aria-hidden="true" />
                <span>{t.auth.continueGoogle}</span>
              </button>
            </div>
          </div>
        </section>

        {/* One-Click Demo Role Switcher (only when explicitly enabled in development) */}
        {demoMode && (
          <section id="roles" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-[#12231E] flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#145A3E]" aria-hidden="true" />
                  <span>{t.auth.demoPortalsTitle}</span>
                </h2>
                <p className="text-sm text-[#4A6058]">{t.auth.demoPortalsSubtitle}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {ROLE_CARDS.map((card) => (
                <button
                  key={card.role}
                  type="button"
                  disabled={busy}
                  onClick={() => handleDemoSwitch(card.role)}
                  className="group text-left rounded-xl border border-[#DCE5E0] bg-white p-5 hover:border-[#145A3E] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <p className="text-sm font-bold text-[#12231E] group-hover:text-[#145A3E]">
                      {language === 'ta' ? card.labelTa : card.labelEn}
                    </p>
                    <p className="mt-1.5 text-xs text-[#4A6058] leading-relaxed">
                      {language === 'ta' ? card.descTa : card.descEn}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145A3E]">
                    <span>{t.auth.enterPortal}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Simple Lifecycle Overview Strip */}
        <section id="workflow" className="rounded-2xl border border-[#DCE5E0] bg-white p-6 lg:p-8">
          <div className="flex items-center gap-2 mb-5">
            <ShieldCheck className="h-5 w-5 text-[#0E7478]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#12231E]">{t.auth.lifecycleTitle}</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 text-sm">
            {lifecycleSteps.map(([title, desc]) => (
              <div key={title} className="space-y-1">
                <p className="font-semibold text-[#145A3E]">{title}</p>
                <p className="text-xs text-[#4A6058] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
