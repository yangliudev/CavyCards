import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';

import { Coin } from '@/features/coins/coin';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { useNow } from '@/features/time/use-now';
import { earningRate, earningsCapacity, penComfort } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { useHerdNow } from './use-herd-now';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

/** "1.2", "0.45": a rate with a sensible number of decimals. */
function formatRate(rate: number): string {
  return rate >= 10 ? rate.toFixed(0) : rate >= 1 ? rate.toFixed(1) : rate.toFixed(2);
}

/**
 * The coins the herd has earned, filling up toward what the pen holds, and
 * a button to collect them. Ticks every second on its own, so the rest of the
 * herd screen doesn't re-render with it. `compact` is a small pill for over
 * the fullscreen pen.
 */
export function EarningsBar({ compact = false }: { compact?: boolean }) {
  const now = useNow(1000);
  const { herd, earnings } = useHerdNow(now);
  const pen = useGameStore((s) => s.pen);
  const { set, herd: rules } = GAME_RULES;
  const [plus, setPlus] = useState<{ amount: number; key: number } | null>(null);
  const collects = useRef(0);

  const rate = earningRate(herd, pen, set, rules, now);
  const capacity = earningsCapacity(herd, pen, set, rules);
  const comfort = penComfort(pen, set, rules);
  const waiting = earnings.waiting;
  const whole = Math.floor(waiting);
  const full = capacity > 0 && waiting >= capacity - 0.001;
  const share = capacity > 0 ? Math.min(1, waiting / capacity) : 0;

  const onCollect = () => {
    const amount = useGameStore.getState().collect();
    if (amount === null) return;
    feel('success');
    collects.current += 1;
    const key = collects.current;
    setPlus({ amount, key });
    setTimeout(() => setPlus((p) => (p?.key === key ? null : p)), 1100);
  };

  const detail =
    herd.length === 0
      ? 'Your herd earns coins on its own.'
      : full
        ? 'Full! Collect to keep earning.'
        : `${formatRate(rate)} coins an hour · comfort ${comfort} (+${Math.round(comfort * rules.earning.perComfort * 100)}%)`;

  const collectButton = (
    <Pressable
      style={[styles.collect, compact && styles.collectCompact, whole < 1 && styles.collectOff]}
      onPress={onCollect}
      disabled={whole < 1}
      accessibilityRole="button"
      accessibilityLabel={`Collect ${whole} coins`}>
      <Text style={[styles.collectText, compact && styles.collectTextCompact]}>Collect</Text>
    </Pressable>
  );
  const plusFloat = plus && (
    <Animated.View
      key={plus.key}
      entering={FadeInDown.duration(250)}
      exiting={FadeOutUp.duration(400)}
      style={[styles.plus, compact && styles.plusCompact]}
      pointerEvents="none">
      <View style={styles.row}>
        <Text style={styles.plusText}>+{plus.amount}</Text>
        <Coin size={16} />
      </View>
    </Animated.View>
  );

  if (compact) {
    return (
      <View style={styles.pill}>
        <View style={styles.row} accessibilityLabel={`${whole} coins waiting, the pen holds ${Math.floor(capacity)}`}>
          <Coin size={16} />
          <Text style={styles.pillText}>
            {whole}
            <Text style={styles.of}> / {Math.floor(capacity)}</Text>
          </Text>
        </View>
        <View style={styles.pillTrack}>
          <View style={[styles.fill, full && styles.fillFull, { width: `${share * 100}%` }]} />
        </View>
        {collectButton}
        {plusFloat}
      </View>
    );
  }

  return (
    <View style={styles.bar}>
      <View style={styles.body}>
        <View style={styles.row} accessibilityLabel={`${whole} coins waiting, the pen holds ${Math.floor(capacity)}`}>
          <Coin size={18} />
          <Text style={styles.amount}>
            {whole}
            <Text style={styles.of}> / {Math.floor(capacity)} coins waiting</Text>
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, full && styles.fillFull, { width: `${share * 100}%` }]} />
        </View>
        <Text style={styles.detail} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {detail}
        </Text>
      </View>
      {collectButton}
      {plusFloat}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  body: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  amount: { color: BROWN, fontSize: 17, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
  of: { color: MUTED, fontSize: 13, fontFamily: Font.medium },
  track: { height: 7, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#e8a07e' },
  fillFull: { backgroundColor: '#7cbf6a' },
  detail: { color: MUTED, fontSize: 12, fontFamily: Font.regular },
  collect: { backgroundColor: ACCENT, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  collectOff: { opacity: 0.4 },
  collectText: { color: 'white', fontSize: 14, fontFamily: Font.bold },
  collectCompact: { paddingHorizontal: 12, paddingVertical: 6 },
  collectTextCompact: { fontSize: 13 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255,250,243,0.92)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  pillText: { color: BROWN, fontSize: 15, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
  pillTrack: { width: 44, height: 6, borderRadius: 3, backgroundColor: '#efdfcd', overflow: 'hidden' },
  plus: { position: 'absolute', right: 20, top: -12 },
  plusCompact: { right: 10, top: 34 },
  plusText: { color: ACCENT, fontSize: 16, fontFamily: Font.bold },
});
