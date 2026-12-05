import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';

import { Font } from '@/features/fonts/fonts';

/*
 * Testing aids (the frame-rate readout, buttons that refill packs or skip
 * waiting), tucked behind one "Test tools" toggle so the screens stay clean.
 * Showing them on one screen shows them on every screen until hidden. Not
 * saved: they start hidden each time the app opens. Remove before launch.
 */

const useTestTools = create<{ shown: boolean }>(() => ({ shown: false }));

/** The toggle, and under it the tools while they're shown. */
export function TestTools({ children }: { children: ReactNode }) {
  const shown = useTestTools((s) => s.shown);
  return (
    <View style={styles.root}>
      {shown && children}
      <Pressable
        onPress={() => useTestTools.setState({ shown: !shown })}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ expanded: shown }}>
        <Text style={styles.toggle}>{shown ? 'Hide test tools' : 'Test tools'}</Text>
      </Pressable>
    </View>
  );
}

/** A row of test buttons. */
export function TestRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** One test button; `on` marks a toggle that's switched on. */
export function TestChip({ label, on = false, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]} hitSlop={4} accessibilityRole="button">
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 8 },
  toggle: { color: '#b0967f', fontSize: 12, fontFamily: Font.medium, paddingVertical: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2c8b0',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  chipOn: { backgroundColor: '#5a3b2e', borderColor: '#5a3b2e' },
  chipText: { color: '#5a3b2e', fontSize: 12, fontFamily: Font.medium },
  chipTextOn: { color: 'white' },
});
