import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Share2 from 'lucide-react-native/icons/share-2';
import { useState } from 'react';
import {
  ActivityIndicator, Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DreamCover } from '../../src/components/DreamCover';
import { ShareDreamModal } from '../../src/components/ShareDreamModal';
import { isDreamCloudEnabled, type DreamAnalysis } from '../../src/features/analysis';
import { DreamEditor } from '../../src/features/journal/DreamEditor';
import type { DreamEdits } from '../../src/features/journal/entries';
import { entryStatusLabel, formatEntryDate, getDreamTitle } from '../../src/features/journal/presentation';
import { RecordingPlayer } from '../../src/features/journal/RecordingPlayer';
import { reflectionMaxLength, reflectionXpPerEntry, type DreamEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, compactFontScale, fonts, radii, sizes, spacing, stroke, typography } from '../../src/theme/tokens';
import { ArrowLeft, Check, Clock3, Moon, NotebookPen, RefreshCw } from '../../src/ui/icons';
import { Action } from '../../src/ui/primitives';

const tabs = [
  { id: 'overview', label: 'Overview' },
  { id: 'psychology', label: 'Psychology' },
  { id: 'folklore', label: 'Folklore' },
  { id: 'audio', label: 'Audio' },
] as const;

type DreamTab = (typeof tabs)[number]['id'];

function Overview({ analysis, transcript }: { analysis: DreamAnalysis; transcript?: string }) {
  return (
    <View style={styles.summary}>
      <Text accessibilityRole="header" style={styles.noteHeading}>Dream summary</Text>
      <Text style={styles.summaryText}>{analysis.summary}</Text>
      {transcript && transcript !== analysis.summary && (
        <View style={styles.note}>
          <Text accessibilityRole="header" style={styles.noteHeading}>Dream narrative</Text>
          <Text selectable style={styles.bodyText}>{transcript}</Text>
        </View>
      )}
      <View style={styles.overviewNotes}>
        <View style={styles.note}>
          <Text style={styles.noteHeading}>Mood</Text>
          <Text style={styles.stat}>{analysis.mood_score} / 10</Text>
        </View>
        {analysis.emotions.length > 0 && (
          <View style={styles.note}>
            <Text style={styles.noteHeading}>Emotions</Text>
            <Text style={styles.bodyText}>{analysis.emotions.join(' · ')}</Text>
          </View>
        )}
        {analysis.symbols.length > 0 && (
          <View style={styles.note}>
            <Text style={styles.noteHeading}>Dream symbols</Text>
            <Text style={styles.bodyText}>{analysis.symbols.map((symbol) => symbol.replace(/[-_]/g, ' ')).join(' · ')}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function UnderlineTabs({ tab, onChange }: { tab: DreamTab; onChange: (value: DreamTab) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const scrollable = width - left - right - spacing.gutter * 2 < 344 * Math.min(compactFontScale, fontScale);
  const controls = tabs.map(({ id, label }) => {
    const selected = id === tab;
    return (
      <Pressable
        key={id}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        onPress={() => onChange(id)}
        android_ripple={{ color: colors.hairline }}
        style={[styles.tab, scrollable ? styles.scrollingTab : styles.balancedTab]}
      >
        <Text maxFontSizeMultiplier={compactFontScale} numberOfLines={1} style={[styles.tabText, selected && styles.selectedTabText]}>{label}</Text>
        {selected && <View pointerEvents="none" style={styles.selectedTab} />}
      </Pressable>
    );
  });

  return (
    <View style={styles.tabRule}>
      {scrollable ? (
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollingTabs}>
          <View accessibilityRole="tablist" style={styles.tabStrip}>{controls}</View>
        </ScrollView>
      ) : (
        <View accessibilityRole="tablist" style={styles.tabs}>{controls}</View>
      )}
    </View>
  );
}

function Psychology({ entry, analysis, draft, onChange }: {
  entry: DreamEntry;
  analysis: DreamAnalysis['psychological_analysis'];
  draft: string;
  onChange: (value: string) => void;
}) {
  const editDream = useYumeStore((state) => state.editDream);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<string>();
  const trimmed = draft.trim();
  const canSave = Boolean(trimmed && trimmed !== entry.reflection?.text);

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await editDream(entry.id, { reflection: trimmed });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Your reflection could not be saved. Try again.');
      return;
    } finally {
      setSaving(false);
    }
    Keyboard.dismiss();
    setError(undefined);
    setSaved(entry.reflection ? 'Reflection updated.' : `Reflection saved. +${reflectionXpPerEntry} XP.`);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }

  return (
    <View style={styles.reading}>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{analysis.core_theme}</Text>
        <Text style={styles.bodyText}>{analysis.interpretation}</Text>
      </View>

      <View style={styles.panel}>
        <View style={styles.reflectionHeader}>
          <Text accessibilityRole="header" style={styles.noteHeading}>Reflection prompt</Text>
          {entry.reflection && (
            <View style={styles.reflectedSeal}>
              <Check color={colors.shuSoft} size={12} strokeWidth={1.6} />
              <Text style={styles.omenText}>Reflected</Text>
            </View>
          )}
        </View>
        <Text style={styles.prompt}>{analysis.reflection_prompt}</Text>
        <TextInput
          accessibilityLabel="Personal reflection"
          editable={!saving}
          multiline
          maxLength={reflectionMaxLength}
          value={draft}
          onChangeText={(value) => { onChange(value); setError(undefined); setSaved(undefined); }}
          placeholder="Write a private reflection…"
          placeholderTextColor={colors.stone}
          selectionColor={colors.shuSoft}
          style={styles.reflectionInput}
        />
        <View style={styles.reflectionActions}>
          <Action
            disabled={!canSave || saving}
            onPress={save}
            label={entry.reflection ? 'Save changes' : 'Save reflection'}
          />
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
    <View style={styles.reading}>
      <View style={styles.section}>
        <View style={styles.reflectionHeader}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Traditional meaning</Text>
          <Text accessibilityLabel={`Omen ${analysis.omen_type}`} style={[styles.omen, styles.omenText]}>{analysis.omen_type}</Text>
        </View>
        <Text style={styles.bodyText}>{analysis.traditional_meaning}</Text>
      </View>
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
        {analyzing ? <ActivityIndicator color={colors.stone} /> : <Clock3 color={colors.stone} size={sizes.navIcon} strokeWidth={1.5} />}
        <Text accessibilityLiveRegion="polite" style={styles.panelLabel}>{entryStatusLabel[entry.status]}</Text>
      </View>
      <Text style={styles.bodyText}>{message}</Text>
      {!analyzing && canAnalyze && (
        <Action
          icon={RefreshCw}
          onPress={() => { void analyzeEntry(entry.id); }}
          label={entry.status === 'error' ? 'Retry analysis' : 'Analyze dream'}
          style={styles.inlineAction}
        />
      )}
    </View>
  );
}

function DreamAudio({ entry, clips }: { entry: DreamEntry; clips: string[] }) {
  const messages = entry.messages;
  return (
    <View style={styles.reading}>
      <View style={styles.section}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.sectionTitle}>Voice memo</Text>
        {clips.length > 0 || entry.demo ? (
          <RecordingPlayer clips={clips} ambient={entry.demo} />
        ) : (
          <Text style={styles.bodyText}>Voice memo unavailable for this entry.</Text>
        )}
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.sectionTitle}>
          {messages?.length ? 'Dream narrative' : 'Transcript'}
        </Text>
        <Text selectable style={styles.bodyText}>
          {entry.transcript ?? (entry.analysis ? 'Transcript unavailable for this entry.' : 'The transcript will appear here after analysis.')}
        </Text>
      </View>
      {messages?.length ? (
        <View style={styles.section}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.sectionTitle}>Call transcript</Text>
          {messages.map(({ role, content }, index) => (
            <View key={index} style={styles.dialogueTurn}>
              <Text maxFontSizeMultiplier={compactFontScale} style={[styles.noteHeading, role === 'user' && styles.dreamerLabel]}>
                {role === 'user' ? 'You' : 'Yume'}
              </Text>
              <Text selectable style={styles.bodyText}>{content}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DreamTraits({ entry }: { entry: DreamEntry }) {
  const editDream = useYumeStore((state) => state.editDream);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function change(edits: DreamEdits) {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await editDream(entry.id, edits);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try saving again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.panel}>
      {(['favorite', 'lucid'] as const).map((key) => {
        const label = key === 'favorite' ? 'Favorite' : 'Lucid dream';
        return (
          <View key={key} style={styles.trait}>
            <Text maxFontSizeMultiplier={compactFontScale} style={styles.summaryText}>{label}</Text>
            <Switch accessibilityLabel={label} value={Boolean(entry[key])} disabled={saving}
              onValueChange={(value) => void change({ [key]: value })}
              thumbColor={colors.washi} trackColor={{ false: colors.ink, true: colors.kintsugi }} />
          </View>
        );
      })}
      <Text maxFontSizeMultiplier={compactFontScale} style={styles.summaryText}>Vividness</Text>
      <View accessibilityRole="radiogroup" style={styles.trait}>
        {[1, 2, 3, 4, 5].map((rating) => {
          const checked = rating === entry.vividness;
          return (
            <Pressable key={rating} accessibilityRole="radio" accessibilityState={{ checked, disabled: saving }}
              accessibilityLabel={`Vividness ${rating} of 5`} disabled={saving} onPress={() => void change({ vividness: rating })}
              style={[styles.rating, checked && styles.ratingSelected]}>
              <Text maxFontSizeMultiplier={compactFontScale} style={[typography.meta, checked && styles.ratingLabel]}>{rating}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.scaleLabels}>
        <Text maxFontSizeMultiplier={compactFontScale} style={typography.meta}>Faint</Text>
        <Text maxFontSizeMultiplier={compactFontScale} style={typography.meta}>Very vivid</Text>
      </View>
      {!!error && <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>}
    </View>
  );
}

function DreamContent({ entry, onDeleted }: { entry: DreamEntry; onDeleted: () => void }) {
  const [tab, setTab] = useState<DreamTab>('overview');
  const [draft, setDraft] = useState(entry.reflection?.text ?? '');
  const [editing, setEditing] = useState(false);
  const syncEntry = useYumeStore((state) => state.syncEntry);
  const analysis = entry.analysis;
  const isCheckIn = entry.status === 'check-in';
  const clips = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];

  function confirmDelete() {
    const label = isCheckIn ? 'check-in' : 'dream';
    Alert.alert(`Delete this ${label}?`, isDreamCloudEnabled && !entry.demo
      ? 'This removes the entry and recordings from your device and queues cloud removal. This cannot be undone.'
      : 'This removes the entry and any recordings from your device. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void useYumeStore.getState().deleteEntry(entry.id).then(onDeleted, (error) => {
          Alert.alert('Unable to delete', error instanceof Error ? error.message : 'Please try again.');
        });
      } },
    ]);
  }

  return (
    <>
      <View style={styles.heading}>
        <View style={styles.metadata}>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.date}>{formatEntryDate(entry, true)}</Text>
          {analysis && <Text maxFontSizeMultiplier={compactFontScale} style={styles.date}>· {analysis.map_biome}</Text>}
        </View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={styles.title}>{getDreamTitle(entry)}</Text>
      </View>

      {isCheckIn ? (
        <View style={styles.panel}>
          <View style={styles.panelHeading}>
            <Moon color={colors.stone} size={sizes.navIcon} strokeWidth={1.5} />
            <Text accessibilityRole="header" style={styles.panelLabel}>No dream recalled</Text>
          </View>
          <Text style={styles.bodyText}>
            {entry.demo ? 'A morning check-in keeps your streak going on days you don’t remember a dream.' : 'Your morning check-in counts toward your streak.'}
          </Text>
        </View>
      ) : (
        <>
          <DreamCover entry={entry} scrim style={styles.artwork} />
          <UnderlineTabs tab={tab} onChange={setTab} />

          {tab === 'audio' ? (
            <DreamAudio entry={entry} clips={clips} />
          ) : !analysis ? (
            <AnalysisStatus entry={entry} canAnalyze={Boolean(entry.transcript || clips.length)} />
          ) : tab === 'psychology' ? (
            <Psychology entry={entry} analysis={analysis.psychological_analysis} draft={draft} onChange={setDraft} />
          ) : tab === 'folklore' ? (
            <Folklore analysis={analysis.folklore_analysis} />
          ) : (
            <>
              <Overview analysis={analysis} transcript={entry.transcript} />
              <DreamTraits entry={entry} />
            </>
          )}
        </>
      )}

      {entry.syncStatus === 'error' && (
        <View style={styles.sync}>
          <Text style={styles.bodyText}>Saved on this device</Text>
          <Action
            onPress={() => { void syncEntry(entry.id); }}
            label="Retry sync"
          />
        </View>
      )}
      {entry.status !== 'analyzing' && (
        <View style={styles.management}>
          {!isCheckIn && <Action label="Edit dream" icon={NotebookPen} onPress={() => { Keyboard.dismiss(); setEditing(true); }} />}
          <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.delete} android_ripple={{ color: colors.hairline }}>
            <Text maxFontSizeMultiplier={compactFontScale} style={styles.errorText}>{isCheckIn ? 'Delete check-in' : 'Delete dream'}</Text>
          </Pressable>
        </View>
      )}
      {editing && <DreamEditor entry={entry} reflectionDraft={draft} onClose={() => setEditing(false)}
        onSaved={(_, reflection) => { setDraft(reflection); setEditing(false); }} />}
    </>
  );
}

export default function DreamScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const entry = useYumeStore((state) => state.entries.find((item) => item.id === id));
  const hydrated = useYumeStore((state) => state.hydrated);
  const [shareId, setShareId] = useState<string>();

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/journal');
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.scrollBottom }]}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.content}>
            <View style={styles.nav}>
              <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={goBack}
                style={styles.iconButton} android_ripple={{ color: colors.hairline }}>
                <ArrowLeft color={colors.washi} size={sizes.navIcon} strokeWidth={1.5} />
              </Pressable>
              {entry && entry.status !== 'check-in' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share Card"
                  onPress={() => { Keyboard.dismiss(); setShareId(entry.id); }}
                  style={styles.iconButton} android_ripple={{ color: colors.hairline }}
                >
                  <Share2 size={sizes.navIcon} color={colors.washi} strokeWidth={1.5} />
                </Pressable>
              )}
            </View>

            {!hydrated ? (
              <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading dream entry">
                <ActivityIndicator color={colors.stone} />
              </View>
            ) : !entry ? (
              <View style={styles.panel}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>Entry unavailable</Text>
                <Text style={styles.bodyText}>This dream entry could not be found on this device.</Text>
              </View>
            ) : (
              <DreamContent key={entry.id} entry={entry} onDeleted={goBack} />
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
  content: { maxWidth: 680, width: '100%', gap: spacing.section, paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  nav: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconButton: { width: sizes.iconButton, height: sizes.iconButton, borderRadius: radii.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  heading: { gap: spacing.sm },
  metadata: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  date: { ...typography.label, ...typography.tabular },
  title: typography.display,
  artwork: { aspectRatio: 16 / 10, borderRadius: radii.card },
  summary: { gap: spacing.cardGap },
  summaryText: { ...typography.body, color: colors.washi },
  overviewNotes: { borderTopColor: colors.hairline, borderTopWidth: stroke.hairline, paddingVertical: spacing.md, marginTop: spacing.xs, gap: spacing.md },
  note: { gap: spacing.xs },
  stat: { ...typography.body, ...typography.tabular, color: colors.washi },
  tabs: { width: '100%', flexDirection: 'row' },
  tabStrip: { flexDirection: 'row', minWidth: '100%' },
  tabRule: { width: '100%', borderBottomWidth: stroke.hairline, borderBottomColor: colors.hairline, marginTop: -spacing.sm },
  scrollingTabs: { minWidth: '100%' },
  tab: { minHeight: sizes.iconButton, justifyContent: 'center', alignItems: 'center' },
  balancedTab: { flex: 1, paddingHorizontal: spacing.xs },
  scrollingTab: { flexGrow: 1, paddingHorizontal: spacing.cardGap },
  selectedTab: { position: 'absolute', left: spacing.xs, right: spacing.xs, bottom: 0, height: 1, backgroundColor: colors.shuSoft },
  tabText: { ...typography.meta, textAlign: 'center' },
  selectedTabText: { color: colors.washi, fontFamily: fonts.sansSemiBold },
  reading: { gap: spacing.section },
  section: { gap: spacing.cardGap },
  sectionTitle: { ...typography.cardTitle, flexShrink: 1 },
  panel: { width: '100%', backgroundColor: colors.charcoal, borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.card, padding: spacing.card, gap: spacing.cardGap },
  panelHeading: { width: '100%', flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  panelLabel: { ...typography.label, flexShrink: 1, color: colors.washi },
  bodyText: typography.body,
  dialogueTurn: { gap: spacing.xs, paddingVertical: spacing.sm, borderTopWidth: stroke.hairline, borderColor: colors.hairline },
  dreamerLabel: { color: colors.washi },
  prompt: { ...typography.body, color: colors.washi },
  reflectionHeader: { width: '100%', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  reflectedSeal: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.shuWash },
  reflectionInput: { ...typography.body, backgroundColor: colors.ink, borderWidth: stroke.hairline, borderColor: colors.hairline, borderRadius: radii.panel, minHeight: 112, color: colors.washi, padding: spacing.md, textAlignVertical: 'top' },
  reflectionActions: { width: '100%', alignItems: 'center', gap: spacing.sm },
  xpLabel: typography.meta,
  errorText: { ...typography.meta, color: colors.shuSoft },
  culturalNote: { gap: spacing.sm, borderTopColor: colors.hairline, borderTopWidth: stroke.hairline, paddingTop: spacing.md },
  noteHeading: typography.label,
  omen: { alignSelf: 'flex-start', backgroundColor: colors.shuWash, borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  omenText: { ...typography.label, color: colors.shuSoft },
  inlineAction: { alignSelf: 'flex-start' },
  sync: { width: '100%', gap: spacing.cardGap },
  trait: { width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rating: { width: sizes.iconButton, height: sizes.iconButton, flexShrink: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink },
  ratingSelected: { backgroundColor: colors.washi },
  ratingLabel: { color: colors.sumi },
  scaleLabels: { width: '100%', flexDirection: 'row', justifyContent: 'space-between' },
  management: { width: '100%', gap: spacing.sm },
  delete: { width: '100%', minHeight: sizes.iconButton, alignItems: 'center', justifyContent: 'center' },
});
