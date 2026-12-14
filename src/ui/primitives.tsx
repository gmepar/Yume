import { Link, type Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../theme/tokens';

export function useTabScrollPadding() {
  const { bottom } = useSafeAreaInsets();
  return bottom + spacing.scrollBottom;
}

export function Page({ children, maxWidth = 1160 }: PropsWithChildren<{ maxWidth?: number }>) {
  const paddingBottom = useTabScrollPadding();
  return (
    <ScrollView style={styles.viewport} contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.scroll, { paddingBottom }]}>
      <View style={[styles.page, { maxWidth }]}>{children}</View>
    </ScrollView>
  );
}

export function PageTitle({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <View style={styles.titleBlock}>
      {eyebrow && <Text maxFontSizeMultiplier={compactFontScale} style={typography.label}>{eyebrow}</Text>}
      <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={typography.screenTitle}>{title}</Text>
      {description && <Text style={typography.body}>{description}</Text>}
    </View>
  );
}

export function Surface({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

type ActionProps = {
  label: string; icon?: LucideIcon; disabled?: boolean; primary?: boolean; ghost?: boolean; style?: StyleProp<ViewStyle>;
} & ({ onPress: () => void; href?: never } | { href: Href; onPress?: never });

export function Action({ label, onPress, href, icon: Icon, disabled, primary = false, ghost = false, style }: ActionProps) {
  const button = (
    <Pressable accessibilityRole={href ? 'link' : 'button'} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      android_ripple={{ color: colors.outline }}
      style={[styles.action, primary ? styles.actionPrimary : ghost ? styles.actionGhost : styles.actionMuted, style, disabled && styles.disabled]}>
      {Icon && <View pointerEvents="none" style={styles.actionIcon}><Icon size={sizes.navIcon} color={primary ? colors.sumi : colors.stone} strokeWidth={1.5} /></View>}
      <Text maxFontSizeMultiplier={compactFontScale} style={[styles.actionLabel, primary && styles.actionPrimaryLabel]}>{label}</Text>
    </Pressable>
  );
  return href && !disabled ? <Link href={href} asChild>{button}</Link> : button;
}

export const pageText = StyleSheet.create({
  section: typography.cardTitle,
  body: typography.body,
  label: { ...typography.body, fontFamily: fonts.sansMedium, color: colors.washi },
});

const styles = StyleSheet.create({
  viewport: { flex: 1, backgroundColor: colors.sumi },
  scroll: { width: '100%', flexGrow: 1 },
  page: { width: '100%', alignSelf: 'center', paddingHorizontal: spacing.gutter, paddingTop: spacing.section },
  titleBlock: { gap: spacing.xs, marginBottom: spacing.section },
  surface: { width: '100%', backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.card, padding: spacing.card },
  action: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: sizes.action, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: sizes.action / 2, overflow: 'hidden', borderWidth: stroke.hairline },
  actionPrimary: { backgroundColor: colors.washi, borderColor: colors.washi },
  actionIcon: { marginRight: 10 },
  actionMuted: { backgroundColor: colors.ink, borderColor: colors.outline },
  actionGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  actionLabel: { ...typography.body, flexShrink: 1, fontFamily: fonts.sansSemiBold, color: colors.washi, textAlign: 'center' },
  actionPrimaryLabel: { color: colors.sumi },
  disabled: { opacity: opacity.disabled },
});
