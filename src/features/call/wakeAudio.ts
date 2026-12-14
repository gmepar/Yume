import type { AudioRecorder } from 'expo-audio';
import { transcribeDream } from '../analysis';
import { cancelDeviceSpeech, listenForDeviceSpeech, observeDeviceSpeech, stopDeviceSpeech, type SpeechUpdate } from './deviceSpeech';
import { getAudio, playbackMode, setPlaybackMode } from './nativeAudio';

// Allocate a native recorder only for an authorized cloud turn, never during render.
export function createCloudRecorder() {
  try {
    const audio = getAudio();
    if (!audio) return;
    const { Platform } = require('react-native') as typeof import('react-native');
    const { android, ios, web, ...preset } = audio.RecordingPresets.HIGH_QUALITY;
    const platform = Platform.OS === 'ios' ? ios : android;
    return new audio.AudioModule.AudioRecorder({ ...preset, ...platform, numberOfChannels: 1, isMeteringEnabled: true });
  } catch {
    return undefined;
  }
}

type TurnResult = {
  text: string;
  audioUri?: string;
  error?: 'silence' | 'cancelled' | 'permission' | 'unavailable' | 'failed';
};

export type VoiceTurn = {
  result: Promise<TurnResult>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
};

export function discardRecording(uri: string) {
  try {
    const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
    if (!fileSystem) return;
    const file = new fileSystem.File(uri);
    if (file.exists) file.delete();
  } catch {
    // The operating system can reclaim the temporary file first.
  }
}

export function captureDeviceTurn(onUpdate: (update: SpeechUpdate) => void): VoiceTurn {
  const subscription = observeDeviceSpeech(onUpdate);
  return {
    result: listenForDeviceSpeech().finally(() => subscription.remove()),
    stop: stopDeviceSpeech,
    cancel: cancelDeviceSpeech,
  };
}

export function captureCloudTurn(recorder: AudioRecorder | undefined, silenceMs: number, onLevel: (level: number) => void, onThinking: () => void): VoiceTurn {
  const request = new AbortController();
  let stopRequested = false;
  let stopMeter: (() => void) | undefined;

  function stop() {
    stopRequested = true;
    stopMeter?.();
  }

  function monitorSpeech(recorder: AudioRecorder) {
    return new Promise<boolean>((resolve, reject) => {
      let heard = false;
      let loudFrames = 0;
      const started = Date.now();
      let lastSpeech = started;
      const timer = setInterval(() => {
        try {
          const { isRecording, metering } = recorder.getStatus();
          if (!isRecording) {
            finish();
            return;
          }
          const now = Date.now();
          const power = metering ?? -160;
          onLevel(Math.max(0, Math.min(1, (power + 60) / 42)));
          loudFrames = power > -44 ? loudFrames + 1 : 0;
          if (loudFrames >= 2) {
            heard = true;
            lastSpeech = now;
          }
          // The hosted transcriber receives a single clip, so keep recording across pauses.
          if (now - started >= 180_000 || (heard ? now - lastSpeech >= silenceMs : now - started >= 12_000)) finish();
        } catch (error) {
          clearInterval(timer);
          reject(error);
        }
      }, 120);
      function finish() {
        clearInterval(timer);
        resolve(heard);
      }
      stopMeter = finish;
      if (stopRequested) finish();
    });
  }

  async function capture(): Promise<TurnResult> {
    let prepared = false;
    let recordingMode = false;
    let uri: string | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const audio = getAudio();
      if (!audio || !recorder) return { text: '', error: 'unavailable' };
      await audio.setAudioModeAsync({ ...playbackMode, allowsRecording: true });
      recordingMode = true;
      if (stopRequested) return { text: '', error: 'silence' };
      await recorder.prepareToRecordAsync();
      prepared = true;
      if (stopRequested) return { text: '', error: 'silence' };

      recorder.record();
      const heard = await monitorSpeech(recorder);
      await recorder.stop();
      prepared = false;
      uri = recorder.uri ?? undefined;
      await setPlaybackMode();
      recordingMode = false;
      if (request.signal.aborted) return { text: '', error: 'cancelled' };
      if (!heard || !uri) return { text: '', error: 'silence' };

      onThinking();
      timeout = setTimeout(() => request.abort(), 12_000);
      const canceled = new Promise<null>((resolve) => {
        request.signal.addEventListener('abort', () => resolve(null), { once: true });
      });
      const transcription = await Promise.race([transcribeDream(uri, request.signal), canceled]);
      if (!transcription || request.signal.aborted) return { text: '', error: stopRequested ? 'cancelled' : 'failed' };
      const { transcript } = transcription;
      if (!transcript.trim()) return { text: '', error: 'silence' };

      // Saving a captured reply must still work if the recorder's file disappears.
      let audioUri: string | undefined;
      try {
        const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
        if (!fileSystem) return { text: transcript };
        const { Directory, File, Paths } = fileSystem;
        const source = new File(uri);
        const directory = new Directory(Paths.document, 'dream-recordings');
        directory.create({ intermediates: true, idempotent: true });
        const destination = new File(directory, source.name);
        await source.move(destination);
        audioUri = destination.uri;
      } catch {
        // The recognized words remain available even without audio playback.
      }
      if (request.signal.aborted) {
        if (audioUri) discardRecording(audioUri);
        return { text: '', error: 'cancelled' };
      }
      return { text: transcript, audioUri };
    } catch {
      return { text: '', error: 'failed' };
    } finally {
      clearTimeout(timeout);
      if (prepared && recorder) {
        try {
          await recorder.stop();
          uri = recorder.uri ?? undefined;
        } catch { /* The recorder may have been released by Android. */ }
      }
      try { recorder?.release(); } catch { /* Already released. */ }
      if (recordingMode) await setPlaybackMode();
      if (uri) discardRecording(uri);
    }
  }

  return {
    result: capture(),
    async stop() { stop(); },
    async cancel() {
      request.abort();
      stop();
    },
  };
}
