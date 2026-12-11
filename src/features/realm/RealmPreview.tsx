import ArrowRight from 'lucide-react-native/icons/arrow-right';
import X from 'lucide-react-native/icons/x';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DreamCover } from '../../components/DreamCover';
import type { DreamEntry } from '../../store/useYumeStore';
import { colors, compactFontScale, opacity, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { Action } from '../../ui/primitives';
import { entryStatusLabel, formatEntryDate, getDreamTitle } from '../journal/presentation';

export function RealmPreview({ entry, onClose, onOpen }: {
  entry: DreamEntry;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const reducedMotion = useReducedMotion();
  const omen = entry.analysis?.folklore_analysis?.omen_type;
  const summary = entry.analysis?.summary;

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <SafeAreaProvider>
        <Pressable accessible={false} onPress={onClose} style={styles.scrim} />
        <SafeAreaView style={styles.modalFrame} edges={['top', 'left', 'right']} pointerEvents="box-none">
          <Animated.View entering={reducedMotion ? undefined : SlideInDown.duration(260)} style={styles.sheet} accessibilityViewIsModal>
            <SafeAreaView style={styles.safeArea} edges={['bottom']}>
              <View style={styles.toolbar}>
                <Text maxFontSizeMultiplier={compactFontScale} style={styles.kicker}>{entry.analysis?.map_biome ?? 'Void'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close dream preview" onPress={onClose}
                  style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
                  <X color={colors.washi} size={sizes.navIcon} strokeWidth={1.5} />
                </Pressable>
              </View>
              <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false} keyboardShouldPersistTaps="handled">
                <DreamCover entry={entry} style={styles.art} />
                <View style={styles.copy}>
                  <View style={styles.metadata}>
                    <Text style={typography.meta}>{formatEntryDate(entry, true)}</Text>
                    <Text style={styles.stamp}>{omen ? `${omen} omen` : entryStatusLabel[entry.status]}</Text>
                  </View>
                  <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={typography.screenTitle}>{getDreamTitle(entry)}</Text>
                  {summary ? <Text numberOfLines={2} style={typography.body}>{summary}</Text> : null}
                </View>
              </ScrollView>
              <View style={styles.footer}>
                <Action label="Read Full Dream" onPress={() => onOpen(entry.id)} icon={ArrowRight} primary />
              </View>
            </SafeAreaView>
          </Animated.View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalFrame: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheet: { maxWidth: 520, maxHeight: '92%', width: '100%', alignSelf: 'center', backgroundColor: colors.charcoal, borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card, borderTopWidth: stroke.hairline, borderTopColor: colors.hairline, overflow: 'hidden' },
  safeArea: { flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.section, gap: spacing.md },
  toolbar: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, paddingBottom: spacing.cardGap, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  kicker: { ...typography.label, flexShrink: 1 },
  close: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink },
  closePressed: { opacity: opacity.pressed },
  art: { borderRadius: radii.panel, aspectRatio: 16 / 10 },
  copy: { gap: spacing.sm },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  stamp: { ...typography.meta, color: colors.washi, backgroundColor: colors.ink, borderRadius: radii.pill, borderWidth: stroke.hairline, borderColor: colors.hairline, paddingHorizontal: spacing.cardGap, paddingVertical: spacing.xs },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: spacing.cardGap, paddingBottom: spacing.md, borderTopWidth: stroke.hairline, borderTopColor: colors.hairline },
});
