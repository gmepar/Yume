import { useEffect, useRef, useState } from 'react';
import { Modal, PixelRatio, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { formatEntryDate, getDreamTitle } from '../features/journal/presentation';
import type { DreamEntry } from '../store/useYumeStore';
import { colors, compactFontScale, fonts, opacity, radii, sizes, spacing, stroke, typography } from '../theme/tokens';
import { Share2, X } from '../ui/icons';
import { Action } from '../ui/primitives';
import { DreamCover } from './DreamCover';

function postcardQuote(entry: DreamEntry) {
  const quote = (entry.analysis?.summary ?? entry.transcript ?? '').replace(/\s+/g, ' ').trim() || 'A dream saved for another morning.';
  if (quote.length <= 220) return quote;
  const clipped = quote.slice(0, 216);
  const breakAt = clipped.lastIndexOf(' ');
  return `${(breakAt > 160 ? clipped.slice(0, breakAt) : clipped).trimEnd()}…`;
}

export function ShareDreamModal({ entry, visible, onClose }: { entry: DreamEntry; visible: boolean; onClose: () => void }) {
  const cardRef = useRef<ViewInstance>(null);
  const cardSize = useRef({ width: 0, height: 0 });
  const sharing = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const title = getDreamTitle(entry);
  const date = formatEntryDate(entry, true);
  const quote = postcardQuote(entry);
  const omen = entry.analysis?.folklore_analysis.omen_type;
  const metadata = [date, entry.analysis?.map_biome].filter(Boolean).join(' · ');

  useEffect(() => {
    if (visible) setNotice('');
  }, [entry.id, visible]);

  function dismiss() {
    if (!sharing.current) onClose();
  }

  async function shareCard() {
    if (sharing.current) return;
    sharing.current = true;
    setBusy(true);
    setNotice('');

    try {
      try {
        const sharingModule = await import('expo-sharing');
        const card = cardRef.current;
        const { width, height } = cardSize.current;
        if (card && width > 0 && height > 0 && await sharingModule.isAvailableAsync()) {
          const { captureRef } = await import('react-native-view-shot');
          // ViewShot measures captures in points on iOS and in pixels on Android.
          const outputWidth = Platform.OS === 'ios' ? 960 / PixelRatio.get() : 960;
          const uri = await captureRef(card, {
            result: 'tmpfile',
            format: 'png',
            width: outputWidth,
            height: Math.round(outputWidth * height / width),
          });
          await sharingModule.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share your dream postcard' });
          return;
        }
      } catch {
        // Older development builds may be missing the capture or file sharing module.
      }

      await Share.share({ title, message: [title, quote, omen ? `${omen} omen` : '', 'Yume · 夢'].filter(Boolean).join('\n\n') });
    } catch {
      setNotice('Sharing is unavailable right now.');
    } finally {
      sharing.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={dismiss}>
      <SafeAreaProvider style={styles.overlay}>
        <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={dismiss} />
        <SafeAreaView pointerEvents="box-none" style={styles.sheetSpace} edges={['top', 'left', 'right']}>
          <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.toolbar}>
              <Text accessibilityRole="header" maxFontSizeMultiplier={compactFontScale} style={[typography.screenTitle, styles.toolbarTitle]}>Dream postcard</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close postcard" disabled={busy} onPress={dismiss}
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
                <X color={colors.stone} size={sizes.navIcon} strokeWidth={1.5} />
              </Pressable>
            </View>
            <ScrollView bounces={false} style={styles.scroll} contentInsetAdjustmentBehavior="never"
              showsVerticalScrollIndicator={false} contentContainerStyle={styles.preview}>
              <View
                ref={cardRef}
                collapsable={false}
                onLayout={(event) => { cardSize.current = event.nativeEvent.layout; }}
                style={styles.postcard}
              >
                <View style={styles.frame}>
                  <DreamCover entry={entry} style={styles.art} />
                  <View style={styles.copy}>
                    <Text maxFontSizeMultiplier={compactFontScale} style={styles.date}>{metadata}</Text>
                    <Text maxFontSizeMultiplier={compactFontScale} style={typography.screenTitle}>{title}</Text>
                    <Text style={styles.quote}>{quote}</Text>
                    {omen && <Text maxFontSizeMultiplier={compactFontScale} style={styles.omen}>{omen} omen</Text>}
                  </View>
                  <View style={styles.footer}>
                    <View style={styles.rule} />
                    <Text maxFontSizeMultiplier={compactFontScale} style={styles.signature}>Yume · 夢</Text>
                    <View style={styles.rule} />
                  </View>
                </View>
              </View>
            </ScrollView>
            <View style={styles.actions}>
              {notice ? <Text accessibilityLiveRegion="polite" style={typography.body}>{notice}</Text> : null}
              <Action icon={Share2} primary label={busy ? 'Preparing postcard…' : 'Share postcard'} disabled={busy} onPress={() => void shareCard()} />
            </View>
          </SafeAreaView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.scrim },
  sheetSpace: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexShrink: 1, alignSelf: 'center', width: '100%', maxWidth: 480, maxHeight: '100%', backgroundColor: colors.charcoal, borderTopWidth: stroke.hairline, borderColor: colors.hairline, borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card, paddingHorizontal: spacing.gutter, paddingTop: spacing.cardGap, gap: spacing.md },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.cardGap },
  toolbarTitle: { flexShrink: 1 },
  close: { width: sizes.iconButton, height: sizes.iconButton, borderRadius: radii.pill, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.ink },
  pressed: { opacity: opacity.pressed },
  scroll: { flexGrow: 0, flexShrink: 1 },
  preview: { alignItems: 'center', paddingBottom: spacing.section },
  actions: { gap: spacing.sm, paddingBottom: spacing.section },
  postcard: { width: '100%', maxWidth: 400, backgroundColor: colors.sumi, padding: spacing.sm, borderWidth: stroke.hairline, borderColor: colors.hairline, borderRadius: radii.card },
  frame: { borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.panel, overflow: 'hidden' },
  art: { aspectRatio: 16 / 10 },
  copy: { alignItems: 'flex-start', paddingHorizontal: spacing.gutter, paddingTop: spacing.gutter, gap: spacing.sm },
  date: { ...typography.label, ...typography.tabular },
  quote: typography.body,
  omen: { ...typography.label, marginTop: spacing.xs, paddingHorizontal: spacing.cardGap, paddingVertical: spacing.xs, borderColor: colors.hairline, borderWidth: stroke.hairline, borderRadius: radii.pill, color: colors.shuSoft, backgroundColor: colors.shuWash },
  footer: { paddingHorizontal: spacing.gutter, paddingVertical: spacing.gutter, flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap },
  rule: { height: stroke.hairline, flex: 1, backgroundColor: colors.hairline },
  signature: { ...typography.meta, color: colors.stone, fontFamily: fonts.serifBold },
});
