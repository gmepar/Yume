import { useEffect, useState } from 'react';
import type { DreamEntry } from '../../store/useYumeStore';
import { refreshDreamArtUrl } from '../analysis';

export function useDreamArtwork(entry: DreamEntry) {
  const [refreshed, setRefreshed] = useState<{ path: string; uri: string }>();
  const [failedUri, setFailedUri] = useState<string>();
  const { artPath, artUrl } = entry;
  const refreshedUri = refreshed?.path === artPath ? refreshed?.uri : undefined;
  const uri = refreshedUri ?? artUrl;

  useEffect(() => {
    if (!artPath || refreshedUri || (artUrl && failedUri !== artUrl)) return;
    let cancelled = false;
    void refreshDreamArtUrl(artPath).then((url) => {
      if (!cancelled && url) setRefreshed({ path: artPath, uri: url });
    }, () => undefined);
    return () => { cancelled = true; };
  }, [artPath, artUrl, failedUri, refreshedUri]);

  return { uri: uri === failedUri ? undefined : uri, onArtworkError: () => setFailedUri(uri) };
}
