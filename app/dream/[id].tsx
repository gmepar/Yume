import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Share2 from 'lucide-react-native/icons/share-2';
import { useState } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DreamCover } from '../../src/components/DreamCover';
import { ShareDreamModal } from '../../src/components/ShareDreamModal';
import { isLatinText, type DreamAnalysis } from '../../src/features/analysis';
import { entryStatusLabel, formatEntryDate, getDreamTitle } from '../../src/features/journal/presentation';
import { RecordingPlayer } from '../../src/features/journal/RecordingPlayer';
import { reflectionMaxLength, reflectionXpPerEntry, type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { ArrowLeft, AudioLines, Brain, Check, Clock3, Moon, NotebookPen, RefreshCw, Sparkles } from '../../src/ui/icons';

const tabs = [
  { id: 'psychology', label: 'Psychology', Icon: Brain },
  { id: 'folklore', label: 'Folklore', Icon: Sparkles },
  { id: 'dialogue', label: 'Dialogue & Audio', Icon: AudioLines },
] as const;

type DreamTab = (typeof tabs)[number]['id'];

function DreamSummary({ analysis }: { analysis: DreamAnalysis }) {
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryText}>{analysis.summary}</Text>
      <View style={styles.chips}>
        <Text style={styles.chip}>Mood {analysis.mood_score}/10</Text>
        <Text style={styles.chip}>{analysis.map_biome}</Text>
        {analysis.emotions.map((emotion, index) => <Text key={`${emotion}:${index}`} style={styles.chip}>{emotion}</Text>)}
      </View>
    </View>
  );
}

function Psychology({ entry, analysis, draft, onChange }: {
  entry: DreamEntry;
  analysis: DreamAnalysis['psychological_analysis'];
  draft: string;
  onChange: (value: string) => void;
}) {
  const saveReflection = useYumeStore((state) => state.saveReflection);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const trimmed = draft.trim();
  const canSave = Boolean(trimmed && trimmed !== entry.reflection?.text);

  function save() {
    if (!isLatinText(trimmed)) {
      setError('Write your reflection in English.');
      return;
    }
    if (!saveReflection(entry.id, trimmed)) {
      setError('Your reflection could not be saved. Try again.');
      return;
    }
    Keyboard.dismiss();
    setError(undefined);
    setSaved(entry.reflection ? 'Reflection updated.' : `Reflection saved. +${reflectionXpPerEntry} XP.`);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }

  return (
    <View style={styles.section}>
      <View style={[styles.panel, styles.psychology]}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{analysis.core_theme}</Text>
        <Text style={styles.bodyText}>{analysis.interpretation}</Text>
      </View>

      <View style={styles.panel}>
        <View style={styles.reflectionHeader}>
          <View style={styles.panelHeading}>
            <NotebookPen color={colors.kintsugi} size={18} strokeWidth={1.5} />
            <Text accessibilityRole="header" style={styles.panelLabel}>Reflection prompt</Text>
          </View>
          {entry.reflection && (
            <View style={styles.reflectedSeal}>
              <Check color="#F0A294" size={12} strokeWidth={1.6} />
              <Text style={styles.omenText}>Reflected</Text>
            </View>
          )}
        </View>
        <Text style={styles.prompt}>{analysis.reflection_prompt}</Text>
        <TextInput
          accessibilityLabel="Personal reflection"
          multiline
          maxLength={reflectionMaxLength}
          value={draft}
          onChangeText={(value) => { onChange(value); setError(undefined); setSaved(undefined); }}
          placeholder="Write a private reflection…"
          placeholderTextColor={colors.stone}
          selectionColor={colors.kintsugi}
          style={styles.reflectionInput}
        />
        <View style={styles.reflectionActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave }}
            disabled={!canSave}
            onPress={save}
            style={({ pressed }) => [styles.action, styles.saveAction, !canSave && styles.disabled, pressed && styles.pressed]}
          >
            <Text style={styles.actionLabel}>{entry.reflection ? 'Save changes' : 'Save reflection'}</Text>
          </Pressable>
          <Text style={styles.xpLabel}>{entry.reflection ? `${reflectionXpPerEntry} XP earned` : `+${reflectionXpPerEntry} XP`}</Text>
        </View>
        {error && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{error}</Text>}
        {saved && <Text accessibilityLiveRegion="polite" style={styles.bodyText}>{saved}</Text>}
      </View>
    </View>
  );
}

function Folklore({ analysis }: { analysis: DreamAnalysis['folklore_analysis'] }) {
  return (
    <View style={[styles.panel, styles.folklore]}>
      <View style={styles.reflectionHeader}>
        <Text accessibilityRole="header" style={[styles.sectionTitle, styles.folkloreTitle]}>Traditional meaning</Text>
        <Text accessibilityLabel={`Omen ${analysis.omen_type}`} style={[styles.omen, styles.omenText]}>{analysis.omen_type}</Text>
      </View>
      <Text style={styles.bodyText}>{analysis.traditional_meaning}</Text>
      <View style={styles.culturalNote}>
        <Text style={styles.noteHeading}>Cultural note</Text>
        <Text style={styles.bodyText}>{analysis.cultural_note}</Text>
      </View>
    </View>
  );
}

function AnalysisStatus({ entry, canAnalyze }: { entry: DreamEntry; canAnalyze: boolean }) {
  const analyzeEntry = useYumeStore((state) => state.analyzeEntry);
  const analyzing = entry.status === 'analyzing';
  const message = analyzing
    ? 'Yume is preparing your dream reflection.'
    : entry.error ?? (canAnalyze ? 'Your dream is saved. You can start the analysis here.' : 'No audio was captured for this entry.');

  return (
    <View style={styles.panel}>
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

function DreamContent({ entry, wide }: { entry: DreamEntry; wide: boolean }) {
  const [tab, setTab] = useState<DreamTab>('psychology');
  const [draft, setDraft] = useState(entry.reflection?.text ?? '');
  const syncEntry = useYumeStore((state) => state.syncEntry);
  const analysis = entry.analysis;
  const isCheckIn = entry.status === 'check-in';
  const clips = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];

  return (
    <>
      <View style={styles.heading}>
        <Text style={styles.date}>{formatEntryDate(entry, true)}</Text>
        <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>{getDreamTitle(entry)}</Text>
      </View>

      {isCheckIn ? (
        <View style={styles.panel}>
          <View style={styles.panelHeading}>
            <Moon color={colors.kintsugi} size={20} strokeWidth={1.5} />
            <Text accessibilityRole="header" style={styles.panelLabel}>No dream recalled</Text>
          </View>
          <Text style={styles.bodyText}>
            {entry.demo ? 'A morning check-in keeps your streak going on days you don’t remember a dream.' : 'Your morning check-in counts toward your streak.'}
          </Text>
        </View>
      ) : (
        <>
          <DreamCover entry={entry} style={[styles.artwork, wide && styles.artworkWide]} />
          {analysis && <DreamSummary analysis={analysis} />}

          <View accessibilityRole="tablist" style={styles.tabs}>
            {tabs.map(({ id, label, Icon }) => {
              const selected = id === tab;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(id)}
                  style={({ pressed }) => [styles.tab, selected && styles.selectedTab, pressed && styles.pressed]}
                >
                  <Icon size={17} color={selected ? colors.kintsugi : colors.stone} strokeWidth={1.5} />
                  <Text style={[styles.tabText, selected && styles.selectedTabText]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'dialogue' ? (
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Voice memo</Text>
              {clips.length > 0 || entry.demo ? (
                <RecordingPlayer clips={clips} ambient={entry.demo} />
              ) : (
                <View style={styles.panel}><Text style={styles.bodyText}>Voice memo unavailable for this entry.</Text></View>
              )}
              <Text accessibilityRole="header" style={styles.sectionTitle}>Transcript</Text>
              <View style={styles.panel}>
                <Text selectable style={styles.bodyText}>
                  {entry.transcript ?? (analysis ? 'Transcript unavailable for this entry.' : 'The transcript will appear here after analysis.')}
                </Text>
              </View>
            </View>
          ) : !analysis ? (
            <AnalysisStatus entry={entry} canAnalyze={Boolean(entry.transcript || clips.length)} />
          ) : tab === 'psychology' ? (
            <Psychology entry={entry} analysis={analysis.psychological_analysis} draft={draft} onChange={setDraft} />
          ) : (
            <Folklore analysis={analysis.folklore_analysis} />
          )}

          {tab !== 'dialogue' && analysis && analysis.symbols.length > 0 && (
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
      )}

      {entry.syncStatus === 'error' && (
        <View style={styles.sync}>
          <Text style={styles.bodyText}>Saved on this device</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => { void syncEntry(entry.id); }}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Text style={styles.backLabel}>Retry sync</Text>
          </Pressable>
        </View>
      )}
    </>
  );
}

export default function DreamScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const entry = useYumeStore((state) => state.entries.find((item) => item.id === id));
  const hydrated = useYumeStore((state) => state.hydrated);
  const [shareId, setShareId] = useState<string>();

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/journal');
  }

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={[styles.content, wide && styles.contentWide]}>
            <View style={styles.nav}>
              <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
                <ArrowLeft color={colors.washi} size={19} strokeWidth={1.5} />
                <Text style={styles.backLabel}>Back</Text>
              </Pressable>
              {entry?.demo && <Text style={styles.sampleFlag}>Sample entry</Text>}
              {entry && entry.status !== 'check-in' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share Card"
                  onPress={() => { Keyboard.dismiss(); setShareId(entry.id); }}
                  style={({ pressed }) => [styles.share, pressed && styles.pressed]}
                >
                  <Share2 size={15} color={colors.kintsugi} strokeWidth={1.5} />
                  <Text style={styles.shareLabel}>Share Card</Text>
                </Pressable>
              )}
            </View>

            {!hydrated ? (
              <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading dream entry">
                <ActivityIndicator color={colors.kintsugi} />
              </View>
            ) : !entry ? (
              <View style={styles.panel}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>Entry unavailable</Text>
                <Text style={styles.bodyText}>This dream entry could not be found on this device.</Text>
              </View>
            ) : (
              <DreamContent key={entry.id} entry={entry} wide={wide} />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {entry && shareId === entry.id && <ShareDreamModal entry={entry} visible onClose={() => setShareId(undefined)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sumi },
  keyboard: { flex: 1 },
  scroll: { alignItems: 'center' },
  content: { maxWidth: 760, width: '100%', gap: 20, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 45 },
  contentWide: { gap: 24, paddingHorizontal: 30, paddingTop: 23, paddingBottom: 55 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingRight: 8 },
  backLabel: { color: colors.washi, fontFamily: fonts.sansMedium, fontSize: 13 },
  share: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: '#4C3B2C', backgroundColor: '#29231C', marginLeft: 'auto' },
  shareLabel: { color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 12 },
  pressed: { opacity: 0.75 },
  sampleFlag: { flexShrink: 1, color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 11 },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  heading: { gap: 5 },
  date: { color: '#C3A778', fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.3, textTransform: 'uppercase' },
  title: { color: colors.washi, fontFamily: fonts.serif, fontSize: 37, lineHeight: 47 },
  titleWide: { fontSize: 46, lineHeight: 59 },
  artwork: { height: 184, aspectRatio: undefined, borderRadius: 14 },
  artworkWide: { height: 280 },
  summary: { gap: 13 },
  summaryText: { color: colors.washi, fontFamily: fonts.sans, fontSize: 15, lineHeight: 24 },
  chips: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  chip: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.stone, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 6, backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.hairline },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 13, borderWidth: 1, borderColor: colors.hairline, backgroundColor: '#191714' },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 9, gap: 4, paddingHorizontal: 4, paddingVertical: 5, borderWidth: 1, borderColor: 'transparent' },
  selectedTab: { borderColor: '#594733', backgroundColor: '#30281F' },
  tabText: { color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 11, textAlign: 'center' },
  selectedTabText: { color: colors.washi, fontFamily: fonts.sansSemiBold },
  section: { gap: 12 },
  sectionTitle: { color: colors.washi, fontFamily: fonts.serif, fontSize: 24, lineHeight: 32 },
  panel: { backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: 1, borderRadius: 13, padding: 15, gap: 12 },
  psychology: { borderColor: '#405058' },
  folklore: { borderColor: '#554632' },
  folkloreTitle: { flexShrink: 1 },
  panelHeading: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  panelLabel: { flexShrink: 1, color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 13, lineHeight: 20 },
  bodyText: { color: colors.stone, fontFamily: fonts.sans, fontSize: 14, lineHeight: 23 },
  prompt: { color: colors.washi, fontFamily: fonts.serif, fontSize: 22, lineHeight: 31 },
  reflectionHeader: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9, justifyContent: 'space-between' },
  reflectedSeal: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6, borderRadius: 4, borderWidth: 1, borderColor: colors.shu, backgroundColor: '#3B241F', transform: [{ rotate: '-3deg' }] },
  reflectionInput: { backgroundColor: '#171614', borderWidth: 1, borderColor: colors.hairline, borderRadius: 8, minHeight: 105, color: colors.washi, fontFamily: fonts.sans, fontSize: 14, lineHeight: 22, padding: 11, textAlignVertical: 'top' },
  reflectionActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9, justifyContent: 'space-between' },
  xpLabel: { color: colors.kintsugi, fontFamily: fonts.sansSemiBold, fontSize: 11 },
  errorText: { color: '#F0A294', fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18 },
  culturalNote: { gap: 5, borderTopColor: colors.hairline, borderTopWidth: 1, paddingTop: 12 },
  noteHeading: { color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.7, textTransform: 'uppercase' },
  omen: { alignSelf: 'flex-start', backgroundColor: '#3B241F', borderColor: colors.shu, borderRadius: 4, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 5 },
  omenText: { color: '#F0A294', fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.7, textTransform: 'uppercase' },
  action: { alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 13, minHeight: 44, borderRadius: 8, backgroundColor: colors.ink },
  saveAction: { backgroundColor: '#743A2E', borderColor: colors.shu, borderWidth: 1 },
  disabled: { opacity: 0.55 },
  actionLabel: { color: colors.washi, fontFamily: fonts.sansSemiBold, fontSize: 13 },
  sync: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
});
