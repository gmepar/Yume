import { createAudioPlayer } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { isDreamCloudEnabled, synthesizeDreamSpeech, type DreamPersona } from '../analysis';

function removeSpeechFile(uri: string) {
  try {
    if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    if (uri.startsWith('file:')) new File(uri).delete();
  } catch {
    // Temporary speech files can also be reclaimed by the OS.
  }
}

function playVoiceFile(uri: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      removeSpeechFile(uri);
      resolve(false);
      return;
    }

    let settled = false;
    const player = createAudioPlayer(uri, { updateInterval: 100, keepAudioSessionActive: true });
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) finish(true);
    });
    const timeout = setTimeout(() => finish(false), 14_000);
    function abort() {
      finish(false);
    }
    function finish(played: boolean) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      subscription.remove();
      player.remove();
      removeSpeechFile(uri);
      resolve(played);
    }

    signal.addEventListener('abort', abort, { once: true });
    try {
      player.volume = 0.8;
      player.play();
    } catch {
      finish(false);
    }
  });
}

function speakOnDevice(message: string, language: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timeout = setTimeout(stop, 12_000);
    function finish() {
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      resolve();
    }
    function stop() {
      finish();
      void Speech.stop().catch(() => undefined);
    }
    signal.addEventListener('abort', stop, { once: true });
    try {
      Speech.speak(message, {
        language,
        pitch: 0.89,
        rate: Platform.OS === 'ios' ? 0.84 : 0.88,
        volume: 0.78,
        onDone: finish,
        onStopped: finish,
        onError: finish,
      });
    } catch {
      finish();
    }
  });
}

export async function speakDream(
  { message, language, persona, demo }: { message: string; language: string; persona: DreamPersona; demo: boolean },
  signal: AbortSignal,
) {
  const baseLanguage = language.toLowerCase().split('-')[0];

  if (baseLanguage !== 'en' && isDreamCloudEnabled && !demo && !signal.aborted) {
    const uri = await synthesizeDreamSpeech({ message, language, persona }).catch(() => undefined);
    if (uri) {
      try {
        if (await playVoiceFile(uri, signal)) return;
      } catch {
        removeSpeechFile(uri);
      }
    }
  }

  const locale = language.length > 2 ? language : baseLanguage === 'en' ? 'en-US' : baseLanguage === 'ka' ? 'ka-GE' : language;
  await speakOnDevice(message, locale, signal);
}
