import { DatabaseSync } from 'node:sqlite';
import {
  ageGroupConfig, configFor, easyBoardFor, easyStageFor, EASY_PUZZLE_PROGRESSION, gameModeFor, listenStars,
  missingPiecesFor, NUMBER_IMAGE_LEVEL_MAX, NUMBER_LEVEL_MAX, numberPresentationFor,
} from '../config/ageGroups';
import { gameConfig } from '../constants/gameConfig';
import { useAppStore } from '../context/useAppStore';
import {
  areAllLevelsCompleted, enabledSetIdsFor, firstStarterPuzzle, getPuzzle, nextPuzzleInSet,
  NUMBER_RANGES, numberPuzzles, puzzleIcon, setEnabled, SETS,
} from '../data/puzzles';
import { AD_PROBE_URLS, classifyAdReachability, CONTROL_URLS, detectAdBlock, type Fetcher } from '../services/adBlockDetector';
import { listProfiles } from '../services/gameRepository';
import { answerLabel, buildLevelContent, levelNumberOf, pickDistractors } from '../services/levelContent';
import { buildWritePlan, sliceStroke } from '../utils/autoWrite';
import { numberToWords, spellAndSpeak } from '../utils/numberWords';
import {
  APP_SPEECH_PITCH, APP_SPEECH_RATE, nativeLanguageFor, pickVoiceForLanguage,
} from '../utils/speechVoice';
import { getDb, useDriverForTests, type SqlDriver } from '../services/storage/localDatabase';
import { normalizeAgeGroup, nextAgeGroupFor } from '../types/profile';
import { makePieces, randomBoard } from '../utils/jigsaw';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  randomUUID: () => require('crypto').randomUUID(),
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  getRandomBytes: (n: number) => require('crypto').randomBytes(n),
}));
jest.mock('../services/audioBackend', () => ({
  expoBackend: {
    init: jest.fn(async () => undefined), playEffect: jest.fn(), setMusicPlaying: jest.fn(),
    speak: jest.fn(), stopSpeaking: jest.fn(), haptic: jest.fn(),
  },
}));

function sqliteDriver(): SqlDriver {
  const db = new DatabaseSync(':memory:');
  return {
    exec: async (sql) => { db.exec(sql); },
    run: async (sql, params) => { db.prepare(sql).run(...params); },
    all: async <T,>(sql: string, params: (string | number | null)[]) => db.prepare(sql).all(...params) as T[],
  };
}

/** A seeded random, so every run checks the same boards. */
function seeded(seed: number) {
  let h = seed;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 2 ** 32;
  };
}

describe('age groups', () => {
  it('maps each group to its own mode', () => {
    expect(gameModeFor('2-4')).toBe('listen_and_learn');
    expect(gameModeFor('4-5')).toBe('easy_puzzle');
    expect(gameModeFor('5-7')).toBe('advanced_puzzle');
    expect(configFor('2-4')).toMatchObject({ puzzleEnabled: false, audioEnabled: true, answerOptions: 0 });
    expect(configFor('4-5')).toMatchObject({ puzzleEnabled: true, minMissingPieces: 1 });
    expect(configFor('5-7')).toMatchObject({ puzzleEnabled: true, useExistingGameplay: true });
  });

  it('reads legacy profiles as the nearest new group and rejects junk', () => {
    expect(normalizeAgeGroup('3-4')).toBe('2-4');
    expect(normalizeAgeGroup('5-6')).toBe('5-7');
    expect(normalizeAgeGroup('4-5')).toBe('4-5');
    expect(normalizeAgeGroup('2-4')).toBe('2-4');
    expect(normalizeAgeGroup('9-10')).toBeNull();
    expect(normalizeAgeGroup(null)).toBeNull();
  });

  it('a profile with no age group falls back to the original game', () => {
    expect(gameModeFor(null)).toBe('advanced_puzzle');
  });

  it('keeps the original 5–7 board generator untouched (5, 6 or 7 pieces)', () => {
    const r = seeded(3);
    for (let i = 0; i < 200; i++) {
      const b = randomBoard(r);
      expect([5, 6, 7]).toContain(b.grid.cols * b.grid.rows - b.prefilled.length);
    }
  });
});

describe('easy puzzle progression (ages 4–5)', () => {
  const looseCounts = (level: number) => {
    const r = seeded(level);
    const seen = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const b = easyBoardFor(level, r);
      const total = makePieces(b.grid).length;
      expect(total - b.prefilled.length).toBe(b.missing);
      expect(new Set(b.prefilled).size).toBe(b.prefilled.length);
      seen.add(b.missing);
    }
    return [...seen].sort();
  };

  it('levels 1–10 always leave exactly 1 piece', () => {
    for (const lvl of [1, 5, 10]) expect(looseCounts(lvl)).toEqual([1]);
  });
  it('levels 11–20 leave 1 or 2 pieces', () => {
    for (const lvl of [11, 15, 20]) expect(looseCounts(lvl)).toEqual([1, 2]);
  });
  it('levels 21–30 leave 2 pieces', () => {
    for (const lvl of [21, 30]) expect(looseCounts(lvl)).toEqual([2]);
  });
  it('31 onwards grows gradually, within the configured max, never hiding the whole picture', () => {
    const max = ageGroupConfig['4-5'].maxMissingPieces as number;
    for (const lvl of [31, 60, 61, 500, 1000]) {
      const counts = looseCounts(lvl);
      expect(Math.min(...counts)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...counts)).toBeLessThanOrEqual(max);
      const stage = easyStageFor(lvl);
      expect(Math.max(...counts)).toBeLessThan(stage.cols * stage.rows);
    }
  });
  it('the progression table has no gaps and is open-ended', () => {
    for (let i = 1; i < EASY_PUZZLE_PROGRESSION.length; i++) {
      expect(EASY_PUZZLE_PROGRESSION[i].from).toBe((EASY_PUZZLE_PROGRESSION[i - 1].to as number) + 1);
    }
    expect(EASY_PUZZLE_PROGRESSION.at(-1)?.to).toBeNull();
  });
  it('uses large pieces: at most 6 per board', () => {
    for (const s of EASY_PUZZLE_PROGRESSION) expect(s.cols * s.rows).toBeLessThanOrEqual(6);
    expect(missingPiecesFor(1, () => 0.99)).toBe(1);
  });
});

describe('number levels (all age groups)', () => {
  it('runs 1 to 1000 with stable ids', () => {
    expect(numberPuzzles).toHaveLength(NUMBER_LEVEL_MAX);
    expect(numberPuzzles[0].id).toBe('numbers-1');
    expect(numberPuzzles[99].id).toBe('numbers-100');
    expect(numberPuzzles[999].id).toBe('numbers-1000');
    expect(nextPuzzleInSet('numbers-100')?.id).toBe('numbers-101');
    expect(nextPuzzleInSet('numbers-1000')).toBeUndefined();
  });

  it('levels 1–30 use counting pictures', () => {
    for (let n = 1; n <= NUMBER_IMAGE_LEVEL_MAX; n++) {
      const p = getPuzzle(`numbers-${n}`);
      expect(numberPresentationFor(n)).toBe('image');
      expect(p.presentation).toBe('image');
      expect(p.emoji).not.toBe('');
      expect(p.emojiCount).toBe(n);
    }
  });

  it('levels 31–1000 show the number only, with no image', () => {
    for (const n of [31, 32, 99, 100, 101, 555, 1000]) {
      const p = getPuzzle(`numbers-${n}`);
      expect(numberPresentationFor(n)).toBe('number');
      expect(p.presentation).toBe('number');
      expect(p.emoji).toBe('');
      expect(p.emojiCount).toBe(0);
      expect(p.title).toBe(String(n));
      expect(puzzleIcon(p)).toBe(String(n));
    }
  });

  it('ranges cover every level exactly once', () => {
    const covered = NUMBER_RANGES.flatMap((r) => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i));
    expect(covered).toEqual(Array.from({ length: NUMBER_LEVEL_MAX }, (_, i) => i + 1));
  });

  it.each(['4-5', '5-7'] as const)('the image → number switch applies to %s', (group) => {
    expect(buildLevelContent(getPuzzle('numbers-30'), group).image).not.toBeNull();
    const c = buildLevelContent(getPuzzle('numbers-31'), group);
    expect(c.image).toBeNull();
    expect(c.presentation).toBe('number');
  });

  it('for 2-4, numbers 1–1000 show written number names with zero counting images and spell each letter', () => {
    const one = buildLevelContent(getPuzzle('numbers-1'), '2-4');
    expect(one.image).toBeNull();
    expect(one.presentation).toBe('number');
    expect(one.correctAnswer).toBe('One');
    expect(one.audio.text).toBe('O, N, E. One');

    const n30 = buildLevelContent(getPuzzle('numbers-30'), '2-4');
    expect(n30.image).toBeNull();
    expect(n30.correctAnswer).toBe('Thirty');

    const n1000 = buildLevelContent(getPuzzle('numbers-1000'), '2-4');
    expect(n1000.image).toBeNull();
    expect(n1000.correctAnswer).toBe('One Thousand');
  });
});

describe('level content', () => {
  it('Watch & Learn: "A for Apple" shows auto-writing with zero choice cards', () => {
    const c = buildLevelContent(getPuzzle('alphabet-A'), '2-4', seeded(1));
    expect(c.mode).toBe('listen_and_learn');
    expect(c.audio.text).toBe('A for Apple');
    expect(c.correctAnswer).toBe('Apple');
    expect(c.answerOptions).toHaveLength(0);
    expect(c.image?.emoji).toBe('🍎');
    expect(c.missingPieces).toBe(0);
    expect(c.rewards.maxStars).toBe(3);
  });

  it('every level of every set builds valid Watch & Learn auto-write content', () => {
    const r = seeded(9);
    for (const set of Object.values(SETS)) {
      for (const p of set.puzzles) {
        const c = buildLevelContent(p, '2-4', r);
        expect(c.mode).toBe('listen_and_learn');
        expect(c.answerOptions).toHaveLength(0);
        expect(c.missingPieces).toBe(0);
        expect(c.audio.text.length).toBeGreaterThan(0);
        expect(c.correctAnswer.length).toBeGreaterThan(0);
        if (p.setId === 'numbers' || p.presentation === 'number') expect(c.image).toBeNull();
        else expect(c.image?.emoji.length).toBeGreaterThan(0);

        const target = (p.glyph ?? p.title).trim();
        expect(target.length).toBeGreaterThan(0);
        const plan = buildWritePlan(target);
        expect(plan.kind).toBe('vector');
        if (plan.kind === 'vector') {
          expect(plan.strokes.length).toBeGreaterThan(0);
          expect(plan.totalLen).toBeGreaterThan(0);
          const mid = sliceStroke(plan.strokes[0], 0.5);
          expect(mid.d.startsWith('M')).toBe(true);
        }
      }
    }
  });

  it('counting distractors differ by at least 2 and stay in the picture range', () => {
    const r = seeded(4);
    for (let n = 1; n <= 30; n++) {
      for (const d of pickDistractors(getPuzzle(`numbers-${n}`), 1, r)) {
        const m = levelNumberOf(d);
        expect(Math.abs(m - n)).toBeGreaterThanOrEqual(2);
        expect(m).toBeLessThanOrEqual(NUMBER_IMAGE_LEVEL_MAX);
        if (n <= 10) expect(m).toBeLessThanOrEqual(10);
      }
    }
  });

  it('easy puzzle levels report their missing piece count; advanced uses the original board', () => {
    expect(buildLevelContent(getPuzzle('animals-lion'), '4-5').missingPieces).toBe(1);
    expect(buildLevelContent(getPuzzle('animals-lion'), '5-7').missingPieces).toBeNull();
  });

  it('labels the word to learn', () => {
    expect(answerLabel(getPuzzle('hindi-2'))).toBe('आम');
    expect(answerLabel(getPuzzle('numbers-7'))).toBe('7');
    expect(answerLabel(getPuzzle('animals-lion'))).toBe('Lion');
  });

  it('Listen & Learn never gives fewer than 2 stars', () => {
    expect(listenStars(0)).toBe(3);
    expect(listenStars(1)).toBe(2);
    expect(listenStars(9)).toBe(2);
  });
});

describe('existing users keep working', () => {
  it('a legacy 3-4 profile loads as 2-4 with its progress intact', async () => {
    useDriverForTests(sqliteDriver());
    const db = await getDb();
    await db.run(
      'INSERT INTO profiles (id, display_id, nickname, gender, date_of_birth, age_group, avatar_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      'c1', 'PW-ABCDEF', 'Old', null, null, '3-4', null, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
    );
    await db.run(
      'INSERT INTO progress (child_id, game_id, category, level_id, completed, stars, attempts, updated_at) VALUES (?, ?, ?, ?, 1, 3, 1, ?)',
      'c1', gameConfig.gameId, 'numbers', 'numbers-42', '2026-01-01T00:00:00Z',
    );
    expect((await listProfiles())[0].ageGroup).toBe('2-4');
    useAppStore.setState({ profiles: {}, activeProfileId: null, daily: {} });
    await useAppStore.getState().reloadFromLocal();
    const p = useAppStore.getState().profiles.c1;
    expect(p.ageGroup).toBe('2-4');
    expect(p.solved['numbers-42']).toBe(3);
  });
});

describe('ad blocker detection', () => {
  it('blocks only when the internet works but ad hosts do not', () => {
    expect(classifyAdReachability(true, [false, false, false])).toBe('blocked');
    expect(classifyAdReachability(true, [false, false, true])).toBe('blocked');
    expect(classifyAdReachability(true, [true, true, true])).toBe('clear');
    expect(classifyAdReachability(true, [true, false, true])).toBe('clear');
  });

  it('never blocks an offline child', () => {
    expect(classifyAdReachability(false, [false, false, false])).toBe('unknown');
  });

  it('detects a DNS blocker end to end, and clears once it is removed', async () => {
    const blockedHosts = new Set(AD_PROBE_URLS);
    const fetcher: Fetcher = async (url) => {
      if (blockedHosts.has(url)) throw new TypeError('Network request failed');
      return {};
    };
    expect(await detectAdBlock(fetcher, 100)).toBe('blocked');
    blockedHosts.clear();
    expect(await detectAdBlock(fetcher, 100)).toBe('clear');
  });

  it('treats a dead network as offline, not blocked', async () => {
    const fetcher: Fetcher = async () => { throw new TypeError('Network request failed'); };
    expect(await detectAdBlock(fetcher, 100)).toBe('unknown');
  });

  it('times out hanging ad hosts instead of waiting forever', async () => {
    const fetcher: Fetcher = (url, init) => new Promise((resolve, reject) => {
      if (CONTROL_URLS.includes(url)) return resolve({});
      init.signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
    expect(await detectAdBlock(fetcher, 50)).toBe('blocked');
  });
});

describe('Hindi Varnmala speech selection & stroke writing', () => {
  it('passes Android-safe primary ISO code so expo-speech does not fall back to English', () => {
    expect(nativeLanguageFor('hi-IN', 'android')).toBe('hi');
    expect(nativeLanguageFor('en-IN', 'android')).toBe('en');
    expect(nativeLanguageFor('hi-IN', 'ios')).toBe('hi-IN');
  });

  it('picks a local/enhanced Hindi voice over English or network voices', () => {
    const voices = [
      { identifier: 'en-in-x-ene-local', language: 'en-IN', quality: 'Default' },
      { identifier: 'hi-in-x-hia-network', language: 'hi_IN', quality: 'Default' },
      { identifier: 'hi-in-x-hie-local', language: 'hi-IN', quality: 'Enhanced' },
    ];
    expect(pickVoiceForLanguage('hi-IN', voices)).toBe('hi-in-x-hie-local');
    expect(pickVoiceForLanguage('en-IN', voices)).toBe('en-in-x-ene-local');
  });

  it('pairs the same Indian speaker persona deterministically regardless of Set order and uses one cadence', () => {
    const unordered = [
      { identifier: 'en-us-x-sfg-local', language: 'en-US', quality: 'Enhanced' },
      { identifier: 'hi-in-x-hid-local', language: 'hi-IN', quality: 'Default' },
      { identifier: 'hi-in-x-hie-local', language: 'hi-IN', quality: 'Default' },
      { identifier: 'hi-in-x-hia-local', language: 'hi-IN', quality: 'Default' },
      { identifier: 'en-in-x-ene-local', language: 'en-IN', quality: 'Default' },
      { identifier: 'en-in-x-end-local', language: 'en-IN', quality: 'Default' },
    ];
    // Pairs en-in-x-ene with hi-in-x-hie (same warm Indian female slot 'e', ignoring en-US & male voices).
    expect(pickVoiceForLanguage('en-IN', unordered)).toBe('en-in-x-ene-local');
    expect(pickVoiceForLanguage('hi-IN', unordered)).toBe('hi-in-x-hie-local');
    expect(pickVoiceForLanguage('hi-IN', [...unordered].reverse())).toBe('hi-in-x-hie-local');
    expect(APP_SPEECH_RATE).toBeGreaterThan(0.75);
    expect(APP_SPEECH_PITCH).toBeGreaterThanOrEqual(1);
  });

  it('provides pure Hindi Devanagari labels, grouping, and stroke paths for complete Aksharmala', () => {
    const hindi = SETS.hindi.puzzles;
    expect(hindi).toHaveLength(52);
    expect(hindi.filter((p) => p.hindiGroup === 'swar')).toHaveLength(13);
    expect(hindi.filter((p) => p.hindiGroup === 'vyanjan')).toHaveLength(33);
    expect(hindi.filter((p) => p.hindiGroup === 'samyukt')).toHaveLength(6);

    // Every Swar, Vyanjan, Samyukt and Extra character lives in Aksharmala, and legacy IDs stay valid.
    expect(hindi.map((p) => p.short)).toEqual(
      expect.arrayContaining(['ऋ', 'अः', 'ङ', 'ञ', 'ण', 'ष', 'क्ष', 'त्र', 'ज्ञ', 'श्र', 'ड़', 'ढ़']),
    );
    expect(getPuzzle('vyanjan-1').setId).toBe('hindi');
    expect(getPuzzle('vyanjan-30').setId).toBe('hindi');

    for (const p of hindi) {
      expect(p.setId).toBe('hindi');
      expect(p.lang).toBe('hi-IN');
      expect(p.title).toContain(' से ');
      expect(p.speak).toBe(p.title);
      expect(/[\u0900-\u097F]/.test(p.speak)).toBe(true);
      const plan = buildWritePlan(p.glyph ?? p.title);
      expect(plan.kind).toBe('vector');
      if (plan.kind === 'vector') {
        expect(plan.strokes.length).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe('2-4 vocabulary sets, number names, and Word Builder removal', () => {
  it('converts numbers 1 to 1000 to English words and spells letter by letter', () => {
    expect(numberToWords(1)).toBe('One');
    expect(numberToWords(15)).toBe('Fifteen');
    expect(numberToWords(21)).toBe('Twenty-One');
    expect(numberToWords(100)).toBe('One Hundred');
    expect(numberToWords(342)).toBe('Three Hundred Forty-Two');
    expect(numberToWords(1000)).toBe('One Thousand');

    expect(spellAndSpeak('One')).toBe('O, N, E. One');
    expect(spellAndSpeak('Lion')).toBe('L, I, O, N. Lion');
    expect(spellAndSpeak('Twenty-One')).toBe('T, W, E, N, T, Y, O, N, E. Twenty One');
  });

  it('expands all 8 picture categories to 50 unique levels each', () => {
    const sets = ['animals', 'vehicles', 'fruits', 'vegetables', 'birds', 'sea', 'shapes', 'colors'] as const;
    for (const id of sets) {
      expect(SETS[id].puzzles).toHaveLength(50);
      const ids = new Set(SETS[id].puzzles.map((p) => p.id));
      expect(ids.size).toBe(50);
    }
    expect(buildLevelContent(getPuzzle('animals-lion'), '2-4').audio.text).toBe('L, I, O, N. Lion');
  });

  it('removes Word Builder for ages 2-4 and 4-5 while keeping it enabled for 5-7', () => {
    const fullCurriculum = { phonics: true, hindi: true, counting: true };
    expect(setEnabled('words', fullCurriculum, '2-4')).toBe(false);
    expect(setEnabled('words', fullCurriculum, '4-5')).toBe(false);
    expect(setEnabled('alphabet', fullCurriculum, '4-5')).toBe(true);
    expect(setEnabled('words', fullCurriculum, '5-7')).toBe(true);
  });

  it('4-5 Easy Puzzles keeps 1-30 counting numbers, spells vocabulary, and detects graduation', () => {
    const num5 = buildLevelContent(getPuzzle('numbers-5'), '4-5');
    expect(num5.image).toEqual({ emoji: '🌸', count: 5 });
    expect(num5.audio.text).toBe('5 Flowers');

    const lion = buildLevelContent(getPuzzle('animals-lion'), '4-5');
    expect(lion.audio.text).toBe('L, I, O, N. Lion');
    expect(lion.missingPieces).toBe(1);

    const hindi = buildLevelContent(getPuzzle('hindi-6'), '4-5');
    expect(hindi.audio).toEqual({ text: 'ऊ से ऊन', lang: 'hi-IN' });
  });

  it('detects completion of all enabled levels and advances age group progression', () => {
    const fullCurriculum = { phonics: true, hindi: true, counting: true };
    expect(nextAgeGroupFor('2-4')).toBe('4-5');
    expect(nextAgeGroupFor('4-5')).toBe('5-7');
    expect(nextAgeGroupFor('5-7')).toBeNull();
    expect(nextAgeGroupFor(null)).toBe('4-5');

    const toddlerSolved: Record<string, number> = {};
    for (const id of enabledSetIdsFor(fullCurriculum, '2-4')) {
      for (const p of SETS[id].puzzles) toddlerSolved[p.id] = 3;
    }
    expect(areAllLevelsCompleted(toddlerSolved, fullCurriculum, '2-4')).toBe(true);
    expect(areAllLevelsCompleted(toddlerSolved, fullCurriculum, '4-5')).toBe(true);
    // 5-7 still includes Word Builder, so missing words keeps 5-7 incomplete.
    expect(areAllLevelsCompleted(toddlerSolved, fullCurriculum, '5-7')).toBe(false);

    delete toddlerSolved['animals-lion'];
    expect(areAllLevelsCompleted(toddlerSolved, fullCurriculum, '2-4')).toBe(false);

    expect(firstStarterPuzzle(fullCurriculum, '4-5')).toBeDefined();
  });
});
