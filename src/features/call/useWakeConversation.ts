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
  narrateDream,
  offlineDreamFollowUp,
  readDreamReply,
  saveQuestion,
} from './dreamInterview';
import { createCallVoice, warmDeviceVoice } from './speech';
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
  nextSavePrompt: number;
  silence: number;
  demo: boolean;
  committed: boolean;
  turn?: ActiveTurn;
};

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

  useEffect(() => {
    void warmDeviceVoice();
    const subscription = AppState.addEventListener('change', (state) => {
      const session = current.current;
      if (state !== 'background' || !session?.turn || session.phase !== 'listening') return;
      void pause(session);
    });
    return () => {
      subscription.remove();
      const session = current.current;
      current.current = null;
      if (!session) return;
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

  function useSource(session: Session, next: Source, message = '') {
    session.source = next;
    session.paused = false;
    setSource(next);
    setMuted(false);
    setLevel(0);
    setNotice(message);
  }

  async function speakLine(session: Session, line: string, next: 'greeting' | 'speaking' | 'confirming_save') {
    if (!live(session)) return;
    transition(session, next);
    setLevel(0);
    setCaption(line);
    await setAudioModeAsync(playbackMode).catch(() => undefined);
    if (live(session)) await session.voice.speak(line, next === 'greeting' ? 1_200 : 0).catch(() => undefined);
  }

  function appendReply(session: Session, text: string) {
    session.messages.push({ role: 'user', content: text.trim() });
    const result = readDreamReply(text, session.askingToSave);
    if (result.detail) {
      session.details.push(result.detail);
      setHasDetails(true);
    }
    return result.finish;
  }

  async function save(session: Session) {
    if (!live(session) || session.committed) return;
    if (!session.details.length) {
      useSource(session, 'text', 'Add a dream detail or choose No dream today.');
      transition(session, 'listening');
      return;
    }

    transition(session, 'confirming_save');
    setNotice('');
    setPartial('');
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
      useSource(session, 'text', 'Your dream could not be saved. Tap Finish & Save to try again.');
      transition(session, 'listening');
      return;
    }
    if (!live(session)) return;
    await speakLine(session, closingLine, 'confirming_save');
    if (live(session)) {
      transition(session, 'saved');
      callbacks.current.onSaved(id);
    }
  }

  async function prompt(session: Session, line: string) {
    if (!live(session)) return;
    session.askingToSave = line === saveQuestion;
    session.messages.push({ role: 'assistant', content: line });
    await speakLine(session, line, 'speaking');
    if (live(session)) void listen(session);
  }

  async function answerTurn(session: Session, text: string, audioUri?: string) {
    if (!live(session)) {
      if (audioUri) discardRecording(audioUri);
      return;
    }
    const english = text.trim();
    if (!isLatinText(english)) {
      if (audioUri) discardRecording(audioUri);
      setNotice('Please share your dream in English.');
      void listen(session);
      return;
    }
    if (audioUri) session.clips.push(audioUri);
    session.silence = 0;
    setNotice('');
    setPartial('');
    if (appendReply(session, english)) {
      await save(session);
      return;
    }

    const persona = callbacks.current.persona;
    const fallback = offlineDreamFollowUp(session.messages, persona);
    if (session.details.length >= session.nextSavePrompt) {
      session.nextSavePrompt += 3;
      await prompt(session, saveQuestion);
      return;
    }
    transition(session, 'thinking');
    const reply = session.demo ? undefined : await getDreamFollowUp(session.messages, persona, session.lifetime.signal);
    if (live(session)) await prompt(session, reply ?? fallback);
  }

  async function listen(session: Session) {
    if (!live(session)) return;
    transition(session, 'listening');
    if (session.source === 'text' || session.paused || session.turn) return;
    const turnSource = session.source;
    const input = turnSource === 'device'
      ? captureDeviceTurn(({ partialText, level: nextLevel }) => {
        if (!live(session) || session.paused || session.phase !== 'listening') return;
        if (typeof partialText === 'string') setPartial(partialText);
        if (typeof nextLevel === 'number') setLevel(nextLevel);
      })
      : captureCloudTurn(recorder, (nextLevel) => {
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
    setPartial('');
    if (result.text.trim()) {
      await answerTurn(session, result.text, result.audioUri);
      return;
    }
    if (result.error === 'cancelled') {
      session.paused = true;
      setMuted(true);
      transition(session, 'listening');
      return;
    }
    if (result.error === 'silence') {
      session.silence += 1;
      if (session.silence < 2) {
        setNotice('Take your time. I’m listening.');
        void listen(session);
      } else if (session.details.length && !session.askingToSave) {
        session.silence = 0;
        await prompt(session, saveQuestion);
      } else {
        useSource(session, 'text', 'You can type another detail or finish and save.');
        transition(session, 'listening');
      }
      return;
    }

    if (turnSource === 'device' && result.error !== 'permission' && isDreamCloudEnabled) {
      useSource(session, 'cloud', 'Using cloud transcription.');
      void listen(session);
    } else {
      useSource(session, 'text', 'Voice input is unavailable. You can type your reply.');
      transition(session, 'listening');
    }
  }

  async function begin() {
    if (current.current || checkingIn.current) return;
    const session: Session = {
      phase: 'greeting',
      source: 'text',
      voice: createCallVoice(isDreamCloudEnabled),
      lifetime: new AbortController(),
      messages: [{ role: 'assistant', content: dreamGreeting }],
      details: [],
      clips: [],
      paused: false,
      askingToSave: false,
      nextSavePrompt: 5,
      silence: 0,
      demo: false,
      committed: false,
    };
    current.current = session;
    session.voice.prepare(dreamGreeting);
    await speakLine(session, dreamGreeting, 'greeting');
    if (!live(session)) return;

    const device = await isDeviceSpeechAvailable();
    if (!live(session)) return;
    if (device || isDreamCloudEnabled) {
      const permission = await AudioModule.requestRecordingPermissionsAsync().catch(() => undefined);
      if (!live(session)) return;
      if (permission?.granted) useSource(session, device ? 'device' : 'cloud');
      else useSource(session, 'text', 'Microphone access is off. You can type your reply.');
    } else {
      useSource(session, 'text', 'Voice input is unavailable. You can type your reply.');
    }
    void listen(session);
  }

  async function takeMicrophone(session: Session, stop: 'finish' | 'cancel') {
    const active = session.turn;
    if (!active || active.claimed) return undefined;
    active.claimed = true;
    await (stop === 'finish' ? active.input.stop() : active.input.cancel()).catch(() => undefined);
    const result = await active.input.result.catch(() => undefined);
    if (session.turn === active) session.turn = undefined;
    if (stop === 'cancel' && result?.audioUri) discardRecording(result.audioUri);
    return result;
  }

  async function pause(session: Session) {
    session.paused = true;
    setMuted(true);
    setPartial('');
    setLevel(0);
    await takeMicrophone(session, 'cancel');
    if (live(session) && session.phase === 'listening' && !session.paused) void listen(session);
  }

  function submit(text: string) {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.source !== 'text' || !text.trim()) return false;
    if (!isLatinText(text)) {
      setNotice('Please share your dream in English.');
      return false;
    }
    void answerTurn(session, text);
    return true;
  }

  async function finishSession(session: Session, draft: string) {
    const result = await takeMicrophone(session, 'finish');
    if (!live(session)) {
      if (result?.audioUri) discardRecording(result.audioUri);
      return;
    }
    setLevel(0);
    setPartial('');
    if (result?.text && isLatinText(result.text)) {
      if (result.audioUri) session.clips.push(result.audioUri);
      appendReply(session, result.text);
    } else if (result?.audioUri) {
      discardRecording(result.audioUri);
    }
    if (draft.trim()) appendReply(session, draft);
    await save(session);
  }

  function finish(draft = '') {
    const session = current.current;
    if (!session || session.phase !== 'listening') return false;
    if (draft.trim() && !isLatinText(draft)) {
      setNotice('Please share your dream in English.');
      return false;
    }
    transition(session, 'confirming_save');
    void finishSession(session, draft);
    return true;
  }

  async function toggleMute() {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.source === 'text') return;
    if (!session.paused) {
      await pause(session);
      return;
    }
    session.paused = false;
    setMuted(false);
    session.silence = 0;
    void listen(session);
  }

  async function switchToText() {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.source === 'text') return;
    transition(session, 'thinking');
    const result = await takeMicrophone(session, 'finish');
    if (!live(session)) {
      if (result?.audioUri) discardRecording(result.audioUri);
      return;
    }
    setPartial('');
    useSource(session, 'text');
    if (result?.text && isLatinText(result.text)) await answerTurn(session, result.text, result.audioUri);
    else {
      if (result?.audioUri) discardRecording(result.audioUri);
      transition(session, 'listening');
    }
  }

  async function sample() {
    const session = current.current;
    if (!session || session.phase !== 'listening' || session.details.length) return;
    transition(session, 'thinking');
    await takeMicrophone(session, 'cancel');
    if (!live(session)) return;
    setPartial('');
    useSource(session, 'text');
    session.demo = true;
    for (const fragment of sampleDreamFragments) appendReply(session, fragment);
    await prompt(session, saveQuestion);
  }

  async function checkIn() {
    if (checkingIn.current) return;
    const session = current.current;
    if (!session) {
      checkingIn.current = true;
      callbacks.current.onCheckIn();
      return;
    }
    if (session.phase !== 'listening' || session.details.length) return;
    checkingIn.current = true;
    transition(session, 'confirming_save');
    await takeMicrophone(session, 'cancel');
    if (live(session)) callbacks.current.onCheckIn();
  }

  return { phase, source, caption, notice, partial, muted, level, hasDetails, begin, toggleMute, sample, submit, finish, switchToText, checkIn };
}
