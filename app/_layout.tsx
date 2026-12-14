import 'react-native-gesture-handler';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { ShipporiMincho_400Regular } from '@expo-google-fonts/shippori-mincho/400Regular';
import { ShipporiMincho_600SemiBold } from '@expo-google-fonts/shippori-mincho/600SemiBold';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, usePathname, useRootNavigationState, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { listenForWakeCall } from '../src/features/alarm/schedule';
import { initializeJournal, useYumeStore } from '../src/store/useYumeStore';
import { colors, spacing, typography } from '../src/theme/tokens';
import { Action } from '../src/ui/primitives';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function WakeNotifications() {
  const router = useRouter();
  const pathname = usePathname();
  const navigationKey = useRootNavigationState()?.key;
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    if (!navigationKey) return;
    return listenForWakeCall((ringtone, alarmId) => {
      if (pathRef.current !== '/wake-call') router.push({ pathname: '/wake-call', params: { ringtone, ...(alarmId && { alarmId }) } });
    });
  }, [navigationKey, router]);

  return null;
}

function JournalSync() {
  const hydrated = useYumeStore((state) => state.hydrated);
  useEffect(() => {
    if (!hydrated) return;
    const retry = () => {
      const { entries, syncEntry } = useYumeStore.getState();
      for (const entry of entries) {
        if (entry.syncStatus === 'pending' || entry.syncStatus === 'error') void syncEntry(entry.id);
      }
    };
    retry();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') retry(); });
    return () => subscription.remove();
  }, [hydrated]);
  return null;
}

export default function RootLayout() {
  useEffect(() => { void initializeJournal(); }, []);
  const hydrated = useYumeStore((state) => state.hydrated);
  const failed = useYumeStore((state) => state.hydrationFailed);
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, ShipporiMincho_400Regular, ShipporiMincho_600SemiBold });
  useEffect(() => {
    if ((loaded || fontError) && (hydrated || failed)) void SplashScreen.hideAsync().catch(() => {});
  }, [loaded, fontError, hydrated, failed]);

  if (failed) {
    return (
      <View style={styles.retry}>
        <Text accessibilityRole="alert" style={typography.cardTitle}>Your journal couldn’t be opened.</Text>
        <Text style={typography.body}>Your saved entries have been left untouched.</Text>
        <Action primary label="Try again" onPress={() => void initializeJournal()} />
      </View>
    );
  }
  if (!hydrated || (!loaded && !fontError)) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: styles.root, animation: 'fade' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="alarm" options={{ title: 'Wake alarm', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="wake-call" options={{ title: 'Wake-up call', gestureEnabled: false }} />
        <Stack.Screen name="dream/[id]" options={{ title: 'Dream entry' }} />
      </Stack>
      <WakeNotifications />
      <JournalSync />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  retry: { flex: 1, backgroundColor: colors.sumi, padding: spacing.gutter, justifyContent: 'center', gap: spacing.md },
});
