import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Maximize2, X } from 'lucide-react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import type { WeekStartDay } from '../hooks/useAppSettings';
import {
  addDays,
  formatDisplayDate,
  formatMonthYear,
  parseDateKey,
  toDateKey,
} from '../utils/date';
import { getEffectiveCreatedDateMap, isWorkoutCompletedOnLog } from '../utils/streak';

interface CalendarChartsProps {
  workouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  viewYear: number;
  viewMonth: number;
  weekStartDay?: WeekStartDay;
  onExpandedChange?: (expanded: boolean) => void;
  closeExpandedSignal?: number;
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
  weekStartDay = 1,
  onExpandedChange,
  closeExpandedSignal = 0,
}) => {
  const [selectedDailyKey, setSelectedDailyKey] = useState<string | null>(null);
  const [selectedWeeklyKey, setSelectedWeeklyKey] = useState<string | null>(null);
  const [expandedChart, setExpandedChart] = useState<'daily' | 'weekly' | null>(null);

  const lastTapRef = useRef<{
    card: 'daily' | 'weekly';
    time: number;
    x: number;
    y: number;
  } | null>(null);

  const closeSignalRef = useRef(closeExpandedSignal);

  useEffect(() => {
    setSelectedDailyKey(null);
  }, [viewYear, viewMonth]);

  useEffect(() => {
    if (closeExpandedSignal !== closeSignalRef.current) {
      closeSignalRef.current = closeExpandedSignal;
      setExpandedChart(null);
    }
  }, [closeExpandedSignal]);

  const openExpanded = (chart: 'daily' | 'weekly') => {
    setExpandedChart(chart);
    onExpandedChange?.(true);
  };

  const closeExpanded = () => {
    setExpandedChart(null);
    onExpandedChange?.(false);
  };

  useEffect(() => {
    if (!expandedChart) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeExpanded();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedChart]);

  const handleTouchDoubleTap = (
    card: 'daily' | 'weekly',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.pointerType !== 'touch') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-expand-trigger="true"]')) return;

    const now = Date.now();
    const prev = lastTapRef.current;
    if (
      prev &&
      prev.card === card &&
      now - prev.time < 350 &&
      Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 32
    ) {
      lastTapRef.current = null;
      openExpanded(card);
    } else {
      lastTapRef.current = { card, time: now, x: e.clientX, y: e.clientY };
    }
  };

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
    const diffToStart = -((day - weekStartDay + 7) % 7);
    const currentWeekStart = new Date(todayDate);
    currentWeekStart.setDate(todayDate.getDate() + diffToStart);
    const currentWeekStartKey = toDateKey(currentWeekStart);

    return Array.from({ length: 8 }, (_, idx) => {
      const offsetWeeks = 7 - idx;
      const weekStartKey = addDays(currentWeekStartKey, -offsetWeeks * 7);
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
  }, [todayKey, workouts, createdDateMap, completedByDate, weekStartDay]);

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
    <>
      <section aria-label="Growth charts" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily Completion Bar Chart */}
        <div
          onDoubleClick={() => openExpanded('daily')}
          onPointerUp={(e) => handleTouchDoubleTap('daily', e)}
          className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 select-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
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
            <button
              type="button"
              data-expand-trigger="true"
              onClick={() => openExpanded('daily')}
              aria-label="Expand daily completion chart"
              className="-mr-1.5 -mt-1.5 flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex gap-2">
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
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') setSelectedDailyKey(bar.dateKey);
                      }}
                      aria-label={`${bar.dateKey}: ${bar.percent}% completed`}
                      className="group relative flex h-full flex-1 select-none items-end rounded-t-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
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

          <p className="mt-3 text-[11px] font-normal text-neutral-500">
            Double-tap card for broad view
          </p>
        </div>

        {/* Weekly Completion Bar Chart */}
        <div
          onDoubleClick={() => openExpanded('weekly')}
          onPointerUp={(e) => handleTouchDoubleTap('weekly', e)}
          className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 select-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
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
            <button
              type="button"
              data-expand-trigger="true"
              onClick={() => openExpanded('weekly')}
              aria-label="Expand weekly completion chart"
              className="-mr-1.5 -mt-1.5 flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex gap-2">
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
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') setSelectedWeeklyKey(bar.weekStartKey);
                      }}
                      aria-label={`Week of ${bar.label}: ${bar.percent}% completed`}
                      className="relative flex h-full w-full select-none items-end rounded-t-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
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

          <p className="mt-3 text-[11px] font-normal text-neutral-500">
            Double-tap card for broad view
          </p>
        </div>
      </section>

      {/* Broad Expanded Chart Modal */}
      {expandedChart && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-white md:items-center md:justify-center md:bg-black/50 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expanded-chart-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeExpanded();
          }}
        >
          <div className="flex h-full w-full flex-col bg-white md:h-auto md:max-h-[88dvh] md:max-w-4xl md:rounded-2xl md:border md:border-neutral-200">
            <div className="shrink-0 select-none border-b border-neutral-200 bg-white pt-safe md:rounded-t-2xl md:pt-0">
              <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
                <div className="min-w-0">
                  <h2
                    id="expanded-chart-title"
                    className="truncate font-display text-[19px] font-bold tracking-tight text-[#0A0A0A]"
                  >
                    {expandedChart === 'daily'
                      ? `Daily completion · ${formatMonthYear(viewYear, viewMonth)}`
                      : 'Weekly completion · Last 8 weeks'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeExpanded}
                  aria-label="Close broad chart view"
                  className="-mr-2 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-y-contain px-4 py-5 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:px-6">
              {expandedChart === 'daily' ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-medium text-neutral-700">
                      {selectedDaily
                        ? selectedDaily.totalCount > 0
                          ? `${formatDisplayDate(selectedDaily.dateKey)}: ${selectedDaily.completedCount}/${selectedDaily.totalCount} workouts (${selectedDaily.percent}%)`
                          : `${formatDisplayDate(selectedDaily.dateKey)}: No workouts scheduled`
                        : `Monthly average: ${monthAvg}%`}
                    </p>
                    <span className="text-[12px] font-medium text-neutral-500">
                      Scroll chart sideways or review full list below
                    </span>
                  </div>

                  {/* Broad scrollable bar chart */}
                  <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                    <div className="flex gap-3">
                      <div className="flex h-48 shrink-0 flex-col justify-between pb-6 text-right text-[11px] font-medium text-neutral-500 tabular-nums">
                        <span>100%</span>
                        <span>50%</span>
                        <span>0%</span>
                      </div>

                      <div className="flex-1 overflow-x-auto pb-1">
                        <div className="min-w-[740px]">
                          <div className="flex h-48 items-end gap-1.5 border-b border-neutral-200 pb-0.5">
                            {dailyBars.map((bar) => {
                              const isSelected = selectedDailyKey === bar.dateKey;
                              const heightPct = Math.max(bar.percent > 0 ? 6 : 0, bar.percent);
                              return (
                                <button
                                  key={bar.dateKey}
                                  type="button"
                                  onClick={() =>
                                    setSelectedDailyKey((prev) =>
                                      prev === bar.dateKey ? null : bar.dateKey
                                    )
                                  }
                                  aria-label={`${bar.dateKey}: ${bar.percent}%`}
                                  className="relative flex h-full flex-1 items-end rounded-t-sm"
                                >
                                  <div className="h-full w-full rounded-t-sm bg-neutral-100" />
                                  <div
                                    style={{ height: `${heightPct}%` }}
                                    className={`absolute bottom-0 left-0 right-0 rounded-t-sm transition-colors ${
                                      isSelected ? 'bg-neutral-600' : 'bg-[#0A0A0A]'
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex items-center gap-1.5 text-center text-[11px] font-medium text-neutral-600 tabular-nums">
                            {dailyBars.map((bar) => (
                              <span key={bar.dateKey} className="flex-1">
                                {bar.dayNumber}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full legible day-by-day breakdown */}
                  <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
                    {dailyBars
                      .filter((bar) => bar.dateKey <= todayKey)
                      .map((bar) => (
                        <div
                          key={bar.dateKey}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                        >
                          <span className="font-medium text-[#0A0A0A]">
                            {formatDisplayDate(bar.dateKey)}
                          </span>
                          <span className="font-medium text-neutral-600 tabular-nums">
                            {bar.totalCount > 0
                              ? `${bar.completedCount}/${bar.totalCount} workouts · ${bar.percent}%`
                              : 'No workouts scheduled'}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[14px] font-medium text-neutral-700">
                      {selectedWeekly
                        ? selectedWeekly.totalSlots > 0
                          ? `Week of ${selectedWeekly.label}: ${selectedWeekly.completedSlots}/${selectedWeekly.totalSlots} workouts (${selectedWeekly.percent}%)`
                          : `Week of ${selectedWeekly.label}: No workouts scheduled`
                        : `8-week average: ${weeklyAvg}%`}
                    </p>
                    <span className="text-[12px] font-medium text-neutral-500">
                      All week labels shown in full
                    </span>
                  </div>

                  {/* Broad scrollable weekly bar chart */}
                  <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                    <div className="flex gap-3">
                      <div className="flex h-48 shrink-0 flex-col justify-between pb-6 text-right text-[11px] font-medium text-neutral-500 tabular-nums">
                        <span>100%</span>
                        <span>50%</span>
                        <span>0%</span>
                      </div>

                      <div className="flex-1 overflow-x-auto pb-1">
                        <div className="min-w-[560px]">
                          <div className="grid h-48 grid-cols-8 items-end gap-3 border-b border-neutral-200 pb-0.5">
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
                                  aria-label={`Week of ${bar.label}: ${bar.percent}%`}
                                  className="relative flex h-full w-full items-end rounded-t-md"
                                >
                                  <div className="h-full w-full rounded-t-md bg-neutral-100" />
                                  <div
                                    style={{ height: `${heightPct}%` }}
                                    className={`absolute bottom-0 left-0 right-0 rounded-t-md transition-colors ${
                                      isSelected ? 'bg-neutral-600' : 'bg-[#0A0A0A]'
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>

                          <div className="mt-2 grid grid-cols-8 gap-3 text-center text-[11px] font-medium text-neutral-600 tabular-nums">
                            {weeklyBars.map((bar) => (
                              <span key={bar.weekStartKey} className="whitespace-nowrap">
                                {bar.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full week-by-week breakdown */}
                  <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
                    {weeklyBars.map((bar) => (
                      <div
                        key={bar.weekStartKey}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[13px]"
                      >
                        <span className="font-medium text-[#0A0A0A]">Week of {bar.label}</span>
                        <span className="font-medium text-neutral-600 tabular-nums">
                          {bar.totalSlots > 0
                            ? `${bar.completedSlots}/${bar.totalSlots} workouts · ${bar.percent}%`
                            : 'No workouts scheduled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
