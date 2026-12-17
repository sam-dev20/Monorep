import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  archiveWorkoutFromDate,
  clearAllData,
  clearAllLogs,
  deleteLog,
  deleteWorkoutAndLogs,
  getAllLogs,
  getAllWorkouts,
  replaceAllData,
  saveWorkout,
  upsertLog,
} from '../db/indexedDb';
import type { WorkoutCategory, WorkoutItem, WorkoutLog } from '../types/workout';
import { getTodayKey, toDateKey } from '../utils/date';

export function makeLogId(date: string, workoutId: string): string {
  return `${date}::${workoutId}`;
}

export function getWorkoutCreatedDate(workout: WorkoutItem): string {
  return workout.createdDate || toDateKey(new Date(workout.createdAt));
}

export function isWorkoutActiveOnDate(
  workout: WorkoutItem,
  dateKey: string,
  todayKey: string
): boolean {
  if (dateKey > todayKey) {
    return !workout.archivedDate;
  }
  const createdDate = getWorkoutCreatedDate(workout);
  if (createdDate > dateKey) return false;
  if (workout.archivedDate && dateKey >= workout.archivedDate) return false;
  return true;
}

export function isLogActive(_workout: WorkoutItem, log?: WorkoutLog): boolean {
  if (!log) return false;
  return Boolean(log.completed || log.count > 0 || log.durationSeconds > 0);
}

export function useWorkoutStore() {
  const [workouts, setWorkouts] = useState<WorkoutItem[]>([]);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const workoutsRef = useRef<WorkoutItem[]>(workouts);
  workoutsRef.current = workouts;

  const logsRef = useRef<WorkoutLog[]>(logs);
  logsRef.current = logs;

  useEffect(() => {
    let mounted = true;
    async function loadInitial() {
      try {
        const [loadedWorkouts, loadedLogs] = await Promise.all([
          getAllWorkouts(),
          getAllLogs(),
        ]);
        if (!mounted) return;
        setWorkouts(loadedWorkouts);
        setLogs(loadedLogs);
        setError(null);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load offline storage.');
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    loadInitial();
    return () => {
      mounted = false;
    };
  }, []);

  const activeWorkouts = useMemo(
    () => workouts.filter((w) => !w.archivedDate),
    [workouts]
  );

  const addWorkout = useCallback(
    async (input: {
      name: string;
      category: WorkoutCategory;
      target?: number;
      unitLabel?: string;
    }) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `w_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const currentWorkouts = workoutsRef.current;
      const nextSortOrder =
        currentWorkouts.reduce((max, w) => Math.max(max, w.sortOrder), -1) + 1;

      const now = Date.now();
      const item: WorkoutItem = {
        id,
        name: input.name.trim(),
        category: input.category,
        target: input.target && input.target > 0 ? Math.floor(input.target) : undefined,
        unitLabel: input.unitLabel?.trim() || undefined,
        createdAt: now,
        createdDate: toDateKey(new Date(now)),
        sortOrder: nextSortOrder,
      };

      setWorkouts((prev) => [...prev, item]);
      try {
        await saveWorkout(item);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save workout.');
      }
      return item;
    },
    []
  );

  const updateWorkout = useCallback(
    async (
      workoutId: string,
      updates: {
        name: string;
        category: WorkoutCategory;
        target?: number;
        unitLabel?: string;
      }
    ) => {
      const existing = workoutsRef.current.find((w) => w.id === workoutId);
      if (!existing) return;

      const updatedItem: WorkoutItem = {
        ...existing,
        name: updates.name.trim(),
        category: updates.category,
        target: updates.target && updates.target > 0 ? Math.floor(updates.target) : undefined,
        unitLabel: updates.unitLabel?.trim() || undefined,
      };

      setWorkouts((prev) => prev.map((w) => (w.id === workoutId ? updatedItem : w)));

      try {
        await saveWorkout(updatedItem);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update workout.');
      }
    },
    []
  );

  const removeWorkout = useCallback(async (workoutId: string) => {
    const existing = workoutsRef.current.find((w) => w.id === workoutId);
    if (!existing) return;

    const todayKey = getTodayKey();
    const createdDate = getWorkoutCreatedDate(existing);
    const hasPastLogs = logsRef.current.some(
      (l) => l.workoutId === workoutId && l.date < todayKey && isLogActive(existing, l)
    );

    if (createdDate >= todayKey && !hasPastLogs) {
      setWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
      setLogs((prev) => prev.filter((l) => l.workoutId !== workoutId));
      try {
        await deleteWorkoutAndLogs(workoutId);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to delete workout.');
      }
      return;
    }

    const todayLogId = makeLogId(todayKey, workoutId);
    const archivedItem: WorkoutItem = { ...existing, archivedDate: todayKey };

    setWorkouts((prev) => prev.map((w) => (w.id === workoutId ? archivedItem : w)));
    setLogs((prev) => prev.filter((l) => l.id !== todayLogId));

    try {
      await archiveWorkoutFromDate(existing, todayKey, todayLogId);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove workout.');
    }
  }, []);

  const toggleCheckForDate = useCallback(
    async (date: string, workoutId: string, explicitValue?: boolean) => {
      if (date !== getTodayKey()) return;

      const id = makeLogId(date, workoutId);
      const existing = logsRef.current.find((l) => l.id === id);
      const wasActive = Boolean(
        existing && (existing.completed || existing.count > 0 || existing.durationSeconds > 0)
      );
      const nextCompleted = explicitValue !== undefined ? explicitValue : !wasActive;

      if (!nextCompleted) {
        setLogs((prev) => prev.filter((l) => l.id !== id));
        try {
          await deleteLog(id);
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to save completion.');
        }
        return;
      }

      const nextLog: WorkoutLog = {
        id,
        date,
        workoutId,
        count: 0,
        durationSeconds: 0,
        completed: true,
        updatedAt: Date.now(),
      };

      setLogs((prev) => {
        const exists = prev.some((l) => l.id === id);
        return exists ? prev.map((l) => (l.id === id ? nextLog : l)) : [...prev, nextLog];
      });

      try {
        await upsertLog(nextLog);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save completion.');
      }
    },
    []
  );

  const clearHistory = useCallback(async () => {
    setLogs([]);
    try {
      await clearAllLogs();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear history.');
    }
  }, []);

  const resetAllData = useCallback(async () => {
    setWorkouts([]);
    setLogs([]);
    try {
      await clearAllData();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset app data.');
    }
  }, []);

  const importBackupData = useCallback(
    async (importedWorkouts: WorkoutItem[], importedLogs: WorkoutLog[]) => {
      const sorted = [...importedWorkouts].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt
      );
      setWorkouts(sorted);
      setLogs(importedLogs);
      try {
        await replaceAllData(sorted, importedLogs);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to import backup.');
        throw err;
      }
    },
    []
  );

  return {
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
  };
}
