import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Download,
  Info,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  normalizeWeekStartDay,
  type AppSettings,
  type WeekStartDay,
} from '../hooks/useAppSettings';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import type { usePWAInstall } from '../hooks/usePWAInstall';
import { clearNotificationHistory } from '../hooks/useNotifications';
import { getTodayKey, getWeekRangeLabel } from '../utils/date';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  workouts: WorkoutItem[];
  logs: WorkoutLog[];
  isOnline: boolean;
  pwaInstall: ReturnType<typeof usePWAInstall>;
  onClearHistory: () => Promise<void>;
  onResetAllData: () => Promise<void>;
  onImportBackup: (workouts: WorkoutItem[], logs: WorkoutLog[]) => Promise<void>;
  onSendTestNotification: () => Promise<'sent' | 'offline' | 'denied'>;
}

const APP_VERSION = '1.0.0';

const WEEK_DAY_OPTIONS: { id: WeekStartDay; short: string; full: string }[] = [
  { id: 0, short: 'Sun', full: 'Sunday' },
  { id: 1, short: 'Mon', full: 'Monday' },
  { id: 2, short: 'Tue', full: 'Tuesday' },
  { id: 3, short: 'Wed', full: 'Wednesday' },
  { id: 4, short: 'Thu', full: 'Thursday' },
  { id: 5, short: 'Fri', full: 'Friday' },
  { id: 6, short: 'Sat', full: 'Saturday' },
];

function isValidWorkoutItem(item: unknown): item is WorkoutItem {
  if (!item || typeof item !== 'object') return false;
  const w = item as Record<string, unknown>;
  return (
    typeof w.id === 'string' &&
    typeof w.name === 'string' &&
    (w.category === 'count' || w.category === 'timer' || w.category === 'check') &&
    typeof w.createdAt === 'number' &&
    typeof w.sortOrder === 'number'
  );
}

function isValidWorkoutLog(item: unknown): item is WorkoutLog {
  if (!item || typeof item !== 'object') return false;
  const l = item as Record<string, unknown>;
  return (
    typeof l.id === 'string' &&
    typeof l.date === 'string' &&
    typeof l.workoutId === 'string' &&
    typeof l.completed === 'boolean' &&
    typeof l.updatedAt === 'number'
  );
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function buildDailyReminderIcs(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const stamp = `${y}${m}${d}T000000Z`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MonoRep//Workout Reminders//EN',
    'BEGIN:VEVENT',
    `UID:monorep-morning-${stamp}@monorep`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${y}${m}${d}T090000`,
    'RRULE:FREQ=DAILY',
    "SUMMARY:MonoRep - Don't forget your workout today.",
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    "DESCRIPTION:Don't forget your workout today.",
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:monorep-night-${stamp}@monorep`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${y}${m}${d}T210000`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:MonoRep - Closer to workouts',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Closer to workouts',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  workouts,
  logs,
  isOnline,
  pwaInstall,
  onClearHistory,
  onResetAllData,
  onImportBackup,
  onSendTestNotification,
}) => {
  const { isInstallable, isInstalled, install } = pwaInstall;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'history' | 'all' | null>(null);
  const [dataFeedback, setDataFeedback] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [installHint, setInstallHint] = useState<string | null>(null);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  useEffect(() => {
    if (!isOpen) return;
    setBackupFeedback(null);
    setConfirmAction(null);
    setDataFeedback(null);
    setNotifFeedback(null);
    setInstallHint(null);
    setPermissionState(
      typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
    );
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExportBackup = () => {
    const today = getTodayKey();
    const payload = {
      app: 'MonoRep',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings,
      workouts,
      logs,
    };
    downloadTextFile(
      `monorep-backup-${today}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setBackupFeedback(`Exported ${workouts.length} workouts and ${logs.length} logs.`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        workouts?: unknown;
        logs?: unknown;
        settings?: Partial<AppSettings>;
      };

      if (!Array.isArray(parsed.workouts) || !Array.isArray(parsed.logs)) {
        setBackupFeedback('Invalid backup file format.');
        return;
      }

      const validWorkouts = parsed.workouts.filter(isValidWorkoutItem);
      const validLogs = parsed.logs.filter(isValidWorkoutLog);

      if (
        validWorkouts.length !== parsed.workouts.length ||
        validLogs.length !== parsed.logs.length
      ) {
        setBackupFeedback('Backup file contains invalid entries.');
        return;
      }

      await onImportBackup(validWorkouts, validLogs);
      if (parsed.settings && typeof parsed.settings === 'object') {
        const patch: Partial<AppSettings> = {};
        if (parsed.settings.weekStartDay !== undefined) {
          patch.weekStartDay = normalizeWeekStartDay(parsed.settings.weekStartDay);
        }
        if (typeof parsed.settings.reduceMotion === 'boolean') {
          patch.reduceMotion = parsed.settings.reduceMotion;
        }
        if (typeof parsed.settings.hapticsEnabled === 'boolean') {
          patch.hapticsEnabled = parsed.settings.hapticsEnabled;
        }
        if (Object.keys(patch).length > 0) {
          onUpdateSettings(patch);
        }
      }
      setBackupFeedback(
        `Restored ${validWorkouts.length} workouts and ${validLogs.length} logs.`
      );
    } catch {
      setBackupFeedback('Could not read the selected JSON backup file.');
    }
  };

  const handleToggleNotifications = async () => {
    setNotifFeedback(null);
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      return;
    }

    if (typeof Notification === 'undefined') {
      setPermissionState('unsupported');
      setNotifFeedback('Browser notifications are not supported on this device.');
      return;
    }

    let currentPermission = Notification.permission;
    if (currentPermission === 'default') {
      try {
        currentPermission = await Notification.requestPermission();
      } catch {
        currentPermission = 'denied';
      }
    }
    setPermissionState(currentPermission);

    if (currentPermission === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      setNotifFeedback('Notifications enabled. Reminders fire when internet is available.');
    } else {
      onUpdateSettings({ notificationsEnabled: false });
      setNotifFeedback('Permission blocked. Allow notifications in Chrome site settings.');
    }
  };

  const handleTestNotification = async () => {
    const result = await onSendTestNotification();
    if (result === 'sent') {
      setNotifFeedback('Test notification sent.');
    } else if (result === 'offline') {
      setNotifFeedback('You are offline. Notifications are sent when internet is available.');
    } else {
      setNotifFeedback('Enable notification permission first.');
    }
  };

  const handleConfirmClearHistory = async () => {
    await onClearHistory();
    clearNotificationHistory();
    setConfirmAction(null);
    setDataFeedback('Completion history cleared.');
  };

  const handleConfirmResetAll = async () => {
    await onResetAllData();
    clearNotificationHistory();
    setConfirmAction(null);
    setDataFeedback('All workouts and logs removed.');
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setInstallHint('Open Chrome menu (top right) and tap Install app or Add to Home screen.');
  };

  const hapticsSupported =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-white md:items-center md:justify-center md:bg-black/50 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full flex-col bg-white md:h-auto md:max-h-[88dvh] md:max-w-2xl md:rounded-2xl md:border md:border-neutral-200">
        {/* Sticky Modal Header */}
        <div className="shrink-0 select-none border-b border-neutral-200 bg-white pt-safe md:rounded-t-2xl md:pt-0">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
            <h2
              id="settings-modal-title"
              className="font-display text-[20px] font-bold tracking-tight text-[#0A0A0A]"
            >
              Settings
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="-mr-2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Sections Body */}
        <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 py-5 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:px-6">
          <div className="space-y-6">
            {/* 1. Backup & Restore */}
            <section aria-labelledby="settings-backup-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Download className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                <h3
                  id="settings-backup-title"
                  className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                >
                  1. Backup & Restore
                </h3>
              </div>
              <p className="mt-1.5 text-[13px] font-normal text-neutral-600">
                Save your workouts and completion logs to a JSON file or restore from a previous backup.
              </p>

              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0A0A0A] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
                >
                  <Upload className="h-4 w-4" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
              </div>

              {backupFeedback && (
                <p className="mt-3 text-[12px] font-medium text-[#0A0A0A]">{backupFeedback}</p>
              )}
            </section>

            {/* 2. Data Management */}
            <section aria-labelledby="settings-data-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Trash2 className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                <h3
                  id="settings-data-title"
                  className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                >
                  2. Data Management
                </h3>
              </div>
              <p className="mt-1.5 text-[13px] font-normal text-neutral-600">
                Clear your past completion logs while keeping exercises, or wipe everything stored locally.
              </p>

              <div className="mt-4 space-y-3">
                {confirmAction === 'history' ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0A0A0A] bg-[#FAFAFA] p-3">
                    <span className="text-[13px] font-medium text-[#0A0A0A]">
                      Clear all {logs.length} completion logs?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleConfirmClearHistory()}
                        className="min-h-[40px] rounded-lg bg-[#0A0A0A] px-3.5 text-[13px] font-semibold text-white hover:bg-neutral-800 whitespace-nowrap"
                      >
                        Confirm clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-[#0A0A0A] hover:bg-neutral-100 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : confirmAction === 'all' ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0A0A0A] bg-[#FAFAFA] p-3">
                    <span className="text-[13px] font-medium text-[#0A0A0A]">
                      Delete all workouts and history permanently?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleConfirmResetAll()}
                        className="min-h-[40px] rounded-lg bg-[#0A0A0A] px-3.5 text-[13px] font-semibold text-white hover:bg-neutral-800 whitespace-nowrap"
                      >
                        Confirm reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="min-h-[40px] rounded-lg border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-[#0A0A0A] hover:bg-neutral-100 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDataFeedback(null);
                        setConfirmAction('history');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Clear history</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDataFeedback(null);
                        setConfirmAction('all');
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#0A0A0A] bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white whitespace-nowrap"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Reset all data</span>
                    </button>
                  </div>
                )}

                {dataFeedback && (
                  <p className="text-[12px] font-medium text-[#0A0A0A]">{dataFeedback}</p>
                )}
              </div>
            </section>

            {/* 3. Week Start Day */}
            <section aria-labelledby="settings-week-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                <h3
                  id="settings-week-title"
                  className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                >
                  3. Week Start Day
                </h3>
              </div>
              <p className="mt-1.5 text-[13px] font-normal text-neutral-600">
                Choose the first day of the week across Today, Calendar, Charts, and Streak.
              </p>

              <div className="mt-4 grid grid-cols-7 gap-1 rounded-xl border border-neutral-200 bg-[#FAFAFA] p-1 select-none">
                {WEEK_DAY_OPTIONS.map((option) => {
                  const active = settings.weekStartDay === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onUpdateSettings({ weekStartDay: option.id })}
                      aria-label={option.full}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-lg px-1 text-[12px] font-semibold transition-colors whitespace-nowrap sm:text-[13px] ${
                        active ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {option.short}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2.5 text-[12px] font-medium text-neutral-600">
                Active week: {getWeekRangeLabel(settings.weekStartDay)}
              </p>
            </section>

            {/* 4. Notifications */}
            <section aria-labelledby="settings-notifications-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                    <h3
                      id="settings-notifications-title"
                      className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                    >
                      4. Notifications
                    </h3>
                  </div>
                  <p className="mt-1.5 text-[13px] font-normal text-neutral-600">
                    Reminders trigger when an internet connection is available.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.notificationsEnabled && permissionState === 'granted'}
                  onClick={() => void handleToggleNotifications()}
                  className={`min-h-[44px] shrink-0 rounded-lg px-4 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    settings.notificationsEnabled && permissionState === 'granted'
                      ? 'bg-[#0A0A0A] text-white'
                      : 'border border-neutral-300 bg-white text-[#0A0A0A] hover:bg-neutral-100'
                  }`}
                >
                  {settings.notificationsEnabled && permissionState === 'granted' ? 'On' : 'Off'}
                </button>
              </div>

              <ul className="mt-4 space-y-2 border-t border-neutral-200 pt-4 text-[13px] text-neutral-700">
                <li>
                  <span className="font-semibold text-[#0A0A0A]">Start of day (9:00 AM):</span>{' '}
                  &ldquo;Don&apos;t forget your workout today.&rdquo;
                </li>
                <li>
                  <span className="font-semibold text-[#0A0A0A]">Streak frozen once:</span>{' '}
                  &ldquo;Wanna lose it all,lose it.&rdquo;
                </li>
                <li>
                  <span className="font-semibold text-[#0A0A0A]">Night (9:00 PM):</span>{' '}
                  &ldquo;Closer to workouts&rdquo;
                </li>
              </ul>

              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleTestNotification()}
                  className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
                >
                  Send test notification
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile(
                      'monorep-daily-reminders.ics',
                      buildDailyReminderIcs(),
                      'text/calendar'
                    );
                    setNotifFeedback('Calendar reminder file downloaded for 9:00 AM and 9:00 PM.');
                  }}
                  className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
                >
                  Download .ics alarm
                </button>
              </div>

              <p className="mt-3 text-[12px] font-medium text-neutral-500">
                Permission: {permissionState} · Connection: {isOnline ? 'Online' : 'Offline'}
              </p>
              {notifFeedback && (
                <p className="mt-1.5 text-[12px] font-medium text-[#0A0A0A]">{notifFeedback}</p>
              )}
            </section>

            {/* 5. Animations & Haptics */}
            <section aria-labelledby="settings-motion-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Sliders className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                <h3
                  id="settings-motion-title"
                  className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                >
                  5. Animations & Haptics
                </h3>
              </div>

              <div className="mt-4 divide-y divide-neutral-200">
                <div className="flex items-center justify-between gap-4 pb-3.5">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-[#0A0A0A]">Reduce animations</div>
                    <p className="text-[12px] font-normal text-neutral-600">
                      Minimize launch splash and interface transitions.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.reduceMotion}
                    onClick={() => onUpdateSettings({ reduceMotion: !settings.reduceMotion })}
                    className={`min-h-[44px] shrink-0 rounded-lg px-4 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      settings.reduceMotion
                        ? 'bg-[#0A0A0A] text-white'
                        : 'border border-neutral-300 bg-white text-[#0A0A0A] hover:bg-neutral-100'
                    }`}
                  >
                    {settings.reduceMotion ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 pt-3.5">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-[#0A0A0A]">Touch haptics</div>
                    <p className="text-[12px] font-normal text-neutral-600">
                      {hapticsSupported
                        ? 'Subtle vibration when completing a workout.'
                        : 'Vibration feedback when supported by your device.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.hapticsEnabled}
                    onClick={() => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })}
                    className={`min-h-[44px] shrink-0 rounded-lg px-4 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      settings.hapticsEnabled
                        ? 'bg-[#0A0A0A] text-white'
                        : 'border border-neutral-300 bg-white text-[#0A0A0A] hover:bg-neutral-100'
                    }`}
                  >
                    {settings.hapticsEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            </section>

            {/* 6. App Info & Install Status */}
            <section aria-labelledby="settings-info-title" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
              <div className="flex items-center gap-2.5">
                <Info className="h-4 w-4 shrink-0 text-[#0A0A0A]" />
                <h3
                  id="settings-info-title"
                  className="font-display text-[17px] font-semibold text-[#0A0A0A]"
                >
                  6. App Info & Install Status
                </h3>
              </div>

              <dl className="mt-4 space-y-2 text-[13px]">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-600">Application</dt>
                  <dd className="font-semibold text-[#0A0A0A]">MonoRep · v{APP_VERSION}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-600">Install status</dt>
                  <dd className="font-semibold text-[#0A0A0A]">
                    {isInstalled ? 'Installed as app' : 'Running in browser'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-600">Network status</dt>
                  <dd className="font-semibold text-[#0A0A0A]">
                    {isOnline ? 'Online' : 'Offline (local cache active)'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-neutral-600">Saved records</dt>
                  <dd className="font-semibold text-[#0A0A0A] tabular-nums">
                    {workouts.length} workouts · {logs.length} logs
                  </dd>
                </div>
              </dl>

              {!isInstalled && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => void handleInstallClick()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0A0A0A] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" />
                    <span>Install App</span>
                  </button>
                  {installHint && (
                    <p className="mt-2 text-[12px] font-medium text-neutral-600">{installHint}</p>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
