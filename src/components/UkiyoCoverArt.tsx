import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { DreamBiome } from '../features/analysis';
import { colors } from '../theme/tokens';

const palettes = {
  Ocean: { night: '#252D36', horizon: '#827762', far: '#46525A', near: '#222D36', mist: '#C8B99B' },
  Forest: { night: '#262E2C', horizon: '#87816A', far: '#4A5850', near: '#242E29', mist: '#C8C2A7' },
  City: { night: '#332A31', horizon: '#9C725A', far: '#63504A', near: '#33292B', mist: '#DEB998' },
  Sky: { night: '#333D4E', horizon: '#9A8C80', far: '#5B6978', near: '#333D4B', mist: '#E0CBB0' },
  Labyrinth: { night: '#392D2B', horizon: '#9B7659', far: '#6B5146', near: '#352B28', mist: '#E5BF92' },
  Void: { night: '#282830', horizon: '#73736E', far: '#484953', near: '#25252C', mist: '#BCB7AA' },
} satisfies Record<DreamBiome, { night: string; horizon: string; far: string; near: string; mist: string }>;

type UkiyoCoverArtProps = {
  id: string;
  map_biome?: DreamBiome;
  mood_score?: number;
  symbols?: readonly string[];
  style?: StyleProp<ViewStyle>;
};

const emptySymbols: readonly string[] = [];

function seededRandom(key: string) {
  let seed = 2166136261;
  for (let index = 0; index < key.length; index += 1) {
    seed = Math.imul(seed ^ key.charCodeAt(index), 16777619);
  }
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function ridge(random: () => number, shore: number, rise: number) {
  const points = Array.from({ length: 15 }, (_, index) => {
    const x = index * 28 - 16;
    const slope = Math.sin(index * 0.96) * rise * 0.4;
    return `${x} ${(shore + slope - random() * rise).toFixed(1)}`;
  });
  return `M${points.join('L')}L390 220H-16Z`;
}

function printDetails(id: string, biome: DreamBiome, mood: number, symbols: readonly string[]) {
  const random = seededRandom(`${id}|${biome}|${mood}|${[...symbols].sort().join('|')}`);
  const moonX = (random() < 0.5 ? 92 : 244) + random() * 27;
  const moonY = 42 + random() * 16;
  const radius = 21 + random() * 14;
  const nearY = biome === 'Sky' ? 176 : 146;

  const grain = Array.from({ length: 410 }, () => {
    const x = (random() * 362).toFixed(1);
    const y = (random() * 204).toFixed(1);
    return `M${x} ${y}h${(0.2 + random() * 1.2).toFixed(1)}`;
  }).join('');

  const flecks = Array.from({ length: 92 }, () => {
    const x = (random() * 360).toFixed(1);
    const y = (random() * 200).toFixed(1);
    return `M${x} ${y}l${(0.25 + random()).toFixed(1)} .25`;
  }).join('');

  return {
    moonX, moonY, radius, grain, flecks,
    farRidge: ridge(random, biome === 'Sky' ? 157 : 103, 27),
    middleRidge: ridge(random, nearY - 13, 19),
    nearRidge: ridge(random, nearY + 12, 11),
    stipple: Array.from({ length: 19 }, () => ({
      x: moonX + (random() - 0.5) * radius * 2,
      y: moonY + (random() - 0.5) * radius * 2,
      r: 0.7 + random() * 4,
    })),
    trees: Array.from({ length: 26 }, (_, index) => ({
      x: index * 14 + random() * 7 - 6,
      y: 155 + random() * 24,
      height: 10 + random() * 42,
    })),
    ripples: Array.from({ length: 24 }, (_, index) => {
      const y = 125 + index * 3.3 + random() * 1.6;
      const x = random() * 360 - 44;
      const span = 37 + random() * 91;
      return `M${x.toFixed(1)} ${y.toFixed(1)}q${(span * 0.5).toFixed(1)} ${(-1 - random() * 6).toFixed(1)} ${span.toFixed(1)} -1`;
    }).join(''),
  };
}

type PrintDetails = ReturnType<typeof printDetails>;

function Foreground({ biome, print }: { biome: DreamBiome; print: PrintDetails }) {
  if (biome === 'Ocean') {
    return (
      <G>
        <Path d="M-10 161Q43 134 100 155T223 149T373 142V210H-10Z" fill="#293943" />
        <Path d="M-10 183Q62 149 122 175T237 173T371 158V204H-10Z" fill="#1E2A32" />
        <Path d={print.ripples} fill="none" stroke="#B1AB92" opacity={0.4} strokeWidth={0.58} />
        <Path d="M-6 170C24 166 50 149 68 150C82 150 88 157 88 161C72 157 61 166 56 172C89 160 117 161 140 172M191 190Q243 173 293 183Q324 188 360 174" fill="none" stroke="#A8AD99" opacity={0.64} strokeWidth={1.2} />
        <Path d={`M${print.moonX - 16} 137h35m-42 7h46m-58 8h69m-51 8h31m-42 11h55`} stroke="#D7B783" opacity={0.36} strokeWidth={0.7} />
      </G>
    );
  }

  if (biome === 'Forest') {
    return (
      <G>
        {print.trees.map(({ x, y, height }, index) => (
          <G key={index} transform={`translate(${x} ${y}) scale(${height / 35})`} opacity={index % 3 ? 0.94 : 0.66}>
            <Path d="M0 -37l-6 12h3l-7 11h4l-10 10h14v7h4v-7h14L6 -14h4L3 -25h3Z" fill={index % 3 ? '#202A26' : '#39443A'} />
            <Path d="M0 -31v27m-10 -1 9 -5m-6 -6 6 -4" stroke="#B2A480" opacity={0.28} strokeWidth={0.58} />
          </G>
        ))}
        <Path d="M0 178Q64 165 131 184T224 179T360 172V201H0Z" fill="#1D2723" />
        <Path d="M0 185Q47 171 91 183T168 190" fill="none" stroke="#B0A481" opacity={0.38} strokeWidth={0.7} />
      </G>
    );
  }

  if (biome === 'City') {
    return (
      <G fill="#2D2426">
        <Path d="M-7 184v-32h19l-16 -5 20 -7 16 -12 13 11 30 8-12 5v32h13v-21h17l-20-5 35-18 34 18-16 5v21h15v-44h17l-22 -6 41 -21 41 21-23 6v44h20v-25h18l-19 -5 36-18 32 18-18 5v25h12v-38h14l-14-5 32-16 32 16-17 5v38h17v28H-7Z" />
        <Path d="M149 134q24 0 42-13 17 13 41 13m-23 5h-39M81 158q21 0 42-13 18 12 41 13" fill="none" stroke="#B29677" strokeWidth={0.83} opacity={0.56} />
        <Path d="M25 167h6v9h-6Zm21 0h5v6h-5Zm59 0h7v9h-7Zm75-11h5v11h-5Zm12 0h6v11h-6Zm59 14h6v8h-6Zm58-7h5v12h-5Z" fill="#C38C5F" opacity={0.75} />
        <Path d="M0 189h360m-351 4h112m97 0h108" stroke="#A48F74" strokeWidth={0.45} opacity={0.5} />
      </G>
    );
  }

  if (biome === 'Sky') {
    return (
      <G>
        <Path d="M-4 97C51 114 94 79 137 88s87 33 127 15c36-16 79-13 106-10M-20 121c62 27 115-13 161-5s62 17 124 14 80-26 120-19" fill="none" stroke="#EDDAC0" strokeWidth={3.2} opacity={0.24} />
        <Path d="M30 155q62-22 97-6t81 8t116-3M209 89q8-10 16-2 9-9 18-8m-61 13q5-6 11-1 4-6 9-5m38 12q6-5 13 2 6-5 11-4" fill="none" stroke="#D0C5B1" strokeWidth={0.86} opacity={0.62} />
      </G>
    );
  }

  if (biome === 'Labyrinth') {
    return (
      <G>
        <Path d="M107 201l41-52h69l43 52M122 194h119m-111-11h102m-90-11h84m-76-10h60" fill="none" stroke="#B39A76" opacity={0.56} strokeWidth={0.8} />
        <Path d="M135 93h12l-5 75h-10Zm87 0h-11l5 75h10ZM126 117h106v8H126Zm50-21h10v22h-10Z" fill="#85483B" />
        <Path d="M119 85q63 18 117-1l5 8q-61 23-127 1Z" fill="#BE5946" />
        <Path d="M115 82q60 17 126-1l3 6q-64 21-133 1Z" fill="#292324" />
        <Path d="M121 93q56 15 113-1m-98 29 4-17m82 15-3-17" stroke="#E3AD7F" opacity={0.64} strokeWidth={0.75} fill="none" />
      </G>
    );
  }

  return (
    <G>
      <Path d="M-10 166C45 181 56 155 111 163s74 30 122 21 79-35 136-27v45H-10Z" fill="#212128" />
      <Path d="M-20 169c70 15 93-11 138-2 53 10 57 29 115 23 46-4 75-30 142-22m-393 8c67 16 103-9 141-1 54 12 73 31 115 19 32-10 57-16 91-17" fill="none" stroke="#AEA69A" opacity={0.38} strokeWidth={0.6} />
    </G>
  );
}

export function UkiyoCoverArt({
  id, map_biome: biome = 'Void', mood_score: mood = 5, symbols = emptySymbols, style,
}: UkiyoCoverArtProps) {
  const palette = palettes[biome] ?? palettes.Void;
  const print = useMemo(() => printDetails(id, biome, mood, symbols), [id, biome, mood, symbols]);
  const paleMoon = mood >= 7 || biome === 'Ocean' || biome === 'Sky';

  return (
    <View style={[styles.art, style]} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Svg width="100%" height="100%" viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="ink-sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={palette.night} />
            <Stop offset="0.71" stopColor={palette.horizon} />
            <Stop offset="1" stopColor={palette.near} />
          </LinearGradient>
          <ClipPath id="moon-paper">
            <Circle cx={print.moonX} cy={print.moonY} r={print.radius} />
          </ClipPath>
        </Defs>
        <Rect width={360} height={200} fill="url(#ink-sky)" />
        <Circle cx={print.moonX} cy={print.moonY} r={print.radius} fill={paleMoon ? '#E6CCA0' : colors.shu} opacity={0.91} />
        <G clipPath="url(#moon-paper)">
          {print.stipple.map(({ x, y, r }, index) => <Circle key={index} cx={x} cy={y} r={r} fill={palette.night} opacity={0.075} />)}
          <Path d={print.grain} stroke={palette.night} opacity={0.29} strokeWidth={0.55} />
        </G>
        <Path d={print.farRidge} fill={palette.far} opacity={0.83} />
        <Path d="M-10 106Q47 104 90 113T170 114T259 104T375 109L375 114Q334 115 288 117T202 123T93 118T-10 111Z" fill={palette.mist} opacity={0.23} />
        <Path d="M-6 97q57 7 91 3t81 4t108 1t96-2m-381 19q43-8 89 2t98-3t103-2t96 1" fill="none" stroke={palette.mist} opacity={0.32} strokeWidth={0.75} />
        <Path d={print.middleRidge} fill={palette.near} opacity={0.91} />
        <Path d={print.nearRidge} fill="#1A1D1E" opacity={0.83} />
        <Ellipse cx={189} cy={144} rx={180} ry={5} fill={palette.mist} opacity={0.08} />
        <Foreground biome={biome} print={print} />
        {mood >= 8 && (
          <G fill="none" stroke={colors.kintsugi} strokeWidth={0.65} opacity={0.85}>
            <Path d="M9 174l12-2 7-7 16 1 7-4 17 2 12-3 17 6 19-2m168 18 13-8 15 1 12-6 20 1 11-6 13 2" />
            <Path d="M28 165l-3-7 7-3m48 6 4-7 8-3m220 25-4-6 9-4" opacity={0.53} />
          </G>
        )}
        <Path d={print.grain} stroke="#EFE0BD" opacity={0.21} strokeWidth={0.56} />
        <Path d={print.flecks} stroke="#191715" opacity={0.48} strokeWidth={0.65} />
        <Rect x={5} y={5} width={350} height={190} fill="none" stroke="#E4C999" opacity={0.16} strokeWidth={0.5} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { width: '100%', aspectRatio: 1.8, backgroundColor: colors.ink, overflow: 'hidden' },
});
