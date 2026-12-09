import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, fonts } from '../../theme/tokens';
import { RefreshCw } from '../../ui/icons';
import { HanafudaMotif, KintsugiCracks } from './HanafudaMotif';
import { getSymbolTier, type SymbolCard } from './symbolDeck';

function CardFront({ card, count }: { card: SymbolCard; count: number }) {
  const locked = count === 0;
  const tier = getSymbolTier(count);
  return (
    <View style={[styles.front, locked && styles.lockedFace, tier.name === 'Kintsugi' && styles.goldEdge]}>
      <View style={styles.artwork}>
        <HanafudaMotif id={card.id} locked={locked} />
      </View>
      <View style={styles.frontBody}>
        <Text style={[styles.cardTitle, locked && styles.lockedTitle]}>{card.label}</Text>
        {locked ? <Text style={styles.lockedHint}>Find this symbol in a dream</Text> : (
          <>
            <View style={styles.frontMeta}>
              <Text style={[styles.tierText, tier.name === 'Gin' && styles.silverText, tier.name === 'Kintsugi' && styles.goldText]}>{tier.name}</Text>
              <Text style={styles.mutedText}>{count}×</Text>
            </View>
            <View style={styles.flipHint}><RefreshCw size={13} color={colors.stone} strokeWidth={1.5} /><Text style={styles.mutedText}>View meanings</Text></View>
          </>
        )}
      </View>
      {tier.name === 'Kintsugi' && <View pointerEvents="none" style={StyleSheet.absoluteFill}><KintsugiCracks /></View>}
    </View>
  );
}

export function HanafudaCard({ card, count }: { card: SymbolCard; count: number }) {
  const [flipped, setFlipped] = useState(false);
  const rotation = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const frontStyle = useAnimatedStyle(() => ({
    opacity: rotation.value < 90 ? 1 : 0,
    transform: [{ perspective: 760 }, { rotateY: `${rotation.value}deg` }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    opacity: rotation.value >= 90 ? 1 : 0,
    transform: [{ perspective: 760 }, { rotateY: `${rotation.value - 180}deg` }],
  }));

  if (count === 0) {
    return (
      <View accessible accessibilityLabel={`${card.label}. Locked. Appears after one dream with this symbol.`} style={styles.card}>
        <CardFront card={card} count={count} />
      </View>
    );
  }

  const tier = getSymbolTier(count);
  const dreamCount = `${count} ${count === 1 ? 'dream' : 'dreams'}`;
  const progress = tier.next ? count / tier.next.target : 1;
  const progressLabel = tier.next ? `${count}/${tier.next.target} to ${tier.next.name}` : 'Highest tier reached';
  const accessibilityLabel = flipped
    ? `${card.label}, ${tier.name}, ${dreamCount}. ${progressLabel}. Psychology. ${card.psychology} Folklore. ${card.folklore}`
    : `${card.label}, ${tier.name}, ${dreamCount}`;

  function flip() {
    const next = !flipped;
    setFlipped(next);
    const angle = next ? 180 : 0;
    rotation.value = reducedMotion ? angle : withTiming(angle, { duration: 370, easing: Easing.inOut(Easing.cubic) });
  }

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={flipped ? 'Return to the illustrated side' : 'Reveal the card’s meanings and progress'}
      accessibilityState={{ expanded: flipped }}
      onPress={flip}
      style={styles.card}
    >
      <Animated.View style={[styles.back, tier.name === 'Kintsugi' && styles.goldEdge, backStyle]}>
        <View style={styles.backHeading}>
          <Text style={styles.backTitle}>{card.label}</Text>
          <Text style={[styles.tierText, tier.name === 'Gin' && styles.silverText, tier.name === 'Kintsugi' && styles.goldText]}>{tier.name} · {count}×</Text>
        </View>
        <View style={styles.progress}>
          <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }, tier.name === 'Kintsugi' && styles.goldFill]} /></View>
          <Text style={styles.mutedText}>{progressLabel}</Text>
        </View>
        <View style={styles.reading}>
          <Text style={[styles.readingLabel, styles.psychologyLabel]}>Psychology</Text>
          <Text style={styles.readingText}>{card.psychology}</Text>
        </View>
        <View style={styles.reading}>
          <Text style={styles.readingLabel}>Folklore</Text>
          <Text style={styles.readingText}>{card.folklore}</Text>
        </View>
        {tier.name === 'Kintsugi' && <View pointerEvents="none" style={StyleSheet.absoluteFill}><KintsugiCracks /></View>}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, frontStyle]}>
        <CardFront card={card} count={count} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: 0, minHeight: 286 },
  front: { flex: 1, padding: 7, backgroundColor: colors.charcoal, borderRadius: 11, borderColor: '#514339', borderWidth: 1, overflow: 'hidden' },
  lockedFace: { borderColor: colors.hairline },
  goldEdge: { borderColor: '#9D7D48' },
  artwork: { flex: 1, minHeight: 146, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.ink },
  frontBody: { minHeight: 89, gap: 5, padding: 7, paddingTop: 9 },
  cardTitle: { color: colors.washi, fontFamily: fonts.serifBold, fontSize: 20, lineHeight: 25 },
  lockedTitle: { color: '#ADA193' },
  lockedHint: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.stone },
  frontMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  tierText: { color: '#DAA189', fontFamily: fonts.sansSemiBold, fontSize: 10, lineHeight: 14, letterSpacing: 0.75, textTransform: 'uppercase' },
  silverText: { color: '#C2C8CA' },
  goldText: { color: '#DDB975' },
  mutedText: { color: colors.stone, fontFamily: fonts.sansMedium, fontSize: 10.5, lineHeight: 15 },
  flipHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  back: { flex: 1, justifyContent: 'center', gap: 11, padding: 12, backgroundColor: colors.charcoal, borderColor: '#514339', borderWidth: 1, borderRadius: 11, overflow: 'hidden' },
  backHeading: { gap: 3 },
  backTitle: { color: colors.washi, fontFamily: fonts.serifBold, fontSize: 21, lineHeight: 26 },
  progress: { gap: 4 },
  track: { height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: '#3C322B' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: '#B5614E' },
  goldFill: { backgroundColor: colors.kintsugi },
  reading: { gap: 2, paddingTop: 6, borderTopColor: colors.hairline, borderTopWidth: StyleSheet.hairlineWidth },
  readingLabel: { color: '#D3AD71', fontFamily: fonts.sansSemiBold, fontSize: 10, lineHeight: 15, letterSpacing: 0.8, textTransform: 'uppercase' },
  psychologyLabel: { color: '#8CA3AF' },
  readingText: { color: '#D6CCBA', fontFamily: fonts.sans, fontSize: 11, lineHeight: 16 },
});
