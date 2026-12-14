import 'react-native-gesture-handler';
import { reloadAppAsync } from 'expo';
import { Stack, useNavigationContainerRef, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { listenForWakeCall, resetWakeAlarms } from '../src/features/alarm/schedule';
import { initializeVoicePreferences, resetVoicePreferences } from '../src/features/call/voicePreferences';
import { hideSplash, holdSplash, optional, prepareFonts, withDeadline } from '../src/startup/boot';
import { StartupBoundary } from '../src/startup/StartupBoundary';
import { initializeJournal, resetJournal, useYumeStore } from '../src/store/useYumeStore';
import { colors } from '../src/theme/tokens';

holdSplash();

function WakeNotifications() {
  const router = useRouter();
  const navigation = useNavigationContainerRef();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    let stop: (() => void) | undefined;
    let active = true;
    function start() {
      if (!active || stop || !navigation.isReady()) return;
      stop = listenForWakeCall((ringtone, alarmId) => {
        if (!active || !navigation.isReady() || pathRef.current === '/wake-call') return;
        router.push({ pathname: '/wake-call', params: { ringtone, ...(alarmId && { alarmId }) } });
        pathRef.current = '/wake-call';
      });
    }
    const check = () => { void optional(start); };
    const unsubscribe = optional(() => navigation.addListener('state', check));
    const timer = setTimeout(check, 0);
    return () => {
      active = false;
      clearTimeout(timer);
      void optional(async () => (await unsubscribe)?.());
      void optional(() => stop?.());
    };
  }, [navigation, router]);

  return null;
}

function JournalSync() {
  useEffect(() => {
    function retry() {
      const { entries, syncEntry } = useYumeStore.getState();
      for (const entry of entries) {
        if (entry.syncStatus === 'pending' || entry.syncStatus === 'error') void optional(() => syncEntry(entry.id));
      }
    }
    const timer = setTimeout(() => void optional(retry), 0);
    const subscription = optional(() => AppState.addEventListener('change', (state) => {
      if (state === 'active') void optional(retry);
    }));
    return () => {
      clearTimeout(timer);
      void optional(async () => (await subscription)?.remove());
    };
  }, []);
  return null;
}

function Application() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error>();
  useEffect(() => {
    let active = true;
    // The loading view stays visible even if storage takes longer than usual.
    const timer = setTimeout(hideSplash, 2000);
    void optional(initializeVoicePreferences);
    async function start() {
      try {
        await Promise.all([initializeJournal(), prepareFonts()]);
        clearTimeout(timer);
        const { hydrated, hydrationError } = useYumeStore.getState();
        if (!hydrated) throw new Error(hydrationError || 'Journal storage is unavailable.');
        if (active) setReady(true);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason : new Error('Unable to open the journal.'));
      }
    }
    void start();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  useEffect(() => { if (ready) hideSplash(); }, [ready]);
  if (error) throw error;
  if (!ready) return <View style={styles.loading}><ActivityIndicator color={colors.washi} accessibilityLabel="Opening Yume" /></View>;

  return (
    <>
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
    </>
  );
}

async function resetLocalState() {
  await withDeadline(resetJournal(), 12_000, 'The journal reset timed out.');
  await Promise.all([resetWakeAlarms, resetVoicePreferences].map(reset =>
    optional(() => withDeadline(reset(), 4000, 'Local cleanup timed out.'))));
  // The boundary remounts the app if this runtime cannot reload the JS bundle.
  await optional(() => withDeadline(reloadAppAsync('Reset Yume local state'), 3000, 'Reload timed out.'));
}

export default function RootLayout() {
  return (
    <StartupBoundary onRecovery={hideSplash} onReset={resetLocalState}>
      <GestureHandlerRootView style={styles.root}>
        <Application />
      </GestureHandlerRootView>
    </StartupBoundary>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  loading: { flex: 1, justifyContent: 'center', backgroundColor: colors.sumi },
});
