import type { DateString } from '../core';

/** Today's calendar date in the user's local time zone, as YYYY-MM-DD. */
export function localToday(now: Date = new Date()): DateString {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(day: DateString, amount: number): DateString {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** ISO timestamp (UTC) of local midnight at the start of `day`. */
export function startOfLocalDayIso(day: DateString): string {
  return new Date(`${day}T00:00:00`).toISOString();
}
