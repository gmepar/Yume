import { memo, useEffect } from 'react';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop, Text } from 'react-native-svg';
import { colors } from '../../theme/tokens';
import { realmHeight, realmRegions, realmWidth, type RealmRegion } from './layout';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

function grainPath(seed: number, count: number) {
  let state = seed;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return Array.from({ length: count }, () => {
    const x = Math.round(random() * realmWidth);
    const y = Math.round(random() * realmHeight);
    return `M${x} ${y}l${random() * 4 + 0.4} ${random() * 1.6 - 0.8}`;
  }).join(' ');
}

function contourPath(radiusX: number, radiusY: number, phase: number) {
  const points = Array.from({ length: 60 }, (_, index) => {
    const theta = index / 60 * 2 * Math.PI;
    const edge = 1 + 0.045 * Math.sin(theta * 3 + phase) + 0.07 * Math.cos(theta * 5 - phase);
    return `${(Math.cos(theta) * radiusX * edge).toFixed(1)} ${(Math.sin(theta) * radiusY * edge).toFixed(1)}`;
  });
  return `M${points.join(' L')}Z`;
}

const softGrain = grainPath(12753, 670);
const darkGrain = grainPath(72541, 680);
const contours = realmRegions.map((_, index) =>
  Array.from({ length: 5 }, (_, step) => contourPath(109 + 11 * step, 73 + 9 * step, 0.55 * index + 0.16 * step)),
);

function Landmark({ biome }: { biome: RealmRegion['biome'] }) {
  switch (biome) {
    case 'Forest':
      return (
        <G transform="translate(0,-44)">
          <Path d="M-102 55 -43 -29 -24 -9 -8 -34 10 -14 48 -63 107 43 79 38 45 5 10 42 -11 27 -29 40 -47 14 -88 58Z" fill="#3D4832" fillOpacity={0.55} />
          <Path d="M-113 56 -44 -29 -25 -9 M-22 16 48 -63 108 45 M-50 65 -13 28 9 50 45 5 71 29" fill="none" strokeWidth={1.5} />
          <Path d="M-78 49 l-16 26h12l-10 13h28l-10 -13h11Z M48 46l-14 23h10l-8 10h25l-8 -10h9Z M78 38l-16 29h12L62 81h31L82 67h13Z" fill="#687255" fillOpacity={0.65} strokeWidth={0.8} />
        </G>
      );
    case 'Sky':
      return (
        <G transform="translate(0,-32)" fill="none">
          <Circle cx={54} cy={-24} r={37} fill="#CAB494" fillOpacity={0.38} strokeWidth={1.2} />
          <Path d="M-104 10c33 -15 71 -15 94 -1s68 11 103 -1 M-104 21c42 -12 65 -9 87 5s67 11 93 -4 M-118 42q39 -25 85 -10t85 6 M10 -12q49 9 84 -1" strokeWidth={1.7} />
          <Path d="M-71 -32q9 -7 16 0 8 -5 14 1 M-38 -43q8 -7 17 1 8 -5 14 1" strokeWidth={2.3} strokeLinecap="round" />
        </G>
      );
    case 'Ocean':
      return (
        <G transform="translate(3,-35)">
          <Path d="M-120 31c27 6 46 -9 65 -23 18 -16 41 -37 70 -23 19 9 25 25 38 25 16 0 22 -15 30 -16 16 -3 26 4 36 18v39h-239Z" fill="#3C515C" fillOpacity={0.46} strokeWidth={1.2} />
          <Path d="M-112 30c28 5 47 -14 64 -26 22 -18 39 -24 53 -10 15 19 29 41 58 38 21 -2 37 -14 51 -12 M-111 42c46 1 72 -25 92 -23 23 2 34 31 65 32 26 1 42 -8 67 -18 M-107 57c38 -4 61 -12 90 -9 26 3 43 21 74 19 26 -2 38 -9 62 -13 M-55 2q38 -36 63 -18 13 8 20 24" fill="none" strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M-46 13q17 -24 34 -21 M-51 11q7 -24 20 -29 M-39 9q25 -25 38 -10" fill="none" stroke="#B2B8AE" strokeWidth={1.7} />
        </G>
      );
    case 'City':
      return (
        <G transform="translate(0,-31)" fill="none">
          <Path d="M-80 55v-35h29v35 M-69 20V6l14 14 M63 59V10h36v44 M75 17v30 M85 17v30 M-118 57h227" strokeWidth={1.3} />
          <Path d="M-36 49h73l-12 -11v-21h-49v21Z M-46 17q17 -5 27 -17h39q9 11 26 17Z M-38 -3q19 -3 25 -15h28q10 13 24 15Z M-24 -20q23 -9 24 -27 3 19 24 27Z" fill="#6F5140" fillOpacity={0.68} strokeWidth={1.9} />
          <Path d="M0 50V34 M-23 23h48 M-16 37h9 M9 37h9" strokeWidth={1.6} />
        </G>
      );
    case 'Labyrinth':
      return (
        <G transform="translate(0,-35)" fill="none">
          <Path d="M-106 49v-70h28v42h23v-20h22 M-113 57h38v-13h35 M112 52h-37V21h-35 M111 42V-7H72v30H48 M-73 -23h25v15 M80 -12v-23h-48" strokeWidth={1.3} opacity={0.64} />
          <Path d="M-35 53l6 -68m64 68 -6 -68M-44 3h88M-49 -20Q0 -10 49 -20 M-54 -26Q0 -14 54 -26 M0 -14V3" stroke="#AC604D" strokeWidth={5} strokeLinecap="round" />
          <Path d="M-30 54h-13m72 0h13 M-8 54v-9h17v9" strokeWidth={1.7} />
        </G>
      );
    case 'Void':
      return (
        <G transform="translate(0,-33)" fill="none">
          <Path d="M-108 36c44 -35 98 -35 134 -4s92 -2 96 -15 M-98 47c47 -27 73 -22 108 -2s72 -1 95 -7 M-79 58q52 -16 86 3t80 -11" strokeWidth={1.4} />
          <Path d="M15 -58c-25 15 -32 44 -14 63 17 18 49 12 62 -11 -28 13 -48 -3 -48 -25 0 -8 3 -19 7 -29Z" fill="#B9AA99" fillOpacity={0.36} strokeWidth={1} />
          <Circle cx={-53} cy={-9} r={2.5} fill={colors.kintsugi} fillOpacity={0.6} />
          <Circle cx={80} cy={-20} r={2} fill={colors.kintsugi} fillOpacity={0.6} />
          <Circle cx={-38} cy={-37} r={1.6} fill="#B9AA99" />
        </G>
      );
  }
}

const RegionMark = memo(function RegionMark({ region, index, count, faded }: {
  region: RealmRegion;
  index: number;
  count: number;
  faded: boolean;
}) {
  const size = Math.min(55, Math.sqrt(count) * 8);
  const growth = useSharedValue(size);
  useEffect(() => { growth.value = withTiming(size, { duration: 500 }); }, [growth, size]);
  const wash = useAnimatedProps(() => ({ rx: 95 + growth.value, ry: 59 + growth.value * 0.71 }));
  const rim = useAnimatedProps(() => ({ rx: 101 + growth.value, ry: 66 + growth.value * 0.71 }));

  return (
    <G x={region.x} y={region.y} opacity={faded ? 0.38 : 1}>
      <AnimatedEllipse animatedProps={wash} fill={region.ink} fillOpacity={count ? 0.12 : 0.065} />
      {contours[index]?.map((line, step) => (
        <Path key={line} d={line} fill="none" stroke={region.ink} strokeOpacity={0.17 - step * 0.021} strokeWidth={1.25} />
      ))}
      {count > 0 && <AnimatedEllipse animatedProps={rim} fill="none" stroke={region.ink} strokeOpacity={0.35} strokeWidth={1.1} strokeDasharray="2 4" />}
      <G stroke={region.ink} opacity={0.74}>
        <Landmark biome={region.biome} />
      </G>
      <Text x={0} y={33} textAnchor="middle" fontFamily="serif" fontSize={99} fill={region.ink} opacity={0.30}>
        {region.watermark}
      </Text>
      <Text x={0} y={127} textAnchor="middle" fontFamily="serif" fontSize={24} fill={colors.washi} fillOpacity={0.82} letterSpacing={3}>
        {region.biome.toUpperCase()}
      </Text>
      <Line x1={-17} x2={17} y1={140} y2={140} stroke={colors.kintsugi} strokeWidth={1} strokeOpacity={0.45} />
    </G>
  );
});

export const RealmTopography = memo(function RealmTopography({ width, height, counts, filter }: {
  width: number;
  height: number;
  counts: ReadonlyMap<RealmRegion['biome'], number>;
  filter: RealmRegion['biome'] | 'All';
}) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${realmWidth} ${realmHeight}`} accessible={false}>
      <Defs>
        <LinearGradient id="realm-paper" x1="3%" y1="0%" x2="95%" y2="95%">
          <Stop offset="0" stopColor={colors.ink} />
          <Stop offset="0.55" stopColor={colors.charcoal} />
          <Stop offset="1" stopColor={colors.sumi} />
        </LinearGradient>
      </Defs>
      <Rect width={realmWidth} height={realmHeight} fill="url(#realm-paper)" />
      <Path d={softGrain} stroke={colors.washi} strokeWidth={1.35} strokeOpacity={0.12} fill="none" />
      <Path d={darkGrain} stroke={colors.sumi} strokeWidth={2} strokeOpacity={0.27} fill="none" />
      <Rect x={17} y={17} width={726} height={986} rx={7} fill="none" stroke={colors.washi} strokeOpacity={0.16} strokeWidth={1.1} />
      <Path d="M24 82V24h59m594 0h59v58m0 856v58h-59m-594 0H24v-58" fill="none" stroke={colors.kintsugi} strokeOpacity={0.36} strokeWidth={1.5} />
      <Path d="M518 -56c-2 115 -184 129 -159 238 24 103 123 127 104 207-17 70-179 74-157 172s183 134 163 233c-16 77-119 126-90 248M527 -52c-1 117-183 124-157 222 24 90 133 129 105 218-22 78-181 89-156 172s174 126 161 233c-10 81-117 125-90 249" fill="none" stroke="#8D8578" strokeWidth={1.3} strokeOpacity={0.18} />
      <Path d="M31 360C128 313 206 376 285 366c77-10 114-72 204-74 70-2 86 41 244 20M26 370c106-40 163 26 262 10s121-77 208-76c77 0 103 46 235 18M24 668c112 19 191 -48 268 -42 93 7 144 77 253 61 75-11 113-38 186-44M22 677c111 16 190-38 256-40 85-1 150 70 266 62 83-5 132-49 189-45" fill="none" stroke="#A7977E" strokeOpacity={0.15} strokeWidth={1.6} />
      <Path d="M68 947h77m-38 -36v72m-19 -54 39 36m-39 0 39-36" fill="none" stroke={colors.kintsugi} strokeOpacity={0.49} strokeWidth={1.2} />
      <Circle cx={107} cy={947} r={25} fill="none" stroke={colors.kintsugi} strokeOpacity={0.36} strokeWidth={1} />
      <Path d="M107 899l6 19-6 -5-6 5Z" fill={colors.kintsugi} opacity={0.66} />
      <Text x={107} y={891} textAnchor="middle" fill={colors.kintsugi} fontFamily="serif" fontSize={12} opacity={0.72}>N</Text>
      <Path d="M630 956h59v-38h-59Z m6 -5 1 -27 46 2-1 27Z" fill="none" stroke="#9C5441" strokeWidth={2} strokeOpacity={0.63} />
      <Text x={659} y={946} textAnchor="middle" fill="#C3886E" fontFamily="serif" fontSize={21} opacity={0.75}>夢</Text>
      {realmRegions.map((region, index) => (
        <RegionMark key={region.biome} region={region} index={index} count={counts.get(region.biome) ?? 0} faded={filter !== 'All' && filter !== region.biome} />
      ))}
    </Svg>
  );
});
