import { useEffect, useRef, useState } from 'react';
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

import type { PigCard } from '@/features/cards/types';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import type { Need } from '@/game/herd';

import { ART_ASPECT, floorTop } from './pen';
import { VEGGIE_ICON } from './veggie-tray';

const BUBBLE_SIZE = 38;
/** Above every guinea pig, whose depth is its y in the pen. */
const OVERLAY_Z = 10_000;
const HEART = '♥︎';
export const NEED_ICON: Record<Need, string> = { ...VEGGIE_ICON, pets: HEART };
/** One popcorn hop, up and down. */
const POP_MS = 340;
/** A popcorning guinea pig zooms to a new spot this fast. */
const DASH_MS = 320;

/** Something for a guinea pig to show: a label floating up (if any), and a motion. */
export interface PigReaction {
  key: number;
  label?: string;
  motion: 'popcorn' | 'hop' | 'shake';
  hearts?: boolean;
}

/**
 * Where a guinea pig is and how it's moving, in pen coordinates. The pen's
 * scene draws it from these on the UI thread; dropped veggies find it by them.
 */
export interface PigMotion {
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** 1 facing right, -1 facing left. */
  facing: SharedValue<number>;
  /** 1 while walking, for the waddle. */
  walking: SharedValue<number>;
  /** Swings 0 to 1 and back, all the time. */
  waddle: SharedValue<number>;
  /** 1 while popcorning: it zooms about with a bigger waddle, and twists in the air as it hops. */
  popcorn: SharedValue<number>;
  /** Up off the ground, 0 to 1. */
  hop: SharedValue<number>;
  /** A head shake, -1 to 1. */
  shake: SharedValue<number>;
}

interface PenPigProps {
  card: PigCard;
  need: Need | null;
  /** It's happy: it earns and grows faster. */
  happy: boolean;
  /** It has grown enough to evolve. */
  ready: boolean;
  /** It's popcorning: it hops around until caught or time's up. */
  popcorning: boolean;
  reaction: PigReaction | null;
  /** Its place in the herd, for a starting spot that doesn't overlap the others. */
  index: number;
  /** The left edge of the area it lives in, in pen coordinates. */
  areaX: number;
  /** One area's size: the pen on screen. */
  areaW: number;
  penH: number;
  pigW: number;
  /** Shares how it moves (or null when it leaves), for drawing it and for dropped veggies. */
  register: (cardId: string, motion: PigMotion | null) => void;
  onTap: (cardId: string) => void;
  /** Stroked long enough to count as petting. */
  onPetted: (cardId: string) => void;
}

/**
 * One guinea pig in the pen. It wanders around the area it lives in and
 * shows a bubble with what it wants, or a sparkle when it's ready to evolve.
 * Stroke it to pet it, drop a veggie on it to feed it, tap it to see how
 * it's doing, and tap it fast while it's popcorning.
 *
 * It isn't drawn here: the pen's scene draws every guinea pig in one canvas
 * from the motion this shares. This is the invisible view that follows it
 * for touch, and its bubbles and reactions, in a layer above the whole herd
 * so another guinea pig never hides them. Pigs nearer the front take touches
 * first; that depth is set once per move rather than every frame, since an
 * animated zIndex would cost a layout commit per frame.
 */
export function PenPig({
  card,
  need,
  happy,
  ready,
  popcorning,
  reaction,
  index,
  areaX,
  areaW,
  penH,
  pigW,
  register,
  onTap,
  onPetted,
}: PenPigProps) {
  const pigH = pigW * ART_ASPECT;
  const minX = areaX;
  const minY = floorTop(penH) - pigH * 0.35;
  const maxX = areaX + areaW - pigW;
  const maxY = penH - pigH - 4;

  // Start spots on a 3 × 2 grid in its area, so a full area doesn't begin in a pile.
  const col = index % 3;
  const row = Math.floor(index / 3) % 2;
  const startX = Math.max(minX, Math.min(maxX, areaX + ((col + 0.5) / 3) * areaW - pigW / 2));
  const startY = Math.max(minY, Math.min(maxY, minY + ((row + 0.35) / 2) * (maxY - minY)));
  const x = useSharedValue(startX);
  const y = useSharedValue(startY);
  const [depth, setDepth] = useState(() => Math.round(startY));
  const facing = useSharedValue(index % 2 === 0 ? 1 : -1);
  const walking = useSharedValue(0);
  const waddle = useSharedValue(0);
  const popcorn = useSharedValue(0);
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
    register(card.id, { x, y, facing, walking, waddle, popcorn, hop, shake });
    return () => register(card.id, null);
  }, [card.id, register, x, y, facing, walking, waddle, popcorn, hop, shake]);

  // When the pen changes size (going fullscreen and back), stay in the same
  // place relative to the area and the floor. Moving to another area (after
  // the herd changes) isn't handled here: it just walks over there.
  const bounds = useRef({ areaX, areaW, penH });
  useEffect(() => {
    const before = bounds.current;
    bounds.current = { areaX, areaW, penH };
    if (before.areaW === areaW && before.penH === penH) return;
    const fx = (x.get() - before.areaX) / Math.max(1, before.areaW);
    const fy = y.get() / Math.max(1, before.penH);
    walking.set(0);
    x.set(Math.max(minX, Math.min(maxX, areaX + fx * areaW)));
    y.set(Math.max(minY, Math.min(maxY, fy * penH)));
  }, [areaX, areaW, penH, minX, maxX, minY, maxY, x, y, walking]);

  useEffect(() => {
    waddle.set(withRepeat(withTiming(1, { duration: 170 }), -1, true));
    bubbleBob.set(withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [waddle, bubbleBob]);

  // Walk around: a stroll every few seconds, or zooming and hopping about while popcorning.
  useEffect(() => {
    popcorn.set(popcorning ? 1 : 0);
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
    const somewhere = () => ({ tx: minX + Math.random() * (maxX - minX), ty: minY + Math.random() * (maxY - minY) });
    if (popcorning) {
      // The zoomies with popcorn: a few dashes from spot to spot at full
      // speed, kicking up dust, then a hop or two straight up, sometimes
      // turning around in the air, and off again.
      const up = withTiming(1, { duration: POP_MS / 2, easing: Easing.out(Easing.quad) });
      const down = withTiming(0, { duration: POP_MS / 2, easing: Easing.in(Easing.quad) });
      const dashes = () => 2 + Math.floor(Math.random() * 2);
      let dashesLeft = dashes();
      const next = () => {
        if (dashesLeft > 0) {
          dashesLeft -= 1;
          const { tx, ty } = somewhere();
          moveTo(tx, ty, DASH_MS, Easing.linear);
          timer = setTimeout(next, DASH_MS);
          return;
        }
        const hops = Math.random() < 0.5 ? 1 : 2;
        hop.set(withRepeat(withSequence(up, down), hops));
        if (Math.random() < 0.5) facing.set(-facing.get());
        dashesLeft = dashes();
        timer = setTimeout(next, POP_MS * hops + 80);
      };
      next();
      return () => {
        clearTimeout(timer);
        hop.set(withTiming(0, { duration: 120 }));
      };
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
  }, [popcorning, minX, maxX, maxY, minY, pigW, x, y, facing, walking, held, popcorn, hop]);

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
  // A puff of dust behind it as it zooms, on whichever side is behind.
  const puffStyle = useAnimatedStyle(() => ({
    opacity: popcorn.get() * walking.get() * (0.6 + waddle.get() * 0.4),
    transform: [{ translateX: facing.get() > 0 ? -22 : pigW - 2 }, { scaleX: facing.get() }],
  }));
  const bubbleStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -bubbleBob.get() * 4 }] }));
  const floatStyle = useAnimatedStyle(() => ({
    opacity: 1 - float.get() * float.get(),
    transform: [{ translateY: -float.get() * 34 }],
  }));
  const meterStyle = useAnimatedStyle(() => {
    const p = Math.min(1, stroked.get() / strokePx);
    return { opacity: p > 0.02 ? 1 : 0, width: `${p * 100}%` };
  });

  const label = [
    popcorning ? 'is popcorning, tap to catch' : need === null ? 'content' : need === 'pets' ? 'wants pets' : `wants a ${need}`,
    ...(happy ? ['happy'] : []),
    ...(ready ? ['ready to evolve'] : []),
  ].join(', ');
  return (
    <>
      <Animated.View style={[styles.pig, { width: pigW, height: pigH, zIndex: depth }, bodyStyle]}>
        <GestureDetector gesture={gesture}>
          <Animated.View
            style={StyleSheet.absoluteFill}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`${card.name}, ${label}`}
          />
        </GestureDetector>
      </Animated.View>

      {/* A popcorn tag or a reaction sits above other guinea pigs' bubbles, so it's never hidden. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.pig, { width: pigW, height: pigH, zIndex: popcorning || reaction ? OVERLAY_Z + 1 : OVERLAY_Z }, overlayStyle]}>
        <Animated.Text style={[styles.puff, { top: pigH * 0.35 }, puffStyle]}>💨</Animated.Text>
        <View style={[styles.meterTrack, { top: -10, left: pigW * 0.2, width: pigW * 0.6 }]}>
          <Animated.View style={[styles.meterFill, meterStyle]} />
        </View>

        {popcorning && !reaction ? (
          <View style={[styles.popTag, { width: pigW + 40, left: -20, top: -30 }]}>
            <Text style={styles.popText}>Popcorn! Tap!</Text>
          </View>
        ) : need && !reaction ? (
          <Animated.View style={[styles.bubble, { left: pigW / 2 - BUBBLE_SIZE / 2, top: -BUBBLE_SIZE + 4 }, bubbleStyle]}>
            <Text style={[styles.bubbleIcon, need === 'pets' && styles.heart]}>{NEED_ICON[need]}</Text>
          </Animated.View>
        ) : ready && !reaction ? (
          <Animated.View
            style={[styles.bubble, styles.readyBubble, { left: pigW / 2 - BUBBLE_SIZE / 2, top: -BUBBLE_SIZE + 4 }, bubbleStyle]}>
            <Text style={styles.bubbleIcon}>✨</Text>
          </Animated.View>
        ) : null}

        {happy && !reaction && <Text style={[styles.happy, { left: pigW - 10 }]}>{HEART}</Text>}

        {reaction && (
          <Animated.View key={reaction.key} style={[styles.reaction, { width: pigW + 90, left: -45 }, floatStyle]}>
            {reaction.hearts && <Text style={styles.hearts}>{`${HEART} ${HEART}`}</Text>}
            {reaction.label && (
              <View style={styles.reactionPill}>
                <Text style={styles.reactionText}>{reaction.label}</Text>
              </View>
            )}
          </Animated.View>
        )}
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  pig: { position: 'absolute', left: 0, top: 0 },
  puff: { position: 'absolute', left: 0, fontSize: 20 },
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
  readyBubble: { borderColor: '#f2c94c', backgroundColor: '#fff8dc' },
  happy: { position: 'absolute', top: -2, color: '#e2577a', fontSize: 15, fontFamily: Font.bold },
  heart: { color: '#e2577a', fontSize: 22, fontFamily: Font.semibold },
  meterTrack: { position: 'absolute', height: 6, borderRadius: 3, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 3, backgroundColor: '#e2577a' },
  popTag: { position: 'absolute', alignItems: 'center' },
  popText: {
    color: 'white',
    fontSize: 13,
    fontFamily: Font.bold,
    backgroundColor: '#c0603f',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  reaction: { position: 'absolute', top: -46, alignItems: 'center' },
  hearts: { color: '#e2577a', fontSize: 18, fontFamily: Font.semibold, marginBottom: 2 },
  reactionPill: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  reactionText: { color: '#5a3b2e', fontSize: 14, fontFamily: Font.bold },
});
