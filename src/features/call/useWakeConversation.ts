import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  getDreamGreeting,
  getDreamReply,
  isDreamCloudEnabled,
  transcribeDream,
  type DreamDialogueTurn,
  type DreamPersona,
} from '../analysis';
import { speakDream } from './speech';

export const DREAM_SILENCE_MS = 4_500;
const LOUD_ENOUGH_DB = -45;
const METER_INTERVAL_MS = 150;

type Phase = 'idle' | 'preparing' | 'speaking' | 'listening' | 'processing' | 'ready' | 'saving';
type Capture = 'microphone' | 'text' | 'sample';
type Clip = { uri: string; transcript?: string };

export type WakeRecording = {
  audioUri?: string;
  audioUris?: string[];
  transcript?: string;
  language?: string;
  demo?: boolean;
  demoScenario?: 'lantern';
};

type CallOptions = {
  persona: DreamPersona;
  locale: string;
  preview: boolean;
  onDetectedLanguage: (language: string) => void;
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

const SAMPLE_EN = [
  'I walked along the shore under a pale moon. A single red lantern floated out over the water.',
  'I felt curious and calm, like the lantern knew where it was going.',
  'I remember the vermilion light reflecting in the water just before I woke up.',
];
const SAMPLE_KA = [
  'მკრთალი მთვარის შუქზე ნაპირს მივუყვებოდი. წყალზე ერთი წითელი ფარანი მიცურავდა.',
  'ცნობისმოყვარეობასა და სიმშვიდეს ვგრძნობდი, თითქოს ფარანმა იცოდა, საით მიდიოდა.',
  'გაღვიძებამდე წყალზე არეკლილი წითელი შუქი დამამახსოვრდა.',
];

function localQuestion(language: string, index: number) {
  if (language.startsWith('ka')) {
    return index === 1 ? 'რა გრძნობა დაგრჩა გაღვიძებისას?' : 'კიდევ რომელი დეტალი გახსოვს ყველაზე მკაფიოდ?';
  }
  return index === 1 ? 'What feeling stayed with you when you woke?' : 'Which detail do you remember most clearly?';
}

function textLanguage(message: string, fallback: string) {
  if (/[\u10A0-\u10FF\u1C90-\u1CBF]/.test(message)) return 'ka';
  if (fallback.startsWith('ka') && /[a-z]/i.test(message)) return 'en';
  return fallback;
}

function persistClip(uri: string) {
  const directory = new Directory(Paths.document, 'dream-recordings');
  directory.create({ intermediates: true, idempotent: true });
  const source = new File(uri);
  const destination = new File(directory, source.name);
  source.move(destination);
  return destination.uri;
}

function discardClip(uri: string) {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // An unavailable file can already have been reclaimed by the OS.
  }
}

export function useWakeConversation({
  persona,
  locale,
  preview,
  onDetectedLanguage,
  onRecording,
  onCheckIn,
}: CallOptions) {
  const recorder = useAudioRecorder(RECORDER_OPTIONS);
  const [phase, setPhase] = useState<Phase>('idle');
  const [capture, setCapture] = useState<Capture>(Platform.OS === 'web' ? 'text' : 'microphone');
  const [caption, setCaption] = useState('');
  const [notice, setNotice] = useState('');
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [turnCount, setTurnCount] = useState(0);
  const live = useRef(true);
  const closing = useRef(false);
  const revision = useRef(0);
  const working = useRef(false);
  const speech = useRef<AbortController | null>(null);
  const currentLanguage = useRef(locale);
  const history = useRef<DreamDialogueTurn[]>([]);
  const savedClips = useRef<Clip[]>([]);
  const recorderJob = useRef(Promise.resolve());
  const activeClip = useRef(false);
  const pendingFile = useRef<string | null>(null);
  const heard = useRef(false);
  const soundAt = useRef(0);
  const speechSamples = useRef(0);
  const turns = useRef(0);
  const turnDetector = useRef<() => void>(() => undefined);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      speech.current?.abort();
    };
  }, [recorder]);

  function isOpen(operation = revision.current) {
    return live.current && !closing.current && revision.current === operation;
  }

  function runRecorder<T>(job: () => Promise<T>) {
    const next = recorderJob.current.then(job);
    recorderJob.current = next.then(() => undefined, () => undefined);
    return next;
  }

  function resetMeter() {
    heard.current = false;
    soundAt.current = 0;
    speechSamples.current = 0;
    setLevel(0);
  }

  async function startClip(operation: number, paused = false) {
    await runRecorder(async () => {
      if (!isOpen(operation)) return;
      await setAudioModeAsync(RECORDING_MODE);
      if (!isOpen(operation)) return;
      await recorder.prepareToRecordAsync(RECORDER_OPTIONS);
      activeClip.current = true;
      if (!isOpen(operation)) return;
      recorder.record();
      if (paused) recorder.pause();
      resetMeter();
    });
  }

  function resumeClip(operation: number) {
    return runRecorder(async () => {
      if (!isOpen(operation) || !activeClip.current) return;
      await setAudioModeAsync(RECORDING_MODE);
      if (!isOpen(operation)) return;
      if (heard.current) soundAt.current = Date.now();
      recorder.record();
    });
  }

  function stopClip(keep: boolean) {
    return runRecorder(async () => {
      if (activeClip.current) {
        await recorder.stop();
        activeClip.current = false;
        pendingFile.current = recorder.uri;
      }

      const uri = pendingFile.current;
      if (!uri) return undefined;
      if (!keep) {
        discardClip(uri);
        pendingFile.current = null;
        return undefined;
      }

      const clip: Clip = { uri: persistClip(uri) };
      savedClips.current.push(clip);
      pendingFile.current = null;
      return clip;
    });
  }

  async function say(message: string, language: string, demo: boolean, operation: number) {
    if (!isOpen(operation)) return;
    setCaption(message);
    setPhase('speaking');
    history.current.push({ role: 'assistant', text: message });
    if (Platform.OS !== 'web') {
      await runRecorder(async () => {
        if (isOpen(operation)) await setAudioModeAsync(PLAYBACK_MODE);
      }).catch(() => undefined);
      if (!isOpen(operation)) return;
    }
    const controller = new AbortController();
    speech.current = controller;
    await speakDream({ message, language, persona, demo }, controller.signal);
    if (speech.current === controller) speech.current = null;
  }

  function remember(text: string, language: string) {
    if (!text) return;
    history.current.push({ role: 'user', text });
    if (language && language !== 'und') {
      currentLanguage.current = language;
      onDetectedLanguage(language);
    }
  }

  async function begin() {
    if (working.current || closing.current) return;
    working.current = true;
    const operation = revision.current;
    setPhase('preparing');
    const greeting = getDreamGreeting(persona, locale);
    currentLanguage.current = greeting.language;
    let input: Capture = Platform.OS === 'web' ? 'text' : 'microphone';

    try {
      if (input === 'microphone') {
        try {
          const permission = await AudioModule.requestRecordingPermissionsAsync();
          if (!isOpen(operation)) return;
          if (!permission.granted) throw new Error('Microphone permission was denied.');
          await startClip(operation, true);
        } catch {
          if (!isOpen(operation)) return;
          await stopClip(false).catch(() => undefined);
          await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
          if (!isOpen(operation)) return;
          input = 'text';
          setNotice('Microphone unavailable. You can type what you remember.');
        }
      }
      if (!isOpen(operation)) return;
      setCapture(input);
      if (preview && input === 'microphone' && !isDreamCloudEnabled) {
        setNotice('Your recording stays on this device. Use a sample dream to preview analysis.');
      }
      await say(greeting.message, greeting.language, preview && input === 'text', operation);
      if (!isOpen(operation)) return;
      if (input === 'microphone') await resumeClip(operation);
      if (isOpen(operation)) setPhase('listening');
    } catch {
      if (!isOpen(operation)) return;
      await stopClip(false).catch(() => undefined);
      await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
      if (!isOpen(operation)) return;
      setCapture('text');
      setNotice('Microphone unavailable. You can type what you remember.');
      setPhase('listening');
    } finally {
      working.current = false;
    }
  }

  async function askOrFinish(input: Capture, operation: number) {
    if (!isOpen(operation)) return;
    turns.current += 1;
    setTurnCount(turns.current);
    if (turns.current >= 3) {
      setPhase('ready');
      return;
    }

    let message = localQuestion(currentLanguage.current, turns.current);
    const demo = input === 'sample' || (preview && input === 'text');
    if (demo || (isDreamCloudEnabled && history.current.some((turn) => turn.role === 'user'))) {
      try {
        const reply = await getDreamReply({
          turns: history.current,
          persona,
          language: currentLanguage.current,
          demo,
        });
        if (!isOpen(operation)) return;
        if (reply.message.trim()) {
          message = reply.message;
          currentLanguage.current = reply.language;
        }
      } catch {
        // Continue with an offline question if the service is unreachable.
      }
    }
    await say(message, currentLanguage.current, demo, operation);
    if (!isOpen(operation)) return;
    if (input === 'microphone') {
      try {
        await startClip(operation);
      } catch {
        if (!isOpen(operation)) return;
        setPhase('ready');
        setNotice('Your first recording is safe. End the call to save it.');
        return;
      }
    }
    if (isOpen(operation)) setPhase('listening');
  }

  async function captureTurn() {
    if (working.current || !isOpen()) return;
    working.current = true;
    const operation = revision.current;
    setPhase('processing');
    setLevel(0);
    try {
      const clip = await stopClip(true);
      if (!isOpen(operation)) return;
      if (!clip) throw new Error('The microphone did not return a recording.');
      if (isDreamCloudEnabled) {
        try {
          const result = await transcribeDream(clip.uri);
          clip.transcript = result.transcript;
          if (isOpen(operation)) remember(result.transcript, result.language);
        } catch {
          if (isOpen(operation)) setNotice('Recording saved on this device. Transcription can be retried.');
        }
      }
      await askOrFinish('microphone', operation);
    } catch {
      if (!isOpen(operation)) return;
      setNotice('Recording storage is unavailable. Try ending the call again.');
      setPhase('ready');
    } finally {
      working.current = false;
    }
  }

  turnDetector.current = () => void captureTurn();

  useEffect(() => {
    if (phase !== 'listening' || capture !== 'microphone' || muted) return;
    const timer = setInterval(() => {
      if (closing.current || !activeClip.current) return;
      const { metering, isRecording } = recorder.getStatus();
      if (!isRecording || typeof metering !== 'number') return;
      const now = Date.now();
      setLevel(Math.min(1, Math.max(0, (metering + 58) / 39)));
      if (metering > LOUD_ENOUGH_DB) {
        speechSamples.current += 1;
        if (heard.current || speechSamples.current >= 2) {
          heard.current = true;
          soundAt.current = now;
        }
      } else {
        speechSamples.current = 0;
      }
      if (heard.current && now - soundAt.current >= DREAM_SILENCE_MS) turnDetector.current();
    }, METER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [capture, muted, phase, recorder]);

  async function toggleMute() {
    if (phase !== 'listening' || !isOpen()) return;
    setMuted(!muted);
    if (capture !== 'microphone' || !activeClip.current) return;
    const operation = revision.current;
    try {
      if (muted) await resumeClip(operation);
      else await runRecorder(async () => {
        if (!isOpen(operation) || !activeClip.current) return;
        recorder.pause();
        setLevel(0);
        await setAudioModeAsync(PLAYBACK_MODE);
      });
    } catch {
      if (!isOpen(operation)) return;
      setMuted(muted);
      setNotice('The microphone state could not be changed. Try again.');
    }
  }

  async function submitText(text: string, useSample = false) {
    const message = text.trim();
    if (!message || working.current || !isOpen() || phase !== 'listening') return;
    working.current = true;
    const operation = revision.current;
    setPhase('processing');
    setMuted(false);
    try {
      if (useSample && capture !== 'sample') {
        if (capture === 'microphone') {
          await stopClip(false);
          await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
        }
        if (!isOpen(operation)) return;
        setCapture('sample');
        setNotice('');
      }
      remember(message, textLanguage(message, currentLanguage.current));
      await askOrFinish(useSample ? 'sample' : capture, operation);
    } catch {
      if (!isOpen(operation)) return;
      setNotice('The call was interrupted. You can still save what you shared.');
      setPhase('ready');
    } finally {
      working.current = false;
    }
  }

  function sample() {
    const options = currentLanguage.current.startsWith('ka') ? SAMPLE_KA : SAMPLE_EN;
    return submitText(options[turns.current] ?? '', true);
  }

  async function end(draft = '') {
    if (closing.current) return;
    const message = draft.trim();
    const hasText = history.current.some((turn) => turn.role === 'user');
    if (capture !== 'microphone' && !message && !hasText) {
      setNotice('Share a detail or choose No dream today.');
      return;
    }

    closing.current = true;
    revision.current += 1;
    speech.current?.abort();
    setPhase('saving');
    try {
      if (message && capture !== 'microphone') remember(message, textLanguage(message, currentLanguage.current));
      if (capture === 'microphone') {
        const duration = activeClip.current ? recorder.getStatus().durationMillis : 0;
        await stopClip(heard.current || duration >= 850 || !!pendingFile.current);
        await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
      }
      if (!live.current) return;

      const audioUris = savedClips.current.map((clip) => clip.uri);
      const transcript = audioUris.length > 0
        ? savedClips.current.every((clip) => clip.transcript !== undefined)
          ? savedClips.current.map((clip) => clip.transcript).join('\n').trim()
          : undefined
        : history.current.filter((turn) => turn.role === 'user').map((turn) => turn.text).join('\n');
      if (!audioUris.length && !transcript) {
        closing.current = false;
        setCapture('text');
        setPhase('listening');
        setNotice('No speech was captured. You can type a detail or choose No dream today.');
        return;
      }
      onRecording({
        audioUri: audioUris[0],
        audioUris,
        transcript: transcript || undefined,
        language: currentLanguage.current,
        demo: capture === 'sample' || (preview && capture === 'text'),
        demoScenario: capture === 'sample' ? 'lantern' : undefined,
      });
    } catch {
      if (!live.current) return;
      closing.current = false;
      setNotice('Your recording could not be saved. Try End Call & Analyze again.');
      setPhase('ready');
    }
  }

  async function checkIn() {
    if (closing.current) return;
    closing.current = true;
    revision.current += 1;
    speech.current?.abort();
    setPhase('saving');
    if (capture === 'microphone' || activeClip.current || pendingFile.current) {
      await stopClip(false).catch(() => undefined);
      await setAudioModeAsync(PLAYBACK_MODE).catch(() => undefined);
    }
    savedClips.current.forEach(({ uri }) => discardClip(uri));
    if (live.current) onCheckIn();
  }

  return { phase, capture, caption, notice, muted, level, turnCount, begin, toggleMute, submitText, sample, end, checkIn };
}
