import { useRouter } from 'expo-router';
import Crosshair from 'lucide-react-native/icons/crosshair';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DreamBiome } from '../../src/features/analysis';
import { arrangeRealm } from '../../src/features/realm/layout';
import { RealmCanvas } from '../../src/features/realm/RealmCanvas';
import { RealmPreview } from '../../src/features/realm/RealmPreview';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { Action } from '../../src/ui/primitives';

type Filter = DreamBiome | 'All';

export default function RealmScreen() {
  const router = useRouter();
  const entries = useYumeStore((state) => state.entries);
  const loadExamples = useYumeStore((state) => state.loadExamples);
  const [filter, setFilter] = useState<Filter>('All');
  const [resetSignal, setResetSignal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const groups = useMemo(() => arrangeRealm(entries), [entries]);
  const regionsVisited = groups.filter(({ pins }) => pins.length > 0).length;
  const dreamCount = groups.reduce((total, { pins }) => total + pins.length, 0);
  const filters = [
    { label: 'All', count: dreamCount },
    ...groups.map(({ region, pins }) => ({ label: region.biome, count: pins.length })),
  ] as const;
  const selectedEntry = entries.find((entry) => entry.id === selectedId);
  const visibleDreams = filters.find(({ label }) => label === filter)?.count ?? 0;
  const caption = visibleDreams > 0
    ? 'Drag to explore · Pinch to zoom'
    : filter === 'All' ? 'Your first dream will leave a seal here.' : `No dreams in ${filter} yet.`;

  const closePreview = useCallback(() => setSelectedId(null), []);

  function centerScroll() {
    setFilter('All');
    setResetSignal((value) => value + 1);
  }

  function openDream(id: string) {
    closePreview();
    router.push({ pathname: '/dream/[id]', params: { id } });
  }

  return (
    <View style={styles.page}>
      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.kicker}>Emakimono scroll</Text>
          <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.title}>Realm</Text>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.summary}>{dreamCount} {dreamCount === 1 ? 'dream' : 'dreams'} · {regionsVisited} {regionsVisited === 1 ? 'region' : 'regions'} explored</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Center Scroll" accessibilityHint="Shows all regions and fits the map to the screen."
          onPress={centerScroll} style={({ pressed }) => [styles.reset, pressed && styles.pressed]}>
          <Crosshair color={colors.stone} size={16} strokeWidth={1.5} />
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.resetLabel}>Center Scroll</Text>
        </Pressable>
      </View>

      <RealmCanvas groups={groups} filter={filter} resetSignal={resetSignal} caption={caption} onSelect={setSelectedId}
        filterBar={(
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterList} accessibilityLabel="Filter Realm by biome">
            {filters.map(({ label, count }) => {
              const selected = filter === label;
              return (
                <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }}
                  accessibilityLabel={`${label}, ${count} ${count === 1 ? 'dream' : 'dreams'}`}
                  onPress={() => setFilter(label)} style={({ pressed }) => [styles.filter, selected && styles.filterSelected, pressed && styles.pressed]}>
                  <Text maxFontSizeMultiplier={compactFontScale} style={[styles.filterLabel, selected && styles.filterLabelSelected]}>{label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      />

      {dreamCount === 0 && <Action label="Load sample dreams" onPress={loadExamples} style={styles.samples} />}

      {selectedEntry && <RealmPreview entry={selectedEntry} onClose={closePreview} onOpen={openDream} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center', paddingHorizontal: spacing.gutter, paddingTop: spacing.section, paddingBottom: spacing.md, backgroundColor: colors.sumi },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.cardGap, marginBottom: spacing.section },
  headingCopy: { flexShrink: 1, gap: spacing.xs },
  kicker: typography.label,
  title: typography.screenTitle,
  summary: typography.meta,
  reset: { minHeight: sizes.iconButton, maxWidth: '46%', paddingHorizontal: spacing.cardGap, gap: spacing.sm, flexDirection: 'row', borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.hairline, backgroundColor: colors.charcoal, alignItems: 'center', justifyContent: 'center' },
  resetLabel: { ...typography.meta, color: colors.washi, flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  filterList: { gap: spacing.sm, alignItems: 'center', paddingHorizontal: spacing.cardGap },
  filter: { height: sizes.iconButton, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.hairline, backgroundColor: colors.frost },
  filterSelected: { backgroundColor: colors.ink },
  filterLabel: { ...typography.meta, fontFamily: fonts.sansSemiBold },
  filterLabelSelected: { color: colors.washi },
  samples: { marginTop: spacing.cardGap },
});
