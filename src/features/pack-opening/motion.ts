/** Worklet-safe math and easing helpers for the opening sequence. */

export const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

export const clamp01 = (v: number) => {
  'worklet';
  return Math.min(Math.max(v, 0), 1);
};

export const easeInOut = (t: number) => {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

export const easeOut = (t: number) => {
  'worklet';
  return 1 - Math.pow(1 - t, 3);
};

export const easeIn = (t: number) => {
  'worklet';
  return t * t * t;
};

export const lerp = (a: number, b: number, t: number) => {
  'worklet';
  return a + (b - a) * t;
};
