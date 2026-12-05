import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { CardInfo } from '@/features/cards/card-info';
import { TiltingCard } from '@/features/cards/tilting-card';
import { Font } from '@/features/fonts/fonts';
import { copiesOf } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/** One card from the binder, large, tilting with the phone or a finger so the foil catches the light. */
export function CardDetailScreen({ cardId }: { cardId: string }) {
  const insets = useSafeAreaInsets();
  const card = GAME_RULES.set.cards.find((c) => c.id === cardId);
  const copies = useGameStore((s) => copiesOf(s.collection, cardId));
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <CloseButton />

      {card && copies > 0 ? (
        <>
          <View
            style={styles.stage}
            onLayout={(e) => setStage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
            {stage && <TiltingCard card={card} width={stage.width} height={stage.height} />}
          </View>
          <CardInfo card={card} copies={copies} />
          <Text style={styles.hint}>Tilt your phone or drag the card</Text>
        </>
      ) : (
        <View style={styles.missing}>
          <Text style={styles.missingText}>You haven&apos;t found this card yet.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  stage: { flex: 1 },
  hint: { fontFamily: Font.regular, color: '#b0967f', fontSize: 13, marginTop: 12, textAlign: 'center' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  missingText: { color: '#8a6f5c', fontSize: 15, fontFamily: Font.regular },
});
