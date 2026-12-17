export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function isTodayKey(dateKey: string): boolean {
  return dateKey === getTodayKey();
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export type WeekDayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function getWeekdayHeaders(weekStartDay: WeekDayIndex = 1): string[] {
  return Array.from({ length: 7 }, (_, i) => SHORT_WEEKDAYS[(weekStartDay + i) % 7]);
}

export function getWeekRangeLabel(weekStartDay: WeekDayIndex = 1): string {
  const startName = FULL_WEEKDAYS[weekStartDay];
  const endName = FULL_WEEKDAYS[(weekStartDay + 6) % 7];
  return `${startName} – ${endName}`;
}

export function getWeekStripDates(
  anchorDateKey: string,
  weekStartDay: WeekDayIndex = 1
): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const day = anchor.getDay(); // 0=Sun..6=Sat
  const diffToStart = -((day - weekStartDay + 7) % 7);
  const start = new Date(anchor);
  start.setDate(anchor.getDate() + diffToStart);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return toDateKey(d);
  });
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthCalendarMatrix(
  year: number,
  monthIndex: number,
  weekStartDay: WeekDayIndex = 1
): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() - weekStartDay + 7) % 7;
  const gridStart = new Date(year, monthIndex, 1 - startOffset);

  const lastDay = new Date(year, monthIndex + 1, 0);
  const totalDaysNeeded = startOffset + lastDay.getDate();
  const totalCells = totalDaysNeeded <= 35 ? 35 : 42;

  return Array.from({ length: totalCells }, (_, idx) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + idx);
    return {
      dateKey: toDateKey(d),
      dayNumber: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex,
    };
  });
}

export function formatShortWeekday(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatDisplayDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDuration(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
