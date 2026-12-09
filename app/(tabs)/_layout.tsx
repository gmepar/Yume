import { DarkTheme, Slot, ThemeProvider, usePathname, useRouter } from 'expo-router';
import { AlarmClock, Archive, BookOpen, House, Map, Settings } from '../../src/ui/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Brand } from '../../src/ui/Brand';
import { colors, fonts, opacity, radii, sizes, spacing, stroke } from '../../src/theme/tokens';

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
  return (
    <ThemeProvider value={theme}>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Pressable accessibilityRole="link" accessibilityLabel="Yume Rest" style={styles.brandLink} onPress={() => router.navigate('/')}>
              <Brand />
            </Pressable>
          </View>
        </View>
        <View style={styles.root}><Slot /></View>
        <SafeAreaView style={styles.footer} edges={['bottom']}>
          <View accessibilityRole="tablist" style={styles.nav}>
            {tabs.map(({ href, label, Icon }) => {
              const selected = pathname === href;
              return (
                <Pressable key={href} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => router.navigate(href)}
                  style={({ pressed }) => [styles.navButton, pressed && styles.navPressed]}>
                  <Icon size={sizes.navIcon} color={selected ? colors.shuSoft : colors.stone} strokeWidth={1.5} />
                  <Text maxFontSizeMultiplier={1.25} style={[styles.navLabel, selected && styles.navLabelSelected]}>{label}</Text>
                  <View style={[styles.indicator, selected && styles.indicatorSelected]} />
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaView>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  header: { borderBottomWidth: stroke.hairline, borderBottomColor: colors.hairline },
  headerContent: { maxWidth: 1160, width: '100%', alignSelf: 'center', paddingHorizontal: spacing.gutter, minHeight: sizes.action, flexDirection: 'row', alignItems: 'center' },
  brandLink: { minHeight: sizes.iconButton, justifyContent: 'center' },
  nav: { flexDirection: 'row', width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: spacing.xs, paddingTop: spacing.xs },
  navButton: { flex: 1, minHeight: sizes.action, gap: spacing.xs, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xs },
  navPressed: { opacity: opacity.pressed },
  navLabel: { fontFamily: fonts.sansMedium, fontSize: 10, lineHeight: 14, color: colors.stone },
  navLabelSelected: { color: colors.washi },
  indicator: { height: spacing.xs, width: spacing.xs, borderRadius: radii.pill },
  indicatorSelected: { backgroundColor: colors.shu },
  footer: { backgroundColor: colors.frost, borderTopWidth: stroke.hairline, borderTopColor: colors.hairline },
});
