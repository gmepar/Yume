import { dreamBiomes, isRecord, isText, parseDreamAnalysis, type DreamAnalysis } from '../../supabase/functions/_shared/analysis';
import type { DreamMessage } from '../../supabase/functions/_shared/call-script';
import { buildOfflineDreamAnalysis } from '../features/call/dreamInterview';
import { exampleEntries } from '../features/journal/examples';
import type { DreamEntry, JournalData, WakeAlarm } from './useYumeStore';

export function defaultAlarm(): WakeAlarm {
  return {
    enabled: false, hour: 7, minute: 0, weekdays: [0, 1, 2, 3, 4, 5, 6],
    ringtone: 'furin', notificationIds: [], chime: true, vibrate: true,
  };
}

const text = (value: unknown) => isText(value) ? value : undefined;
const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter(isText) : [];
const integer = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : undefined;

function restoreAlarm(value: unknown): WakeAlarm {
  const defaults = defaultAlarm();
  if (!isRecord(value)) return defaults;
  const hour = integer(value.hour, 0, 23);
  const minute = integer(value.minute, 0, 59);
  const days = Array.isArray(value.weekdays)
    ? [...new Set(value.weekdays.filter((day): day is number => integer(day, 0, 6) !== undefined))]
    : defaults.weekdays;
  const tones: WakeAlarm['ringtone'][] = ['furin', 'temple', 'rain', 'koto', 'bamboo'];
  return {
    enabled: value.enabled === true && hour !== undefined && minute !== undefined && days.length > 0,
    hour: hour ?? defaults.hour,
    minute: minute ?? defaults.minute,
    weekdays: days,
    ringtone: tones.find((tone) => tone === value.ringtone) ?? defaults.ringtone,
    notificationIds: strings(value.notificationIds),
    chime: value.chime !== false,
    vibrate: value.vibrate !== false,
  };
}

function restoreAnalysis(value: unknown, narrative: string | undefined): DreamAnalysis | undefined {
  try {
    return parseDreamAnalysis(value);
  } catch {
    // Keep the dreamer's words and title if an older reading lacks required fields.
    const old = isRecord(value) ? value : {};
    const source = narrative ?? text(old.summary) ?? text(old.title);
    if (!source) return undefined;
    const reading = buildOfflineDreamAnalysis(source);
    return {
      ...reading,
      title: text(old.title) ?? reading.title,
      summary: text(old.summary) ?? reading.summary,
      map_biome: dreamBiomes.find((biome) => biome === old.map_biome) ?? reading.map_biome,
      mood_score: integer(old.mood_score, 1, 10) ?? reading.mood_score,
      symbols: Array.isArray(old.symbols) ? strings(old.symbols) : reading.symbols,
      emotions: Array.isArray(old.emotions) ? strings(old.emotions) : reading.emotions,
    };
  }
}

function restoreEntry(value: Record<string, unknown>, id: string): DreamEntry {
  const date = text(value.localDate);
  const dateKey = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) ? date : undefined;
  const createdAt = isText(value.createdAt) && Number.isFinite(Date.parse(value.createdAt))
    ? value.createdAt : new Date(dateKey ?? Date.now()).toISOString();
  const localDate = dateKey ?? new Date(createdAt).toISOString().slice(0, 10);
  const bundled = value.demo === true && exampleEntries.find((item) => item.id === id);
  if (bundled && (!isRecord(value.analysis) || value.analysis.detected_language !== 'en')) {
    return { ...bundled, createdAt, localDate };
  }
  const messages: DreamMessage[] = Array.isArray(value.messages)
    ? value.messages.filter((item) => isRecord(item) && (item.role === 'user' || item.role === 'assistant') && isText(item.content))
    : [];
  const transcript = text(value.transcript) ?? text(messages.filter(({ role }) => role === 'user').map(({ content }) => content).join('\n\n'));
  const note = isRecord(value.reflection) ? value.reflection : { text: value.reflection };
  const analysis = value.status === 'complete' || isRecord(value.analysis)
    ? restoreAnalysis(value.analysis, transcript) : undefined;
  const status = value.status === 'check-in' ? 'check-in' : analysis ? 'complete' : value.status === 'error' ? 'error' : 'pending';
  const sync = value.syncStatus;
  return {
    id, createdAt, localDate, status, transcript, analysis,
    messages: Array.isArray(value.messages) ? messages : undefined,
    reflection: isText(note.text) ? { text: note.text, savedAt: text(note.savedAt) ?? createdAt } : undefined,
    audioUri: text(value.audioUri),
    audioUris: Array.isArray(value.audioUris) ? strings(value.audioUris) : undefined,
    artPath: text(value.artPath), artUrl: text(value.artUrl), error: text(value.error),
    demo: value.demo === true, favorite: value.favorite === true, lucid: value.lucid === true,
    vividness: integer(value.vividness, 1, 5),
    syncStatus: sync === 'pending' || sync === 'synced' || sync === 'error' ? sync : undefined,
  };
}

// Both previous releases used the same Zustand key and version. Check the data
// before it reaches React, and never merge arbitrary stored keys over actions.
export function restoreJournal(raw: string): JournalData {
  let saved: unknown;
  try { saved = JSON.parse(raw); }
  catch { throw new Error('The saved journal contains invalid JSON.'); }
  if (!isRecord(saved) || (saved.version !== undefined && saved.version !== 0)) {
    throw new Error('Unrecognized journal format.');
  }
  const state = 'state' in saved ? saved.state : saved;
  if (!isRecord(state)) throw new Error('Invalid journal state.');
  const alarm = restoreAlarm(state.alarm);
  const seen = new Set<string>();
  const entries: DreamEntry[] = [];
  for (const item of Array.isArray(state.entries) ? state.entries : []) {
    if (!isRecord(item)) continue;
    let id = text(item.id);
    if (!id || seen.has(id)) {
      let n = entries.length;
      do { id = `recovered-${++n}`; } while (seen.has(id));
    }
    seen.add(id);
    entries.push(restoreEntry(item, id));
  }
  return {
    entries, alarm,
    setupComplete: state.setupComplete === true || alarm.enabled || entries.length > 0,
    persona: state.persona === 'baku' ? 'baku' : 'zen',
    realityChecks: integer(state.realityChecks, 0, Number.MAX_SAFE_INTEGER) ?? 0,
    pendingDeletes: strings(state.pendingDeletes).filter((id) => !seen.has(id) && /^[a-f0-9-]{36}$/i.test(id)),
  };
}
