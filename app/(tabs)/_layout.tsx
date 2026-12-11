import { DarkTheme, Link, ThemeProvider } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke } from '../../src/theme/tokens';
import { Brand } from '../../src/ui/Brand';
import { AlarmClock, Archive, BookOpen, House, Map, Settings } from '../../src/ui/icons';

const tabs = [
  { name: 'index', label: 'Rest', Icon: House },
  { name: 'journal', label: 'Journal', Icon: BookOpen },
  { name: 'realm', label: 'Realm', Icon: Map },
  { name: 'archive', label: 'Archive', Icon: Archive },
  { name: 'alarm', label: 'Alarm', Icon: AlarmClock },
  { name: 'settings', label: 'Settings', Icon: Settings },
] as const;

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.sumi, card: colors.sumi, text: colors.washi, border: colors.hairline, primary: colors.shu } };

function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  return (
    <SafeAreaView edges={['bottom']} style={styles.footer}>
      <View accessibilityRole="tablist" style={styles.nav}>
        {tabs.map(({ name, label, Icon }) => {
          const route = state.routes.find((item) => item.name === name);
          if (!route) return null;
          const { key } = route;
          const selected = state.routes[state.index]?.key === key;

          function openTab() {
            const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
            if (!selected && !event.defaultPrevented) navigateToTab(key);
          }

          return (
            <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label}
              onPress={openTab} style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}>
              <View pointerEvents="none"><Icon size={sizes.navIcon} color={selected ? colors.shuSoft : colors.stone} strokeWidth={1.5} /></View>
              <Text maxFontSizeMultiplier={compactFontScale} numberOfLines={1} style={[styles.navLabel, selected && styles.navLabelSelected]}>{label}</Text>
              <View pointerEvents="none" style={[styles.indicator, selected && styles.indicatorSelected]} />
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function TabLayout() {
  return (
    <ThemeProvider value={theme}>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Link href="/" asChild>
              <Pressable accessibilityLabel="Yume Rest" style={styles.brandLink}>
                <View pointerEvents="none"><Brand /></View>
              </Pressable>
            </Link>
          </View>
        </View>
        <Tabs backBehavior="history" tabBar={TabBar} screenOptions={{ headerShown: false, sceneStyle: styles.scene }}>
          {tabs.map(({ name, label }) => <Tabs.Screen key={name} name={name} options={{ title: label }} />)}
        </Tabs>
      </SafeAreaView>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  scene: { backgroundColor: colors.sumi },
  header: { borderBottomWidth: stroke.hairline, borderBottomColor: colors.hairline },
  headerContent: { maxWidth: 1160, width: '100%', alignSelf: 'center', paddingHorizontal: spacing.gutter, minHeight: sizes.action, flexDirection: 'row', alignItems: 'center' },
  brandLink: { minHeight: sizes.iconButton, justifyContent: 'center' },
  nav: { flexDirection: 'row', width: '100%', maxWidth: 640, height: sizes.tabBar, alignSelf: 'center', paddingHorizontal: spacing.xs },
  navButton: { flex: 1, minWidth: 0, gap: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: opacity.pressed },
  navLabel: { fontFamily: fonts.sansMedium, fontSize: 10, lineHeight: 14, color: colors.stone },
  navLabelSelected: { color: colors.washi },
  indicator: { height: spacing.xs, width: spacing.xs, borderRadius: radii.pill },
  indicatorSelected: { backgroundColor: colors.shu },
  footer: { backgroundColor: colors.frost, borderTopWidth: stroke.hairline, borderTopColor: colors.hairline },
});
