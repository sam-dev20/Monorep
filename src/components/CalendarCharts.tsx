import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import { addDays, formatMonthYear, parseDateKey, toDateKey } from '../utils/date';
import { getEffectiveCreatedDateMap, isWorkoutCompletedOnLog } from '../utils/streak';

interface CalendarChartsProps {
  workouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  viewYear: number;
  viewMonth: number;
}

interface DailyBar {
  dateKey: string;
  dayNumber: number;
  completedCount: number;
  totalCount: number;
  percent: number;
}

interface WeeklyBar {
  weekStartKey: string;
  label: string;
  completedSlots: number;
  totalSlots: number;
  percent: number;
}

export const CalendarCharts: React.FC<CalendarChartsProps> = ({
  workouts,
  logs,
  todayKey,
  viewYear,
  viewMonth,
}) => {
  const [selectedDailyKey, setSelectedDailyKey] = useState<string | null>(null);
  const [selectedWeeklyKey, setSelectedWeeklyKey] = useState<string | null>(null);

  useEffect(() => {
    setSelectedDailyKey(null);
  }, [viewYear, viewMonth]);

  const createdDateMap = useMemo(
    () => getEffectiveCreatedDateMap(workouts, logs),
    [workouts, logs]
  );

  const completedByDate = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of logs) {
      if (!createdDateMap.has(log.workoutId)) continue;
      if (!isWorkoutCompletedOnLog(log)) continue;
      let set = map.get(log.date);
      if (!set) {
        set = new Set<string>();
        map.set(log.date, set);
      }
      set.add(log.workoutId);
    }
    return map;
  }, [createdDateMap, logs]);

  const dailyBars = useMemo<DailyBar[]>(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayNumber = i + 1;
      const dateKey = toDateKey(new Date(viewYear, viewMonth, dayNumber));
      const scheduled = workouts.filter((w) => {
        if (dateKey > todayKey) return !w.archivedDate;
        const created = createdDateMap.get(w.id)!;
        if (created > dateKey) return false;
        if (w.archivedDate && dateKey >= w.archivedDate) return false;
        return true;
      });
      const totalCount = scheduled.length;
      const completedSet = completedByDate.get(dateKey);
      const completedCount = scheduled.filter((w) => completedSet?.has(w.id)).length;
      const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
      return { dateKey, dayNumber, completedCount, totalCount, percent };
    });
  }, [viewYear, viewMonth, workouts, todayKey, createdDateMap, completedByDate]);

  const weeklyBars = useMemo<WeeklyBar[]>(() => {
    const todayDate = parseDateKey(todayKey);
    const day = todayDate.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const currentMonday = new Date(todayDate);
    currentMonday.setDate(todayDate.getDate() + diffToMonday);
    const currentMondayKey = toDateKey(currentMonday);

    return Array.from({ length: 8 }, (_, idx) => {
      const offsetWeeks = 7 - idx;
      const weekStartKey = addDays(currentMondayKey, -offsetWeeks * 7);
      const startDate = parseDateKey(weekStartKey);
      const label = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      let completedSlots = 0;
      let totalSlots = 0;

      for (let d = 0; d < 7; d++) {
        const dKey = addDays(weekStartKey, d);
        if (dKey > todayKey) continue;
        const scheduled = workouts.filter((w) => {
          const created = createdDateMap.get(w.id)!;
          if (created > dKey) return false;
          if (w.archivedDate && dKey >= w.archivedDate) return false;
          return true;
        });
        if (scheduled.length === 0) continue;
        totalSlots += scheduled.length;
        const completedSet = completedByDate.get(dKey);
        completedSlots += scheduled.filter((w) => completedSet?.has(w.id)).length;
      }

      const percent = totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0;

      return {
        weekStartKey,
        label,
        completedSlots,
        totalSlots,
        percent,
      };
    });
  }, [todayKey, workouts, createdDateMap, completedByDate]);

  const selectedDaily = useMemo(
    () => (selectedDailyKey ? dailyBars.find((b) => b.dateKey === selectedDailyKey) ?? null : null),
    [dailyBars, selectedDailyKey]
  );

  const selectedWeekly = useMemo(
    () =>
      selectedWeeklyKey
        ? weeklyBars.find((b) => b.weekStartKey === selectedWeeklyKey) ?? null
        : null,
    [weeklyBars, selectedWeeklyKey]
  );

  const monthAvg = useMemo(() => {
    const activeBars = dailyBars.filter((b) => b.totalCount > 0 && b.dateKey <= todayKey);
    if (activeBars.length === 0) return 0;
    const sum = activeBars.reduce((acc, b) => acc + b.percent, 0);
    return Math.round(sum / activeBars.length);
  }, [dailyBars, todayKey]);

  const weeklyAvg = useMemo(() => {
    const activeWeeks = weeklyBars.filter((b) => b.totalSlots > 0);
    if (activeWeeks.length === 0) return 0;
    const sum = activeWeeks.reduce((acc, b) => acc + b.percent, 0);
    return Math.round(sum / activeWeeks.length);
  }, [weeklyBars]);

  return (
    <section aria-label="Growth charts" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Daily Completion Bar Chart */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
              Daily completion
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-neutral-500">
              {selectedDaily
                ? selectedDaily.totalCount > 0
                  ? `${selectedDaily.dateKey}: ${selectedDaily.completedCount}/${selectedDaily.totalCount} (${selectedDaily.percent}%)`
                  : `${selectedDaily.dateKey}: No workouts scheduled`
                : `${formatMonthYear(viewYear, viewMonth)} · Avg ${monthAvg}%`}
            </p>
          </div>
          <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
            0–100%
          </span>
        </div>

        <div className="mt-5 flex gap-2">
          <div className="flex h-36 flex-col justify-between text-right text-[11px] font-medium text-neutral-500 tabular-nums">
            <span>100%</span>
            <span>50%</span>
            <span>0%</span>
          </div>

          <div className="flex-1 min-w-0">
            <div
              key={`${viewYear}-${viewMonth}`}
              className="relative flex h-36 items-end gap-[2px] border-b border-neutral-200 pb-0.5 sm:gap-1"
            >
              {dailyBars.map((bar) => {
                const isSelected = selectedDailyKey === bar.dateKey;
                const heightPct = Math.max(bar.percent > 0 ? 6 : 0, bar.percent);

                return (
                  <button
                    key={bar.dateKey}
                    type="button"
                    onClick={() =>
                      setSelectedDailyKey((prev) => (prev === bar.dateKey ? null : bar.dateKey))
                    }
                    onMouseEnter={() => setSelectedDailyKey(bar.dateKey)}
                    aria-label={`${bar.dateKey}: ${bar.percent}% completed`}
                    className="group relative flex h-full flex-1 items-end rounded-t-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
                  >
                    <div className="h-full w-full rounded-t-sm bg-neutral-100" />
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      style={{ height: `${heightPct}%` }}
                      className={`absolute bottom-0 left-0 right-0 origin-bottom rounded-t-sm transition-colors ${
                        isSelected ? 'bg-neutral-600' : 'bg-[#0A0A0A]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] font-medium text-neutral-500 tabular-nums">
              <span>1</span>
              <span>10</span>
              <span>20</span>
              <span>{dailyBars.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Weekly Completion Bar Chart */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
              Weekly completion
            </h2>
            <p className="mt-0.5 text-[12px] font-medium text-neutral-500">
              {selectedWeekly
                ? selectedWeekly.totalSlots > 0
                  ? `Week of ${selectedWeekly.label}: ${selectedWeekly.percent}% (${selectedWeekly.completedSlots}/${selectedWeekly.totalSlots})`
                  : `Week of ${selectedWeekly.label}: No workouts scheduled`
                : `Last 8 weeks · Avg ${weeklyAvg}%`}
            </p>
          </div>
          <span className="text-[11px] font-medium text-neutral-500 tabular-nums">
            0–100%
          </span>
        </div>

        <div className="mt-5 flex gap-2">
          <div className="flex h-36 flex-col justify-between text-right text-[11px] font-medium text-neutral-500 tabular-nums">
            <span>100%</span>
            <span>50%</span>
            <span>0%</span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="grid h-36 grid-cols-8 items-end gap-2 border-b border-neutral-200 pb-0.5 sm:gap-3">
              {weeklyBars.map((bar) => {
                const isSelected = selectedWeeklyKey === bar.weekStartKey;
                const heightPct = Math.max(bar.percent > 0 ? 6 : 0, bar.percent);

                return (
                  <button
                    key={bar.weekStartKey}
                    type="button"
                    onClick={() =>
                      setSelectedWeeklyKey((prev) =>
                        prev === bar.weekStartKey ? null : bar.weekStartKey
                      )
                    }
                    onMouseEnter={() => setSelectedWeeklyKey(bar.weekStartKey)}
                    aria-label={`Week of ${bar.label}: ${bar.percent}% completed`}
                    className="relative flex h-full w-full items-end rounded-t-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
                  >
                    <div className="h-full w-full rounded-t-md bg-neutral-100" />
                    <motion.div
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      style={{ height: `${heightPct}%` }}
                      className={`absolute bottom-0 left-0 right-0 origin-bottom rounded-t-md transition-colors ${
                        isSelected ? 'bg-neutral-600' : 'bg-[#0A0A0A]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="mt-2 grid grid-cols-8 gap-2 text-center text-[11px] font-medium text-neutral-500 tabular-nums sm:gap-3">
              {weeklyBars.map((bar, idx) => (
                <span key={bar.weekStartKey} className="truncate">
                  {idx % 2 === 0 || idx === weeklyBars.length - 1 ? bar.label : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
