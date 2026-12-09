import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { colors, stroke } from '../../theme/tokens';

export function MoonDial({ size, pulsing }: { size: number; pulsing: boolean }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (pulsing && !reduceMotion) {
      pulse.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
    } else {
      pulse.value = withTiming(0, { duration: 300 });
    }
    return () => cancelAnimation(pulse);
  }, [pulse, pulsing, reduceMotion]);

  const outerRing = useAnimatedStyle(() => ({
    opacity: 0.48 + pulse.value * 0.44,
    transform: [{ scale: 0.95 + pulse.value * 0.08 }],
  }));
  const innerRing = useAnimatedStyle(() => ({
    opacity: 0.8 - pulse.value * 0.23,
    transform: [{ scale: 0.99 + pulse.value * 0.035 }],
  }));

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Animated.View style={[styles.ring, outerRing, { margin: size * 0.028, borderRadius: size / 2 }]} />
      <Animated.View style={[styles.ring, innerRing, { margin: size * 0.107, borderRadius: size / 2 }]} />
      <Svg width={size} height={size} viewBox="0 0 280 280">
        <Defs>
          <RadialGradient id="moon-halo" cx="50%" cy="50%" r="50%">
            <Stop offset="0.52" stopColor={colors.stone} stopOpacity={0.15} />
            <Stop offset="1" stopColor={colors.stone} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="moon-ink" cx="31%" cy="27%" r="79%">
            <Stop offset="0" stopColor={colors.washi} />
            <Stop offset="0.58" stopColor={colors.stone} />
            <Stop offset="1" stopColor={colors.muted} />
          </RadialGradient>
          <ClipPath id="moon-form">
            <Circle cx={140} cy={140} r={56} />
          </ClipPath>
        </Defs>
        <Circle cx={140} cy={140} r={102} fill="url(#moon-halo)" />
        <Circle cx={140} cy={140} r={83} fill="none" stroke={colors.stone} strokeOpacity={0.19} strokeWidth={0.7} />
        <Path d="M29 151a111 111 0 0 1 40-95m138 172a112 112 0 0 0 39-56" fill="none" stroke={colors.stone} strokeOpacity={0.39} strokeWidth={0.7} />
        <G clipPath="url(#moon-form)">
          <Circle cx={140} cy={140} r={56} fill="url(#moon-ink)" />
          <Path d="M87 113c17 6 19 25 42 22s38-27 69-14v-36H91z" fill={colors.washi} opacity={0.17} />
          <Path d="M87 105c19-7 22 15 39 13s21-15 46-16c12 0 22 4 27 11" fill="none" stroke={colors.washi} strokeOpacity={0.29} strokeWidth={1.1} />
          <Path d="M83 137c25-13 42 17 70 10 21-5 24-21 47-21l1 18c-24-3-24 20-47 24-30 5-46-24-72-16z" fill={colors.ink} opacity={0.33} />
          <Path d="M84 161c31-12 39 16 66 13 18-2 27-11 49-7m-106 9c24-3 35 14 58 8 14-4 27-11 41-9" fill="none" stroke={colors.washi} strokeOpacity={0.37} strokeWidth={1.1} />
          <Path d="M111 190c15-13 21-9 34-5 15 5 27-3 38-5l-3 19-61 3z" fill={colors.ink} opacity={0.48} />
          {Array.from({ length: 32 }, (_, index) => (
            <Circle
              key={index}
              cx={86 + (index * 37) % 109}
              cy={85 + (index * 53) % 110}
              r={index % 5 === 0 ? 1.4 : 0.6}
              fill={index % 4 ? colors.washi : colors.ink}
              opacity={0.14 + (index % 6) * 0.038}
            />
          ))}
        </G>
        <Circle cx={140} cy={140} r={55.5} fill="none" stroke={colors.washi} strokeOpacity={0.51} strokeWidth={0.9} />
        <Circle cx={203} cy={73} r={1.8} fill={colors.washi} opacity={0.73} />
        <Circle cx={70} cy={206} r={1.2} fill={colors.stone} opacity={0.65} />
        <Circle cx={234} cy={167} r={1} fill={colors.stone} opacity={0.66} />
        <Circle cx={52} cy={111} r={0.9} fill={colors.stone} opacity={0.51} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { ...StyleSheet.absoluteFill, borderWidth: stroke.hairline, borderColor: colors.hairline },
});
