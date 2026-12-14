import type { DreamEntry } from '../../store/useYumeStore';
import { getDreamTitle } from './presentation';

export type JournalFormat = 'json' | 'md';

function markdownEntry(entry: DreamEntry) {
  const { analysis, reflection, messages, transcript, favorite, lucid, vividness } = entry;
  const labels = [
    favorite && 'Favorite', lucid && 'Lucid', vividness && 'Vividness ' + vividness + '/5',
    analysis?.map_biome, analysis && 'Mood ' + analysis.mood_score + '/10',
  ].filter(Boolean);
  return [
    '## ' + entry.localDate + ' · ' + getDreamTitle(entry),
    labels.join(' · '),
    entry.status === 'check-in' ? 'No dream recalled.' : transcript,
    analysis?.summary,
    analysis?.symbols.length && 'Symbols · ' + analysis.symbols.join(', '),
    analysis && '### Psychology',
    analysis?.psychological_analysis.core_theme,
    analysis?.psychological_analysis.interpretation,
    analysis?.psychological_analysis.reflection_prompt,
    reflection && '### Reflection',
    reflection?.text,
    analysis && '### Folklore · ' + analysis.folklore_analysis.omen_type,
    analysis?.folklore_analysis.traditional_meaning,
    analysis?.folklore_analysis.cultural_note,
    messages?.length && '### Dialogue',
    messages?.map(({ role, content }) => '**' + (role === 'user' ? 'Me' : 'Yume') + '** ' + content).join('\n\n'),
  ].filter(Boolean).join('\n\n');
}

export function formatJournal(entries: DreamEntry[], format: JournalFormat) {
  const personal = entries.filter((entry) => !entry.demo);
  if (format === 'md') return ['# Yume · Dream journal', ...personal.map(markdownEntry)].join('\n\n') + '\n';
  // Do not send device paths, signed image URLs or transient sync errors to another app.
  const records = personal.map(({ id, localDate, createdAt, status, transcript, analysis, messages, reflection, favorite, lucid, vividness }) =>
    ({ id, localDate, createdAt, status, transcript, analysis, messages, reflection, favorite, lucid, vividness }));
  return JSON.stringify({ version: 1, entries: records }, null, 2);
}

export async function shareJournal(entries: DreamEntry[], format: JournalFormat) {
  const { fileSystem } = require('../nativeFileSystem') as typeof import('../nativeFileSystem');
  const { sharing } = require('./nativeSharing') as typeof import('./nativeSharing');
  if (!fileSystem || !sharing || !await sharing.isAvailableAsync()) throw new Error('Sharing is unavailable on this device.');
  const { File, Paths } = fileSystem;
  const file = new File(Paths.cache, 'Yume-journal-' + Date.now() + '.' + format);
  try {
    file.create();
    await file.write(formatJournal(entries, format));
    await sharing.shareAsync(file.uri, {
      mimeType: format === 'json' ? 'application/json' : 'text/markdown',
      UTI: format === 'json' ? 'public.json' : 'net.daringfireball.markdown',
      dialogTitle: 'Export your journal',
    });
  } finally {
    // Android receivers may still be reading after the chooser returns.
    setTimeout(() => {
      try { if (file.exists) file.delete(); } catch { /* Cache may already be cleared. */ }
    }, 300_000);
  }
}
