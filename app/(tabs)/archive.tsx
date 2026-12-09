import * as Haptics from 'expo-haptics';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { HanafudaCard } from '../../src/features/archive/HanafudaCard';
import { countSymbolDreams, symbolDeck } from '../../src/features/archive/symbolDeck';
import { reflectionXpPerEntry, useYumeStore } from '../../src/store/useYumeStore';
import { colors, fonts } from '../../src/theme/tokens';
import { Check } from '../../src/ui/icons';
import { Action, Page, PageTitle, pageText, Surface } from '../../src/ui/primitives';

const checksPerMilestone = 10;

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
      <View pointerEvents="none" style={styles.lucidityArt}>
        <Svg width="132" height="132" viewBox="0 0 132 132" accessible={false}>
          <Circle cx="66" cy="66" r="57" fill="none" stroke="#C69C4D" opacity={0.21} />
          <Circle cx="66" cy="66" r="46" fill="none" stroke="#C69C4D" opacity={0.2} strokeDasharray="2 5" />
          <Circle cx="66" cy="66" r="37" fill="#C4513D" opacity={0.09} />
          <Path d="M48 103L46 93Q31 84 30 74Q28 69 34 68Q43 70 47 78L42 55Q40 50 44 48Q47 47 49 52L56 68L51 42Q50 37 55 37Q58 37 60 43L67 64L65 37Q65 31 70 32Q73 33 74 38L78 64L82 47Q84 42 89 44Q92 45 90 50L89 80Q88 93 81 103Z" fill="#312722" stroke="#BC9874" strokeWidth="1.4" strokeLinejoin="round" opacity={0.62} />
          <Path d="M50 79Q61 77 67 85Q74 78 80 79M59 96Q65 91 75 92" fill="none" stroke="#BC9874" strokeWidth="1" strokeLinecap="round" opacity={0.56} />
          <Circle cx="20" cy="38" r="2" fill="#C69C4D" opacity={0.55} /><Circle cx="110" cy="95" r="2.3" fill="#C4513D" opacity={0.65} />
        </Svg>
      </View>
      <View style={styles.lucidityHeading}>
        <Text accessibilityRole="header" style={styles.resonanceTitle}>Lucidity Resonance</Text>
        <Text style={styles.lucidityDescription}>Look at your hands. Notice their details and ask yourself if you’re dreaming.</Text>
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
        <Action icon={Check} label="I checked my hands" disabled={!hydrated} onPress={logCheck} style={styles.checkAction} />
        <Text style={styles.reflectionXP}>{reflectionXP} reflection XP</Text>
      </View>
    </Surface>
  );
}

export default function ArchiveScreen() {
  const entries = useYumeStore((state) => state.entries);
  const hydrated = useYumeStore((state) => state.hydrated);
  const counts = useMemo(() => countSymbolDreams(entries), [entries]);
  const reflectionXP = useMemo(() => new Set(entries.filter((entry) => entry.reflection).map((entry) => entry.id)).size * reflectionXpPerEntry, [entries]);
  const { width, fontScale } = useWindowDimensions();
  const columns = width < 350 || fontScale > 1.25 ? 1 : width >= 720 ? 3 : 2;
  const rows = Array.from({ length: Math.ceil(symbolDeck.length / columns) }, (_, row) =>
    symbolDeck.slice(row * columns, (row + 1) * columns),
  );

  return (
    <Page maxWidth={740}>
      <PageTitle title="Archive" description="Collect the symbols that recur in your dreams." />
      <LucidityResonance reflectionXP={reflectionXP} />
      <View style={styles.deckHeader}>
        <View style={styles.deckHeading}>
          <Text accessibilityRole="header" style={pageText.section}>Hanafuda deck</Text>
          <Text style={styles.collectionCount}>{counts.size} of {symbolDeck.length} collected</Text>
        </View>
        <Text style={pageText.body}>Flip a collected card to read its meanings.</Text>
      </View>
      {hydrated ? (
        <View style={styles.deck}>
          {rows.map((row, index) => (
            <View key={index} style={styles.row}>
              {row.map((card) => <HanafudaCard key={card.id} card={card} count={counts.get(card.id) ?? 0} />)}
              {Array.from({ length: columns - row.length }, (_, slot) => <View key={`empty-${slot}`} style={styles.emptySlot} />)}
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Loading the Hanafuda deck">
          <ActivityIndicator color={colors.kintsugi} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  lucidity: { gap: 17, overflow: 'hidden', borderColor: '#544233', backgroundColor: '#251E19' },
  lucidityHeading: { gap: 6 },
  lucidityArt: { position: 'absolute', right: -17, top: -18, opacity: 0.63 },
  resonanceTitle: { color: colors.washi, fontFamily: fonts.serifBold, fontSize: 24, lineHeight: 31 },
  lucidityDescription: { color: '#C8B7A3', fontFamily: fonts.sans, fontSize: 12, lineHeight: 19, maxWidth: 320 },
  meterBlock: { gap: 6 },
  meterLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  milestone: { color: '#DBB98A', fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 16 },
  checkCount: { color: '#C8B7A3', fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 16 },
  track: { backgroundColor: '#413229', height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.kintsugi },
  resonanceActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 9 },
  checkAction: { alignSelf: 'flex-start', backgroundColor: '#342820', borderColor: '#594439' },
  reflectionXP: { color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 17 },
  deckHeader: { marginTop: 26, marginBottom: 13, gap: 5 },
  deckHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9, flexWrap: 'wrap' },
  collectionCount: { color: colors.kintsugi, fontFamily: fonts.sansMedium, fontSize: 11, lineHeight: 17 },
  deck: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  emptySlot: { flex: 1, minWidth: 0 },
  loading: { minHeight: 80, alignItems: 'center', justifyContent: 'center' },
});
