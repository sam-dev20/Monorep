import React from 'react';
import { Lock } from 'lucide-react';
import { motion } from 'motion/react';
import type { WorkoutCategory, WorkoutItem, WorkoutLog } from '../types/workout';
import { formatDuration } from '../utils/date';
import { isWorkoutCompletedOnLog } from '../utils/streak';

interface WorkoutCheckRowProps {
  workout: WorkoutItem;
  log?: WorkoutLog;
  onToggle: () => void;
  readOnly?: boolean;
  isFuture?: boolean;
}

const CATEGORY_LABELS: Record<WorkoutCategory, string> = {
  count: 'Count',
  timer: 'Timer',
  check: 'Check-off',
};

function formatTargetLabel(workout: WorkoutItem): string | null {
  if (workout.category === 'count' && workout.target) {
    return `${workout.target} ${workout.unitLabel || 'reps'}`;
  }
  if (workout.category === 'timer' && workout.target) {
    return formatDuration(workout.target);
  }
  return null;
}

export const WorkoutCheckRow: React.FC<WorkoutCheckRowProps> = ({
  workout,
  log,
  onToggle,
  readOnly = false,
  isFuture = false,
}) => {
  const completed = isWorkoutCompletedOnLog(log);
  const targetLabel = formatTargetLabel(workout);

  const statusText = readOnly
    ? isFuture
      ? 'Locked'
      : completed
        ? 'Completed'
        : 'Not completed'
    : completed
      ? 'Completed'
      : 'Tap to complete';

  const content = (
    <>
      <div className="min-w-0">
        <div className="truncate text-[15px] font-semibold">{workout.name}</div>
        <div
          className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-medium ${
            completed ? 'text-neutral-300' : 'text-neutral-600'
          }`}
        >
          <span>{CATEGORY_LABELS[workout.category]}</span>
          {targetLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{targetLabel}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{statusText}</span>
        </div>
      </div>

      {readOnly && !completed ? (
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-400"
        >
          <Lock className="h-4 w-4" strokeWidth={2} />
        </span>
      ) : (
        <motion.span
          aria-hidden="true"
          animate={{ scale: completed ? [0.9, 1.06, 1] : 1 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors duration-150 ${
            completed
              ? 'border-white bg-white text-[#0A0A0A]'
              : 'border-neutral-300 bg-white text-transparent'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <motion.path
              d="M5 13l4 4L19 7"
              initial={false}
              animate={{ pathLength: completed ? 1 : 0, opacity: completed ? 1 : 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
        </motion.span>
      )}
    </>
  );

  if (readOnly) {
    return (
      <div
        aria-disabled="true"
        className={`flex min-h-[72px] w-full select-none items-center justify-between gap-4 rounded-2xl border p-4 text-left sm:p-5 ${
          completed
            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white opacity-90'
            : 'border-neutral-200 bg-neutral-50/70 text-[#0A0A0A]'
        }`}
      >
        {content}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-pressed={completed}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.12 }}
      className={`flex min-h-[72px] w-full select-none items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors duration-150 sm:p-5 ${
        completed
          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
          : 'border-neutral-200 bg-white text-[#0A0A0A] hover:border-neutral-400'
      }`}
    >
      {content}
    </motion.button>
  );
};
