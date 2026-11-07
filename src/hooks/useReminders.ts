import { useEffect } from 'react';
import { AppState } from 'react-native';
import { rescheduleReminders, setupNotifications } from '../services/notifications';

const quietly = (work: Promise<unknown>) => {
  work.catch((e) => console.warn('Could not update reminders:', e));
};

/**
 * Rebuilds the reminder plan whenever the child leaves the app, so every reminder is timed
 * from the last time they played. Also on start-up, once local data has loaded.
 */
export function useReminders(loaded: boolean) {
  useEffect(() => {
    quietly(setupNotifications());
  }, []);

  useEffect(() => {
    if (!loaded) return;
    quietly(rescheduleReminders());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') quietly(rescheduleReminders());
    });
    return () => sub.remove();
  }, [loaded]);
}
