import type { DreamEntry } from '../../store/useYumeStore';
import { dreamBiomes, isLatinText } from '../analysis';
import { buildOfflineDreamAnalysis } from '../call/dreamInterview';
import { getDreamTitle } from './presentation';

export const journalFilters = ['All', 'Favorites', 'Lucid', ...dreamBiomes] as const;
export type JournalFilter = typeof journalFilters[number];
export type DreamEdits = Partial<Pick<DreamEntry, 'favorite' | 'lucid' | 'vividness'>> & {
  title?: string;
  transcript?: string;
  reflection?: string;
};
export const reflectionMaxLength = 2000;

function searchable(text: string) {
  return text.toLowerCase().replace(/[-_\s]+/g, ' ').trim();
}

export function filterEntries(entries: DreamEntry[], query: string, filter: JournalFilter) {
  const search = searchable(query);
  return entries.filter((entry) => {
    if (filter === 'Favorites' && !entry.favorite) return false;
    if (filter === 'Lucid' && !entry.lucid) return false;
    if (filter !== 'All' && filter !== 'Favorites' && filter !== 'Lucid' && filter !== entry.analysis?.map_biome) return false;
    if (!search) return true;
    const fields = [getDreamTitle(entry), entry.transcript, entry.reflection?.text, ...(entry.analysis?.symbols ?? [])];
    return fields.some((text) => text && searchable(text).includes(search));
  });
}

export function reviseEntry(entry: DreamEntry, edits: DreamEdits): DreamEntry {
  if (entry.status === 'check-in' || entry.status === 'analyzing') throw new Error('This entry cannot be edited right now.');
  const next = { ...entry };
  if (edits.favorite !== undefined) next.favorite = edits.favorite;
  if (edits.lucid !== undefined) next.lucid = edits.lucid;
  if (edits.vividness !== undefined) {
    if (!Number.isInteger(edits.vividness) || edits.vividness < 1 || edits.vividness > 5) {
      throw new Error('Choose a vividness from 1 to 5.');
    }
    next.vividness = edits.vividness;
  }
  if (edits.transcript !== undefined && edits.transcript.trim() !== entry.transcript) {
    const transcript = edits.transcript.trim();
    if (!isLatinText(transcript)) throw new Error('Write your dream in English before saving.');
    next.transcript = transcript;
    next.analysis = buildOfflineDreamAnalysis(transcript);
    next.status = 'complete';
    next.error = undefined;
  }
  if (edits.title !== undefined) {
    const title = edits.title.trim();
    if (!next.analysis || !isLatinText(title)) throw new Error('Add an English title.');
    if (title !== next.analysis.title) next.analysis = { ...next.analysis, title };
  }
  if (edits.reflection !== undefined) {
    const text = edits.reflection.trim();
    if (text.length > reflectionMaxLength || (text && !isLatinText(text))) throw new Error('Write your reflection in English.');
    if (text !== entry.reflection?.text) next.reflection = text ? { text, savedAt: new Date().toISOString() } : undefined;
  }
  return next;
}
