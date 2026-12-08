import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function useIncomingRingtone(source: number, enabled: boolean) {
  const stopCurrentTrack = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!enabled) return;
    const track = createAudioPlayer(source);
    let stopped = false;
    let fade: ReturnType<typeof setInterval> | undefined;

    const pause = () => {
      clearInterval(fade);
      track.pause();
    };

    const play = () => {
      if (stopped || AppState.currentState === 'background') return;
      clearInterval(fade);
      track.loop = true;
      track.volume = 0.06;
      track.play();

      const started = Date.now();
      fade = setInterval(() => {
        const elapsed = Date.now() - started;
        track.volume = Math.min(0.58, 0.06 + elapsed / 8_500);
        if (elapsed >= 4_500) clearInterval(fade);
      }, 120);
    };

    stopCurrentTrack.current = pause;
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).then(play).catch(() => undefined);

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') play();
      else pause();
    });

    return () => {
      stopped = true;
      subscription.remove();
      pause();
      track.remove();
      stopCurrentTrack.current = () => undefined;
    };
  }, [enabled, source]);

  return stopCurrentTrack;
}
