import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { dreamGreeting, dreamNudges, isDreamCloudEnabled, isLatinText, sampleDreamFragments } from '../analysis';
import { createCallVoice, warmDeviceVoice } from './speech';

const SILENCE_MS = 5_000;
const SPEECH_THRESHOLD_DB = -45;
const METER_INTERVAL_MS = 150;

type Phase = 'idle' | 'preparing' | 'speaking' | 'listening' | 'saving';
type Capture = 'microphone' | 'text' | 'sample';

export type WakeRecording = {
  audioUri?: string;
  transcript?: string;
  demo?: boolean;
  demoScenario?: 'lantern';
};

type CallOptions = {
  preview: boolean;
  onRecording: (recording: WakeRecording) => void;
  onCheckIn: () => void;
};

const RECORDER_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  isMeteringEnabled: true,
};

const PLAYBACK_MODE = { playsInSilentMode: true, allowsRecording: false };
const RECORDING_MODE = { playsInSilentMode: true, allowsRecording: true, shouldRouteThroughEarpiece: false };

async function persistRecording(uri: string) {
  const directory = new Directory(Paths.document, 'dream-recordings');
  directory.create({ intermediates: true, idempotent: true });
  const source = new File(uri);
  const destination = new File(directory, source.name);
  await source.move(destination);
  return destination.uri;
}

function discardRecording(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The operating system can reclaim the recorder's temporary file first.
  }
}

export function useWakeConversation({ preview, onRecording, onCheckIn }: CallOptions) {
  const recorder = useAudioRecorder(RECORDER_OPTIONS);
  const [phase, setPhase] = useState<Phase>('idle');
  const [capture, setCapture] = useState<Capture>('microphone');
  const [caption, setCaption] = useState('');
  const [notice, setNotice] = useState('');
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);

  const live = useRef(true);
  const closing = useRef(false);
  const revision = useRef(0);
  const working = useRef(false);
  const paused = useRef(false);
  const voice = useRef<ReturnType<typeof createCallVoice> | null>(null);
  const recorderJob = useRef(Promise.resolve());
  const prepared = useRef(false);
  const pendingFile = useRef<string | null>(null);
  const lastSpeechAt = useRef<number | null>(null);
  const speechSamples = useRef(0);
  const heardSpeech = useRef(false);
  const nudgeCount = useRef(0);
  const checkSilence = useRef<() => void>(() => undefined);

  useEffect(() => {
    live.current = true;
    void warmDeviceVoice();
    return () => {
      live.current = false;
      voice.current?.close();
    };
  }, []);

  function isOpen(operation = revision.current) {
    return live.current && !closing.current && revision.current === operation;
  }

  // Mic transitions run in order even when the user ends a call during a nudge.
  function runRecorder<T>(job: () => Promise<T>) {
    const next = recorderJob.current.then(job);
    recorderJob.current = next.then(() => undefined, () => undefined);
    return next;
  }

  function startRecording(operation: number) {
    return runRecorder(async () => {
      if (!isOpen(operation)) return;
      await setAudioModeAsync(RECORDING_MODE);
      if (!isOpen(operation)) return;
      await recorder.prepareToRecordAsync(RECORDER_OPTIONS);
      prepared.current = true;
      recorder.record();
      // The active microphone does not record the assistant's own voice.
      recorder.pause();
    });
  }

  function resumeRecording(operation: number) {
    return runRecorder(async () => {
      if (!isOpen(operation) || !prepared.current) return;
      await setAudioModeAsync(RECORDING_MODE);
      if (!isOpen(operation)) return;
      lastSpeechAt.current = null;
      speechSamples.current = 0;
      recorder.record();
    });
  }

  function finishRecording() {
    return runRecorder(async () => {
      if (!prepared.current) return pendingFile.current;
      await recorder.stop();
      prepared.current = false;
      pendingFile.current = recorder.uri;
      return pendingFile.current;
    });
  }

  async function begin() {
    if (working.current || closing.current) return;
    working.current = true;
    const operation = revision.current;
    setPhase('preparing');
    let input: Capture = 'microphone';
    const callVoice = createCallVoice(isDreamCloudEnabled);
    voice.current = callVoice;
    callVoice.prepare(dreamGreeting);

    try {
      if (input === 'microphone') {
        try {
          const permission = await AudioModule.requestRecordingPermissionsAsync();
          if (!isOpen(operation)) return;
          if (!permission.granted) throw new Error('Microphone permission was denied.');
          await startRecording(operation);
        } catch {
          if (!isOpen(operation)) return;
          const unused = await finishRecording().catch(() => null);
          if (unused) discardRecording(unused);
          pendingFile.current = null;
          input = 'text';
          setNotice('Microphone unavailable. You can type what you remember.');
        }
      }

      if (!isOpen(operation)) return;
      setCapture(input);
      if (preview && input === 'microphone' && !isDreamCloudEnabled) {
        setNotice('Your recording stays on this device. Use a sample dream to preview analysis.');
      }
      await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
      if (!isOpen(operation)) return;
      setPhase('speaking');
      setCaption(dreamGreeting);
      await callVoice.speak(dreamGreeting, 1_400);
      if (!isOpen(operation)) return;
      if (input === 'microphone') await resumeRecording(operation);
      if (isOpen(operation)) setPhase('listening');
    } catch {
      if (!isOpen(operation)) return;
      const unused = await finishRecording().catch(() => null);
      if (unused) discardRecording(unused);
      pendingFile.current = null;
      setCapture('text');
      setNotice('Microphone unavailable. You can type what you remember.');
      setPhase('listening');
    } finally {
      working.current = false;
    }
  }

  async function nudge() {
    const message = dreamNudges[nudgeCount.current];
    if (!message || working.current || paused.current || !isOpen()) return;
    working.current = true;
    const operation = revision.current;

    try {
      const quiet = await runRecorder(async () => {
        if (!isOpen(operation) || paused.current || !prepared.current) return false;
        const { isRecording, metering } = recorder.getStatus();
        if (!isRecording || metering === undefined || metering > SPEECH_THRESHOLD_DB) return false;
        recorder.pause();
        await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
        return true;
      });
      if (!quiet || !isOpen(operation)) return;
      nudgeCount.current += 1;
      setLevel(0);
      setCaption(message);
      setPhase('speaking');
      await voice.current?.speak(message);
      await resumeRecording(operation);
    } catch {
      if (isOpen(operation)) setNotice('The microphone was interrupted. You can save what you shared.');
    } finally {
      working.current = false;
      if (isOpen(operation)) setPhase('listening');
    }
  }

  checkSilence.current = () => { void nudge(); };

  useEffect(() => {
    if (phase !== 'listening' || capture !== 'microphone' || muted) return;
    const timer = setInterval(() => {
      if (closing.current || working.current || paused.current || !prepared.current) return;
      const { metering, isRecording } = recorder.getStatus();
      if (!isRecording || typeof metering !== 'number') return;
      const now = Date.now();
      setLevel(Math.min(1, Math.max(0, (metering + 58) / 39)));
      if (metering > SPEECH_THRESHOLD_DB) {
        speechSamples.current += 1;
        if (speechSamples.current < 2) return;

        heardSpeech.current = true;
        if (lastSpeechAt.current === null) {
          const next = dreamNudges[nudgeCount.current];
          if (next) voice.current?.prepare(next);
        }
        lastSpeechAt.current = now;
      } else {
        speechSamples.current = 0;
        if (lastSpeechAt.current !== null && now - lastSpeechAt.current >= SILENCE_MS && nudgeCount.current < dreamNudges.length) {
          checkSilence.current();
        }
      }
    }, METER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [capture, muted, phase, recorder]);

  async function toggleMute() {
    if (phase !== 'listening' || working.current || !isOpen()) return;
    working.current = true;
    const operation = revision.current;
    const wasPaused = paused.current;
    paused.current = !wasPaused;
    setMuted(!wasPaused);
    try {
      if (capture !== 'microphone' || !prepared.current) return;
      if (wasPaused) await resumeRecording(operation);
      else await runRecorder(async () => {
        if (!isOpen(operation) || !prepared.current) return;
        recorder.pause();
        setLevel(0);
      });
    } catch {
      if (!isOpen(operation)) return;
      paused.current = wasPaused;
      setMuted(wasPaused);
      setNotice('The microphone could not be changed. Try again.');
    } finally {
      working.current = false;
    }
  }

  async function sample() {
    if (phase !== 'listening' || working.current || !isOpen()) return;
    working.current = true;
    const operation = revision.current;
    try {
      const uri = await finishRecording();
      if (!isOpen(operation)) return;
      if (uri) discardRecording(uri);
      pendingFile.current = null;
      setCapture('sample');
      setCaption('A red lantern floated across still water.');
      setNotice('Sample dream ready to save.');
      await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
    } catch {
      if (isOpen(operation)) setNotice('The sample could not be opened. You can save your recording.');
    } finally {
      working.current = false;
    }
  }

  async function end(draft = '') {
    if (closing.current) return;
    const transcript = capture === 'sample' ? sampleDreamFragments.join('\n') : draft.trim();
    if (capture === 'text' && !transcript) {
      setNotice('Write a detail or choose No dream today.');
      return;
    }
    if (capture === 'text' && !isLatinText(transcript)) {
      setNotice('Write your dream in English to save it.');
      return;
    }

    closing.current = true;
    revision.current += 1;
    voice.current?.close();
    setPhase('saving');
    try {
      let audioUri: string | undefined;
      if (capture === 'microphone') {
        const duration = prepared.current ? recorder.getStatus().durationMillis : 0;
        const shouldKeep = heardSpeech.current || duration >= 850 || !!pendingFile.current;
        const uri = await finishRecording();
        if (uri && shouldKeep) audioUri = await persistRecording(uri);
        else if (uri) discardRecording(uri);
        pendingFile.current = null;
        await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
      }
      if (!live.current) return;
      if (!audioUri && !transcript) {
        closing.current = false;
        setCapture('text');
        setPhase('listening');
        setNotice('No speech was captured. You can type a detail or choose No dream today.');
        return;
      }

      onRecording({
        audioUri,
        transcript: transcript || undefined,
        demo: capture === 'sample' || (preview && capture === 'text'),
        demoScenario: capture === 'sample' ? 'lantern' : undefined,
      });
    } catch {
      if (!live.current) return;
      closing.current = false;
      setNotice('Your recording could not be saved. Try End Call & Save again.');
      setPhase('listening');
    }
  }

  async function checkIn() {
    if (closing.current) return;
    closing.current = true;
    revision.current += 1;
    voice.current?.close();
    setPhase('saving');
    const uri = await finishRecording().catch(() => null);
    if (uri) discardRecording(uri);
    pendingFile.current = null;
    await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
    if (live.current) onCheckIn();
  }

  return { phase, capture, caption, notice, muted, level, begin, toggleMute, sample, end, checkIn };
}
