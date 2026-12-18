import './style.css';
import { dayKey, formatCountdown, msUntilMidnight, puzzleNumber } from './date';
import {
  advance, guess, isAnswered, liveStreak, mistakes, newRound, rank, score, shareText, updateStreak,
} from './game';
import { loadPuzzle, preload } from './puzzle';
import { percentileBeaten, stats } from './stats';
import { storage } from './storage';
import type { Puzzle, Round } from './types';

const LAUNCH_DATE = import.meta.env.VITE_LAUNCH_DATE ?? '2026-12-18';
const SITE_URL = (import.meta.env.VITE_SITE_URL ?? location.origin).replace(/^https?:\/\//, '');

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let puzzle: Puzzle;
let round: Round;
let num = 1;

async function boot() {
  const today = dayKey(new Date());
  try {
    puzzle = await loadPuzzle(today);
  } catch (err) {
    console.error(err);
    $('status').textContent = "Couldn't load today's images. Please try again in a moment.";
    return;
  }
  num = puzzleNumber(LAUNCH_DATE, puzzle.date);
  const date = new Date(`${puzzle.date}T12:00:00`);
  $('meta').textContent = `#${num} · ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  renderCredits();
  preload(puzzle.images.map((i) => i.src));

  const saved = storage.round();
  round = saved && saved.date === puzzle.date && !saved.practice ? saved : newRound(puzzle);
  $('status').hidden = true;

  if (!localStorage.getItem('unreal.seenHelp')) {
    localStorage.setItem('unreal.seenHelp', '1');
    $<HTMLDialogElement>('help').showModal();
  }
  render();
}

function render() {
  if (round.current >= round.order.length) return renderEnd();
  const img = puzzle.images[round.order[round.current]];
  const answered = isAnswered(round);
  $('game').hidden = false;
  $('end').hidden = true;

  const el = $<HTMLImageElement>('img');
  if (el.getAttribute('src') !== img.src) el.src = img.src;
  el.alt = `Image ${round.current + 1} of ${round.order.length}`;

  $('dots').innerHTML = round.order
    .map((_, k) => {
      const cls = k < round.answers.length ? (round.answers[k] ? 'ok' : 'bad') : k === round.current ? 'now' : '';
      return `<i class="${cls}"></i>`;
    })
    .join('');

  $('fig').classList.toggle('revealed', answered);
  $('pick').hidden = answered;
  $('bNext').hidden = !answered;
  $('q').textContent = answered
    ? `Image ${round.current + 1} of ${round.order.length}`
    : 'Real photo or AI-generated?';

  if (answered) {
    const ok = round.answers[round.current];
    $('vTitle').textContent = `${ok ? 'Correct.' : 'Wrong.'} ${img.ai ? 'It’s AI.' : 'It’s real.'}`;
    $('vNote').textContent = img.note + (img.credit ? ` Photo: ${img.credit}.` : '');
    const tag = $('tag');
    tag.textContent = img.ai ? 'AI' : 'REAL';
    tag.style.background = img.ai ? 'var(--ai)' : 'var(--real)';
    $('bNext').focus();
  }
}

function onGuess(pickedAi: boolean) {
  if (!guess(round, puzzle, pickedAi)) return;
  if (!round.answers[round.current]) {
    const fig = $('fig');
    fig.classList.remove('shake');
    void fig.offsetWidth;
    fig.classList.add('shake');
  }
  save();
  render();
}

function onNext() {
  if (!advance(round)) return;
  save();
  render();
}

function save() {
  if (!round.practice) storage.saveRound(round);
}

function renderEnd() {
  const points = score(round);
  const total = round.order.length;
  const today = dayKey(new Date());

  if (!round.practice && !round.recorded) {
    storage.saveScore(round.date, points);
    storage.saveStreak(updateStreak(storage.streak(), round.date));
    round.recorded = true;
    save();
    stats
      .submit({ date: round.date, playerId: storage.playerId(), score: points, answers: round.answers })
      .catch(console.error);
  }

  $('game').hidden = true;
  $('end').hidden = false;
  $('score').textContent = `${points}/${total}`;
  $('rank').textContent = rank(points, total);

  const { fooledByAi, doubtedReal } = mistakes(round, puzzle);
  $('summary').textContent = round.practice
    ? 'Practice round, not counted.'
    : fooledByAi || doubtedReal
      ? `You took ${fooledByAi} AI image${fooledByAi === 1 ? '' : 's'} for real and doubted ${doubtedReal} real photo${doubtedReal === 1 ? '' : 's'}.`
      : 'Not a single image fooled you.';

  $('share').textContent = shareText(num, round, SITE_URL);

  const streak = storage.streak();
  $('sStreak').textContent = String(liveStreak(streak, today) || (streak.last === round.date ? streak.current : 0));
  $('sBest').textContent = String(streak.best);
  const hist = Object.values(storage.history());
  $('sAvg').textContent = hist.length ? (hist.reduce((a, b) => a + b, 0) / hist.length).toFixed(1) : '–';

  $('review').innerHTML = round.order
    .map((idx, k) => {
      const im = puzzle.images[idx];
      return `<div><img src="${im.src}" alt="" loading="lazy"><s style="background:${im.ai ? 'var(--ai)' : 'var(--real)'}">${im.ai ? 'AI' : 'Real'}${round.answers[k] ? '' : ' ✗'}</s></div>`;
    })
    .join('');

  tickCountdown();
  if (!round.practice) showComparison(points);
}

async function showComparison(points: number) {
  const day = await stats.get(round.date).catch(() => null);
  const pct = day && percentileBeaten(day, points);
  if (pct == null) return;
  $('compare').hidden = false;
  $('compare').textContent = `You did better than ${pct}% of players today.`;
}

let countdownTimer: number | undefined;
function tickCountdown() {
  clearTimeout(countdownTimer);
  const ms = msUntilMidnight(new Date());
  $('next').textContent = `New images in ${formatCountdown(ms)}.`;
  if (ms <= 0) location.reload();
  else countdownTimer = window.setTimeout(tickCountdown, Math.min(ms, 30_000));
}

async function onShare() {
  const text = shareText(num, round, SITE_URL);
  const btn = $('bShare');
  if (navigator.share && matchMedia('(hover: none)').matches) {
    try {
      await navigator.share({ text });
      return;
    } catch {
      /* cancelled or unsupported: fall back to copying */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied!';
  } catch {
    btn.textContent = 'Select the text above to copy';
  }
  setTimeout(() => (btn.textContent = 'Share result'), 2000);
}

function renderCredits() {
  const real = puzzle.images.filter((i) => !i.ai && i.credit);
  const ul = $('credits');
  ul.replaceChildren(
    ...real.map((i) => {
      const li = document.createElement('li');
      li.textContent = i.credit!;
      return li;
    }),
  );
}

$('bReal').addEventListener('click', () => onGuess(false));
$('bAi').addEventListener('click', () => onGuess(true));
$('bNext').addEventListener('click', onNext);
$('bShare').addEventListener('click', onShare);
$('bPractice').addEventListener('click', () => {
  round = newRound(puzzle, true);
  render();
});
$('bHelp').addEventListener('click', () => $<HTMLDialogElement>('help').showModal());
$('bAbout').addEventListener('click', () => $<HTMLDialogElement>('about').showModal());

addEventListener('keydown', (e) => {
  if (!round || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
  const k = e.key.toLowerCase();
  if (k === 'r' || k === 'arrowleft') onGuess(false);
  else if (k === 'a' || k === 'arrowright') onGuess(true);
  else if (k === 'enter' || k === ' ') onNext();
});

boot();
