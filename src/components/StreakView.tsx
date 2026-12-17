import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Check, Flame, Snowflake, Trophy } from 'lucide-react';
import type { WorkoutItem, WorkoutLog } from '../types/workout';
import type { WeekStartDay } from '../hooks/useAppSettings';
import { getWeekRangeLabel } from '../utils/date';
import { calculateStreakStats, type DayStreakStatus } from '../utils/streak';

interface StreakViewProps {
  workouts: WorkoutItem[];
  activeWorkouts: WorkoutItem[];
  logs: WorkoutLog[];
  todayKey: string;
  weekStartDay: WeekStartDay;
}

const STATUS_TEXT: Record<DayStreakStatus, string> = {
  completed: 'Done',
  frozen: 'Frozen',
  partial: 'Partial',
  missed: 'Missed',
  pending: 'Today',
  future: '',
};

export const StreakView: React.FC<StreakViewProps> = ({
  workouts,
  activeWorkouts,
  logs,
  todayKey,
  weekStartDay,
}) => {
  const stats = useMemo(
    () => calculateStreakStats(workouts, logs, todayKey, weekStartDay),
    [workouts, logs, todayKey, weekStartDay]
  );

  const streakUnit = (n: number) => (n === 1 ? 'day' : 'days');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-[#0A0A0A]">
          Streak
        </h1>
        <p className="mt-1 text-[14px] font-normal text-neutral-600">
          Complete all workouts in a day to extend your overall daily streak.
        </p>
      </div>

      {activeWorkouts.length === 0 && stats.totalFullDays === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-8 text-center sm:p-12">
          <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
            No workouts to track yet
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] font-normal text-neutral-600">
            Add your workouts in the Today section first. Once added, completing every workout each day builds your streak.
          </p>
        </section>
      ) : (
        <>
          <section aria-label="Streak metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border border-[#0A0A0A] bg-[#0A0A0A] p-5 text-white"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-neutral-300">Current streak</span>
                <Flame className="h-4 w-4 text-white" strokeWidth={2} />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-[40px] font-bold leading-none tabular-nums">
                  {stats.currentStreak}
                </span>
                <span className="text-[14px] font-medium text-neutral-300">
                  {streakUnit(stats.currentStreak)}
                </span>
              </div>
              <p className="mt-3 text-[12px] font-medium text-neutral-300">
                {stats.todayCompleted
                  ? 'All workouts completed today'
                  : stats.isFrozen
                    ? 'Frozen — complete today to extend'
                    : stats.graceActive
                      ? 'Grace window active until midnight'
                      : 'Complete all workouts today to start'}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-neutral-600">Best streak</span>
                <Trophy className="h-4 w-4 text-[#0A0A0A]" strokeWidth={2} />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-[40px] font-bold leading-none text-[#0A0A0A] tabular-nums">
                  {stats.bestStreak}
                </span>
                <span className="text-[14px] font-medium text-neutral-600">
                  {streakUnit(stats.bestStreak)}
                </span>
              </div>
              <p className="mt-3 text-[12px] font-medium text-neutral-600 tabular-nums">
                {stats.totalFullDays} full {stats.totalFullDays === 1 ? 'day' : 'days'} completed
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border border-neutral-200 bg-white p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-neutral-600">Weekly freezes</span>
                <Snowflake className="h-4 w-4 text-[#0A0A0A]" strokeWidth={2} />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-[40px] font-bold leading-none text-[#0A0A0A] tabular-nums">
                  {stats.freezesRemainingThisWeek}
                </span>
                <span className="text-[14px] font-medium text-neutral-600">of 2 left</span>
              </div>
              <div
                className="mt-3 flex items-center justify-between gap-3"
                aria-label={`${stats.freezesRemainingThisWeek} of 2 freezes remaining`}
              >
                <div className="flex items-center gap-2">
                  {[0, 1].map((slot) => {
                    const available = slot < stats.freezesRemainingThisWeek;
                    return (
                      <span
                        key={slot}
                        aria-hidden="true"
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                          available
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                            : 'border-neutral-200 bg-neutral-100 text-neutral-400'
                        }`}
                      >
                        <Snowflake className="h-3.5 w-3.5" />
                      </span>
                    );
                  })}
                </div>
                <span className="text-[12px] font-medium text-neutral-500 tabular-nums">
                  {stats.freezesUsedThisWeek} used this week
                </span>
              </div>
            </motion.div>
          </section>

          <section aria-label="This week streak breakdown" className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 select-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-[22px] font-semibold text-[#0A0A0A]">This week</h2>
              <span className="text-[12px] font-medium text-neutral-600">
                {getWeekRangeLabel(weekStartDay)}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-2.5">
              {stats.currentWeekDays.map((day) => {
                const isDone = day.status === 'completed';
                const isFrozen = day.status === 'frozen';
                const isTodayPending = day.status === 'pending' || (day.dateKey === todayKey && !isDone);

                return (
                  <div
                    key={day.dateKey}
                    className={`flex min-w-0 flex-col items-center justify-between rounded-xl border p-1.5 text-center sm:p-3 ${
                      isDone
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                        : isFrozen
                          ? 'border-[#0A0A0A] bg-neutral-100 text-[#0A0A0A]'
                          : isTodayPending
                            ? 'border-neutral-400 bg-white text-[#0A0A0A]'
                            : 'border-neutral-200 bg-white text-neutral-500'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-medium sm:text-[11px] ${
                        isDone ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {day.label}
                    </span>

                    <div className="my-1.5 flex h-7 w-7 items-center justify-center rounded-lg sm:my-2 sm:h-8 sm:w-8">
                      {isDone ? (
                        <Check className="h-4 w-4" strokeWidth={2.5} />
                      ) : isFrozen ? (
                        <Snowflake className="h-4 w-4" strokeWidth={2} />
                      ) : (
                        <span className="text-[13px] font-semibold tabular-nums sm:text-[14px]">{day.dayNumber}</span>
                      )}
                    </div>

                    <span
                      className={`w-full truncate min-h-[11px] text-[10px] font-medium leading-none sm:text-[11px] ${
                        isDone ? 'text-neutral-200' : 'text-neutral-600'
                      }`}
                    >
                      {STATUS_TEXT[day.status] || '\u00A0'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-label="Streak rules" className="rounded-2xl border border-neutral-200 bg-[#FAFAFA] p-5">
            <h3 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
              How your streak works
            </h3>
            <ul className="mt-3 space-y-2 text-[14px] font-normal text-neutral-700">
              <li>1. A day counts toward your streak only when every workout in your list is checked off.</li>
              <li>2. Same-day grace keeps your active streak intact until midnight while today is still open.</li>
              <li>3. You get 2 freeze days per week for missed days; going beyond 2 missed days resets the streak to zero.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
};
