import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { FirstLaunch } from '../../src/components/FirstLaunch';
import { AlarmAccessBanner } from '../../src/features/alarm/AlarmAccessBanner';
import { saveWakeAlarm } from '../../src/features/alarm/saveWakeAlarm';
import { WeekdayPills } from '../../src/features/alarm/WeekdayPills';
import { currentStreak, dateWithOffset, trackedDates, useYumeStore, type WakeAlarm } from '../../src/store/useYumeStore';
import { colors, compactFontScale, fonts, sizes, spacing, typography } from '../../src/theme/tokens';
import { ChevronRight, Phone } from '../../src/ui/icons';
import { Action, Page, Surface } from '../../src/ui/primitives';

const longDate = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' });
const dayName = new Intl.DateTimeFormat('en', { weekday: 'long' });

function nextWakeLabel(alarm: WakeAlarm, now: Date) {
  if (!alarm.enabled) return 'Alarm is off';
  for (let offset = 0; offset <= 7; offset += 1) {
    const next = dateWithOffset(offset, now);
    next.setHours(alarm.hour, alarm.minute, 0, 0);
    if (!alarm.weekdays.includes(next.getDay()) || next <= now) continue;
    if (offset === 0) return 'Next call today';
    if (offset === 1) return 'Next call tomorrow';
    return `Next call ${dayName.format(next)}`;
  }
  return 'No repeat days';
}

function Horizon() {
  return (
    <View pointerEvents="none" accessible={false} style={styles.horizon}>
      <Svg width="100%" height="100%" viewBox="0 0 340 210">
        <Defs>
          <LinearGradient id="rest-horizon" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.washi} stopOpacity={0.1} />
            <Stop offset="100%" stopColor={colors.washi} stopOpacity={0.01} />
          </LinearGradient>
        </Defs>
        <Circle cx="170" cy="102" r="84" fill="none" stroke="url(#rest-horizon)" />
        <Circle cx="170" cy="102" r="100" fill="none" stroke="url(#rest-horizon)" strokeOpacity={0.55} />
        <Path d="M2 178Q76 153 139 164T262 166Q298 161 338 173M21 191Q99 180 170 186T318 187" fill="none" stroke={colors.washi} strokeOpacity={0.05} strokeWidth={0.8} />
      </Svg>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const alarm = useYumeStore((state) => state.alarm);
  const hydrated = useYumeStore((state) => state.hydrated);
  const entries = useYumeStore((state) => state.entries);
  const dates = useMemo(() => trackedDates(entries), [entries]);
  const [now, setNow] = useState(() => new Date());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);

  async function updateAlarm(changes: Partial<Pick<WakeAlarm, 'enabled' | 'weekdays'>>) {
    if (busy.current || !hydrated) return;
    const next = { ...useYumeStore.getState().alarm, ...changes };
    setError('');
    if (next.enabled && next.weekdays.length === 0) {
      setError('Choose at least one day for your wake-up alarm.');
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      await saveWakeAlarm(next);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Yume could not save your wake-up alarm.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const total = entries.filter((entry) => !entry.demo && entry.status !== 'check-in').length;
  const editAlarm = () => router.push('/alarm');
  const streak = currentStreak(dates, now);
  const time = `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`;
  const clockFontSize = Math.min(82, (width - 2 * spacing.gutter) * 0.24);

  return (
    <Page maxWidth={480}>
      <FirstLaunch />
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={compactFontScale} style={styles.eyebrow}>{longDate.format(now)}</Text>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.title}>Rest</Text>
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel={`Wake time ${time}. Tap to edit.`}
        style={styles.clock} onPress={editAlarm} disabled={saving || !hydrated}>
        <Horizon />
        <Text maxFontSizeMultiplier={compactFontScale} style={styles.eyebrow}>Wake time</Text>
        <Text maxFontSizeMultiplier={compactFontScale} numberOfLines={1} adjustsFontSizeToFit
          style={[styles.time, { fontSize: clockFontSize, lineHeight: Math.ceil(clockFontSize * 1.28) }]}>{time}</Text>
        <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={compactFontScale} style={styles.schedule}>
          {saving ? 'Updating alarm…' : nextWakeLabel(alarm, now) + ' · Tap time to edit'}
        </Text>
      </Pressable>

      <Surface>
        <View style={styles.setting}>
          <Pressable style={styles.edit} onPress={editAlarm} disabled={saving || !hydrated} accessibilityRole="button" accessibilityLabel="Edit alarm schedule">
            <Text maxFontSizeMultiplier={compactFontScale} style={styles.settingLabel}>Repeat alarm</Text>
            <ChevronRight size={16} color={colors.stone} />
          </Pressable>
          <Switch
            accessibilityLabel="Repeat alarm"
            value={alarm.enabled}
            disabled={saving || !hydrated}
            onValueChange={(enabled) => { void updateAlarm({ enabled }); }}
            thumbColor={colors.washi}
            trackColor={{ false: colors.ink, true: colors.shu }}
            ios_backgroundColor={colors.ink}
          />
        </View>
        <WeekdayPills value={alarm.weekdays} disabled={saving || !hydrated}
          onChange={(weekdays) => { void updateAlarm({ weekdays }); }} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      </Surface>
      <AlarmAccessBanner enabled={alarm.enabled} />

      <Action icon={Phone} label="Preview Morning Call" style={styles.preview}
        onPress={() => router.push({ pathname: '/wake-call', params: { demo: '1' } })} />

      <Surface style={styles.streak}>
        <View style={styles.stat}>
          <Text maxFontSizeMultiplier={compactFontScale} style={typography.meta}>Morning streak</Text>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.streakCount}>{streak} {streak === 1 ? 'day' : 'days'}</Text>
        </View>
        <View style={styles.statRight}>
          <Text maxFontSizeMultiplier={compactFontScale} style={typography.meta}>Dreams logged</Text>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.count}>{total}</Text>
        </View>
      </Surface>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  eyebrow: { ...typography.label, color: colors.stone },
  title: { ...typography.screenTitle, color: colors.washi },
  clock: { width: '100%', minHeight: 200, justifyContent: 'center', alignItems: 'center', marginVertical: spacing.sm },
  horizon: { ...StyleSheet.absoluteFill, top: spacing.sm, bottom: spacing.sm },
  time: { ...typography.tabular, fontFamily: fonts.serif, fontSize: 82, lineHeight: 104, letterSpacing: -4, color: colors.washi, includeFontPadding: false },
  schedule: { ...typography.meta, color: colors.stone },
  setting: { width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  edit: { flex: 1, minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center' },
  settingLabel: { marginRight: spacing.sm, ...typography.cardTitle, fontFamily: fonts.sansMedium, color: colors.washi, flexShrink: 1 },
  error: { marginTop: spacing.sm, ...typography.meta, color: colors.shuSoft },
  preview: { marginVertical: spacing.md, height: 54, borderRadius: 27 },
  streak: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stat: { flex: 1 },
  statRight: { flex: 1, alignItems: 'flex-end' },
  count: { ...typography.cardTitle, ...typography.tabular, marginTop: spacing.xs },
  streakCount: { ...typography.cardTitle, ...typography.tabular, marginTop: spacing.xs, color: colors.kintsugi },
});
