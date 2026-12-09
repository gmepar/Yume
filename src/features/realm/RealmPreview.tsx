import ArrowRight from 'lucide-react-native/icons/arrow-right';
import X from 'lucide-react-native/icons/x';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DreamCover } from '../../components/DreamCover';
import type { DreamEntry } from '../../store/useYumeStore';
import { colors, fonts } from '../../theme/tokens';
import { Action } from '../../ui/primitives';
import type { DreamOmen } from '../analysis';
import { entryStatusLabel, formatEntryDate, getDreamTitle } from '../journal/presentation';

const omenColors: Record<DreamOmen, string> = {
  Positive: '#DBB779',
  Warning: '#E9907D',
  Neutral: '#BCB0A1',
  Transformative: '#C9AED7',
};

export function RealmPreview({ entry, onClose, onOpen }: {
  entry: DreamEntry;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const reducedMotion = useReducedMotion();
  const omen = entry.analysis?.folklore_analysis?.omen_type;
  const summary = entry.analysis?.summary;

  return (
    <Modal visible transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.modalFrame}>
        <Pressable accessible={false} onPress={onClose} style={styles.scrim} />
        <Animated.View entering={reducedMotion ? undefined : SlideInDown.duration(260)} style={styles.sheet} accessibilityViewIsModal>
          <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.content} bounces={false}>
              <View style={styles.toolbar}>
                <Text style={styles.kicker}>{entry.analysis?.map_biome ?? 'Void'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close dream preview" onPress={onClose}
                  style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
                  <X color={colors.washi} size={20} strokeWidth={1.4} />
                </Pressable>
              </View>
              <DreamCover entry={entry} style={styles.art} />
              <View style={styles.copy}>
                <Text style={styles.date}>{formatEntryDate(entry, true)}</Text>
                <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>{getDreamTitle(entry)}</Text>
                <View style={[styles.stamp, omen && { borderColor: omenColors[omen] }]}>
                  <Text style={[styles.stampLabel, omen && { color: omenColors[omen] }]}>{omen ? `${omen} omen` : entryStatusLabel[entry.status]}</Text>
                </View>
                {summary ? <Text numberOfLines={2} style={styles.summary}>{summary}</Text> : null}
              </View>
              <Action label="Read Full Dream" onPress={() => onOpen(entry.id)} icon={ArrowRight} primary />
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalFrame: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 8, 6, 0.76)' },
  sheet: { maxWidth: 560, maxHeight: '94%', width: '100%', alignSelf: 'center', backgroundColor: colors.charcoal, borderTopLeftRadius: 19, borderTopRightRadius: 19, borderTopWidth: 1, borderTopColor: '#6C5034', overflow: 'hidden' },
  safeArea: { flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 18, gap: 13 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontFamily: fonts.sansSemiBold, fontSize: 10.5, lineHeight: 16, color: colors.kintsugi, letterSpacing: 1.5, textTransform: 'uppercase' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.ink },
  closePressed: { backgroundColor: '#393027' },
  art: { borderRadius: 9, maxHeight: 195 },
  copy: { alignItems: 'flex-start', gap: 7 },
  date: { fontFamily: fonts.sansMedium, color: colors.stone, fontSize: 11, lineHeight: 16 },
  title: { fontFamily: fonts.serifBold, color: colors.washi, fontSize: 30, lineHeight: 38, letterSpacing: -0.4 },
  stamp: { borderWidth: 1, borderColor: '#574739', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4 },
  stampLabel: { fontFamily: fonts.sansSemiBold, fontSize: 10, lineHeight: 14, textTransform: 'uppercase', letterSpacing: 0.7, color: colors.stone },
  summary: { fontFamily: fonts.sans, color: colors.stone, fontSize: 13, lineHeight: 19 },
});
