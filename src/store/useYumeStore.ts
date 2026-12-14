import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RingtoneId } from '../features/alarm/schedule';
import { analyzeDream, isDreamCloudEnabled, isLatinText, syncDreamEntry, transcribeDream, type DreamAnalysis, type DreamMessage, type DreamPersona } from '../features/analysis';
import { exampleEntries } from '../features/journal/examples';

export type DreamEntry = {
  id: string;
  createdAt: string;
  localDate: string;
  status: 'pending' | 'analyzing' | 'complete' | 'check-in' | 'error';
  transcript?: string;
  messages?: DreamMessage[];
  audioUri?: string;
  audioUris?: string[];
  analysis?: DreamAnalysis;
  artUrl?: string;
  artPath?: string;
  reflection?: { text: string; savedAt: string };
  demo?: boolean;
  error?: string;
  syncStatus?: 'pending' | 'synced' | 'error';
};

type Recording = Pick<DreamEntry, 'audioUri' | 'audioUris' | 'transcript' | 'demo'>;
type Conversation = Required<Pick<DreamEntry, 'messages' | 'transcript' | 'analysis'>> & Pick<Recording, 'audioUris' | 'demo'>;

export type WakeAlarm = {
  enabled: boolean;
  hour: number;
  minute: number;
  weekdays: number[];
  ringtone: RingtoneId;
  chime?: boolean;
  vibrate?: boolean;
  notificationIds: string[];
};

type YumeState = {
  hydrated: boolean;
  persona: DreamPersona;
  alarm: WakeAlarm;
  entries: DreamEntry[];
  realityChecks: number;
  setPersona: (persona: DreamPersona) => void;
  setAlarm: (alarm: WakeAlarm) => void;
  addCheckIn: () => string;
  addRecording: (recording: Recording) => string;
  saveConversation: (conversation: Conversation) => Promise<string>;
  loadExamples: () => void;
  saveReflection: (id: string, text: string) => boolean;
  logRealityCheck: () => void;
  analyzeEntry: (id: string) => Promise<void>;
  syncEntry: (id: string) => Promise<void>;
};

export const reflectionXpPerEntry = 15;
export const reflectionMaxLength = 2000;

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

  const newEntry = (changes: Omit<DreamEntry, 'id' | 'createdAt' | 'localDate'>): DreamEntry => {
    const now = new Date();
    return { id: randomUUID(), createdAt: now.toISOString(), localDate: localDateKey(now), ...changes };
  };

  const appendEntry = (entry: DreamEntry) => set((state) => ({ entries: [entry, ...state.entries] }));
  const createEntry = (changes: Omit<DreamEntry, 'id' | 'createdAt' | 'localDate'>) => {
    const entry = newEntry(changes);
    appendEntry(entry);
    return entry.id;
  };

  async function refineConversation(entry: DreamEntry, transcript: string) {
    try {
      const { analysis } = await analyzeDream({ transcript, generateArt: false, entryId: entry.id });
      updateEntry(entry.id, { analysis });
    } catch {
      // The on-device reading remains usable if the cloud is unavailable.
    } finally {
      syncInProgress.delete(entry.id);
    }
    await get().syncEntry(entry.id);
  }

  return {
    hydrated: false,
    persona: 'zen',
    alarm: { enabled: false, hour: 7, minute: 0, weekdays: [0, 1, 2, 3, 4, 5, 6], ringtone: 'furin', notificationIds: [] },
    entries: [],
    realityChecks: 0,
    setPersona: (persona) => set({ persona }),
    setAlarm: (alarm) => set({ alarm }),
    addCheckIn: () => {
      const existing = get().entries.find((entry) => !entry.demo && entry.status === 'check-in' && entry.localDate === localDateKey());
      if (existing) return existing.id;
      return createEntry({ status: 'check-in', syncStatus: 'pending' });
    },
    addRecording: (recording) => createEntry({ ...recording, status: 'pending', syncStatus: recording.demo ? undefined : 'pending' }),
    saveConversation: async (conversation) => {
      const transcript = conversation.transcript.trim();
      if (!isLatinText(transcript)) throw new Error('Add an English dream note before saving.');
      const sync = isDreamCloudEnabled && !conversation.demo;
      const entry = newEntry({ ...conversation, transcript, status: 'complete', syncStatus: sync ? 'pending' : undefined });
      if (sync) syncInProgress.add(entry.id);
      try {
        // The persisted store returns the storage write so the call can wait before confirming.
        await appendEntry(entry);
      } catch (error) {
        syncInProgress.delete(entry.id);
        await Promise.resolve(set((state) => ({ entries: state.entries.filter((item) => item.id !== entry.id) }))).catch(() => undefined);
        throw error;
      }
      if (sync) void refineConversation(entry, transcript);
      return entry.id;
    },
    loadExamples: () => set((state) => ({
      entries: [...state.entries, ...exampleEntries.filter((example) => !state.entries.some((entry) => entry.id === example.id))],
    })),
    saveReflection: (id, text) => {
      const entry = get().entries.find((item) => item.id === id);
      const trimmed = text.trim();
      if (!entry?.analysis || trimmed.length > reflectionMaxLength || !isLatinText(trimmed)) return false;
      if (entry.reflection?.text !== trimmed) {
        updateEntry(id, { reflection: { text: trimmed, savedAt: new Date().toISOString() } });
      }
      return true;
    },
    logRealityCheck: () => set((state) => ({ realityChecks: state.realityChecks + 1 })),
    analyzeEntry: async (id) => {
      const entry = get().entries.find((item) => item.id === id);
      if (!entry || entry.status === 'check-in' || entry.status === 'analyzing' || entry.status === 'complete') return;

      updateEntry(id, { status: 'analyzing', error: undefined });
      try {
        let transcript = entry.transcript?.trim();
        if (!entry.demo && !isDreamCloudEnabled) {
          throw new Error('Saved on this device. Connect Yume to Supabase to transcribe and analyze this dream.');
        }
        if (!transcript) {
          const clips = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];
          const turns = [];
          for (const uri of clips) turns.push(await transcribeDream(uri));
          transcript = turns.map((turn) => turn.transcript.trim()).filter(Boolean).join('\n\n');
        }
        if (!transcript) throw new Error('No speech was detected in this recording.');
        updateEntry(id, { transcript });
        const result = await analyzeDream({ transcript, generateArt: !entry.demo, demo: entry.demo, entryId: id });
        updateEntry(id, { ...result, status: 'complete' });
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
  partialize: ({ alarm, entries, persona, realityChecks }) => ({ alarm, entries, persona, realityChecks }),
  onRehydrateStorage: () => () => {
    useYumeStore.setState((state) => ({
      hydrated: true,
      entries: state.entries.map((entry) => {
        if (entry.demo && entry.analysis?.detected_language !== 'en') {
          const bundled = exampleEntries.find((example) => example.id === entry.id);
          if (bundled) return { ...bundled, createdAt: entry.createdAt, localDate: entry.localDate };
        }
        return entry.status === 'analyzing' ? { ...entry, status: 'pending' } : entry;
      }),
    }));
  },
}));
