export type WorkoutCategory = 'count' | 'timer' | 'check';

export interface WorkoutItem {
  id: string;
  name: string;
  category: WorkoutCategory;
  target?: number;
  unitLabel?: string;
  createdAt: number;
  createdDate?: string; // YYYY-MM-DD
  archivedDate?: string; // YYYY-MM-DD (soft-archived from this date forward)
  sortOrder: number;
}

export interface WorkoutLog {
  id: string;
  date: string; // YYYY-MM-DD
  workoutId: string;
  count: number;
  durationSeconds: number;
  completed: boolean;
  updatedAt: number;
}

export type ActiveTab = 'today' | 'calendar' | 'streak' | 'workouts';
