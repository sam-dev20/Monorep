import React, { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CalendarDays, CheckCircle2, Dumbbell, Flame, Settings } from 'lucide-react';
import type { ActiveTab, WorkoutCategory, WorkoutItem } from './types/workout';
import { useTodayKey } from './hooks/useTodayKey';
import { useWorkoutStore } from './hooks/useWorkoutStore';
import { useAppSettings } from './hooks/useAppSettings';
import { useNotifications } from './hooks/useNotifications';
import { usePWAInstall } from './hooks/usePWAInstall';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { StreakView } from './components/StreakView';
import { WorkoutsView } from './components/WorkoutsView';
import { WorkoutFormModal } from './components/WorkoutFormModal';
import { SettingsModal } from './components/SettingsModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OpeningSplash } from './components/OpeningSplash';

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'streak', label: 'Streak', icon: Flame },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
];

export default function App() {
  const {
    workouts,
    activeWorkouts,
    logs,
    isLoading,
    error,
    addWorkout,
    updateWorkout,
    removeWorkout,
    toggleCheckForDate,
    clearHistory,
    resetAllData,
    importBackupData,
  } = useWorkoutStore();

  const { settings, updateSettings } = useAppSettings();
  const pwaInstall = usePWAInstall();
  const todayKey = useTodayKey();
  const prevTodayRef = useRef(todayKey);

  const { isOnline, sendTestNotification } = useNotifications({
    enabled: settings.notificationsEnabled,
    isLoading,
    workouts,
    activeWorkouts,
    logs,
    todayKey,
    weekStartDay: settings.weekStartDay,
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutItem | null>(null);
  const [closeChartSignal, setCloseChartSignal] = useState(0);

  const mainRef = useRef<HTMLElement | null>(null);
  const activeTabRef = useRef(activeTab);
  const isModalOpenRef = useRef(isModalOpen);
  const isSettingsOpenRef = useRef(isSettingsOpen);
  const isChartExpandedRef = useRef(false);
  const tabPushedRef = useRef(false);
  const modalPushedRef = useRef(false);
  const settingsPushedRef = useRef(false);
  const chartPushedRef = useRef(false);
  const ignoreNextPopCountRef = useRef(0);
  const didMountTabRef = useRef(false);

  activeTabRef.current = activeTab;
  isModalOpenRef.current = isModalOpen;
  isSettingsOpenRef.current = isSettingsOpen;

  useEffect(() => {
    const prevToday = prevTodayRef.current;
    if (prevToday !== todayKey) {
      prevTodayRef.current = todayKey;
      setSelectedDate((current) => (current === prevToday ? todayKey : current));
    }
  }, [todayKey]);

  useEffect(() => {
    if (!didMountTabRef.current) {
      didMountTabRef.current = true;
      return;
    }
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  useEffect(() => {
    const handlePopState = () => {
      if (ignoreNextPopCountRef.current > 0) {
        ignoreNextPopCountRef.current -= 1;
        return;
      }

      if (isSettingsOpenRef.current) {
        settingsPushedRef.current = false;
        isSettingsOpenRef.current = false;
        setIsSettingsOpen(false);
        return;
      }

      if (isChartExpandedRef.current) {
        chartPushedRef.current = false;
        isChartExpandedRef.current = false;
        setCloseChartSignal((s) => s + 1);
        return;
      }

      if (isModalOpenRef.current) {
        modalPushedRef.current = false;
        isModalOpenRef.current = false;
        setIsModalOpen(false);
        return;
      }

      if (activeTabRef.current !== 'today') {
        tabPushedRef.current = false;
        activeTabRef.current = 'today';
        setActiveTab('today');
        return;
      }

      tabPushedRef.current = false;
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectTab = (nextTab: ActiveTab) => {
    if (nextTab === activeTab) {
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextTab === 'today') {
      setActiveTab('today');
      if (tabPushedRef.current) {
        tabPushedRef.current = false;
        ignoreNextPopCountRef.current += 1;
        window.history.back();
      }
      return;
    }

    setActiveTab(nextTab);
    if (!tabPushedRef.current) {
      tabPushedRef.current = true;
      window.history.pushState({ monoRepTab: nextTab }, '');
    } else {
      window.history.replaceState({ monoRepTab: nextTab }, '');
    }
  };

  const handleOpenSettings = () => {
    if (!settingsPushedRef.current) {
      settingsPushedRef.current = true;
      window.history.pushState({ monoRepSettings: true }, '');
    }
    setIsSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    setIsSettingsOpen(false);
    if (settingsPushedRef.current) {
      settingsPushedRef.current = false;
      ignoreNextPopCountRef.current += 1;
      window.history.back();
    }
  };

  const handleChartExpandedChange = (expanded: boolean) => {
    isChartExpandedRef.current = expanded;
    if (expanded) {
      if (!chartPushedRef.current) {
        chartPushedRef.current = true;
        window.history.pushState({ monoRepChart: true }, '');
      }
    } else if (chartPushedRef.current) {
      chartPushedRef.current = false;
      ignoreNextPopCountRef.current += 1;
      window.history.back();
    }
  };

  const handleOpenAdd = () => {
    setEditingWorkout(null);
    if (!modalPushedRef.current) {
      modalPushedRef.current = true;
      window.history.pushState({ monoRepModal: true }, '');
    }
    setIsModalOpen(true);
  };

  const handleOpenEdit = (workout: WorkoutItem) => {
    setEditingWorkout(workout);
    if (!modalPushedRef.current) {
      modalPushedRef.current = true;
      window.history.pushState({ monoRepModal: true }, '');
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    if (modalPushedRef.current) {
      modalPushedRef.current = false;
      ignoreNextPopCountRef.current += 1;
      window.history.back();
    }
  };

  const handleSaveWorkout = (data: {
    name: string;
    category: WorkoutCategory;
    target?: number;
    unitLabel?: string;
  }) => {
    if (editingWorkout) {
      void updateWorkout(editingWorkout.id, data);
    } else {
      void addWorkout(data);
    }
  };

  const handleToggleCheck = (date: string, workoutId: string) => {
    if (
      settings.hapticsEnabled &&
      date === todayKey &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(12);
    }
    void toggleCheckForDate(date, workoutId);
  };

  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? 'always' : 'user'}>
      <div className="flex h-dvh flex-col overflow-hidden bg-white text-[#0A0A0A] md:flex-row">
        <OpeningSplash />

        {/* Desktop Left Sidebar */}
        <aside className="hidden select-none md:flex md:h-full md:w-60 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-neutral-200 md:bg-white md:p-5">
          <div>
            <div className="flex items-center gap-2.5 px-2 py-1">
              <img
                src={`${import.meta.env.BASE_URL}icon.svg`}
                alt="MonoRep logo"
                className="h-7 w-7 rounded-md"
              />
              <span className="font-display text-[18px] font-bold tracking-tight text-[#0A0A0A] whitespace-nowrap">
                MonoRep
              </span>
            </div>

            <nav aria-label="Primary navigation" className="mt-8 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left transition-colors ${
                      active
                        ? 'bg-[#0A0A0A] text-white'
                        : 'text-neutral-700 hover:bg-neutral-100 hover:text-[#0A0A0A]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 1.85} />
                    <span className="text-[12px] font-medium whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 pt-4">
            <button
              type="button"
              onClick={handleOpenSettings}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border border-neutral-200 bg-white px-3 text-left text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
            >
              <Settings className="h-4 w-4 shrink-0" strokeWidth={1.85} />
              <span className="text-[12px] font-medium whitespace-nowrap">Settings</span>
            </button>
            <PWAInstallButton pwaInstall={pwaInstall} />
          </div>
        </aside>

        {/* Mobile Top App Bar (non-scrolling flex child so MonoRep stays completely locked in place) */}
        <header className="z-30 shrink-0 select-none border-b border-black/[0.08] bg-white/80 pt-safe backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_-1px_0_rgba(255,255,255,0.65),0_4px_24px_rgba(0,0,0,0.05)] md:hidden">
          <div className="flex h-14 items-center justify-between gap-4 px-4">
            <div className="flex items-center gap-2 shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}icon.svg`}
                alt="MonoRep logo"
                className="h-6 w-6 rounded-md"
              />
              <span className="font-display text-[18px] font-bold tracking-tight text-[#0A0A0A] whitespace-nowrap">
                MonoRep
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton compact pwaInstall={pwaInstall} />
              <button
                type="button"
                onClick={handleOpenSettings}
                aria-label="Open settings"
                className="-mr-1.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#0A0A0A] transition-colors hover:bg-black/[0.05]"
              >
                <Settings className="h-5 w-5" strokeWidth={1.9} />
              </button>
            </div>
          </div>
        </header>

        {/* Main Scrollable Workspace */}
        <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
          <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 md:px-10 md:py-9">
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-[#0A0A0A] bg-[#FAFAFA] px-4 py-3 text-[13px] font-medium text-[#0A0A0A]"
              >
                {error}
              </div>
            )}

            {isLoading ? (
              <div className="space-y-4 py-8" aria-busy="true" aria-label="Loading workouts">
                <div className="h-8 w-40 rounded-lg bg-neutral-100" />
                <div className="h-16 w-full rounded-2xl bg-neutral-100" />
                <div className="h-28 w-full rounded-2xl bg-neutral-100" />
              </div>
            ) : (
              <>
                {activeTab === 'today' && (
                  <TodayView
                    workouts={workouts}
                    activeWorkouts={activeWorkouts}
                    logs={logs}
                    todayKey={todayKey}
                    selectedDate={selectedDate}
                    weekStartDay={settings.weekStartDay}
                    onSelectDate={setSelectedDate}
                    onOpenAddWorkout={handleOpenAdd}
                    onToggleCheck={handleToggleCheck}
                  />
                )}

                {activeTab === 'calendar' && (
                  <CalendarView
                    workouts={workouts}
                    activeWorkouts={activeWorkouts}
                    logs={logs}
                    todayKey={todayKey}
                    selectedDate={selectedDate}
                    weekStartDay={settings.weekStartDay}
                    onSelectDate={setSelectedDate}
                    onToggleCheck={handleToggleCheck}
                    onOpenExpandedChart={handleChartExpandedChange}
                    closeExpandedSignal={closeChartSignal}
                  />
                )}

                {activeTab === 'streak' && (
                  <StreakView
                    workouts={workouts}
                    activeWorkouts={activeWorkouts}
                    logs={logs}
                    todayKey={todayKey}
                    weekStartDay={settings.weekStartDay}
                  />
                )}

                {activeTab === 'workouts' && (
                  <WorkoutsView
                    workouts={activeWorkouts}
                    logs={logs}
                    onEdit={handleOpenEdit}
                    onDelete={(id) => void removeWorkout(id)}
                  />
                )}
              </>
            )}
          </div>
        </main>

        {/* Mobile Bottom Tab Bar (non-scrolling flex child, 64px + safe area) */}
        <nav
          aria-label="Mobile navigation"
          className="z-30 shrink-0 select-none border-t border-neutral-200 bg-white pb-safe md:hidden"
        >
          <div className="grid h-16 grid-cols-4 items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
                    active ? 'text-[#0A0A0A]' : 'text-neutral-500 hover:text-[#0A0A0A]'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.75} />
                  <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <WorkoutFormModal
          isOpen={isModalOpen}
          editingWorkout={editingWorkout}
          onClose={handleCloseModal}
          onSave={handleSaveWorkout}
        />

        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={handleCloseSettings}
          settings={settings}
          onUpdateSettings={updateSettings}
          workouts={workouts}
          logs={logs}
          isOnline={isOnline}
          pwaInstall={pwaInstall}
          onClearHistory={clearHistory}
          onResetAllData={resetAllData}
          onImportBackup={importBackupData}
          onSendTestNotification={sendTestNotification}
        />

        <OfflineIndicator />
      </div>
    </MotionConfig>
  );
}
