import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, AudioLines, Brain, Clock3, Moon, RefreshCw, Sparkles } from 'lucide-react-native';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DreamAnalysis } from '../../src/features/analysis';
import { entryStatusLabel, formatEntryDate, getDreamTitle } from '../../src/features/journal/presentation';
import { RecordingPlayer } from '../../src/features/journal/RecordingPlayer';
import { useDreamArtwork } from '../../src/features/journal/useDreamArtwork';
import { type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';

function DreamArtwork({ entry, wide }: { entry: DreamEntry; wide: boolean }) {
  const { artwork, onArtworkError } = useDreamArtwork(entry);
  if (!artwork) return null;

  return (
    <Image
      source={artwork}
      accessible
      accessibilityLabel={`Illustration for ${getDreamTitle(entry)}`}
      resizeMode="cover"
      onError={onArtworkError}
      style={[styles.artwork, wide && styles.artworkWide]}
    />
  );
}

function DreamAnalysisView({ analysis, wide }: { analysis: DreamAnalysis; wide: boolean }) {
  const psychological = analysis.psychological_analysis;
  const folklore = analysis.folklore_analysis;

  return (
    <>
      <View style={styles.summary}>
        <Text style={styles.summaryText}>{analysis.summary}</Text>
        <View style={styles.chips}>
          <Text style={styles.chip}>Mood {analysis.mood_score}/10</Text>
          <Text style={styles.chip}>{analysis.map_biome}</Text>
          {analysis.emotions.map((emotion, index) => <Text key={`${emotion}:${index}`} style={styles.chip}>{emotion}</Text>)}
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Dual-Lens Analysis</Text>
        <View style={[styles.lenses, wide && styles.lensesWide]}>
          <View style={[styles.lens, wide && styles.lensWide, styles.psychology]}>
            <View style={styles.panelHeading}>
              <Brain color={colors.ai} size={19} strokeWidth={1.5} />
              <Text accessibilityRole="header" style={styles.panelLabel}>Psychological analysis</Text>
            </View>
            <Text style={styles.themeTitle}>{psychological.core_theme}</Text>
            <Text style={styles.bodyText}>{psychological.interpretation}</Text>
            <View style={styles.reflection}>
              <Text style={styles.noteHeading}>Reflection prompt</Text>
              <Text style={styles.bodyText}>{psychological.reflection_prompt}</Text>
            </View>
          </View>
          <View style={[styles.lens, wide && styles.lensWide, styles.folklore]}>
            <View style={styles.panelHeading}>
              <Sparkles color={colors.kintsugi} size={19} strokeWidth={1.5} />
              <Text accessibilityRole="header" style={styles.panelLabel}>Folklore analysis</Text>
            </View>
            <Text accessibilityLabel={`Omen ${folklore.omen_type}`} style={styles.omen}>{folklore.omen_type}</Text>
            <Text style={styles.bodyText}>{folklore.traditional_meaning}</Text>
            <View style={styles.culturalNote}>
              <Text style={styles.noteHeading}>Cultural note</Text>
              <Text style={styles.bodyText}>{folklore.cultural_note}</Text>
            </View>
          </View>
        </View>
      </View>

      {analysis.symbols.length > 0 && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Dream symbols</Text>
          <View style={styles.chips}>
            {analysis.symbols.map((symbol, index) => (
              <Text key={`${symbol}:${index}`} style={styles.chip}>{symbol.replace(/[-_]/g, ' ')}</Text>
            ))}
          </View>
        </View>
      )}
    </>
  );
}

function AnalysisStatus({ entry, canAnalyze }: { entry: DreamEntry; canAnalyze: boolean }) {
  const analyzeEntry = useYumeStore((state) => state.analyzeEntry);
  const analyzing = entry.status === 'analyzing';
  const message = analyzing
    ? 'Yume is preparing your dream reflection.'
    : entry.error ?? (canAnalyze ? 'Your dream is saved. You can start the analysis here.' : 'No audio was captured for this entry.');

  return (
    <View style={styles.statusPanel}>
      <View style={styles.panelHeading}>
        {analyzing ? <ActivityIndicator color={colors.kintsugi} /> : <Clock3 color={colors.kintsugi} size={20} strokeWidth={1.5} />}
        <Text accessibilityLiveRegion="polite" style={styles.panelLabel}>{entryStatusLabel[entry.status]}</Text>
      </View>
      <Text style={styles.bodyText}>{message}</Text>
      {!analyzing && canAnalyze && (
        <Pressable
          accessibilityRole="button"
          onPress={() => { void analyzeEntry(entry.id); }}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <RefreshCw color={colors.washi} size={15} strokeWidth={1.5} />
          <Text style={styles.actionLabel}>{entry.status === 'error' ? 'Retry analysis' : 'Analyze dream'}</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function DreamScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const entry = useYumeStore((state) => state.entries.find((item) => item.id === id));
  const hydrated = useYumeStore((state) => state.hydrated);
  const syncEntry = useYumeStore((state) => state.syncEntry);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/journal');
  }

  const clips = entry?.audioUris?.length ? entry.audioUris : entry?.audioUri ? [entry.audioUri] : [];

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.content, wide && styles.contentWide]}>
          <View style={styles.nav}>
            <Pressable
              accessibilityRole="button"
              onPress={goBack}
              style={({ pressed }) => [styles.back, pressed && styles.pressed]}
            >
              <ArrowLeft color={colors.washi} size={19} strokeWidth={1.5} />
              <Text style={styles.backLabel}>Back</Text>
            </Pressable>
            {entry?.demo && <Text style={styles.sampleFlag}>Sample entry</Text>}
          </View>

          {!hydrated ? (
            <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading dream entry">
              <ActivityIndicator color={colors.kintsugi} />
            </View>
          ) : !entry ? (
            <View style={styles.statusPanel}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Entry unavailable</Text>
              <Text style={styles.bodyText}>This dream entry could not be found on this device.</Text>
            </View>
          ) : (
            <>
              <View style={styles.heading}>
                <Text style={styles.date}>{formatEntryDate(entry, true)}</Text>
                <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>{getDreamTitle(entry)}</Text>
              </View>
              <DreamArtwork key={`${entry.id}:${entry.artUrl ?? ''}:${entry.artPath ?? ''}`} entry={entry} wide={wide} />

              {entry.status === 'check-in' ? (
                <View style={styles.statusPanel}>
                  <View style={styles.panelHeading}>
                    <Moon color={colors.kintsugi} size={20} strokeWidth={1.5} />
                    <Text accessibilityRole="header" style={styles.panelLabel}>No dream recalled</Text>
                  </View>
                  <Text style={styles.bodyText}>
                    {entry.demo ? 'A morning check-in keeps your streak going on days you don’t remember a dream.' : 'Your morning check-in counts toward your streak.'}
                  </Text>
                </View>
              ) : entry.analysis ? (
                <DreamAnalysisView analysis={entry.analysis} wide={wide} />
              ) : (
                <AnalysisStatus entry={entry} canAnalyze={Boolean(entry.transcript || clips.length)} />
              )}

              {clips.length > 0 && (
                <View style={styles.section}>
                  <View style={styles.panelHeading}>
                    <AudioLines color={colors.stone} size={20} strokeWidth={1.5} />
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Call recording</Text>
                  </View>
                  <RecordingPlayer key={entry.id} clips={clips} />
                </View>
              )}
              {entry.transcript && (
                <View style={styles.section}>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Transcript</Text>
                  <Text style={styles.transcript}>{entry.transcript}</Text>
                </View>
              )}
              {entry.syncStatus === 'error' && (
                <View style={styles.sync}>
                  <Text style={styles.bodyText}>Saved on this device</Text>
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
                    onPress={() => { void syncEntry(entry.id); }}
                  >
                    <Text style={styles.backLabel}>Retry sync</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  scroll: { alignItems: 'center' },
  content: { maxWidth: 760, width: '100%', gap: 25, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 45 },
  contentWide: { gap: 30, paddingHorizontal: 30, paddingTop: 27, paddingBottom: 55 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingRight: 16 },
  backLabel: { color: colors.washi, fontFamily: fonts.sansMedium, fontSize: 13 },
  pressed: { opacity: 0.73 },
  sampleFlag: { color: colors.kintsugi, fontFamily: fonts.sansMedium, fontSize: 12 },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  heading: { gap: 7 },
  date: { color: colors.stone, fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase' },
  title: { color: colors.washi, fontFamily: fonts.serif, fontSize: 36, lineHeight: 49 },
  titleWide: { fontSize: 47, lineHeight: 65 },
  artwork: { height: 205, width: '100%', borderColor: colors.hairline, borderWidth: 1, borderRadius: 11, backgroundColor: colors.charcoal },
  artworkWide: { height: 295 },
  summary: { gap: 15 },
  summaryText: { color: colors.washi, fontFamily: fonts.sans, fontSize: 16, lineHeight: 26 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.stone, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 6, backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.hairline },
  section: { gap: 12 },
  sectionTitle: { color: colors.washi, fontFamily: fonts.serif, fontSize: 24, lineHeight: 33, flexShrink: 1 },
  lenses: { gap: 12 },
  lensesWide: { flexDirection: 'row', alignItems: 'stretch' },
  lens: { backgroundColor: colors.charcoal, padding: 17, borderWidth: 1, borderRadius: 11, gap: 13 },
  lensWide: { flex: 1, padding: 19 },
  psychology: { borderColor: `${colors.ai}65` },
  folklore: { borderColor: `${colors.kintsugi}54` },
  panelHeading: { flexDirection: 'row', gap: 9, alignItems: 'center' },
  panelLabel: { flexShrink: 1, color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 20 },
  themeTitle: { color: colors.washi, fontFamily: fonts.serif, fontSize: 23, lineHeight: 33 },
  bodyText: { color: colors.stone, fontFamily: fonts.sans, fontSize: 14, lineHeight: 23 },
  reflection: { gap: 5, borderLeftColor: colors.ai, borderLeftWidth: 1, paddingLeft: 11, marginTop: 1 },
  culturalNote: { gap: 5, borderTopColor: colors.hairline, borderTopWidth: 1, paddingTop: 12, marginTop: 1 },
  noteHeading: { color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 0.7, textTransform: 'uppercase' },
  omen: { alignSelf: 'flex-start', color: '#E38373', backgroundColor: `${colors.shu}20`, borderColor: colors.shu, borderRadius: 4, borderWidth: 1, fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 9, paddingVertical: 5 },
  statusPanel: { backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: 1, borderRadius: 11, padding: 17, gap: 12 },
  action: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 12, minHeight: 44, borderRadius: 8, backgroundColor: colors.ink },
  actionLabel: { color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 13 },
  transcript: { backgroundColor: colors.charcoal, color: colors.stone, fontFamily: fonts.sans, fontSize: 14, lineHeight: 24, padding: 16, borderRadius: 10, borderWidth: 1, borderColor: colors.hairline },
  sync: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  secondary: { alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 8 },
});
