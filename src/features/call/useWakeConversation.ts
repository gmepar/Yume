import { AudioModule, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  dreamGreeting,
  getDreamFollowUp,
  isDreamCloudEnabled,
  isLatinText,
  sampleDreamFragments,
  type DreamAnalysis,
  type DreamMessage,
  type DreamPersona,
} from '../analysis';
import { isDeviceSpeechAvailable } from './deviceSpeech';
import {
  buildOfflineDreamAnalysis,
  closingLine,
  gentleQuestion,
  narrateDream,
  offlineDreamFollowUp,
  readDreamReply,
  saveQuestion,
  vividQuestion,
} from './dreamInterview';
import { createCallVoice, warmDeviceVoice } from './speech';
import { getVoicePreferences } from './voicePreferences';
import { captureCloudTurn, captureDeviceTurn, discardRecording, playbackMode, recordingOptions, type VoiceTurn } from './wakeAudio';

type Phase = 'idle' | 'greeting' | 'listening' | 'thinking' | 'speaking' | 'confirming_save' | 'saved';
type Source = 'device' | 'cloud' | 'text';

type Conversation = {
  transcript: string;
  messages: DreamMessage[];
  analysis: DreamAnalysis;
  audioUris?: string[];
  demo?: boolean;
};

type CallOptions = {
  persona: DreamPersona;
  onSave: (conversation: Conversation) => Promise<string>;
  onSaved: (id: string) => void;
  onCheckIn: () => void;
};

type ActiveTurn = { input: VoiceTurn; claimed: boolean };
type Session = {
  phase: Phase;
  source: Source;
  voice: ReturnType<typeof createCallVoice>;
  lifetime: AbortController;
  messages: DreamMessage[];
  details: string[];
  clips: string[];
  paused: boolean;
  askingToSave: boolean;
  followUps: number;
  pendingTurnTranscript: string;
  silenceMs: number;
  silenceTimer?: ReturnType<typeof setTimeout>;
  silence: number;
  demo: boolean;
  committed: boolean;
  turn?: ActiveTurn;
};

const NATURAL_BEAT_MS = 800;
const MAX_FOLLOW_UPS = 2;
const captureGreeting = "Whenever you're ready, what do you remember from your dream?";

function cancelSilence(session: Session) {
  clearTimeout(session.silenceTimer);
  session.silenceTimer = undefined;
}

export function useWakeConversation(options: CallOptions) {
  const recorder = useAudioRecorder(recordingOptions);
  const callbacks = useRef(options);
  callbacks.current = options;
  const current = useRef<Session | null>(null);
  const checkingIn = useRef(false);

  const [phase, setPhase] = useState<Phase>('idle');
  const [source, setSource] = useState<Source>('text');
  const [caption, setCaption] = useState('');
  const [notice, setNotice] = useState('');
  const [partial, setPartial] = useState('');
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState(0);
  const [hasDetails, setHasDetails] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void warmDeviceVoice();
    const subscription = AppState.addEventListener('change', (state) => {
      const session = current.current;
      if (state === 'background' && session?.phase === 'listening' && session.source !== 'text' && !session.paused) {
        void endInput(session, 'pause', '', true);
      }
    });
    return () => {
      subscription.remove();
      const session = current.current;
      current.current = null;
      if (!session) return;
      cancelSilence(session);
      session.lifetime.abort();
      session.voice.close();
      void session.turn?.input.cancel();
      if (!session.committed && session.phase !== 'confirming_save') session.clips.forEach(discardRecording);
    };
  }, []);

  function live(session: Session) {
    return current.current === session && !session.lifetime.signal.aborted;
  }

  function transition(session: Session, next: Phase) {
    if (!live(session)) return;
    session.phase = next;
    setPhase(next);
  }

  function selectSource(session: Session, next: Source, message = '') {
    session.source = next;
    session.paused = false;
    setSource(next);
    setMuted(false);
    setLevel(0);
    setNotice(message);
  }

  async function speakLine(session: Session, line: string, next: 'greeting' | 'speaking' | 'saved') {
    if (!live(session)) return;
    transition(session, next);
    setLevel(0);
    setCaption(line);
    await setAudioModeAsync(playbackMode).catch(() => undefined);
    if (live(session)) await session.voice.speak(line).catch(() => undefined);
  }

  async function save(session: Session) {
    if (!live(session) || session.committed) return;
    if (!session.details.length) {
      selectSource(session, 'text', 'Add a dream detail before saving.');
      transition(session, 'listening');
      return;
    }

    transition(session, 'confirming_save');
    setNotice('');
    const transcript = narrateDream(session.details);
    const messages: DreamMessage[] = [...session.messages, { role: 'assistant', content: closingLine }];
    let id: string;
    try {
      id = await callbacks.current.onSave({
        transcript,
        messages,
        analysis: buildOfflineDreamAnalysis(transcript),
        audioUris: session.clips.length ? [...session.clips] : undefined,
        demo: session.demo || undefined,
      });
      session.committed = true;
    } catch {
      if (!live(session)) {
        session.clips.forEach(discardRecording);
        return;
      }
      selectSource(session, 'text', 'Your dream could not be saved. Tap Save & End to try again.');
      transition(session, 'listening');
      return;
    }
    if (!live(session)) return;
    await speakLine(session, closingLine, 'saved');
    if (live(session)) callbacks.current.onSaved(id);
  }

  async function prompt(session: Session, line: string) {
    if (!live(session)) return;
    session.followUps += 1;
    session.askingToSave = line === saveQuestion || line === vividQuestion;
    session.messages.push({ role: 'assistant', content: line });
    await speakLine(session, line, 'speaking');
    if (live(session)) void listen(session);
  }

  function appendSegment(session: Session, text: string, audioUri?: string) {
    if (!isLatinText(text)) {
      if (audioUri) discardRecording(audioUri);
      setNotice('Please share your dream in English.');
      return;
    }
    if (audioUri) session.clips.push(audioUri);
    session.silence = 0;
    setNotice('');
    const previous = session.pendingTurnTranscript;
    const separator = previous && !/[.!?]$/.test(previous) && /^stop[.!? ]*$/i.test(text.trim()) ? '. ' : ' ';
    session.pendingTurnTranscript = [previous, text.trim()].filter(Boolean).join(separator);
    setPartial(session.pendingTurnTranscript);
    setPending(true);
  }

  async function answerTurn(session: Session, saveNow = false) {
    cancelSilence(session);
    const text = session.pendingTurnTranscript;
    session.pendingTurnTranscript = '';
    setPending(false);
    setPartial('');
    if (!text) {
      if (saveNow) await save(session);
      else void listen(session);
      return;
    }

    const { detail, finish } = readDreamReply(text, session.askingToSave);
    session.messages.push({ role: 'user', content: text });
    if (detail) {
      session.details.push(detail);
      setHasDetails(true);
    }
    if (finish && !session.details.length) {
      await checkIn();
    } else if (finish || saveNow) {
      await save(session);
    } else if (!detail) {
      // “Not yet” leaves the microphone open without spending another question.
      void listen(session);
    } else if (session.askingToSave || session.followUps >= MAX_FOLLOW_UPS) {
      await save(session);
    } else if (detail.split(/\s+/).length >= 40) {
      await prompt(session, vividQuestion);
    } else if (session.followUps === 1) {
      await prompt(session, saveQuestion);
    } else {
      transition(session, 'thinking');
      const persona = callbacks.current.persona;
      const reply = session.demo ? undefined : await getDreamFollowUp(session.messages, persona, session.lifetime.signal);
      if (live(session)) await prompt(session, gentleQuestion(reply) ?? offlineDreamFollowUp(session.messages, persona));
    }
  }

  function waitForSilence(session: Session) {
    if (!session.pendingTurnTranscript || session.silenceTimer !== undefined) return;
    // Keep listening through both the selected pause and the final 800 ms beat.
    session.silenceTimer = setTimeout(() => {
      if (live(session) && session.phase === 'listening' && !session.paused) {
        void endInput(session, 'reply', '', true);
      }
    }, session.silenceMs);
  }

  async function listen(session: Session) {
    if (!live(session)) return;
    transition(session, 'listening');
    if (session.source === 'text' || session.paused || session.turn) return;
    if (AppState.currentState === 'background') {
      cancelSilence(session);
      session.paused = true;
      setMuted(true);
      return;
    }

    const turnSource = session.source;
    const input = turnSource === 'device'
      ? captureDeviceTurn(({ speechBegan, partialText, level: nextLevel }) => {
        if (!live(session) || session.paused || session.phase !== 'listening') return;
        if (speechBegan || partialText) cancelSilence(session);
        if (partialText) setPartial([session.pendingTurnTranscript, partialText].filter(Boolean).join(' '));
        if (typeof nextLevel === 'number') setLevel(nextLevel);
      })
      : captureCloudTurn(recorder, session.silenceMs, (nextLevel) => {
        if (live(session) && !session.paused) setLevel(nextLevel);
      }, () => {
        if (live(session) && session.phase === 'listening') transition(session, 'thinking');
      });
    const active = { input, claimed: false };
    session.turn = active;
    const result = await input.result.catch(() => ({ text: '', error: 'failed' as const, audioUri: undefined }));
    if (active.claimed) return;
    if (session.turn === active) session.turn = undefined;
    if (!live(session) || session.paused) {
      if (result.audioUri) discardRecording(result.audioUri);
      return;
    }
    setLevel(0);
    setPartial(session.pendingTurnTranscript);
    if (result.text.trim()) {
      cancelSilence(session);
      appendSegment(session, result.text, result.audioUri);
      // Cloud capture already held the recorder open for the full silence window.
      if (turnSource === 'cloud' || readDreamReply(session.pendingTurnTranscript, false).finish) {
        await answerTurn(session);
      } else {
        waitForSilence(session);
        void listen(session);
      }
      return;
    }
    if (result.error === 'cancelled') {
      cancelSilence(session);
      session.paused = true;
      setMuted(true);
      transition(session, 'listening');
      return;
    }
    if (result.error === 'silence') {
      session.silence += 1;
      if (session.pendingTurnTranscript) {
        // A no-match from a re-armed recognizer must not reset the running timer.
        waitForSilence(session);
        if (session.silence <= 2) void listen(session);
      } else if (session.silence < 2) {
        void listen(session);
      } else if (session.details.length) {
        await save(session);
      } else {
        selectSource(session, 'text', 'Take your time. You can type what you remember.');
        transition(session, 'listening');
      }
      return;
    }

    if (session.pendingTurnTranscript) {
      // A busy speech service can reject the first immediate restart. Retry once,
      // preserving the original deadline and all finalized words.
      if (result.error !== 'permission' && session.silence++ === 0) {
        waitForSilence(session);
        const timer = session.silenceTimer;
        await new Promise((resolve) => setTimeout(resolve, 240));
        if (live(session) && session.silenceTimer === timer) void listen(session);
      } else {
        cancelSilence(session);
        selectSource(session, 'text', 'Your words are here. Type another detail or save when ready.');
        transition(session, 'listening');
      }
    } else if (turnSource === 'device' && result.error !== 'permission' && isDreamCloudEnabled) {
      selectSource(session, 'cloud', 'Using cloud transcription.');
      void listen(session);
    } else {
      selectSource(session, 'text', 'Voice input is unavailable. You can type your reply.');
      transition(session, 'listening');
    }
  }

  async function begin(capture = false) {
    if (current.current || checkingIn.current) return;
    const greeting = capture ? captureGreeting : dreamGreeting;
    const session: Session = {
      phase: 'greeting',
      source: 'text',
      voice: createCallVoice(isDreamCloudEnabled),
      lifetime: new AbortController(),
      messages: [{ role: 'assistant', content: greeting }],
      details: [],
      clips: [],
      paused: false,
      askingToSave: false,
      followUps: 0,
      pendingTurnTranscript: '',
      silenceMs: getVoicePreferences().patienceMs + NATURAL_BEAT_MS,
      silence: 0,
      demo: false,
      committed: false,
    };
    current.current = session;
    await speakLine(session, greeting, 'greeting');
    if (!live(session)) return;

    const device = await isDeviceSpeechAvailable();
    if (!live(session)) return;
    if (device || isDreamCloudEnabled) {
      const permission = await AudioModule.requestRecordingPermissionsAsync().catch(() => undefined);
      if (!live(session)) return;
      if (permission?.granted) selectSource(session, device ? 'device' : 'cloud');
      else selectSource(session, 'text', 'Microphone access is off. You can type your reply.');
    } else {
      selectSource(session, 'text', 'Voice input is unavailable. You can type your reply.');
    }
    void listen(session);
  }

  async function takeMicrophone(session: Session, cancel: boolean) {
    const active = session.turn;
    if (!active || active.claimed) return;
    active.claimed = true;
    await (cancel ? active.input.cancel() : active.input.stop()).catch(() => undefined);
    const result = await active.input.result.catch(() => undefined);
    if (session.turn === active) session.turn = undefined;
    if (!cancel && live(session) && result?.text.trim()) appendSegment(session, result.text, result.audioUri);
    else if (result?.audioUri) discardRecording(result.audioUri);
  }

  async function endInput(session: Session, intent: 'reply' | 'save' | 'text' | 'pause', draft = '', cancel = false) {
    cancelSilence(session);
    transition(session, 'thinking');
    await takeMicrophone(session, cancel);
    if (!live(session)) return;
    setLevel(0);
    if (draft.trim()) appendSegment(session, draft);
    setPartial(session.pendingTurnTranscript);
    if (intent === 'pause') {
      session.paused = true;
      setMuted(true);
      transition(session, 'listening');
    } else if (intent === 'text') {
      selectSource(session, 'text');
      transition(session, 'listening');
    } else {
      session.paused = false;
      setMuted(false);
      await answerTurn(session, intent === 'save');
    }
  }

  function send(draft = '', saveNow = false) {
    const session = current.current;
    if (!session || session.phase !== 'listening') return false;
    if (draft.trim() && !isLatinText(draft)) {
      setNotice('Please share your dream in English.');
      return false;
    }
    void endInput(session, saveNow ? 'save' : 'reply', draft);
    return true;
  }

  async function toggleMute() {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.source === 'text') return;
    if (!session.paused) {
      await endInput(session, 'pause');
      return;
    }
    session.paused = false;
    setMuted(false);
    session.silence = 0;
    waitForSilence(session);
    void listen(session);
  }

  async function switchToText() {
    const session = current.current;
    if (session?.phase === 'listening' && session.source !== 'text') await endInput(session, 'text');
  }

  async function sample() {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.details.length || session.pendingTurnTranscript) return;
    transition(session, 'thinking');
    await takeMicrophone(session, true);
    if (!live(session)) return;
    setPartial('');
    selectSource(session, 'text');
    session.demo = true;
    session.details.push(...sampleDreamFragments);
    session.messages.push({ role: 'user', content: sampleDreamFragments.join(' ') });
    setHasDetails(true);
    await prompt(session, saveQuestion);
  }

  async function checkIn() {
    if (checkingIn.current) return;
    const session = current.current;
    if (session?.details.length || session?.pendingTurnTranscript) return;
    checkingIn.current = true;
    if (session) {
      transition(session, 'confirming_save');
      await takeMicrophone(session, true);
      if (!live(session)) return;
      session.clips.forEach(discardRecording);
    }
    callbacks.current.onCheckIn();
  }

  return { phase, source, caption, notice, partial, muted, level, hasDetails, pending, begin, toggleMute, sample, send, switchToText, checkIn };
}
