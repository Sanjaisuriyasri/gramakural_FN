import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setMemoryToken } from '../services/api.ts';
import { firebaseLogOut } from '../lib/firebase.ts';
import { getOfflineQueue, removeFromOfflineQueue, saveOfflineQueue } from '../utils/offlineQueue.ts';
import { fmt, translations } from '../i18n/translations.ts';
import type {
  Category,
  Department,
  GeographyData,
  Language,
  OfflineQueuedComplaint,
  UserProfile,
  UserRole,
} from '../types/index.ts';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  demoMode: boolean;
  language: Language;
  setLanguage: (lang: Language) => void;
  geography: GeographyData;
  categories: Category[];
  departments: Department[];
  offlineQueue: OfflineQueuedComplaint[];
  unreadNotifications: number;
  refreshUnreadCount: () => Promise<void>;
  refreshMasters: () => Promise<void>;
  setSessionUser: (user: UserProfile | null, token?: string | null) => void;
  switchDemoRole: (role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  syncOfflineQueue: () => Promise<number>;
  pushToast: (message: string, type?: Toast['type']) => void;
  toasts: Toast[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('gk_lang');
    return saved === 'ta' ? 'ta' : 'en';
  });
  const [geography, setGeography] = useState<GeographyData>({
    districts: [],
    blocks: [],
    panchayats: [],
    villages: [],
    wards: [],
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedComplaint[]>(() => getOfflineQueue());
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('gk_lang', lang);
    } catch {
      // ignore
    }
  }, []);

  const refreshMasters = useCallback(async () => {
    try {
      const [geoRes, catRes, deptRes] = await Promise.all([
        apiRequest<GeographyData>('/api/masters/geography'),
        apiRequest<{ categories: Category[] }>('/api/masters/categories'),
        apiRequest<{ departments: Department[] }>('/api/masters/departments'),
      ]);
      setGeography(geoRes);
      setCategories(catRes.categories);
      setDepartments(deptRes.departments);
    } catch (err) {
      console.error('Failed to load master lists:', err);
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const res = await apiRequest<{ notifications: Array<{ isRead: boolean }> }>('/api/notifications');
      setUnreadNotifications(res.notifications.filter((n) => !n.isRead).length);
    } catch {
      // ignore silently
    }
  }, [user]);

  const setSessionUser = useCallback((nextUser: UserProfile | null, token?: string | null) => {
    if (token !== undefined) setMemoryToken(token);
    setUser(nextUser);
  }, []);

  const switchDemoRole = useCallback(
    async (role: UserRole) => {
      try {
        const res = await apiRequest<{ user: UserProfile; token: string }>('/api/auth/demo-switch', {
          method: 'POST',
          body: JSON.stringify({ role }),
        });
        setMemoryToken(res.token);
        setUser(res.user);
        const t = translations[language];
        pushToast(fmt(t.common.roleSwitched, { name: res.user.fullName, role: t.roles[role] ?? role }), 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : translations[language].common.roleSwitchFailed;
        pushToast(msg, 'error');
        throw err;
      }
    },
    [pushToast, language]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      await firebaseLogOut();
    } catch {
      // ignore
    }
    setMemoryToken(null);
    setUser(null);
    setUnreadNotifications(0);
  }, []);

  const syncOfflineQueue = useCallback(async (): Promise<number> => {
    const queue = getOfflineQueue();
    if (queue.length === 0 || !navigator.onLine || !user) return 0;

    let syncedCount = 0;
    for (const item of queue) {
      try {
        const updated = getOfflineQueue().map((q) =>
          q.idempotencyKey === item.idempotencyKey ? { ...q, syncStatus: 'SYNCING' as const } : q
        );
        saveOfflineQueue(updated);
        setOfflineQueue(updated);

        const res = await apiRequest<{ complaint: { complaintNumber: string } }>('/api/complaints', {
          method: 'POST',
          body: JSON.stringify({ ...item.payload, idempotencyKey: item.idempotencyKey }),
        });

        const remaining = removeFromOfflineQueue(item.idempotencyKey);
        setOfflineQueue(remaining);
        syncedCount += 1;
        pushToast(fmt(translations[language].common.offlineSynced, { number: res.complaint.complaintNumber }), 'success');
      } catch (err) {
        const failed = getOfflineQueue().map((q) =>
          q.idempotencyKey === item.idempotencyKey
            ? {
                ...q,
                syncStatus: 'FAILED' as const,
                errorMessage: err instanceof Error ? err.message : translations[language].common.syncFailed,
              }
            : q
        );
        saveOfflineQueue(failed);
        setOfflineQueue(failed);
      }
    }
    return syncedCount;
  }, [user, pushToast, language]);

  // Initial load: hydrate session + master data
  useEffect(() => {
    let active = true;
    (async () => {
      await refreshMasters();
      try {
        const cfg = await apiRequest<{ demoMode: boolean }>('/api/auth/config');
        if (active) setDemoMode(Boolean(cfg.demoMode));
      } catch {
        if (active) setDemoMode(false);
      }
      try {
        const me = await apiRequest<{ user: UserProfile }>('/api/auth/me');
        if (active) setUser(me.user);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshMasters]);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount]);

  // Auto-sync offline queue when connectivity returns
  useEffect(() => {
    const onOnline = () => {
      if (user && getOfflineQueue().length > 0) {
        syncOfflineQueue();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [user, syncOfflineQueue]);

  // Refresh offline queue listener
  useEffect(() => {
    const timer = setInterval(() => {
      setOfflineQueue(getOfflineQueue());
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        demoMode,
        language,
        setLanguage,
        geography,
        categories,
        departments,
        offlineQueue,
        unreadNotifications,
        refreshUnreadCount,
        refreshMasters,
        setSessionUser,
        switchDemoRole,
        logout,
        syncOfflineQueue,
        pushToast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
