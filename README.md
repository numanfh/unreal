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
- every real photo has a `credit`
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
  stats.ts      StatsProvider interface for global stats ("better than 72% of players")
  types.ts
```

### Adding a backend

`src/stats.ts` defines a `StatsProvider` with `submit(result)` and `get(date)`. The UI already submits each finished
round and shows "You did better than X% of players today" as soon as `get` returns data (with at least 20 players).
Plugging in Supabase means implementing that interface and exporting it as `stats`; nothing else changes.

## Known limits

- Answers are in the puzzle JSON, so a determined player can look them up. Moving the answers behind the backend
  (check each guess server-side) fixes that once the backend exists.
- The current images are 256 px placeholders from the prototype. Production images should be at least 1080 px.

## Credits

Font: [Archivo](https://fonts.google.com/specimen/Archivo) (SIL Open Font License), self-hosted so no data goes to Google.
