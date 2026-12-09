import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { DreamCover } from '../../src/components/DreamCover';
import { UkiyoCoverArt } from '../../src/components/UkiyoCoverArt';
import { entryStatusLabel, formatEntryDate, getDreamTitle, groupEntriesByMonth } from '../../src/features/journal/presentation';
import { type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { ChevronRight, Clock3, Moon, NotebookPen, Phone } from '../../src/ui/icons';
import { Action, PageTitle } from '../../src/ui/primitives';

function EntryCard({ entry, onOpen }: { entry: DreamEntry; onOpen: () => void }) {
  const title = getDreamTitle(entry);
  const date = formatEntryDate(entry);
  const checkIn = entry.status === 'check-in';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${date}${entry.demo ? ', sample entry' : ''}`}
      onPress={onOpen}
      style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
    >
      {!checkIn && <DreamCover entry={entry} style={styles.entryArtwork} />}
      <View style={styles.entryRow}>
        {checkIn && <View style={styles.entryIcon}><Moon color={colors.stone} size={21} strokeWidth={1.5} /></View>}
        <View style={styles.entryBody}>
          <View style={styles.metadata}>
            <Text style={styles.metaText}>{date}</Text>
            {entry.analysis?.map_biome && <Text style={styles.metaText}>· {entry.analysis.map_biome}</Text>}
            {entry.demo && <Text style={styles.sampleText}>· Sample</Text>}
            {entry.reflection && <Text style={styles.sampleText}>· Reflected</Text>}
          </View>
          <Text style={styles.entryTitle}>{title}</Text>
          {entry.analysis?.summary && <Text numberOfLines={2} style={styles.entryDescription}>{entry.analysis.summary}</Text>}
          {entry.status === 'check-in' && <Text style={styles.entryDescription}>No dream recalled</Text>}
          {entry.status !== 'complete' && entry.status !== 'check-in' && (
            <View style={styles.entryStatus}>
              <Clock3 color={colors.kintsugi} size={12} strokeWidth={1.5} />
              <Text style={styles.entryStatusText}>{entryStatusLabel[entry.status]}</Text>
            </View>
          )}
        </View>
        <ChevronRight color={colors.stone} size={19} strokeWidth={1.5} />
      </View>
    </Pressable>
  );
}

export default function JournalScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 690;
  const entries = useYumeStore((state) => state.entries);
  const hydrated = useYumeStore((state) => state.hydrated);
  const loadExamples = useYumeStore((state) => state.loadExamples);
  const months = useMemo(() => groupEntriesByMonth(entries).map(([title, data]) => ({ title, data })), [entries]);

  return (
    <SectionList
      style={styles.list}
      sections={months}
      keyExtractor={(entry) => entry.id}
      stickySectionHeadersEnabled={false}
      contentContainerStyle={[styles.listContent, wide && styles.listWide]}
      initialNumToRender={5}
      ListHeaderComponent={<PageTitle title="Dream journal" description="Your dreams, reflections, and morning check-ins." />}
      renderSectionHeader={({ section }) => (
        <View style={styles.monthHeader}>
          <Text accessibilityRole="header" style={styles.monthLabel}>{section.title}</Text>
          <View style={styles.hairline} />
        </View>
      )}
      renderItem={({ item }) => (
        <EntryCard entry={item} onOpen={() => router.push({ pathname: '/dream/[id]', params: { id: item.id } })} />
      )}
      ListEmptyComponent={!hydrated ? (
        <View style={styles.loading} accessibilityLabel="Loading journal" accessibilityRole="progressbar">
          <ActivityIndicator color={colors.kintsugi} />
        </View>
      ) : (
        <View style={[styles.empty, wide && styles.emptyWide]}>
          <View style={[styles.emptyIllustration, wide && styles.emptyIllustrationWide]}>
            <UkiyoCoverArt id="journal-cover" map_biome="Ocean" mood_score={8} style={styles.emptyArtwork} />
          </View>
          <View style={[styles.emptyBody, wide && styles.emptyBodyWide]}>
            <NotebookPen color={colors.kintsugi} size={23} strokeWidth={1.5} />
            <Text accessibilityRole="header" style={styles.emptyTitle}>No entries yet</Text>
            <Text style={styles.emptyDescription}>Answer a wake-up call to record a dream or check in for the morning.</Text>
            <Action
              icon={Phone}
              label="Test Incoming Call"
              primary
              onPress={() => router.push({ pathname: '/wake-call', params: { demo: '1' } })}
            />
            <Pressable
              accessibilityRole="button"
              onPress={loadExamples}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>Load sample entries</Text>
              <ChevronRight color={colors.stone} size={16} strokeWidth={1.5} />
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', backgroundColor: colors.sumi },
  listContent: { paddingHorizontal: 22, paddingTop: 28, paddingBottom: 44 },
  listWide: { paddingHorizontal: 28, paddingTop: 42 },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  empty: {
    backgroundColor: colors.charcoal,
    borderColor: colors.hairline,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  emptyWide: { flexDirection: 'row' },
  emptyIllustration: { width: '100%', height: 152, overflow: 'hidden' },
  emptyIllustrationWide: { width: '44%', height: 'auto', alignSelf: 'stretch' },
  emptyArtwork: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', aspectRatio: undefined },
  emptyBody: { padding: 22, alignItems: 'flex-start', gap: 10 },
  emptyBodyWide: { width: '56%', padding: 30 },
  emptyTitle: { color: colors.washi, fontFamily: fonts.serif, fontSize: 26, lineHeight: 34 },
  emptyDescription: { color: colors.stone, fontFamily: fonts.sans, fontSize: 14, lineHeight: 23, marginBottom: 8 },
  secondary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 2 },
  secondaryText: { color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 13, flexShrink: 1 },
  pressed: { opacity: 0.76 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 3, marginBottom: 14 },
  monthLabel: { color: colors.stone, fontFamily: fonts.sansSemiBold, letterSpacing: 1.3, fontSize: 11, textTransform: 'uppercase' },
  hairline: { flex: 1, height: 1, backgroundColor: colors.hairline },
  entry: { borderColor: colors.hairline, borderWidth: 1, borderRadius: 11, backgroundColor: colors.charcoal, overflow: 'hidden', marginBottom: 12 },
  entryArtwork: { width: '100%', height: 150 },
  entryIcon: { alignItems: 'center', justifyContent: 'center', width: 44, height: 44, backgroundColor: colors.ink, borderRadius: 9 },
  entryRow: { minHeight: 92, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 14 },
  entryBody: { flex: 1, gap: 4 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaText: { color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 11 },
  sampleText: { color: colors.kintsugi, fontFamily: fonts.sansMedium, fontSize: 11 },
  entryTitle: { color: colors.washi, fontFamily: fonts.serif, fontSize: 21, lineHeight: 29 },
  entryDescription: { color: colors.stone, fontFamily: fonts.sans, fontSize: 12, lineHeight: 19 },
  entryStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entryStatusText: { color: colors.kintsugi, fontFamily: fonts.sansMedium, fontSize: 11 },
});
