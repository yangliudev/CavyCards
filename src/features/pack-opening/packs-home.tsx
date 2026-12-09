import { router, useIsFocused } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_ASPECT } from '@/features/cards/card-face';
import { CoinAmount } from '@/features/coins/coin';
import { CoinsPill } from '@/features/coins/coins-pill';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { GoalsPill } from '@/features/goals/goals-pill';
import { useGuide } from '@/features/guide/guide-store';
import { TipBox, TipCard } from '@/features/guide/tip-card';
import { packsTip } from '@/features/guide/tips';
import { turnOnReminders } from '@/features/reminders/reminders';
import { useSettings } from '@/features/settings/settings-store';
import { Countdown } from '@/features/time/countdown';
import { progressInSet } from '@/game/collection';
import { GAME_RULES, PACK_SIZE } from '@/game/rules';
import { useGameStore } from '@/game/store';
import { usePackSupply } from '@/game/use-pack-supply';

import { usePackImage } from './pack-image';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const PAGE = '#fdf3e7';
/** A pack's height for its width: the pack screen draws it 1.1 × 1.16 of a card. */
const PACK_ASPECT = (CARD_ASPECT * 1.16) / 1.1;

/**
 * The Packs tab: the set's pack, how many free packs are ready or when the
 * next one comes, and one button that says exactly which a pack will use.
 * Free packs always go first; a pack costs coins only when none is ready.
 * When neither is there, it says how many more coins a pack needs. Each
 * thing is said once: the coins are in the pill at the top, and the
 * countdown is on the free packs line.
 *
 * The first-run guide's tips for this tab show under the set's name, and the
 * gear beside it opens Settings.
 *
 * Opening happens on its own screen (`/open-pack`), over the tabs, so the
 * player can't wander off mid-pack. This screen has no Skia canvas, only a
 * still picture of the pack, so it can stay mounted and switching tabs is
 * instant; its little bob only runs while the tab is showing.
 */
export function PacksHome() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const supply = usePackSupply();
  const coins = useGameStore((s) => s.coins);
  const collection = useGameStore((s) => s.collection);
  const packsOpened = useGameStore((s) => s.packsOpened);
  const herdSize = useGameStore((s) => s.herd.length);
  const seen = useGuide((s) => s.seen);
  const remindersAsked = useSettings((s) => s.remindersAsked);
  const { set, coins: coinRules, timer } = GAME_RULES;
  const progress = progressInSet(collection, set);
  const price = coinRules.packPrice;
  const free = supply.ready > 0;
  const affordable = coins >= price;
  const canOpen = free || affordable;
  const tip = packsTip({ seen, packsOpened, herdSize, freePacksReady: supply.ready, remindersAsked });

  const [stage, setStage] = useState<{ w: number; h: number } | null>(null);
  const packW = stage ? Math.min(stage.w * 0.56, (stage.h * 0.9) / PACK_ASPECT, 240) : 0;
  const packH = packW * PACK_ASPECT;
  const image = usePackImage(set.pack, PACK_SIZE, packW, packH);

  const bob = useSharedValue(0);
  useEffect(() => {
    if (!focused) {
      cancelAnimation(bob);
      return;
    }
    bob.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [focused, bob]);
  const packStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * bob.get() }, { rotate: `${(bob.get() - 0.5) * 2}deg` }],
  }));

  const open = () => {
    if (!canOpen) {
      feel('reject');
      return;
    }
    feel('tap');
    router.push('/open-pack');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Packs</Text>
        <View style={styles.pills}>
          <GoalsPill />
          <CoinsPill />
        </View>
      </View>
      {/* Its own line, so it isn't cut short as the pills grow. */}
      <View style={styles.subRow}>
        <Text style={styles.sub} numberOfLines={1}>
          {set.name} · {progress.owned} / {progress.total} collected
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={10}
          style={styles.settings}
          accessibilityRole="button"
          accessibilityLabel="Settings">
          <SymbolView name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }} size={20} tintColor={MUTED} />
        </Pressable>
      </View>

      {tip === 'reminders' ? (
        <TipBox
          title="Want a reminder?"
          body="We can tell you when your next free pack is ready, or when your herd has coins to collect. You can change this in Settings."
          buttons={[
            { label: 'No thanks', onPress: () => useSettings.getState().change({ remindersAsked: true }) },
            { label: 'Remind me', onPress: () => void turnOnReminders() },
          ]}
        />
      ) : (
        tip && <TipCard tip={tip} />
      )}

      <View style={styles.stage} onLayout={(e) => setStage({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {image && (
          <Pressable
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel={canOpen ? (free ? 'Open a free pack' : `Buy a pack for ${price} coins`) : 'No packs to open'}>
            <Animated.View style={[packStyle, !canOpen && styles.packOff]}>
              <Image source={{ uri: image }} style={{ width: packW, height: packH }} />
            </Animated.View>
          </Pressable>
        )}
      </View>

      <View style={styles.panel}>
        <View style={styles.supplyRow}>
          <View style={styles.packIcons}>
            {Array.from({ length: timer.maxStored }, (_, i) => (
              <View key={i} style={[styles.packIcon, i < supply.ready && styles.packIconOn]} />
            ))}
          </View>
          <Text style={styles.supplyLabel}>Free packs</Text>
          <Text style={styles.supplyValue}>
            {free ? (
              `${supply.ready} ready`
            ) : supply.nextPackAt !== null ? (
              <>
                Next in <Countdown to={supply.nextPackAt} />
              </>
            ) : (
              'None'
            )}
          </Text>
        </View>

        {canOpen ? (
          <>
            <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={open} accessibilityRole="button">
              {free ? (
                <Text style={styles.buttonText}>Open a free pack</Text>
              ) : (
                <View style={styles.buttonRow}>
                  <Text style={styles.buttonText}>Buy a pack for</Text>
                  <CoinAmount amount={price} size={18} style={styles.buttonText} />
                </View>
              )}
            </Pressable>
            {free && <Text style={styles.note}>Free packs are always used first, so your coins stay put.</Text>}
          </>
        ) : (
          <View style={styles.empty} accessibilityLiveRegion="polite">
            <Text style={styles.emptyTitle}>No packs to open right now</Text>
            <Text style={styles.emptyText}>
              Wait for the next free pack, or collect {price - coins} more {price - coins === 1 ? 'coin' : 'coins'} from
              your herd to buy one.
            </Text>
            <Pressable style={styles.secondary} onPress={() => router.navigate('/herd')} accessibilityRole="button">
              <Text style={styles.secondaryText}>Go to your herd</Text>
            </Pressable>
          </View>
        )}

        <Pressable onPress={() => router.push('/odds')} hitSlop={8} accessibilityRole="link" style={styles.linkWrap}>
          <Text style={styles.link}>Pack odds ›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE, paddingHorizontal: 16, paddingBottom: 10, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sub: { flex: 1, color: MUTED, fontSize: 13, fontFamily: Font.medium },
  settings: { padding: 2 },
  pills: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  packOff: { opacity: 0.45 },
  panel: {
    gap: 10,
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#efdfcd',
  },
  supplyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  packIcons: { width: 40, flexDirection: 'row', gap: 4, alignItems: 'center' },
  packIcon: { width: 13, height: 18, borderRadius: 3, borderWidth: 1.5, borderColor: '#d8b994' },
  packIconOn: { backgroundColor: '#e8a07e', borderColor: ACCENT },
  supplyLabel: { flex: 1, color: BROWN, fontSize: 15, fontFamily: Font.semibold },
  supplyValue: { color: BROWN, fontSize: 15, fontFamily: Font.bold, fontVariant: ['tabular-nums'] },
  button: { alignItems: 'center', backgroundColor: ACCENT, paddingVertical: 14, borderRadius: 999, marginTop: 4 },
  pressed: { opacity: 0.85 },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { color: 'white', fontSize: 17, fontFamily: Font.bold },
  note: { color: MUTED, fontSize: 13, fontFamily: Font.regular, textAlign: 'center' },
  empty: { gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#fbeee2', alignItems: 'center' },
  emptyTitle: { color: BROWN, fontSize: 16, fontFamily: Font.bold },
  emptyText: { color: MUTED, fontSize: 14, fontFamily: Font.regular, textAlign: 'center' },
  secondary: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'white',
    borderWidth: 1.5,
    borderColor: ACCENT,
  },
  secondaryText: { color: ACCENT, fontSize: 15, fontFamily: Font.bold },
  linkWrap: { alignSelf: 'center' },
  link: { color: ACCENT, fontSize: 13, fontFamily: Font.semibold },
});
