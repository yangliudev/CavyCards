import { useIsFocused } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PackOpeningScreen } from '@/features/pack-opening/pack-opening-screen';

export default function PacksTab() {
  // Native tabs keep every tab mounted, and the pack screen animates every
  // frame (clock, tilt sensors, frame meter). Mount it only while it shows.
  const focused = useIsFocused();
  return focused ? <PackOpeningScreen /> : <View style={styles.idle} />;
}

const styles = StyleSheet.create({
  idle: { flex: 1, backgroundColor: '#fdf3e7' },
});
