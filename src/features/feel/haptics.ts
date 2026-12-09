import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettings } from '@/features/settings/settings-store';

/**
 * Haptics by meaning, so screens say what happened rather than which motor
 * pattern to play.
 * - tick: a small step (a card flips, a stroke goes on)
 * - tap: a button-like press
 * - thud: something big lands (a rare card, a catch)
 * - success: it worked (fed the right veggie, claimed a reward)
 * - reject: it didn't (the wrong veggie)
 */
export type Feel = 'tick' | 'tap' | 'thud' | 'success' | 'reject';

// On Android, performAndroidHapticsAsync follows the system's touch feedback
// setting and needs no vibration permission; Expo recommends it over the
// Vibrator-based calls there.
const ANDROID: Record<Feel, Haptics.AndroidHaptics> = {
  tick: Haptics.AndroidHaptics.Segment_Tick,
  tap: Haptics.AndroidHaptics.Virtual_Key,
  thud: Haptics.AndroidHaptics.Long_Press,
  success: Haptics.AndroidHaptics.Confirm,
  reject: Haptics.AndroidHaptics.Reject,
};

function playIos(kind: Feel): Promise<void> {
  switch (kind) {
    case 'tick':
      return Haptics.selectionAsync();
    case 'tap':
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    case 'thud':
      return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    case 'success':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    case 'reject':
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }
}

/** Plays a haptic, unless vibration is off in settings. Never throws: a device without haptics simply feels nothing. */
export function feel(kind: Feel): void {
  if (Platform.OS === 'web' || !useSettings.getState().haptics) return;
  const played = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(ANDROID[kind]) : playIos(kind);
  played.catch(() => {});
}
