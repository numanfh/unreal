/**
 * Global stats: "86% said AI" per image and "better than 72% of players" at the end.
 * The game only talks to the StatsProvider interface. With VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY set it uses Supabase, otherwise nothing is sent or shown.
 */
export interface ResultPayload {
  date: string;
  playerId: string;
  score: number;
  /** Per image in puzzle order: true if the player picked "AI". */
  picks: boolean[];
}

export interface DayStats {
  players: number;
  /** Count of players per score 0..10. */
  distribution: number[];
  /** Per image in puzzle order: share of players who picked "AI", 0..1. */
  aiShare: number[];
}

export interface StatsProvider {
  submit(result: ResultPayload): Promise<void>;
  get(date: string): Promise<DayStats | null>;
}

/** Below this many finished rounds the numbers are too noisy to show. */
export const MIN_PLAYERS = 10;

export const noStats: StatsProvider = {
  async submit() {},
  async get() {
    return null;
  },
};

export function supabaseStats(url: string, anonKey: string, fetchImpl: typeof fetch = fetch): StatsProvider {
  // New-style keys (sb_publishable_...) are not JWTs and must only go in the apikey header;
  // sending them as a Bearer token makes Supabase reject the request. Legacy anon keys (JWTs) need both.
  const headers: Record<string, string> = { apikey: anonKey, 'Content-Type': 'application/json' };
  if (anonKey.startsWith('eyJ')) headers.Authorization = `Bearer ${anonKey}`;
  // Accept the project URL with or without the "/rest/v1" API path that Supabase shows in some places.
  const base = url.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const rpc = async (fn: string, body: unknown) => {
    const res = await fetchImpl(`${base}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${fn}: HTTP ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  };
  return {
    async submit(r) {
      await rpc('submit_result', { p_day: r.date, p_player: r.playerId, p_score: r.score, p_picks: r.picks });
    },
    async get(date) {
      const d = await rpc('day_stats', { p_day: date });
      if (!d) return null;
      return { players: d.players ?? 0, distribution: d.distribution ?? [], aiShare: d.ai_share ?? [] };
    },
  };
}

/** Percentage of players with a strictly lower score, or null if too few players. */
export function percentileBeaten(stats: DayStats, points: number): number | null {
  if (stats.players < MIN_PLAYERS) return null;
  const below = stats.distribution.slice(0, points).reduce((a, b) => a + b, 0);
  return Math.round((below / stats.players) * 100);
}

/** "86% said AI" style line for one image, or null if too few players. */
export function crowdLine(stats: DayStats | null, imageIndex: number): string | null {
  if (!stats || stats.players < MIN_PLAYERS) return null;
  const share = stats.aiShare[imageIndex];
  if (share == null) return null;
  const ai = Math.round(share * 100);
  return ai >= 50 ? `${ai}% of players said AI` : `${100 - ai}% of players said real`;
}

const env = import.meta.env;
export const stats: StatsProvider =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
    ? supabaseStats(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    : noStats;
