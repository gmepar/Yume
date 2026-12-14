import type { AudioPlayer, AudioSource, AudioStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getAudio, playbackMode } from '../call/nativeAudio';
import { ChevronLeft, ChevronRight, Pause, Play } from '../../ui/icons';
import { colors, compactFontScale, opacity, radii, sizes, spacing, stroke, typography } from '../../theme/tokens';

const morningRain: number = require('../alarm/assets/morning_rain.wav');
const inkBars = [6, 11, 16, 11, 21, 27, 22, 13, 17, 24, 30, 25, 19, 12, 21, 25, 28, 18, 11, 17, 24, 17, 11, 7];

function timeLabel(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function ClipPlayer({ source, ambient }: { source: AudioSource; ambient: boolean }) {
  const playerRef = useRef<AudioPlayer | null>(null);
  const [status, setStatus] = useState<AudioStatus>();
  const [error, setError] = useState(false);
  const focused = useRef(false);
  const starting = useRef(false);
  const { duration = 0, currentTime = 0, playing = false } = status ?? {};
  const hasDuration = Number.isFinite(duration) && duration > 0;
  const fraction = hasDuration && Number.isFinite(currentTime)
    ? Math.max(0, Math.min(1, currentTime / duration))
    : 0;
  const playbackFailed = error || Boolean(status?.error);
  const Icon = playing ? Pause : Play;
  const time = `${timeLabel(currentTime)} / ${hasDuration ? timeLabel(duration) : '–:––'}`;

  useEffect(() => {
    // A missing player or an unreadable recording should leave the dream readable.
    let subscription: { remove(): void } | undefined;
    try {
      const player = getAudio()?.createAudioPlayer(source, { updateInterval: 180 });
      if (!player) return setError(true);
      playerRef.current = player;
      setStatus(player.currentStatus);
      subscription = player.addListener('playbackStatusUpdate', setStatus);
    } catch {
      setError(true);
    }
    return () => {
      try { subscription?.remove(); } catch { /* Player already released. */ }
      try { playerRef.current?.remove(); } catch { /* Player already released. */ }
      playerRef.current = null;
    };
  }, [source]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      try {
        const player = playerRef.current;
        if (player?.playing) player.pause();
      } catch {
        // The native player can be released during route dismissal.
      }
    };
  }, []));

  async function togglePlayback() {
    const player = playerRef.current;
    if (!player || starting.current) return;
    starting.current = true;
    try {
      setError(false);
      if (player.playing) {
        player.pause();
        return;
      }
      await getAudio()?.setAudioModeAsync({ ...playbackMode, shouldPlayInBackground: false });
      if (!focused.current || playerRef.current !== player) return;
      if (status?.didJustFinish || (hasDuration && player.currentTime >= player.duration)) await player.seekTo(0);
      if (!focused.current || playerRef.current !== player) return;
      player.volume = ambient ? 0.35 : 1;
      player.play();
    } catch {
      if (focused.current) setError(true);
    } finally {
      starting.current = false;
    }
  }

  return (
    <View style={styles.clip}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${playing ? 'Pause' : 'Play'} ${ambient ? 'ambient preview' : 'voice memo'}`}
        onPress={() => { void togglePlayback(); }}
        android_ripple={{ color: colors.outline }} style={styles.play}
      >
        <Icon size={18} color={colors.washi} strokeWidth={1.5} />
      </Pressable>
      <View style={styles.readout}>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={ambient ? 'Ambient preview progress' : 'Voice memo progress'}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100), text: time }}
          style={styles.inkTrack}
        >
          {inkBars.map((height, index) => (
            <View key={index} style={[styles.bar, { height }, (index + 1) / inkBars.length <= fraction && styles.playedBar]} />
          ))}
        </View>
        <View style={styles.readoutLine}>
          <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={compactFontScale} style={styles.time}>
            {playbackFailed ? 'Audio is unavailable.' : ambient ? 'Ambient preview' : status?.isBuffering ? 'Loading audio…' : 'Voice recording'}
          </Text>
          {!playbackFailed && <Text maxFontSizeMultiplier={compactFontScale} style={styles.time}>{time}</Text>}
        </View>
      </View>
    </View>
  );
}

export function RecordingPlayer({ clips, ambient = false }: { clips: string[]; ambient?: boolean }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const index = Math.min(selectedIndex, Math.max(0, clips.length - 1));
  const uri = clips[index];
  const isPreview = !uri && ambient;
  if (!uri && !isPreview) return null;

  return (
    <View style={styles.container}>
      <ClipPlayer key={uri ?? 'ambient-preview'} source={uri ?? morningRain} ambient={isPreview} />
      {clips.length > 1 && (
        <View style={styles.selector}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous recording clip"
            accessibilityState={{ disabled: index === 0 }}
            disabled={index === 0}
            onPress={() => setSelectedIndex(index - 1)}
            style={[styles.clipButton, index === 0 && styles.disabled]}
          >
            <ChevronLeft size={20} color={colors.stone} strokeWidth={1.5} />
          </Pressable>
          <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={compactFontScale} style={styles.time}>Clip {index + 1} of {clips.length}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next recording clip"
            accessibilityState={{ disabled: index === clips.length - 1 }}
            disabled={index === clips.length - 1}
            onPress={() => setSelectedIndex(index + 1)}
            style={[styles.clipButton, index === clips.length - 1 && styles.disabled]}
          >
            <ChevronRight size={20} color={colors.stone} strokeWidth={1.5} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: radii.card, borderColor: colors.hairline, borderWidth: stroke.hairline, backgroundColor: colors.charcoal, padding: spacing.md },
  clip: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.cardGap },
  play: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.ink },
  readout: { flex: 1, minWidth: 0, gap: spacing.xs },
  inkTrack: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 30, gap: 2 },
  bar: { flex: 1, maxWidth: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.muted },
  playedBar: { backgroundColor: colors.washi },
  readoutLine: { width: '100%', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs },
  time: typography.meta,
  selector: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  clipButton: { width: sizes.iconButton, height: sizes.iconButton, justifyContent: 'center', alignItems: 'center' },
  disabled: { opacity: opacity.disabled },
});
