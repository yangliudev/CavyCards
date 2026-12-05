import { StyleSheet, Text, View } from 'react-native';

import { Font } from '@/features/fonts/fonts';
import { useGameStore } from '@/game/store';

/** The player's treats, for screen headers. Same size as the goals pill beside it. */
export function TreatsPill() {
  const treats = useGameStore((s) => s.treats);
  return (
    <View style={styles.pill} accessibilityLabel={`${treats} treats`}>
      <Text style={styles.text}>🥕 {treats}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: '#efd9c2',
  },
  text: { color: '#5a3b2e', fontSize: 15, fontFamily: Font.bold },
});
