import { useRouter } from 'expo-router';
import Crosshair from 'lucide-react-native/icons/crosshair';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DreamBiome } from '../../src/features/analysis';
import { arrangeRealm } from '../../src/features/realm/layout';
import { RealmCanvas } from '../../src/features/realm/RealmCanvas';
import { RealmPreview } from '../../src/features/realm/RealmPreview';
import { useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';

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
    { label: 'All', count: dreamCount, tint: colors.kintsugi },
    ...groups.map(({ region, pins }) => ({ label: region.biome, count: pins.length, tint: region.ink })),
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
          <Text style={styles.kicker}>Emakimono scroll</Text>
          <Text accessibilityRole="header" style={styles.title}>Realm</Text>
          <Text style={styles.summary}>{dreamCount} {dreamCount === 1 ? 'dream' : 'dreams'} · {regionsVisited} {regionsVisited === 1 ? 'region' : 'regions'} explored</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityHint="Shows all regions and fits the map to the screen."
          onPress={centerScroll} style={({ pressed }) => [styles.reset, pressed && styles.resetPressed]}>
          <Crosshair color={colors.kintsugi} size={16} strokeWidth={1.5} />
          <Text style={styles.resetLabel}>Center Scroll</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters}
        contentContainerStyle={styles.filterList} accessibilityLabel="Filter Realm by biome">
        {filters.map(({ label, count, tint }) => {
          const selected = filter === label;
          return (
            <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }}
              accessibilityLabel={`${label}, ${count} ${count === 1 ? 'dream' : 'dreams'}`}
              onPress={() => setFilter(label)} style={({ pressed }) => [styles.filter, selected && styles.filterSelected, pressed && styles.filterPressed]}>
              <View style={[styles.filterDot, { backgroundColor: tint }, !selected && count === 0 && styles.filterDotMuted]} />
              <Text style={[styles.filterLabel, selected && styles.filterLabelSelected]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <RealmCanvas groups={groups} filter={filter} resetSignal={resetSignal} caption={caption} onSelect={setSelectedId} />

      {dreamCount === 0 && (
        <Pressable accessibilityRole="button" onPress={loadExamples} style={({ pressed }) => [styles.samples, pressed && styles.filterPressed]}>
          <Text style={styles.samplesLabel}>Load sample dreams</Text>
        </Pressable>
      )}

      {selectedEntry && <RealmPreview entry={selectedEntry} onClose={closePreview} onOpen={openDream} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 17, paddingBottom: 12, backgroundColor: colors.sumi },
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingHorizontal: 3, paddingBottom: 12 },
  headingCopy: { flexShrink: 1 },
  kicker: { color: colors.kintsugi, fontFamily: fonts.sansSemiBold, fontSize: 10, lineHeight: 15, letterSpacing: 1.65, textTransform: 'uppercase' },
  title: { color: colors.washi, fontFamily: fonts.serif, fontSize: 43, lineHeight: 52, letterSpacing: -1.1 },
  summary: { color: colors.stone, fontFamily: fonts.sans, fontSize: 12, lineHeight: 18 },
  reset: { minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: '#4A3D2E', backgroundColor: '#211D18', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  resetPressed: { backgroundColor: '#31271D' },
  resetLabel: { color: colors.washi, fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 16 },
  filters: { flexGrow: 0, flexShrink: 0, marginBottom: 10 },
  filterList: { gap: 7, alignItems: 'center' },
  filter: { gap: 6, minHeight: 42, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.hairline, backgroundColor: colors.charcoal },
  filterSelected: { backgroundColor: '#30271C', borderColor: '#725738' },
  filterPressed: { opacity: 0.72 },
  filterDot: { width: 5, height: 5, borderRadius: 3 },
  filterDotMuted: { opacity: 0.5 },
  filterLabel: { fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 15, color: colors.stone },
  filterLabelSelected: { color: colors.washi },
  samples: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  samplesLabel: { color: '#E2AC73', fontFamily: fonts.sansSemiBold, fontSize: 12 },
});
