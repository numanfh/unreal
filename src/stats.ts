/**
 * Global stats ("you beat 72% of players"). The game only talks to this interface,
 * so a Supabase (or any other) backend can be plugged in without touching the UI.
 */
export interface ResultPayload {
  date: string;
  playerId: string;
  score: number;
  /** Per image in play order: true if correct. */
  answers: boolean[];
}

export interface DayStats {
  players: number;
  /** Count of players per score 0..10. */
  distribution: number[];
  /** Share of players per image (puzzle index) that guessed correctly, 0..1. */
  imageAccuracy?: number[];
}

export interface StatsProvider {
  submit(result: ResultPayload): Promise<void>;
  get(date: string): Promise<DayStats | null>;
}

/** Default until a backend exists: nothing is sent, no comparison is shown. */
export const noStats: StatsProvider = {
  async submit() {},
  async get() {
    return null;
  },
};

/** Percentage of other players with a strictly lower score. */
export function percentileBeaten(stats: DayStats, points: number): number | null {
  if (stats.players < 20) return null; // too few players for a meaningful number
  const below = stats.distribution.slice(0, points).reduce((a, b) => a + b, 0);
  return Math.round((below / stats.players) * 100);
}

export const stats: StatsProvider = noStats;
