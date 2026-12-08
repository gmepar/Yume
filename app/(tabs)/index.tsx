import { useRouter } from 'expo-router';
import { AlarmClock, ArrowRight, BookOpen, Check, ChevronRight, Flame, Headphones, MoonStar, Phone } from '../../src/ui/icons';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ringtonePresets } from '../../src/features/alarm/schedule';
import { currentStreak, dateWithOffset, localDateKey, trackedDates, useYumeStore, type WakeAlarm } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { Action, Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const moonArtwork = require('../../assets/wake-moon.jpg');
const longDate = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' });
const weekday = new Intl.DateTimeFormat('en', { weekday: 'short' });

function nextWakeLabel(alarm: WakeAlarm, now: Date) {
  if (!alarm.enabled) return 'Alarm is off';
  for (let offset = 0; offset <= 7; offset += 1) {
    const next = dateWithOffset(offset, now);
    next.setHours(alarm.hour, alarm.minute, 0, 0);
    if (!alarm.weekdays.includes(next.getDay()) || next <= now) continue;
    if (offset === 0) return 'Today';
    if (offset === 1) return 'Tomorrow';
    return new Intl.DateTimeFormat('en', { weekday: 'long' }).format(next);
  }
  return 'No repeat days';
}

export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const alarm = useYumeStore((state) => state.alarm);
  const persona = useYumeStore((state) => state.persona);
  const entries = useYumeStore((state) => state.entries);
  const days = useMemo(() => trackedDates(entries), [entries]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  const streak = currentStreak(days, now);
  const recent = entries.find((entry) => !entry.demo) ?? entries[0];
  const time = `${String(alarm.hour).padStart(2, '0')}:${String(alarm.minute).padStart(2, '0')}`;
  const ringtone = ringtonePresets.find((preset) => preset.id === alarm.ringtone)?.label ?? 'Furin Wind Chime';

  return (
    <Page>
      <PageTitle eyebrow={longDate.format(now)} title="Your quiet morning" description="Catch the dream before it fades." />
      <View style={[styles.dashboard, wide && styles.dashboardWide]}>
        <View style={[styles.main, wide && styles.mainWide]}>
          <View style={[styles.hero, wide && styles.heroWide]}>
            <Image source={moonArtwork} style={[StyleSheet.absoluteFill, styles.artwork]} resizeMode="cover" accessible={false} />
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.artShade]} />
            <View style={[styles.heroContent, wide && styles.heroContentWide]}>
              <View style={styles.heroLabel}>
                <AlarmClock size={17} color="#E4B979" strokeWidth={1.5} />
                <Text style={styles.heroEyebrow}>Wake-up call</Text>
              </View>
              <Text accessibilityLabel={`Alarm time ${time}`} style={[styles.heroTime, wide && styles.heroTimeWide]}>{time}</Text>
              <Text style={styles.heroHint}>{nextWakeLabel(alarm, now)}</Text>
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/alarm')}
                style={({ pressed }) => [styles.heroLink, pressed && styles.pressed]}>
                <Text style={styles.heroLinkText}>{alarm.enabled ? 'Edit alarm' : 'Set alarm'}</Text>
                <ArrowRight size={16} color={colors.washi} strokeWidth={1.5} />
              </Pressable>
            </View>
          </View>

          <Surface style={styles.demo}>
            <View style={styles.demoText}>
              <View style={styles.demoIcon}><Phone size={22} color="#DE8A76" strokeWidth={1.5} /></View>
              <View style={styles.demoCaption}>
                <Text style={styles.cardTitle}>Try a wake-up call</Text>
                <Text style={pageText.body}>Preview the ringtone and hear Yume speak.</Text>
              </View>
            </View>
            <Action icon={Phone} label="Test Incoming Call" onPress={() => router.push({ pathname: '/wake-call', params: { demo: '1' } })} primary />
          </Surface>
        </View>

        <View style={[styles.side, wide && styles.sideWide]}>
          <Surface style={styles.streak}>
            <View style={styles.sectionTop}>
              <View style={styles.seal}><Flame color="#E99882" size={23} strokeWidth={1.5} /></View>
              <Text style={styles.cardTitle}>Morning streak</Text>
            </View>
            <View style={styles.counter}>
              <Text style={styles.counterNumber}>{streak}</Text>
              <Text style={styles.counterLabel}>{streak === 1 ? 'day in a row' : 'days in a row'}</Text>
            </View>
            <View style={styles.week}>
              {Array.from({ length: 7 }, (_, index) => dateWithOffset(index - 6, now)).map((date, index) => {
                const key = localDateKey(date);
                const marked = days.has(key);
                return (
                  <View key={key} accessible accessibilityLabel={`${longDate.format(date)}, ${marked ? 'checked in' : 'no entry'}`} style={styles.day}>
                    <Text style={[styles.dayLabel, index === 6 && styles.todayLabel]}>{weekday.format(date).slice(0, 2)}</Text>
                    <View style={[styles.dayMark, index === 6 && styles.todayMark, marked && styles.recordedMark]}>
                      {marked ? <Check color="#F8CFBE" size={14} strokeWidth={1.6} /> : <View style={styles.dot} />}
                    </View>
                  </View>
                );
              })}
            </View>
            <Text style={[pageText.body, styles.streakCaption]}>Even a “No dream today” check-in counts.</Text>
          </Surface>

          <Surface style={styles.sideCard}>
            <View style={styles.sectionTop}>
              <BookOpen color={colors.kintsugi} size={20} strokeWidth={1.5} />
              <Text style={styles.cardTitle}>Dream journal</Text>
            </View>
            <Text numberOfLines={2} style={pageText.body}>{recent ? (recent.analysis?.title ?? (recent.status === 'check-in' ? 'No dream today' : 'Dream recording')) : 'Your morning reflections will appear here.'}</Text>
            <Pressable accessibilityRole="link" onPress={() => router.navigate('/journal')} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}>
              <Text style={styles.textActionLabel}>Open journal</Text><ArrowRight color="#D5AA68" size={15} strokeWidth={1.5} />
            </Pressable>
          </Surface>

          <Pressable accessibilityRole="link" accessibilityLabel="Edit call preferences" onPress={() => router.navigate('/settings')}
            style={({ pressed }) => [styles.preferences, pressed && styles.pressed]}>
            <View style={styles.preferenceIcon}><MoonStar color={colors.stone} size={20} strokeWidth={1.5} /></View>
            <View style={styles.preferenceText}>
              <Text style={pageText.label}>{persona === 'zen' ? 'Zen Listener' : 'Baku Spirit'}</Text>
              <View style={styles.preferenceSound}><Headphones color={colors.stone} size={12} strokeWidth={1.5} /><Text style={styles.preferenceHint}>{ringtone}</Text></View>
            </View>
            <ChevronRight color={colors.stone} size={17} strokeWidth={1.5} />
          </Pressable>
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  dashboard: { gap: 18 },
  dashboardWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 22 },
  main: { gap: 16 },
  mainWide: { flex: 1.95 },
  side: { gap: 13 },
  sideWide: { flex: 1 },
  hero: { overflow: 'hidden', minHeight: 269, backgroundColor: '#29211A', borderWidth: 1, borderColor: '#49382A', borderRadius: 12, justifyContent: 'flex-end' },
  heroWide: { minHeight: 373 },
  artwork: { width: '100%', height: '100%' },
  artShade: { backgroundColor: 'rgba(20, 19, 17, 0.23)' },
  heroContent: { padding: 22, alignItems: 'flex-start' },
  heroContentWide: { padding: 32 },
  heroLabel: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroEyebrow: { fontFamily: fonts.sansSemiBold, fontSize: 11, color: '#F0CD9C', letterSpacing: 1.5, textTransform: 'uppercase' },
  heroTime: { fontFamily: fonts.serif, color: '#FCF0DC', fontSize: 66, lineHeight: 80, letterSpacing: -3, marginTop: 3 },
  heroTimeWide: { fontSize: 92, lineHeight: 109 },
  heroHint: { fontFamily: fonts.sans, color: '#E4CBB0', fontSize: 13, lineHeight: 22 },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 13, borderRadius: 8, marginTop: 18, borderWidth: 1, borderColor: '#8D7461', backgroundColor: 'rgba(31, 24, 20, 0.70)' },
  heroLinkText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.washi },
  demo: { gap: 17, padding: 17, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  demoText: { flexDirection: 'row', gap: 12, alignItems: 'center', flexShrink: 1 },
  demoIcon: { width: 43, height: 43, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#613D33', backgroundColor: '#392620' },
  demoCaption: { flexShrink: 1, gap: 2 },
  cardTitle: { fontFamily: fonts.serifBold, color: colors.washi, fontSize: 21, lineHeight: 27 },
  streak: { gap: 12, padding: 18 },
  sectionTop: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  seal: { height: 37, width: 37, borderRadius: 8, borderWidth: 1, borderColor: '#764338', backgroundColor: '#472B24', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-5deg' }] },
  counter: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  counterNumber: { fontFamily: fonts.serif, color: colors.washi, fontSize: 45, lineHeight: 54 },
  counterLabel: { fontFamily: fonts.sans, color: colors.stone, fontSize: 13 },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 3 },
  day: { flex: 1, alignItems: 'center', gap: 8 },
  dayLabel: { fontFamily: fonts.sansMedium, color: colors.stone, fontSize: 10 },
  todayLabel: { color: '#E7B380' },
  dayMark: { width: 27, height: 27, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#39342D' },
  todayMark: { borderColor: '#89654B' },
  recordedMark: { borderColor: '#B05240', backgroundColor: '#79382E' },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#817365' },
  streakCaption: { fontSize: 12, lineHeight: 19, paddingTop: 3 },
  sideCard: { gap: 8, padding: 18 },
  textAction: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', minHeight: 39 },
  textActionLabel: { fontFamily: fonts.sansSemiBold, color: '#D5AA68', fontSize: 13 },
  preferences: { backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: 1, borderRadius: 11, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  preferenceIcon: { width: 39, height: 39, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  preferenceText: { flex: 1, gap: 2 },
  preferenceSound: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  preferenceHint: { fontFamily: fonts.sans, fontSize: 11, color: colors.stone },
  pressed: { opacity: 0.73 },
});
