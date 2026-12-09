import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Updates from 'expo-updates';
import { useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { feel } from '@/features/feel/haptics';
import { Font } from '@/features/fonts/fonts';
import { useGuide } from '@/features/guide/guide-store';
import { clearReminders, turnOnReminders } from '@/features/reminders/reminders';
import { useGameStore } from '@/game/store';

import { CHEATS, useCheats, type Cheat } from './cheats';
import { countTap, NO_TAPS } from './secret-taps';
import { useSettings } from './settings-store';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';
const ACCENT = '#c0603f';
const DANGER = '#b3402a';

/** "1.0.0", and which update it's running if it isn't the one it was built with. */
function versionLabel(): string {
  const version = Constants.expoConfig?.version ?? '?';
  const update = !Updates.isEmbeddedLaunch && Updates.updateId ? ` · update ${Updates.updateId.slice(0, 8)}` : '';
  return `Version ${version}${update}`;
}

/**
 * Settings and About: vibration and reminders, the guide's tips, the privacy
 * policy and starting over. Seven quick taps on the version show the hidden
 * cheat menu (cheats.ts).
 */
export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const haptics = useSettings((s) => s.haptics);
  const reminders = useSettings((s) => s.reminders);
  const change = useSettings((s) => s.change);
  const [tipsBack, setTipsBack] = useState(false);
  const cheatsShown = useCheats((s) => s.shown);
  const [cheatDone, setCheatDone] = useState<string | null>(null);
  const taps = useRef(NO_TAPS);
  const setHaptics = (on: boolean) => {
    change({ haptics: on });
    if (on) feel('success');
  };
  const setReminders = (on: boolean) => {
    if (on) void turnOnReminders();
    else {
      change({ reminders: false, remindersAsked: true });
      void clearReminders();
    }
  };

  const secretTap = () => {
    const { taps: next, done } = countTap(taps.current, Date.now());
    taps.current = next;
    if (!done) return;
    const shown = !cheatsShown;
    useCheats.setState({ shown });
    setCheatDone(null);
    feel(shown ? 'success' : 'tick');
  };

  const runCheat = (cheat: Cheat) => {
    cheat.run();
    setCheatDone(cheat.label);
    feel('success');
  };

  const showTipsAgain = () => {
    useGuide.getState().reset();
    setTipsBack(true);
  };

  const startOver = () => {
    Alert.alert('Start over?', 'This deletes your whole collection, your herd and your coins.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Start over',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Are you sure?', 'Everything you’ve collected will be gone for good.', [
            { text: 'Keep my cards', style: 'cancel' },
            {
              text: 'Delete everything',
              style: 'destructive',
              onPress: () => {
                useGameStore.getState().resetSave();
                useGuide.getState().reset();
                void clearReminders();
                router.dismissAll();
                router.navigate('/');
              },
            },
          ]),
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.title}>Settings</Text>

        <Section title="Options">
          <Toggle label="Vibration" value={haptics} onChange={setHaptics} />
          <Toggle
            label="Reminders"
            detail="When a free pack is ready, or your herd has coins to collect. Never at night."
            value={reminders}
            onChange={setReminders}
          />
        </Section>

        <Section title="Help">
          <Row label="Show tips again" detail={tipsBack ? 'Done! Tips will show again as you play.' : undefined} onPress={showTipsAgain} />
          <Row label="Pack odds" onPress={() => router.push('/odds')} />
        </Section>

        <Section title="About">
          <Row label="Privacy policy" detail="No accounts, no ads, nothing collected." onPress={() => router.push('/privacy')} />
          {/* The secret way into the cheat menu. */}
          <Text style={styles.version} onPress={secretTap}>
            {versionLabel()}
          </Text>
        </Section>

        {cheatsShown && (
          <Section title="Cheats">
            {CHEATS.map((cheat) => (
              <Row
                key={cheat.label}
                label={cheat.label}
                detail={cheatDone === cheat.label ? 'Done!' : cheat.detail}
                onPress={() => runCheat(cheat)}
                chevron={false}
              />
            ))}
            <Row label="Hide cheats" onPress={() => useCheats.setState({ shown: false })} chevron={false} />
          </Section>
        )}

        <Pressable
          onPress={startOver}
          style={({ pressed }) => [styles.danger, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityHint="Deletes your collection, after asking twice">
          <Text style={styles.dangerText}>Start over</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.box}>{children}</View>
    </View>
  );
}

function Toggle({
  label,
  detail,
  value,
  onChange,
}: {
  label: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#e2c8b0', true: '#e8a07e' }}
        thumbColor={value ? ACCENT : '#ffffff'}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Row({
  label,
  detail,
  onPress,
  chevron = true,
}: {
  label: string;
  detail?: string;
  onPress: () => void;
  /** Off for a row that does something right away rather than opening a screen. */
  chevron?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button">
      <View style={styles.rowText}>
        <Text style={styles.label}>{label}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
      {chevron && <Text style={styles.chevron}>›</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 18 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  section: { gap: 6 },
  sectionTitle: { color: MUTED, fontSize: 13, fontFamily: Font.semibold, marginLeft: 4 },
  box: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#efdfcd',
    paddingHorizontal: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 52 },
  rowText: { flex: 1, gap: 2 },
  label: { color: BROWN, fontSize: 16, fontFamily: Font.semibold },
  detail: { color: MUTED, fontSize: 13, fontFamily: Font.regular },
  chevron: { color: MUTED, fontSize: 22, fontFamily: Font.medium },
  version: { color: MUTED, fontSize: 13, fontFamily: Font.regular, paddingBottom: 12 },
  pressed: { opacity: 0.7 },
  danger: {
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: DANGER,
    marginTop: 6,
  },
  dangerText: { color: DANGER, fontSize: 15, fontFamily: Font.bold },
});
