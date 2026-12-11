import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useDreamArtwork } from '../features/journal/useDreamArtwork';
import type { DreamEntry } from '../store/useYumeStore';
import { colors, opacity } from '../theme/tokens';
import { UkiyoCoverArt } from './UkiyoCoverArt';

export function DreamCover({ entry, scrim = false, style }: { entry: DreamEntry; scrim?: boolean; style?: StyleProp<ViewStyle> }) {
  const { uri, onArtworkError } = useDreamArtwork(entry);
  const [loadedUri, setLoadedUri] = useState<string>();
  const remoteVisible = !!uri && loadedUri === uri;

  return (
    <View pointerEvents="none" style={[styles.cover, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {!remoteVisible && (
        <UkiyoCoverArt
          id={entry.id}
          map_biome={entry.analysis?.map_biome}
          mood_score={entry.analysis?.mood_score}
          symbols={entry.analysis?.symbols}
          style={styles.layers}
        />
      )}
      {uri && (
        <Image
          key={uri}
          source={{ uri }}
          resizeMode="cover"
          fadeDuration={0}
          style={[styles.layers, !remoteVisible && styles.loading]}
          onLoad={() => setLoadedUri(uri)}
          onError={onArtworkError}
        />
      )}
      {scrim && (
        <View pointerEvents="none" style={styles.scrim}>
          <Svg width="100%" height="100%" viewBox="0 0 1 1" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="cover-fade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0" stopColor={colors.charcoal} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.sumi} stopOpacity={opacity.coverScrim} />
              </LinearGradient>
            </Defs>
            <Rect width="1" height="1" fill="url(#cover-fade)" />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 2, backgroundColor: colors.ink, overflow: 'hidden' },
  layers: { ...StyleSheet.absoluteFill, height: '100%', width: '100%', aspectRatio: undefined },
  loading: { opacity: 0 },
  scrim: { position: 'absolute', right: 0, bottom: 0, left: 0, height: '38%' },
});
