import { DarkTheme, Slot, ThemeProvider, usePathname, useRouter } from 'expo-router';
import { AlarmClock, Archive, BookOpen, House, Map, Settings } from '../../src/ui/icons';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brand } from '../../src/ui/Brand';
import { colors, fonts } from '../../src/theme/tokens';

const tabs = [
  { href: '/', label: 'Rest', Icon: House },
  { href: '/journal', label: 'Journal', Icon: BookOpen },
  { href: '/realm', label: 'Realm', Icon: Map },
  { href: '/archive', label: 'Archive', Icon: Archive },
  { href: '/alarm', label: 'Alarm', Icon: AlarmClock },
  { href: '/settings', label: 'Settings', Icon: Settings },
] as const;

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.sumi, card: colors.sumi, text: colors.washi, border: colors.hairline, primary: colors.shu } };

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const wide = width >= 840;

  const navigation = (
    <View accessibilityRole="tablist" style={wide ? styles.navWide : styles.nav}>
      {tabs.map(({ href, label, Icon }) => {
        const selected = pathname === href;
        const tint = selected ? (wide ? colors.washi : '#E58471') : colors.stone;
        return (
          <Pressable key={href} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => router.navigate(href)}
            style={({ pressed }) => [styles.navButton, wide ? styles.navWideButton : styles.navSmallButton, selected && wide && styles.navActive, pressed && styles.navPressed]}>
            <Icon size={wide ? 17 : 21} color={selected && wide ? '#E58471' : tint} strokeWidth={1.5} />
            <Text style={[styles.navLabel, wide && styles.navWideLabel, { color: tint }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <ThemeProvider value={theme}>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <View style={[styles.headerContent, !wide && styles.headerMobile]}>
            <Pressable accessibilityRole="link" accessibilityLabel="Yume Rest" onPress={() => router.navigate('/')}>
              <Brand />
            </Pressable>
            {wide && navigation}
          </View>
        </View>
        <View style={styles.root}><Slot /></View>
        {!wide && <SafeAreaView style={styles.footer} edges={['bottom']}>{navigation}</SafeAreaView>}
      </SafeAreaView>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  header: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  headerContent: { maxWidth: 1160, width: '100%', alignSelf: 'center', paddingHorizontal: 32, minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerMobile: { paddingHorizontal: 22, minHeight: 62 },
  navWide: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  nav: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 9 },
  navButton: { alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  navWideButton: { flexDirection: 'row', gap: 9, paddingHorizontal: 15, minHeight: 40 },
  navSmallButton: { flex: 1, minHeight: 61, gap: 4 },
  navActive: { backgroundColor: colors.ink },
  navPressed: { backgroundColor: colors.ink },
  navLabel: { fontFamily: fonts.sansMedium, fontSize: 10.5 },
  navWideLabel: { fontSize: 13 },
  footer: { backgroundColor: colors.charcoal, borderTopWidth: 1, borderTopColor: colors.hairline },
});
