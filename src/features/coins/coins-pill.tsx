import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Font } from '@/features/fonts/fonts';
import { useGameStore } from '@/game/store';

import { Coin } from './coin';

const SPENT = '#c2453a';
const EARNED = '#4f9a3f';
const DELTA_MS = 1500;

/**
 * The player's coins, for screen headers. Same height as the goals pill
 * beside it. Whenever the coins change while it's on screen, it bumps and
 * shows the change, "−10" in red for a pack bought or "+5" in green, so
 * spending is never missed.
 */
export function CoinsPill() {
  const coins = useGameStore((s) => s.coins);
  // The coins last shown, and the change since, to show it as it happens.
  const [shown, setShown] = useState(coins);
  const [delta, setDelta] = useState<{ amount: number; key: number } | null>(null);
  const bump = useSharedValue(0);

  if (coins !== shown) {
    setShown(coins);
    setDelta({ amount: coins - shown, key: (delta?.key ?? 0) + 1 });
  }

  useEffect(() => {
    if (!delta) return;
    bump.set(withSequence(withTiming(1, { duration: 110 }), withTiming(0, { duration: 320 })));
    const id = setTimeout(() => setDelta((d) => (d?.key === delta.key ? null : d)), DELTA_MS);
    return () => clearTimeout(id);
  }, [delta, bump]);

  const spent = delta !== null && delta.amount < 0;
  const pillStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + bump.get() * 0.12 }] }));

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[styles.pill, delta && (spent ? styles.pillSpent : styles.pillEarned), pillStyle]}
        accessibilityLabel={`${coins} coins`}
        accessibilityLiveRegion="polite">
        <Coin size={18} />
        <Text style={[styles.text, delta && (spent ? styles.textSpent : styles.textEarned)]} numberOfLines={1}>
          {coins}
        </Text>
      </Animated.View>
      {delta && (
        <Animated.View
          key={delta.key}
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(300)}
          style={styles.delta}
          pointerEvents="none">
          <Text style={[styles.deltaText, spent ? styles.textSpent : styles.textEarned]}>
            {spent ? `−${-delta.amount}` : `+${delta.amount}`}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 0 },
  pill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#efd9c2',
  },
  pillSpent: { borderColor: SPENT, backgroundColor: '#fff1ee' },
  pillEarned: { borderColor: EARNED, backgroundColor: '#f1faec' },
  text: {
    minWidth: 18,
    color: '#5a3b2e',
    fontSize: 15,
    fontFamily: Font.bold,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    textAlign: 'center',
  },
  textSpent: { color: SPENT },
  textEarned: { color: EARNED },
  delta: {
    position: 'absolute',
    top: 38,
    right: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  deltaText: { fontSize: 15, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
});
