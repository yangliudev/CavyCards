import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { feel } from '@/features/feel/haptics';
import { GoalsPill } from '@/features/goals/goals-pill';
import type { Thanks } from '@/game/game-state';
import { friendshipLevel, isVeggie, nextHerdChangeAt, nextNeedAt, type Need, type Veggie } from '@/game/herd';
import { GAME_RULES } from '@/game/rules';
import { useGameStore } from '@/game/store';
import { earnedToday } from '@/game/treats';

import { Pen } from './pen';
import { NEED_ICON, PenPig, type PigPosition, type PigReaction } from './pen-pig';
import { VeggieTray } from './veggie-tray';

/** A fallback check for anything the next-change timer might miss. */
const SETTLE_MS = 10_000;
const REACTION_MS = 1400;

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const HEART = '♥︎';
const EMPTY_HEART = '♡';

function describeWait(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 1) return 'in a minute';
  return `in about ${minutes} minutes`;
}

/** "♥♥♡♡": friendship level out of the most there is. */
function hearts(points: number): string {
  const { levels } = GAME_RULES.herd.friendship;
  const level = friendshipLevel(points, GAME_RULES.herd.friendship);
  return HEART.repeat(level) + EMPTY_HEART.repeat(levels.length - level);
}

/**
 * The herd's pen. Guinea pigs show a bubble with what they want: drag the
 * right veggie onto a hungry one, or stroke one that wants pets. Now and then
 * one gets the zoomies; tap it before it stops. Each earns treats (up to a
 * daily cap) and friendship, and friends give gifts.
 *
 * Mounted only while its tab shows (see the route), so its timers and
 * animations stop when the player is elsewhere. It doesn't scroll, so drags
 * in the pen never fight a scroll view.
 */
export function HerdScreen() {
  const insets = useSafeAreaInsets();
  const herd = useGameStore((s) => s.herd);
  const zoomies = useGameStore((s) => s.zoomies);
  const treats = useGameStore((s) => s.treats);
  const treatsToday = useGameStore((s) => s.treatsToday);
  const [now, setNow] = useState(Date.now);
  const [pen, setPen] = useState<{ w: number; h: number } | null>(null);
  const [reactions, setReactions] = useState<Record<string, PigReaction>>({});
  const penRef = useRef<ComponentRef<typeof View>>(null);
  const positions = useRef(new Map<string, PigPosition>());

  const settle = useCallback(() => {
    useGameStore.getState().settle(true);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    useGameStore.getState().settle(true);
    const id = setInterval(settle, SETTLE_MS);
    return () => clearInterval(id);
  }, [settle]);

  // Wake up exactly when the next need or zoomies are due.
  const nextChange = nextHerdChangeAt(herd, zoomies);
  useEffect(() => {
    if (nextChange === null) return;
    const id = setTimeout(settle, Math.max(0, nextChange - Date.now()) + 30);
    return () => clearTimeout(id);
  }, [nextChange, settle]);

  const register = useCallback((cardId: string, position: PigPosition | null) => {
    if (position) positions.current.set(cardId, position);
    else positions.current.delete(cardId);
  }, []);

  const react = (cardId: string, reaction: Omit<PigReaction, 'key'>) => {
    const key = Date.now() + Math.random();
    setReactions((r) => ({ ...r, [cardId]: { ...reaction, key } }));
    setTimeout(() => {
      setReactions((r) => {
        if (r[cardId]?.key !== key) return r;
        const next = { ...r };
        delete next[cardId];
        return next;
      });
    }, REACTION_MS);
  };

  const thank = (cardId: string, thanks: Thanks, motion: PigReaction['motion'], label: string) => {
    const earned = thanks.treats > 0 ? `${label} +${thanks.treats} 🥕` : label;
    if (thanks.levelUp) {
      react(cardId, { label: `Friends ${HEART.repeat(thanks.levelUp)} 🎁 +${thanks.gift}`, motion: 'popcorn', hearts: true });
      feel('thud');
      setTimeout(() => feel('success'), 180);
    } else {
      react(cardId, { label: earned, motion, hearts: motion === 'hop' });
      feel('success');
    }
  };

  const offer = (cardId: string, given: Need) => {
    const care = useGameStore.getState().careFor(cardId, given);
    if (!care) {
      // Content: a stroke still makes it happy; a veggie gets politely declined.
      if (given === 'pets') {
        react(cardId, { label: 'Chut chut', motion: 'hop', hearts: true });
        feel('tick');
      } else {
        react(cardId, { label: 'Not hungry', motion: 'shake' });
        feel('reject');
      }
      return;
    }
    if (care.kind === 'refused') {
      react(cardId, { label: `Wants ${NEED_ICON[care.wanted]}`, motion: 'shake' });
      feel('reject');
      return;
    }
    if (isVeggie(care.need)) thank(cardId, care, 'popcorn', 'Yum!');
    else thank(cardId, care, 'hop', 'Wheek!');
  };

  const onDrop = (veggie: Veggie, x: number, y: number) => {
    const view = penRef.current;
    if (!view || !pen) return;
    view.measureInWindow((penX, penY) => {
      const lx = x - penX;
      const ly = y - penY;
      let best: string | null = null;
      let bestDistance = Infinity;
      for (const [cardId, position] of positions.current) {
        const cx = position.x.get() + pigW / 2;
        const cy = position.y.get() + pigH / 2;
        const distance = Math.hypot(lx - cx, ly - cy);
        if (Math.abs(lx - cx) < pigW * 0.65 && Math.abs(ly - cy) < pigH * 0.8 && distance < bestDistance) {
          best = cardId;
          bestDistance = distance;
        }
      }
      if (best) offer(best, veggie);
    });
  };

  const onTap = (cardId: string) => {
    if (zoomies.current?.cardId === cardId) {
      const thanks = useGameStore.getState().catchZoomies(cardId);
      if (thanks) {
        thank(cardId, thanks, 'popcorn', 'Caught!');
        return;
      }
    }
    const pig = herd.find((p) => p.cardId === cardId);
    const card = GAME_RULES.set.cards.find((c) => c.id === cardId);
    if (!pig || !card) return;
    react(cardId, { label: `${card.name} ${hearts(pig.friendship)}`, motion: 'hop' });
    feel('tick');
  };

  const onPetted = (cardId: string) => offer(cardId, 'pets');

  const { treats: treatRules, herd: herdRules } = GAME_RULES;
  const earned = earnedToday(treatsToday, now);
  const capped = earned >= treatRules.dailyCap;
  const pigW = pen ? Math.min(pen.w * 0.27, pen.h * 0.36) : 0;
  const pigH = pigW * 0.7;
  const zoomingId = zoomies.current?.cardId ?? null;
  const zoomingName = GAME_RULES.set.cards.find((c) => c.id === zoomingId)?.name;
  const someoneWants = herd.some((pig) => pig.need !== null);
  const next = nextNeedAt(herd);

  const status =
    herd.length === 0
      ? `No guinea pigs yet. Every new guinea pig you collect joins your herd, up to ${herdRules.size}.`
      : zoomingName
        ? `${zoomingName} has the zoomies! Tap them before they stop.`
        : someoneWants
          ? capped
            ? 'Today’s treats are earned, but they still love the attention.'
            : 'Drag a veggie to a hungry guinea pig, or stroke one that wants pets.'
          : next !== null
            ? `Everyone’s content. Someone will want something ${describeWait(next - now)}.`
            : '';

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Your herd</Text>
        <View style={styles.headerRight}>
          <GoalsPill />
          <View style={styles.treats} accessibilityLabel={`${treats} treats`}>
            <Text style={styles.treatsText}>🥕 {treats}</Text>
          </View>
        </View>
      </View>

      <View style={styles.today}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${(Math.min(earned, treatRules.dailyCap) / treatRules.dailyCap) * 100}%` }]} />
        </View>
        <Text style={styles.todayText}>
          From the herd today: {earned} of {treatRules.dailyCap} treats
        </Text>
      </View>

      <View
        ref={penRef}
        style={styles.penArea}
        onLayout={(e) => setPen({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {pen && (
          <>
            <Pen w={pen.w} h={pen.h} />
            {herd.map((pig, index) => {
              const card = GAME_RULES.set.cards.find((c) => c.id === pig.cardId);
              if (!card) return null;
              return (
                <PenPig
                  key={pig.cardId}
                  card={card}
                  need={pig.need}
                  zooming={pig.cardId === zoomingId}
                  reaction={reactions[pig.cardId] ?? null}
                  index={index}
                  penW={pen.w}
                  penH={pen.h}
                  pigW={pigW}
                  register={register}
                  onTap={onTap}
                  onPetted={onPetted}
                />
              );
            })}
          </>
        )}
      </View>

      {herd.length > 0 && <VeggieTray onDrop={onDrop} />}

      <Text style={styles.status} numberOfLines={2}>
        {status}
      </Text>

      <View style={styles.actions}>
        {treats >= treatRules.packPrice ? (
          <Pressable style={styles.button} onPress={() => router.navigate('/')}>
            <Text style={styles.buttonText}>Open a pack · {treatRules.packPrice} 🥕</Text>
          </Pressable>
        ) : herd.length > 0 ? (
          <Text style={styles.note}>
            {treatRules.packPrice - treats} more {treatRules.packPrice - treats === 1 ? 'treat' : 'treats'} for an extra pack
          </Text>
        ) : null}
        <Pressable style={styles.chip} onPress={() => useGameStore.getState().rushHerd()} hitSlop={4}>
          <Text style={styles.chipText}>Needs now</Text>
        </Pressable>
        <Pressable style={styles.chip} onPress={() => useGameStore.getState().rushZoomies()} hitSlop={4}>
          <Text style={styles.chipText}>Zoomies now</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7', paddingHorizontal: 16, paddingBottom: 10, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: BROWN, fontSize: 28, fontWeight: '800' },
  treats: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: '#efd9c2',
  },
  treatsText: { color: BROWN, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  today: { gap: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#efdfcd', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#e8a07e' },
  todayText: { color: MUTED, fontSize: 13, fontWeight: '500' },
  penArea: { flex: 1, marginTop: 6 },
  status: { color: BROWN, fontSize: 14, fontWeight: '600', textAlign: 'center', paddingHorizontal: 8, minHeight: 38 },
  note: { color: MUTED, fontSize: 13, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: { backgroundColor: ACCENT, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  buttonText: { color: 'white', fontSize: 14, fontWeight: '800' },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#e2c8b0',
  },
  chipText: { color: '#5a3b2e', fontSize: 12, fontWeight: '600' },
});
