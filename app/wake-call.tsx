import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Clock3,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Sparkles,
  Volume2,
  VolumeX,
  type LucideIcon,
} from '../src/ui/icons';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  Vibration,
  View,
} from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  dismissWakeAlarmAlert,
  getRingtonePreset,
  releaseWakeAlarmWindow,
  scheduleSnooze,
  SNOOZE_MINUTES,
} from '../src/features/alarm/schedule';
import { MoonDial } from '../src/features/call/MoonDial';
import { useIncomingRingtone } from '../src/features/call/useIncomingRingtone';
import { useWakeConversation } from '../src/features/call/useWakeConversation';
import { useYumeStore } from '../src/store/useYumeStore';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../src/theme/tokens';
import { Action } from '../src/ui/primitives';

const WAVE_BARS = [0.2, 0.43, 0.65, 0.88, 0.57, 1, 0.7, 0.88, 0.65, 0.43, 0.2];

function StayAwake() {
  useKeepAwake('yume-wake-call', { suppressDeactivateWarnings: true });
  return null;
}

type ButtonProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  kind?: 'answer' | 'end' | 'quiet';
  disabled?: boolean;
};

function RingButton({ label, icon: Icon, onPress, kind = 'quiet', disabled = false }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={[styles.ringButton, disabled && styles.disabled]}>
      <View pointerEvents="none" style={[styles.ringButtonCircle, kind === 'quiet' ? styles.quietButton : styles.callAction]}>
        <Icon size={24} strokeWidth={1.6} color={colors.washi} />
      </View>
      <Text maxFontSizeMultiplier={compactFontScale} style={styles.ringButtonLabel}>{label}</Text>
    </Pressable>
  );
}

function CallBackdrop() {
  return (
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="call-ink" cx="50%" cy="38%" rx="75%" ry="54%">
            <Stop offset="0%" stopColor={colors.ink} stopOpacity={0.94} />
            <Stop offset="65%" stopColor={colors.charcoal} stopOpacity={0.63} />
            <Stop offset="100%" stopColor={colors.sumi} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="400" height="800" fill="url(#call-ink)" />
      </Svg>
    </View>
  );
}

function CallMeter({ level, muted, speaking }: { level: number; muted: boolean; speaking: boolean }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.meter}>
      {WAVE_BARS.map((weight, index) => (
        <View key={index} style={[
          styles.meterBar,
          {
            height: 3 + Math.round(weight * (muted ? 3 : speaking ? 21 : 8 + level * 26)),
            backgroundColor: muted ? colors.muted : speaking ? colors.washi : colors.stone,
          },
        ]} />
      ))}
    </View>
  );
}

export default function WakeCallScreen() {
  const params = useLocalSearchParams<{ alarmId?: string; demo?: string; ringtone?: string; capture?: string }>();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const persona = useYumeStore((state) => state.persona);
  const hydrated = useYumeStore((state) => state.hydrated);
  const alarm = useYumeStore((state) => state.alarm);
  const saveConversation = useYumeStore((state) => state.saveConversation);
  const addCheckIn = useYumeStore((state) => state.addCheckIn);
  const syncEntry = useYumeStore((state) => state.syncEntry);
  const preview = params.demo === '1';
  const capture = params.capture === '1';
  const personaLabel = persona === 'baku' ? 'Baku Spirit' : 'Zen Listener';
  const ringtone = getRingtonePreset(params.ringtone || alarm.ringtone);
  const [soundOverride, setSound] = useState<boolean>();
  const sound = hydrated && (soundOverride ?? alarm.chime ?? true);
  const vibrate = hydrated && (alarm.vibrate ?? true);
  const [snoozed, setSnoozed] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [snoozeError, setSnoozeError] = useState('');
  const [draft, setDraft] = useState('');

  useEffect(() => {
    dismissWakeAlarmAlert(params.alarmId);
    return () => { void releaseWakeAlarmWindow(params.alarmId); };
  }, [params.alarmId]);

  async function openEntry(id: string) {
    await releaseWakeAlarmWindow(params.alarmId);
    router.replace({ pathname: '/dream/[id]', params: { id } });
  }

  async function leaveCall() {
    await releaseWakeAlarmWindow(params.alarmId);
    if (router.canGoBack()) router.back();
    else router.replace(capture ? '/journal' : '/');
  }

  const call = useWakeConversation({
    persona,
    onSave: saveConversation,
    onSaved: (id) => { void openEntry(id); },
    onCheckIn: () => {
      if (capture) {
        void leaveCall();
        return;
      }
      const id = addCheckIn();
      void openEntry(id);
      void syncEntry(id);
    },
  });

  const active = capture || call.phase !== 'idle';
  const ringing = !active && !snoozed && !scheduling;
  const saving = call.phase === 'confirming_save' || call.phase === 'saved';
  const stopRingtone = useIncomingRingtone(ringtone.source, ringing && sound);
  const endFromHardware = useRef(() => {});
  endFromHardware.current = requestExit;

  useEffect(() => {
    if (capture && hydrated && call.phase === 'idle') void call.begin(true);
  }, [capture, hydrated, call.phase, call.begin]);

  useEffect(() => {
    if (!ringing || !vibrate) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    let repeat: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearInterval(interval);
      clearTimeout(repeat);
      if (Platform.OS === 'android') Vibration.cancel();
    };
    const pulse = () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => undefined);
    };
    function start() {
      stop();
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 220, 140, 200, 1_650], true);
      } else {
        const beat = () => {
          pulse();
          repeat = setTimeout(pulse, 320);
        };
        beat();
        interval = setInterval(beat, 2_300);
      }
    }

    if (AppState.currentState === 'active') start();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' ? start() : stop());
    return () => {
      subscription.remove();
      stop();
    };
  }, [ringing, vibrate]);

  useEffect(() => {
    if (!snoozed) return;
    const timer = setTimeout(() => setSnoozed(false), SNOOZE_MINUTES * 60_000);
    return () => clearTimeout(timer);
  }, [snoozed]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      endFromHardware.current();
      return true;
    });
    return () => subscription.remove();
  }, []);

  function requestExit() {
    if (saving || scheduling) return;
    stopRingtone.current();
    if (!call.hasDetails && !call.partial && !draft.trim() && call.phase !== 'thinking') {
      void leaveCall();
      return;
    }
    if (call.source !== 'text' && !call.muted && call.phase === 'listening') void call.toggleMute();
    Alert.alert('Leave this call?', 'Your unsaved dream will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => void leaveCall() },
    ]);
  }

  function answer() {
    stopRingtone.current();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    void call.begin();
  }

  function checkIn() {
    stopRingtone.current();
    void call.checkIn();
  }

  function submitReply(saveNow = false) {
    if (!call.send(draft, saveNow)) return;
    Keyboard.dismiss();
    setDraft('');
  }

  async function snooze() {
    if (scheduling) return;
    setScheduling(true);
    setSnoozeError('');
    stopRingtone.current();
    try {
      if (preview) {
        setSnoozed(true);
      } else {
        await scheduleSnooze(ringtone.id, SNOOZE_MINUTES, alarm);
        // Leave the route so the alarm listener can present the next call.
        await leaveCall();
      }
    } catch (error) {
      setSnoozeError(error instanceof Error ? error.message : 'Snooze is unavailable. You can still answer the call.');
    } finally {
      setScheduling(false);
    }
  }

  const speaking = call.phase === 'greeting' || call.phase === 'speaking';
  const listening = call.phase === 'listening';
  const waiting = call.phase === 'thinking' || saving;
  const status = {
    idle: 'Connecting…',
    greeting: 'Yume is speaking',
    speaking: 'Yume is speaking',
    listening: call.muted ? 'Microphone paused' : call.source === 'text' ? 'Type your reply'
      : call.pending ? 'Still listening if you remember more…' : 'Listening — take your time…',
    thinking: 'Thinking…',
    confirming_save: 'Saving dream…',
    saved: 'Dream saved',
  }[call.phase];
  const availableHeight = height - insets.top - insets.bottom;
  const moonSize = active
    ? Math.min(156, Math.max(112, availableHeight * 0.22))
    : Math.min(width - spacing.gutter * 2, 236, Math.max(138, availableHeight * 0.31));

  return (
    <SafeAreaView style={styles.background} edges={['top', 'left', 'right']}>
      <CallBackdrop />
      {active && <StayAwake />}
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustContentInsets={false}
          contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.scrollBottom }]}>
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Leave call" onPress={requestExit}
              disabled={saving || scheduling} style={[styles.iconButton, (saving || scheduling) && styles.disabled]}>
              <ArrowLeft size={sizes.navIcon} strokeWidth={1.5} color={colors.washi} />
            </Pressable>
            {preview && <Text maxFontSizeMultiplier={compactFontScale} style={styles.eyebrow}>Call preview</Text>}
            {capture && <Text maxFontSizeMultiplier={compactFontScale} style={styles.eyebrow}>New dream</Text>}
            {ringing ? (
              <Pressable accessibilityRole="button" accessibilityLabel={sound ? 'Mute ringtone' : 'Play ringtone'}
                accessibilityState={{ selected: !sound }} onPress={() => setSound(!sound)}
                style={styles.iconButton}>
                {sound
                  ? <Volume2 size={sizes.navIcon} strokeWidth={1.5} color={colors.stone} />
                  : <VolumeX size={sizes.navIcon} strokeWidth={1.5} color={colors.stone} />}
              </Pressable>
            ) : <View style={styles.topPlaceholder} />}
          </View>

          {active ? (
            <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(400)} style={styles.connected}>
              <View style={styles.activeHero}>
                <MoonDial size={moonSize} pulsing={speaking || listening && !call.muted} />
                <View style={styles.callStatus}>
                  {waiting
                    ? <ActivityIndicator size={12} color={colors.stone} />
                    : <View style={styles.dot} />}
                  <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={compactFontScale} style={styles.status}>{status}</Text>
                </View>
                <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.caption}>
                  {call.caption || 'Connecting your call'}
                </Text>
                <CallMeter level={call.level} muted={call.muted || (!speaking && (!listening || call.source === 'text'))} speaking={speaking} />
                {!!call.partial && listening && <Text numberOfLines={2} style={styles.partial}>{call.partial}</Text>}
                {!!call.notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{call.notice}</Text>}
              </View>

              {listening && call.source === 'text' && (
                <View style={styles.textForm}>
                  <TextInput
                    multiline
                    maxLength={1400}
                    value={draft}
                    onChangeText={setDraft}
                    placeholder="Type what you remember"
                    placeholderTextColor={colors.stone}
                    accessibilityLabel="What you remember from your dream"
                    style={styles.dreamInput}
                    selectionColor={colors.stone}
                  />
                  <Action label="Send reply" onPress={() => submitReply()} disabled={!draft.trim() && !call.pending} />
                </View>
              )}

              {preview && listening && !call.muted && !call.hasDetails && !call.partial && !draft.trim() && (
                <Pressable accessibilityRole="button" onPress={() => {
                  setDraft('');
                  void call.sample();
                }} style={styles.sampleButton}>
                  <Sparkles size={16} strokeWidth={1.5} color={colors.stone} />
                  <Text maxFontSizeMultiplier={compactFontScale} style={styles.sampleText}>Use sample dream</Text>
                </Pressable>
              )}

              <View style={styles.activeControls}>
                {listening && call.source !== 'text' && (
                  <Action label="I'm done speaking" onPress={() => submitReply()} disabled={call.muted && !call.pending} />
                )}
                <View style={styles.ringActions}>
                  {call.source !== 'text' && (
                    <RingButton label={call.muted ? 'Resume' : 'Pause'} icon={call.muted ? Mic : MicOff}
                      disabled={!listening} onPress={() => void call.toggleMute()} />
                  )}
                  <RingButton label="Save & End" icon={PhoneOff} kind="end"
                    disabled={!listening} onPress={() => submitReply(true)} />
                </View>
                {listening && call.source !== 'text' && (
                  <Pressable accessibilityRole="button" onPress={() => { void call.switchToText(); }}
                    style={styles.checkIn}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={styles.checkInText}>Type instead</Text>
                  </Pressable>
                )}
                {!capture && !call.hasDetails && !call.partial && !draft.trim() && listening && (
                  <Pressable accessibilityRole="button" onPress={checkIn} style={styles.checkIn}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={styles.checkInText}>No dream today</Text>
                  </Pressable>
                )}
              </View>
            </Animated.View>
          ) : (
            <View style={styles.incoming}>
              <View style={styles.incomingHero}>
                <MoonDial size={moonSize} pulsing={ringing} />
                <Text maxFontSizeMultiplier={compactFontScale} style={styles.eyebrow}>{snoozed ? 'Wake-up call snoozed' : 'Incoming wake-up call'}</Text>
                <Text accessibilityRole="header" style={styles.caller}>{snoozed ? 'Rest a little longer' : 'Yume'}</Text>
                <Text style={styles.persona}>{snoozed ? `Your call will return in ${SNOOZE_MINUTES} minutes.` : personaLabel}</Text>
                {!snoozed && <CallMeter level={0} muted={!sound} speaking={ringing && sound} />}
              </View>
              <View style={styles.incomingControls}>
                {!!snoozeError && <Text accessibilityLiveRegion="polite" style={styles.notice}>{snoozeError}</Text>}
                <View style={styles.ringActions}>
                  {snoozed ? (
                    <>
                      <RingButton label="Back to Rest" icon={ArrowLeft} onPress={() => void leaveCall()} />
                      {preview && <RingButton label="Resume call" icon={Phone} kind="answer" onPress={() => setSnoozed(false)} />}
                    </>
                  ) : (
                    <>
                      <RingButton label="Snooze" icon={Clock3} disabled={!hydrated || scheduling} onPress={() => void snooze()} />
                      <RingButton label="Answer" icon={Phone} kind="answer" disabled={!hydrated || scheduling} onPress={answer} />
                    </>
                  )}
                </View>
                {!snoozed && (
                  <Pressable accessibilityRole="button" onPress={checkIn} disabled={!hydrated || scheduling}
                    style={[styles.checkIn, (!hydrated || scheduling) && styles.disabled]}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={styles.checkInText}>No dream today</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.sumi },
  frame: { flex: 1 },
  page: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  topBar: { width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderWidth: stroke.hairline, borderColor: colors.hairline, borderRadius: radii.pill, backgroundColor: colors.charcoal },
  topPlaceholder: { width: sizes.iconButton },
  incoming: { flexGrow: 1, width: '100%', justifyContent: 'center', paddingTop: spacing.sm, gap: spacing.section },
  incomingHero: { alignItems: 'center', gap: spacing.xs },
  eyebrow: { ...typography.label, color: colors.stone, textAlign: 'center', flexShrink: 1 },
  caller: { ...typography.display, color: colors.washi, textAlign: 'center' },
  persona: { ...typography.body, color: colors.stone, textAlign: 'center' },
  incomingControls: { width: '100%', alignSelf: 'center', gap: spacing.sm },
  ringActions: { width: '100%', flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'flex-start' },
  ringButton: { alignItems: 'center', gap: spacing.sm, flex: 1, maxWidth: 104 },
  ringButtonCircle: { width: 64, height: 64, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  ringButtonLabel: { ...typography.meta, fontFamily: fonts.sansMedium, color: colors.washi, textAlign: 'center' },
  quietButton: { backgroundColor: colors.ink, borderColor: colors.hairline, borderWidth: stroke.hairline },
  callAction: { backgroundColor: colors.shu },
  disabled: { opacity: opacity.disabled },
  checkIn: { alignSelf: 'center', justifyContent: 'center', minHeight: sizes.iconButton, paddingHorizontal: spacing.md },
  checkInText: { ...typography.meta, color: colors.stone, textDecorationLine: 'underline' },
  connected: { flexGrow: 1, width: '100%', justifyContent: 'center', paddingTop: spacing.sm, gap: spacing.md },
  activeHero: { width: '100%', alignItems: 'center', gap: spacing.sm },
  callStatus: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  status: { ...typography.meta, textAlign: 'center', flexShrink: 1, marginLeft: spacing.sm },
  dot: { width: spacing.xs, height: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.stone },
  caption: { ...typography.screenTitle, color: colors.washi, textAlign: 'center' },
  meter: { width: '100%', height: spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  meterBar: { width: 2, marginHorizontal: 2, borderRadius: radii.pill },
  notice: { ...typography.meta, color: colors.stone, textAlign: 'center' },
  partial: { ...typography.body, color: colors.stone, textAlign: 'center' },
  activeControls: { gap: spacing.sm, width: '100%', alignSelf: 'center' },
  textForm: { width: '100%', alignSelf: 'center', backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.panel, padding: spacing.cardGap, gap: spacing.sm },
  dreamInput: { minHeight: 64, maxHeight: 144, padding: spacing.xs, textAlignVertical: 'top', ...typography.body, color: colors.washi },
  sampleButton: { width: '100%', minHeight: sizes.iconButton, paddingHorizontal: spacing.cardGap, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  sampleText: { ...typography.meta, color: colors.stone, marginLeft: spacing.sm },
});
