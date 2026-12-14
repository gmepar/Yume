import type { AudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { getAudio, observeCallActivity, setPlaybackMode } from './nativeAudio';

function createRingtone(source: number): AudioPlayer | undefined {
  try {
    return getAudio()?.createAudioPlayer(source);
  } catch {
    return undefined;
  }
}

export function useIncomingRingtone(source: number, enabled: boolean) {
  const stopCurrentTrack = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!enabled) return;
    const track = createRingtone(source);
    if (!track) return;
    let stopped = false;
    let fade: ReturnType<typeof setInterval> | undefined;

    const pause = () => {
      clearInterval(fade);
      try { track.pause(); } catch { /* An interrupted session may already be gone. */ }
    };

    const play = () => {
      if (stopped || AppState.currentState === 'background') return;
      clearInterval(fade);
      try {
        track.loop = true;
        track.volume = 0.06;
        track.play();
      } catch {
        pause();
        return;
      }

      const started = Date.now();
      fade = setInterval(() => {
        const elapsed = Date.now() - started;
        try {
          track.volume = Math.min(0.58, 0.06 + elapsed / 8_500);
          if (elapsed >= 4_500) clearInterval(fade);
        } catch {
          pause();
        }
      }, 120);
    };

    stopCurrentTrack.current = () => { stopped = true; pause(); };
    void setPlaybackMode().then(play).catch(pause);

    const unsubscribe = observeCallActivity((state) => {
      if (state === 'active') play();
      else pause();
    });

    return () => {
      stopped = true;
      unsubscribe();
      pause();
      try { track.remove(); } catch { /* Already released. */ }
      stopCurrentTrack.current = () => undefined;
    };
  }, [enabled, source]);

  return stopCurrentTrack;
}
