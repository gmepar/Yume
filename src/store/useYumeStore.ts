import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RingtoneId } from '../features/alarm/schedule';
import { analyzeDream, isDreamCloudEnabled, isLatinText, syncDreamEntry, transcribeDream, type DreamAnalysis, type DreamMessage, type DreamPersona } from '../features/analysis';
import { buildOfflineDreamAnalysis } from '../features/call/dreamInterview';
import { reviseEntry, type DreamEdits } from '../features/journal/entries';
import { exampleEntries } from '../features/journal/examples';
import { removeCloudDream, removeLocalRecordings } from '../features/journal/removeDream';
import { defaultAlarm, restoreJournal } from './journalMigration';
import { journalStorage } from './journalStorage';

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
  favorite?: boolean;
  lucid?: boolean;
  vividness?: number;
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
  hydrationFailed: boolean;
  hydrationError?: string;
  setupComplete: boolean;
  completeSetup: () => Promise<void>;
  persona: DreamPersona;
  alarm: WakeAlarm;
  entries: DreamEntry[];
  pendingDeletes: string[];
  realityChecks: number;
  setPersona: (persona: DreamPersona) => void;
  setAlarm: (alarm: WakeAlarm) => void;
  addCheckIn: () => string;
  addRecording: (recording: Recording) => string;
  saveConversation: (conversation: Conversation) => Promise<string>;
  loadExamples: () => void;
  saveTextDream: (text: string) => Promise<string>;
  editDream: (id: string, edits: DreamEdits) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  logRealityCheck: () => void;
  analyzeEntry: (id: string) => Promise<void>;
  syncEntry: (id: string) => Promise<void>;
};

export const reflectionXpPerEntry = 15;
export { reflectionMaxLength } from '../features/journal/entries';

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
const deleting = new Set<string>();

export type JournalData = Pick<YumeState, 'alarm' | 'entries' | 'persona' | 'realityChecks' | 'pendingDeletes' | 'setupComplete'>;
const journalKey = 'yume-journal-v1';
let writable = false;

export const useYumeStore = create<YumeState>()(persist((set, get) => {
  const updateEntry = (id: string, changes: Partial<DreamEntry>) => {
    set((state) => ({ entries: state.entries.map((entry) => entry.id === id ? { ...entry, ...changes } : entry) }));
  };

  const newEntry = (changes: Omit<DreamEntry, 'id' | 'createdAt' | 'localDate'>): DreamEntry => {
    const now = new Date();
    // Reading existing dreams should never require a native random-number generator.
    const id = globalThis.crypto?.randomUUID?.() ?? (require('expo-crypto') as typeof import('expo-crypto')).randomUUID();
    return { id, createdAt: now.toISOString(), localDate: localDateKey(now), ...changes };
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
      // A late reading must never replace an edited title or revised narrative.
      if (get().entries.find((item) => item.id === entry.id)?.analysis === entry.analysis) {
        updateEntry(entry.id, { analysis });
      }
    } catch {
      // The on-device reading remains usable if the cloud is unavailable.
    } finally {
      syncInProgress.delete(entry.id);
    }
    await get().syncEntry(entry.id);
  }

  async function flushDeletion(id: string) {
    if (!isDreamCloudEnabled || !get().pendingDeletes.includes(id) || syncInProgress.has(id) || deleting.has(id)) return;
    syncInProgress.add(id);
    try {
      await removeCloudDream(id);
      await set((state) => ({ pendingDeletes: state.pendingDeletes.filter((item) => item !== id) }));
    } catch {
      // Keep only the id for a retry on the next launch.
    } finally {
      syncInProgress.delete(id);
    }
  }

  return {
    hydrated: false,
    hydrationFailed: false,
    setupComplete: false,
    completeSetup: async () => {
      try { await set({ setupComplete: true }); }
      catch {
        await Promise.resolve(set({ setupComplete: false })).catch(() => undefined);
        throw new Error('Could not save setup. Check your available storage.');
      }
    },
    persona: 'zen',
    alarm: defaultAlarm(),
    entries: [],
    pendingDeletes: [],
    realityChecks: 0,
    setPersona: (persona) => set({ persona }),
    setAlarm: (alarm) => set({ alarm }),
    addCheckIn: () => {
      const existing = get().entries.find((entry) => !entry.demo && entry.status === 'check-in' && entry.localDate === localDateKey());
      if (existing) return existing.id;
      return createEntry({ status: 'check-in', syncStatus: 'pending' });
    },
    addRecording: (recording) => createEntry({ ...recording, status: 'pending', syncStatus: recording.demo ? undefined : 'pending' }),
    saveTextDream: (text) => {
      const transcript = text.trim();
      return get().saveConversation({ transcript, messages: [], analysis: buildOfflineDreamAnalysis(transcript) });
    },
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
    editDream: async (id, edits) => {
      const entry = get().entries.find((item) => item.id === id);
      if (!entry) throw new Error('This entry is unavailable.');
      const revised = reviseEntry(entry, edits);
      const sync = isDreamCloudEnabled && !entry.demo && revised.analysis !== entry.analysis;
      if (sync) revised.syncStatus = 'pending';
      try {
        await set((state) => ({ entries: state.entries.map((item) => item.id === id ? revised : item) }));
      } catch {
        await Promise.resolve(set((state) => ({
          entries: state.entries.map((item) => item === revised ? entry : item),
        }))).catch(() => undefined);
        throw new Error('Changes could not be saved on this device. Please try again.');
      }
      if (sync) void get().syncEntry(id);
    },
    deleteEntry: async (id) => {
      const entry = get().entries.find((item) => item.id === id);
      if (!entry) return;
      if (entry.status === 'analyzing') throw new Error('Please wait for analysis to finish.');
      deleting.add(id);
      try {
        await set((state) => ({
          entries: state.entries.filter((item) => item.id !== id),
          pendingDeletes: isDreamCloudEnabled && !entry.demo ? [...state.pendingDeletes, id] : state.pendingDeletes,
        }));
      } catch {
        await Promise.resolve(set((state) => ({
          entries: [entry, ...state.entries],
          pendingDeletes: state.pendingDeletes.filter((item) => item !== id),
        }))).catch(() => undefined);
        throw new Error('This entry could not be deleted. Please try again.');
      } finally {
        deleting.delete(id);
      }
      removeLocalRecordings(entry);
      void flushDeletion(id);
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
      if (!entry) return flushDeletion(id);
      if (!isDreamCloudEnabled || entry.demo || entry.syncStatus === 'synced' || syncInProgress.has(id)) return;
      if (entry.status !== 'complete' && entry.status !== 'check-in') return;

      syncInProgress.add(id);
      let result: DreamEntry['syncStatus'] = 'synced';
      try {
        await syncDreamEntry(entry);
      } catch {
        result = 'error';
      } finally {
        syncInProgress.delete(id);
      }
      const current = get().entries.find((item) => item.id === id);
      if (!current) return flushDeletion(id);
      if (current.analysis !== entry.analysis) return get().syncEntry(id);
      updateEntry(id, { syncStatus: result });
    },
  };
}, {
  name: journalKey,
  skipHydration: true,
  storage: {
    async getItem(key) {
      const value = await journalStorage.getItem(key);
      return value === null ? null : { state: restoreJournal(value), version: 0 };
    },
    setItem: (key, value) => writable ? journalStorage.setItem(key, JSON.stringify(value)) : undefined,
    removeItem: journalStorage.removeItem,
  },
  partialize: ({ alarm, entries, persona, realityChecks, pendingDeletes, setupComplete }) => ({ alarm, entries, persona, realityChecks, pendingDeletes, setupComplete }),
  onRehydrateStorage: () => {
    // Keep the stored bytes intact throughout a read, including failed retries.
    writable = false;
    return (restored, error) => {
      if (!restored) return reportReadFailure(error);
      useYumeStore.setState({ hydrated: true, hydrationFailed: false, hydrationError: undefined });
      writable = true;
      for (const id of restored.pendingDeletes) void restored.syncEntry(id).catch(() => undefined);
    };
  },
}));

function reportReadFailure(error: unknown) {
  writable = false;
  useYumeStore.setState({
    hydrated: false,
    hydrationFailed: true,
    hydrationError: error instanceof Error ? error.message : 'Journal storage is unavailable.',
  });
}

let loading: Promise<void> | undefined;

export function initializeJournal(): Promise<void> {
  if (useYumeStore.getState().hydrated) return Promise.resolve();
  loading ??= Promise.resolve()
    .then(() => useYumeStore.persist.rehydrate())
    .catch(reportReadFailure)
    .finally(() => { loading = undefined; });
  return loading;
}

/** Only called after a confirmed local reset. Never clear unrelated application storage. */
export async function resetJournal() {
  await loading;
  const previouslyWritable = writable;
  writable = false;
  try {
    await journalStorage.removeItem(journalKey);
  } catch (error) {
    writable = previouslyWritable;
    throw error;
  }
  useYumeStore.setState(useYumeStore.getInitialState(), true);
  await initializeJournal();
  const { hydrationFailed, hydrationError } = useYumeStore.getState();
  if (hydrationFailed) throw new Error(hydrationError);
}
