import type { AudioPlayer } from 'expo-audio';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AlarmAccessBanner } from '../src/features/alarm/AlarmAccessBanner';
import { saveWakeAlarm } from '../src/features/alarm/saveWakeAlarm';
import { ringtonePresets, type RingtoneId } from '../src/features/alarm/schedule';
import { formatWakeTime, parseWakeTime, WakeTimePicker } from '../src/features/alarm/WakeTimePicker';
import { WeekdayPills } from '../src/features/alarm/WeekdayPills';
import { getAudio, playbackMode } from '../src/features/call/nativeAudio';
import { useYumeStore, type WakeAlarm } from '../src/store/useYumeStore';
import { colors, compactFontScale, radii, sizes, spacing, stroke, typography } from '../src/theme/tokens';
import { Play, Square } from '../src/ui/icons';
import { Action, pageText, Surface } from '../src/ui/primitives';
import { StackPage } from '../src/ui/StackPage';

function AlarmToggle({ label, value, onChange, disabled }: {
  label: string; value: boolean; onChange: (value: boolean) => void; disabled: boolean;
}) {
  return (
    <View style={styles.switchRow}>
      <Text maxFontSizeMultiplier={compactFontScale} style={[pageText.label, styles.flexLabel]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange}
        trackColor={{ false: colors.ink, true: colors.stone }} thumbColor={colors.washi} ios_backgroundColor={colors.ink} />
    </View>
  );
}

function AlarmEditor({ initial }: { initial: WakeAlarm }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [time, setTime] = useState(() => formatWakeTime(initial));
  const [weekdays, setWeekdays] = useState(initial.weekdays);
  const [ringtone, setRingtone] = useState(initial.ringtone);
  const [chime, setChime] = useState(initial.chime ?? true);
  const [vibrate, setVibrate] = useState(initial.vibrate ?? true);
  const [playing, setPlaying] = useState<RingtoneId>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const focused = useRef(false);
  const playerRef = useRef<AudioPlayer | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewRequest = useRef(0);

  const stopPreview = useCallback(() => {
    previewRequest.current += 1;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    try {
      playerRef.current?.remove();
    } catch {
      // Native audio may already be released during unmount.
    }
    playerRef.current = null;
    setPlaying(undefined);
  }, []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      stopPreview();
    };
  }, [stopPreview]));

  async function preview(preset: (typeof ringtonePresets)[number]) {
    const wasPlaying = playing === preset.id;
    stopPreview();
    setError('');
    if (wasPlaying) return;
    const request = previewRequest.current;
    setPlaying(preset.id);
    try {
      const audio = getAudio();
      if (!audio) throw new Error('Audio is unavailable.');
      await audio.setAudioModeAsync(playbackMode);
      if (previewRequest.current !== request) return;
      const player = audio.createAudioPlayer(preset.source);
      playerRef.current = player;
      player.loop = true;
      player.volume = 0.5;
      player.play();
      previewTimer.current = setTimeout(stopPreview, 6500);
    } catch {
      if (previewRequest.current !== request) return;
      stopPreview();
      setError('The ringtone preview is unavailable. Try again.');
    }
  }

  async function save() {
    if (busy.current) return;
    setError('');
    const wakeTime = parseWakeTime(time);
    if (!wakeTime) {
      setError('Enter a time between 00:00 and 23:59.');
      return;
    }
    if (enabled && !weekdays.length) {
      setError('Choose at least one day to repeat your alarm.');
      return;
    }

    Keyboard.dismiss();
    stopPreview();
    busy.current = true;
    setSaving(true);
    try {
      await saveWakeAlarm({ enabled, ...wakeTime, weekdays, ringtone, chime, vibrate });
      if (focused.current) {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Yume could not save the alarm. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <Surface>
        <AlarmToggle label="Repeat alarm" value={enabled} onChange={setEnabled} disabled={saving} />
        <WakeTimePicker value={time} onChange={setTime} disabled={saving} />
        <Text maxFontSizeMultiplier={compactFontScale} style={styles.fieldLabel}>Repeat on</Text>
        <WeekdayPills value={weekdays} disabled={saving} onChange={setWeekdays} />
      </Surface>
      <AlarmAccessBanner enabled={enabled} showLockScreen onOpen={stopPreview} />
      <Surface style={styles.section}>
        <AlarmToggle label="Gentle chime" value={chime} disabled={saving} onChange={(next) => { stopPreview(); setChime(next); }} />
        <AlarmToggle label="Vibration" value={vibrate} disabled={saving} onChange={setVibrate} />
        {!chime && !vibrate && <Text style={typography.meta}>Your wake-up alert will be silent.</Text>}
        {chime && (
          <View style={styles.ringtoneList}>
            {ringtonePresets.map((preset) => {
              const selected = ringtone === preset.id;
              const isPlaying = playing === preset.id;
              const Icon = isPlaying ? Square : Play;
              return (
                <View key={preset.id} style={styles.ringtone}>
                  <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }} disabled={saving}
                    onPress={() => { stopPreview(); setRingtone(preset.id); }} style={styles.ringtoneChoice} android_ripple={{ color: colors.hairline }}>
                    <View pointerEvents="none" style={[styles.radio, selected && styles.selectedRadio]}>{selected && <View style={styles.radioDot} />}</View>
                    <View style={styles.ringtoneCopy}>
                      <Text maxFontSizeMultiplier={compactFontScale} style={pageText.label}>{preset.label}</Text>
                      <Text style={typography.meta}>{preset.description}</Text>
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${isPlaying ? 'Stop' : 'Preview'} ${preset.label}`}
                    disabled={saving} onPress={() => void preview(preset)} style={styles.play} android_ripple={{ color: colors.hairline }}>
                    <Icon color={isPlaying ? colors.washi : colors.stone} size={17} strokeWidth={1.5} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </Surface>
      <View style={styles.section}>
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <Action label={saving ? 'Saving alarm…' : 'Save alarm'} onPress={() => void save()} disabled={saving} primary />
      </View>
    </>
  );
}

export default function AlarmScreen() {
  const alarm = useYumeStore((state) => state.alarm);
  const hydrated = useYumeStore((state) => state.hydrated);
  return (
    <StackPage title="Wake alarm" maxWidth={480}>
      {hydrated && <AlarmEditor initial={alarm} />}
    </StackPage>
  );
}

const styles = StyleSheet.create({
  section: { width: '100%', marginTop: spacing.md },
  switchRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: sizes.iconButton },
  flexLabel: { flexShrink: 1, marginRight: spacing.sm },
  fieldLabel: { ...typography.label, marginTop: spacing.md },
  ringtoneList: { width: '100%', marginTop: spacing.sm },
  ringtone: { width: '100%', flexDirection: 'row', alignItems: 'center', borderTopWidth: stroke.hairline, borderColor: colors.hairline },
  ringtoneChoice: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', minHeight: sizes.action, paddingVertical: spacing.cardGap },
  ringtoneCopy: { flex: 1, minWidth: 0, marginLeft: spacing.cardGap },
  radio: { width: spacing.md, height: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.stone },
  selectedRadio: { borderColor: colors.washi },
  radioDot: { width: spacing.xs, height: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.washi },
  play: { width: sizes.iconButton, height: sizes.iconButton, marginLeft: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  error: { ...typography.body, color: colors.shuSoft, marginBottom: spacing.sm },
});
