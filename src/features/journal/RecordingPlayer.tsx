import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../theme/tokens';

function timeLabel(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function ClipPlayer({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);
  const hasDuration = status.duration > 0 && Number.isFinite(status.duration);
  const progress = hasDuration && Number.isFinite(status.currentTime)
    ? Math.max(0, Math.min(100, status.currentTime / status.duration * 100))
    : 0;
  const playbackFailed = error || ('error' in status && Boolean(status.error));
  const Icon = status.playing ? Pause : Play;

  async function togglePlayback() {
    try {
      setError(false);
      if (player.playing) {
        player.pause();
        return;
      }
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (status.didJustFinish || (hasDuration && player.currentTime >= player.duration)) await player.seekTo(0);
      player.play();
    } catch {
      setError(true);
    }
  }

  return (
    <View style={styles.clip}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? 'Pause recording' : 'Play recording'}
        onPress={togglePlayback}
        style={({ pressed }) => [styles.play, pressed && styles.pressed]}
      >
        <Icon size={18} color={colors.washi} strokeWidth={1.5} />
      </Pressable>
      <View style={styles.readout}>
        <View style={styles.track}>
          <View style={[styles.progress, { width: `${progress}%` }]} />
        </View>
        {playbackFailed ? (
          <Text accessibilityLiveRegion="polite" style={styles.time}>This recording could not be played.</Text>
        ) : (
          <Text style={styles.time}>
            {timeLabel(status.currentTime)}{hasDuration ? ` / ${timeLabel(status.duration)}` : ''}
          </Text>
        )}
      </View>
    </View>
  );
}

export function RecordingPlayer({ clips }: { clips: string[] }) {
  const [index, setIndex] = useState(0);
  const uri = clips[index];
  if (!uri) return null;

  return (
    <View style={styles.container}>
      <ClipPlayer key={uri} uri={uri} />
      {clips.length > 1 && (
        <View style={styles.selector}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous recording clip"
            disabled={index === 0}
            onPress={() => setIndex((current) => Math.max(0, current - 1))}
            style={[styles.clipButton, index === 0 && styles.disabled]}
          >
            <ChevronLeft size={20} color={colors.stone} strokeWidth={1.5} />
          </Pressable>
          <Text accessibilityLiveRegion="polite" style={styles.time}>Clip {index + 1} of {clips.length}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next recording clip"
            disabled={index === clips.length - 1}
            onPress={() => setIndex((current) => Math.min(clips.length - 1, current + 1))}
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
  container: { borderRadius: 10, borderColor: colors.hairline, borderWidth: 1, backgroundColor: colors.charcoal, padding: 10 },
  clip: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 8 },
  play: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.ink },
  pressed: { opacity: 0.7 },
  readout: { flex: 1, gap: 6 },
  track: { backgroundColor: colors.hairline, borderRadius: 3, height: 4, overflow: 'hidden' },
  progress: { backgroundColor: colors.kintsugi, height: '100%' },
  time: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.stone },
  selector: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 4 },
  clipButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  disabled: { opacity: 0.3 },
});
