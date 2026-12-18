import type { Round, Streak } from './types';

const PREFIX = 'unreal.';

function get<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function set(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* private mode or quota: the game still works, just without persistence */
  }
}

export const storage = {
  round: () => get<Round | null>('round', null),
  saveRound: (r: Round) => set('round', r),
  /** Score per puzzle date. */
  history: () => get<Record<string, number>>('history', {}),
  saveScore(date: string, points: number) {
    const h = this.history();
    if (!(date in h)) {
      h[date] = points;
      set('history', h);
    }
  },
  streak: () => get<Streak>('streak', { last: '', current: 0, best: 0 }),
  saveStreak: (s: Streak) => set('streak', s),
  /** Anonymous id, sent with results once a backend exists. */
  playerId(): string {
    let id = get<string | null>('player', null);
    if (!id) {
      id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
      set('player', id);
    }
    return id;
  },
};
