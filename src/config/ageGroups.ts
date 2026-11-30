/**
 * Everything that differs between age groups lives here, so gameplay code asks the config
 * instead of checking ages itself. Change difficulty by editing these tables.
 */
import type { AgeGroup } from '../types/profile';

export type GameMode = 'listen_and_learn' | 'easy_puzzle' | 'advanced_puzzle';

export interface AgeGroupConfig {
  mode: GameMode;
  /** Shown on the age picker and the Home screen. */
  emoji: string;
  puzzleEnabled: boolean;
  audioEnabled: boolean;
  /** Listen & Learn: how many pictures the child chooses between. */
  answerOptions?: number;
  /** Easy puzzle: the fewest and most pieces a child ever has to place. */
  minMissingPieces?: number;
  maxMissingPieces?: number;
  /** Easy puzzle: drop tolerance in px. Bigger is more forgiving for small hands. */
  snapThreshold?: number;
  /** Easy puzzle: how clearly the picture shows through the empty board (0–1). */
  ghostOpacity?: number;
  /** Advanced puzzle: run the original PuzzleWala jigsaw, untouched. */
  useExistingGameplay?: boolean;
}

export const ageGroupConfig: Record<AgeGroup, AgeGroupConfig> = {
  '2-4': {
    mode: 'listen_and_learn',
    emoji: '✏️',
    puzzleEnabled: false,
    audioEnabled: true,
    answerOptions: 0,
  },
  '4-5': {
    mode: 'easy_puzzle',
    emoji: '🧩',
    puzzleEnabled: true,
    audioEnabled: true,
    minMissingPieces: 1,
    maxMissingPieces: 4,
    snapThreshold: 56,
    ghostOpacity: 0.35,
  },
  '5-7': {
    mode: 'advanced_puzzle',
    emoji: '🚀',
    puzzleEnabled: true,
    audioEnabled: true,
    useExistingGameplay: true,
  },
};

/** A child with no age group yet (should not happen after onboarding) gets the original game. */
export const DEFAULT_AGE_GROUP: AgeGroup = '5-7';

export function configFor(group: AgeGroup | null | undefined): AgeGroupConfig {
  return ageGroupConfig[group ?? DEFAULT_AGE_GROUP];
}

export const gameModeFor = (group: AgeGroup | null | undefined): GameMode => configFor(group).mode;

// ---- Easy puzzle (ages 4–5) ----

export interface EasyPuzzleStage {
  /** First and last level (1-based, inclusive) of this stage. `to: null` means "and beyond". */
  from: number;
  to: number | null;
  minMissing: number;
  maxMissing: number;
  /** Board size. Few, large pieces: 2×2 pieces are the easiest to see and drag. */
  cols: number;
  rows: number;
}

/**
 * Missing pieces per level. Matches the agreed progression:
 *  1–10 → 1 piece, 11–20 → 1 or 2, 21–30 → 2, 31+ → slowly more, on a slightly bigger board.
 */
export const EASY_PUZZLE_PROGRESSION: EasyPuzzleStage[] = [
  { from: 1, to: 10, minMissing: 1, maxMissing: 1, cols: 2, rows: 2 },
  { from: 11, to: 20, minMissing: 1, maxMissing: 2, cols: 2, rows: 2 },
  { from: 21, to: 30, minMissing: 2, maxMissing: 2, cols: 2, rows: 2 },
  { from: 31, to: 60, minMissing: 2, maxMissing: 3, cols: 3, rows: 2 },
  { from: 61, to: null, minMissing: 3, maxMissing: 4, cols: 3, rows: 2 },
];

export function easyStageFor(level: number, stages: EasyPuzzleStage[] = EASY_PUZZLE_PROGRESSION): EasyPuzzleStage {
  const lvl = Math.max(1, Math.floor(level));
  return stages.find((s) => lvl >= s.from && (s.to === null || lvl <= s.to)) ?? stages[stages.length - 1];
}

/** How many pieces the child places on this level, kept within the age group's limits. */
export function missingPiecesFor(level: number, random: () => number = Math.random, group: AgeGroup = '4-5'): number {
  const stage = easyStageFor(level);
  const cfg = configFor(group);
  const span = stage.maxMissing - stage.minMissing + 1;
  const picked = stage.minMissing + (Math.floor(random() * span) % span);
  const lo = cfg.minMissingPieces ?? 1;
  // At least one piece always stays on the board, so the picture is never hidden completely.
  const hi = Math.min(cfg.maxMissingPieces ?? picked, stage.cols * stage.rows - 1);
  return Math.min(hi, Math.max(lo, picked));
}

/**
 * An easy board: everything is already in place except a few pieces, so the picture is clear
 * and the child only fills the gaps. Same shape as boardFor() in utils/jigsaw, so the existing
 * JigsawBoard plays it unchanged.
 */
export function easyBoardFor(level: number, random: () => number = Math.random) {
  const stage = easyStageFor(level);
  const total = stage.cols * stage.rows;
  const missing = missingPiecesFor(level, random);
  const ids = Array.from({ length: total }, (_, i) => i);
  // Choose which pieces are missing at random, so replays feel fresh.
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)) % (i + 1);
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const loose = new Set(ids.slice(0, missing));
  return {
    grid: { cols: stage.cols, rows: stage.rows },
    prefilled: Array.from({ length: total }, (_, i) => i).filter((i) => !loose.has(i)),
    missing,
  };
}

// ---- Number levels (all age groups) ----

/** Levels 1–30 teach numbers with counting pictures. */
export const NUMBER_IMAGE_LEVEL_MAX = 30;
/** Number levels run all the way to 1000. From level 31 they show the number only. */
export const NUMBER_LEVEL_MAX = 1000;

export type NumberPresentation = 'image' | 'number';

/** A content rule only: each age group keeps its own gameplay on top of it. */
export const numberPresentationFor = (level: number): NumberPresentation =>
  level <= NUMBER_IMAGE_LEVEL_MAX ? 'image' : 'number';

// ---- Rewards ----

/** Listen & Learn stars: right first time is 3, otherwise 2. Never less: no punishment. */
export const listenStars = (wrongTries: number) => (wrongTries === 0 ? 3 : 2);
