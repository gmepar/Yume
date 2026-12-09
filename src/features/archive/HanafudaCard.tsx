import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, fonts, opacity, radii, spacing, stroke, typography } from '../../theme/tokens';
import { RefreshCw } from '../../ui/icons';
import { HanafudaMotif, KintsugiCracks } from './HanafudaMotif';
import { getSymbolTier, type SymbolCard } from './symbolDeck';

function CardFront({ card, count }: { card: SymbolCard; count: number }) {
  const locked = count === 0;
  const tier = getSymbolTier(count);
  return (
    <View style={styles.front}>
      <View style={styles.artwork}>
        <HanafudaMotif id={card.id} locked={locked} />
      </View>
      <View style={styles.frontBody}>
        <Text style={[styles.cardTitle, locked && styles.lockedTitle]}>{card.label}</Text>
        {locked ? <Text style={styles.small}>Find in a dream</Text> : (
          <View style={styles.tierRow}>
            <Text style={[styles.small, tier.name === 'Kintsugi' && styles.goldText]}>{tier.name} · {count}×</Text>
            <RefreshCw size={14} color={colors.stone} strokeWidth={1.5} />
          </View>
        )}
      </View>
      {tier.name === 'Kintsugi' && <View pointerEvents="none" style={StyleSheet.absoluteFill}><KintsugiCracks /></View>}
    </View>
  );
}

export function HanafudaCard({ card, count, width }: { card: SymbolCard; count: number; width: number }) {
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
      <View accessible accessibilityLabel={`${card.label}. Locked. Appears after one dream with this symbol.`} style={[styles.card, { width }]}>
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
      style={({ pressed }) => [styles.card, { width }, tier.name === 'Kintsugi' && styles.goldEdge, pressed && styles.pressed]}
    >
      <Animated.View pointerEvents={flipped ? 'auto' : 'none'} style={[styles.back, backStyle]}>
        <View style={styles.tierRow}>
          <Text style={[styles.cardTitle, tier.name === 'Kintsugi' && styles.goldText]}>{tier.name}</Text>
          <RefreshCw size={14} color={colors.stone} strokeWidth={1.5} />
        </View>
        <View style={styles.progress}>
          <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }, tier.name === 'Kintsugi' && styles.goldFill]} /></View>
          <Text style={styles.small}>{progressLabel}</Text>
        </View>
        <ScrollView nestedScrollEnabled style={styles.readings} contentContainerStyle={styles.readingContent}>
          <View style={styles.reading}>
            <Text style={styles.readingLabel}>Psychology</Text>
            <Text style={styles.readingText}>{card.psychology}</Text>
          </View>
          <View style={styles.reading}>
            <Text style={styles.readingLabel}>Folklore</Text>
            <Text style={styles.readingText}>{card.folklore}</Text>
          </View>
        </ScrollView>
        {tier.name === 'Kintsugi' && <View pointerEvents="none" style={StyleSheet.absoluteFill}><KintsugiCracks /></View>}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, frontStyle]}>
        <CardFront card={card} count={count} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { aspectRatio: 2 / 3, borderRadius: radii.card, borderWidth: stroke.hairline, borderColor: colors.hairline, overflow: 'hidden' },
  front: { flex: 1, backgroundColor: colors.charcoal },
  goldEdge: { borderColor: colors.goldWash },
  artwork: { flex: 1, overflow: 'hidden', backgroundColor: colors.ink },
  frontBody: { gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.cardGap },
  cardTitle: { ...typography.cardTitle, fontFamily: fonts.sansSemiBold },
  lockedTitle: { color: colors.stone },
  tierRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs },
  goldText: { color: colors.kintsugi },
  small: { ...typography.meta, ...typography.tabular, color: colors.stone, flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  back: { flex: 1, gap: spacing.sm, padding: spacing.cardGap, backgroundColor: colors.charcoal },
  progress: { gap: spacing.xs },
  track: { height: 3, borderRadius: radii.pill, overflow: 'hidden', backgroundColor: colors.ink },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.stone },
  goldFill: { backgroundColor: colors.kintsugi },
  readings: { flex: 1, borderTopColor: colors.hairline, borderTopWidth: stroke.hairline },
  readingContent: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  reading: { gap: spacing.xs },
  readingLabel: { ...typography.label, color: colors.washi },
  readingText: { ...typography.meta, color: colors.stone },
});
