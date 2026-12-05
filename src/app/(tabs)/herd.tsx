import { useIsFocused } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { HerdScreen } from '@/features/herd/herd-screen';

export default function HerdTab() {
  // Native tabs keep every tab mounted, and the herd wanders and checks for
  // new needs on timers. Mount it only while it shows.
  const focused = useIsFocused();
  return focused ? <HerdScreen /> : <View style={styles.idle} />;
}

const styles = StyleSheet.create({
  idle: { flex: 1, backgroundColor: '#fdf3e7' },
});
