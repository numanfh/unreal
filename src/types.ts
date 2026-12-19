export interface PuzzleImage {
  /** Public path or absolute URL of the image. */
  src: string;
  /** Optional larger version for the full-screen view. Falls back to src. */
  full?: string;
  /** true = AI-generated, false = real photo. */
  ai: boolean;
  /** Shown after the guess: what gives it away / where the photo comes from. */
  note: string;
  /** Attribution for real photos (license, author). */
  credit?: string;
  /** Link to the source page with the license (required for CC BY photos). */
  creditUrl?: string;
}

export interface Puzzle {
  /** Local calendar day this puzzle belongs to, YYYY-MM-DD. */
  date: string;
  images: PuzzleImage[];
}

/** Progress of one round, persisted so a reload continues where the player left off. */
export interface Round {
  date: string;
  /** Indices into puzzle.images in play order. */
  order: number[];
  /** Per answered image: true if the guess was correct. */
  answers: boolean[];
  /** Per answered image: what the player picked (true = AI). */
  picks: boolean[];
  /** Index of the image currently on screen. */
  current: number;
  practice: boolean;
  recorded: boolean;
  /** True once the result reached the stats backend. */
  submitted?: boolean;
}

export interface Streak {
  last: string;
  current: number;
  best: number;
}
