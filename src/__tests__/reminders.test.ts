import { HOME_SETS, MORE_SETS } from '../data/puzzles';
import { planReminders, REMINDER_HOUR, type ReminderInput } from '../utils/reminders';

// 7 Nov 2026, 9am local time.
const now = new Date(2026, 10, 7, 9, 0, 0);
const base: ReminderInput = {
  name: 'Chiku',
  language: 'en',
  streak: 0,
  lastPlayDate: null,
  todayKey: '2026-11-07',
  solvedToday: 0,
  questClaimed: false,
  questGoal: 3,
  sessionTitle: null,
  solved: {},
  sets: [...HOME_SETS, ...MORE_SETS],
  overLimitToday: false,
  setName: (id) => id,
};

const kinds = (input: Partial<ReminderInput>, at = now) => planReminders({ ...base, ...input }, at).map((r) => r.kind);

describe('reminder plan', () => {
  it('only schedules in the future, in the evening or morning, never at night', () => {
    const plan = planReminders({ ...base, solved: { 'alphabet-A': 3 } }, now);
    expect(plan.length).toBeGreaterThan(4);
    for (const r of plan) {
      expect(r.date.getTime()).toBeGreaterThan(now.getTime());
      expect(r.date.getHours()).toBeGreaterThanOrEqual(9);
      expect(r.date.getHours()).toBeLessThanOrEqual(REMINDER_HOUR);
      expect(r.title.length).toBeGreaterThan(0);
    }
  });

  it('nudges about the streak today when it has not been played yet', () => {
    expect(kinds({ streak: 4, lastPlayDate: '2026-11-06' })[0]).toBe('streak');
  });

  it('reminds about the daily quest after playing today, until it is done', () => {
    expect(kinds({ streak: 1, lastPlayDate: '2026-11-07', solvedToday: 1 })).toContain('quest');
    expect(kinds({ streak: 1, lastPlayDate: '2026-11-07', solvedToday: 3, questClaimed: true })).not.toContain('quest');
  });

  it('stays quiet today once the play limit is used up', () => {
    const today = planReminders({ ...base, streak: 4, lastPlayDate: '2026-11-06', overLimitToday: true }, now)
      .filter((r) => r.date.getDate() === 7);
    expect(today).toHaveLength(0);
  });

  it('invites the child back to an unfinished puzzle by name', () => {
    const plan = planReminders({ ...base, sessionTitle: 'A for Apple' }, now);
    expect(plan.find((r) => r.kind === 'continue')?.body).toContain('A for Apple');
  });

  it('suggests a set the child has never tried, and says we miss them after 3 days', () => {
    const plan = planReminders({ ...base, solved: { 'hindi-1': 3 } }, now);
    expect(plan.find((r) => r.kind === 'new-puzzles')?.body).toContain('alphabet');
    const miss = plan.find((r) => r.kind === 'miss-you');
    expect(miss?.date.getDate()).toBe(10);
  });

  it('skips the progress report until something is solved, and speaks Hindi', () => {
    expect(kinds({})).not.toContain('progress');
    const hi = planReminders({ ...base, language: 'hi', solved: { 'hindi-1': 3 } }, now);
    expect(hi.find((r) => r.kind === 'progress')?.body).toContain('सितारे');
  });

  it('leaves out a reminder whose time has already passed today', () => {
    const late = new Date(2026, 10, 7, 20, 0, 0);
    expect(planReminders({ ...base, streak: 2, lastPlayDate: '2026-11-06' }, late).every((r) => r.date > late)).toBe(true);
  });
});
