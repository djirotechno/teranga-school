'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BellRing,
  CheckCheck,
  MessageSquare,
  MessagesSquare,
  Award,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils/formatters';

interface NotificationItem {
  id: string;
  type: 'message' | 'forum_reply' | 'exercice_corrige' | 'nouvelle_matiere' | 'system';
  title: string;
  body: string | null;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}

function getNotifVisual(type: NotificationItem['type']) {
  switch (type) {
    case 'message':
      return { icon: MessageSquare, bg: 'bg-sky-50', color: 'text-sky-700' };
    case 'forum_reply':
      return { icon: MessagesSquare, bg: 'bg-violet-50', color: 'text-violet-700' };
    case 'exercice_corrige':
      return { icon: Award, bg: 'bg-emerald-50', color: 'text-emerald-700' };
    case 'nouvelle_matiere':
      return { icon: Sparkles, bg: 'bg-[#FCEEE7]', color: 'text-[#C85A2B]' };
    default:
      return { icon: Bell, bg: 'bg-stone-100', color: 'text-stone-600' };
  }
}

export function NotificationBell() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [browserPermission, setBrowserPermission] = useState<
    NotificationPermission | 'unsupported'
  >('unsupported');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserPermission(window.Notification.permission);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();
      setItems((json.notifications as NotificationItem[]) ?? []);
      setUnreadCount(Number(json.unreadCount ?? 0));
    } catch {
      // ignore transient network errors
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Live SSE updates + optional free Browser/PWA Notification alert
  useEffect(() => {
    const eventSource = new EventSource('/api/messages/stream', { withCredentials: true });

    eventSource.addEventListener('notification', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          id: string;
          notificationType: NotificationItem['type'];
          title: string;
          body: string | null;
          linkUrl: string | null;
          createdAt: string;
        };

        const incoming: NotificationItem = {
          id: payload.id,
          type: payload.notificationType,
          title: payload.title,
          body: payload.body,
          link_url: payload.linkUrl,
          is_read: false,
          created_at: payload.createdAt,
        };

        setItems((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 25);
        });
        setUnreadCount((c) => c + 1);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          window.Notification.permission === 'granted' &&
          document.visibilityState === 'hidden'
        ) {
          const nativeNotif = new window.Notification(payload.title, {
            body: payload.body ?? undefined,
            icon: '/images/logo-teranga.jpeg',
          });
          nativeNotif.onclick = () => {
            window.focus();
            if (payload.linkUrl) router.push(payload.linkUrl);
          };
        }
      } catch {
        loadNotifications();
      }
    });

    return () => {
      eventSource.close();
    };
  }, [loadNotifications, router]);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleToggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    if (next) {
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mark_all: true }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
        setUnreadCount(0);
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const handleClickNotification = async (notif: NotificationItem) => {
    setIsOpen(false);
    if (!notif.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: notif.id }),
      }).catch(() => {});
    }
    if (notif.link_url) {
      router.push(notif.link_url);
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await window.Notification.requestPermission();
    setBrowserPermission(perm);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className="relative p-2 text-stone-700 hover:text-stone-900 rounded-full hover:bg-stone-200/50 transition-colors cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E75A24] text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#F8F5EE]">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 max-h-[75dvh] flex flex-col bg-white rounded-2xl border border-[#EAE3D6] shadow-xl overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 bg-[#FAF7F2] border-b border-stone-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-stone-900">Notifications</h3>
              {unreadCount > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FCEEE7] text-[#C85A2B]">
                  {unreadCount} non {unreadCount > 1 ? 'lues' : 'lue'}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3833] hover:text-[#E75A24] transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tout lire</span>
              </button>
            )}
          </div>

          {/* Free Browser/PWA Push Alerts Opt-in */}
          {browserPermission === 'default' && (
            <div className="px-4 py-2.5 bg-[#EAF7EE]/70 border-b border-emerald-200/60 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] text-emerald-900 font-medium">
                <BellRing className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Activer les alertes gratuites sur cet appareil ?</span>
              </div>
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className="px-2.5 py-1 rounded-lg bg-[#0F3833] text-white text-[11px] font-bold hover:bg-[#184540] transition-colors shrink-0 cursor-pointer"
              >
                Activer
              </button>
            </div>
          )}

          {/* List */}
          <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
            {isLoading && items.length === 0 ? (
              <div className="p-8 flex items-center justify-center gap-2 text-xs text-stone-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
                <span>Chargement...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center text-xs text-stone-500 space-y-2">
                <Bell className="w-7 h-7 text-stone-300 mx-auto" />
                <p>Aucune notification pour le moment.</p>
              </div>
            ) : (
              items.map((notif) => {
                const { icon: Icon, bg, color } = getNotifVisual(notif.type);
                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleClickNotification(notif)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#FAF7F2] transition-colors cursor-pointer ${
                      notif.is_read ? 'bg-white' : 'bg-[#FFF9F6]'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl ${bg} ${color} flex items-center justify-center shrink-0 mt-0.5`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            notif.is_read
                              ? 'font-semibold text-stone-700'
                              : 'font-bold text-stone-900'
                          }`}
                        >
                          {notif.title}
                        </p>
                        {!notif.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#E75A24] shrink-0 mt-1" />
                        )}
                      </div>
                      {notif.body && (
                        <p className="text-[11px] text-stone-500 line-clamp-2 mt-0.5">
                          {notif.body}
                        </p>
                      )}
                      <span className="text-[10px] text-stone-400 font-medium mt-1 block">
                        {formatRelativeTime(notif.created_at)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
