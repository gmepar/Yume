import { create } from 'zustand';

export type VoicePreferences = {
  voiceId: string | null;
  patienceMs: 3000 | 4500 | 6000;
  pace: 'calm' | 'normal';
};

const key = 'yume-voice-v1';
const defaults: VoicePreferences = { voiceId: null, patienceMs: 4500, pace: 'calm' };
export const useVoicePreferences = create<VoicePreferences>()(() => defaults);
export const getVoicePreferences = useVoicePreferences.getState;

function storage() {
  return (require('../../store/nativeStorage') as typeof import('../../store/nativeStorage')).storage;
}

function restore(raw: string): VoicePreferences {
  const saved = JSON.parse(raw);
  // Accept the original Zustand envelope as well as unwrapped preferences.
  const { voiceId, patienceMs, pace } = saved?.state ?? saved ?? {};
  return {
    voiceId: typeof voiceId === 'string' && voiceId.trim() && voiceId.length <= 512 ? voiceId : null,
    patienceMs: patienceMs === 3000 || patienceMs === 6000 ? patienceMs : defaults.patienceMs,
    pace: pace === 'normal' ? 'normal' : defaults.pace,
  };
}

let initialization: Promise<void> | undefined;
let writes = Promise.resolve();

export function initializeVoicePreferences(): Promise<void> {
  initialization ??= (async () => {
    const initial = getVoicePreferences();
    try {
      const raw = await storage()?.getItem(key);
      // A late read must never undo a newer selection or a recovery reset.
      if (raw && initial === getVoicePreferences()) useVoicePreferences.setState(restore(raw), true);
    } catch {
      // Missing storage and invalid JSON both leave the usable in-memory defaults intact.
    }
  })();
  return initialization;
}

export function updateVoicePreferences(change: Partial<VoicePreferences>) {
  useVoicePreferences.setState(change);
  const state = getVoicePreferences();
  writes = writes.then(() => storage()?.setItem(key, JSON.stringify({ state, version: 0 }))).catch(() => undefined);
  return writes;
}

export function resetVoicePreferences(): Promise<void> {
  useVoicePreferences.setState({ ...defaults }, true);
  initialization = Promise.resolve();
  writes = writes.then(() => storage()?.removeItem(key)).catch(() => undefined);
  return writes;
}
