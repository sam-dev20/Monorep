import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, Dumbbell, Flame } from 'lucide-react';
import type { ActiveTab, WorkoutCategory, WorkoutItem } from './types/workout';
import { useTodayKey } from './hooks/useTodayKey';
import { useWorkoutStore } from './hooks/useWorkoutStore';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { StreakView } from './components/StreakView';
import { WorkoutsView } from './components/WorkoutsView';
import { WorkoutFormModal } from './components/WorkoutFormModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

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
  } = useWorkoutStore();

  const todayKey = useTodayKey();
  const prevTodayRef = useRef(todayKey);

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutItem | null>(null);

  useEffect(() => {
    const prevToday = prevTodayRef.current;
    if (prevToday !== todayKey) {
      prevTodayRef.current = todayKey;
      setSelectedDate((current) => (current === prevToday ? todayKey : current));
    }
  }, [todayKey]);

  const handleOpenAdd = () => {
    setEditingWorkout(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (workout: WorkoutItem) => {
    setEditingWorkout(workout);
    setIsModalOpen(true);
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

  return (
    <div className="min-h-dvh bg-white text-[#0A0A0A] md:flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:justify-between md:border-r md:border-neutral-200 md:bg-white md:p-5 md:sticky md:top-0 md:h-dvh">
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
                  onClick={() => setActiveTab(item.id)}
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

        <div className="space-y-3 pt-4">
          <PWAInstallButton />
        </div>
      </aside>

      {/* Mobile Top App Bar (compact 56px liquid glass) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-black/[0.08] bg-white/70 px-4 backdrop-blur-2xl backdrop-saturate-150 shadow-[inset_0_-1px_0_rgba(255,255,255,0.65),0_4px_24px_rgba(0,0,0,0.05)] md:hidden">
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

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="min-w-0 flex-1 pb-24 md:pb-12">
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
                  onSelectDate={setSelectedDate}
                  onOpenAddWorkout={handleOpenAdd}
                  onToggleCheck={(date, id) => void toggleCheckForDate(date, id)}
                />
              )}

              {activeTab === 'calendar' && (
                <CalendarView
                  workouts={workouts}
                  activeWorkouts={activeWorkouts}
                  logs={logs}
                  todayKey={todayKey}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  onToggleCheck={(date, id) => void toggleCheckForDate(date, id)}
                />
              )}

              {activeTab === 'streak' && (
                <StreakView
                  workouts={workouts}
                  activeWorkouts={activeWorkouts}
                  logs={logs}
                  todayKey={todayKey}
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

      {/* Mobile Fixed Bottom Tab Bar (64px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white pb-safe md:hidden"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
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
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveWorkout}
      />

      <OfflineIndicator />
    </div>
  );
}
