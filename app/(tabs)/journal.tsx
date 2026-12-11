import { Link } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { DreamCover } from '../../src/components/DreamCover';
import { UkiyoCoverArt } from '../../src/components/UkiyoCoverArt';
import { entryStatusLabel, formatEntryDate, getDreamTitle, groupEntriesByMonth } from '../../src/features/journal/presentation';
import { type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, compactFontScale, opacity, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { ChevronRight, Moon, Phone } from '../../src/ui/icons';
import { Action, PageTitle, useTabScrollPadding } from '../../src/ui/primitives';

function EntryCard({ entry }: { entry: DreamEntry }) {
  const title = getDreamTitle(entry);
  const date = formatEntryDate(entry);
  const checkIn = entry.status === 'check-in';
  const metadataNote = entry.analysis?.map_biome ?? (entry.status === 'complete' || checkIn ? null : entryStatusLabel[entry.status]);
  const excerpt = checkIn ? 'No dream recalled' : entry.analysis?.summary ?? entry.transcript;

  return (
    <Link href={{ pathname: '/dream/[id]', params: { id: entry.id } }} push asChild>
      <Pressable
        accessibilityLabel={[title, date, metadataNote, checkIn && excerpt, entry.demo && 'Sample entry'].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
      >
        {!checkIn && <DreamCover entry={entry} scrim style={styles.entryArtwork} />}
        <View style={styles.entryRow}>
          {checkIn && <View pointerEvents="none" style={styles.entryIcon}><Moon color={colors.stone} size={sizes.navIcon} strokeWidth={1.5} /></View>}
          <View style={styles.entryBody}>
            <View style={styles.metadata}>
              <Text maxFontSizeMultiplier={compactFontScale} style={styles.metaText}>{date}</Text>
              {metadataNote && <Text maxFontSizeMultiplier={compactFontScale} style={styles.metaText}>· {metadataNote}</Text>}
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
  const paddingBottom = useTabScrollPadding();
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
      contentContainerStyle={[styles.listContent, { paddingBottom }]}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      removeClippedSubviews={false}
      initialNumToRender={5}
      ListHeaderComponent={<PageTitle title="Dream journal" />}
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
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIllustration}>
            <UkiyoCoverArt id="journal-cover" map_biome="Ocean" mood_score={8} style={styles.emptyArtwork} />
          </View>
          <View style={styles.emptyBody}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.emptyTitle}>No entries yet</Text>
            <Text style={styles.emptyDescription}>Answer a wake-up call to record a dream or check in for the morning.</Text>
            <Action icon={Phone} label="Preview Morning Call" primary href={{ pathname: '/wake-call', params: { demo: '1' } }} />
            <Pressable
              accessibilityRole="button"
              onPress={loadExamples}
              style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
            >
              <Text maxFontSizeMultiplier={compactFontScale} style={styles.secondaryText}>Load sample entries</Text>
              <ChevronRight color={colors.stone} size={16} strokeWidth={1.5} />
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', backgroundColor: colors.sumi },
  listContent: { paddingHorizontal: spacing.gutter, paddingTop: spacing.section },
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
  emptyBody: { padding: spacing.gutter, gap: spacing.sm },
  emptyTitle: typography.cardTitle,
  emptyDescription: { ...typography.body, marginBottom: spacing.sm },
  secondary: { minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  secondaryText: { ...typography.meta, flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  monthHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap, marginBottom: spacing.cardGap },
  monthLabel: { ...typography.label, ...typography.tabular },
  hairline: { flex: 1, height: stroke.hairline, backgroundColor: colors.hairline },
  entry: { borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.card, backgroundColor: colors.charcoal, overflow: 'hidden', marginBottom: spacing.cardGap },
  entryArtwork: { aspectRatio: 16 / 10 },
  entryIcon: { alignItems: 'center', justifyContent: 'center', width: sizes.iconButton, height: sizes.iconButton, backgroundColor: colors.ink, borderRadius: radii.panel },
  entryRow: { padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap },
  entryBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metaText: typography.meta,
  entryTitle: typography.cardTitle,
  entryDescription: typography.body,
});
