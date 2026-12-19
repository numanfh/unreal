# Unreal

A daily web game: ten images a day, decide for each one whether it's a **real photo or AI-generated**.
Instant feedback after every pick, a score out of ten, a streak and a spoiler-free emoji result to share.

## Run it

```bash
npm install
npm run dev      # local dev server
npm test         # unit tests (game logic, dates, streaks)
npm run build    # type check + puzzle validation + production build into dist/
```

Node 20+ required.

## Deploy (Vercel)

Import the repo in Vercel. `vercel.json` sets the build command, output folder and cache headers, so no extra settings are needed.
Optional environment variables are listed in `.env.example`.

## Adding a day

Each day is one JSON file plus its images:

```
public/puzzles/index.json          # list of all available dates
public/puzzles/2026-12-19.json     # the puzzle for that local date
public/img/2026-12-19/01.jpg ...   # its 10 images
```

```json
{
  "date": "2026-12-19",
  "images": [
    { "src": "/img/2026-12-19/01.jpg", "ai": false, "note": "Shown after the guess.", "credit": "Photographer / license" },
    { "src": "/img/2026-12-19/02.jpg", "ai": true,  "note": "What gives it away." }
  ]
}
```

Rules, checked by `npm run build` (`scripts/validate-puzzles.mjs`):

- exactly 10 images, 5 real and 5 AI, in the order they are played
- every real photo has a `credit` (author + license); add `creditUrl` with the source page for CC BY photos
- all 10 images should have the same size and compression (1024×1024 JPEG), otherwise sharpness gives the answer away
- file names must not reveal the answer (use `01.jpg` … `10.jpg`)
- the date must be listed in `index.json`

The day switches at local midnight for each player. If a date has no puzzle yet, the latest earlier puzzle is shown,
so the site never breaks when content runs out. Puzzle numbers count from `VITE_LAUNCH_DATE` (#1).

## Structure

```
src/
  main.ts       UI and event handling
  game.ts       pure game logic: rounds, scoring, ranks, share text, streaks
  date.ts       local-day helpers and puzzle numbering
  puzzle.ts     loads today's puzzle
  storage.ts    localStorage (progress, history, streak, anonymous player id)
  stats.ts      global stats: StatsProvider interface + Supabase implementation
  types.ts
```

### Global stats (Supabase)

After each guess players see what everyone else picked ("86% of players said AI"), and at the end
"You did better than X% of N players today" with a score chart. Numbers appear once at least 10 players
finished the day. Without Supabase configured the game simply shows none of this.

Setup, once:

1. Create a free project on [supabase.com](https://supabase.com).
2. Open the SQL editor, paste `supabase/migrations/001_results.sql` and run it.
3. In Vercel, add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (Supabase: Project Settings > API) and redeploy.

The anon key is public by design. The table itself is locked (row level security, no grants); the browser can only
call two functions: `submit_result` (one result per player and day, only for today) and `day_stats` (aggregates).
The game talks to the backend only through `StatsProvider` in `src/stats.ts`.

## Known limits

- Answers are in the puzzle JSON, so a determined player can look them up, and the server can't verify a submitted
  score. Checking each guess server-side fixes both; worth doing once there is traffic.
- The anonymous player id lives in localStorage, so clearing it lets someone submit again.

## Credits

Font: [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License), self-hosted so no data goes to Google.
