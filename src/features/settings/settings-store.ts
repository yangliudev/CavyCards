import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The player's settings, saved on the device apart from the game, so
 * starting the game over keeps them.
 */
export interface Settings {
  /** Vibration feedback (haptics). */
  haptics: boolean;
  /** Notifications when a free pack is ready or the herd's coins are full. Off until the player says yes. */
  reminders: boolean;
  /** The game has asked about reminders once, so it doesn't ask again. */
  remindersAsked: boolean;
}

const DEFAULTS: Settings = { haptics: true, reminders: false, remindersAsked: false };

interface SettingsStore extends Settings {
  change: (changes: Partial<Settings>) => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      change: (changes) => set(changes),
    }),
    {
      name: 'cavy-cards/settings',
      version: 1,
      storage: createJSONStorage(() => ({
        getItem: (key) => Storage.getItemSync(key),
        setItem: (key, value) => Storage.setItemSync(key, value),
        removeItem: (key) => {
          Storage.removeItemSync(key);
        },
      })),
      partialize: ({ haptics, reminders, remindersAsked }): Settings => ({ haptics, reminders, remindersAsked }),
    },
  ),
);
