import type { LucideIcon } from 'lucide-react-native';
import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { colors, fonts } from '../theme/tokens';

export function Page({ children, maxWidth = 1160 }: PropsWithChildren<{ maxWidth?: number }>) {
  const { width } = useWindowDimensions();
  const wide = width >= 840;
  return (
    <ScrollView className="flex-1 bg-sumi" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
      <View style={[styles.page, { maxWidth, paddingHorizontal: wide ? 32 : 22, paddingTop: wide ? 48 : 29 }]}>{children}</View>
    </ScrollView>
  );
}

export function PageTitle({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.titleBlock}>
      {eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
      <Text accessibilityRole="header" style={[styles.title, width >= 840 ? styles.titleLarge : styles.titleSmall]}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
    </View>
  );
}

export function Surface({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function Action({ label, onPress, icon: Icon, disabled, primary = false, style }: {
  label: string; onPress: () => void; icon?: LucideIcon; disabled?: boolean; primary?: boolean; style?: ViewStyle;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, primary ? styles.actionPrimary : styles.actionMuted, disabled && styles.disabled, pressed && styles.pressed, style]}>
      {Icon && <Icon size={19} color={primary ? '#FFF4E7' : colors.stone} strokeWidth={1.5} />}
      <Text style={[styles.actionLabel, primary && styles.actionPrimaryLabel]}>{label}</Text>
    </Pressable>
  );
}

export const pageText = StyleSheet.create({
  section: { fontFamily: fonts.serifBold, fontSize: 25, lineHeight: 33, color: colors.washi },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 22, color: colors.stone },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 20, color: colors.washi },
});

const styles = StyleSheet.create({
  scroll: { flexGrow: 1 },
  page: { width: '100%', alignSelf: 'center', paddingBottom: 48 },
  titleBlock: { gap: 7, marginBottom: 29 },
  eyebrow: { fontFamily: fonts.sansSemiBold, color: colors.kintsugi, fontSize: 10.5, lineHeight: 17, letterSpacing: 1.7, textTransform: 'uppercase' },
  title: { fontFamily: fonts.serif, color: colors.washi, letterSpacing: -1.2 },
  titleLarge: { fontSize: 59, lineHeight: 72 },
  titleSmall: { fontSize: 43, lineHeight: 58 },
  description: { fontFamily: fonts.sans, color: colors.stone, fontSize: 14, lineHeight: 22 },
  surface: { backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: 1, borderRadius: 12, padding: 20 },
  action: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 17, borderRadius: 9, borderWidth: 1 },
  actionPrimary: { backgroundColor: colors.shu, borderColor: '#D36B57' },
  actionMuted: { backgroundColor: colors.ink, borderColor: '#39342D' },
  actionLabel: { fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 18, color: colors.washi, textAlign: 'center' },
  actionPrimaryLabel: { color: '#FFF4E7' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.78 },
});
