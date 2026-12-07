import { useEffect, useState } from 'react';
import { getTodayKey } from '../utils/date';

export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());

  useEffect(() => {
    let timerId: number | undefined;

    const syncAndSchedule = () => {
      const current = getTodayKey();
      setTodayKey((prev) => (prev === current ? prev : current));

      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        150
      );
      const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
      window.clearTimeout(timerId);
      timerId = window.setTimeout(syncAndSchedule, msUntilMidnight);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncAndSchedule();
      }
    };

    syncAndSchedule();
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  return todayKey;
}
