import { Canvas } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { CARD_ASPECT, useCardFonts } from '@/features/cards/card-face';
import { CardThumbnail } from '@/features/cards/card-thumbnail';
import { formatPercent, rarityPips } from '@/features/cards/format';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { formatSpan } from '@/features/time/countdown';
import { pigIn } from '@/game/card-set';
import { copiesOf } from '@/game/collection';
import { canEvolveFurther, evolveOdds } from '@/game/evolve';
import { comfortMultiplier, growthNeeded, isHappy, pigRate, timeToEvolve } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

import { NEED_ICON } from './pen-pig';
import { useHerdNow } from './use-herd-now';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const CARD_W = 76;
/** The likeliest cards it might become are listed. */
const LISTED = 3;

interface PigPanelProps {
  cardId: string;
  now: number;
  onClose: () => void;
}

/**
 * How one guinea pig in the herd is doing: whether it's happy, what it earns,
 * how close it is to evolving and what it might become. Evolve it when it's
 * ready, or take it out of the herd.
 */
export function PigPanel({ cardId, now, onClose }: PigPanelProps) {
  const { herd } = useHerdNow(now);
  const pen = useGameStore((s) => s.pen);
  const collection = useGameStore((s) => s.collection);
  const fonts = useCardFonts(CARD_W);
  const { set, herd: rules, breeding } = GAME_RULES;

  const pig = herd.find((p) => p.cardId === cardId);
  const card = pigIn(set, cardId);
  if (!pig || !card) return null;

  const happy = isHappy(pig, now);
  const rate = pigRate(cardId, set, rules) * comfortMultiplier(pen, set, rules);
  const needed = growthNeeded(cardId, set, rules);
  const left = timeToEvolve(pig, set, rules, now);
  const ready = left === 0;
  const canGrow = needed !== null && canEvolveFurther(set, card);
  // What it could become: cards not found yet count as one choice, so they aren't given away (or listed three times).
  const odds = canGrow
    ? evolveOdds(
        set,
        card,
        breeding,
        herd.map((p) => p.cardId),
      )
    : [];
  const unfoundChance = odds.filter((o) => copiesOf(collection, o.card.id) === 0).reduce((sum, o) => sum + o.chance, 0);
  const choices = [
    ...(unfoundChance > 0 ? [{ label: 'a card you haven’t found', chance: unfoundChance }] : []),
    ...odds.filter((o) => copiesOf(collection, o.card.id) > 0).map((o) => ({ label: o.card.name, chance: o.chance })),
  ]
    .sort((a, b) => b.chance - a.chance)
    .slice(0, LISTED);

  const evolve = () => {
    const evolved = useGameStore.getState().evolve(cardId);
    if (!evolved) return;
    feel('thud');
    onClose();
    router.push({
      pathname: '/evolved/[id]',
      params: { id: evolved.card.id, new: evolved.isNew ? '1' : '0', from: evolved.from.id },
    });
  };

  const takeOut = () => {
    Alert.alert(`Take ${card.name} out of the herd?`, `You keep the card, but ${card.name}'s growth toward evolving starts over.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Take out',
        style: 'destructive',
        onPress: () => {
          useGameStore.getState().removeFromHerd(cardId);
          onClose();
        },
      },
    ]);
  };

  const mood = pig.need
    ? `Wants ${pig.need === 'pets' ? 'pets' : `a ${pig.need}`} ${NEED_ICON[pig.need]}`
    : happy
      ? `Happy for ${formatSpan(pig.happyUntil - now)}`
      : 'Content';

  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOutDown.duration(180)} style={styles.panel}>
      <View style={styles.top}>
        <Canvas style={{ width: CARD_W, height: CARD_W * CARD_ASPECT }}>
          <CardThumbnail card={card} width={CARD_W} fonts={fonts} />
        </Canvas>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={1}>
              {card.name}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Text style={styles.close}>✕</Text>
            </Pressable>
          </View>
          <Text style={styles.detail}>
            {rarityPips(card.rarity)} · {mood}
          </Text>
          <Text style={styles.detail}>
            Earns {rate.toFixed(2)} treats an hour{happy ? `, ${(rate * (1 + rules.happy.boost)).toFixed(2)} while happy` : ''}
          </Text>
          {canGrow && needed !== null ? (
            <>
              <View style={styles.track}>
                <View style={[styles.fill, ready && styles.fillReady, { width: `${Math.min(1, pig.grown / needed) * 100}%` }]} />
              </View>
              <Text style={styles.detail}>
                {ready
                  ? 'Ready to evolve into a rarer card!'
                  : `Can evolve in about ${formatSpan(left ?? 0)}${happy ? '' : '. Keep it happy to grow faster.'}`}
              </Text>
            </>
          ) : (
            <Text style={styles.detail}>As rare as guinea pigs come: this one won&apos;t evolve.</Text>
          )}
        </View>
      </View>

      {choices.length > 0 && (
        <Text style={styles.odds} numberOfLines={2}>
          Could become: {choices.map((c) => `${c.label} ${formatPercent(c.chance)}`).join(', ')}
        </Text>
      )}

      <View style={styles.actions}>
        {ready && canGrow && (
          <Pressable style={styles.evolve} onPress={evolve} accessibilityRole="button">
            <Text style={styles.evolveText}>✨ Evolve</Text>
          </Pressable>
        )}
        <Pressable style={styles.secondary} onPress={takeOut} accessibilityRole="button">
          <Text style={styles.secondaryText}>Take out of herd</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    padding: 14,
    gap: 10,
    borderRadius: 20,
    backgroundColor: '#fffaf3',
    borderWidth: 1,
    borderColor: '#ecd6bd',
    shadowColor: '#5a3b2e',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  top: { flexDirection: 'row', gap: 12 },
  body: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { color: BROWN, fontSize: 20, fontFamily: Font.bold, flexShrink: 1 },
  close: { color: MUTED, fontSize: 18, fontFamily: Font.semibold, paddingHorizontal: 4 },
  detail: { color: MUTED, fontSize: 13, fontFamily: Font.regular },
  track: { height: 7, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden', marginTop: 2 },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#c9a4f0' },
  fillReady: { backgroundColor: '#f2c94c' },
  odds: { color: BROWN, fontSize: 13, fontFamily: Font.medium },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  evolve: { backgroundColor: ACCENT, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  evolveText: { color: 'white', fontSize: 15, fontFamily: Font.bold },
  secondary: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#e2c8b0',
  },
  secondaryText: { color: '#5a3b2e', fontSize: 13, fontFamily: Font.semibold },
});
