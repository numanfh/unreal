-- Unreal: one row per player per daily puzzle.
-- Run this once in the Supabase SQL editor (or with `supabase db push`).

create table if not exists public.results (
  id          bigint generated always as identity primary key,
  day         date        not null,
  player_id   uuid        not null,
  score       smallint    not null check (score between 0 and 10),
  -- What the player picked per image, in puzzle order: true = "AI".
  picks       boolean[]   not null check (cardinality(picks) = 10),
  created_at  timestamptz not null default now(),
  unique (day, player_id)
);

create index if not exists results_day_idx on public.results (day);

-- Nobody reads or writes the table directly; everything goes through the two functions below.
alter table public.results enable row level security;
revoke all on public.results from anon, authenticated;

-- Store a finished round. A second submit for the same day is ignored.
-- The day must be today or yesterday (UTC +-14h covers every time zone).
create or replace function public.submit_result(p_day date, p_player uuid, p_score smallint, p_picks boolean[])
returns void
language sql
security definer
set search_path = public
as $$
  insert into results (day, player_id, score, picks)
  select p_day, p_player, p_score, p_picks
  where p_day between (now() at time zone 'UTC' - interval '14 hours')::date
                  and (now() at time zone 'UTC' + interval '14 hours')::date
  on conflict (day, player_id) do nothing;
$$;

-- Aggregates for one day:
--   players       number of finished rounds
--   distribution  players per score 0..10
--   ai_share      per image (puzzle order): share of players who picked "AI", 0..1
create or replace function public.day_stats(p_day date)
returns json
language sql
stable
security definer
set search_path = public
as $$
  with r as (select score, picks from results where day = p_day)
  select json_build_object(
    'players', (select count(*) from r),
    'distribution', (
      select json_agg(coalesce(c, 0) order by s)
      from generate_series(0, 10) s
      left join (select score, count(*) c from r group by score) x on x.score = s
    ),
    'ai_share', (
      select json_agg(coalesce(share, 0) order by i)
      from generate_series(1, 10) i
      left join lateral (
        select avg(case when picks[i] then 1.0 else 0.0 end)::float as share from r
      ) y on true
    )
  );
$$;

revoke all on function public.submit_result(date, uuid, smallint, boolean[]) from public;
revoke all on function public.day_stats(date) from public;
grant execute on function public.submit_result(date, uuid, smallint, boolean[]) to anon, authenticated;
grant execute on function public.day_stats(date) to anon, authenticated;

-- Make the API pick up the new functions right away (otherwise calls can return 404 for a while).
notify pgrst, 'reload schema';
