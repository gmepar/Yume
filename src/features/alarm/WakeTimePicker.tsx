import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, compactFontScale, radii, sizes, spacing, typography } from '../../theme/tokens';
import { ChevronDown, ChevronUp } from '../../ui/icons';

const pad = (value: number) => String(value).padStart(2, '0');
type ClockFields = { hour: string; minute: string };

export function formatWakeTime({ hour, minute }: { hour: number; minute: number }): ClockFields {
  return { hour: pad(hour), minute: pad(minute) };
}

export function parseWakeTime({ hour, minute }: ClockFields) {
  if (!/^\d{1,2}$/.test(hour) || !/^\d{1,2}$/.test(minute) || Number(hour) > 23 || Number(minute) > 59) return null;
  return { hour: Number(hour), minute: Number(minute) };
}

function TimeField({ label, max, value, onChange, disabled }: {
  label: string; max: number; value: string; onChange: (value: string) => void; disabled?: boolean;
}) {
  const step = (delta: number) => onChange(pad((Number(value) + delta + max + 1) % (max + 1)));
  return (
    <View style={styles.field}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label.toLowerCase()}`} disabled={disabled}
        onPress={() => step(1)} style={styles.step} android_ripple={{ color: colors.hairline }}>
        <ChevronUp size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <TextInput accessibilityLabel={label} keyboardType="number-pad" selectTextOnFocus maxLength={2}
        maxFontSizeMultiplier={compactFontScale} value={value} editable={!disabled}
        onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
        onBlur={() => { if (value.length === 1) onChange(pad(Number(value))); }}
        style={styles.time} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label.toLowerCase()}`} disabled={disabled}
        onPress={() => step(-1)} style={styles.step} android_ripple={{ color: colors.hairline }}>
        <ChevronDown size={sizes.navIcon} color={colors.stone} strokeWidth={1.5} />
      </Pressable>
      <Text maxFontSizeMultiplier={compactFontScale} style={typography.label}>{label}</Text>
    </View>
  );
}

export function WakeTimePicker({ value, onChange, disabled }: {
  value: ClockFields; onChange: (time: ClockFields) => void; disabled?: boolean;
}) {
  return (
    <View style={styles.clock}>
      <TimeField label="Hours" max={23} value={value.hour} onChange={(hour) => onChange({ ...value, hour })} disabled={disabled} />
      <Text accessibilityElementsHidden importantForAccessibility="no" maxFontSizeMultiplier={compactFontScale} style={styles.colon}>:</Text>
      <TimeField label="Minutes" max={59} value={value.minute} onChange={(minute) => onChange({ ...value, minute })} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  clock: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: spacing.sm },
  field: { width: 104, maxWidth: '35%', alignItems: 'center' },
  step: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, width: sizes.iconButton, height: sizes.iconButton },
  colon: { ...typography.display, color: colors.stone, marginBottom: spacing.md, marginHorizontal: spacing.sm },
  time: { ...typography.display, ...typography.tabular, width: '100%', padding: 0, textAlign: 'center', includeFontPadding: false },
});
