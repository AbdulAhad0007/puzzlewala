import { NUMBER_LEVEL_MAX, numberPresentationFor, type NumberPresentation } from '../config/ageGroups';
import type { AgeGroup } from '../types/profile';
import {
  ANIMALS_50, BIRDS_50, COLORS_50, FRUITS_50, SEA_50, SHAPES_50, VEGETABLES_50, VEHICLES_50,
  type RawPictureItem, type ShapeKind,
} from './pictureSets';

export type SetId =
  | 'alphabet' | 'numbers' | 'animals' | 'fruits' | 'shapes' | 'colors' | 'words' | 'hindi'
  | 'vehicles' | 'vegetables' | 'birds' | 'sea';
export type SpeechLang = 'en-IN' | 'hi-IN';
export type HindiSection = 'swar' | 'vyanjan' | 'samyukt';

export interface Puzzle {
  id: string;
  setId: SetId;
  /** Display name, e.g. "A for Apple". */
  title: string;
  /** Short tile caption, e.g. "A" or "Lion". */
  short: string;
  emoji: string;
  /** How many copies of the emoji the artwork shows. */
  emojiCount: number;
  /** Big glyph painted on the artwork, if any. */
  glyph?: string;
  /** Grouping inside Hindi Aksharmala (Swar, Vyanjan, Samyukt). */
  hindiGroup?: HindiSection;
  /** Text read aloud by the speaker button. */
  speak: string;
  /** Sound the letter makes, shown on the completion screen. */
  phonic?: string;
  lang: SpeechLang;
  /** Artwork background gradient. */
  art: [string, string];
  /** 'number' shows the numeral only, with no picture (number levels 31+). Default 'image'. */
  presentation?: NumberPresentation;
  /** Exact color swatch hex for color cards / shapes. */
  hex?: string;
  /** Crisp geometric vector shape identifier for Shape levels. */
  shapeKind?: ShapeKind;
}

/** The icon for tiles and cards: the picture, or the numeral for number-only levels. */
export const puzzleIcon = (p: Puzzle) => (p.presentation === 'number' ? (p.glyph ?? p.short) : p.emoji);

const ART: [string, string][] = [
  ['#C7E5F7', '#EEF7FD'], ['#FBE3AE', '#FEF7E6'], ['#F8D2E0', '#FDF0F5'],
  ['#C8EEE2', '#F0FAF7'], ['#DFD1F0', '#F7F2FC'],
];
const artFor = (i: number) => ART[i % ART.length];

const ALPHABET: [string, string, string][] = [
  ['Apple', '🍎', '/æ/'], ['Ball', '⚽', '/b/'], ['Cat', '🐱', '/k/'], ['Dog', '🐶', '/d/'],
  ['Elephant', '🐘', '/ɛ/'], ['Fish', '🐟', '/f/'], ['Grapes', '🍇', '/g/'], ['Hat', '🎩', '/h/'],
  ['Ice cream', '🍦', '/aɪ/'], ['Juice', '🧃', '/dʒ/'], ['Kite', '🪁', '/k/'], ['Lion', '🦁', '/l/'],
  ['Mango', '🥭', '/m/'], ['Nest', '🪺', '/n/'], ['Orange', '🍊', '/ɒ/'], ['Parrot', '🦜', '/p/'],
  ['Queen', '👸', '/kw/'], ['Rabbit', '🐰', '/r/'], ['Sun', '☀️', '/s/'], ['Tiger', '🐯', '/t/'],
  ['Umbrella', '☂️', '/ʌ/'], ['Van', '🚐', '/v/'], ['Watch', '⌚', '/w/'], ['Xylophone', '🎶', '/z/'],
  ['Yak', '🐃', '/j/'], ['Zebra', '🦓', '/z/'],
];

export const alphabetPuzzles: Puzzle[] = ALPHABET.map(([word, emoji, phonic], i) => {
  const letter = String.fromCharCode(65 + i);
  return {
    id: `alphabet-${letter}`, setId: 'alphabet', title: `${letter} for ${word}`, short: letter,
    emoji, emojiCount: 1, glyph: letter, speak: `${letter} for ${word}`, phonic, lang: 'en-IN', art: artFor(i),
  };
});

const COUNTING: [string, string][] = [
  ['Sun', '☀️'], ['Puppies', '🐶'], ['Butterflies', '🦋'], ['Balloons', '🎈'], ['Flowers', '🌸'],
  ['Apples', '🍎'], ['Fish', '🐟'], ['Cars', '🚗'], ['Stars', '⭐'], ['Ducks', '🦆'],
];

/**
 * Number levels 1–1000. Levels 1–30 count pictures ("5 Ducks"); from level 31 the level shows
 * the number only, with no image, see numberPresentationFor. Level ids never change, so saved
 * progress for numbers-1 … numbers-100 carries over.
 */
export const numberPuzzles: Puzzle[] = Array.from({ length: NUMBER_LEVEL_MAX }, (_, i) => {
  const n = i + 1;
  const base = { id: `numbers-${n}`, setId: 'numbers' as const, short: String(n), glyph: String(n), lang: 'en-IN' as const, art: artFor(i) };
  if (numberPresentationFor(n) === 'number') {
    return { ...base, title: String(n), emoji: '', emojiCount: 0, speak: String(n), presentation: 'number' as const };
  }
  const [word, emoji] = COUNTING[i % COUNTING.length];
  const name = n > 1 && word === 'Sun' ? 'Suns' : word;
  return { ...base, title: `${n} ${name}`, emoji, emojiCount: n, speak: `${n} ${name}`, presentation: 'image' as const };
});

const named = (setId: SetId, rows: RawPictureItem[]): Puzzle[] =>
  rows.map(({ name, emoji, hex, shapeKind }, i) => ({
    id: `${setId}-${name.toLowerCase().replace(/\s+/g, '-')}`, setId, title: name, short: name, emoji,
    emojiCount: 1, speak: name, lang: 'en-IN' as const, art: artFor(i),
    ...(hex ? { hex } : {}),
    ...(shapeKind ? { shapeKind } : {}),
  }));

export const animalPuzzles = named('animals', ANIMALS_50);
export const fruitPuzzles = named('fruits', FRUITS_50);
export const shapePuzzles = named('shapes', SHAPES_50);
export const colorPuzzles = named('colors', COLORS_50);
export const wordPuzzles: Puzzle[] = named('words', [
  { name: 'CAT', emoji: '🐱' }, { name: 'DOG', emoji: '🐶' }, { name: 'SUN', emoji: '☀️' },
  { name: 'BUS', emoji: '🚌' }, { name: 'HEN', emoji: '🐔' }, { name: 'CUP', emoji: '☕' },
  { name: 'BED', emoji: '🛏️' }, { name: 'PEN', emoji: '🖊️' }, { name: 'FISH', emoji: '🐟' },
  { name: 'STAR', emoji: '⭐' },
]).map((p) => ({ ...p, glyph: p.title, speak: `${p.title.split('').join(', ')}. ${p.title}` }));

type HindiRow = [
  id: string,
  letter: string,
  word: string,
  emoji: string,
  group: HindiSection,
  shapeKind?: ShapeKind,
  hex?: string,
];

/**
 * Complete Hindi Varnmala in Aksharmala: 13 Swar (अ–अः), 33 Vyanjan (क–ह),
 * 4 Samyukt Vyanjan (क्ष–श्र), and 2 Dwigun (ड़, ढ़). Existing hindi-1..11 and vyanjan-1..30
 * IDs are preserved so saved child progress carries over seamlessly.
 */
const HINDI: HindiRow[] = [
  // स्वर (Swar)
  ['hindi-1', 'अ', 'अनानास', '🍍', 'swar'],
  ['hindi-2', 'आ', 'आम', '🥭', 'swar'],
  ['hindi-3', 'इ', 'इंजन', '🚂', 'swar'],
  ['hindi-4', 'ई', 'ईंट', '🧱', 'swar'],
  ['hindi-5', 'उ', 'उल्लू', '🦉', 'swar'],
  ['hindi-6', 'ऊ', 'ऊन', '🧶', 'swar'],
  ['hindi-swar-ri', 'ऋ', 'ऋषि', '🧘', 'swar'],
  ['hindi-7', 'ए', 'एड़ी', '🦶', 'swar'],
  ['hindi-8', 'ऐ', 'ऐनक', '👓', 'swar'],
  ['hindi-9', 'ओ', 'ओला', '🧊', 'swar'],
  ['hindi-10', 'औ', 'औरत', '👩', 'swar'],
  ['hindi-11', 'अं', 'अंगूर', '🍇', 'swar'],
  ['hindi-swar-aha', 'अः', 'प्रातः', '🌅', 'swar'],

  // व्यंजन (Vyanjan)
  ['vyanjan-1', 'क', 'कबूतर', '🕊️', 'vyanjan'],
  ['vyanjan-2', 'ख', 'खरगोश', '🐰', 'vyanjan'],
  ['vyanjan-3', 'ग', 'गाय', '🐄', 'vyanjan'],
  ['vyanjan-4', 'घ', 'घर', '🏠', 'vyanjan'],
  ['hindi-nga', 'ङ', 'रंग', '🎨', 'vyanjan'],
  ['vyanjan-5', 'च', 'चम्मच', '🥄', 'vyanjan'],
  ['vyanjan-6', 'छ', 'छाता', '☂️', 'vyanjan'],
  ['vyanjan-7', 'ज', 'जहाज़', '🚢', 'vyanjan'],
  ['vyanjan-8', 'झ', 'झंडा', '🚩', 'vyanjan'],
  ['hindi-nya', 'ञ', 'मंच', '🎭', 'vyanjan'],
  ['vyanjan-9', 'ट', 'टमाटर', '🍅', 'vyanjan'],
  ['vyanjan-10', 'ठ', 'ठेला', '🛒', 'vyanjan'],
  ['vyanjan-11', 'ड', 'डमरू', '🥁', 'vyanjan'],
  ['vyanjan-12', 'ढ', 'ढोल', '🪘', 'vyanjan'],
  ['hindi-nna', 'ण', 'हिरण', '🦌', 'vyanjan'],
  ['vyanjan-13', 'त', 'तितली', '🦋', 'vyanjan'],
  ['vyanjan-14', 'थ', 'थाली', '🍽️', 'vyanjan'],
  ['vyanjan-15', 'द', 'दवात', '🖋️', 'vyanjan'],
  ['vyanjan-16', 'ध', 'धनुष', '🏹', 'vyanjan'],
  ['vyanjan-17', 'न', 'नल', '🚰', 'vyanjan'],
  ['vyanjan-18', 'प', 'पतंग', '🪁', 'vyanjan'],
  ['vyanjan-19', 'फ', 'फूल', '🌸', 'vyanjan'],
  ['vyanjan-20', 'ब', 'बकरी', '🐐', 'vyanjan'],
  ['vyanjan-21', 'भ', 'भालू', '🐻', 'vyanjan'],
  ['vyanjan-22', 'म', 'मछली', '🐟', 'vyanjan'],
  ['vyanjan-23', 'य', 'यान', '🚀', 'vyanjan'],
  ['vyanjan-24', 'र', 'रस्सी', '🪢', 'vyanjan'],
  ['vyanjan-25', 'ल', 'लट्टू', '🪀', 'vyanjan'],
  ['vyanjan-26', 'व', 'वन', '🌳', 'vyanjan'],
  ['vyanjan-27', 'श', 'शेर', '🦁', 'vyanjan'],
  ['hindi-ssa', 'ष', 'षट्कोण', '🛑', 'vyanjan', 'hexagon', '#7FA8E6'],
  ['vyanjan-28', 'स', 'सेब', '🍎', 'vyanjan'],
  ['vyanjan-29', 'ह', 'हाथी', '🐘', 'vyanjan'],

  // संयुक्त व अतिरिक्त अक्षर (Samyukt & Extra)
  ['hindi-ksha', 'क्ष', 'क्षत्रिय', '🛡️', 'samyukt'],
  ['vyanjan-30', 'त्र', 'त्रिशूल', '🔱', 'samyukt'],
  ['hindi-gya', 'ज्ञ', 'ज्ञानी', '📖', 'samyukt'],
  ['hindi-shra', 'श्र', 'श्रमिक', '👷', 'samyukt'],
  ['hindi-dda', 'ड़', 'सड़क', '🛣️', 'samyukt'],
  ['hindi-ddha', 'ढ़', 'सीढ़ी', '🪜', 'samyukt'],
];

export const hindiPuzzles: Puzzle[] = HINDI.map(([id, letter, word, emoji, hindiGroup, shapeKind, hex], i) => ({
  id,
  setId: 'hindi',
  title: `${letter} से ${word}`,
  short: letter,
  emoji,
  emojiCount: 1,
  glyph: letter,
  hindiGroup,
  speak: `${letter} से ${word}`,
  lang: 'hi-IN',
  art: artFor(i),
  ...(shapeKind ? { shapeKind } : {}),
  ...(hex ? { hex } : {}),
}));

export const vehiclePuzzles = named('vehicles', VEHICLES_50);
export const vegetablePuzzles = named('vegetables', VEGETABLES_50);
export const birdPuzzles = named('birds', BIRDS_50);
export const seaPuzzles = named('sea', SEA_50);

export interface PuzzleSet {
  id: SetId;
  emoji: string;
  color: string;
  soft: string;
  puzzles: Puzzle[];
}

export const SETS: Record<SetId, PuzzleSet> = {
  alphabet: { id: 'alphabet', emoji: '🔤', color: '#72BCE8', soft: '#E4F2FB', puzzles: alphabetPuzzles },
  numbers: { id: 'numbers', emoji: '🔢', color: '#F7C65C', soft: '#FDF3DC', puzzles: numberPuzzles },
  animals: { id: 'animals', emoji: '🦁', color: '#F2A866', soft: '#FDEEDF', puzzles: animalPuzzles },
  fruits: { id: 'fruits', emoji: '🍓', color: '#F095B5', soft: '#FCE8F0', puzzles: fruitPuzzles },
  shapes: { id: 'shapes', emoji: '🔷', color: '#B89AD8', soft: '#F1EBF9', puzzles: shapePuzzles },
  colors: { id: 'colors', emoji: '🎨', color: '#7DD6BE', soft: '#E2F6F0', puzzles: colorPuzzles },
  words: { id: 'words', emoji: '📝', color: '#6CC6D6', soft: '#E0F4F8', puzzles: wordPuzzles },
  hindi: { id: 'hindi', emoji: 'अ', color: '#F2A07A', soft: '#FDECE3', puzzles: hindiPuzzles },
  vehicles: { id: 'vehicles', emoji: '🚂', color: '#7FA8E6', soft: '#E7EEFB', puzzles: vehiclePuzzles },
  vegetables: { id: 'vegetables', emoji: '🥕', color: '#8FD3A0', soft: '#E5F6EA', puzzles: vegetablePuzzles },
  birds: { id: 'birds', emoji: '🦜', color: '#F2BE5C', soft: '#FDF2DC', puzzles: birdPuzzles },
  sea: { id: 'sea', emoji: '🐳', color: '#6CC8D0', soft: '#DFF5F6', puzzles: seaPuzzles },
};

export const PICTURE_WORLDS: SetId[] = ['animals', 'fruits', 'shapes', 'colors'];

/** Sets shown on the Home screen. Everything else lives on the Puzzles screen, never both. */
export const HOME_SETS: SetId[] = ['hindi', 'alphabet', 'numbers', 'animals'];
export const MORE_SETS: SetId[] = ['vehicles', 'fruits', 'vegetables', 'birds', 'sea', 'shapes', 'colors', 'words'];

/** Learning sets a parent or age-group filter switches off. Word Builder is only for ages 5-7. */
export function setEnabled(
  id: SetId,
  c: { phonics: boolean; hindi: boolean; counting: boolean },
  ageGroup?: AgeGroup | null,
): boolean {
  if (id === 'words' && (ageGroup === '2-4' || ageGroup === '4-5')) return false;
  if (id === 'alphabet' || id === 'words') return c.phonics;
  if (id === 'hindi') return c.hindi;
  if (id === 'numbers') return c.counting;
  return true;
}

export function enabledSetIdsFor(
  c: { phonics: boolean; hindi: boolean; counting: boolean },
  ageGroup?: AgeGroup | null,
): SetId[] {
  return [...HOME_SETS, ...MORE_SETS].filter((id) => setEnabled(id, c, ageGroup));
}

export function areAllLevelsCompleted(
  solved: SolvedMap,
  c: { phonics: boolean; hindi: boolean; counting: boolean },
  ageGroup?: AgeGroup | null,
): boolean {
  const sets = enabledSetIdsFor(c, ageGroup);
  if (sets.length === 0) return false;
  return sets.every((id) => solvedCount(id, solved) >= SETS[id].puzzles.length);
}

export function firstStarterPuzzle(
  c: { phonics: boolean; hindi: boolean; counting: boolean },
  ageGroup?: AgeGroup | null,
): Puzzle | undefined {
  const firstId = enabledSetIdsFor(c, ageGroup)[0];
  return firstId ? SETS[firstId].puzzles[0] : undefined;
}

/** Level ranges on the Numbers screen: tens up to 50, then hundreds up to 1000. */
export const NUMBER_RANGES: { key: string; from: number; to: number }[] = [
  ...[1, 11, 21, 31, 41].map((from) => ({ key: `${from}-${from + 9}`, from, to: from + 9 })),
  { key: '51-100', from: 51, to: 100 },
  ...Array.from({ length: (NUMBER_LEVEL_MAX - 100) / 100 }, (_, i) => {
    const from = 101 + i * 100;
    return { key: `${from}-${from + 99}`, from, to: from + 99 };
  }),
];

const BY_ID = new Map(Object.values(SETS).flatMap((s) => s.puzzles).map((p) => [p.id, p]));

export function getPuzzle(id: string): Puzzle {
  const puzzle = BY_ID.get(id);
  if (!puzzle) throw new Error(`Unknown puzzle: ${id}`);
  return puzzle;
}

export function nextPuzzleInSet(id: string): Puzzle | undefined {
  const { puzzles } = SETS[getPuzzle(id).setId];
  return puzzles[puzzles.findIndex((p) => p.id === id) + 1];
}

export type SolvedMap = Record<string, number>;
export type LevelState = 'completed' | 'active' | 'locked';

/** Levels unlock in order: everything solved is completed, the first unsolved is active. */
export function levelState(puzzle: Puzzle, solved: SolvedMap): LevelState {
  if (solved[puzzle.id]) return 'completed';
  return firstOpenPuzzle(puzzle.setId, solved)?.id === puzzle.id ? 'active' : 'locked';
}

export const solvedCount = (setId: SetId, solved: SolvedMap) =>
  SETS[setId].puzzles.filter((p) => solved[p.id]).length;

export const countStars = (solved: SolvedMap) => Object.values(solved).reduce((a, b) => a + b, 0);

export function firstOpenPuzzle(setId: SetId, solved: SolvedMap): Puzzle | undefined {
  return SETS[setId].puzzles.find((p) => !solved[p.id]);
}

export interface Badge {
  id: string;
  name: string;
  nameHi: string;
  emoji: string;
  goal: string;
  goalHi: string;
  earned: (solved: SolvedMap) => boolean;
}

export const BADGES: Badge[] = [
  { id: 'first', name: 'First Puzzle', nameHi: 'पहली पहेली', emoji: '🧩', goal: 'Finish 1 puzzle', goalHi: '1 पहेली पूरी करो', earned: (s) => Object.keys(s).length >= 1 },
  { id: 'letters', name: 'Letter Master', nameHi: 'अक्षर उस्ताद', emoji: '🔤', goal: 'Finish A to Z', goalHi: 'A से Z पूरा करो', earned: (s) => solvedCount('alphabet', s) >= 26 },
  { id: 'safari', name: 'Safari Explorer', nameHi: 'सफ़ारी खोजी', emoji: '🦁', goal: 'Finish 5 animals', goalHi: '5 जानवर पूरे करो', earned: (s) => solvedCount('animals', s) >= 5 },
  { id: 'counting', name: 'Counting Champ', nameHi: 'गिनती चैंपियन', emoji: '🔢', goal: 'Finish 1 to 10', goalHi: '1 से 10 पूरा करो', earned: (s) => solvedCount('numbers', s) >= 10 },
  { id: 'fruits', name: 'Fruit Friend', nameHi: 'फलों का दोस्त', emoji: '🍓', goal: 'Finish 5 fruits', goalHi: '5 फल पूरे करो', earned: (s) => solvedCount('fruits', s) >= 5 },
  { id: 'shapes', name: 'Shape Wizard', nameHi: 'आकार जादूगर', emoji: '🔷', goal: 'Finish 5 shapes', goalHi: '5 आकार पूरे करो', earned: (s) => solvedCount('shapes', s) >= 5 },
  { id: 'words', name: 'Word Builder', nameHi: 'शब्द निर्माता', emoji: '📝', goal: 'Finish 5 words', goalHi: '5 शब्द पूरे करो', earned: (s) => solvedCount('words', s) >= 5 },
  { id: 'vyanjan', name: 'Hindi Hero', nameHi: 'हिंदी हीरो', emoji: 'अ', goal: 'Finish 20 Aksharmala letters', goalHi: 'अक्षरमाला के 20 अक्षर पूरे करो', earned: (s) => solvedCount('hindi', s) >= 20 },
  { id: 'vehicles', name: 'Speed Racer', nameHi: 'तेज़ सवार', emoji: '🚂', goal: 'Finish 5 vehicles', goalHi: '5 गाड़ियाँ पूरी करो', earned: (s) => solvedCount('vehicles', s) >= 5 },
  { id: 'veggies', name: 'Veggie Chef', nameHi: 'सब्ज़ी शेफ़', emoji: '🥕', goal: 'Finish 5 vegetables', goalHi: '5 सब्ज़ियाँ पूरी करो', earned: (s) => solvedCount('vegetables', s) >= 5 },
  { id: 'nature', name: 'Nature Buddy', nameHi: 'प्रकृति दोस्त', emoji: '🐳', goal: 'Finish 5 birds & 5 sea animals', goalHi: '5 पक्षी और 5 समुद्री जीव पूरे करो', earned: (s) => solvedCount('birds', s) >= 5 && solvedCount('sea', s) >= 5 },
  { id: 'stars', name: 'Star Collector', nameHi: 'सितारा संग्रहकर्ता', emoji: '🌟', goal: 'Win 50 stars', goalHi: '50 सितारे जीतो', earned: (s) => countStars(s) >= 50 },
];

export const earnedBadgeIds = (solved: SolvedMap) => BADGES.filter((b) => b.earned(solved)).map((b) => b.id);
