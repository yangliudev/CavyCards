import { create } from 'zustand';

interface HerdView {
  /** The pen fills the screen, with the tab bar hidden. */
  fullscreen: boolean;
  setFullscreen: (fullscreen: boolean) => void;
}

/**
 * How the herd screen is shown, shared with the tabs layout so it can hide
 * the tab bar while the pen is fullscreen. Not saved: it's only for while
 * the herd is on screen.
 */
export const useHerdView = create<HerdView>((set) => ({
  fullscreen: false,
  setFullscreen: (fullscreen) => set({ fullscreen }),
}));
