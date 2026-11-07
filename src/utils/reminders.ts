/**
 * Plans the local reminder notifications. Pure, so it can be tested without a phone.
 *
 * The plan is rebuilt every time the app goes to the background. Opening the app therefore
 * pushes every reminder forward: a child who plays daily only ever sees the next-day nudge,
 * and the "we miss you" messages only reach a child who has been away for days.
 */
import { countStars, SETS, solvedCount, type SetId, type SolvedMap } from '../data/puzzles';

export type ReminderKind = 'quest' | 'streak' | 'continue' | 'new-puzzles' | 'progress' | 'miss-you' | 'come-back';

export interface Reminder {
  kind: ReminderKind;
  date: Date;
  title: string;
  body: string;
}

export interface ReminderInput {
  name: string;
  language: 'en' | 'hi';
  streak: number;
  lastPlayDate: string | null;
  /** Today's date key, and puzzles solved today. */
  todayKey: string;
  solvedToday: number;
  questClaimed: boolean;
  questGoal: number;
  /** The unfinished puzzle, if any. */
  sessionTitle: string | null;
  solved: SolvedMap;
  /** Sets the child may play, in the order the app shows them. */
  sets: SetId[];
  /** Today's play limit is used up: no nudges today. */
  overLimitToday: boolean;
  setName: (id: SetId) => string;
}

/** Evening, after school and before dinner. Never at night. */
export const REMINDER_HOUR = 17;
export const REMINDER_MINUTE = 30;
const MORNING_HOUR = 10;

const at = (now: Date, daysAhead: number, hour: number, minute = 0) => {
  const d = new Date(now);
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d;
};

type Copy = { title: string; body: string };
const pick = (lang: 'en' | 'hi', en: Copy, hi: Copy) => (lang === 'hi' ? hi : en);

export function planReminders(input: ReminderInput, now: Date = new Date()): Reminder[] {
  const { language: lang, name } = input;
  const out: Reminder[] = [];
  const add = (kind: ReminderKind, date: Date, copy: Copy) => {
    if (date.getTime() > now.getTime() + 60_000) out.push({ kind, date, ...copy });
  };

  const playedToday = input.lastPlayDate === input.todayKey;
  const evening = (days: number) => at(now, days, REMINDER_HOUR, REMINDER_MINUTE);

  // Today: protect the streak, or finish the daily quest.
  if (!input.overLimitToday) {
    if (!playedToday && input.streak > 0) {
      add('streak', evening(0), pick(lang,
        { title: `🔥 ${input.streak}-day streak!`, body: `Play one puzzle today to keep your streak going, ${name}!` },
        { title: `🔥 ${input.streak} दिन की लड़ी!`, body: `${name}, लड़ी बनाए रखने के लिए आज एक पहेली खेलो!` }));
    } else if (playedToday && !input.questClaimed && input.solvedToday < input.questGoal) {
      const left = input.questGoal - input.solvedToday;
      add('quest', evening(0), pick(lang,
        { title: '🎁 Daily Quest', body: `Just ${left} more puzzle${left > 1 ? 's' : ''} to win +30 coins!` },
        { title: '🎁 आज का मिशन', body: `बस ${left} और पहेली, और +30 सिक्के तुम्हारे!` }));
    }
  }

  // Tomorrow: continue where you left, or keep the streak alive.
  if (input.sessionTitle) {
    add('continue', evening(1), pick(lang,
      { title: '🧩 Your puzzle is waiting!', body: `Continue ${input.sessionTitle} where you left it, ${name}.` },
      { title: '🧩 तुम्हारी पहेली इंतज़ार कर रही है!', body: `${name}, ${input.sessionTitle} वहीं से पूरी करो जहाँ छोड़ी थी।` }));
  } else {
    const streak = playedToday ? input.streak : 0;
    add('streak', evening(1), streak > 0
      ? pick(lang,
        { title: `🔥 Keep your ${streak}-day streak!`, body: `Come back today and make it ${streak + 1} days, ${name}!` },
        { title: `🔥 ${streak} दिन की लड़ी जारी रखो!`, body: `${name}, आज खेलो और इसे ${streak + 1} दिन बनाओ!` })
      : pick(lang,
        { title: '🌞 Puzzle time!', body: `A new puzzle is ready for you, ${name}.` },
        { title: '🌞 पहेली का समय!', body: `${name}, तुम्हारे लिए एक नई पहेली तैयार है।` }));
  }

  // Day 2: a set the child hasn't tried yet.
  const fresh = input.sets.find((id) => solvedCount(id, input.solved) === 0);
  const freshSet = fresh ? SETS[fresh] : null;
  add('new-puzzles', evening(2), freshSet && fresh
    ? pick(lang,
      { title: `${freshSet.emoji} New puzzles waiting!`, body: `${input.setName(fresh)}: ${freshSet.puzzles.length} puzzles to discover.` },
      { title: `${freshSet.emoji} नई पहेलियाँ आई हैं!`, body: `${input.setName(fresh)}: ${freshSet.puzzles.length} पहेलियाँ तुम्हारा इंतज़ार कर रही हैं।` })
    : pick(lang,
      { title: '⭐ Ready for 3 stars?', body: 'Replay your favourite puzzles and win all the stars!' },
      { title: '⭐ 3 सितारे जीतोगे?', body: 'अपनी पसंद की पहेलियाँ फिर से खेलो और सारे सितारे जीतो!' }));

  // Day 3: we miss you.
  add('miss-you', evening(3), pick(lang,
    { title: `We miss you, ${name}! 🥺`, body: 'Your puzzle friends are waiting. Come and play!' },
    { title: `${name}, हमें तुम्हारी याद आ रही है! 🥺`, body: 'तुम्हारे पहेली दोस्त इंतज़ार कर रहे हैं। आओ खेलें!' }));

  // Day 4, morning: progress for the grown-up holding the phone.
  const total = Object.keys(input.solved).length;
  if (total > 0) {
    const stars = countStars(input.solved);
    add('progress', at(now, 4, MORNING_HOUR), pick(lang,
      { title: `🏆 ${name}'s progress`, body: `${total} puzzles solved and ${stars} stars won so far. Keep it up!` },
      { title: `🏆 ${name} की प्रगति`, body: `अब तक ${total} पहेलियाँ पूरी और ${stars} सितारे जीते। ऐसे ही खेलते रहो!` }));
  }

  // A week, and two weeks, away.
  add('come-back', evening(7), pick(lang,
    { title: '🌈 A quick puzzle?', body: `It's been a week, ${name}. Just 2 minutes of fun!` },
    { title: '🌈 एक छोटी सी पहेली?', body: `${name}, एक हफ़्ता हो गया। बस 2 मिनट का मज़ा!` }));
  add('come-back', evening(14), pick(lang,
    { title: '🎈 New adventures inside!', body: 'Letters, numbers, animals and more are waiting for you.' },
    { title: '🎈 अंदर नए रोमांच हैं!', body: 'अक्षर, गिनती, जानवर और बहुत कुछ तुम्हारा इंतज़ार कर रहे हैं।' }));

  return out;
}
