import { Canvas, Group, useClock, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_ASPECT, formatCardNumber, useCardFonts } from '@/features/cards/card-face';
import { CardView, type Tilt } from '@/features/cards/card-view';
import type { CardDef } from '@/features/cards/types';
import { useCardArt } from '@/features/cards/use-card-art';
import { useDeviceTilt } from '@/features/cards/use-device-tilt';
import { copiesOf } from '@/game/collection';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';

/** Max card rotation from tilt, in radians (about 17°). */
const MAX_TILT = 0.3;
const MAX_CARD_WIDTH = 340;

const FINISH_LABEL: Record<CardDef['finish'], string | null> = {
  plain: null,
  goldFrame: 'Gold frame',
  holo: 'Holo',
};

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

/** One card from the binder, large, tilting with the phone or a finger so the foil catches the light. */
export function CardDetailScreen({ cardId }: { cardId: string }) {
  const insets = useSafeAreaInsets();
  const card = GAME_RULES.set.cards.find((c) => c.id === cardId);
  const copies = useGameStore((s) => copiesOf(s.collection, cardId));
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={12}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel="Close">
        <Text style={styles.closeText}>Close</Text>
      </Pressable>

      {card && copies > 0 ? (
        <>
          <View
            style={styles.stage}
            onLayout={(e) => setStage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
            {stage && <TiltingCard card={card} width={stage.width} height={stage.height} />}
          </View>
          <View style={styles.info}>
            <Text style={styles.name}>{card.name}</Text>
            <Text style={styles.detail}>
              {card.subtitle} · {formatCardNumber(card.number)}
            </Text>
            <Text style={styles.detail}>
              {'●'.repeat(card.rarity) + '○'.repeat(4 - card.rarity)}
              {FINISH_LABEL[card.finish] ? ` · ${FINISH_LABEL[card.finish]}` : ''} ·{' '}
              {copies === 1 ? '1 copy' : `${copies} copies`}
            </Text>
            <Text style={styles.hint}>Tilt your phone or drag the card</Text>
          </View>
        </>
      ) : (
        <View style={styles.missing}>
          <Text style={styles.detail}>You haven&apos;t found this card yet.</Text>
        </View>
      )}
    </View>
  );
}

function TiltingCard({ card, width, height }: { card: CardDef; width: number; height: number }) {
  const cardW = Math.min(width * 0.8, MAX_CARD_WIDTH, (height - 24) / CARD_ASPECT);
  const cardH = cardW * CARD_ASPECT;
  const fonts = useCardFonts(cardW);
  const cards = useMemo(() => [card], [card]);
  const art = useCardArt(cards, cardW, fonts, true);

  const autoSway = useSharedValue(false);
  const { tilt: deviceTilt } = useDeviceTilt(autoSway);
  const dragTilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const clock = useClock();
  const frontVisible = useSharedValue(1);

  const tilt = useDerivedValue(() => {
    const device = deviceTilt.get();
    const drag = dragTilt.get();
    return { x: clamp(device.x + drag.x, -1, 1), y: clamp(device.y + drag.y, -1, 1) };
  });
  const transform = useDerivedValue(() => {
    const t = tilt.get();
    return [{ perspective: 900 }, { rotateY: t.x * MAX_TILT }, { rotateX: -t.y * MAX_TILT }];
  });

  const pan = usePanGesture({
    minDistance: 0,
    onUpdate: (e) => {
      'worklet';
      dragTilt.set({ x: clamp(e.translationX / 140, -1, 1), y: clamp(e.translationY / 140, -1, 1) });
    },
    onFinalize: () => {
      'worklet';
      dragTilt.set(withSpring({ x: 0, y: 0 }));
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <Canvas style={{ width, height }}>
        <Group transform={[{ translateX: (width - cardW) / 2 }, { translateY: (height - cardH) / 2 }]}>
          <Group transform={transform} origin={vec(cardW / 2, cardH / 2)}>
            <CardView
              card={card}
              width={cardW}
              fonts={fonts}
              faceImage={art.faces[card.id] ?? null}
              backImage={art.back}
              holoStrength={card.finish === 'holo' ? 1 : 0}
              tilt={tilt}
              clock={clock}
              frontVisible={frontVisible}
            />
          </Group>
        </Group>
      </Canvas>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  close: {
    alignSelf: 'flex-start',
    marginLeft: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#e2c8b0',
  },
  closeText: { color: '#5a3b2e', fontSize: 14, fontWeight: '600' },
  stage: { flex: 1 },
  info: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  name: { color: '#4a3128', fontSize: 24, fontWeight: '700' },
  detail: { color: '#8a6f5c', fontSize: 15, fontWeight: '500', textAlign: 'center' },
  hint: { color: '#b0967f', fontSize: 13, marginTop: 8 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
