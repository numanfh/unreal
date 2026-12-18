import type { Puzzle } from './types';

/**
 * Puzzles live in /public/puzzles/YYYY-MM-DD.json plus an index of available dates.
 * Today's puzzle is the one for the local date; if it doesn't exist yet we fall back
 * to the most recent past one so the site never shows an empty page.
 */
export async function loadPuzzle(today: string): Promise<Puzzle> {
  const index = await getJson<{ dates: string[] }>('/puzzles/index.json');
  const date = pickDate(index.dates, today);
  if (!date) throw new Error('No puzzle available yet.');
  return getJson<Puzzle>(`/puzzles/${date}.json`);
}

export function pickDate(dates: string[], today: string): string | undefined {
  return [...dates].sort().filter((d) => d <= today).pop();
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export function preload(srcs: string[]): void {
  for (const src of srcs) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}
