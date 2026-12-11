import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronUp, CircleAlert, Play, Square } from '../../src/ui/icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import {
  getAndroidWakeAlarmAccess,
  openAndroidWakeAlarmSettings,
  ringtonePresets,
  type RingtoneId,
} from '../../src/features/alarm/schedule';
import { saveWakeAlarm } from '../../src/features/alarm/saveWakeAlarm';
import { WeekdayPills } from '../../src/features/alarm/WeekdayPills';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { Action, Page, PageTitle, pageText } from '../../src/ui/primitives';

const pad = (value: number) => String(value).padStart(2, '0');

function TimeField({ label, max, value, onChange, disabled }: {
  label: string; max: number; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const step = (direction: number) => onChange(pad(((Number(value) || 0) + direction + max + 1) % (max + 1)));
  return (
    <View style={styles.timeField}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label.toLowerCase()}`} disabled={disabled} onPress={() => step(1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <ChevronUp size={20} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <TextInput accessibilityLabel={label} keyboardType="number-pad" selectTextOnFocus maxLength={2} maxFontSizeMultiplier={compactFontScale} value={value} editable={!disabled}
        onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
        onBlur={() => { if (value !== '' && Number(value) <= max) onChange(pad(Number(value))); }}
        style={styles.timeInput} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label.toLowerCase()}`} disabled={disabled} onPress={() => step(-1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <ChevronDown size={20} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <Text maxFontSizeMultiplier={compactFontScale} style={styles.fieldLabel}>{label}</Text>
    </View>
  );
}

export default function AlarmScreen() {
  const savedAlarm = useYumeStore((state) => state.alarm);
  const hydrated = useYumeStore((state) => state.hydrated);
  const [enabled, setEnabled] = useState(savedAlarm.enabled);
  const [hour, setHour] = useState(pad(savedAlarm.hour));
  const [minute, setMinute] = useState(pad(savedAlarm.minute));
  const [weekdays, setWeekdays] = useState(savedAlarm.weekdays);
  const [ringtone, setRingtone] = useState(savedAlarm.ringtone);
  const [playing, setPlaying] = useState<RingtoneId>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [controlsError, setControlsError] = useState('');
  const [androidAccess, setAndroidAccess] = useState(getAndroidWakeAlarmAccess);
  const busy = useRef(false);
  const player = useAudioPlayer(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewRequest = useRef(0);

  useEffect(() => {
    if (!hydrated) return;
    setEnabled(savedAlarm.enabled);
    setHour(pad(savedAlarm.hour));
    setMinute(pad(savedAlarm.minute));
    setWeekdays(savedAlarm.weekdays);
    setRingtone(savedAlarm.ringtone);
  }, [hydrated, savedAlarm]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setAndroidAccess(getAndroidWakeAlarmAccess());
    });
    return () => subscription.remove();
  }, []);

  const stopPreview = useCallback(() => {
    previewRequest.current += 1;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    try {
      player.pause();
    } catch {
      // Native audio may already be released during unmount.
    }
    setPlaying(undefined);
  }, [player]);

  useFocusEffect(useCallback(() => stopPreview, [stopPreview]));

  async function preview(preset: (typeof ringtonePresets)[number]) {
    const wasPlaying = playing === preset.id;
    stopPreview();
    setControlsError('');
    if (wasPlaying) return;
    const request = previewRequest.current;
    setPlaying(preset.id);
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      if (previewRequest.current !== request) return;
      player.replace(preset.source);
      player.loop = true;
      player.volume = 0.65;
      player.play();
      previewTimer.current = setTimeout(stopPreview, 6500);
    } catch {
      if (previewRequest.current !== request) return;
      stopPreview();
      setControlsError('The ringtone preview is unavailable. Try again.');
    }
  }

  async function openAlarmSettings(kind: 'exact' | 'fullScreen') {
    stopPreview();
    setControlsError('');
    if (!await openAndroidWakeAlarmSettings(kind)) setControlsError('Could not open settings. Open Yume’s app settings to review alarm access.');
  }

  async function save() {
    if (busy.current) return;
    setError('');
    setMessage('');
    const wakeHour = Number(hour);
    const wakeMinute = Number(minute);
    if (!hour || !minute || wakeHour > 23 || wakeMinute > 59) {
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
      await saveWakeAlarm({ enabled, hour: wakeHour, minute: wakeMinute, weekdays, ringtone });
      setMessage(enabled ? 'Wake-up alarm saved.' : 'Alarm is off.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Yume could not save the alarm. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Page maxWidth={480}>
      <PageTitle title="Wake-up alarm" description="Set your wake time and choose a ringtone." />
      <View style={styles.layout}>
        <View style={styles.panel}>
          <View style={styles.switchRow}>
            <Text maxFontSizeMultiplier={compactFontScale} style={[pageText.section, styles.flexLabel]}>Recurring alarm</Text>
            <Switch accessibilityLabel="Recurring alarm" value={enabled} disabled={saving} onValueChange={setEnabled}
              trackColor={{ false: colors.ink, true: colors.stone }} thumbColor={colors.washi} ios_backgroundColor={colors.ink} />
          </View>
          <View style={styles.clock}>
            <TimeField label="Hours" max={23} value={hour} onChange={setHour} disabled={saving} />
            <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={compactFontScale} style={styles.colon}>:</Text>
            <TimeField label="Minutes" max={59} value={minute} onChange={setMinute} disabled={saving} />
          </View>
          <View>
            <Text maxFontSizeMultiplier={compactFontScale} style={styles.fieldLabel}>Repeat on</Text>
            <WeekdayPills value={weekdays} disabled={saving} onChange={setWeekdays} />
          </View>
        </View>

        <View style={styles.panel}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={pageText.section}>Ringtone</Text>
          <View style={styles.ringtoneList}>
            {ringtonePresets.map((preset) => {
              const selected = ringtone === preset.id;
              const isPlaying = playing === preset.id;
              const Icon = isPlaying ? Square : Play;
              return (
                <View key={preset.id} style={styles.ringtone}>
                  <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled: saving }} disabled={saving} onPress={() => setRingtone(preset.id)}
                    style={({ pressed }) => [styles.ringtoneChoice, pressed && styles.pressed]}>
                    <View pointerEvents="none" style={[styles.radio, selected && styles.selectedRadio]}>{selected && <View style={styles.radioDot} />}</View>
                    <View style={styles.ringtoneCopy}>
                      <Text maxFontSizeMultiplier={compactFontScale} style={pageText.label}>{preset.label}</Text>
                      <Text style={styles.ringtoneHint}>{preset.description}</Text>
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${isPlaying ? 'Stop' : 'Preview'} ${preset.label}`}
                    onPress={() => void preview(preset)} style={({ pressed }) => [styles.play, pressed && styles.pressed]}>
                    <Icon color={isPlaying ? colors.washi : colors.stone} size={17} strokeWidth={1.5} />
                  </Pressable>
                </View>
              );
            })}
          </View>
          {androidAccess?.exact === false && (
            <Pressable accessibilityRole="link" onPress={() => void openAlarmSettings('exact')}
              style={styles.notice}><CircleAlert size={17} color={colors.stone} strokeWidth={1.5} /><Text style={styles.noticeLink}>Open Alarms & reminders settings for precise wake times.</Text></Pressable>
          )}
          {androidAccess?.fullScreen === false && (
            <Pressable accessibilityRole="link" onPress={() => void openAlarmSettings('fullScreen')}
              style={styles.notice}><CircleAlert size={17} color={colors.stone} strokeWidth={1.5} /><Text style={styles.noticeLink}>Allow full-screen alerts to see the call on the lock screen.</Text></Pressable>
          )}
          {controlsError ? <Text accessibilityRole="alert" style={styles.error}>{controlsError}</Text> : null}
        </View>

        <View style={styles.savePanel}>
          <Action label={saving ? 'Saving alarm…' : 'Save alarm'} onPress={() => void save()} disabled={saving || !hydrated} primary />
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {message ? <Text accessibilityLiveRegion="polite" style={styles.success}>{message}</Text> : null}
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  layout: { gap: spacing.section },
  panel: { gap: spacing.cardGap },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap, justifyContent: 'space-between', minHeight: sizes.iconButton },
  flexLabel: { flexShrink: 1 },
  clock: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.cardGap, paddingVertical: spacing.sm, backgroundColor: colors.charcoal, borderRadius: radii.panel, borderWidth: stroke.hairline, borderColor: colors.hairline },
  timeField: { alignItems: 'center', width: sizes.action * 2, maxWidth: '35%' },
  step: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, width: sizes.iconButton, height: sizes.iconButton },
  colon: { ...typography.display, fontFamily: fonts.serif, color: colors.stone, marginBottom: spacing.gutter },
  timeInput: { ...typography.display, ...typography.tabular, fontFamily: fonts.serif, width: '100%', padding: 0, color: colors.washi, textAlign: 'center', includeFontPadding: false },
  fieldLabel: { ...typography.label, color: colors.stone },
  ringtoneList: { borderTopWidth: stroke.hairline, borderColor: colors.hairline },
  ringtone: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: stroke.hairline, borderColor: colors.hairline },
  ringtoneChoice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap, minHeight: sizes.action, paddingVertical: spacing.cardGap },
  ringtoneCopy: { flex: 1, minWidth: 0 },
  ringtoneHint: { ...typography.meta, color: colors.stone },
  radio: { width: spacing.md, height: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.stone },
  selectedRadio: { borderColor: colors.washi },
  radioDot: { width: spacing.xs, height: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.washi },
  play: { width: sizes.iconButton, height: sizes.iconButton, borderRadius: radii.pill, backgroundColor: colors.charcoal, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', minHeight: sizes.iconButton },
  noticeLink: { ...typography.meta, flex: 1, color: colors.stone, textDecorationLine: 'underline' },
  savePanel: { gap: spacing.sm },
  error: { ...typography.body, color: colors.shuSoft },
  success: { ...typography.body, color: colors.stone },
  pressed: { opacity: opacity.pressed },
});
