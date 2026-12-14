import type { Voice } from 'expo-speech';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, compactFontScale, radii, sizes, spacing, typography } from '../../theme/tokens';
import { Check, ChevronDown, Volume2 } from '../../ui/icons';
import { Action, pageText } from '../../ui/primitives';
import { isDreamCloudEnabled } from '../analysis';
import { setPlaybackMode } from './nativeAudio';
import { createCallVoice, warmDeviceVoice } from './speech';
import { updateVoicePreferences, useVoicePreferences } from './voicePreferences';
import { voicePreview } from '../../../supabase/functions/_shared/call-script';

function Choice({ selected, label, choose }: { selected: boolean; label: string; choose: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={choose}
      style={[styles.option, selected && styles.selected]}>
      <Text maxFontSizeMultiplier={compactFontScale} style={[styles.optionLabel, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

export function VoiceControls({ compact = false }: { compact?: boolean }) {
  const { voiceId, pace, patienceMs } = useVoicePreferences();
  const [voices, setVoices] = useState<Voice[]>([]);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const preview = useRef<ReturnType<typeof createCallVoice> | null>(null);
  const preferred = voices.find((v) => v.identifier === voiceId);
  const automatic = isDreamCloudEnabled ? 'Automatic · Cloud first' : 'Automatic · Best available';

  const stop = useCallback(() => {
    preview.current?.close();
    preview.current = null;
    setPlaying(false);
  }, []);

  useFocusEffect(useCallback(() => stop, [stop]));

  useEffect(() => {
    // Android may initialize its TTS engine when asked to enumerate voices.
    // Only start it when the user opens the picker or requests speech.
    if (!open) return;
    let active = true;
    void warmDeviceVoice().then((list) => { if (active) setVoices(list); }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [open]);

  async function play() {
    if (preview.current) return stop();
    const current = createCallVoice(isDreamCloudEnabled);
    preview.current = current;
    setPlaying(true);
    setFailed(false);
    try {
      await setPlaybackMode();
      if (preview.current !== current) return;
      const played = await current.speak(voicePreview);
      if (preview.current === current && !played) setFailed(true);
    } catch {
      if (preview.current === current) setFailed(true);
    } finally {
      if (preview.current === current) stop();
    }
  }

  return (
    <View style={styles.panel}>
      <Text style={pageText.section} maxFontSizeMultiplier={compactFontScale}>{compact ? 'Morning voice' : 'Voice & Pacing'}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
        style={styles.picker}>
        <Text style={styles.name} maxFontSizeMultiplier={compactFontScale}>{preferred?.name ?? voiceId ?? automatic}</Text>
        <ChevronDown color={colors.stone} size={18} />
      </Pressable>
      {open && <View style={styles.list}>
        {[null, ...voices].map((voice) => {
          const id = voice?.identifier ?? null;
          const checked = (preferred?.identifier ?? null) === id;
          return (
            <Pressable key={id ?? 'auto'} accessibilityRole="radio" accessibilityState={{ checked }}
              onPress={() => { stop(); void updateVoicePreferences({ voiceId: id }); setOpen(false); }} style={styles.item}>
              <Text maxFontSizeMultiplier={compactFontScale} style={styles.name}>
                {voice ? [voice.name, voice.language, voice.quality === 'Enhanced' && 'Enhanced'].filter(Boolean).join(' · ') : automatic}
              </Text>
              {checked && <Check color={colors.kintsugi} size={18} />}
            </Pressable>
          );
        })}
      </View>}
      {!compact && <>
        <Text style={typography.meta}>Speaking Pace</Text>
        <View style={styles.row}>
          {(['calm', 'normal'] as const).map((value) =>
            <Choice key={value} label={value === 'calm' ? 'Calm' : 'Normal'} selected={pace === value}
              choose={() => { stop(); void updateVoicePreferences({ pace: value }); }} />)}
        </View>
      </>}
      <Action icon={Volume2} label={playing ? 'Stop Preview' : 'Preview Voice'} onPress={() => void play()} />
      {failed && <Text style={typography.meta} accessibilityRole="alert">Voice preview unavailable. Try another English voice.</Text>}
      {!compact && <>
        <Text style={typography.meta}>Pause Patience</Text>
        <View style={styles.row}>
          {([3000, 4500, 6000] as const).map((ms) =>
            <Choice key={ms} label={ms / 1000 + 's'} selected={patienceMs === ms}
              choose={() => void updateVoicePreferences({ patienceMs: ms })} />)}
        </View>
        <Text style={typography.meta}>How long Yume listens for another thought after you pause.</Text>
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { width: '100%', gap: spacing.cardGap },
  picker: { width: '100%', flexDirection: 'row', alignItems: 'center', minHeight: sizes.action,
    backgroundColor: colors.sumi, paddingHorizontal: spacing.md, borderRadius: radii.panel },
  list: { width: '100%' },
  item: { width: '100%', flexDirection: 'row', alignItems: 'center', minHeight: sizes.iconButton,
    borderBottomWidth: 1, borderColor: colors.hairline, paddingVertical: spacing.sm },
  name: { ...typography.body, flex: 1, color: colors.washi, marginRight: spacing.sm },
  row: { width: '100%', flexDirection: 'row', justifyContent: 'space-between' },
  option: { flex: 1, marginHorizontal: 2, minHeight: sizes.iconButton, alignItems: 'center',
    justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink },
  selected: { backgroundColor: colors.washi },
  optionLabel: { ...typography.meta, color: colors.washi },
  selectedLabel: { color: colors.sumi },
});
