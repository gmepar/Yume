import { DarkTheme, Link, ThemeProvider } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, compactFontScale, fonts, radii, sizes, spacing, stroke } from '../../src/theme/tokens';
import { Brand } from '../../src/ui/Brand';
import { Archive, BookOpen, House, Map, Settings } from '../../src/ui/icons';

const tabs = [
  { name: 'index', label: 'Rest', Icon: House },
  { name: 'journal', label: 'Journal', Icon: BookOpen },
  { name: 'realm', label: 'Realm', Icon: Map },
  { name: 'archive', label: 'Archive', Icon: Archive },
] as const;

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.sumi, card: colors.sumi, text: colors.washi, border: colors.hairline, primary: colors.shu } };

// Expo Router invokes this as a render callback, so use the supplied insets directly.
function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
      <View accessibilityRole="tablist" style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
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
              onPress={openTab} style={styles.navButton} android_ripple={{ color: colors.outline }}>
              <View pointerEvents="none"><Icon size={sizes.navIcon} color={selected ? colors.shuSoft : colors.stone} strokeWidth={1.5} /></View>
              <Text maxFontSizeMultiplier={compactFontScale} numberOfLines={1} style={[styles.navLabel, selected && styles.navLabelSelected]}>{label}</Text>
              <View pointerEvents="none" style={[styles.indicator, selected && styles.indicatorSelected]} />
            </Pressable>
          );
        })}
      </View>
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
            <Link href="/settings" asChild>
              <Pressable accessibilityLabel="Settings" accessibilityRole="button" style={styles.settings}>
                <Settings size={sizes.navIcon} color={colors.stone} strokeWidth={1.6} />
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
  headerContent: { maxWidth: 1160, width: '100%', alignSelf: 'center', paddingHorizontal: spacing.gutter, justifyContent: 'space-between', minHeight: sizes.action, flexDirection: 'row', alignItems: 'center' },
  brandLink: { minHeight: sizes.iconButton, justifyContent: 'center' },
  settings: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  nav: {
    width: '100%', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.navigation,
    borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 10,
  },
  navButton: { flex: 1, minWidth: 0, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  navLabel: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18, marginVertical: spacing.xs, color: colors.stone },
  navLabelSelected: { color: colors.washi },
  indicator: { height: spacing.xs, width: spacing.xs, borderRadius: radii.pill },
  indicatorSelected: { backgroundColor: colors.shu },
});
