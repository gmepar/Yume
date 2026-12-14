import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useYumeStore } from '../../store/useYumeStore';
import { colors, compactFontScale, radii, spacing, typography } from '../../theme/tokens';
import { Surface } from '../../ui/primitives';
import { journalInsights } from './insights';

const swatches = { Difficult: colors.shuSoft, Mixed: colors.stone, Peaceful: colors.koke };

export function PatternsCard() {
  const entries = useYumeStore((s) => s.entries);
  const [today, setToday] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    setToday(new Date());
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') setToday(new Date()); });
    return () => listener.remove();
  }, []));
  const { streak, total, lucid, recurring, moods } = useMemo(() => journalInsights(entries, today), [entries, today]);
  const metrics = [['Day streak', streak], ['Dreams', total], ['Lucid', lucid]] as const;
  const bands = Object.keys(moods) as Array<keyof typeof moods>;

  return (
    <Surface style={styles.panel}>
      <Text accessibilityRole="header" style={typography.cardTitle}>Patterns &amp; Insights</Text>
      <View style={styles.row}>
        {metrics.map(([label, value]) => (
          <View key={label} style={styles.metric}>
            <Text maxFontSizeMultiplier={compactFontScale} style={[styles.value, label === 'Day streak' && styles.gold]}>{value}</Text>
            <Text maxFontSizeMultiplier={compactFontScale} style={typography.meta}>{label}</Text>
          </View>
        ))}
      </View>
      {bands.some((key) => moods[key] > 0) && (
        <View>
          <Text style={typography.label}>Dream moods</Text>
          <View style={styles.bar} accessible={false}>
            {bands.map((key) => moods[key] > 0 && <View key={key} style={{ flex: moods[key], backgroundColor: swatches[key] }} />)}
          </View>
          <View style={styles.row}>
            {bands.map((key) => (
              <Text key={key} maxFontSizeMultiplier={compactFontScale} style={typography.meta}>{key} {moods[key]}</Text>
            ))}
          </View>
        </View>
      )}
      <View>
        <Text style={typography.label}>Recurring symbols</Text>
        <Text style={styles.symbols}>{recurring.length
          ? recurring.map(([name, n]) => name + ' ×' + n).join('   ·   ')
          : 'Symbols appear here after you record them in two dreams.'}</Text>
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  panel: { marginBottom: spacing.md, gap: spacing.md },
  row: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  metric: { flex: 1, alignItems: 'center' },
  value: { ...typography.screenTitle, ...typography.tabular },
  gold: { color: colors.kintsugi },
  bar: { width: '100%', height: 6, flexDirection: 'row', marginVertical: spacing.sm, borderRadius: radii.pill, overflow: 'hidden' },
  symbols: { ...typography.body, color: colors.washi, marginTop: spacing.xs },
});
