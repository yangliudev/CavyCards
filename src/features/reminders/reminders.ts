import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';

import { useSettings } from '@/features/settings/settings-store';
import { remindersFor } from '@/game/reminders';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/*
 * Local notifications for the reminders in src/game/reminders.ts. They're
 * scheduled on the device and never leave it: no push, no tokens, no server.
 *
 * The schedule is kept up to date while the game runs (after anything that
 * moves a reminder's time) and once more as the player leaves. While the
 * game is open, a reminder that comes due isn't shown: the player is there.
 */

const CHANNEL = 'reminders';
/** Waits for a burst of changes (a pack, a collect) to settle before rescheduling. */
const RESYNC_MS = 1500;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Android needs a channel before it will ask for permission or show anything. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    description: 'When a free pack is ready, and when your herd has coins to collect',
    importance: AndroidImportance.DEFAULT,
  });
}

export type ReminderPermission = 'granted' | 'denied' | 'blocked';

/**
 * Asks for permission to show reminders, if it hasn't been given. "blocked"
 * means Android won't ask again: only the phone's settings can allow it now.
 */
export async function askForReminders(): Promise<ReminderPermission> {
  if (Platform.OS === 'web') return 'denied';
  try {
    await ensureChannel();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'blocked';
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted ? 'granted' : asked.canAskAgain ? 'denied' : 'blocked';
  } catch {
    return 'denied';
  }
}

/**
 * Turns reminders on, asking Android's permission if needed, and remembers
 * that the player was asked. If Android won't ask again, offers the phone's
 * settings. True if reminders are on now.
 */
export async function turnOnReminders(): Promise<boolean> {
  const permission = await askForReminders();
  const on = permission === 'granted';
  useSettings.getState().change({ reminders: on, remindersAsked: true });
  if (permission === 'blocked') {
    Alert.alert('Notifications are off', "Cavy Cards isn't allowed to send notifications. You can allow them in your phone's settings.", [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open settings', onPress: () => Linking.openSettings() },
    ]);
  }
  return on;
}

/** What's scheduled now, to the minute, so an unchanged schedule isn't redone. Null if nothing is. */
let scheduled: string | null = null;

/** Clears every scheduled reminder. */
export async function clearReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  scheduled = null;
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/** Replaces the scheduled reminders with the ones the game is due now, if the player wants them. */
export async function syncReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const permission = useSettings.getState().reminders ? await Notifications.getPermissionsAsync() : null;
    if (!permission?.granted) {
      await clearReminders();
      return;
    }
    const reminders = remindersFor(useGameStore.getState(), GAME_RULES, Date.now());
    const key = JSON.stringify(reminders.map((r) => [r.id, Math.round(r.at / 60_000)]));
    if (key === scheduled) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    await ensureChannel();
    for (const reminder of reminders) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: { title: reminder.title, body: reminder.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL },
      });
    }
    scheduled = key;
  } catch (error) {
    scheduled = null;
    console.warn('Reminders could not be scheduled.', error);
  }
}

/** Keeps reminders scheduled for as long as the app runs. Mount once, at the root. */
export function useReminders(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(syncReminders, RESYNC_MS);
    };
    const unsubscribeGame = useGameStore.subscribe((state, prev) => {
      if (
        state.packTimer !== prev.packTimer ||
        state.herd !== prev.herd ||
        state.pen !== prev.pen ||
        state.earnings !== prev.earnings
      ) {
        soon();
      }
    });
    const unsubscribeSettings = useSettings.subscribe((state, prev) => {
      if (state.reminders !== prev.reminders) soon();
    });
    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'background') {
        clearTimeout(timer);
        syncReminders();
      }
    });
    soon();
    return () => {
      clearTimeout(timer);
      unsubscribeGame();
      unsubscribeSettings();
      appState.remove();
    };
  }, []);
}
