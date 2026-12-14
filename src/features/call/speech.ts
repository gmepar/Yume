import { createAudioPlayer, setIsAudioActiveAsync } from 'expo-audio';
import { File } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { synthesizeDreamSpeech } from '../analysis';
import { getVoicePreferences } from './voicePreferences';

const FEMALE_VOICE = /(?:^|[\s:._-])(?:female|samantha|ava|allison|susan|nicky|joelle|serena|kate|fiona|martha|shelley|emily|emma|amy|zira|hazel|aria|jenny|libby|sonia|en-us-x-tpf-local|en-gb-x-gba-local)(?=$|[\s:._-])/i;
let voiceDiscovery: Promise<Speech.Voice[]> | undefined;
const network = /network|neural|online/i;

function score(voice: Speech.Voice) {
  const name = voice.identifier + ' ' + voice.name;
  return (/en-(?:us-x-(?:tpf|sfg)|gb-x-(?:rjs|gba))-network/i.test(name) ? 120 : 0)
    + (network.test(name) ? 70 : 0)
    + (voice.quality === 'Enhanced' ? 60 : 0)
    + (FEMALE_VOICE.test(name) ? 20 : 0)
    + (/^en[-_](US|GB)/i.test(voice.language) ? 10 : 0);
}

export function rankEnglishVoices(voices: Speech.Voice[]) {
  return voices.filter(({ language }) => /^en(?:[-_]|$)/i.test(language))
    .sort((a, b) => score(b) - score(a) || a.identifier.localeCompare(b.identifier));
}

export function warmDeviceVoice() {
  voiceDiscovery ??= Speech.getAvailableVoicesAsync().then(rankEnglishVoices).catch(() => {
    voiceDiscovery = undefined;
    return [];
  });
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
    let fade: ReturnType<typeof setInterval> | undefined;
    const player = createAudioPlayer(uri, { updateInterval: 100, keepAudioSessionActive: true });
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.playing && !started) {
        started = true;
        let tick = 0;
        fade = setInterval(() => {
          player.volume = 0.1 + ++tick * 0.085;
          if (tick >= 8) clearInterval(fade);
        }, 30);
      }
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
      clearInterval(fade);
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      subscription.remove();
      player.remove();
      removeSpeechFile(uri);
      resolve(played);
    }

    signal.addEventListener('abort', abort, { once: true });
    try {
      player.volume = 0.1;
      player.setPlaybackRate(getVoicePreferences().pace === 'normal' ? 1.12 : 0.96);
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
        pitch: 0.94,
        rate: getVoicePreferences().pace === 'calm' ? 0.84 : 1,
        volume: 0.78,
        useApplicationAudioSession: true,
        onStart: () => { started = true; },
        onDone: () => finish(true),
        onStopped: () => finish(started),
        onError: () => finish(false),
      });
    } catch {
      finish(started);
    }
  });
}

export function createCallVoice(cloud: boolean) {
  const controller = new AbortController();
  const { voiceId } = getVoicePreferences();
  const available = new Map<string, string>();
  const pending = new Map<string, Promise<void>>();

  function prepare(message: string) {
    if (!cloud || voiceId || controller.signal.aborted) return;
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

  async function speak(message: string, waitForCloud = 3200) {
    if (controller.signal.aborted) return false;
    const devices = warmDeviceVoice();
    prepare(message);
    await setIsAudioActiveAsync(true).catch(() => undefined);
    const request = pending.get(message);
    if (request && waitForCloud && !available.has(message)) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([request, new Promise<void>((resolve) => { timeout = setTimeout(resolve, waitForCloud); })]);
      clearTimeout(timeout);
    }
    if (controller.signal.aborted) return false;

    const uri = available.get(message);
    if (uri) {
      available.delete(message);
      if (await playVoiceFile(uri, controller.signal).catch(() => { removeSpeechFile(uri); return false; })) return true;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const voices = await Promise.race([devices, new Promise<Speech.Voice[]>((resolve) => {
      timer = setTimeout(() => resolve([]), 1500);
    })]);
    clearTimeout(timer);
    const installed = voices.find((voice) => voice.identifier === voiceId) ?? voices[0];
    const spoke = await speakWithVoice(message, controller.signal, installed);
    if (spoke || !installed || controller.signal.aborted) return spoke;
    const local = voices.find((v) => v !== installed && !network.test(v.identifier + ' ' + v.name));
    return speakWithVoice(message, controller.signal, local);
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
