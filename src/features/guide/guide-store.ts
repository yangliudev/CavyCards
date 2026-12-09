import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { GuideMark, Seen } from './tips';

interface GuideStore {
  /** Tips dismissed and moments passed, so each tip shows only once. */
  seen: Seen;
  mark: (mark: GuideMark) => void;
  /** Shows every tip again (Settings, and starting over). */
  reset: () => void;
}

/** The first-run guide's progress, saved on the device apart from the game. */
export const useGuide = create<GuideStore>()(
  persist(
    (set, get) => ({
      seen: {},
      mark: (mark) => {
        if (!get().seen[mark]) set({ seen: { ...get().seen, [mark]: true } });
      },
      reset: () => set({ seen: {} }),
    }),
    {
      name: 'cavy-cards/guide',
      version: 1,
      storage: createJSONStorage(() => ({
        getItem: (key) => Storage.getItemSync(key),
        setItem: (key, value) => Storage.setItemSync(key, value),
        removeItem: (key) => {
          Storage.removeItemSync(key);
        },
      })),
      partialize: ({ seen }) => ({ seen }),
    },
  ),
);
