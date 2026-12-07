import { Canvas, Group, useClock, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { CARD_ASPECT, foilStrength, useCardFonts } from './card-face';
import { CardView, type Tilt } from './card-view';
import type { CardDef } from './types';
import { useCardArt } from './use-card-art';
import { useDeviceTilt } from './use-device-tilt';

/** Max card rotation from tilt, in radians (about 17°). */
const MAX_TILT = 0.3;
const MAX_CARD_WIDTH = 340;
const FLIP_DELAY_MS = 450;
const FLIP_MS = 700;
/** A quicker turn, for reveals the player repeats many times in a row (breeding again, combining again). */
const FAST_FLIP_DELAY_MS = 120;
const FAST_FLIP_MS = 460;

/** How long after mounting a `flipIn` card is face up. */
export function flipInMs(fast = false): number {
  return fast ? FAST_FLIP_DELAY_MS + FAST_FLIP_MS : FLIP_DELAY_MS + FLIP_MS;
}

/** How long after mounting a `flipIn` card is face up, at the usual pace. */
export const FLIP_IN_MS = flipInMs();

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(Math.max(v, lo), hi);
};

interface TiltingCardProps {
  card: CardDef;
  /** The space to fill; the card is centered in it at the largest size that fits. */
  width: number;
  height: number;
  isNew?: boolean;
  /** Start face down and turn over after a moment, for a reveal. */
  flipIn?: boolean;
  /** Turn over sooner and faster. */
  fast?: boolean;
}

/** One large card that tilts with the phone or a finger, so the foil catches the light. */
export function TiltingCard({ card, width, height, isNew = false, flipIn = false, fast = false }: TiltingCardProps) {
  const cardW = Math.min(width * 0.8, MAX_CARD_WIDTH, (height - 24) / CARD_ASPECT);
  const cardH = cardW * CARD_ASPECT;
  const fonts = useCardFonts(cardW);
  const cards = useMemo(() => [card], [card]);
  const art = useCardArt(cards, cardW, fonts, true);

  const autoSway = useSharedValue(false);
  const { tilt: deviceTilt } = useDeviceTilt(autoSway);
  const dragTilt = useSharedValue<Tilt>({ x: 0, y: 0 });
  const clock = useClock();
  /** 0 face down, 1 face up. */
  const turned = useSharedValue(flipIn ? 0 : 1);

  useEffect(() => {
    if (flipIn) {
      const delay = fast ? FAST_FLIP_DELAY_MS : FLIP_DELAY_MS;
      const duration = fast ? FAST_FLIP_MS : FLIP_MS;
      turned.set(withDelay(delay, withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) })));
    }
  }, [flipIn, fast, turned]);

  const tilt = useDerivedValue(() => {
    const device = deviceTilt.get();
    const drag = dragTilt.get();
    return { x: clamp(device.x + drag.x, -1, 1), y: clamp(device.y + drag.y, -1, 1) };
  });
  const frontVisible = useDerivedValue((): number => (turned.get() > 0.5 ? 1 : 0));
  const transform = useDerivedValue(() => {
    const t = tilt.get();
    const turn = turned.get();
    // Lift toward the viewer mid-flip, like a card turned over by hand.
    const lift = 1 + 0.08 * Math.sin(Math.PI * turn);
    return [
      { perspective: 900 },
      { scale: lift },
      { rotateY: Math.PI * (1 - turn) + t.x * MAX_TILT },
      { rotateX: -t.y * MAX_TILT },
    ];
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
              holoStrength={foilStrength(card)}
              tilt={tilt}
              clock={clock}
              frontVisible={frontVisible}
              isNew={isNew}
            />
          </Group>
        </Group>
      </Canvas>
    </GestureDetector>
  );
}
