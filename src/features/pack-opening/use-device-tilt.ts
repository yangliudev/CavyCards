import { Platform } from 'react-native';
import {
  SensorType,
  useAnimatedSensor,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { Tilt } from '@/features/cards/card-view';

export const TiltSource = { None: 0, Gravity: 1, Accelerometer: 2, AutoSway: 3 } as const;

/** Tilt (in g) that maps to full deflection: about 20°. */
const RANGE = 0.34;
/** How long it takes the neutral pose to catch up with how the phone is held. */
const BASELINE_SECONDS = 2.5;
/** Smoothing on the output; hides hand jitter and accelerometer noise. */
const SMOOTH_SECONDS = 0.07;
const G = 9.81;
/** iOS reports gravity pointing down, Android reports the reaction force. Align on Android's sign. */
const SIGN = Platform.OS === 'ios' ? -1 : 1;

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

/**
 * Phone tilt as a UI-thread shared value, -1..1 on each axis, relative to a
 * neutral pose that slowly follows however the player holds the phone.
 *
 * Sensor data never touches the JS thread. Prefers the gravity sensor and
 * falls back to the raw accelerometer on phones without one (common on cheap
 * devices without a gyroscope). With `autoSway` on, a fixed sweep replaces the
 * sensor, which gives a repeatable load for comparing frame rates.
 */
export function useDeviceTilt(autoSway: SharedValue<boolean>) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto' });
  const accel = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 'auto' });

  const tilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const source = useSharedValue<number>(TiltSource.None);
  const baseX = useSharedValue(Number.NaN);
  const baseY = useSharedValue(Number.NaN);

  useFrameCallback((frame) => {
    'worklet';
    const dt = Math.min(frame.timeSincePreviousFrame ?? 16, 64) / 1000;
    let tx = 0;
    let ty = 0;

    if (autoSway.get()) {
      const t = frame.timestamp / 1000;
      tx = Math.sin(t * 1.1) * 0.85;
      ty = Math.sin(t * 0.7 + 1) * 0.6;
      source.set(TiltSource.AutoSway);
    } else {
      const g = gravity.sensor.get();
      const hasGravity = g.x !== 0 || g.y !== 0 || g.z !== 0;
      const v = hasGravity ? g : accel.sensor.get();
      const hasData = v.x !== 0 || v.y !== 0 || v.z !== 0;
      source.set(hasGravity ? TiltSource.Gravity : hasData ? TiltSource.Accelerometer : TiltSource.None);

      if (hasData) {
        const gx = (SIGN * v.x) / G;
        const gy = (SIGN * v.y) / G;
        if (Number.isNaN(baseX.get())) {
          baseX.set(gx);
          baseY.set(gy);
        }
        const k = 1 - Math.exp(-dt / BASELINE_SECONDS);
        baseX.set(baseX.get() + (gx - baseX.get()) * k);
        baseY.set(baseY.get() + (gy - baseY.get()) * k);
        // Right edge dipping makes x negative; top edge tipping back makes y negative.
        tx = clamp((baseX.get() - gx) / RANGE, -1, 1);
        ty = clamp((baseY.get() - gy) / RANGE, -1, 1);
      }
    }

    const s = 1 - Math.exp(-dt / SMOOTH_SECONDS);
    const prev = tilt.get();
    tilt.set({ x: prev.x + (tx - prev.x) * s, y: prev.y + (ty - prev.y) * s });
  });

  return { tilt, source };
}
