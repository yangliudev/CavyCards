import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

// Keep the tabs underneath a card opened straight from a link.
export const unstable_settings = {
  anchor: '(tabs)',
};

const BACKGROUND = '#fdf3e7';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="dark" />
      {/* The app's cream behind every screen, so opening and closing modals never flashes white. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: BACKGROUND } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="card/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="odds" options={{ presentation: 'modal' }} />
        <Stack.Screen name="goals" options={{ presentation: 'modal' }} />
        <Stack.Screen name="baby/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="evolved/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="choose-herd" options={{ presentation: 'modal' }} />
        <Stack.Screen name="decorate/[spot]" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BACKGROUND },
});
