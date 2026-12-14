import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, compactFontScale, fonts, spacing, stroke, typography } from '../../theme/tokens';

const weekdays = [
  { index: 1, name: 'Monday', label: 'M' },
  { index: 2, name: 'Tuesday', label: 'T' },
  { index: 3, name: 'Wednesday', label: 'W' },
  { index: 4, name: 'Thursday', label: 'T' },
  { index: 5, name: 'Friday', label: 'F' },
  { index: 6, name: 'Saturday', label: 'S' },
  { index: 0, name: 'Sunday', label: 'S' },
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
            style={[styles.day, checked && styles.selected]}
            android_ripple={{ color: colors.outline, radius: 19 }}
          >
            <Text maxFontSizeMultiplier={compactFontScale} style={[styles.label, checked && styles.selectedLabel]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md },
  day: { width: 38, height: 38, flexShrink: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
    borderWidth: stroke.hairline, borderColor: colors.hairline, overflow: 'hidden' },
  selected: { backgroundColor: colors.washi, borderColor: colors.washi },
  label: { ...typography.meta, fontFamily: fonts.sansSemiBold, color: colors.stone },
  selectedLabel: { color: colors.sumi },
});
