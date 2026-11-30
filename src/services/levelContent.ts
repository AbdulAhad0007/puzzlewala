/**
 * Turns an existing puzzle into a playable level for a given age group. All three modes share
 * the same puzzle catalogue and level ids, so progress, stars and badges are shared too.
 */
import {
  configFor, easyBoardFor, numberPresentationFor, NUMBER_IMAGE_LEVEL_MAX,
  type GameMode, type NumberPresentation,
} from '../config/ageGroups';
import { FIRST_SOLVE_COINS_VALUE, REPLAY_COINS_VALUE } from '../constants/rewards';
import { numberPuzzles, SETS, type Puzzle, type SetId, type SpeechLang } from '../data/puzzles';
import type { AgeGroup } from '../types/profile';
import { numberToWords, spellAndSpeak } from '../utils/numberWords';

const PICTURE_WORD_SETS = new Set<SetId>([
  'animals', 'vehicles', 'fruits', 'vegetables', 'birds', 'sea', 'shapes', 'colors',
]);

export interface AnswerOption {
  puzzleId: string;
  /** The name shown under the picture, e.g. "Apple" or "7". */
  label: string;
  /** The picture, or null when the level is number-only. */
  emoji: string | null;
  /** How many copies of the picture to draw (counting levels). */
  count: number;
  /** Numeral to draw instead of a picture, for number-only levels. */
  numeral: string | null;
  correct: boolean;
}

export interface LevelContent {
  levelNumber: number;
  ageGroup: AgeGroup;
  mode: GameMode;
  category: Puzzle['setId'];
  /** What the child hears and sees, e.g. "A for Apple". */
  question: string;
  correctAnswer: string;
  answerOptions: AnswerOption[];
  /** Image for the level, or null for number-only levels: they never need an image. */
  image: { emoji: string; count: number } | null;
  presentation: NumberPresentation;
  audio: { text: string; lang: SpeechLang };
  /** 1 = easiest. Only meaningful for puzzle modes. */
  puzzleDifficulty: number;
  /** Pieces the child places. 0 in Listen & Learn; null when the original jigsaw decides. */
  missingPieces: number | null;
  rewards: { firstSolveCoins: number; replayCoins: number; maxStars: number };
}

/** 1-based position of a puzzle in its set: its level number. */
export function levelNumberOf(puzzle: Puzzle): number {
  return SETS[puzzle.setId].puzzles.findIndex((p) => p.id === puzzle.id) + 1;
}

/** The word a child should learn from a puzzle: "Apple" from "A for Apple", "आम" from "आ से आम". */
export function answerLabel(puzzle: Puzzle): string {
  if (puzzle.setId === 'numbers') return puzzle.short;
  const forMatch = puzzle.title.match(/ for (.+)$/);
  if (forMatch) return forMatch[1];
  const seMatch = puzzle.title.match(/ से (.+)$/);
  if (seMatch) return seMatch[1];
  return puzzle.title;
}

function questionFor(puzzle: Puzzle): string {
  switch (puzzle.setId) {
    case 'alphabet': case 'hindi': case 'vyanjan': case 'numbers':
      return puzzle.speak;
    case 'colors':
      return `Find ${puzzle.title}!`;
    case 'words':
      return puzzle.title;
    default:
      return `Find the ${puzzle.title}!`;
  }
}

/**
 * A wrong answer that is clearly different from the right one, but from the same topic.
 * Counting levels pick another counting level at least 2 apart, so the groups look different.
 * Number-only levels pick a nearby number, so the child must read the digits.
 */
export function pickDistractors(puzzle: Puzzle, howMany: number, random: () => number = Math.random): Puzzle[] {
  const set = SETS[puzzle.setId].puzzles;
  let pool: Puzzle[];
  if (puzzle.setId === 'numbers') {
    const n = levelNumberOf(puzzle);
    if (numberPresentationFor(n) === 'image') {
      pool = numberPuzzles.slice(0, NUMBER_IMAGE_LEVEL_MAX).filter((p) => Math.abs(levelNumberOf(p) - n) >= 2);
      // Small numbers: stay within 1–10 so both groups are easy to count.
      if (n <= 10) pool = pool.filter((p) => levelNumberOf(p) <= 10);
    } else {
      const near = [-10, -5, -2, -1, 1, 2, 5, 10].map((d) => n + d).filter((m) => m > NUMBER_IMAGE_LEVEL_MAX && m <= numberPuzzles.length);
      pool = near.map((m) => numberPuzzles[m - 1]);
    }
  } else {
    // Different picture and different word, so the choice is never ambiguous.
    pool = set.filter((p) => p.id !== puzzle.id && p.emoji !== puzzle.emoji && answerLabel(p) !== answerLabel(puzzle));
  }
  const picked: Puzzle[] = [];
  const left = [...pool];
  while (picked.length < howMany && left.length) {
    const i = Math.floor(random() * left.length) % left.length;
    picked.push(left.splice(i, 1)[0]);
  }
  return picked;
}

export function buildLevelContent(puzzle: Puzzle, ageGroup: AgeGroup, random: () => number = Math.random): LevelContent {
  const cfg = configFor(ageGroup);
  const levelNumber = levelNumberOf(puzzle);
  const isToddlerNumber = cfg.mode === 'listen_and_learn' && puzzle.setId === 'numbers';
  const presentation: NumberPresentation = isToddlerNumber ? 'number' : (puzzle.presentation ?? 'image');
  const toddlerNumberWord = isToddlerNumber ? numberToWords(levelNumber) : '';
  const question = isToddlerNumber ? toddlerNumberWord : questionFor(puzzle);
  const audioText = cfg.mode === 'listen_and_learn'
    ? isToddlerNumber
      ? spellAndSpeak(toddlerNumberWord)
      : PICTURE_WORD_SETS.has(puzzle.setId)
        ? spellAndSpeak(puzzle.title)
        : puzzle.speak
    : cfg.mode === 'easy_puzzle'
      ? PICTURE_WORD_SETS.has(puzzle.setId)
        ? spellAndSpeak(puzzle.title)
        : puzzle.speak
      : question;

  const answerOptions: AnswerOption[] = [];
  // Age 2-4 ("Watch & Learn") displays the animated character writing + bouncing image directly
  // without multiple-choice quiz cards, so answerOptions stays empty for 'listen_and_learn'.

  let missingPieces: number | null = null;
  let puzzleDifficulty = 1;
  if (cfg.mode === 'listen_and_learn') missingPieces = 0;
  if (cfg.mode === 'easy_puzzle') {
    missingPieces = easyBoardFor(levelNumber, random).missing;
    puzzleDifficulty = missingPieces;
  }
  // The original jigsaw: 5–7 pieces chosen by utils/jigsaw randomBoard().
  if (cfg.mode === 'advanced_puzzle') puzzleDifficulty = 3;

  return {
    levelNumber,
    ageGroup,
    mode: cfg.mode,
    category: puzzle.setId,
    question,
    correctAnswer: isToddlerNumber ? toddlerNumberWord : answerLabel(puzzle),
    answerOptions,
    image: presentation === 'number' || !puzzle.emoji ? null : { emoji: puzzle.emoji, count: Math.max(1, puzzle.emojiCount) },
    presentation,
    audio: { text: audioText, lang: puzzle.lang },
    puzzleDifficulty,
    missingPieces,
    rewards: { firstSolveCoins: FIRST_SOLVE_COINS_VALUE, replayCoins: REPLAY_COINS_VALUE, maxStars: 3 },
  };
}
