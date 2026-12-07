import type { WorkoutItem, WorkoutLog } from '../types/workout';
import { addDays, formatShortWeekday, getWeekStripDates, parseDateKey, toDateKey } from './date';

export type DayStreakStatus =
  | 'completed'
  | 'partial'
  | 'frozen'
  | 'missed'
  | 'pending'
  | 'future';

export interface WeekStreakDay {
  dateKey: string;
  label: string;
  dayNumber: number;
  status: DayStreakStatus;
  completedCount: number;
  totalCount: number;
}

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  todayCompleted: boolean;
  graceActive: boolean;
  freezesUsedThisWeek: number;
  freezesRemainingThisWeek: number;
  isFrozen: boolean;
  totalFullDays: number;
  currentWeekDays: WeekStreakDay[];
}

export function isWorkoutCompletedOnLog(log?: WorkoutLog): boolean {
  if (!log) return false;
  return Boolean(log.completed || log.count > 0 || log.durationSeconds > 0);
}

function getIsoWeekKey(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getEffectiveCreatedDateMap(
  workouts: WorkoutItem[],
  logs: WorkoutLog[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const w of workouts) {
    map.set(w.id, w.createdDate || toDateKey(new Date(w.createdAt)));
  }
  for (const log of logs) {
    if (!isWorkoutCompletedOnLog(log)) continue;
    const prev = map.get(log.workoutId);
    if (prev && log.date < prev) {
      map.set(log.workoutId, log.date);
    }
  }
  return map;
}

export function calculateStreakStats(
  workouts: WorkoutItem[],
  logs: WorkoutLog[],
  todayKey: string
): StreakStats {
  const activeTodayCount = workouts.filter((w) => !w.archivedDate).length;
  const currentWeekDates = getWeekStripDates(todayKey);

  if (activeTodayCount === 0 && logs.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      todayCompleted: false,
      graceActive: false,
      freezesUsedThisWeek: 0,
      freezesRemainingThisWeek: 2,
      isFrozen: false,
      totalFullDays: 0,
      currentWeekDays: currentWeekDates.map((dateKey) => ({
        dateKey,
        label: formatShortWeekday(dateKey),
        dayNumber: parseDateKey(dateKey).getDate(),
        status: dateKey > todayKey ? 'future' : 'pending',
        completedCount: 0,
        totalCount: 0,
      })),
    };
  }

  const createdDateMap = getEffectiveCreatedDateMap(workouts, logs);
  const completedByDate = new Map<string, Set<string>>();

  for (const log of logs) {
    if (!createdDateMap.has(log.workoutId)) continue;
    if (!isWorkoutCompletedOnLog(log)) continue;
    let set = completedByDate.get(log.date);
    if (!set) {
      set = new Set<string>();
      completedByDate.set(log.date, set);
    }
    set.add(log.workoutId);
  }

  const getScheduledForDate = (dateKey: string): WorkoutItem[] =>
    workouts.filter((w) => {
      const createdDate = createdDateMap.get(w.id)!;
      if (createdDate > dateKey) return false;
      if (w.archivedDate && dateKey >= w.archivedDate) return false;
      return true;
    });

  const isDateFullyCompleted = (dateKey: string): boolean => {
    const scheduled = getScheduledForDate(dateKey);
    if (scheduled.length === 0) return false;
    const completedSet = completedByDate.get(dateKey);
    if (!completedSet) return false;
    return scheduled.every((w) => completedSet.has(w.id));
  };

  const fullDays: string[] = [];
  for (const dateKey of completedByDate.keys()) {
    if (dateKey <= todayKey && isDateFullyCompleted(dateKey)) {
      fullDays.push(dateKey);
    }
  }
  fullDays.sort();

  const fullDaySet = new Set(fullDays);
  const todayCompleted = fullDaySet.has(todayKey);
  const evaluationEnd = todayCompleted ? todayKey : addDays(todayKey, -1);

  let currentRun = 0;
  let bestStreak = 0;
  let consecutiveMissed = 0;
  const weekFreezeCounts = new Map<string, number>();
  const dayStatuses = new Map<string, DayStreakStatus>();

  if (fullDays.length > 0) {
    const startKey = fullDays[0];
    let cursor = startKey;

    while (cursor <= evaluationEnd) {
      if (fullDaySet.has(cursor)) {
        currentRun += 1;
        consecutiveMissed = 0;
        if (currentRun > bestStreak) {
          bestStreak = currentRun;
        }
        dayStatuses.set(cursor, 'completed');
      } else if (currentRun > 0) {
        consecutiveMissed += 1;
        const weekKey = getIsoWeekKey(cursor);
        const nextWeekFreezes = (weekFreezeCounts.get(weekKey) ?? 0) + 1;
        weekFreezeCounts.set(weekKey, nextWeekFreezes);

        if (consecutiveMissed <= 2 && nextWeekFreezes <= 2) {
          dayStatuses.set(cursor, 'frozen');
        } else {
          currentRun = 0;
          consecutiveMissed = 0;
          dayStatuses.set(cursor, 'missed');
        }
      } else {
        dayStatuses.set(cursor, 'missed');
      }
      cursor = addDays(cursor, 1);
    }
  }

  const thisWeekKey = getIsoWeekKey(todayKey);
  const freezesUsedThisWeek = Math.min(2, weekFreezeCounts.get(thisWeekKey) ?? 0);
  const freezesRemainingThisWeek = Math.max(0, 2 - freezesUsedThisWeek);
  const graceActive = currentRun > 0 && !todayCompleted;
  const yesterdayKey = addDays(todayKey, -1);
  const isFrozen = graceActive && dayStatuses.get(yesterdayKey) === 'frozen';

  const currentWeekDays: WeekStreakDay[] = currentWeekDates.map((dateKey) => {
    const scheduled = getScheduledForDate(dateKey);
    const completedSet = completedByDate.get(dateKey);
    const completedCount = scheduled.filter((w) => completedSet?.has(w.id)).length;
    let status: DayStreakStatus;

    if (dateKey > todayKey) {
      status = 'future';
    } else if (dateKey === todayKey && !todayCompleted) {
      status = completedCount > 0 ? 'partial' : 'pending';
    } else if (dayStatuses.has(dateKey)) {
      const recorded = dayStatuses.get(dateKey)!;
      if (recorded === 'missed' && completedCount > 0) {
        status = 'partial';
      } else {
        status = recorded;
      }
    } else {
      status = completedCount > 0 ? 'partial' : 'missed';
    }

    return {
      dateKey,
      label: formatShortWeekday(dateKey),
      dayNumber: parseDateKey(dateKey).getDate(),
      status,
      completedCount,
      totalCount: scheduled.length,
    };
  });

  return {
    currentStreak: currentRun,
    bestStreak,
    todayCompleted,
    graceActive,
    freezesUsedThisWeek,
    freezesRemainingThisWeek,
    isFrozen,
    totalFullDays: fullDays.length,
    currentWeekDays,
  };
}
