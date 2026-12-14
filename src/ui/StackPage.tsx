import { useRouter } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, compactFontScale, sizes, spacing, typography } from '../theme/tokens';
import { ArrowLeft } from './icons';
import { Page } from './primitives';

export function StackPage({ children, title, maxWidth = 540 }: PropsWithChildren<{ title: string; maxWidth?: number }>) {
  const router = useRouter();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable style={styles.back} accessibilityRole="button" accessibilityLabel="Back"
          onPress={() => router.canGoBack() ? router.back() : router.replace('/')}>
          <ArrowLeft color={colors.washi} size={sizes.navIcon} />
        </Pressable>
        <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={typography.screenTitle}>{title}</Text>
      </View>
      <Page maxWidth={maxWidth}>{children}</Page>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sumi },
  header: { width: '100%', flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm,
    minHeight: sizes.action, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  back: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
});
