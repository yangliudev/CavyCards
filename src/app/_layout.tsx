import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ErrorScreen } from '@/components/error-screen';
import '@/features/cards/skia-view-ids';
import { useFontsReady } from '@/features/fonts/fonts';
import { useReminders } from '@/features/reminders/reminders';

// The splash screen stays up until the app's fonts are loaded.
SplashScreen.preventAutoHideAsync();

// Keep the tabs underneath a card opened straight from a link.
export const unstable_settings = {
  anchor: '(tabs)',
};

const BACKGROUND = '#fdf3e7';

/** A crash anywhere below shows a friendly screen with Try again, not a blank one. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <ErrorScreen {...props} />;
}

export default function RootLayout() {
  const fontsReady = useFontsReady();
  useReminders();
  useEffect(() => {
    if (fontsReady) SplashScreen.hideAsync();
  }, [fontsReady]);
  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="dark" />
      {/* The app's cream behind every screen, so opening and closing modals never flashes white. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: BACKGROUND } }}>
        <Stack.Screen name="(tabs)" />
        {/* Opening a pack takes over the screen: no tabs, and no swiping it away mid-pack. */}
        <Stack.Screen name="open-pack" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="combined/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="card/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="odds" options={{ presentation: 'modal' }} />
        <Stack.Screen name="goals" options={{ presentation: 'modal' }} />
        <Stack.Screen name="baby/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="evolved/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="choose-herd" options={{ presentation: 'modal' }} />
        <Stack.Screen name="decorate/[spot]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal' }} />
        <Stack.Screen name="privacy" options={{ presentation: 'modal' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BACKGROUND },
});
