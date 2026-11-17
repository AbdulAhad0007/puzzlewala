import { DatabaseSync } from 'node:sqlite';
import {
  ageGroupConfig, configFor, easyBoardFor, easyStageFor, EASY_PUZZLE_PROGRESSION, gameModeFor, listenStars,
  missingPiecesFor, NUMBER_IMAGE_LEVEL_MAX, NUMBER_LEVEL_MAX, numberPresentationFor,
} from '../config/ageGroups';
import { gameConfig } from '../constants/gameConfig';
import { useAppStore } from '../context/useAppStore';
import { getPuzzle, nextPuzzleInSet, NUMBER_RANGES, numberPuzzles, puzzleIcon, SETS } from '../data/puzzles';
import { AD_PROBE_URLS, classifyAdReachability, CONTROL_URLS, detectAdBlock, type Fetcher } from '../services/adBlockDetector';
import { listProfiles } from '../services/gameRepository';
import { answerLabel, buildLevelContent, levelNumberOf, pickDistractors } from '../services/levelContent';
import { getDb, useDriverForTests, type SqlDriver } from '../services/storage/localDatabase';
import { normalizeAgeGroup } from '../types/profile';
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
    expect(configFor('2-4')).toMatchObject({ puzzleEnabled: false, audioEnabled: true, answerOptions: 2 });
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

  it.each(['2-4', '4-5', '5-7'] as const)('the image → number switch applies to %s too', (group) => {
    expect(buildLevelContent(getPuzzle('numbers-30'), group).image).not.toBeNull();
    const c = buildLevelContent(getPuzzle('numbers-31'), group);
    expect(c.image).toBeNull();
    expect(c.presentation).toBe('number');
  });
});

describe('level content', () => {
  it('Listen & Learn: "A for Apple" with two options, one correct, names under pictures', () => {
    const c = buildLevelContent(getPuzzle('alphabet-A'), '2-4', seeded(1));
    expect(c.mode).toBe('listen_and_learn');
    expect(c.audio.text).toBe('A for Apple');
    expect(c.correctAnswer).toBe('Apple');
    expect(c.answerOptions).toHaveLength(2);
    expect(c.answerOptions.filter((o) => o.correct)).toHaveLength(1);
    expect(c.answerOptions.find((o) => o.correct)?.label).toBe('Apple');
    expect(c.missingPieces).toBe(0);
    expect(c.rewards.maxStars).toBe(3);
  });

  it('every level of every set builds a valid, unambiguous question', () => {
    const r = seeded(9);
    for (const set of Object.values(SETS)) {
      for (const p of set.puzzles) {
        const c = buildLevelContent(p, '2-4', r);
        expect(c.answerOptions).toHaveLength(2);
        const [a, b] = c.answerOptions;
        expect(a.puzzleId).not.toBe(b.puzzleId);
        expect(a.label).not.toBe(b.label);
        if (p.presentation === 'number') expect(c.answerOptions.every((o) => o.numeral && !o.emoji)).toBe(true);
        else expect(c.answerOptions.every((o) => o.emoji)).toBe(true);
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
