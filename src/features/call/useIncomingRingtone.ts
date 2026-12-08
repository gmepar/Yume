import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

export function useIncomingRingtone(source: number, enabled: boolean) {
  const stopCurrentTrack = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!enabled) return;
    // Use the browser's playback promise to handle autoplay blocking gracefully.
    const webPlayer = Platform.OS === 'web' ? new Audio(Asset.fromModule(source).uri) : undefined;
    const nativePlayer = Platform.OS === 'web' ? undefined : createAudioPlayer(source);
    const player = webPlayer ?? nativePlayer;
    if (!player) return;
    const track = player;
    let stopped = false;
    let fade: ReturnType<typeof setInterval> | undefined;

    function pause() {
      clearInterval(fade);
      track.pause();
    }

    function play() {
      if (stopped || AppState.currentState === 'background') return;
      clearInterval(fade);
      track.loop = true;
      track.volume = 0.06;
      void Promise.resolve(track.play()).catch(() => undefined);

      const started = Date.now();
      fade = setInterval(() => {
        const elapsed = Date.now() - started;
        track.volume = Math.min(0.58, 0.06 + elapsed / 8_500);
        if (elapsed >= 4_500) clearInterval(fade);
      }, 120);
    }

    stopCurrentTrack.current = pause;
    if (webPlayer) {
      play();
    } else {
      void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).then(play).catch(() => undefined);
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') play();
      else pause();
    });

    return () => {
      stopped = true;
      subscription.remove();
      pause();
      if (webPlayer) {
        webPlayer.removeAttribute('src');
        webPlayer.load();
      }
      nativePlayer?.remove();
      stopCurrentTrack.current = () => undefined;
    };
  }, [enabled, source]);

  return stopCurrentTrack;
}
