import { usePathname } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { requestWakePermissions } from '../features/alarm/schedule';
import { saveWakeAlarm } from '../features/alarm/saveWakeAlarm';
import { formatWakeTime, parseWakeTime, WakeTimePicker } from '../features/alarm/WakeTimePicker';
import { VoiceControls } from '../features/call/VoiceControls';
import { requestMicrophone } from '../features/call/nativeAudio';
import { useYumeStore } from '../store/useYumeStore';
import { colors, compactFontScale, sizes, spacing, typography } from '../theme/tokens';
import { Brand } from '../ui/Brand';
import { Mic, Clock3 } from '../ui/icons';
import { Action, Page, PageTitle, Surface } from '../ui/primitives';

export function FirstLaunch() {
  const path = usePathname();
  const hydrated = useYumeStore((state) => state.hydrated);
  const complete = useYumeStore((state) => state.setupComplete);
  if (!hydrated || complete || path !== '/') return null;
  return <Setup />;
}

function Setup() {
  const alarm = useYumeStore((state) => state.alarm);
  const [time, setTime] = useState(() => formatWakeTime(alarm));
  const [step, setStep] = useState(1);
  const [microphone, setMicrophone] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function run(task: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice('');
    try { await task(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Please try again or skip for now.'); }
    finally { pending.current = false; setBusy(false); }
  }

  function finish(skip: boolean) {
    void run(async () => {
      if (!skip) {
        const wake = parseWakeTime(time);
        if (!wake) throw new Error('Choose a valid wake time.');
        await saveWakeAlarm({ ...alarm, ...wake, enabled: notifications });
      }
      await useYumeStore.getState().completeSetup();
    });
  }

  function advance() {
    Keyboard.dismiss();
    if (!parseWakeTime(time)) return setNotice('Choose a time between 00:00 and 23:59.');
    setNotice('');
    setStep(2);
  }

  function back() {
    if (busy) return;
    if (step === 1) finish(true);
    else { setNotice(''); setStep(1); }
  }

  return (
    <Modal visible onRequestClose={back} animationType="fade">
      <SafeAreaProvider>
        <SafeAreaView style={styles.screen} edges={['left', 'top', 'right']}>
          <View style={styles.header}>
            <Brand />
            <Pressable accessibilityRole="button" onPress={() => finish(true)} disabled={busy} style={styles.skip}>
              <Text maxFontSizeMultiplier={compactFontScale} style={typography.body}>Skip setup</Text>
            </Pressable>
          </View>
          <Page key={step} maxWidth={500}>
            {step === 1 ? (
              <>
                <PageTitle eyebrow="01 / 02" title="A quiet start" description="Choose a wake time and listen to a voice you’d like to hear in the morning." />
                <Surface>
                  <Text style={typography.label}>Wake time · 24 hour</Text>
                  <WakeTimePicker value={time} onChange={setTime} />
                </Surface>
                <Surface style={styles.block}><VoiceControls compact /></Surface>
              </>
            ) : (
              <>
                <PageTitle eyebrow="02 / 02" title="At your own pace" description="Both permissions are optional. You can also write dreams in your journal at any time." />
                <Surface style={styles.permissions}>
                  <Text style={typography.body}>Use the microphone to tell Yume what you remember.</Text>
                  <Action icon={Mic} disabled={busy || microphone} label={microphone ? 'Microphone allowed' : 'Allow microphone'}
                    onPress={() => void run(async () => {
                      const allowed = await requestMicrophone();
                      setMicrophone(allowed);
                      if (!allowed) setNotice('Microphone access is off. Typed replies are always available.');
                    })} />
                  <Text style={typography.body}>Allow notifications to start a daily morning call at {time.hour.padStart(2, '0')}:{time.minute.padStart(2, '0')}. You can change the days in Rest.</Text>
                  <Action icon={Clock3} disabled={busy} label={notifications ? 'Turn off daily call' : 'Allow notifications & call'}
                    onPress={() => void run(async () => {
                      if (notifications) return setNotifications(false);
                      const allowed = await requestWakePermissions(alarm.ringtone);
                      setNotifications(allowed);
                      if (!allowed) setNotice('Notifications are off. You can enable the alarm later from Rest.');
                    })} />
                </Surface>
              </>
            )}
            {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
            <Action primary style={styles.block} disabled={busy}
              label={step === 1 ? 'Continue' : notifications ? 'Start daily alarm' : 'Finish without alarm'}
              onPress={() => step === 1 ? advance() : finish(false)} />
            {step === 2 && <Action ghost label="Back" disabled={busy} onPress={back} />}
          </Page>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sumi },
  header: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.gutter },
  skip: { minHeight: sizes.iconButton, justifyContent: 'center' },
  block: { marginTop: spacing.md },
  permissions: { gap: spacing.md },
  notice: { ...typography.meta, marginTop: spacing.md },
});
