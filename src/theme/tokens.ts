import { Platform, StyleSheet, type TextStyle } from 'react-native';

export const colors = {
  navigation: '#121318',
  outline: 'rgba(244, 240, 232, 0.14)',
  sumi: '#0E0F12',
  charcoal: '#15171C',
  ink: '#1C1F26',
  hairline: 'rgba(244, 240, 232, 0.08)',
  washi: '#F4F0E8',
  stone: '#9E998E',
  muted: '#68645D',
  shu: '#C44D3B',
  shuSoft: '#E78170',
  shuWash: 'rgba(196, 77, 59, 0.15)',
  ai: '#8FA9B7',
  koke: '#88A18B',
  kintsugi: '#C8A055',
  goldWash: 'rgba(200, 160, 85, 0.14)',
  scrim: 'rgba(14, 15, 18, 0.76)',
  frost: 'rgba(21, 23, 28, 0.96)',
} as const;

export let fonts = {
  serif: 'ShipporiMincho_400Regular',
  serifBold: 'ShipporiMincho_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
};

export const spacing = {
  xs: 4,
  sm: 8,
  cardGap: 12,
  md: 16,
  gutter: 20,
  card: 18,
  section: 24,
  xl: 32,
  xxl: 48,
  scrollBottom: 96,
} as const;

export const radii = { card: 20, panel: 14, pill: 999 } as const;
export const sizes = { action: 54, iconButton: 44, navIcon: 20, tabBar: 60 } as const;
export const compactFontScale = 1.2;
export const opacity = { pressed: 0.74, disabled: 0.48, coverScrim: 0.42 } as const;
export const stroke = { hairline: 1 } as const;

const makeTypography = () => StyleSheet.create({
  display: { fontFamily: fonts.serif, fontSize: 42, lineHeight: 52, letterSpacing: -1.25, color: colors.washi },
  screenTitle: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 34, letterSpacing: -0.45, color: colors.washi },
  cardTitle: { fontFamily: fonts.serifBold, fontSize: 18, lineHeight: 26, color: colors.washi },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 23, color: colors.stone },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.stone },
  meta: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 18, color: colors.stone, fontVariant: ['tabular-nums'] },
  tabular: { fontVariant: ['tabular-nums'] },
} satisfies Record<string, TextStyle>);

export let typography = makeTypography();

// Called before mounting the navigator when bundled font loading fails or stalls.
export function applySystemFonts() {
  const serif = Platform.OS === 'ios' ? 'Georgia' : 'serif';
  const sans = Platform.OS === 'ios' ? 'System' : 'sans-serif';
  fonts = { serif, serifBold: serif, sans, sansMedium: sans, sansSemiBold: sans };
  typography = makeTypography();
}
