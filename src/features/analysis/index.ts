import { FunctionsHttpError } from '@supabase/supabase-js';
import { decode, encode } from 'base64-arraybuffer';
import * as files from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import {
  audioTypes,
  dreamArtBucket,
  dreamAudioBucket,
  isLanguageCode,
  isRecord,
  isText,
  maxAudioBytes,
  parseDreamAnalysis,
  type DreamAnalysis,
  type DreamDialogueTurn,
  type DreamPersona,
} from '../../../supabase/functions/_shared/analysis';
import type { DreamEntry } from '../../store/useYumeStore';
import { getDemoAnalysis, getDemoReply, getDemoTranscription } from './demo';
import { isCloudConfigured, requireCloudSession, supabase } from './supabase';

export { dreamBiomes, dreamOmens, parseDreamAnalysis } from '../../../supabase/functions/_shared/analysis';
export type { DreamAnalysis, DreamBiome, DreamDialogueTurn, DreamOmen, DreamPersona } from '../../../supabase/functions/_shared/analysis';
export { getDreamGreeting } from './demo';
export { isCloudConfigured } from './supabase';
export const isDreamCloudEnabled = isCloudConfigured;

type AudioExtension = keyof typeof audioTypes;
type DialogueRequest = { turns: DreamDialogueTurn[]; persona: DreamPersona; language?: string; demo?: boolean };
type AnalysisRequest = { transcript: string; language?: string; generateArt?: boolean; entryId?: string; demo?: boolean };
type ArtResult = { artUrl?: string; artPath?: string };

function isAudioExtension(value: string): value is AudioExtension {
  return Object.prototype.hasOwnProperty.call(audioTypes, value);
}

async function readRecording(uri: string) {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    if (!response.ok) throw new Error('The recording is no longer available.');
    const blob = await response.blob();
    if (!blob.size || blob.size > maxAudioBytes) throw new Error('The recording is empty or too large.');
    const mime = blob.type.split(';')[0];
    const extension = (Object.keys(audioTypes) as AudioExtension[]).find((type) => audioTypes[type] === mime) ?? 'webm';
    return { extension, base64: encode(await blob.arrayBuffer()) };
  }

  const info = await files.getInfoAsync(uri);
  if (!info.exists || info.isDirectory) throw new Error('The recording is no longer available on this device.');
  if (!info.size || info.size > maxAudioBytes) throw new Error('The recording is empty or too large.');
  const suffix = (uri.split(/[?#]/)[0] ?? uri).split('.').pop()?.toLowerCase() ?? '';
  const extension = isAudioExtension(suffix) ? suffix : 'm4a';
  const base64 = await files.readAsStringAsync(uri, { encoding: files.EncodingType.Base64 });
  return { extension, base64 };
}

async function invoke(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!supabase) throw new Error('Cloud services are unavailable.');
  const session = await requireCloudSession();
  const { data, error } = await supabase.functions.invoke<unknown>('dream-voice', {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details: unknown = await error.context.json().catch(() => null);
      if (isRecord(details) && isText(details.error)) throw new Error(details.error);
    }
    throw new Error('Yume could not reach its cloud service. Try again when you are connected.');
  }
  if (!isRecord(data)) throw new Error('Yume received an unexpected cloud response.');
  return data;
}

export async function transcribeDream(audioUri: string, language?: string, turnIndex = 0, demo = false) {
  if (demo || !isCloudConfigured) return getDemoTranscription(language, turnIndex);

  const recording = await readRecording(audioUri);
  const data = await invoke({ action: 'transcribe', ...recording });
  if (typeof data.transcript !== 'string' || !isLanguageCode(data.language)) {
    throw new Error('The transcription service returned an unexpected response.');
  }
  return { transcript: data.transcript, language: data.language === 'und' ? language ?? 'und' : data.language };
}

export async function getDreamReply({ turns, persona, language, demo = false }: DialogueRequest) {
  const userTurns = turns.filter((turn) => turn.role === 'user');
  if (!userTurns.length || userTurns.length > 2) return { message: '', language: language ?? 'und' };
  if (demo || !isCloudConfigured) return getDemoReply(userTurns.length - 1, language, userTurns.at(-1)?.text);

  const data = await invoke({ action: 'reply', turns, persona, language });
  if (!isText(data.message) || !isLanguageCode(data.language)) {
    throw new Error('Yume’s reply could not be read.');
  }
  return { message: data.message, language: data.language };
}

export async function analyzeDream({ transcript, language, generateArt = true, entryId, demo = false }: AnalysisRequest): Promise<{ analysis: DreamAnalysis } & ArtResult> {
  if (!isText(transcript)) throw new Error('There is no spoken dream to analyze yet.');
  if (demo || !isCloudConfigured) return { analysis: getDemoAnalysis(transcript, language) };

  const data = await invoke({ action: 'analyze', transcript, language, generateArt, entryId });
  return {
    analysis: parseDreamAnalysis(data.analysis),
    artUrl: isText(data.artUrl) ? data.artUrl : undefined,
    artPath: isText(data.artPath) ? data.artPath : undefined,
  };
}

export async function synthesizeDreamSpeech({ message, language, persona }: { message: string; language: string; persona: DreamPersona }): Promise<string | undefined> {
  if (!isCloudConfigured || !isText(message)) return undefined;

  try {
    const data = await invoke({ action: 'speech', message, language, persona });
    if (!isText(data.wav)) return undefined;
    if (Platform.OS === 'web') return `data:audio/wav;base64,${data.wav}`;
    if (!files.cacheDirectory) return undefined;

    const uri = `${files.cacheDirectory}yume-voice-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`;
    await files.writeAsStringAsync(uri, data.wav, { encoding: files.EncodingType.Base64 });
    return uri;
  } catch {
    return undefined;
  }
}

export async function refreshDreamArtUrl(artPath: string) {
  if (!supabase) return undefined;
  await requireCloudSession();
  const { data, error } = await supabase.storage.from(dreamArtBucket).createSignedUrl(artPath, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function syncDreamEntry(entry: DreamEntry): Promise<void> {
  if (!supabase || entry.demo || (entry.status !== 'complete' && entry.status !== 'check-in')) return;
  const cloud = supabase;
  const session = await requireCloudSession();
  const userId = session.user.id;
  const uris = entry.audioUris?.length ? entry.audioUris : entry.audioUri ? [entry.audioUri] : [];
  const audioPaths = await Promise.all([...new Set(uris)].map(async (uri, index) => {
    const { extension, base64 } = await readRecording(uri);
    const path = `${userId}/${entry.id}/${index + 1}.${extension}`;
    const { error } = await cloud.storage.from(dreamAudioBucket).upload(path, decode(base64), {
      contentType: audioTypes[extension],
      upsert: true,
    });
    if (error) throw error;
    return path;
  }));

  const { error } = await cloud.from('dream_entries').upsert({
    id: entry.id,
    user_id: userId,
    created_at: entry.createdAt,
    local_date: entry.localDate,
    status: entry.status,
    transcript: entry.transcript ?? null,
    detected_language: entry.language ?? entry.analysis?.detected_language ?? null,
    analysis: entry.analysis ?? null,
    audio_paths: audioPaths,
    art_path: entry.artPath ?? null,
  });
  if (error) throw error;
}
