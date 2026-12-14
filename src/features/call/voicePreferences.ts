import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type VoicePreferences = {
  voiceId: string | null;
  patienceMs: 3000 | 4500 | 6000;
  pace: 'calm' | 'normal';
};

export const useVoicePreferences = create<VoicePreferences>()(persist<VoicePreferences>(() => ({
  voiceId: null,
  patienceMs: 4500,
  pace: 'calm',
}), {
  name: 'yume-voice-v1',
  storage: createJSONStorage(() => AsyncStorage),
}));

export const getVoicePreferences = useVoicePreferences.getState;
