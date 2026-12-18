/** Calendar helpers. The game day follows the player's local time, like Wordle. */

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  const d = parseDay(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Whole days from a to b (DST-safe). */
export function daysBetween(a: string, b: string): number {
  const ua = Date.UTC(...ymd(a));
  const ub = Date.UTC(...ymd(b));
  return Math.round((ub - ua) / 864e5);
}

function ymd(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y, m - 1, d];
}

/** Puzzle number shown to players: launch day is #1. */
export function puzzleNumber(launch: string, date: string): number {
  return Math.max(1, daysBetween(launch, date) + 1);
}

export function msUntilMidnight(now: Date): number {
  const t = new Date(now);
  t.setHours(24, 0, 0, 0);
  return t.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / 6e4));
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}
