import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import {
  formatDisplayDate,
  formatMonthYear,
  getMonthCalendarMatrix,
  getWeekdayHeaders,
  parseDateKey,
} from '../utils/date';
import { isLogActive, makeLogId } from '../hooks/useWorkoutStore';
import { getEffectiveCreatedDateMap } from '../utils/streak';
import type { WeekStartDay } from '../hooks/useAppSettings';
import { WorkoutCheckRow } from './WorkoutCheckRow';
import { CalendarCharts } from './CalendarCharts';

interface CalendarViewProps {
  workouts: WorkoutItem[];
  activeWorkouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  selectedDate: string;
  weekStartDay: WeekStartDay;
  onSelectDate: (dateKey: string) => void;
  onToggleCheck: (date: string, workoutId: string) => void;
  onOpenExpandedChart?: (isOpen: boolean) => void;
  closeExpandedSignal?: number;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  workouts,
  activeWorkouts,
  logs,
  todayKey,
  selectedDate,
  weekStartDay,
  onSelectDate,
  onToggleCheck,
  onOpenExpandedChart,
  closeExpandedSignal,
}) => {
  const initialDate = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const weekdayLabels = useMemo(() => getWeekdayHeaders(weekStartDay), [weekStartDay]);
  const matrix = useMemo(
    () => getMonthCalendarMatrix(viewYear, viewMonth, weekStartDay),
    [viewYear, viewMonth, weekStartDay]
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

  const getScheduledForDate = (dateKey: string): WorkoutItem[] => {
    if (dateKey >= todayKey) {
      return activeWorkouts;
    }
    return workouts.filter((w) => {
      const createdDate = createdDateMap.get(w.id)!;
      if (createdDate > dateKey) return false;
      if (w.archivedDate && dateKey >= w.archivedDate) return false;
      return true;
    });
  };

  const dayActivityMap = useMemo(() => {
    const workoutMap = new Map(workouts.map((w) => [w.id, w]));
    const completedIdsByDate = new Map<string, Set<string>>();

    for (const log of logs) {
      const workout = workoutMap.get(log.workoutId);
      if (!workout || !isLogActive(workout, log)) continue;
      let set = completedIdsByDate.get(log.date);
      if (!set) {
        set = new Set<string>();
        completedIdsByDate.set(log.date, set);
      }
      set.add(log.workoutId);
    }
    return completedIdsByDate;
  }, [logs, workouts]);

  const monthStats = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    let activeDays = 0;
    let totalEntries = 0;

    for (const cell of matrix) {
      if (!cell.inCurrentMonth || !cell.dateKey.startsWith(prefix)) continue;
      const scheduled = getScheduledForDate(cell.dateKey);
      const completedSet = dayActivityMap.get(cell.dateKey);
      const count = scheduled.filter((w) => completedSet?.has(w.id)).length;
      if (count > 0) {
        activeDays += 1;
        totalEntries += count;
      }
    }
    return { activeDays, totalEntries };
  }, [matrix, dayActivityMap, viewYear, viewMonth, workouts, activeWorkouts, todayKey, createdDateMap]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const todayDate = parseDateKey(todayKey);
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    onSelectDate(todayKey);
  };

  const selectedScheduled = getScheduledForDate(selectedDate);
  const selectedCompletedSet = dayActivityMap.get(selectedDate);
  const selectedCompletedCount = selectedScheduled.filter((w) =>
    selectedCompletedSet?.has(w.id)
  ).length;
  const isTodaySelected = selectedDate === todayKey;
  const isFutureSelected = selectedDate > todayKey;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-[#0A0A0A]">
            Calendar
          </h1>
          <p className="mt-1 text-[14px] font-normal text-neutral-600">
            Select any date to view history or check off today&apos;s workouts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoToday}
          className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 text-[14px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
        >
          Today
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
              {formatMonthYear(viewYear, viewMonth)}
            </h2>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Previous month"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-neutral-200 text-[#0A0A0A] transition-colors hover:bg-neutral-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-neutral-200 text-[#0A0A0A] transition-colors hover:bg-neutral-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid select-none grid-cols-7 gap-1 text-center sm:gap-1.5">
            {weekdayLabels.map((label) => (
              <div
                key={label}
                className="py-1 text-[11px] font-medium text-neutral-500 sm:text-[12px]"
              >
                {label}
              </div>
            ))}

            {matrix.map((cell) => {
              const scheduled = getScheduledForDate(cell.dateKey);
              const completedSet = dayActivityMap.get(cell.dateKey);
              const count = scheduled.filter((w) => completedSet?.has(w.id)).length;
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === todayKey;
              const hasLogs = count > 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => onSelectDate(cell.dateKey)}
                  aria-label={`${cell.dateKey}${hasLogs ? `, ${count} logged` : ''}`}
                  aria-pressed={isSelected}
                  className={`flex min-h-[52px] flex-col items-center justify-center rounded-xl border transition-colors ${
                    hasLogs
                      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white hover:bg-neutral-800'
                      : cell.inCurrentMonth
                        ? 'border-neutral-200 bg-white text-[#0A0A0A] hover:border-neutral-400 hover:bg-neutral-50'
                        : 'border-transparent bg-white text-neutral-300 hover:bg-neutral-50'
                  } ${isSelected ? 'ring-2 ring-[#0A0A0A] ring-offset-2' : ''}`}
                >
                  <span
                    className={`text-[13px] font-medium leading-none tabular-nums ${
                      isToday && !hasLogs ? 'underline decoration-2 underline-offset-4' : ''
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                  <span
                    className={`mt-1 text-[10px] font-medium leading-none tabular-nums ${
                      hasLogs ? 'text-neutral-300' : 'text-transparent'
                    }`}
                  >
                    {hasLogs ? (scheduled.length > 0 ? `${count}/${scheduled.length}` : count) : '0'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 pt-4 text-[12px] font-medium text-neutral-600">
            <div className="flex items-center gap-4 tabular-nums">
              <span>Active days: {monthStats.activeDays}</span>
              <span aria-hidden="true">·</span>
              <span>Logged workouts: {monthStats.totalEntries}</span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-neutral-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm bg-[#0A0A0A]" aria-hidden="true" />
                <span>Logged</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-sm border border-neutral-300 bg-white" aria-hidden="true" />
                <span>Rest</span>
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="font-display text-[22px] font-semibold leading-snug text-[#0A0A0A]">
              {formatDisplayDate(selectedDate)}
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-neutral-500 tabular-nums">
              {selectedCompletedCount} of {selectedScheduled.length} logged
              {!isTodaySelected && (isFutureSelected ? ' · Locked' : ' · Read-only')}
            </p>
          </div>

          {activeWorkouts.length === 0 && selectedScheduled.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-6 text-center">
              <h3 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
                No workouts yet
              </h3>
              <p className="mt-1.5 text-[14px] font-normal text-neutral-600">
                Add custom workouts in the Today section first to track them here.
              </p>
            </div>
          ) : selectedScheduled.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-6 text-center">
              <h3 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
                No workouts scheduled
              </h3>
              <p className="mt-1.5 text-[14px] font-normal text-neutral-600">
                Your current exercises were created after this date.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedScheduled.map((workout) => (
                <WorkoutCheckRow
                  key={workout.id}
                  workout={workout}
                  log={logsById.get(makeLogId(selectedDate, workout.id))}
                  onToggle={() => onToggleCheck(selectedDate, workout.id)}
                  readOnly={!isTodaySelected}
                  isFuture={isFutureSelected}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {(activeWorkouts.length > 0 || logs.length > 0) && (
        <CalendarCharts
          workouts={workouts}
          logs={logs}
          todayKey={todayKey}
          viewYear={viewYear}
          viewMonth={viewMonth}
          weekStartDay={weekStartDay}
          onExpandedChange={onOpenExpandedChart}
          closeExpandedSignal={closeExpandedSignal}
        />
      )}
    </div>
  );
};
