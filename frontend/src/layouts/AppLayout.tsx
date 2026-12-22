import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  FilePlus2,
  HelpCircle,
  Home,
  LogOut,
  MapPin,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  User,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useDict } from '../i18n/translations.ts';
import { useOnlineStatus } from '../hooks/usePWAInstall.ts';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import type { UserRole } from '../types/index.ts';

interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: typeof Home;
  badge?: number;
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    demoMode,
    language,
    setLanguage,
    switchDemoRole,
    logout,
    unreadNotifications,
    offlineQueue,
    syncOfflineQueue,
  } = useApp();
  const t = useDict(language);
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  if (!user) return <>{children}</>;

  const isMobileRole = user.role === 'CITIZEN' || user.role === 'WORKER';

  const navItems: NavItem[] = (() => {
    switch (user.role) {
      case 'CITIZEN':
        return [
          { to: '/citizen', label: t.home, shortLabel: t.nav.shortHome, icon: Home },
          { to: '/register-complaint', label: t.registerComplaint, shortLabel: t.nav.shortRegister, icon: FilePlus2 },
          { to: '/complaints', label: t.myComplaints, shortLabel: t.nav.shortComplaints, icon: ClipboardList },
          { to: '/track', label: t.trackComplaint, shortLabel: t.nav.shortTrack, icon: Search },
          { to: '/notifications', label: t.notifications, shortLabel: t.nav.shortAlerts, icon: Bell, badge: unreadNotifications },
          { to: '/profile', label: t.profile, shortLabel: t.nav.shortProfile, icon: User },
          { to: '/help', label: t.helpSupport, shortLabel: t.nav.shortHelp, icon: HelpCircle },
        ];
      case 'WORKER':
        return [
          { to: '/worker', label: t.myTasks, shortLabel: t.nav.shortTasks, icon: Wrench },
          { to: '/map', label: t.mapView, shortLabel: t.nav.shortMap, icon: MapPin },
          { to: '/notifications', label: t.notifications, shortLabel: t.nav.shortAlerts, icon: Bell, badge: unreadNotifications },
          { to: '/profile', label: t.profile, shortLabel: t.nav.shortProfile, icon: User },
        ];
      case 'SECRETARY':
        return [
          { to: '/secretary', label: t.dashboard, icon: Home },
          { to: '/complaints', label: t.complaints, icon: ClipboardList },
          { to: '/register-complaint', label: t.registerComplaint, icon: FilePlus2 },
          { to: '/escalations', label: t.escalations, icon: ShieldAlert },
          { to: '/analytics', label: t.analytics, icon: BarChart3 },
          { to: '/map', label: t.mapView, icon: MapPin },
          { to: '/admin-setup', label: t.adminMasters, icon: Settings },
          { to: '/notifications', label: t.notifications, icon: Bell, badge: unreadNotifications },
        ];
      case 'PRESIDENT':
        return [
          { to: '/president', label: t.dashboard, icon: Home },
          { to: '/complaints', label: t.complaints, icon: ClipboardList },
          { to: '/escalations', label: t.escalations, icon: ShieldAlert },
          { to: '/analytics', label: t.analytics, icon: BarChart3 },
          { to: '/map', label: t.mapView, icon: MapPin },
          { to: '/notifications', label: t.notifications, icon: Bell, badge: unreadNotifications },
        ];
      case 'BDO':
        return [
          { to: '/bdo', label: t.dashboard, icon: Home },
          { to: '/complaints', label: t.complaints, icon: ClipboardList },
          { to: '/escalations', label: t.escalations, icon: ShieldAlert },
          { to: '/analytics', label: t.analytics, icon: BarChart3 },
          { to: '/map', label: t.mapView, icon: MapPin },
          { to: '/notifications', label: t.notifications, icon: Bell, badge: unreadNotifications },
        ];
    }
  })();

  const bottomTabs = isMobileRole ? navItems.slice(0, user.role === 'CITIZEN' ? 5 : 4) : [];

  const handleRoleSwitch = async (nextRole: UserRole) => {
    setSwitchingRole(true);
    try {
      await switchDemoRole(nextRole);
      const dest: Record<UserRole, string> = {
        CITIZEN: '/citizen',
        SECRETARY: '/secretary',
        WORKER: '/worker',
        PRESIDENT: '/president',
        BDO: '/bdo',
      };
      navigate(dest[nextRole]);
      setMobileMenuOpen(false);
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const currentNavLabel =
    navItems.find((i) => location.pathname === i.to || (i.to !== '/' && location.pathname.startsWith(i.to + '/')))?.label ??
    t.appName;

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#12231E] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#DCE5E0] sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-[#DCE5E0]">
          <Link to="/" className="flex items-center gap-2.5 text-[#145A3E] font-bold text-lg tracking-tight whitespace-nowrap">
            <img src="/icon.svg" alt={t.nav.logoAlt} className="h-8 w-8 rounded-lg shrink-0" />
            <span>{t.appName}</span>
          </Link>
          <p className="mt-1 text-xs text-[#4A6058] truncate">{t.roles[user.role]}</p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={t.nav.primaryNavLabel}>
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to !== '/' && item.to !== '/citizen' && item.to !== '/secretary' && item.to !== '/worker' && item.to !== '/president' && item.to !== '/bdo' && location.pathname.startsWith(item.to));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E6F0EC] text-[#145A3E]'
                    : 'text-[#334841] hover:bg-[#F4F7F5] hover:text-[#12231E]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate flex-1">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="text-xs font-semibold tabular-nums text-[#B91C1C]">{item.badge}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCE5E0] space-y-3">
          {demoMode && (
            <div>
              <label htmlFor="desktop-role-switch" className="block text-xs font-medium text-[#4A6058] mb-1">
                {t.switchRole}
              </label>
              <select
                id="desktop-role-switch"
                value={user.role}
                disabled={switchingRole}
                onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                className="w-full rounded-lg border border-[#DCE5E0] bg-[#F4F7F5] px-2.5 py-2 text-xs font-medium text-[#12231E]"
              >
                <option value="CITIZEN">{t.roles.CITIZEN}</option>
                <option value="SECRETARY">{t.roles.SECRETARY}</option>
                <option value="WORKER">{t.roles.WORKER}</option>
                <option value="PRESIDENT">{t.roles.PRESIDENT}</option>
                <option value="BDO">{t.roles.BDO}</option>
              </select>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#12231E] truncate">{user.fullName}</p>
              <p className="text-xs text-[#4A6058] truncate">{user.phone || user.email || ''}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="p-2 rounded-lg text-[#4A6058] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
              aria-label={t.signOut}
              title={t.signOut}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#DCE5E0] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#12231E] hover:bg-[#F4F7F5] cursor-pointer"
              aria-label={t.nav.openMenuLabel}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="lg:hidden text-[#145A3E] font-bold text-base whitespace-nowrap">{t.appName}</span>
              <span className="lg:hidden text-[#DCE5E0]" aria-hidden="true">·</span>
              <span className="text-sm font-semibold text-[#12231E] truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {offlineQueue.length > 0 && isOnline && (
              <button
                type="button"
                onClick={() => syncOfflineQueue()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E7478]/40 bg-[#E6F2F3] px-3 py-1.5 text-xs font-medium text-[#0E7478] hover:bg-[#d5e9eb] cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.syncNow} ({offlineQueue.length})</span>
              </button>
            )}
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="rounded-lg border border-[#DCE5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#145A3E] hover:bg-[#E6F0EC] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.languageToggle}
            </button>
            <Link
              to="/notifications"
              className="relative min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[#DCE5E0] bg-white text-[#334841] hover:bg-[#F4F7F5]"
              aria-label={t.notifications}
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </Link>
          </div>
        </header>

        {/* Connectivity warning bar */}
        {!isOnline && (
          <div className="bg-[#FEF3C7] border-b border-[#F59E0B]/40 px-4 lg:px-8 py-2 flex items-center gap-2 text-xs font-medium text-[#92400E]">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.offlineMode}</span>
          </div>
        )}

        {/* Quiet Demo Data notice */}
        {user.isDemo && (
          <div className="bg-[#E6F0EC] border-b border-[#DCE5E0] px-4 lg:px-8 py-1.5 flex items-center justify-between gap-2 text-xs text-[#145A3E]">
            <span className="truncate">{t.demoBanner}</span>
            <span className="hidden sm:inline font-mono text-[11px] whitespace-nowrap shrink-0">{t.problemId}</span>
          </div>
        )}

        {/* Main View */}
        <main className={`flex-1 w-full max-w-[1280px] mx-auto px-4 lg:px-8 py-6 ${isMobileRole ? 'pb-24 lg:pb-10' : 'pb-10'}`}>
          {children}
        </main>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#DCE5E0] shadow-xl">
            <div className="px-4 py-4 border-b border-[#DCE5E0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img src="/icon.svg" alt={t.nav.logoAlt} className="h-7 w-7 rounded-md" />
                <span className="font-bold text-[#145A3E]">{t.appName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#4A6058] hover:bg-[#F4F7F5] cursor-pointer"
                aria-label={t.nav.closeMenuLabel}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${
                      active ? 'bg-[#E6F0EC] text-[#145A3E]' : 'text-[#334841] hover:bg-[#F4F7F5]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="p-4 border-t border-[#DCE5E0] space-y-3">
              {demoMode && (
                <select
                  value={user.role}
                  disabled={switchingRole}
                  onChange={(e) => handleRoleSwitch(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-[#DCE5E0] bg-[#F4F7F5] px-3 py-2.5 text-sm font-medium"
                  aria-label={t.switchRole}
                >
                  <option value="CITIZEN">{t.roles.CITIZEN}</option>
                  <option value="SECRETARY">{t.roles.SECRETARY}</option>
                  <option value="WORKER">{t.roles.WORKER}</option>
                  <option value="PRESIDENT">{t.roles.PRESIDENT}</option>
                  <option value="BDO">{t.roles.BDO}</option>
                </select>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#DCE5E0] py-2.5 text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>{t.signOut}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation for Citizens & Field Workers */}
      {isMobileRole && bottomTabs.length > 0 && (
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-[#DCE5E0] pb-safe"
          aria-label={t.nav.mobileQuickNavLabel}
        >
          <div className={`grid h-14 items-center ${bottomTabs.length === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}>
            {bottomTabs.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-medium px-1 transition-colors ${
                    active ? 'text-[#145A3E]' : 'text-[#4A6058]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="mt-0.5 truncate max-w-full">{item.shortLabel ?? item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
