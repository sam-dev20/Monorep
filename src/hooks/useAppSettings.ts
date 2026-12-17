import { useCallback, useEffect, useState } from 'react';

export type WeekStartDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface AppSettings {
  weekStartDay: WeekStartDay;
  notificationsEnabled: boolean;
  reduceMotion: boolean;
  hapticsEnabled: boolean;
}

const SETTINGS_STORAGE_KEY = 'monorep:settings:v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  weekStartDay: 1,
  notificationsEnabled: false,
  reduceMotion: false,
  hapticsEnabled: true,
};

export function normalizeWeekStartDay(value: unknown): WeekStartDay {
  if (value === 'sunday' || value === 0) return 0;
  if (value === 'monday' || value === 1) return 1;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6) {
    return value as WeekStartDay;
  }
  return 1;
}

export function readStoredSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      weekStartDay: normalizeWeekStartDay(parsed.weekStartDay),
      notificationsEnabled: Boolean(parsed.notificationsEnabled),
      reduceMotion: Boolean(parsed.reduceMotion),
      hapticsEnabled: parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : true,
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => readStoredSettings());

  useEffect(() => {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota issues
    }
  }, [settings]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion);
  }, [settings.reduceMotion]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...patch,
      weekStartDay:
        patch.weekStartDay !== undefined
          ? normalizeWeekStartDay(patch.weekStartDay)
          : prev.weekStartDay,
    }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_APP_SETTINGS);
  }, []);

  return {
    settings,
    updateSettings,
    resetSettings,
  };
}
