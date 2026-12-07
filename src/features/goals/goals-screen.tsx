import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { Coin } from '@/features/coins/coin';
import { CoinsPill } from '@/features/coins/coins-pill';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { Countdown, nextMidnight } from '@/features/time/countdown';
import { useNow } from '@/features/time/use-now';
import { goalDone, goalTarget, type GoalKind } from '@/game/goals';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';

const GOALS: Record<GoalKind, { icon: string; label: (n: number) => string; go: Href; where: string }> = {
  feed: {
    icon: '🥕',
    label: (n) => (n === 1 ? 'Feed a hungry guinea pig' : `Feed ${n} hungry guinea pigs`),
    go: '/herd',
    where: 'Herd',
  },
  pet: {
    icon: '💕',
    label: (n) => (n === 1 ? 'Pet a guinea pig that wants attention' : `Pet ${n} guinea pigs that want attention`),
    go: '/herd',
    where: 'Herd',
  },
  popcorn: { icon: '🍿', label: () => 'Catch a guinea pig popcorning', go: '/herd', where: 'Herd' },
  collect: {
    icon: '🧺',
    label: (n) => (n === 1 ? 'Collect coins from your herd' : `Collect coins from your herd ${n} times`),
    go: '/herd',
    where: 'Herd',
  },
  open: { icon: '🎴', label: (n) => (n === 1 ? 'Open a pack' : `Open ${n} packs`), go: '/', where: 'Packs' },
  newCard: { icon: '✨', label: () => 'Find a card you didn’t have', go: '/', where: 'Packs' },
  breed: { icon: '🍼', label: () => 'Breed a baby', go: '/breed', where: 'Breed' },
};

/** Today's goals: progress, claiming each one's coins, and the bonus for all of them. */
export function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const goals = useGameStore((s) => s.goals);
  const rules = GAME_RULES.goals;
  const now = useNow(30_000);
  // Shows "+5" and a coin floating up from whatever was just claimed.
  const [claimed, setClaimed] = useState<{ kind: GoalKind | 'bonus'; key: number } | null>(null);
  const claims = useRef(0);

  useEffect(() => {
    useGameStore.getState().settle();
  }, []);

  const claim = (kind: GoalKind | 'bonus') => {
    if (useGameStore.getState().claim(kind) === null) return;
    feel('success');
    claims.current += 1;
    const key = claims.current;
    setClaimed({ kind, key });
    setTimeout(() => setClaimed((c) => (c?.key === key ? null : c)), 1100);
  };

  const go = (href: Href) => {
    router.dismiss();
    router.navigate(href);
  };

  const allClaimed = goals.kinds.length > 0 && goals.claimed.length === goals.kinds.length;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Today’s goals</Text>
          <CoinsPill />
        </View>
        <Text style={styles.lead}>
          New goals in <Countdown to={nextMidnight(now)} />
        </Text>

        {goals.kinds.map((kind) => {
          const def = GOALS[kind];
          const target = goalTarget(rules, kind);
          const count = Math.min(goals.progress[kind] ?? 0, target);
          const done = goalDone(goals, rules, kind);
          const isClaimed = goals.claimed.includes(kind);
          return (
            <View key={kind} style={[styles.goal, isClaimed && styles.goalClaimed]}>
              <Text style={styles.icon}>{def.icon}</Text>
              <View style={styles.goalBody}>
                <Text style={styles.goalLabel}>{def.label(target)}</Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(count / target) * 100}%` }, done && styles.fillDone]} />
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.goalMeta}>
                    {count} of {target} · {rules.reward}
                  </Text>
                  <Coin size={12} />
                </View>
              </View>
              {isClaimed ? (
                <Text style={styles.claimedText}>Claimed ✓</Text>
              ) : done ? (
                <Pressable style={styles.claim} onPress={() => claim(kind)} accessibilityRole="button">
                  <Text style={styles.claimText}>Claim</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => go(def.go)} hitSlop={8} accessibilityRole="link">
                  <Text style={styles.goText}>{def.where} ›</Text>
                </Pressable>
              )}
              {claimed?.kind === kind && <Plus key={claimed.key} amount={rules.reward} />}
            </View>
          );
        })}

        {goals.kinds.length > 0 && (
          <View style={[styles.goal, styles.bonus, goals.bonusClaimed && styles.goalClaimed]}>
            <Text style={styles.icon}>🎁</Text>
            <View style={styles.goalBody}>
              <Text style={styles.goalLabel}>Claim all {goals.kinds.length} goals</Text>
              <View style={styles.metaRow}>
                <Text style={styles.goalMeta}>A bonus of {rules.bonus}</Text>
                <Coin size={12} />
              </View>
            </View>
            {goals.bonusClaimed ? (
              <Text style={styles.claimedText}>Claimed ✓</Text>
            ) : allClaimed ? (
              <Pressable style={styles.claim} onPress={() => claim('bonus')} accessibilityRole="button">
                <Text style={styles.claimText}>Claim</Text>
              </Pressable>
            ) : null}
            {claimed?.kind === 'bonus' && <Plus key={claimed.key} amount={rules.bonus} />}
          </View>
        )}

        {goals.kinds.length === 0 && <Text style={styles.lead}>Open a pack to get your first goals.</Text>}
      </ScrollView>
    </View>
  );
}

function Plus({ amount }: { amount: number }) {
  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutUp.duration(400)} style={styles.plus} pointerEvents="none">
      <View style={styles.metaRow}>
        <Text style={styles.plusText}>+{amount}</Text>
        <Coin size={16} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  lead: { color: MUTED, fontSize: 15, fontFamily: Font.medium, marginTop: -4, fontVariant: ['tabular-nums'] },
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    padding: 14,
  },
  goalClaimed: { opacity: 0.6 },
  bonus: { borderStyle: 'dashed', borderColor: '#e2b48f' },
  icon: { fontSize: 28, width: 36, textAlign: 'center' },
  goalBody: { flex: 1, gap: 5 },
  goalLabel: { color: BROWN, fontSize: 15, fontFamily: Font.semibold },
  track: { height: 7, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#e8a07e' },
  fillDone: { backgroundColor: '#7cbf6a' },
  goalMeta: { color: MUTED, fontSize: 12, fontFamily: Font.regular },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  claim: { backgroundColor: ACCENT, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  claimText: { color: 'white', fontSize: 14, fontFamily: Font.bold },
  claimedText: { color: '#5d9a4e', fontSize: 13, fontFamily: Font.semibold },
  goText: { color: ACCENT, fontSize: 13, fontFamily: Font.semibold },
  plus: { position: 'absolute', right: 18, top: -14 },
  plusText: { color: ACCENT, fontSize: 16, fontFamily: Font.bold },
});
