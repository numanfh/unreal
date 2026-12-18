import { addDays } from './date';
import type { Puzzle, Round, Streak } from './types';

export const ROUND_SIZE = 10;

export function newRound(puzzle: Puzzle, practice = false, random: () => number = Math.random): Round {
  const order = puzzle.images.map((_, i) => i).slice(0, ROUND_SIZE);
  if (practice) shuffle(order, random);
  return { date: puzzle.date, order, answers: [], picks: [], current: 0, practice, recorded: false };
}

export function shuffle<T>(a: T[], random: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function isAnswered(r: Round): boolean {
  return r.answers.length > r.current;
}

export function isFinished(r: Round): boolean {
  return r.answers.length >= r.order.length && r.current >= r.order.length;
}

/** Record a guess for the current image. Returns false if it was already answered. */
export function guess(r: Round, puzzle: Puzzle, pickedAi: boolean): boolean {
  if (isAnswered(r) || r.current >= r.order.length) return false;
  const img = puzzle.images[r.order[r.current]];
  r.picks.push(pickedAi);
  r.answers.push(img.ai === pickedAi);
  return true;
}

export function advance(r: Round): boolean {
  if (!isAnswered(r)) return false;
  r.current++;
  return true;
}

export function score(r: Round): number {
  return r.answers.filter(Boolean).length;
}

const RANKS: [number, string][] = [
  [10, 'Unfoolable'],
  [9, 'Sharp-eyed'],
  [7, 'Hard to fool'],
  [5, 'Coin flip'],
  [3, 'Easily fooled'],
  [0, 'Fully deceived'],
];

export function rank(points: number, total: number): string {
  const scaled = (points / total) * 10;
  return RANKS.find(([min]) => scaled >= min)![1];
}

export function mistakes(r: Round, puzzle: Puzzle): { fooledByAi: number; doubtedReal: number } {
  let fooledByAi = 0;
  let doubtedReal = 0;
  r.order.forEach((idx, k) => {
    if (r.answers[k] !== false) return;
    if (puzzle.images[idx].ai) fooledByAi++;
    else doubtedReal++;
  });
  return { fooledByAi, doubtedReal };
}

export function shareText(num: number, r: Round, url: string): string {
  const grid = r.answers.map((ok) => (ok ? '🟩' : '🟥')).join('');
  return `Unreal #${num} ${score(r)}/${r.order.length}\n${grid}\n${url}`;
}

/** Update the streak after finishing the puzzle for `date`. Missing a day resets it. */
export function updateStreak(s: Streak, date: string): Streak {
  if (s.last === date) return s;
  const current = s.last === addDays(date, -1) ? s.current + 1 : 1;
  return { last: date, current, best: Math.max(s.best, current) };
}

/** A streak only counts as alive if the last finished day is today or yesterday. */
export function liveStreak(s: Streak, today: string): number {
  return s.last === today || s.last === addDays(today, -1) ? s.current : 0;
}
