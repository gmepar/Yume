import { createAudioPlayer, setIsAudioActiveAsync } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { synthesizeDreamSpeech } from '../analysis';

// Expo exposes names and identifiers, so prefer known installed female voices.
const FEMALE_VOICE = /(?:^|[\s:._-])(?:female|samantha|ava|allison|susan|nicky|joelle|serena|kate|fiona|martha|shelley|emily|emma|amy|zira|hazel|aria|jenny|libby|sonia|en-us-x-tpf-local|en-gb-x-gba-local)(?=$|[\s:._-])/i;
let selectedVoice: Speech.Voice | undefined;
let voiceDiscovery: Promise<void> | undefined;

export function warmDeviceVoice() {
  voiceDiscovery ??= Speech.getAvailableVoicesAsync().then((voices) => {
    const english = voices.filter(({ identifier, language }) => /^(en-US|en-GB)$/i.test(language) && !/-network$/i.test(identifier));
    const preferred = english.filter(({ name, identifier }) => FEMALE_VOICE.test(`${name} ${identifier}`));
    selectedVoice = preferred.find(({ quality }) => quality === Speech.VoiceQuality.Enhanced)
      ?? preferred[0]
      ?? english.find(({ language }) => language.toLowerCase() === 'en-us')
      ?? english[0];
  }).catch(() => { voiceDiscovery = undefined; });
  return voiceDiscovery;
}

function removeSpeechFile(uri: string) {
  try {
    if (uri.startsWith('file:')) new File(uri).delete();
  } catch {
    // The operating system can reclaim the cached clip first.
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
    let started = false;
    const player = createAudioPlayer(uri, { updateInterval: 100, keepAudioSessionActive: true });
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.playing) started = true;
      if (status.didJustFinish) finish(true);
    });
    const startup = setTimeout(() => { if (!started) finish(false); }, 1_600);
    const timeout = setTimeout(() => finish(started), 12_000);
    function abort() {
      finish(false);
    }
    function finish(played: boolean) {
      if (settled) return;
      settled = true;
      clearTimeout(startup);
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

function speakWithVoice(message: string, signal: AbortSignal, voice?: Speech.Voice): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }

    let started = false;
    let stopping = false;
    let settled = false;
    const timeout = setTimeout(stop, Math.max(12_000, message.length * 115));
    function finish(played: boolean) {
      if (settled || stopping) return;
      settled = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', stop);
      resolve(played);
    }
    function stop() {
      if (settled || stopping) return;
      stopping = true;
      void Speech.stop().catch(() => undefined).finally(() => {
        stopping = false;
        finish(started);
      });
    }
    signal.addEventListener('abort', stop, { once: true });
    try {
      Speech.speak(message, {
        language: voice?.language ?? (Platform.OS === 'android' ? 'en' : 'en-US'),
        voice: voice?.identifier,
        pitch: 1.02,
        rate: 0.88,
        volume: 0.78,
        useApplicationAudioSession: true,
        onStart: () => { started = true; },
        onDone: () => finish(true),
        onStopped: () => finish(started),
        onError: () => finish(started),
      });
    } catch {
      finish(started);
    }
  });
}

export function createCallVoice(cloud: boolean) {
  const controller = new AbortController();
  const available = new Map<string, string>();
  const pending = new Map<string, Promise<void>>();

  function prepare(message: string) {
    if (!cloud || controller.signal.aborted) return;
    const previous = pending.get(message);
    if (previous) return previous;
    const request = synthesizeDreamSpeech(message, controller.signal).then((uri) => {
      if (!uri) return;
      if (controller.signal.aborted) removeSpeechFile(uri);
      else available.set(message, uri);
    }).catch(() => undefined);
    pending.set(message, request);
    return request;
  }

  async function speak(message: string, waitForCloud = 0) {
    if (controller.signal.aborted) return;
    await setIsAudioActiveAsync(true).catch(() => undefined);
    const request = pending.get(message);
    if (request && waitForCloud && !available.has(message)) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([request, new Promise<void>((resolve) => { timeout = setTimeout(resolve, waitForCloud); })]);
      clearTimeout(timeout);
    }
    if (controller.signal.aborted) return;

    const uri = available.get(message);
    if (uri) {
      available.delete(message);
      if (await playVoiceFile(uri, controller.signal).catch(() => { removeSpeechFile(uri); return false; })) return;
    }

    const installed = selectedVoice;
    const spoke = await speakWithVoice(message, controller.signal, installed);
    if (!spoke && installed && !controller.signal.aborted) await speakWithVoice(message, controller.signal);
  }

  return {
    prepare,
    speak,
    close() {
      controller.abort();
      available.forEach(removeSpeechFile);
      available.clear();
    },
  };
}
