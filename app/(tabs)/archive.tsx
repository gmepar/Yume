import * as Haptics from 'expo-haptics';
import Hand from 'lucide-react-native/icons/hand';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PatternsCard } from '../../src/features/journal/PatternsCard';
import { HanafudaCard } from '../../src/features/archive/HanafudaCard';
import { countSymbolDreams, symbolDeck } from '../../src/features/archive/symbolDeck';
import { reflectionXpPerEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts, radii, spacing, typography } from '../../src/theme/tokens';
import { Check } from '../../src/ui/icons';
import { Action, Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const checksPerMilestone = 10;
const archiveMaxWidth = 740;

function LucidityResonance({ reflectionXP }: { reflectionXP: number }) {
  const hydrated = useYumeStore((state) => state.hydrated);
  const checks = useYumeStore((state) => state.realityChecks);
  const logRealityCheck = useYumeStore((state) => state.logRealityCheck);
  const finished = checks > 0 && checks % checksPerMilestone === 0;
  const progress = finished ? checksPerMilestone : checks % checksPerMilestone;
  const milestone = Math.max(1, Math.ceil(checks / checksPerMilestone));
  const meter = useSharedValue(progress / checksPerMilestone);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    const next = progress / checksPerMilestone;
    meter.value = reducedMotion || next < meter.value ? next : withTiming(next, { duration: 300 });
  }, [meter, progress, reducedMotion]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${meter.value * 100}%` }));

  function logCheck() {
    logRealityCheck();
    void Haptics.selectionAsync().catch(() => undefined);
  }

  return (
    <Surface style={styles.lucidity}>
      <View style={styles.lucidityHeading}>
        <View style={styles.resonanceCopy}>
          <Text accessibilityRole="header" style={styles.resonanceTitle}>Lucidity Resonance</Text>
          <Text style={pageText.body}>Look at your hands and ask yourself if you’re dreaming.</Text>
        </View>
        <View pointerEvents="none" style={styles.resonanceMark}>
          <Hand size={18} color={colors.stone} strokeWidth={1.5} />
        </View>
      </View>
      <View style={styles.meterBlock}>
        <View style={styles.meterLabels}>
          <Text accessibilityLiveRegion="polite" style={styles.milestone}>{finished ? `Milestone ${milestone} complete` : `${progress}/${checksPerMilestone} to milestone ${milestone}`}</Text>
          <Text style={styles.checkCount}>{checks} {checks === 1 ? 'check' : 'checks'}</Text>
        </View>
        <View accessibilityRole="progressbar" accessibilityLabel="Reality check milestone" accessibilityValue={{ min: 0, now: progress, max: checksPerMilestone }} style={styles.track}>
          <Animated.View style={[styles.fill, fillStyle]} />
        </View>
      </View>
      <View style={styles.resonanceActions}>
        <Action icon={Check} label="I checked my hands" disabled={!hydrated} onPress={logCheck} />
        {reflectionXP > 0 && <Text style={styles.stat}>{reflectionXP} reflection XP</Text>}
      </View>
    </Surface>
  );
}

export default function ArchiveScreen() {
  const entries = useYumeStore((state) => state.entries);
  const hydrated = useYumeStore((state) => state.hydrated);
  const counts = useMemo(() => countSymbolDreams(entries), [entries]);
  const reflectionXP = useMemo(() => new Set(entries.filter((entry) => entry.reflection).map((entry) => entry.id)).size * reflectionXpPerEntry, [entries]);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const contentWidth = Math.min(width - insets.left - insets.right, archiveMaxWidth);
  const cardWidth = Math.max(0, Math.floor((contentWidth - spacing.gutter * 2 - spacing.cardGap) / 2));

  return (
    <Page maxWidth={archiveMaxWidth}>
      <PageTitle title="Archive" description="Collect the symbols that recur in your dreams." />
      <PatternsCard />
      <LucidityResonance reflectionXP={reflectionXP} />
      <View style={styles.deckHeader}>
        <View style={styles.deckHeading}>
          <Text accessibilityRole="header" style={pageText.section}>Hanafuda deck</Text>
          <Text style={styles.stat}>{counts.size} of {symbolDeck.length} collected</Text>
        </View>
      </View>
      {hydrated ? (
        <View style={styles.deck}>
          {symbolDeck.map((card) => <HanafudaCard key={card.id} card={card} count={counts.get(card.id) ?? 0} width={cardWidth} />)}
        </View>
      ) : (
        <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading the Hanafuda deck">
          <ActivityIndicator color={colors.stone} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  lucidity: { gap: spacing.md },
  lucidityHeading: { width: '100%', flexDirection: 'row', alignItems: 'flex-start', gap: spacing.cardGap },
  resonanceCopy: { flex: 1, gap: spacing.xs },
  resonanceTitle: { ...typography.cardTitle, fontFamily: fonts.sansSemiBold },
  resonanceMark: { alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: radii.pill, backgroundColor: colors.ink },
  meterBlock: { gap: spacing.sm },
  meterLabels: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  milestone: { ...typography.meta, ...typography.tabular, color: colors.washi },
  checkCount: { ...typography.meta, ...typography.tabular, color: colors.stone },
  track: { backgroundColor: colors.ink, height: spacing.xs, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.washi },
  resonanceActions: { gap: spacing.sm },
  stat: { ...typography.meta, ...typography.tabular, color: colors.stone },
  deckHeader: { marginTop: spacing.section, marginBottom: spacing.cardGap },
  deckHeading: { width: '100%', flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  deck: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.cardGap },
  loading: { minHeight: 80, alignItems: 'center', justifyContent: 'center' },
});
