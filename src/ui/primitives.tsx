import type { LucideIcon } from 'lucide-react-native';
import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../theme/tokens';

export function Page({ children, maxWidth = 1160 }: PropsWithChildren<{ maxWidth?: number }>) {
  const { bottom } = useSafeAreaInsets();
  return (
    <ScrollView style={styles.viewport} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingBottom: bottom + spacing.scrollBottom }]}>
      <View style={[styles.page, { maxWidth }]}>{children}</View>
    </ScrollView>
  );
}

export function PageTitle({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <View style={styles.titleBlock}>
      {eyebrow && <Text style={typography.label}>{eyebrow}</Text>}
      <Text accessibilityRole="header" style={typography.screenTitle}>{title}</Text>
      {description && <Text style={typography.body}>{description}</Text>}
    </View>
  );
}

export function Surface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

export function Action({ label, onPress, icon: Icon, disabled, primary = false, ghost = false, style }: {
  label: string; onPress: () => void; icon?: LucideIcon; disabled?: boolean; primary?: boolean; ghost?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.action, primary ? styles.actionPrimary : ghost ? styles.actionGhost : styles.actionMuted, style, disabled && styles.disabled, pressed && styles.pressed]}>
      {Icon && <Icon size={sizes.navIcon} color={primary ? colors.sumi : colors.stone} strokeWidth={1.5} />}
      <Text style={[styles.actionLabel, primary && styles.actionPrimaryLabel]}>{label}</Text>
    </Pressable>
  );
}

export const pageText = StyleSheet.create({
  section: typography.cardTitle,
  body: typography.body,
  label: { ...typography.body, fontFamily: fonts.sansMedium, color: colors.washi },
});

const styles = StyleSheet.create({
  viewport: { flex: 1, backgroundColor: colors.sumi },
  scroll: { flexGrow: 1 },
  page: { width: '100%', alignSelf: 'center', paddingHorizontal: spacing.gutter, paddingTop: spacing.section },
  titleBlock: { gap: spacing.xs, marginBottom: spacing.section },
  surface: { backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.card, padding: spacing.gutter },
  action: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm, minHeight: sizes.action, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radii.pill, borderWidth: stroke.hairline },
  actionPrimary: { backgroundColor: colors.washi, borderColor: colors.washi },
  actionMuted: { backgroundColor: colors.ink, borderColor: colors.hairline },
  actionGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  actionLabel: { ...typography.body, flexShrink: 1, fontFamily: fonts.sansSemiBold, color: colors.washi, textAlign: 'center' },
  actionPrimaryLabel: { color: colors.sumi },
  disabled: { opacity: opacity.disabled },
  pressed: { opacity: opacity.pressed },
});
