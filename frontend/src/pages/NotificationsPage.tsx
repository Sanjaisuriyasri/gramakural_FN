import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, Radio } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useDict } from '../i18n/translations.ts';
import { apiRequest } from '../services/api.ts';
import { formatShortDate } from '../components/StatusText.tsx';
import type { ChannelStatus, NotificationItem } from '../types/index.ts';

export function NotificationsPage() {
  const { language, refreshUnreadCount, pushToast } = useApp();
  const t = useDict(language);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [channels, setChannels] = useState<ChannelStatus[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: NotificationItem[]; channels: ChannelStatus[] }>('/api/notifications');
      setItems(res.notifications);
      setChannels(res.channels);
      await refreshUnreadCount();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.notificationsPage.loadFailed, 'error');
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount, pushToast, t.notificationsPage.loadFailed]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: number | 'all') => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) =>
        prev.map((n) => (id === 'all' || n.id === id ? { ...n, isRead: true } : n))
      );
      await refreshUnreadCount();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : t.notificationsPage.updateFailed, 'error');
    }
  };

  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#12231E] tracking-tight">{t.notificationsPage.title}</h1>
          <p className="text-sm text-[#4A6058] mt-1">{t.notificationsPage.subtitle}</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markRead('all')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE5E0] bg-white text-sm font-medium text-[#12231E] hover:bg-[#EDF3F0] transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
          >
            <CheckCheck className="h-4 w-4 text-[#145A3E]" aria-hidden="true" />
            <span>{t.notificationsPage.markAllRead}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#DCE5E0] rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#4A6058]">{t.notificationsPage.loading}</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="h-8 w-8 text-[#4A6058] mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#12231E]">{t.notificationsPage.emptyTitle}</p>
              <p className="text-xs text-[#4A6058] mt-1">{t.notificationsPage.emptySubtitle}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#DCE5E0]">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                    n.isRead ? 'bg-white' : 'bg-[#F0F6F3]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#4A6058]">
                      <span className="font-medium text-[#145A3E]">
                        {(t.eventTypes as Record<string, string>)[n.eventType] ?? n.eventType.replace(/_/g, ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatShortDate(n.createdAt, true, language)}</span>
                      {!n.isRead && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#0E7478]">{t.notificationsPage.unreadBadge}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#12231E]">
                      {language === 'ta' ? n.titleTa : n.titleEn}
                    </p>
                    <p className="text-sm text-[#4A6058]">
                      {language === 'ta' ? n.messageTa : n.messageEn}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {n.complaintId && (
                      <Link
                        to={`/complaints/${n.complaintId}`}
                        onClick={() => {
                          if (!n.isRead) markRead(n.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#145A3E] hover:underline whitespace-nowrap"
                      >
                        <span>{t.common.view}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n.id)}
                        className="text-xs font-medium text-[#4A6058] hover:text-[#12231E] whitespace-nowrap cursor-pointer"
                      >
                        {t.notificationsPage.markRead}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="bg-white border border-[#DCE5E0] rounded-xl p-5 h-fit space-y-4">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-[#0E7478]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#12231E]">{t.notificationsPage.channelStatusTitle}</h2>
          </div>
          <p className="text-xs text-[#4A6058]">{t.notificationsPage.channelInfo}</p>
          <div className="divide-y divide-[#DCE5E0]">
            {channels.map((ch) => (
              <div key={ch.channel} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#12231E]">
                    {(t.channels as Record<string, string>)[ch.channel] ?? ch.channel}
                  </span>
                  <span className={`text-xs font-medium whitespace-nowrap ${ch.configured ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                    {ch.configured ? t.channels.active : t.channels.pendingShort}
                  </span>
                </div>
                <p className="text-[11px] text-[#4A6058] mt-0.5">{ch.providerNote}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
