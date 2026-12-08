import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Coin } from '@/features/coins/coin';
import { Font } from '@/features/fonts/fonts';

export interface Point {
  x: number;
  y: number;
}

const COINS = 6;
const COIN_SIZE = 22;
const FLY_MS = 440;
const STAGGER_MS = 40;
const LABEL_MS = 1500;
const SPENT = '#c2453a';

/**
 * Paying for a pack, made hard to miss: coins fly from the coins pill into
 * the pack, and the price pops up over the pack in red and floats away. The
 * pill itself shows the new count and "−10" as well, but up in the corner
 * that's easy to overlook while watching the pack. Mount it once per pack
 * paid for (give it a new key each time); it draws nothing once it's done.
 */
export function CoinSpend({ from, to, labelY, amount }: { from: Point; to: Point; labelY: number; amount: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: COINS }, (_, i) => (
        <FlyingCoin key={i} index={i} from={from} to={to} />
      ))}
      <SpentLabel y={labelY} amount={amount} />
    </View>
  );
}

function FlyingCoin({ index, from, to }: { index: number; from: Point; to: Point }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(index * STAGGER_MS, withTiming(1, { duration: FLY_MS, easing: Easing.in(Easing.quad) })));
  }, [t, index]);

  // Each coin bows up and out a little on its own arc, so they read as a
  // handful of coins rather than one.
  const spread = (index - (COINS - 1) / 2) * 16;
  const style = useAnimatedStyle(() => {
    const p = t.get();
    const arc = Math.sin(p * Math.PI);
    const x = from.x + (to.x - from.x) * p + spread * arc;
    const y = from.y + (to.y - from.y) * p - 70 * arc;
    return {
      opacity: p === 0 ? 0 : p > 0.85 ? (1 - p) / 0.15 : 1,
      transform: [{ translateX: x - COIN_SIZE / 2 }, { translateY: y - COIN_SIZE / 2 }, { scale: 1.15 - p * 0.45 }],
    };
  });
  return (
    <Animated.View style={[styles.coin, style]}>
      <Coin size={COIN_SIZE} />
    </Animated.View>
  );
}

function SpentLabel({ y, amount }: { y: number; amount: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: LABEL_MS, easing: Easing.out(Easing.quad) }));
  }, [t]);
  const style = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4,
      transform: [{ translateY: -36 * p }, { scale: p < 0.12 ? 0.6 + (p / 0.12) * 0.5 : 1.1 - Math.min(1, (p - 0.12) / 0.1) * 0.1 }],
    };
  });
  return (
    <View style={[styles.labelWrap, { top: y - 20 }]}>
      <Animated.View
        style={[styles.label, style]}
        accessible
        accessibilityLabel={`Spent ${amount} coins`}
        accessibilityLiveRegion="polite">
        <Text style={styles.labelText}>−{amount}</Text>
        <Coin size={22} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  coin: { position: 'absolute', left: 0, top: 0 },
  labelWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#fff1ee',
    borderWidth: 2,
    borderColor: SPENT,
  },
  labelText: { color: SPENT, fontSize: 24, fontFamily: Font.bold, fontVariant: ['tabular-nums'], includeFontPadding: false },
});
