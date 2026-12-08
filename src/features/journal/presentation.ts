import type { ImageSourcePropType } from 'react-native';
import type { DreamEntry } from '../../store/useYumeStore';
import { exampleArtwork, moonlitRiverArtwork } from './examples';

const dayFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const fullDateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const monthFormat = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export const entryStatusLabel: Record<DreamEntry['status'], string> = {
  'check-in': 'Check-in',
  complete: 'Analyzed',
  pending: 'Analysis pending',
  analyzing: 'Analyzing',
  error: 'Analysis interrupted',
};

export function getDreamTitle(entry: DreamEntry) {
  return entry.analysis?.title ?? (entry.status === 'check-in' ? 'Morning check-in' : 'Dream recording');
}

export function getDreamArtwork(entry: DreamEntry): ImageSourcePropType | undefined {
  if (entry.artUrl) return { uri: entry.artUrl };
  if (entry.demo && entry.status === 'complete' && entry.demoScenario === 'lantern') return moonlitRiverArtwork;
  return exampleArtwork[entry.id];
}

function entryDate(entry: DreamEntry) {
  return new Date(`${entry.localDate}T12:00:00Z`);
}

export function formatEntryDate(entry: DreamEntry, full = false) {
  return (full ? fullDateFormat : dayFormat).format(entryDate(entry));
}

export function groupEntriesByMonth(entries: DreamEntry[]) {
  const groups = new Map<string, DreamEntry[]>();
  const newestFirst = [...entries].sort((first, second) =>
    second.localDate.localeCompare(first.localDate) || second.createdAt.localeCompare(first.createdAt),
  );

  for (const entry of newestFirst) {
    const month = monthFormat.format(entryDate(entry));
    const group = groups.get(month);
    if (group) group.push(entry);
    else groups.set(month, [entry]);
  }

  return [...groups];
}
