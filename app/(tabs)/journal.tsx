import { Link, useRouter } from 'expo-router';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { DreamCover } from '../../src/components/DreamCover';
import { UkiyoCoverArt } from '../../src/components/UkiyoCoverArt';
import { DreamEditor } from '../../src/features/journal/DreamEditor';
import { filterEntries, journalFilters, type JournalFilter } from '../../src/features/journal/entries';
import { entryStatusLabel, formatEntryDate, getDreamTitle, groupEntriesByMonth } from '../../src/features/journal/presentation';
import { type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, compactFontScale, fonts, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { ChevronRight, Moon, Phone, X } from '../../src/ui/icons';
import { Action, useTabScrollPadding } from '../../src/ui/primitives';

function EntryCard({ entry }: { entry: DreamEntry }) {
  const title = getDreamTitle(entry);
  const date = formatEntryDate(entry);
  const checkIn = entry.status === 'check-in';
  const metadataNote = entry.analysis?.map_biome ?? (entry.status === 'complete' || checkIn ? null : entryStatusLabel[entry.status]);
  const excerpt = checkIn ? 'No dream recalled' : entry.analysis?.summary ?? entry.transcript;

  return (
    <Link href={{ pathname: '/dream/[id]', params: { id: entry.id } }} push asChild>
      <Pressable
        accessibilityLabel={[title, date, metadataNote, checkIn && excerpt, entry.demo && 'Sample entry', entry.favorite && 'Favorite', entry.lucid && 'Lucid dream'].filter(Boolean).join(', ')}
        style={styles.entry} android_ripple={{ color: colors.hairline }}
      >
        {!checkIn && <DreamCover entry={entry} scrim style={styles.entryArtwork} />}
        <View style={styles.entryRow}>
          {checkIn && <View pointerEvents="none" style={styles.entryIcon}><Moon color={colors.stone} size={sizes.navIcon} strokeWidth={1.5} /></View>}
          <View style={styles.entryBody}>
            <View style={styles.metadata}>
              <Text maxFontSizeMultiplier={compactFontScale} style={styles.metaText}>{date}</Text>
              {metadataNote && <Text maxFontSizeMultiplier={compactFontScale} style={styles.metaText}>· {metadataNote}</Text>}
              {entry.lucid && <Text maxFontSizeMultiplier={compactFontScale} style={styles.lucid}>· Lucid</Text>}
              {entry.favorite && <Bookmark size={14} color={colors.kintsugi} fill={colors.kintsugi} />}
            </View>
            <Text maxFontSizeMultiplier={compactFontScale} numberOfLines={2} style={styles.entryTitle}>{title}</Text>
            {excerpt ? <Text numberOfLines={2} style={styles.entryDescription}>{excerpt}</Text> : null}
          </View>
          <View pointerEvents="none"><ChevronRight color={colors.muted} size={sizes.navIcon} strokeWidth={1.5} /></View>
        </View>
      </Pressable>
    </Link>
  );
}

export default function JournalScreen() {
  const router = useRouter();
  const paddingBottom = useTabScrollPadding();
  const entries = useYumeStore((state) => state.entries);
  const hydrated = useYumeStore((state) => state.hydrated);
  const loadExamples = useYumeStore((state) => state.loadExamples);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<JournalFilter>('All');
  const months = useMemo(() => groupEntriesByMonth(filterEntries(entries, query, filter))
    .map(([title, data]) => ({ title, data })), [entries, query, filter]);

  function resetSearch() {
    setQuery('');
    setFilter('All');
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={typography.screenTitle}>Dream journal</Text>
        <Pressable accessibilityRole="button" disabled={!hydrated} accessibilityLabel="New Dream"
          onPress={() => { Keyboard.dismiss(); setCreating(true); }} style={styles.create} android_ripple={{ color: colors.hairline }}>
          <Plus color={colors.sumi} size={16} />
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.createLabel}>New Dream</Text>
        </Pressable>
      </View>
      {entries.length > 0 && (
        <>
          <View style={styles.search}>
            <Search size={18} color={colors.stone} />
            <TextInput accessibilityLabel="Search titles, narratives, symbols and reflections" maxFontSizeMultiplier={compactFontScale}
              placeholder="Search dreams and notes" placeholderTextColor={colors.stone} selectionColor={colors.shuSoft}
              style={styles.input} value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} />
            {!!query && (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.clear}>
                <X color={colors.stone} size={18} />
              </Pressable>
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.filters}>
            {journalFilters.map((label) => (
              <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: filter === label }}
                onPress={() => setFilter(label)} style={[styles.pill, filter === label && styles.selected]}>
                <Text maxFontSizeMultiplier={compactFontScale} style={[typography.meta, filter === label && styles.selectedLabel]}>{label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );

  return (
    <>
      {creating && <DreamEditor onClose={() => setCreating(false)} onSaved={(id) => {
        setCreating(false);
        resetSearch();
        router.push({ pathname: '/dream/[id]', params: { id } });
      }} />}
      <SectionList
        style={styles.list}
        sections={months}
        keyExtractor={(entry) => entry.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.listContent, { paddingBottom }]}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={false}
        initialNumToRender={5}
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) => (
          <View style={styles.monthHeader}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.monthLabel}>{section.title}</Text>
            <View pointerEvents="none" style={styles.hairline} />
          </View>
        )}
        renderItem={({ item }) => <EntryCard entry={item} />}
        ListEmptyComponent={!hydrated ? (
          <View style={styles.loading} accessibilityLabel="Loading journal" accessibilityRole="progressbar">
            <ActivityIndicator color={colors.stone} />
          </View>
        ) : entries.length > 0 ? (
          <View style={styles.emptyBody}>
            <Text accessibilityLiveRegion="polite" style={styles.emptyTitle}>No matching dreams</Text>
            <Action label="Clear search and filters" onPress={resetSearch} />
          </View>
        ) : (
          <View style={styles.empty}>
            <View style={styles.emptyIllustration}>
              <UkiyoCoverArt id="journal-cover" map_biome="Ocean" mood_score={8} style={styles.emptyArtwork} />
            </View>
            <View style={styles.emptyBody}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.emptyTitle}>No entries yet</Text>
              <Text style={styles.emptyDescription}>Start with New Dream or answer a morning call when you wake up.</Text>
              <Action icon={Phone} label="Preview Morning Call" primary href={{ pathname: '/wake-call', params: { demo: '1' } }} />
              <Pressable
                accessibilityRole="button"
                onPress={loadExamples}
                style={styles.secondary} android_ripple={{ color: colors.hairline }}
              >
                <Text maxFontSizeMultiplier={compactFontScale} style={styles.secondaryText}>Load sample entries</Text>
                <ChevronRight color={colors.stone} size={16} strokeWidth={1.5} />
              </Pressable>
            </View>
          </View>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', backgroundColor: colors.sumi },
  listContent: { paddingHorizontal: spacing.gutter, paddingTop: spacing.section },
  header: { width: '100%', gap: spacing.md, marginBottom: spacing.section },
  heading: { width: '100%', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.cardGap, minHeight: sizes.iconButton, backgroundColor: colors.washi, borderRadius: radii.pill, overflow: 'hidden' },
  createLabel: { ...typography.meta, fontFamily: fonts.sansSemiBold, color: colors.sumi, marginLeft: spacing.xs },
  search: { width: '100%', flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.md, borderRadius: radii.panel, backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: stroke.hairline },
  input: { ...typography.body, color: colors.washi, flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: spacing.sm },
  clear: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center' },
  filters: { width: '100%', flexGrow: 0 },
  pill: { minHeight: sizes.iconButton, borderRadius: radii.pill, borderColor: colors.hairline, borderWidth: stroke.hairline, marginRight: spacing.sm, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.ink, borderColor: colors.stone },
  selectedLabel: { color: colors.washi },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  empty: {
    backgroundColor: colors.charcoal,
    borderColor: colors.hairline,
    borderWidth: stroke.hairline,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  emptyIllustration: { width: '100%', aspectRatio: 16 / 10, overflow: 'hidden' },
  emptyArtwork: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', aspectRatio: undefined },
  emptyBody: { padding: spacing.card, gap: spacing.sm },
  emptyTitle: typography.cardTitle,
  emptyDescription: { ...typography.body, marginBottom: spacing.sm },
  secondary: { width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  secondaryText: { ...typography.meta, flexShrink: 1 },
  monthHeader: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap, marginBottom: spacing.cardGap },
  monthLabel: { ...typography.label, ...typography.tabular },
  hairline: { flex: 1, height: stroke.hairline, backgroundColor: colors.hairline },
  entry: { width: '100%', borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.card, backgroundColor: colors.charcoal, overflow: 'hidden', marginBottom: spacing.cardGap },
  entryArtwork: { aspectRatio: 16 / 10 },
  entryIcon: { alignItems: 'center', justifyContent: 'center', width: sizes.iconButton, height: sizes.iconButton, backgroundColor: colors.ink, borderRadius: radii.panel },
  entryRow: { width: '100%', padding: spacing.card, flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap },
  entryBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  metadata: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  lucid: { ...typography.meta, color: colors.ai },
  metaText: typography.meta,
  entryTitle: typography.cardTitle,
  entryDescription: typography.body,
});
