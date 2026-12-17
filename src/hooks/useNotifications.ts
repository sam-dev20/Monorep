import { useCallback, useEffect, useMemo } from 'react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import type { WeekStartDay } from './useAppSettings';
import { useOnlineStatus } from './useOnlineStatus';
import { addDays } from '../utils/date';
import { calculateStreakStats } from '../utils/streak';

const NOTIF_LOG_KEY = 'monorep:notif-sent:v1';

interface SentNotificationLog {
  morningDate?: string;
  nightDate?: string;
  freezeKey?: string;
}

function readSentLog(): SentNotificationLog {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(NOTIF_LOG_KEY);
    return raw ? (JSON.parse(raw) as SentNotificationLog) : {};
  } catch {
    return {};
  }
}

function writeSentLog(log: SentNotificationLog) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(log));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearNotificationHistory() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(NOTIF_LOG_KEY);
  } catch {
    // Ignore
  }
}

async function dispatchDeviceNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;

  const icon = `${import.meta.env.BASE_URL}pwa-192x192.png`;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
      ]);
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          tag,
          icon,
          badge: icon,
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(title, { body, tag, icon });
    return true;
  } catch {
    return false;
  }
}

export function useNotifications(params: {
  enabled: boolean;
  isLoading: boolean;
  workouts: WorkoutItem[];
  activeWorkouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  weekStartDay: WeekStartDay;
}) {
  const { enabled, isLoading, workouts, activeWorkouts, logs, todayKey, weekStartDay } = params;
  const isOnline = useOnlineStatus();

  const stats = useMemo(
    () => calculateStreakStats(workouts, logs, todayKey, weekStartDay),
    [workouts, logs, todayKey, weekStartDay]
  );

  const evaluateNotifications = useCallback(async () => {
    if (!enabled || isLoading || !isOnline) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const now = new Date();
    const hour = now.getHours();
    const sent = readSentLog();
    let changed = false;

    // 1. Start of day (9:00 AM - before 9:00 PM)
    if (
      hour >= 9 &&
      hour < 21 &&
      activeWorkouts.length > 0 &&
      !stats.todayCompleted &&
      sent.morningDate !== todayKey
    ) {
      const ok = await dispatchDeviceNotification(
        'MonoRep',
        "Don't forget your workout today.",
        `monorep-morning-${todayKey}`
      );
      if (ok) {
        sent.morningDate = todayKey;
        changed = true;
      }
    }

    // 2. When streak frozen one time
    const frozenDayKey = addDays(todayKey, -1);
    if (
      stats.isFrozen &&
      stats.freezesUsedThisWeek === 1 &&
      sent.freezeKey !== frozenDayKey
    ) {
      const ok = await dispatchDeviceNotification(
        'MonoRep',
        'Wanna lose it all,lose it.',
        `monorep-freeze-${frozenDayKey}`
      );
      if (ok) {
        sent.freezeKey = frozenDayKey;
        changed = true;
      }
    }

    // 3. Night (9:00 PM+)
    if (
      hour >= 21 &&
      activeWorkouts.length > 0 &&
      !stats.todayCompleted &&
      sent.nightDate !== todayKey
    ) {
      const ok = await dispatchDeviceNotification(
        'MonoRep',
        'Closer to workouts',
        `monorep-night-${todayKey}`
      );
      if (ok) {
        sent.nightDate = todayKey;
        changed = true;
      }
    }

    if (changed) {
      writeSentLog(sent);
    }
  }, [enabled, isLoading, isOnline, activeWorkouts.length, stats, todayKey]);

  useEffect(() => {
    void evaluateNotifications();
  }, [evaluateNotifications]);

  useEffect(() => {
    if (!enabled || !isOnline) return;

    const interval = window.setInterval(() => {
      void evaluateNotifications();
    }, 30_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void evaluateNotifications();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    // Schedule exact checks for next 9:00 AM / 9:00 PM boundary while open
    const now = new Date();
    const targets: number[] = [];
    for (const targetHour of [9, 21]) {
      const candidate = new Date(now);
      candidate.setHours(targetHour, 0, 1, 0);
      if (candidate.getTime() <= now.getTime()) {
        candidate.setDate(candidate.getDate() + 1);
      }
      targets.push(candidate.getTime() - now.getTime());
    }
    const timers = targets.map((ms) =>
      window.setTimeout(() => {
        void evaluateNotifications();
      }, ms)
    );

    return () => {
      window.clearInterval(interval);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [enabled, isOnline, evaluateNotifications]);

  const sendTestNotification = useCallback(async (): Promise<'sent' | 'offline' | 'denied'> => {
    if (!isOnline) return 'offline';
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return 'denied';
    const ok = await dispatchDeviceNotification(
      'MonoRep',
      "Don't forget your workout today.",
      `monorep-test-${Date.now()}`
    );
    return ok ? 'sent' : 'denied';
  }, [isOnline]);

  return {
    isOnline,
    sendTestNotification,
  };
}
