import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, compactFontScale, fonts, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { Check, ChevronDown, ChevronUp, Play, Square, Volume2 } from '../../ui/icons';
import { Action, pageText } from '../../ui/primitives';
import { cloudVoiceId, filterVoices, formatVoice, resolveVoice, type VoiceChoice, type VoiceFilter } from '../../voice/voiceCatalog';
import { isDreamCloudEnabled } from '../analysis';
import { setPlaybackMode } from './nativeAudio';
import { createCallVoice, prefersCloud, warmDeviceVoice } from './speech';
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

type VoiceRowProps = {
  title: string;
  subtitle: string;
  selected: boolean;
  recommended?: boolean;
  playing: boolean;
  onSelect: () => void;
  onPreview: () => void;
};

function VoiceRow({ title, subtitle, selected, recommended, playing, onSelect, onPreview }: VoiceRowProps) {
  const Icon = playing ? Square : Play;
  const previewColor = playing ? colors.sumi : colors.washi;
  return (
    <View style={[styles.item, selected && styles.chosen]}>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }}
        accessibilityLabel={[title, subtitle, recommended && 'Recommended'].filter(Boolean).join(', ')}
        onPress={onSelect} style={styles.selectVoice}>
        <View style={styles.copy}>
          <View style={styles.nameLine}>
            <Text style={styles.name} maxFontSizeMultiplier={compactFontScale}>{title}</Text>
            {recommended && <View style={styles.badge}>
              <Text style={styles.badgeLabel} maxFontSizeMultiplier={compactFontScale}>Recommended</Text>
            </View>}
          </View>
          <Text maxFontSizeMultiplier={compactFontScale} style={styles.subtitle}>{subtitle}</Text>
        </View>
        {selected && <Check size={16} color={colors.kintsugi} strokeWidth={2} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={(playing ? 'Stop preview of ' : 'Preview ') + title}
        onPress={onPreview} style={[styles.preview, playing && styles.playing]}>
        <Icon size={16} color={previewColor} fill={previewColor} strokeWidth={1.5} />
      </Pressable>
    </View>
  );
}

export function VoiceControls({ compact = false }: { compact?: boolean }) {
  const { voiceId, pace, patienceMs } = useVoicePreferences();
  const [voices, setVoices] = useState<VoiceChoice[]>();
  const [open, setOpen] = useState(!compact);
  const [filter, setFilter] = useState<VoiceFilter>('All');
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const preview = useRef<ReturnType<typeof createCallVoice> | null>(null);
  const choices = voices ?? [];
  const filtered = filterVoices(choices, filter);
  const cloud = prefersCloud(isDreamCloudEnabled, voiceId, choices);
  const selected = cloud ? undefined : resolveVoice(choices, voiceId);
  const summary = selected ? formatVoice(selected).title
    : cloud && (voices || voiceId === cloudVoiceId) ? 'Cloud voice'
    : voiceId && !voices ? 'Saved voice' : 'Best available voice';
  const Chevron = open ? ChevronUp : ChevronDown;

  const stop = useCallback(() => {
    preview.current?.close();
    preview.current = null;
    setPlaying(null);
  }, []);

  useFocusEffect(useCallback(() => {
    // Compact onboarding never starts the TTS engine until the picker opens.
    if (!open) return stop;
    let active = true;
    void warmDeviceVoice(true).then(list => { if (active) setVoices(list); })
      .catch(() => { if (active) setVoices([]); });
    return () => { active = false; stop(); };
  }, [open, stop]));

  function select(id: string) {
    stop();
    setFailed(false);
    void updateVoicePreferences({ voiceId: id });
    if (compact) setOpen(false);
  }

  async function play(voice?: VoiceChoice | 'cloud') {
    const id = voice === 'cloud' ? cloudVoiceId : voice?.id ?? 'current';
    stop();
    if (playing === id) return;
    const current = createCallVoice(isDreamCloudEnabled, voice);
    preview.current = current;
    setPlaying(id);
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
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.heading}
        onPress={() => { stop(); setFailed(false); setFilter('All'); setOpen(!open); }}>
        <View style={styles.copy}>
          <Text style={pageText.section} maxFontSizeMultiplier={compactFontScale}>{compact ? 'Morning voice' : 'Voice & Pacing'}</Text>
          {!open && <Text style={styles.subtitle} maxFontSizeMultiplier={compactFontScale}>{summary}</Text>}
        </View>
        <Chevron color={colors.stone} size={18} />
      </Pressable>
      {open && <>
        <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Filter voices">
          {(['All', 'Female', 'Male'] as const).map(value =>
            <Choice key={value} label={value} selected={value === filter}
              choose={() => { stop(); setFailed(false); setFilter(value); }} />)}
        </View>
        <View style={styles.list}>
          {filtered.map(voice =>
            <VoiceRow key={voice.id} {...formatVoice(voice)} selected={voice === selected}
              recommended={voice === choices[0] && voice.natural} playing={playing === voice.id}
              onSelect={() => select(voice.id)} onPreview={() => void play(voice)} />)}
          {!filtered.length && <Text style={typography.meta} accessibilityLiveRegion="polite">
            {!voices ? 'Finding English voices…' : !voices.length ? 'No English voices found on this device.'
              : 'No matching voices. Choose All to hear the other options.'}
          </Text>}
          {isDreamCloudEnabled && filter === 'All' && voices && <VoiceRow title="Cloud voice" subtitle="English · Requires internet"
            selected={cloud} playing={playing === cloudVoiceId} onSelect={() => select(cloudVoiceId)}
            onPreview={() => void play('cloud')} />}
        </View>
      </>}
      {(!open || (voices?.length === 0 && !isDreamCloudEnabled)) &&
        <Action icon={Volume2} label={playing ? 'Stop Preview' : 'Preview Voice'} onPress={() => void play()} />}
      {failed && <Text style={typography.meta} accessibilityRole="alert">Voice preview unavailable. Try another English voice.</Text>}
      {!compact && <>
        <Text style={typography.meta}>Speaking Pace</Text>
        <View style={styles.row}>
          {(['calm', 'normal'] as const).map(value =>
            <Choice key={value} label={value === 'calm' ? 'Calm' : 'Normal'} selected={pace === value}
              choose={() => { stop(); void updateVoicePreferences({ pace: value }); }} />)}
        </View>
        <Text style={typography.meta}>Pause Patience</Text>
        <View style={styles.row}>
          {([3000, 4500, 6000] as const).map(ms =>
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
  heading: { width: '100%', minHeight: sizes.iconButton, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  list: { width: '100%', gap: spacing.sm },
  item: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.sm,
    borderRadius: radii.panel, borderWidth: stroke.hairline, borderColor: colors.hairline, backgroundColor: colors.sumi },
  chosen: { borderColor: colors.kintsugi, backgroundColor: colors.goldWash },
  selectVoice: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    minHeight: sizes.action, paddingLeft: spacing.cardGap, paddingVertical: spacing.cardGap },
  copy: { flex: 1, minWidth: 0, gap: spacing.xs },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  name: { ...typography.body, fontFamily: fonts.sansMedium, flexShrink: 1, color: colors.washi },
  subtitle: { ...typography.meta, color: colors.stone },
  badge: { alignSelf: 'center', backgroundColor: colors.goldWash, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radii.pill },
  badgeLabel: { ...typography.meta, fontSize: 11, lineHeight: 15, color: colors.kintsugi },
  preview: { width: sizes.iconButton, height: sizes.iconButton, flexShrink: 0, alignItems: 'center',
    justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink },
  playing: { backgroundColor: colors.washi },
  row: { width: '100%', flexDirection: 'row', gap: spacing.sm },
  option: { flex: 1, minHeight: sizes.iconButton, alignItems: 'center', justifyContent: 'center',
    borderRadius: radii.pill, backgroundColor: colors.ink },
  selected: { backgroundColor: colors.washi },
  optionLabel: { ...typography.meta, color: colors.washi },
  selectedLabel: { color: colors.sumi },
});
