import { Platform } from 'react-native';

type RecognitionError = 'silence' | 'cancelled' | 'permission' | 'unavailable' | 'failed';
type RecognitionResult = { text: string; error?: RecognitionError };
export type SpeechUpdate = { speechBegan?: boolean; partialText?: string; level?: number };
type Subscription = { remove(): void };

type DreamSpeechModule = {
  isAvailable(): Promise<boolean>;
  listen(): Promise<RecognitionResult>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  addListener(event: 'onSpeechUpdate', listener: (update: SpeechUpdate) => void): Subscription;
};

function speech() {
  if (Platform.OS !== 'android') return null;
  const { expo } = require('./nativeSpeech') as typeof import('./nativeSpeech');
  return expo?.requireOptionalNativeModule<DreamSpeechModule>('YumeDreamSpeech');
}

export async function isDeviceSpeechAvailable() {
  try {
    return await speech()?.isAvailable() === true;
  } catch {
    return false;
  }
}

export async function listenForDeviceSpeech(): Promise<RecognitionResult> {
  try {
    const result = await speech()?.listen();
    if (typeof result?.text === 'string') return result;
    return { text: '', error: 'unavailable' };
  } catch {
    return { text: '', error: 'failed' };
  }
}

export async function stopDeviceSpeech() {
  try { await speech()?.stop(); } catch { /* Recognizer already unavailable. */ }
}

export async function cancelDeviceSpeech() {
  try { await speech()?.cancel(); } catch { /* Recognizer already unavailable. */ }
}

export function observeDeviceSpeech(listener: (update: SpeechUpdate) => void): Subscription {
  try {
    const subscription = speech()?.addListener('onSpeechUpdate', (update) => {
      if (update && typeof update === 'object') listener(update);
    });
    return {
      remove() {
        try { subscription?.remove(); } catch { /* Already detached. */ }
      },
    };
  } catch {
    return { remove() {} };
  }
}
