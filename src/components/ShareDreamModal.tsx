import { useEffect, useRef, useState } from 'react';
import { Modal, PixelRatio, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatEntryDate, getDreamTitle } from '../features/journal/presentation';
import type { DreamEntry } from '../store/useYumeStore';
import { colors, fonts } from '../theme/tokens';
import { Share2, X } from '../ui/icons';
import { Action, pageText } from '../ui/primitives';
import { DreamCover } from './DreamCover';

function postcardQuote(entry: DreamEntry) {
  const quote = (entry.analysis?.summary ?? entry.transcript ?? '').replace(/\s+/g, ' ').trim() || 'A dream saved for another morning.';
  if (quote.length <= 220) return quote;
  const clipped = quote.slice(0, 216);
  const breakAt = clipped.lastIndexOf(' ');
  return `${(breakAt > 160 ? clipped.slice(0, breakAt) : clipped).trimEnd()}…`;
}

export function ShareDreamModal({ entry, visible, onClose }: { entry: DreamEntry; visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <Pressable aria-hidden style={StyleSheet.absoluteFill} onPress={dismiss} />
        <View style={[styles.sheet, { paddingBottom: Math.max(18, insets.bottom) }]} accessibilityViewIsModal>
          <View style={styles.toolbar}>
            <Text accessibilityRole="header" style={pageText.section}>Dream postcard</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close postcard" disabled={busy} onPress={dismiss} style={styles.close}>
              <X color={colors.stone} size={19} strokeWidth={1.5} />
            </Pressable>
          </View>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.preview}>
            <View
              ref={cardRef}
              collapsable={false}
              onLayout={(event) => { cardSize.current = event.nativeEvent.layout; }}
              style={styles.postcard}
            >
              <View style={styles.frame}>
                <DreamCover entry={entry} style={styles.art} />
                <View style={styles.copy}>
                  <Text style={styles.date}>{metadata}</Text>
                  <Text numberOfLines={3} style={styles.title}>{title}</Text>
                  <Text style={styles.quote}>{quote}</Text>
                  {omen && <Text style={styles.omen}>{omen} omen</Text>}
                </View>
                <View style={styles.footer}>
                  <View style={styles.rule} />
                  <Text style={styles.signature}>Yume · 夢</Text>
                  <View style={styles.rule} />
                </View>
              </View>
            </View>
          </ScrollView>
          {notice ? <Text accessibilityLiveRegion="polite" style={pageText.body}>{notice}</Text> : null}
          <Action icon={Share2} primary label={busy ? 'Preparing postcard…' : 'Share postcard'} disabled={busy} onPress={() => void shareCard()} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#12100ECC' },
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 460, maxHeight: '92%', backgroundColor: colors.charcoal, borderTopWidth: 1, borderColor: '#4A4034', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 12, gap: 12 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { minWidth: 44, minHeight: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.ink },
  preview: { alignItems: 'center' },
  postcard: { width: '100%', maxWidth: 385, backgroundColor: '#1B1815', padding: 10, borderWidth: 1, borderColor: '#65513A', borderRadius: 12 },
  frame: { borderColor: '#5B4731', borderWidth: StyleSheet.hairlineWidth, borderRadius: 5, overflow: 'hidden' },
  art: { aspectRatio: 1.42 },
  copy: { alignItems: 'flex-start', paddingHorizontal: 19, paddingTop: 19, gap: 10 },
  date: { color: '#C7A774', fontFamily: fonts.sansMedium, fontSize: 10, letterSpacing: 0.7 },
  title: { color: colors.washi, fontFamily: fonts.serif, fontSize: 30, lineHeight: 39 },
  quote: { color: '#C7B8A4', fontFamily: fonts.sans, fontSize: 13, lineHeight: 21 },
  omen: { marginTop: 3, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 6, transform: [{ rotate: '-3deg' }], borderColor: colors.shu, borderWidth: 1, borderRadius: 3, color: '#E58C78', backgroundColor: '#37231E', fontFamily: fonts.sansSemiBold, fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.6 },
  footer: { paddingHorizontal: 19, paddingVertical: 17, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { height: StyleSheet.hairlineWidth, flex: 1, backgroundColor: '#675437' },
  signature: { color: '#DEBF8C', fontFamily: fonts.serifBold, fontSize: 15 },
});
