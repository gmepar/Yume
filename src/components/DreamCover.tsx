import { useState } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useDreamArtwork } from '../features/journal/useDreamArtwork';
import type { DreamEntry } from '../store/useYumeStore';
import { colors } from '../theme/tokens';
import { UkiyoCoverArt } from './UkiyoCoverArt';

export function DreamCover({ entry, style }: { entry: DreamEntry; style?: StyleProp<ViewStyle> }) {
  const { uri, onArtworkError } = useDreamArtwork(entry);
  const [loadedUri, setLoadedUri] = useState<string>();
  const remoteVisible = !!uri && loadedUri === uri;

  return (
    <View style={[styles.cover, style]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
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
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 2, backgroundColor: colors.ink, overflow: 'hidden' },
  layers: { ...StyleSheet.absoluteFill, height: '100%', width: '100%', aspectRatio: undefined },
  loading: { opacity: 0 },
});
