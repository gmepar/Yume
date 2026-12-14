import { requireOptionalNativeModule } from 'expo';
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

const speech = Platform.OS === 'android' ? requireOptionalNativeModule<DreamSpeechModule>('YumeDreamSpeech') : null;

export async function isDeviceSpeechAvailable() {
  return speech?.isAvailable().catch(() => false) ?? false;
}

export async function listenForDeviceSpeech(): Promise<RecognitionResult> {
  if (!speech) return { text: '', error: 'unavailable' };
  return speech.listen().catch(() => ({ text: '', error: 'failed' }));
}

export async function stopDeviceSpeech() {
  await speech?.stop().catch(() => undefined);
}

export async function cancelDeviceSpeech() {
  await speech?.cancel().catch(() => undefined);
}

export function observeDeviceSpeech(listener: (update: SpeechUpdate) => void): Subscription {
  return speech?.addListener('onSpeechUpdate', listener) ?? { remove() {} };
}
