import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import {
  addDays,
  formatDisplayDate,
  formatShortWeekday,
  getWeekStripDates,
  parseDateKey,
} from '../utils/date';
import { isLogActive, makeLogId } from '../hooks/useWorkoutStore';
import { getEffectiveCreatedDateMap } from '../utils/streak';
import { WorkoutCheckRow } from './WorkoutCheckRow';
import type { WeekStartDay } from '../hooks/useAppSettings';

interface TodayViewProps {
  workouts: WorkoutItem[];
  activeWorkouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  selectedDate: string;
  weekStartDay: WeekStartDay;
  onSelectDate: (dateKey: string) => void;
  onOpenAddWorkout: () => void;
  onToggleCheck: (date: string, workoutId: string) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  workouts,
  activeWorkouts,
  logs,
  todayKey,
  selectedDate,
  weekStartDay,
  onSelectDate,
  onOpenAddWorkout,
  onToggleCheck,
}) => {
  const [weekAnchor, setWeekAnchor] = useState<string>(selectedDate);

  const weekDates = useMemo(
    () => getWeekStripDates(weekAnchor, weekStartDay),
    [weekAnchor, weekStartDay]
  );

  const createdDateMap = useMemo(
    () => getEffectiveCreatedDateMap(workouts, logs),
    [workouts, logs]
  );

  const logsById = useMemo(() => {
    const map = new Map<string, WorkoutLog>();
    for (const log of logs) {
      map.set(log.id, log);
    }
    return map;
  }, [logs]);

  const workoutsForSelectedDate = useMemo(() => {
    if (selectedDate >= todayKey) {
      return activeWorkouts;
    }
    return workouts.filter((w) => {
      const createdDate = createdDateMap.get(w.id)!;
      if (createdDate > selectedDate) return false;
      if (w.archivedDate && selectedDate >= w.archivedDate) return false;
      return true;
    });
  }, [selectedDate, todayKey, activeWorkouts, workouts, createdDateMap]);

  const activeDaysSet = useMemo(() => {
    const workoutMap = new Map(workouts.map((w) => [w.id, w]));
    const set = new Set<string>();
    for (const log of logs) {
      const w = workoutMap.get(log.workoutId);
      if (!w || !isLogActive(w, log)) continue;
      if (log.date <= todayKey) {
        const createdDate = createdDateMap.get(w.id)!;
        if (createdDate > log.date) continue;
        if (w.archivedDate && log.date >= w.archivedDate) continue;
      }
      set.add(log.date);
    }
    return set;
  }, [logs, workouts, todayKey, createdDateMap]);

  const completedCount = useMemo(() => {
    let count = 0;
    for (const w of workoutsForSelectedDate) {
      const log = logsById.get(makeLogId(selectedDate, w.id));
      if (isLogActive(w, log)) {
        count += 1;
      }
    }
    return count;
  }, [workoutsForSelectedDate, logsById, selectedDate]);

  const handleJumpToday = () => {
    onSelectDate(todayKey);
    setWeekAnchor(todayKey);
  };

  const viewingToday = selectedDate === todayKey;
  const isFuture = selectedDate > todayKey;
  const progressPct =
    workoutsForSelectedDate.length > 0
      ? Math.round((completedCount / workoutsForSelectedDate.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium text-neutral-500 tabular-nums">
            {formatDisplayDate(selectedDate)}
            {!viewingToday && (isFuture ? ' · Future date' : ' · Read-only')}
          </p>
          <h1 className="mt-1 font-display text-[30px] font-bold leading-tight tracking-tight text-[#0A0A0A]">
            {viewingToday ? 'Today' : 'Daily Log'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {!viewingToday && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-3.5 text-[14px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
            >
              Back to today
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAddWorkout}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0A0A0A] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add workout</span>
          </button>
        </div>
      </div>

      {/* 7-Day Horizontal Date Scroller */}
      <section aria-label="Week selector" className="rounded-2xl border border-neutral-200 bg-white p-2.5 sm:p-3 select-none">
        <div className="flex items-center gap-0.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setWeekAnchor((d) => addDays(d, -7))}
            aria-label="Previous week"
            className="flex min-h-[44px] min-w-[30px] shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] sm:min-w-[36px]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="grid flex-1 grid-cols-7 gap-0.5 sm:gap-1">
            {weekDates.map((dateKey) => {
              const selected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;
              const hasActivity = activeDaysSet.has(dateKey);
              const dayNum = parseDateKey(dateKey).getDate();

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => onSelectDate(dateKey)}
                  aria-current={selected ? 'date' : undefined}
                  className={`flex min-h-[56px] min-w-0 flex-col items-center justify-center rounded-xl px-0.5 py-1.5 transition-colors sm:px-1 ${
                    selected
                      ? 'bg-[#0A0A0A] text-white'
                      : isToday
                        ? 'border border-neutral-400 bg-white text-[#0A0A0A] hover:bg-neutral-100'
                        : 'bg-white text-[#0A0A0A] hover:bg-neutral-100'
                  }`}
                >
                  <span
                    className={`text-[10px] font-medium leading-none sm:text-[11px] ${
                      selected ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {formatShortWeekday(dateKey)}
                  </span>
                  <span className="mt-1.5 text-[13px] font-semibold leading-none tabular-nums sm:text-[14px]">
                    {dayNum}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                      hasActivity ? (selected ? 'bg-white' : 'bg-[#0A0A0A]') : 'bg-transparent'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setWeekAnchor((d) => addDays(d, 7))}
            aria-label="Next week"
            className="flex min-h-[44px] min-w-[30px] shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] sm:min-w-[36px]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {workoutsForSelectedDate.length > 0 && (
        <section
          aria-label="Daily completion"
          className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5"
        >
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-[12px] font-medium text-neutral-500">Logged</div>
              <div className="mt-1.5 font-display text-[36px] font-bold leading-none text-[#0A0A0A] tabular-nums sm:text-[40px]">
                {completedCount}
                <span className="text-[18px] font-semibold text-neutral-400">
                  /{workoutsForSelectedDate.length}
                </span>
              </div>
            </div>
            <div className="text-right text-[12px] font-medium text-neutral-600 tabular-nums">
              {completedCount === workoutsForSelectedDate.length
                ? 'All done for this day'
                : `${progressPct}% completed`}
            </div>
          </div>

          <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200" aria-hidden="true">
            <div
              className="h-full origin-left bg-[#0A0A0A] transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </section>
      )}

      {activeWorkouts.length === 0 && workoutsForSelectedDate.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-8 text-center sm:p-12">
          <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
            No workouts added yet
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] font-normal text-neutral-600">
            Create your own exercises by choosing Count, Timer, or Check-off and check them off each day.
          </p>
          <button
            type="button"
            onClick={onOpenAddWorkout}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            <Plus className="h-4 w-4" />
            <span>Add first workout</span>
          </button>
        </section>
      ) : workoutsForSelectedDate.length === 0 ? (
        <section className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-8 text-center">
          <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
            No workouts scheduled on this date
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] font-normal text-neutral-600">
            Your current exercises were created after this date.
          </p>
        </section>
      ) : (
        <section aria-label="Workouts for selected day" className="space-y-3">
          {workoutsForSelectedDate.map((workout) => (
            <WorkoutCheckRow
              key={workout.id}
              workout={workout}
              log={logsById.get(makeLogId(selectedDate, workout.id))}
              onToggle={() => onToggleCheck(selectedDate, workout.id)}
              readOnly={!viewingToday}
              isFuture={isFuture}
            />
          ))}
        </section>
      )}
    </div>
  );
};
