import React, { useEffect, useRef, useState } from 'react';
import { CheckSquare, Hash, Timer, X } from 'lucide-react';
import type { WorkoutCategory, WorkoutItem } from '../types/workout';

interface WorkoutFormModalProps {
  isOpen: boolean;
  editingWorkout: WorkoutItem | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    category: WorkoutCategory;
    target?: number;
    unitLabel?: string;
  }) => void;
}

const CATEGORIES: {
  id: WorkoutCategory;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'count',
    label: 'Count',
    description: 'Rep-based exercise with optional target label (push-ups, squats)',
    icon: Hash,
  },
  {
    id: 'timer',
    label: 'Timer',
    description: 'Time-based exercise with optional duration label (plank, wall sit)',
    icon: Timer,
  },
  {
    id: 'check',
    label: 'Check-off',
    description: 'Single-tap completion for a session (running, mobility, walk)',
    icon: CheckSquare,
  },
];

export const WorkoutFormModal: React.FC<WorkoutFormModalProps> = ({
  isOpen,
  editingWorkout,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('count');
  const [targetInput, setTargetInput] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [timerUnit, setTimerUnit] = useState<'seconds' | 'minutes'>('seconds');
  const [formError, setFormError] = useState<string | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingWorkout) {
      setName(editingWorkout.name);
      setCategory(editingWorkout.category);
      setUnitLabel(editingWorkout.unitLabel || '');
      if (editingWorkout.category === 'timer' && editingWorkout.target) {
        if (editingWorkout.target >= 60 && editingWorkout.target % 60 === 0) {
          setTimerUnit('minutes');
          setTargetInput(String(editingWorkout.target / 60));
        } else {
          setTimerUnit('seconds');
          setTargetInput(String(editingWorkout.target));
        }
      } else {
        setTimerUnit('seconds');
        setTargetInput(editingWorkout.target ? String(editingWorkout.target) : '');
      }
    } else {
      setName('');
      setCategory('count');
      setTargetInput('');
      setUnitLabel('');
      setTimerUnit('seconds');
    }
    setFormError(null);
  }, [isOpen, editingWorkout]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Enter a workout name.');
      return;
    }

    let parsedTarget: number | undefined;
    if (category !== 'check' && targetInput.trim() !== '') {
      const numeric = Number(targetInput);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        setFormError('Daily goal must be greater than zero.');
        return;
      }
      if (category === 'count') {
        if (!Number.isInteger(numeric) || numeric < 1) {
          setFormError('Daily goal must be a whole number of at least 1.');
          return;
        }
        parsedTarget = numeric;
      } else {
        const roundedSeconds = Math.round(timerUnit === 'minutes' ? numeric * 60 : numeric);
        if (roundedSeconds < 1) {
          setFormError('Daily goal duration must be at least 1 second.');
          return;
        }
        parsedTarget = roundedSeconds;
      }
    }

    onSave({
      name: trimmed,
      category,
      target: parsedTarget,
      unitLabel: category === 'count' ? unitLabel.trim() || undefined : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-neutral-200 bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:rounded-2xl sm:pb-6">
        <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4 select-none">
          <h2 id="workout-modal-title" className="font-display text-[22px] font-semibold text-[#0A0A0A]">
            {editingWorkout ? 'Edit workout' : 'New workout'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[44px] min-w-[44px] -mr-2 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label htmlFor="workout-name" className="block text-[12px] font-medium text-neutral-600 select-none">
              Workout name
            </label>
            <input
              id="workout-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="e.g. Push-ups, Plank, Running"
              maxLength={60}
              className="mt-1.5 min-h-[44px] w-full select-text rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-[15px] font-normal text-[#0A0A0A] placeholder:text-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-[12px] font-medium text-neutral-600">Tracking category</span>
            <div className="mt-2 space-y-2">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const selected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      if (formError) setFormError(null);
                    }}
                    className={`flex min-h-[56px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                        : 'border-neutral-200 bg-white text-[#0A0A0A] hover:border-neutral-400'
                    }`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold leading-snug">{cat.label}</div>
                      <div
                        className={`mt-0.5 text-[12px] font-normal leading-snug ${
                          selected ? 'text-neutral-300' : 'text-neutral-600'
                        }`}
                      >
                        {cat.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {category === 'count' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="count-target" className="block text-[12px] font-medium text-neutral-600">
                  Daily goal (optional)
                </label>
                <input
                  id="count-target"
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={targetInput}
                  onChange={(e) => {
                    setTargetInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g. 50"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-[15px] font-normal text-[#0A0A0A] tabular-nums placeholder:text-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="count-unit" className="block text-[12px] font-medium text-neutral-600">
                  Unit label (optional)
                </label>
                <input
                  id="count-unit"
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="reps"
                  maxLength={16}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-[15px] font-normal text-[#0A0A0A] placeholder:text-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
                />
              </div>
            </div>
          )}

          {category === 'timer' && (
            <div>
              <label htmlFor="timer-target" className="block text-[12px] font-medium text-neutral-600">
                Daily goal duration (optional)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="timer-target"
                  type="number"
                  min={1}
                  step="any"
                  inputMode="decimal"
                  value={targetInput}
                  onChange={(e) => {
                    setTargetInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={timerUnit === 'minutes' ? 'e.g. 5' : 'e.g. 60'}
                  className="min-h-[44px] flex-1 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-[15px] font-normal text-[#0A0A0A] tabular-nums placeholder:text-neutral-400 focus:border-[#0A0A0A] focus:outline-none"
                />
                <div className="flex rounded-lg border border-neutral-300 p-1">
                  <button
                    type="button"
                    onClick={() => setTimerUnit('seconds')}
                    className={`min-h-[34px] rounded-md px-3 text-[12px] font-medium transition-colors whitespace-nowrap ${
                      timerUnit === 'seconds' ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600'
                    }`}
                  >
                    Sec
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimerUnit('minutes')}
                    className={`min-h-[34px] rounded-md px-3 text-[12px] font-medium transition-colors whitespace-nowrap ${
                      timerUnit === 'minutes' ? 'bg-[#0A0A0A] text-white' : 'text-neutral-600'
                    }`}
                  >
                    Min
                  </button>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <p className="text-[13px] font-medium text-[#0A0A0A] underline underline-offset-4">{formError}</p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 py-2 text-[14px] font-semibold text-[#0A0A0A] transition-colors hover:bg-neutral-100 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-[#0A0A0A] px-5 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-neutral-800 whitespace-nowrap"
            >
              {editingWorkout ? 'Save changes' : 'Add workout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
