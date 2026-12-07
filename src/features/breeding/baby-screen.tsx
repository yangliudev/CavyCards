import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { CardInfo } from '@/features/cards/card-info';
import { flipInMs, TiltingCard } from '@/features/cards/tilting-card';
import { Font } from '@/features/fonts/fonts';
import { copiesOf } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

const HEART = '♥︎';

/** Doing it again from this screen, without going back: breeding the same pair, say. */
export interface Again {
  /** "Breed again". */
  label: string;
  /** How many more times the player can, shown on the button; 0 hides it. */
  left: number;
  /** Does it again, returning what came out (or null if it couldn't). */
  run: () => { cardId: string; isNew: boolean } | null;
}

interface BabyScreenProps {
  cardId: string;
  isNew: boolean;
  /** The line above the card. */
  kicker?: string;
  /** Turn the card over quickly: the screen before already had a moment of its own. */
  fast?: boolean;
  again?: Again;
}

/**
 * A new card from breeding, evolving or combining: the card turns over, then
 * its details fade in. With `again`, a button does it once more right here
 * (breeding the same pair, combining again) and the next card turns over in
 * its place, quickly, since players do this many times in a row.
 */
export function BabyScreen({ cardId: firstId, isNew: firstNew, kicker = 'It’s a baby!', fast = false, again }: BabyScreenProps) {
  const insets = useSafeAreaInsets();
  // The card shown: the first, then each one made again here.
  const [shown, setShown] = useState({ cardId: firstId, isNew: firstNew, round: 0 });
  const card = GAME_RULES.set.cards.find((c) => c.id === shown.cardId);
  const copies = useGameStore((s) => copiesOf(s.collection, shown.cardId));
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);
  const quick = fast || shown.round > 0;

  const info = useSharedValue(0);
  const hearts = useSharedValue(0);
  useEffect(() => {
    info.set(0);
    info.set(withDelay(flipInMs(quick), withTiming(1, { duration: 260 })));
    hearts.set(0);
    hearts.set(withDelay(flipInMs(quick) - 120, withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })));
  }, [shown.round, quick, info, hearts]);
  const infoStyle = useAnimatedStyle(() => ({
    opacity: info.get(),
    transform: [{ translateY: (1 - info.get()) * 10 }],
  }));
  const heartsStyle = useAnimatedStyle(() => ({
    opacity: hearts.get() > 0 ? 1 - hearts.get() : 0,
    transform: [{ translateY: -hearts.get() * 60 }, { scale: 0.8 + hearts.get() * 0.6 }],
  }));

  // The buttons are hidden while the card turns over; taps on them then don't count.
  const busyUntil = useRef(0);
  const onAgain = () => {
    if (Date.now() < busyUntil.current) return;
    const next = again?.run();
    if (!next) return;
    busyUntil.current = Date.now() + flipInMs(true);
    setShown((s) => ({ cardId: next.cardId, isNew: next.isNew, round: s.round + 1 }));
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <CloseButton />
      <Text style={styles.kicker}>{kicker}</Text>

      {card && copies > 0 ? (
        <>
          <View
            style={styles.stage}
            onLayout={(e) => setStage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
            {stage && (
              <TiltingCard
                key={shown.round}
                card={card}
                width={stage.width}
                height={stage.height}
                isNew={shown.isNew}
                flipIn
                fast={quick}
              />
            )}
            <Animated.View style={[styles.hearts, heartsStyle]} pointerEvents="none">
              <Text style={styles.heartsText}>{`${HEART} ${HEART} ${HEART}`}</Text>
            </Animated.View>
          </View>
          <Animated.View style={[styles.info, infoStyle]}>
            <CardInfo card={card} copies={copies} />
            <View style={styles.buttons}>
              {again && again.left > 0 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onAgain}
                  style={({ pressed }) => [styles.again, pressed && styles.pressed]}>
                  <Text style={styles.againText}>{again.label}</Text>
                  <Text style={styles.againLeft}>{again.left} more</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => router.back()}
                style={({ pressed }) => [styles.done, again && again.left > 0 && styles.doneQuiet, pressed && styles.pressed]}>
                <Text style={[styles.doneText, again && again.left > 0 && styles.doneQuietText]}>Done</Text>
              </Pressable>
            </View>
          </Animated.View>
        </>
      ) : (
        <View style={styles.stage} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  kicker: { color: '#e2577a', fontSize: 22, fontFamily: Font.bold, textAlign: 'center', marginTop: 8 },
  stage: { flex: 1 },
  hearts: { position: 'absolute', alignSelf: 'center', top: '40%' },
  heartsText: { color: '#e2577a', fontSize: 30, fontFamily: Font.semibold, letterSpacing: 6 },
  info: { gap: 18 },
  buttons: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  again: {
    minWidth: 160,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
    backgroundColor: '#c0603f',
  },
  againText: { color: 'white', fontSize: 17, fontFamily: Font.bold },
  againLeft: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontFamily: Font.medium },
  done: {
    minWidth: 140,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#c0603f',
  },
  doneQuiet: { backgroundColor: 'white', borderWidth: 1.5, borderColor: '#c0603f' },
  pressed: { opacity: 0.85 },
  doneText: { color: 'white', fontSize: 17, fontFamily: Font.bold },
  doneQuietText: { color: '#c0603f' },
});
