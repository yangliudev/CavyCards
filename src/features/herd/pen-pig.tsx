import { Canvas } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PigArt } from '@/features/cards/pig-art';
import type { CardDef } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import type { Need } from '@/game/herd';

import { floorTop } from './pen';
import { VEGGIE_ICON } from './veggie-tray';

/** Pig drawings are 200 × 140. */
const PIG_ASPECT = 0.7;
const BUBBLE_SIZE = 38;
/** Above every guinea pig, whose depth is its y in the pen. */
const OVERLAY_Z = 10_000;
const HEART = '♥︎';
export const NEED_ICON: Record<Need, string> = { ...VEGGIE_ICON, pets: HEART };
/** A zooming guinea pig picks a new spot this often. */
const DASH_MS = 320;

/** Something for a guinea pig to show: a label floating up, and a motion. */
export interface PigReaction {
  key: number;
  label: string;
  motion: 'popcorn' | 'hop' | 'shake';
  hearts?: boolean;
}

export interface PigPosition {
  x: SharedValue<number>;
  y: SharedValue<number>;
}

interface PenPigProps {
  card: CardDef;
  need: Need | null;
  /** It has the zoomies: it dashes around until caught or time's up. */
  zooming: boolean;
  reaction: PigReaction | null;
  /** Its place in the herd, for a starting spot that doesn't overlap the others. */
  index: number;
  penW: number;
  penH: number;
  pigW: number;
  /** Shares where it is (or null when it leaves) so dropped veggies can find it. */
  register: (cardId: string, position: PigPosition | null) => void;
  onTap: (cardId: string) => void;
  /** Stroked long enough to count as petting. */
  onPetted: (cardId: string) => void;
}

/**
 * One guinea pig in the pen. It wanders on its own and shows a bubble with
 * what it wants. Stroke it to pet it, drop a veggie on it to feed it, tap it
 * to say hello, and tap it fast when it has the zoomies. The drawing is
 * static; only the view moves, on the UI thread.
 *
 * Pigs nearer the front draw over those behind. Depth is set once per move,
 * from where the pig is heading, rather than every frame: an animated zIndex
 * would cost a layout commit per frame. Bubbles and reactions follow the pig
 * in a layer above the whole herd, so another pig never hides them.
 */
export function PenPig({ card, need, zooming, reaction, index, penW, penH, pigW, register, onTap, onPetted }: PenPigProps) {
  const pigH = pigW * PIG_ASPECT;
  const minY = floorTop(penH) - pigH * 0.35;
  const maxX = penW - pigW;
  const maxY = penH - pigH - 4;

  // Start spots on a 3 × 2 grid, so a full pen doesn't begin in a pile.
  const col = index % 3;
  const row = Math.floor(index / 3) % 2;
  const startX = Math.max(0, Math.min(maxX, ((col + 0.5) / 3) * penW - pigW / 2));
  const startY = Math.max(minY, Math.min(maxY, minY + ((row + 0.35) / 2) * (maxY - minY)));
  const x = useSharedValue(startX);
  const y = useSharedValue(startY);
  const [depth, setDepth] = useState(() => Math.round(startY));
  const facing = useSharedValue(index % 2 === 0 ? 1 : -1);
  const walking = useSharedValue(0);
  const waddle = useSharedValue(0);
  const zoom = useSharedValue(0);
  const hop = useSharedValue(0);
  const shake = useSharedValue(0);
  const bubbleBob = useSharedValue(0);
  const float = useSharedValue(1);
  // Touch: how far the finger has stroked, and whether this stroke already counted.
  const held = useSharedValue(false);
  const stroked = useSharedValue(0);
  const petted = useSharedValue(false);
  const touchStart = useSharedValue({ x: 0, y: 0, t: 0 });
  const lastPoint = useSharedValue({ x: 0, y: 0 });
  const strokePx = pigW * 2.4;
  const tickPx = pigW * 0.4;

  useEffect(() => {
    register(card.id, { x, y });
    return () => register(card.id, null);
  }, [card.id, register, x, y]);

  useEffect(() => {
    waddle.set(withRepeat(withTiming(1, { duration: 170 }), -1, true));
    bubbleBob.set(withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [waddle, bubbleBob]);

  // Walk around: a stroll every few seconds, or a dash every DASH_MS with the zoomies.
  useEffect(() => {
    zoom.set(zooming ? 1 : 0);
    let timer: ReturnType<typeof setTimeout>;
    const moveTo = (tx: number, ty: number, duration: number, easing: (t: number) => number) => {
      facing.set(tx < x.get() ? -1 : 1);
      walking.set(1);
      setDepth(Math.round(ty));
      x.set(withTiming(tx, { duration, easing }));
      y.set(
        withTiming(ty, { duration, easing }, (finished) => {
          'worklet';
          if (finished) walking.set(0);
        }),
      );
    };
    const somewhere = () => ({ tx: Math.random() * maxX, ty: minY + Math.random() * (maxY - minY) });
    if (zooming) {
      const dash = () => {
        const { tx, ty } = somewhere();
        moveTo(tx, ty, DASH_MS, Easing.linear);
        timer = setTimeout(dash, DASH_MS);
      };
      dash();
    } else {
      const wander = () => {
        // Stay put while someone's stroking it.
        if (held.get()) {
          timer = setTimeout(wander, 1500);
          return;
        }
        const { tx, ty } = somewhere();
        const dist = Math.hypot(tx - x.get(), ty - y.get());
        const duration = Math.max(600, (dist / (pigW * 0.7)) * 1000);
        moveTo(tx, ty, duration, Easing.inOut(Easing.quad));
        timer = setTimeout(wander, duration + 1500 + Math.random() * 4500);
      };
      timer = setTimeout(wander, 800 + Math.random() * 3000);
    }
    return () => clearTimeout(timer);
  }, [zooming, maxX, maxY, minY, pigW, x, y, facing, walking, held, zoom]);

  // Play each new reaction once.
  useEffect(() => {
    if (!reaction) return;
    float.set(0);
    float.set(withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) }));
    const jump = (height: number, ms: number) =>
      withSequence(withTiming(height, { duration: ms }), withTiming(0, { duration: ms }));
    if (reaction.motion === 'popcorn') hop.set(withSequence(jump(1, 150), jump(0.7, 130), jump(0.45, 110)));
    else if (reaction.motion === 'hop') hop.set(jump(0.35, 130));
    else {
      shake.set(
        withSequence(
          withTiming(1, { duration: 60 }),
          withTiming(-1, { duration: 80 }),
          withTiming(1, { duration: 80 }),
          withTiming(0, { duration: 60 }),
        ),
      );
    }
  }, [reaction, float, hop, shake]);

  const gesture = usePanGesture({
    minDistance: 0,
    hitSlop: 10,
    onBegin: (e) => {
      'worklet';
      held.set(true);
      touchStart.set({ x: e.absoluteX, y: e.absoluteY, t: Date.now() });
      lastPoint.set({ x: e.absoluteX, y: e.absoluteY });
      stroked.set(0);
      petted.set(false);
    },
    onUpdate: (e) => {
      'worklet';
      const last = lastPoint.get();
      lastPoint.set({ x: e.absoluteX, y: e.absoluteY });
      const before = stroked.get();
      const after = before + Math.hypot(e.absoluteX - last.x, e.absoluteY - last.y);
      stroked.set(after);
      if (Math.floor(after / tickPx) > Math.floor(before / tickPx)) scheduleOnRN(feel, 'tick');
      if (!petted.get() && after >= strokePx) {
        petted.set(true);
        scheduleOnRN(onPetted, card.id);
      }
    },
    onFinalize: (e) => {
      'worklet';
      held.set(false);
      const start = touchStart.get();
      const isTap = Math.hypot(e.absoluteX - start.x, e.absoluteY - start.y) < 14 && Date.now() - start.t < 450;
      if (isTap && !petted.get()) scheduleOnRN(onTap, card.id);
      stroked.set(withTiming(0, { duration: 300 }));
    },
  });

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() + shake.get() * pigW * 0.06 }, { translateY: y.get() - hop.get() * pigH * 0.45 }],
  }));
  const overlayStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() - hop.get() * pigH * 0.45 }],
  }));
  const artStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: facing.get() },
      { rotate: `${walking.get() * (waddle.get() - 0.5) * (7 + zoom.get() * 9)}deg` },
    ],
  }));
  const puffStyle = useAnimatedStyle(() => ({ opacity: zoom.get() * (0.6 + waddle.get() * 0.4) }));
  const bubbleStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -bubbleBob.get() * 4 }] }));
  const floatStyle = useAnimatedStyle(() => ({
    opacity: 1 - float.get() * float.get(),
    transform: [{ translateY: -float.get() * 34 }],
  }));
  const meterStyle = useAnimatedStyle(() => {
    const p = Math.min(1, stroked.get() / strokePx);
    return { opacity: p > 0.02 ? 1 : 0, width: `${p * 100}%` };
  });

  const label = zooming ? 'has the zoomies, tap to catch' : need === null ? 'content' : need === 'pets' ? 'wants pets' : `wants a ${need}`;
  return (
    <>
      <Animated.View style={[styles.pig, { width: pigW, height: pigH, zIndex: depth }, bodyStyle]}>
        <GestureDetector gesture={gesture}>
          <Animated.View
            style={StyleSheet.absoluteFill}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${card.name}, ${label}`}>
            <Animated.View style={[StyleSheet.absoluteFill, artStyle]}>
              <Animated.Text style={[styles.puff, { top: pigH * 0.35 }, puffStyle]}>💨</Animated.Text>
              <Canvas style={{ width: pigW, height: pigH }}>
                <PigArt look={card.look} x={0} y={0} width={pigW} />
              </Canvas>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.pig, { width: pigW, height: pigH, zIndex: OVERLAY_Z }, overlayStyle]}>
        <View style={[styles.meterTrack, { top: -10, left: pigW * 0.2, width: pigW * 0.6 }]}>
          <Animated.View style={[styles.meterFill, meterStyle]} />
        </View>

        {zooming && !reaction ? (
          <View style={[styles.zoomTag, { width: pigW + 40, left: -20, top: -30 }]}>
            <Text style={styles.zoomText}>Zoomies! Tap!</Text>
          </View>
        ) : need && !reaction ? (
          <Animated.View style={[styles.bubble, { left: pigW / 2 - BUBBLE_SIZE / 2, top: -BUBBLE_SIZE + 4 }, bubbleStyle]}>
            <Text style={[styles.bubbleIcon, need === 'pets' && styles.heart]}>{NEED_ICON[need]}</Text>
          </Animated.View>
        ) : null}

        {reaction && (
          <Animated.View key={reaction.key} style={[styles.reaction, { width: pigW + 90, left: -45 }, floatStyle]}>
            {reaction.hearts && <Text style={styles.hearts}>{`${HEART} ${HEART}`}</Text>}
            <View style={styles.reactionPill}>
              <Text style={styles.reactionText}>{reaction.label}</Text>
            </View>
          </Animated.View>
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  pig: { position: 'absolute', left: 0, top: 0 },
  puff: { position: 'absolute', left: -22, fontSize: 20 },
  bubble: {
    position: 'absolute',
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#efd9c2',
  },
  bubbleIcon: { fontSize: 20 },
  heart: { color: '#e2577a', fontSize: 22, fontWeight: '700' },
  meterTrack: { position: 'absolute', height: 6, borderRadius: 3, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 3, backgroundColor: '#e2577a' },
  zoomTag: { position: 'absolute', alignItems: 'center' },
  zoomText: {
    color: 'white',
    fontSize: 13,
    fontWeight: '800',
    backgroundColor: '#c0603f',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  reaction: { position: 'absolute', top: -46, alignItems: 'center' },
  hearts: { color: '#e2577a', fontSize: 18, fontWeight: '700', marginBottom: 2 },
  reactionPill: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  reactionText: { color: '#5a3b2e', fontSize: 14, fontWeight: '800' },
});
