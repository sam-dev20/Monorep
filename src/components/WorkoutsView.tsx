import React, { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { WorkoutCategory, WorkoutItem, WorkoutLog } from '../types/workout';
import { formatDuration } from '../utils/date';
import { isLogActive } from '../hooks/useWorkoutStore';

interface WorkoutsViewProps {
  workouts: WorkoutItem[];
  logs: WorkoutLog[];
  onEdit: (workout: WorkoutItem) => void;
  onDelete: (workoutId: string) => void;
}

const CATEGORY_LABELS: Record<WorkoutCategory, string> = {
  count: 'Count',
  timer: 'Timer',
  check: 'Check-off',
};

export const WorkoutsView: React.FC<WorkoutsViewProps> = ({
  workouts,
  logs,
  onEdit,
  onDelete,
}) => {
  const [filter, setFilter] = useState<'all' | WorkoutCategory>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const daysByWorkout = useMemo(() => {
    const workoutMap = new Map(workouts.map((w) => [w.id, w]));
    const counts = new Map<string, number>();

    for (const log of logs) {
      const workout = workoutMap.get(log.workoutId);
      if (!workout || !isLogActive(workout, log)) continue;
      counts.set(log.workoutId, (counts.get(log.workoutId) ?? 0) + 1);
    }

    return counts;
  }, [workouts, logs]);

  const filteredWorkouts = useMemo(() => {
    if (filter === 'all') return workouts;
    return workouts.filter((w) => w.category === filter);
  }, [workouts, filter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight text-[#0A0A0A]">
          Workouts
        </h1>
        <p className="mt-1 text-[14px] font-normal text-neutral-600">
          Edit or remove your custom exercises. Add new workouts in the Today section.
        </p>
      </div>

      {workouts.length > 0 && (
        <div className="inline-flex select-none flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-[#FAFAFA] p-1">
          {(['all', 'count', 'timer', 'check'] as const).map((tab) => {
            const active = filter === tab;
            const label = tab === 'all' ? 'All' : CATEGORY_LABELS[tab];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[38px] rounded-lg px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600 hover:text-[#0A0A0A]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {workouts.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAFA] p-8 text-center sm:p-12">
          <h2 className="font-display text-[18px] font-semibold text-[#0A0A0A]">
            Your workout library is empty
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-[14px] font-normal text-neutral-600">
            Go to the Today section to add your first workout.
          </p>
        </section>
      ) : filteredWorkouts.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">
          <p className="text-[14px] font-normal text-neutral-600">
            No {CATEGORY_LABELS[filter as WorkoutCategory].toLowerCase()} workouts added yet.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
          {filteredWorkouts.map((workout) => {
            const daysLogged = daysByWorkout.get(workout.id) ?? 0;
            const isConfirming = confirmDeleteId === workout.id;

            return (
              <div
                key={workout.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold text-[#0A0A0A]">
                    {workout.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-medium text-neutral-600 tabular-nums">
                    <span>{CATEGORY_LABELS[workout.category]}</span>
                    {workout.target && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {workout.category === 'timer'
                            ? formatDuration(workout.target)
                            : `${workout.target} ${workout.unitLabel || 'reps'}`}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {daysLogged} {daysLogged === 1 ? 'day' : 'days'} logged
                    </span>
                  </div>
                </div>

                {isConfirming ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(workout.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[44px] rounded-lg bg-[#0A0A0A] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-3.5 text-[13px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(workout)}
                      aria-label={`Edit ${workout.name}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(workout.id)}
                      aria-label={`Delete ${workout.name}`}
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
