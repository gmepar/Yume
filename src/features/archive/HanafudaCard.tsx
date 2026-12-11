import { useState } from 'react';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { RefreshCw } from '../../ui/icons';
import { HanafudaMotif, KintsugiCracks } from './HanafudaMotif';
import { getSymbolTier, type SymbolCard } from './symbolDeck';

function CardFront({ card, count }: { card: SymbolCard; count: number }) {
  const locked = count === 0;
  const tier = getSymbolTier(count);
  return (
    <View style={styles.front}>
      <View pointerEvents="none" style={styles.artwork}>
        <HanafudaMotif id={card.id} locked={locked} />
      </View>
      <View style={styles.frontBody}>
        <Text maxFontSizeMultiplier={compactFontScale} style={[styles.cardTitle, locked && styles.lockedTitle]}>{card.label}</Text>
        <View style={styles.tierRow}>
          <Text maxFontSizeMultiplier={compactFontScale} style={[styles.small, tier.name === 'Kintsugi' && styles.goldText]}>{locked ? 'Locked' : `${tier.name} · ${count}×`}</Text>
          {locked ? <LockKeyhole size={14} color={colors.stone} strokeWidth={1.5} /> : <RefreshCw size={14} color={colors.stone} strokeWidth={1.5} />}
        </View>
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

  const locked = count === 0;
  const tier = getSymbolTier(count);
  const dreamCount = `${count} ${count === 1 ? 'dream' : 'dreams'}`;
  const progress = tier.next ? count / tier.next.target : 1;
  const progressLabel = tier.next ? `${count}/${tier.next.target} to ${tier.next.name}` : 'Highest tier reached';

  function flip() {
    const next = !flipped;
    setFlipped(next);
    const angle = next ? 180 : 0;
    rotation.value = reducedMotion ? angle : withTiming(angle, { duration: 370, easing: Easing.inOut(Easing.cubic) });
  }

  return (
    <View style={[styles.card, { width }, tier.name === 'Kintsugi' && styles.goldEdge]}>
      <Animated.View pointerEvents={flipped ? 'auto' : 'none'} accessibilityElementsHidden={!flipped}
        importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'} style={[styles.back, backStyle]}>
        <View style={styles.backHeader}>
          <Text maxFontSizeMultiplier={compactFontScale} style={[styles.cardTitle, styles.backTitle, tier.name === 'Kintsugi' && styles.goldText]}>{locked ? card.label : tier.name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Turn ${card.label} card over`} onPress={flip}
            style={({ pressed }) => [styles.flipButton, pressed && styles.pressed]}>
            <RefreshCw color={colors.washi} size={16} strokeWidth={1.5} />
          </Pressable>
        </View>
        {locked ? (
          <ScrollView nestedScrollEnabled style={styles.readings} contentContainerStyle={styles.readingContent}>
            <Text style={styles.readingLabel}>Unlock this card</Text>
            <Text style={styles.readingText}>Mention this symbol in a dream to collect its card.</Text>
          </ScrollView>
        ) : (
          <>
            <View style={styles.progress}>
              <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }, tier.name === 'Kintsugi' && styles.goldFill]} /></View>
              <Text maxFontSizeMultiplier={compactFontScale} style={styles.small}>{progressLabel}</Text>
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
          </>
        )}
        {tier.name === 'Kintsugi' && <View pointerEvents="none" style={StyleSheet.absoluteFill}><KintsugiCracks /></View>}
      </Animated.View>
      <Animated.View pointerEvents={flipped ? 'none' : 'auto'} accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'} style={[StyleSheet.absoluteFill, frontStyle]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${card.label}, ${locked ? 'locked' : `${tier.name}, ${dreamCount}`}`}
          accessibilityHint={locked ? 'Reveals how to collect this card' : 'Reveals the card’s meanings and progress'}
          onPress={flip} style={({ pressed }) => [styles.front, pressed && styles.pressed]}>
          <CardFront card={card} count={count} />
        </Pressable>
      </Animated.View>
    </View>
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
  backHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  backTitle: { flex: 1 },
  flipButton: { width: sizes.iconButton, height: sizes.iconButton, borderRadius: radii.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  goldText: { color: colors.kintsugi },
  small: { ...typography.meta, ...typography.tabular, color: colors.stone, flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  back: { flex: 1, gap: spacing.sm, padding: spacing.cardGap, backgroundColor: colors.charcoal },
  progress: { gap: spacing.xs },
  track: { height: 3, borderRadius: radii.pill, overflow: 'hidden', backgroundColor: colors.ink },
  fill: { height: '100%', borderRadius: radii.pill, backgroundColor: colors.stone },
  goldFill: { backgroundColor: colors.kintsugi },
  readings: { flex: 1, borderTopColor: colors.hairline, borderTopWidth: stroke.hairline },
  readingContent: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.section },
  reading: { gap: spacing.xs },
  readingLabel: { ...typography.label, color: colors.washi },
  readingText: { ...typography.meta, color: colors.stone },
});
