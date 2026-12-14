import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, compactFontScale, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { ChevronRight, CircleAlert } from '../../ui/icons';
import { getAndroidWakeAlarmAccess, openAndroidWakeAlarmSettings } from './schedule';

type Props = { enabled: boolean; showLockScreen?: boolean; onOpen?: () => void };

export function AlarmAccessBanner({ enabled, showLockScreen, onOpen }: Props) {
  const [access, setAccess] = useState<ReturnType<typeof getAndroidWakeAlarmAccess>>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') return;
    const refresh = () => setAccess(getAndroidWakeAlarmAccess());
    const initial = setTimeout(refresh, 0);
    let subscription: ReturnType<typeof AppState.addEventListener> | undefined;
    try {
      subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refresh();
      });
    } catch {
      // The initial access check can still run without app-state events.
    }
    return () => {
      clearTimeout(initial);
      subscription?.remove();
    };
  }, [enabled]);

  const exact = access?.exact === false;
  if (!enabled || !access || (!exact && !(showLockScreen && !access.fullScreen))) return null;

  async function open() {
    onOpen?.();
    setError(!await openAndroidWakeAlarmSettings(exact ? 'exact' : 'fullScreen'));
  }

  return (
    <Pressable accessibilityRole="link" onPress={() => void open()} style={styles.banner} android_ripple={{ color: colors.hairline }}>
      <View pointerEvents="none"><CircleAlert size={sizes.navIcon} color={colors.kintsugi} strokeWidth={1.5} /></View>
      <View style={styles.copy}>
        <Text style={styles.label} maxFontSizeMultiplier={compactFontScale}>
          {exact ? 'Allow exact alarms' : 'Allow full-screen alerts'}
        </Text>
        <Text style={typography.meta}>
          {exact ? 'Android may delay your call. Allow Alarms & reminders for on-time wake-ups.' : 'See your incoming call on the lock screen.'}
        </Text>
        {error && <Text accessibilityRole="alert" style={styles.error}>Open Yume in Android settings to review access.</Text>}
      </View>
      <View pointerEvents="none"><ChevronRight size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center',
    padding: spacing.md, marginTop: spacing.md, backgroundColor: colors.charcoal,
    borderWidth: stroke.hairline, borderColor: colors.hairline, borderRadius: radii.card,
  },
  copy: { flex: 1, minWidth: 0, marginHorizontal: spacing.cardGap },
  label: { ...typography.body, color: colors.washi, marginBottom: spacing.xs },
  error: { ...typography.meta, color: colors.shuSoft },
});
