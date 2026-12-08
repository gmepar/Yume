import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RingtoneId } from '../features/alarm/schedule';
import { analyzeDream, isDreamCloudEnabled, syncDreamEntry, type DreamAnalysis, type DreamPersona, transcribeDream } from '../features/analysis';
import { exampleEntries } from '../features/journal/examples';

export type DreamEntry = {
  id: string;
  createdAt: string;
  localDate: string;
  status: 'pending' | 'analyzing' | 'complete' | 'check-in' | 'error';
  transcript?: string;
  language?: string;
  audioUri?: string;
  audioUris?: string[];
  analysis?: DreamAnalysis;
  artUrl?: string;
  artPath?: string;
  demo?: boolean;
  demoScenario?: 'lantern';
  error?: string;
  syncStatus?: 'pending' | 'synced' | 'error';
};

type Recording = Pick<DreamEntry, 'audioUri' | 'audioUris' | 'transcript' | 'language' | 'demo' | 'demoScenario'>;

export type WakeAlarm = {
  enabled: boolean;
  hour: number;
  minute: number;
  weekdays: number[];
  ringtone: RingtoneId;
  notificationIds: string[];
};

type YumeState = {
  hydrated: boolean;
  persona: DreamPersona;
  voiceLocale: string;
  alarm: WakeAlarm;
  entries: DreamEntry[];
  setPersona: (persona: DreamPersona) => void;
  setVoiceLocale: (locale: string) => void;
  setAlarm: (alarm: WakeAlarm) => void;
  addCheckIn: () => string;
  addRecording: (recording: Recording) => string;
  loadExamples: () => void;
  analyzeEntry: (id: string) => Promise<void>;
  syncEntry: (id: string) => Promise<void>;
};

export function localDateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dateWithOffset(days: number, from = new Date()) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
}

export function trackedDates(entries: DreamEntry[]) {
  return new Set(entries.filter((entry) => !entry.demo).map((entry) => entry.localDate));
}

export function currentStreak(dates: Set<string>, today = new Date()) {
  const start = dates.has(localDateKey(today)) ? 0 : -1;
  let count = 0;
  while (dates.has(localDateKey(dateWithOffset(start - count, today)))) count += 1;
  return count;
}

const syncInProgress = new Set<string>();

export const useYumeStore = create<YumeState>()(persist((set, get) => {
  const updateEntry = (id: string, changes: Partial<DreamEntry>) => {
    set((state) => ({ entries: state.entries.map((entry) => entry.id === id ? { ...entry, ...changes } : entry) }));
  };

  const createEntry = (changes: Omit<DreamEntry, 'id' | 'createdAt' | 'localDate'>) => {
    const now = new Date();
    const entry = { id: randomUUID(), createdAt: now.toISOString(), localDate: localDateKey(now), ...changes };
    set((state) => ({ entries: [entry, ...state.entries] }));
    return entry.id;
  };

  return {
    hydrated: false,
    persona: 'zen',
    voiceLocale: getLocales()[0]?.languageTag || 'en',
    alarm: { enabled: false, hour: 7, minute: 0, weekdays: [0, 1, 2, 3, 4, 5, 6], ringtone: 'furin', notificationIds: [] },
    entries: [],
    setPersona: (persona) => set({ persona }),
    setVoiceLocale: (voiceLocale) => set({ voiceLocale }),
    setAlarm: (alarm) => set({ alarm }),
    addCheckIn: () => {
      const existing = get().entries.find((entry) => entry.status === 'check-in' && entry.localDate === localDateKey());
      if (existing) return existing.id;
      return createEntry({ status: 'check-in', syncStatus: 'pending' });
    },
    addRecording: (recording) => createEntry({ ...recording, status: 'pending', syncStatus: recording.demo ? undefined : 'pending' }),
    loadExamples: () => set((state) => ({
      entries: [...state.entries, ...exampleEntries.filter((example) => !state.entries.some((entry) => entry.id === example.id))],
    })),
    analyzeEntry: async (id) => {
      const entry = get().entries.find((item) => item.id === id);
      if (!entry || entry.status === 'check-in' || entry.status === 'analyzing' || entry.status === 'complete') return;

      updateEntry(id, { status: 'analyzing', error: undefined });
      try {
        let transcript = entry.transcript?.trim();
        let language = entry.language;
        if (!entry.demo && !isDreamCloudEnabled) {
          throw new Error('Saved on this device. Connect Yume to Supabase to transcribe and analyze this dream.');
        }
        if (!transcript) {
          const clips = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];
          const turns = [];
          for (const uri of clips) turns.push(await transcribeDream(uri));
          transcript = turns.map((turn) => turn.transcript.trim()).filter(Boolean).join('\n\n');
          language = turns.find((turn) => turn.transcript.trim())?.language ?? language;
        }
        if (!transcript) throw new Error('No speech was detected in this recording.');
        updateEntry(id, { transcript, language });
        const result = await analyzeDream({ transcript, language, generateArt: !entry.demo, demo: entry.demo, entryId: id });
        updateEntry(id, { ...result, status: 'complete', language: result.analysis.detected_language });
      } catch (error) {
        updateEntry(id, { status: 'error', error: error instanceof Error ? error.message : 'Analysis is unavailable. You can try again.' });
      }
      await get().syncEntry(id);
    },
    syncEntry: async (id) => {
      const entry = get().entries.find((item) => item.id === id);
      if (!isDreamCloudEnabled || !entry || entry.demo || entry.syncStatus === 'synced' || syncInProgress.has(id)) return;
      if (entry.status !== 'complete' && entry.status !== 'check-in') return;

      syncInProgress.add(id);
      try {
        await syncDreamEntry(entry);
        updateEntry(id, { syncStatus: 'synced' });
      } catch {
        updateEntry(id, { syncStatus: 'error' });
      } finally {
        syncInProgress.delete(id);
      }
    },
  };
}, {
  name: 'yume-journal-v1',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: ({ alarm, entries, persona, voiceLocale }) => ({ alarm, entries, persona, voiceLocale }),
  onRehydrateStorage: () => () => {
    useYumeStore.setState((state) => ({
      hydrated: true,
      entries: state.entries.map((entry) => entry.status === 'analyzing' ? { ...entry, status: 'pending' } : entry),
    }));
  },
}));
