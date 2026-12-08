import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  AudioLines,
  Check,
  Clock3,
  Mic,
  MicOff,
  Moon,
  Phone,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getRingtonePreset, isNativeAlarmAvailable, scheduleSnooze, SNOOZE_MINUTES } from '../src/features/alarm/schedule';
import { MoonDial } from '../src/features/call/MoonDial';
import { useIncomingRingtone } from '../src/features/call/useIncomingRingtone';
import { useWakeConversation } from '../src/features/call/useWakeConversation';
import { useYumeStore } from '../src/store/useYumeStore';
import { colors, fonts } from '../src/theme/tokens';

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

function CallButton({ label, icon: Icon, onPress, kind = 'quiet', disabled = false }: ButtonProps) {
  const tinted = kind === 'answer' || kind === 'end';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'answer' ? styles.answerButton : kind === 'end' ? styles.endButton : styles.quietButton,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Icon size={20} strokeWidth={1.5} color={tinted ? '#F6F0E4' : colors.stone} />
      <Text style={[styles.buttonText, tinted && styles.tintedButtonText]}>{label}</Text>
    </Pressable>
  );
}

function CallMeter({ level, muted, speaking }: { level: number; muted: boolean; speaking: boolean }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.meter}>
      {WAVE_BARS.map((weight, index) => (
        <View key={index} style={[
          styles.meterBar,
          {
            height: 3 + Math.round(weight * (muted ? 3 : speaking ? 21 : 8 + level * 26)),
            backgroundColor: muted ? '#584E42' : speaking ? '#7D99A8' : '#849B7E',
          },
        ]} />
      ))}
    </View>
  );
}

export default function WakeCallScreen() {
  const params = useLocalSearchParams<{ demo?: string; ringtone?: string }>();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const persona = useYumeStore((state) => state.persona);
  const locale = useYumeStore((state) => state.voiceLocale);
  const savedTone = useYumeStore((state) => state.alarm.ringtone);
  const setVoiceLocale = useYumeStore((state) => state.setVoiceLocale);
  const addRecording = useYumeStore((state) => state.addRecording);
  const analyzeEntry = useYumeStore((state) => state.analyzeEntry);
  const addCheckIn = useYumeStore((state) => state.addCheckIn);
  const syncEntry = useYumeStore((state) => state.syncEntry);
  const preview = params.demo === '1' || Platform.OS === 'web';
  const personaLabel = persona === 'baku' ? 'Baku Spirit' : 'Zen Listener';
  const ringtone = getRingtonePreset(params.ringtone || savedTone);
  const [sound, setSound] = useState(true);
  const [snoozed, setSnoozed] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [snoozeError, setSnoozeError] = useState('');
  const [draft, setDraft] = useState('');

  function openEntry(id: string) {
    router.replace({ pathname: '/dream/[id]', params: { id } });
  }

  const call = useWakeConversation({
    persona,
    locale,
    preview,
    onDetectedLanguage: setVoiceLocale,
    onRecording: (recording) => {
      const id = addRecording(recording);
      openEntry(id);
      void analyzeEntry(id);
    },
    onCheckIn: () => {
      const id = addCheckIn();
      openEntry(id);
      void syncEntry(id);
    },
  });

  const active = call.phase !== 'idle';
  const ringing = !active && !snoozed && !scheduling;
  const saving = call.phase === 'saving';
  const stopRingtone = useIncomingRingtone(ringtone.source, ringing && sound);

  useEffect(() => {
    if (!ringing || Platform.OS === 'web') return;
    function pulse() {
      if (AppState.currentState === 'active') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => undefined);
    }
    pulse();
    const timer = setInterval(pulse, 2800);
    return () => clearInterval(timer);
  }, [ringing]);

  useEffect(() => {
    if (!snoozed) return;
    const timer = setTimeout(() => setSnoozed(false), SNOOZE_MINUTES * 60_000);
    return () => clearTimeout(timer);
  }, [snoozed]);

  useEffect(() => {
    if (!active || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (call.phase !== 'preparing') void call.end(draft);
      return true;
    });
    return () => subscription.remove();
  }, [active, call, draft]);

  function answer() {
    stopRingtone.current();
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    void call.begin();
  }

  async function snooze() {
    if (scheduling) return;
    setScheduling(true);
    setSnoozeError('');
    stopRingtone.current();
    try {
      if (!preview && isNativeAlarmAvailable) await scheduleSnooze(ringtone.id);
      setSnoozed(true);
    } catch (error) {
      setSnoozeError(error instanceof Error ? error.message : 'Snooze is unavailable. You can still answer the call.');
    } finally {
      setScheduling(false);
    }
  }

  function submitText() {
    if (!draft.trim()) return;
    void call.submitText(draft);
    setDraft('');
  }

  const speaking = call.phase === 'speaking';
  const listening = call.phase === 'listening';
  const waiting = call.phase === 'preparing' || call.phase === 'processing' || saving;
  const status = {
    idle: '',
    preparing: 'Connecting',
    speaking: 'Yume is speaking',
    listening: call.capture === 'microphone'
      ? (call.muted ? 'Microphone paused' : 'Listening')
      : (call.muted ? 'Paused' : 'Your turn'),
    processing: 'A moment to listen',
    ready: 'Ready to save',
    saving: 'Saving your dream',
  }[call.phase];
  const moonSize = active ? (height < 720 ? 113 : 148) : Math.min(width - 68, height < 660 ? 214 : 292);

  return (
    <SafeAreaView style={styles.background}>
      {active && Platform.OS !== 'web' && <StayAwake />}
      <KeyboardAvoidingView style={styles.background} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
          <View style={styles.topBar}>
            {active ? (
              <View style={styles.callIdentity}>
                <Moon size={17} strokeWidth={1.5} color={colors.kintsugi} />
                <Text style={styles.callIdentityText}>Yume · 夢</Text>
              </View>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" onPress={() => router.replace('/')}
                style={({ pressed }) => [styles.back, pressed && styles.dimmed]}>
                <ArrowLeft size={18} strokeWidth={1.5} color={colors.stone} />
                <Text style={styles.backText}>Home</Text>
              </Pressable>
            )}
            {ringing ? (
              <Pressable accessibilityRole="button" accessibilityLabel={sound ? 'Mute ringtone' : 'Play ringtone'}
                accessibilityState={{ selected: !sound }} onPress={() => setSound(!sound)}
                style={({ pressed }) => [styles.soundButton, pressed && styles.dimmed]}>
                {sound
                  ? <Volume2 size={17} strokeWidth={1.5} color={colors.stone} />
                  : <VolumeX size={17} strokeWidth={1.5} color={colors.stone} />}
              </Pressable>
            ) : active ? <Text style={styles.topDetail}>{personaLabel}</Text> : <View style={styles.topPlaceholder} />}
          </View>

          {active ? (
            <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(400)} style={styles.connected}>
              <View style={styles.activeHero}>
                <MoonDial size={moonSize} pulsing={speaking || listening && !call.muted} />
                <View style={styles.callStatus}>
                  {waiting
                    ? <ActivityIndicator size={12} color={colors.kintsugi} />
                    : <View style={[styles.dot, { backgroundColor: call.muted ? colors.kintsugi : speaking ? '#8CA5B3' : '#8BA185' }]} />}
                  <Text accessibilityLiveRegion="polite" style={styles.callStatusText}>{status}</Text>
                </View>
                <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.caption}>
                  {call.caption || 'Good morning.'}
                </Text>
                {call.capture === 'microphone' && <CallMeter level={call.level} muted={call.muted} speaking={speaking} />}
                {!!call.notice && <Text accessibilityLiveRegion="polite" style={styles.notice}>{call.notice}</Text>}
              </View>

              {listening && call.capture !== 'microphone' && !call.muted && (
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
                    selectionColor={colors.kintsugi}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel="Share detail" disabled={!draft.trim()}
                    accessibilityState={{ disabled: !draft.trim() }} onPress={submitText}
                    style={({ pressed }) => [styles.sendButton, (!draft.trim() || pressed) && styles.dimmed]}>
                    <Send size={18} strokeWidth={1.5} color={colors.washi} />
                  </Pressable>
                </View>
              )}

              {preview && listening && !call.muted && (call.capture !== 'microphone' || call.turnCount === 0) && (
                <Pressable accessibilityRole="button" onPress={() => {
                  setDraft('');
                  void call.sample();
                }} style={({ pressed }) => [styles.sampleButton, pressed && styles.dimmed]}>
                  <Sparkles size={15} strokeWidth={1.5} color={colors.kintsugi} />
                  <Text style={styles.sampleText}>{call.turnCount ? 'Continue sample dream' : 'Use sample dream'}</Text>
                </Pressable>
              )}

              <View style={styles.activeControls}>
                <View style={styles.sideActions}>
                  <CallButton label={call.muted ? 'Resume' : 'Mute / Need a second'} icon={call.muted ? Mic : MicOff}
                    disabled={!listening} onPress={call.toggleMute} />
                  <CallButton label="No dream today" icon={Check} disabled={saving} onPress={() => void call.checkIn()} />
                </View>
                <CallButton label="End Call & Analyze" icon={PhoneOff} kind="end"
                  disabled={saving || call.phase === 'preparing'} onPress={() => void call.end(draft)} />
              </View>
            </Animated.View>
          ) : (
            <View style={styles.incoming}>
              <View style={styles.incomingHero}>
                <View style={styles.eyebrowRow}>
                  <View style={[styles.dot, { backgroundColor: colors.kintsugi }]} />
                  <Text style={styles.eyebrow}>{snoozed ? 'Wake-up call snoozed' : 'Incoming wake-up call'}</Text>
                </View>
                <MoonDial size={moonSize} pulsing={ringing} />
                <Text accessibilityRole="header" style={styles.caller}>{snoozed ? 'Rest a little longer' : 'Yume · 夢'}</Text>
                <Text style={styles.persona}>{snoozed ? `Your call will return in ${SNOOZE_MINUTES} minutes.` : personaLabel}</Text>
              </View>
              <View style={styles.incomingControls}>
                {!snoozed && <View style={styles.toneRow}>
                  <AudioLines size={14} strokeWidth={1.5} color={colors.stone} />
                  <Text style={styles.toneLabel}>{ringtone.label}</Text>
                </View>}
                {!!snoozeError && <Text accessibilityLiveRegion="polite" style={styles.notice}>{snoozeError}</Text>}
                <View style={styles.sideActions}>
                  {snoozed ? (
                    <>
                      <CallButton label="Back to Home" icon={ArrowLeft} onPress={() => router.replace('/')} />
                      {preview && <CallButton label="Resume call" icon={Phone} kind="answer" onPress={() => setSnoozed(false)} />}
                    </>
                  ) : (
                    <>
                      <CallButton label="Snooze" icon={Clock3} disabled={scheduling} onPress={() => void snooze()} />
                      <CallButton label="Answer" icon={Phone} kind="answer" disabled={scheduling} onPress={answer} />
                    </>
                  )}
                </View>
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
  page: { flexGrow: 1, width: '100%', maxWidth: 554, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 13, paddingBottom: 28 },
  topBar: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9, paddingRight: 12 },
  backText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.stone },
  soundButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.hairline, borderRadius: 9, backgroundColor: colors.charcoal },
  topPlaceholder: { width: 44 },
  callIdentity: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  callIdentityText: { fontFamily: fonts.serifBold, fontSize: 20, color: colors.washi },
  topDetail: { fontFamily: fonts.sans, color: colors.stone, fontSize: 12 },
  incoming: { flex: 1, justifyContent: 'center', paddingTop: 19, paddingBottom: 8, gap: 46 },
  incomingHero: { alignItems: 'center' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  eyebrow: { fontFamily: fonts.sansSemiBold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 2, color: colors.kintsugi },
  caller: { fontFamily: fonts.serif, fontSize: 53, color: colors.washi, lineHeight: 69, textAlign: 'center', letterSpacing: -1, marginTop: 2 },
  persona: { fontFamily: fonts.sans, color: colors.stone, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 6 },
  incomingControls: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: 16 },
  toneRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  toneLabel: { fontFamily: fonts.sansMedium, color: colors.stone, fontSize: 11 },
  sideActions: { flexDirection: 'row', gap: 10 },
  button: { minHeight: 60, flexGrow: 1, flexBasis: 0, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 12, gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  buttonText: { flexShrink: 1, textAlign: 'center', fontFamily: fonts.sansSemiBold, color: colors.washi, fontSize: 13, lineHeight: 18 },
  tintedButtonText: { color: '#F6F0E4' },
  quietButton: { backgroundColor: colors.charcoal, borderColor: '#3A342D' },
  answerButton: { backgroundColor: '#52664F', borderColor: '#788F72' },
  endButton: { backgroundColor: '#9D3E2F', borderColor: '#C4513D' },
  dimmed: { opacity: 0.54 },
  connected: { flex: 1, justifyContent: 'center', paddingTop: 17, gap: 14 },
  activeHero: { alignItems: 'center', minHeight: 222, gap: 7 },
  callStatus: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 19 },
  callStatusText: { fontFamily: fonts.sansMedium, color: colors.stone, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase' },
  caption: { fontFamily: fonts.serif, color: colors.washi, fontSize: 30, lineHeight: 41, textAlign: 'center', maxWidth: 417 },
  meter: { height: 33, gap: 4, flexDirection: 'row', alignItems: 'center' },
  meterBar: { width: 2, borderRadius: 2 },
  notice: { fontFamily: fonts.sans, color: colors.kintsugi, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  activeControls: { gap: 10, width: '100%', maxWidth: 456, alignSelf: 'center' },
  textForm: { width: '100%', maxWidth: 456, alignSelf: 'center', backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: 1, borderRadius: 11, padding: 8, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  dreamInput: { flex: 1, minHeight: 64, maxHeight: 140, padding: 8, textAlignVertical: 'top', color: colors.washi, fontFamily: fonts.sans, fontSize: 14, lineHeight: 21 },
  sendButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, borderRadius: 8, borderWidth: 1, borderColor: '#3D362D' },
  sampleButton: { minHeight: 44, alignSelf: 'center', paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sampleText: { fontFamily: fonts.sansMedium, color: colors.kintsugi, fontSize: 12 },
});
