import { useEffect, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { DreamEntry } from '../../store/useYumeStore';
import { refreshDreamArtUrl } from '../analysis';
import { getDreamArtwork } from './presentation';

export function useDreamArtwork(entry: DreamEntry) {
  const [refreshed, setRefreshed] = useState<ImageSourcePropType | null>();
  const [artworkFailed, setArtworkFailed] = useState(false);
  const { artPath, artUrl } = entry;

  useEffect(() => {
    if (!artPath || (artUrl && !artworkFailed)) return;
    let cancelled = false;
    void refreshDreamArtUrl(artPath).then((url) => {
      if (!cancelled) setRefreshed(url ? { uri: url } : null);
    }, () => {
      if (!cancelled) setRefreshed(null);
    });
    return () => { cancelled = true; };
  }, [artPath, artUrl, artworkFailed]);

  function onArtworkError() {
    if (refreshed) setRefreshed(null);
    else setArtworkFailed(true);
  }

  return { artwork: refreshed ?? (artworkFailed ? undefined : getDreamArtwork(entry)), onArtworkError };
}
