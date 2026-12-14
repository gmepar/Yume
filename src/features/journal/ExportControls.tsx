import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useYumeStore } from '../../store/useYumeStore';
import { spacing, typography } from '../../theme/tokens';
import { Action, Surface } from '../../ui/primitives';
import { shareJournal, type JournalFormat } from './exportJournal';

export function ExportControls() {
  const entries = useYumeStore((s) => s.entries);
  const available = entries.some((e) => !e.demo);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(format: JournalFormat) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try { await shareJournal(entries, format); }
    catch { setError('Could not share the journal. Check storage and try again.'); }
    finally { pending.current = false; setBusy(false); }
  }

  return (
    <Surface style={styles.card}>
      <Text style={typography.cardTitle}>Export Journal</Text>
      <Text style={typography.body}>{available
        ? 'Includes your private entries, dialogue, readings and reflections. Audio, images and samples are excluded. Choose a trusted destination.'
        : 'Your first dream or check-in will make a backup available.'}</Text>
      <Action disabled={busy || !available} label="Export JSON" onPress={() => void send('json')} />
      <Action disabled={busy || !available} label="Export Markdown" onPress={() => void send('md')} />
      {error && <Text accessibilityRole="alert" style={typography.meta}>{error}</Text>}
    </Surface>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.cardGap } });
