import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';

const weekdays = [
  { index: 1, name: 'Monday', label: 'Mo' },
  { index: 2, name: 'Tuesday', label: 'Tu' },
  { index: 3, name: 'Wednesday', label: 'We' },
  { index: 4, name: 'Thursday', label: 'Th' },
  { index: 5, name: 'Friday', label: 'Fr' },
  { index: 6, name: 'Saturday', label: 'Sa' },
  { index: 0, name: 'Sunday', label: 'Su' },
];

export function WeekdayPills({ value, disabled, onChange }: {
  value: readonly number[];
  disabled?: boolean;
  onChange: (weekdays: number[]) => void;
}) {
  return (
    <View style={styles.week}>
      {weekdays.map(({ index, name, label }) => {
        const checked = value.includes(index);
        return (
          <Pressable
            key={name}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(checked ? value.filter((day) => day !== index) : [...value, index])}
            style={({ pressed }) => [styles.day, pressed && styles.pressed]}
          >
            <View pointerEvents="none" style={[styles.pill, checked && styles.selected]}>
              <Text maxFontSizeMultiplier={compactFontScale} style={[styles.label, checked && styles.selectedLabel]}>{label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', marginHorizontal: -spacing.xs / 2 },
  day: { flex: 1, minWidth: 0, minHeight: sizes.iconButton, paddingHorizontal: spacing.xs / 2, justifyContent: 'center' },
  pill: { minHeight: spacing.xl, borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.hairline, justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: colors.ink },
  label: { ...typography.meta, fontFamily: fonts.sansMedium, color: colors.stone },
  selectedLabel: { color: colors.washi },
  pressed: { opacity: opacity.pressed },
});
