import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { CardInfo } from '@/features/cards/card-info';
import { FLIP_IN_MS, TiltingCard } from '@/features/cards/tilting-card';
import { Font } from '@/features/fonts/fonts';
import { copiesOf } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/**
 * A new card from breeding or evolving: the card turns over, then its details
 * fade in. `kicker` is the line above it.
 */
export function BabyScreen({ cardId, isNew, kicker = 'It’s a baby!' }: { cardId: string; isNew: boolean; kicker?: string }) {
  const insets = useSafeAreaInsets();
  const card = GAME_RULES.set.cards.find((c) => c.id === cardId);
  const copies = useGameStore((s) => copiesOf(s.collection, cardId));
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);

  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(FLIP_IN_MS, withTiming(1, { duration: 300 })));
  }, [shown]);
  const infoStyle = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: (1 - shown.get()) * 10 }],
  }));

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <CloseButton />
      <Text style={styles.kicker}>{kicker}</Text>

      {card && copies > 0 ? (
        <>
          <View
            style={styles.stage}
            onLayout={(e) => setStage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
            {stage && <TiltingCard card={card} width={stage.width} height={stage.height} isNew={isNew} flipIn />}
          </View>
          <Animated.View style={[styles.info, infoStyle]}>
            <CardInfo card={card} copies={copies} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.back()}
              style={({ pressed }) => [styles.done, pressed && styles.donePressed]}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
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
  info: { gap: 18 },
  done: {
    alignSelf: 'center',
    minWidth: 180,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: '#c0603f',
  },
  donePressed: { opacity: 0.85 },
  doneText: { color: 'white', fontSize: 17, fontFamily: Font.bold },
});
