import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, formatCountdown, puzzleNumber } from './date';
import { advance, guess, isAnswered, liveStreak, mistakes, newRound, rank, score, shareText, updateStreak } from './game';
import { pickDate } from './puzzle';
import { crowdLine, percentileBeaten, supabaseStats } from './stats';
import type { Puzzle } from './types';

const puzzle: Puzzle = {
  date: '2026-12-18',
  images: Array.from({ length: 10 }, (_, i) => ({ src: `/img/${i}.jpg`, ai: i % 2 === 1, note: 'n' })),
};

describe('round', () => {
  it('plays a full round in puzzle order', () => {
    const r = newRound(puzzle);
    expect(r.order).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (let i = 0; i < 10; i++) {
      expect(guess(r, puzzle, i < 5 ? i % 2 === 1 : false)).toBe(true);
      expect(isAnswered(r)).toBe(true);
      expect(guess(r, puzzle, true)).toBe(false); // no double answers
      advance(r);
    }
    expect(score(r)).toBe(7); // images 5,7,9 are AI but were called real
    expect(mistakes(r, puzzle)).toEqual({ fooledByAi: 3, doubtedReal: 0 });
    expect(shareText(1, r, 'https://unreal.day')).toBe('Unreal #1 7/10\n🟩🟩🟩🟩🟩🟥🟩🟥🟩🟥\nhttps://unreal.day');
  });

  it('cannot advance before answering', () => {
    const r = newRound(puzzle);
    expect(advance(r)).toBe(false);
    expect(r.current).toBe(0);
  });

  it('shuffles practice rounds', () => {
    const r = newRound(puzzle, true, () => 0);
    expect(r.order).not.toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...r.order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('ranks scores', () => {
    expect(rank(10, 10)).toBe('Unfoolable');
    expect(rank(5, 10)).toBe('Coin flip');
    expect(rank(0, 10)).toBe('Fully deceived');
  });
});

describe('streak', () => {
  it('counts consecutive days and resets after a gap', () => {
    let s = { last: '', current: 0, best: 0 };
    s = updateStreak(s, '2026-12-30');
    s = updateStreak(s, '2026-12-31');
    s = updateStreak(s, '2027-01-01');
    expect(s).toEqual({ last: '2027-01-01', current: 3, best: 3 });
    expect(updateStreak(s, '2027-01-01')).toBe(s);
    s = updateStreak(s, '2027-01-03');
    expect(s).toEqual({ last: '2027-01-03', current: 1, best: 3 });
    expect(liveStreak(s, '2027-01-04')).toBe(1);
    expect(liveStreak(s, '2027-01-05')).toBe(0);
  });
});

describe('dates', () => {
  it('numbers puzzles from launch day across DST and year ends', () => {
    expect(puzzleNumber('2026-12-18', '2026-12-18')).toBe(1);
    expect(puzzleNumber('2026-12-18', '2027-01-01')).toBe(15);
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(formatCountdown(61 * 6e4 + 1)).toBe('1h 2m');
  });

  it('falls back to the latest past puzzle', () => {
    expect(pickDate(['2026-12-20', '2026-12-18', '2026-12-19'], '2026-12-19')).toBe('2026-12-19');
    expect(pickDate(['2026-12-18'], '2026-12-25')).toBe('2026-12-18');
    expect(pickDate(['2026-12-18'], '2026-12-17')).toBeUndefined();
  });
});

describe('stats', () => {
  it('computes the share of players beaten', () => {
    const distribution = [0, 0, 0, 0, 0, 10, 10, 10, 10, 5, 5];
    expect(percentileBeaten({ players: 50, distribution, aiShare: [] }, 7)).toBe(40);
    expect(percentileBeaten({ players: 5, distribution, aiShare: [] }, 7)).toBeNull();
  });

  it('describes what the crowd picked per image', () => {
    const s = { players: 50, distribution: [], aiShare: [0.86, 0.3, 0.5] };
    expect(crowdLine(s, 0)).toBe('86% of players said AI');
    expect(crowdLine(s, 1)).toBe('70% of players said real');
    expect(crowdLine(s, 2)).toBe('50% of players said AI');
    expect(crowdLine({ ...s, players: 3 }, 0)).toBeNull();
    expect(crowdLine(null, 0)).toBeNull();
  });

  it('talks to Supabase RPC endpoints', async () => {
    const calls: [string, RequestInit][] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      const body = url.endsWith('day_stats') ? '{"players":12,"distribution":[1,2],"ai_share":[0.5]}' : '';
      return new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
    const p = supabaseStats('https://x.supabase.co/', 'key', fake);
    await p.submit({ date: '2026-12-18', playerId: 'id', score: 7, picks: [true] });
    expect(calls[0][0]).toBe('https://x.supabase.co/rest/v1/rpc/submit_result');
    expect(JSON.parse(String(calls[0][1].body))).toEqual({ p_day: '2026-12-18', p_player: 'id', p_score: 7, p_picks: [true] });
    expect(await p.get('2026-12-18')).toEqual({ players: 12, distribution: [1, 2], aiShare: [0.5] });
    expect(calls[0][1].headers).toEqual({ apikey: 'key', 'Content-Type': 'application/json' });

    // A URL copied with the API path still works.
    calls.length = 0;
    await supabaseStats(' https://x.supabase.co/rest/v1/ ', 'key', fake).get('2026-12-18');
    expect(calls[0][0]).toBe('https://x.supabase.co/rest/v1/rpc/day_stats');

    // Legacy JWT anon keys also go in the Authorization header.
    calls.length = 0;
    await supabaseStats('https://x.supabase.co', 'eyJabc', fake).get('2026-12-18');
    expect((calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer eyJabc');
  });
});
