import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { TiltSource } from '@/features/cards/use-device-tilt';

interface Stats {
  fps: number;
  worstMs: number;
  /** Share of frames that took more than 1.5 vsync intervals. */
  jankPct: number;
  refreshHz: number;
  source: number;
}

const WINDOW_MS = 1000;
const SOURCE_LABEL: Record<number, string> = {
  [TiltSource.None]: 'no sensor',
  [TiltSource.Gravity]: 'gravity',
  [TiltSource.Accelerometer]: 'accel',
  [TiltSource.AutoSway]: 'auto-sway',
};

/**
 * Frame timing measured on the UI thread, which is where Skia redraws and all
 * animations run. Pushes a summary to React once a second; nothing else on
 * screen re-renders for it.
 */
export function FrameStats({ tiltSource }: { tiltSource: SharedValue<number> }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const frames = useSharedValue(0);
  const elapsed = useSharedValue(0);
  const worst = useSharedValue(0);
  const janky = useSharedValue(0);
  // Shortest frame seen recently, a stand-in for the display's vsync interval.
  const vsync = useSharedValue(1000 / 60);

  useFrameCallback((frame) => {
    'worklet';
    const dt = frame.timeSincePreviousFrame;
    if (dt === null || dt <= 0) return;
    vsync.set(Math.min(vsync.get() * 1.002, Math.max(dt, 1000 / 144)));
    frames.set(frames.get() + 1);
    elapsed.set(elapsed.get() + dt);
    worst.set(Math.max(worst.get(), dt));
    if (dt > vsync.get() * 1.5) janky.set(janky.get() + 1);

    if (elapsed.get() >= WINDOW_MS) {
      scheduleOnRN(setStats, {
        fps: Math.round((frames.get() * 1000) / elapsed.get()),
        worstMs: Math.round(worst.get()),
        jankPct: Math.round((janky.get() / frames.get()) * 100),
        refreshHz: Math.round(1000 / vsync.get()),
        source: tiltSource.get(),
      });
      frames.set(0);
      elapsed.set(0);
      worst.set(0);
      janky.set(0);
    }
  });

  if (!stats) return null;
  const good = stats.fps >= stats.refreshHz - 3 && stats.jankPct <= 2;
  return (
    <View style={[styles.pill, good ? styles.good : styles.bad]} pointerEvents="none">
      <Text style={styles.text}>
        {stats.fps} fps · worst {stats.worstMs} ms · jank {stats.jankPct}% · {stats.refreshHz} Hz · {SOURCE_LABEL[stats.source]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  good: { backgroundColor: 'rgba(46,125,80,0.85)' },
  bad: { backgroundColor: 'rgba(180,60,50,0.9)' },
  text: {
    color: 'white',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
});
