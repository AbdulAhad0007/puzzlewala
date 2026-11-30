import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { dateKey, isOverPlayLimit, QUEST_GOAL, useAppStore } from '../context/useAppStore';
import { getPuzzle, MORE_SETS, HOME_SETS, setEnabled } from '../data/puzzles';
import { strings, setKey } from '../i18n/strings';
import { planReminders } from '../utils/reminders';

const CHANNEL_ID = 'reminders';
const supported = Platform.OS === 'android' || Platform.OS === 'ios';

/** Shows reminders that arrive while the app is open as a quiet banner. Call once at start-up. */
export async function setupNotifications() {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Play reminders',
      description: 'Streaks, daily quests and new puzzles',
      importance: AndroidImportance.DEFAULT,
      lightColor: '#72BCE8',
    });
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const { granted } = await Notifications.getPermissionsAsync();
  return granted;
}

/** Asks once. Returns whether reminders may be shown. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

/** Replaces every scheduled reminder with a fresh plan for the active child. */
export async function rescheduleReminders(now: Date = new Date()) {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const state = useAppStore.getState();
  const profile = state.activeProfileId ? state.profiles[state.activeProfileId] : undefined;
  if (!state.reminders || !profile || !(await hasNotificationPermission())) return;

  const lang = state.language;
  const today = profile.today.date === dateKey(now) ? profile.today : null;
  let sessionTitle: string | null = null;
  try {
    sessionTitle = profile.session ? getPuzzle(profile.session.current_level).title : null;
  } catch {
    sessionTitle = null;
  }

  const plan = planReminders({
    name: profile.name,
    language: lang,
    streak: profile.streak,
    lastPlayDate: profile.lastPlayDate,
    todayKey: dateKey(now),
    solvedToday: today?.solved ?? 0,
    questClaimed: today?.questClaimed ?? false,
    questGoal: QUEST_GOAL,
    sessionTitle,
    solved: profile.solved,
    sets: [...HOME_SETS, ...MORE_SETS].filter((id) => setEnabled(id, profile.curriculum, profile.ageGroup)),
    overLimitToday: isOverPlayLimit(profile, state.playLimit, now),
    setName: (id) => strings[lang][setKey(id)],
  }, now);

  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { kind: r.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL_ID },
    });
  }
}

export async function cancelReminders() {
  if (supported) await Notifications.cancelAllScheduledNotificationsAsync();
}
