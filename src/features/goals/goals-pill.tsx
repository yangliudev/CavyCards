import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Font } from '@/features/fonts/fonts';
import { useNow } from '@/features/time/use-now';
import { claimableCount, goalDone } from '@/game/goals';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/**
 * "Goals 1/3": today's goals done, opening the goals screen. A dot shows
 * when there's a reward to claim. Rolls the day's goals when it mounts.
 */
export function GoalsPill() {
  const goals = useGameStore((s) => s.goals);
  useEffect(() => {
    useGameStore.getState().settle();
  }, []);

  const now = useNow(30_000);
  const done = goals.kinds.filter((k) => goalDone(goals, GAME_RULES.goals, k)).length;
  const claimable = claimableCount(goals, GAME_RULES.goals, now) > 0;
  const allDone = goals.kinds.length > 0 && goals.bonusClaimed;

  return (
    <Pressable
      style={[styles.pill, claimable && styles.ready]}
      onPress={() => router.push('/goals')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Today's goals: ${done} of ${goals.kinds.length} done${claimable ? ', a reward to claim' : ''}`}>
      <Text style={[styles.text, claimable && styles.readyText]}>
        {allDone ? 'Goals ✓' : `Goals ${done}/${goals.kinds.length}`}
      </Text>
      {claimable && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: '#efd9c2',
  },
  ready: { backgroundColor: '#c0603f', borderColor: '#c0603f' },
  text: { color: '#5a3b2e', fontSize: 13, fontFamily: Font.semibold },
  readyText: { color: 'white' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffe08a' },
});
