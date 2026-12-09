import { setAudioModeAsync, type AudioSource, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, Pause, Play } from '../../ui/icons';
import { colors, fonts } from '../../theme/tokens';

const morningRain: number = require('../alarm/assets/morning_rain.wav');
const inkBars = [6, 11, 16, 11, 21, 27, 22, 13, 17, 24, 30, 25, 19, 12, 21, 25, 28, 18, 11, 17, 24, 17, 11, 7];

function timeLabel(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function ClipPlayer({ source, ambient }: { source: AudioSource; ambient: boolean }) {
  const player = useAudioPlayer(source, { updateInterval: 180 });
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  const focused = useRef(false);
  const starting = useRef(false);
  const hasDuration = Number.isFinite(status.duration) && status.duration > 0;
  const fraction = hasDuration && Number.isFinite(status.currentTime)
    ? Math.max(0, Math.min(1, status.currentTime / status.duration))
    : 0;
  const playbackFailed = error || Boolean(status.error);
  const Icon = status.playing ? Pause : Play;
  const time = `${timeLabel(status.currentTime)} / ${hasDuration ? timeLabel(status.duration) : '–:––'}`;

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      try {
        if (player.playing) player.pause();
      } catch {
        // The audio hook can release the native player during route dismissal.
      }
    };
  }, [player]));

  async function togglePlayback() {
    if (starting.current) return;
    starting.current = true;
    try {
      setError(false);
      if (player.playing) {
        player.pause();
        return;
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldPlayInBackground: false });
      if (!focused.current) return;
      if (status.didJustFinish || (hasDuration && player.currentTime >= player.duration)) await player.seekTo(0);
      if (!focused.current) return;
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
        accessibilityLabel={`${status.playing ? 'Pause' : 'Play'} ${ambient ? 'ambient preview' : 'voice memo'}`}
        onPress={() => { void togglePlayback(); }}
        style={({ pressed }) => [styles.play, pressed && styles.pressed]}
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
          <Text accessibilityLiveRegion="polite" style={styles.time}>
            {playbackFailed ? 'Audio is unavailable.' : ambient ? 'Ambient preview' : status.isBuffering ? 'Loading audio…' : 'Voice recording'}
          </Text>
          {!playbackFailed && <Text style={styles.time}>{time}</Text>}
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
          <Text accessibilityLiveRegion="polite" style={styles.time}>Clip {index + 1} of {clips.length}</Text>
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
  container: { borderRadius: 15, borderColor: colors.hairline, borderWidth: 1, backgroundColor: colors.charcoal, padding: 12 },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  play: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24, backgroundColor: '#413226', borderColor: '#574539', borderWidth: 1 },
  pressed: { opacity: 0.75 },
  readout: { flex: 1, gap: 3 },
  inkTrack: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 30, gap: 2 },
  bar: { flex: 1, maxWidth: 4, borderRadius: 3, backgroundColor: '#514437' },
  playedBar: { backgroundColor: colors.kintsugi },
  readoutLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 5 },
  time: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.stone, fontVariant: ['tabular-nums'] },
  selector: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 },
  clipButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  disabled: { opacity: 0.3 },
});
