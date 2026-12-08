import { Asset } from 'expo-asset';
import { useAudioPlayer } from 'expo-audio';
import { AlarmClock, Check, ChevronDown, ChevronUp, CircleAlert, Play, Square } from '../../src/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { cancelWakeAlarm, isNativeAlarmAvailable, ringtonePresets, scheduleWakeAlarm, type RingtoneId } from '../../src/features/alarm/schedule';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { Action, Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = (value: number) => String(value).padStart(2, '0');

function TimeField({ label, max, value, onChange }: { label: string; max: number; value: string; onChange: (value: string) => void }) {
  const step = (direction: number) => onChange(pad(((Number(value) || 0) + direction + max + 1) % (max + 1)));
  return (
    <View style={styles.timeField}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label.toLowerCase()}`} onPress={() => step(1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <ChevronUp size={20} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <TextInput accessibilityLabel={label} keyboardType="number-pad" selectTextOnFocus maxLength={2} value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
        onBlur={() => { if (value !== '' && Number(value) <= max) onChange(pad(Number(value))); }}
        style={styles.timeInput} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label.toLowerCase()}`} onPress={() => step(-1)}
        style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
        <ChevronDown size={20} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <Text style={styles.fieldLabel}>{label}</Text>
    </View>
  );
}

export default function AlarmScreen() {
  const savedAlarm = useYumeStore((state) => state.alarm);
  const hydrated = useYumeStore((state) => state.hydrated);
  const setAlarm = useYumeStore((state) => state.setAlarm);
  const { width } = useWindowDimensions();
  const [enabled, setEnabled] = useState(savedAlarm.enabled);
  const [hour, setHour] = useState(pad(savedAlarm.hour));
  const [minute, setMinute] = useState(pad(savedAlarm.minute));
  const [weekdays, setWeekdays] = useState(savedAlarm.weekdays);
  const [ringtone, setRingtone] = useState(savedAlarm.ringtone);
  const [playing, setPlaying] = useState<RingtoneId>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const busy = useRef(false);
  const player = useAudioPlayer(null);
  const webPreview = useRef<HTMLAudioElement | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    setEnabled(savedAlarm.enabled);
    setHour(pad(savedAlarm.hour));
    setMinute(pad(savedAlarm.minute));
    setWeekdays(savedAlarm.weekdays);
    setRingtone(savedAlarm.ringtone);
  }, [hydrated, savedAlarm]);

  useEffect(() => () => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    webPreview.current?.pause();
  }, []);

  function stopPreview() {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    if (Platform.OS === 'web') {
      webPreview.current?.pause();
      webPreview.current = null;
    } else player.pause();
    setPlaying(undefined);
  }

  function preview(preset: (typeof ringtonePresets)[number]) {
    const wasPlaying = playing === preset.id;
    stopPreview();
    if (wasPlaying) return;
    setPlaying(preset.id);
    previewTimer.current = setTimeout(stopPreview, 6500);
    if (Platform.OS === 'web') {
      const audio = new Audio(Asset.fromModule(preset.source).uri);
      webPreview.current = audio;
      audio.loop = true;
      audio.volume = 0.65;
      void audio.play().catch(() => {
        if (webPreview.current === audio) stopPreview();
      });
    } else {
      player.replace(preset.source);
      player.loop = true;
      player.volume = 0.65;
      player.play();
    }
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

    busy.current = true;
    setSaving(true);
    let notificationIds: string[] = [];
    try {
      if (enabled) notificationIds = await scheduleWakeAlarm({ hour: wakeHour, minute: wakeMinute, weekdays, ringtone });
      await cancelWakeAlarm(savedAlarm.notificationIds);
      setAlarm({ enabled, hour: wakeHour, minute: wakeMinute, weekdays, ringtone, notificationIds });
      setMessage(!enabled ? 'Alarm is off.' : isNativeAlarmAvailable ? 'Wake-up alarm saved.' : 'Saved in this browser for preview.');
    } catch (failure) {
      await cancelWakeAlarm(notificationIds).catch(() => {});
      setError(failure instanceof Error ? failure.message : 'Yume could not save the alarm. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Page>
      <PageTitle title="Wake-up alarm" description="Choose when Yume calls and the sound you’ll wake to." />
      <View style={[styles.layout, width >= 870 && styles.layoutWide]}>
        <Surface style={styles.panel}>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={pageText.section}>Recurring alarm</Text>
              <Text style={pageText.body}>Stay in a gentle rhythm.</Text>
            </View>
            <Switch accessibilityLabel="Recurring alarm" value={enabled} onValueChange={setEnabled}
              trackColor={{ false: '#444037', true: '#8F483A' }} thumbColor={colors.washi} ios_backgroundColor="#444037" />
          </View>
          <View style={styles.clock}>
            <TimeField label="Hours" max={23} value={hour} onChange={setHour} />
            <Text style={styles.colon}>:</Text>
            <TimeField label="Minutes" max={59} value={minute} onChange={setMinute} />
          </View>
          <View style={styles.repeat}>
            <Text style={pageText.label}>Repeat on</Text>
            <View style={styles.week}>
              {days.map((day, index) => {
                const checked = weekdays.includes(index);
                return (
                  <Pressable key={day} accessibilityRole="checkbox" accessibilityLabel={day} accessibilityState={{ checked }}
                    onPress={() => setWeekdays((value) => value.includes(index) ? value.filter((item) => item !== index) : [...value, index])}
                    style={({ pressed }) => [styles.weekDay, checked && styles.checkedDay, pressed && styles.pressed]}>
                    <Text style={[styles.weekLabel, checked && styles.checkedLabel]}>{day.slice(0, 2)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Action icon={AlarmClock} label={saving ? 'Saving alarm…' : 'Save alarm'} onPress={() => void save()} disabled={saving || !hydrated} primary />
          {error ? <Text accessibilityRole="alert" style={[pageText.body, styles.error]}>{error}</Text> : null}
          {message ? <Text accessibilityLiveRegion="polite" style={[pageText.body, styles.success]}>{message}</Text> : null}
        </Surface>

        <Surface style={styles.panel}>
          <View style={styles.ringtoneHeading}>
            <Text style={pageText.section}>Ringtone</Text>
            <Text style={pageText.body}>Preview a sound before saving your alarm.</Text>
          </View>
          <View style={styles.ringtoneList}>
            {ringtonePresets.map((preset) => {
              const selected = ringtone === preset.id;
              const isPlaying = playing === preset.id;
              const Icon = isPlaying ? Square : Play;
              return (
                <View key={preset.id} style={[styles.ringtone, selected && styles.selectedTone]}>
                  <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setRingtone(preset.id)}
                    style={({ pressed }) => [styles.ringtoneChoice, pressed && styles.pressed]}>
                    <View style={[styles.radio, selected && styles.selectedRadio]}>{selected ? <Check color="#F7D0BC" size={12} strokeWidth={1.8} /> : null}</View>
                    <View style={styles.ringtoneCopy}>
                      <Text style={pageText.label}>{preset.label}</Text>
                      <Text style={styles.ringtoneHint}>{preset.description}</Text>
                    </View>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${isPlaying ? 'Stop' : 'Preview'} ${preset.label}`}
                    onPress={() => preview(preset)} style={({ pressed }) => [styles.play, pressed && styles.pressed]}>
                    <Icon color={isPlaying ? '#E99882' : colors.stone} size={17} strokeWidth={1.5} />
                  </Pressable>
                </View>
              );
            })}
          </View>
          {!isNativeAlarmAvailable && (
            <View style={styles.notice}><CircleAlert size={17} color={colors.kintsugi} strokeWidth={1.5} /><Text style={styles.noticeText}>Scheduled wake-up calls are available on iOS and Android.</Text></View>
          )}
          {Platform.OS === 'android' && Number(Platform.Version) >= 31 && (
            <Pressable accessibilityRole="link" onPress={() => void Linking.sendIntent('android.settings.REQUEST_SCHEDULE_EXACT_ALARM').catch(() => Linking.openSettings())}
              style={styles.notice}><CircleAlert size={17} color={colors.kintsugi} strokeWidth={1.5} /><Text style={[styles.noticeText, styles.noticeLink]}>Open Alarms & reminders settings for precise wake times.</Text></Pressable>
          )}
        </Surface>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 15 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  panel: { flex: 1, gap: 19 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 13, justifyContent: 'space-between' },
  switchText: { flex: 1, gap: 2 },
  clock: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, paddingVertical: 10, backgroundColor: colors.sumi, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline },
  timeField: { alignItems: 'center' },
  step: { alignItems: 'center', justifyContent: 'center', borderRadius: 8, minWidth: 53, minHeight: 39 },
  colon: { fontFamily: fonts.serif, fontSize: 48, color: colors.stone, lineHeight: 62, marginBottom: 20 },
  timeInput: { fontFamily: fonts.serif, fontSize: 54, lineHeight: 63, padding: 0, color: colors.washi, minWidth: 81, textAlign: 'center' },
  fieldLabel: { fontFamily: fonts.sans, color: colors.stone, fontSize: 11, lineHeight: 17 },
  repeat: { gap: 9 },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  weekDay: { flex: 1, minHeight: 42, borderRadius: 8, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  checkedDay: { borderColor: '#85493B', backgroundColor: '#492D26' },
  weekLabel: { fontFamily: fonts.sansMedium, color: colors.stone, fontSize: 11 },
  checkedLabel: { color: '#F1BCAC' },
  ringtoneHeading: { gap: 3 },
  ringtoneList: { gap: 7 },
  ringtone: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 5, backgroundColor: colors.sumi, borderRadius: 8, borderWidth: 1, borderColor: colors.hairline },
  selectedTone: { backgroundColor: '#31241F', borderColor: '#603D32' },
  ringtoneChoice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 52, paddingVertical: 8, paddingLeft: 10 },
  ringtoneCopy: { flex: 1 },
  ringtoneHint: { fontFamily: fonts.sans, color: colors.stone, fontSize: 11, lineHeight: 16 },
  radio: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: '#685E52' },
  selectedRadio: { backgroundColor: '#783B31', borderColor: '#A65543' },
  play: { width: 43, minHeight: 43, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  noticeText: { flex: 1, fontFamily: fonts.sans, color: colors.stone, fontSize: 12, lineHeight: 18 },
  noticeLink: { textDecorationLine: 'underline' },
  error: { color: '#F0A190' },
  success: { color: '#B4C8AA' },
  pressed: { opacity: 0.7 },
});
